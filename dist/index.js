#!/usr/bin/env node

// src/index.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

// src/tools/search-leads.ts
import { z as z2 } from "zod";

// src/config.ts
import { z } from "zod";
var ConfigSchema = z.object({
  apiKey: z.string().min(1, "SITEBEACON_API_KEY is required"),
  apiUrl: z.string().min(1)
});
var _config = null;
function getConfig() {
  if (!_config) {
    _config = ConfigSchema.parse({
      apiKey: process.env.SITEBEACON_API_KEY,
      // Apex host, NOT www: Vercel 307s www → apex, and redirects strip
      // the Authorization header, turning every call into a 401.
      apiUrl: process.env.SITEBEACON_API_URL || "https://sitebeacon.ai"
    });
  }
  return _config;
}

// src/api-client.ts
var SiteBeaconClient = class {
  apiUrl;
  apiKey;
  constructor() {
    const config = getConfig();
    this.apiUrl = config.apiUrl.replace(/\/$/, "");
    this.apiKey = config.apiKey;
  }
  async request(method, path, body) {
    const url = `${this.apiUrl}${path}`;
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`
      },
      body: body ? JSON.stringify(body) : void 0
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "Unknown error");
      throw new Error(`SiteBeacon API ${res.status}: ${text}`);
    }
    return res.json();
  }
  async get(path) {
    return this.request("GET", path);
  }
  async post(path, body) {
    return this.request("POST", path, body);
  }
  async patch(path, body) {
    return this.request("PATCH", path, body);
  }
};
var _client = null;
function getApiClient() {
  if (!_client) {
    _client = new SiteBeaconClient();
  }
  return _client;
}

// src/tools/search-leads.ts
function registerSearchLeads(server2) {
  server2.tool(
    "search-leads",
    'Search for local-business leads by category and location (worldwide). Two levels of detail:\n- detail="preview" (default): 1 credit for up to 20 businesses per page with name, address, rating, review count and coordinates, worst-rated first. Page on with `offset` (0, 20, 40; Google stops at 60). Then call enrich-leads with the place_ids worth a closer look (1 credit each). Cheapest way to cover a market. Refunded if the page is empty.\n- detail="full": 2 credits for up to 20 fully scored leads: lead score/grade, opportunity+fit insight, website status (HAS_WEBSITE | NO_WEBSITE | THIRD_PARTY), tech stack, ad platforms, Google Business Profile issues and GBP phone numbers. Refunded if the search fails. An identical full search within 24 hours is free.\nFull results and enriched leads come with a searchId for get-lead / analyze-lead / list-searches.',
    {
      keyword: z2.string().describe('Business category to search, e.g. "auto repair"'),
      location: z2.string().describe('Where to search: a ZIP/postal code ("78401") or freeform city ("Corpus Christi, TX", "Madrid, Spain") \u2014 worldwide, pair non-US postal codes with the `country` param'),
      searchMode: z2.enum(["website", "reputation", "gmb"]).optional().describe(
        "Lead qualification mode: website = businesses with missing/third-party websites (default), reputation = low-rated businesses (combine with maxRating), gmb = incomplete Google Business Profiles"
      ),
      radiusMeters: z2.number().min(100).max(5e4).optional().describe("Search radius in meters (default 5000, max 50000)"),
      maxRating: z2.string().optional().describe('For reputation mode: only return businesses rated at or below this, e.g. "4.0"'),
      country: z2.string().length(2).optional().describe('ISO-3166-1 alpha-2 country code for non-US postal codes, e.g. "TH"'),
      teamId: z2.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)"),
      detail: z2.enum(["preview", "full"]).optional().describe('"preview" (default, 1 credit a page, enrich chosen rows with enrich-leads) or "full" (2 credits, 20 scored leads)'),
      offset: z2.number().int().min(0).max(59).optional().describe("Preview only: rows to skip. Use the nextOffset from the previous page (0, 20, 40).")
    },
    async ({ keyword, location, searchMode, radiusMeters, maxRating, country, teamId, detail, offset }) => {
      const client = getApiClient();
      const result = await client.post("/api/agent/search", {
        keyword,
        location,
        searchMode,
        radiusMeters,
        maxRating,
        country,
        teamId,
        detail: detail ?? "preview",
        offset
      });
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
}

// src/tools/enrich-leads.ts
import { z as z3 } from "zod";
function registerEnrichLeads(server2) {
  server2.tool(
    "enrich-leads",
    "Turn rows from a search-leads preview into fully scored leads: website status (HAS_WEBSITE | NO_WEBSITE | THIRD_PARTY), phone, hours, lead score/grade, insight and Google Business Profile issues. 1 credit per lead delivered; a lead that can't be looked up is free and comes back in `missing`. Up to 20 place_ids per call. Pass the SAME keyword, radiusMeters and searchMode as the preview, plus its location.lat/lng. Returns a searchId, so get-lead and analyze-lead work on the enriched leads. If it answers `expired`, run the preview again.",
    {
      placeIds: z3.array(z3.string()).min(1).max(20).describe("place_id values from the preview rows"),
      keyword: z3.string().describe("The keyword the preview search used"),
      lat: z3.number().describe("location.lat from the preview response"),
      lng: z3.number().describe("location.lng from the preview response"),
      radiusMeters: z3.number().min(100).max(5e4).optional().describe("The radius the preview used (default 5000)"),
      searchMode: z3.enum(["website", "reputation", "gmb"]).optional().describe("The searchMode the preview used (default website)"),
      maxRating: z3.string().optional().describe("The maxRating the preview used, if any"),
      location: z3.string().optional().describe("Optional label for list-searches, e.g. the preview's location text"),
      teamId: z3.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)")
    },
    async (args) => {
      const client = getApiClient();
      const result = await client.post("/api/agent/enrich", args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
}

// src/tools/get-lead.ts
import { z as z4 } from "zod";
function registerGetLead(server2) {
  server2.tool(
    "get-lead",
    "Get full detail for one lead from a previous search-leads call, including contact info (phone from Google Business Profile, plus a contact email scraped from the business's own website when it has one). Reading the lead is free; email enrichment costs 1 credit ONLY if an email is actually found (a miss is free, and an already-enriched lead is never re-charged). Set findEmail=false to skip enrichment entirely.",
    {
      placeId: z4.string().describe("The lead's place_id from search-leads results"),
      searchId: z4.string().optional().describe("The search that returned this lead (faster; otherwise recent searches are scanned)"),
      findEmail: z4.boolean().optional().describe("Attempt contact-email enrichment (default true; 1 credit only on success)"),
      teamId: z4.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)")
    },
    async ({ placeId, searchId, findEmail, teamId }) => {
      const client = getApiClient();
      const params = new URLSearchParams({ placeId });
      if (searchId) params.set("searchId", searchId);
      if (findEmail === false) params.set("findEmail", "false");
      if (teamId) params.set("teamId", teamId);
      const result = await client.get(`/api/agent/lead?${params.toString()}`);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
}

// src/tools/analyze-lead.ts
import { z as z5 } from "zod";
function registerAnalyzeLead(server2) {
  server2.tool(
    "analyze-lead",
    "Run SiteBeacon's AI deficiency analysis on one lead from a previous search-leads call. Costs 1 credit. Returns a short opportunity summary, an opportunityScore (1-10), and a personalized outreach email draft (subject + body) for the business.",
    {
      placeId: z5.string().describe("The lead's place_id from search-leads results"),
      searchId: z5.string().optional().describe("The search that returned this lead (faster; otherwise recent searches are scanned)"),
      teamId: z5.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)")
    },
    async ({ placeId, searchId, teamId }) => {
      const client = getApiClient();
      const result = await client.post("/api/agent/analyze", { placeId, searchId, teamId });
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
}

// src/tools/list-searches.ts
import { z as z6 } from "zod";
function registerListSearches(server2) {
  server2.tool(
    "list-searches",
    "List past lead searches (free). Without searchId, returns summaries of recent searches (keyword, location, mode, result count, date). With searchId, returns that search's full stored results \u2014 the same scored businesses search-leads returned, at no credit cost. ALWAYS check here before running search-leads for a query you may have already run.",
    {
      searchId: z6.string().optional().describe("Return the full stored results of this specific past search"),
      limit: z6.number().int().min(1).max(100).optional().describe("Max number of search summaries to return (default 20)")
    },
    async ({ searchId, limit }) => {
      const client = getApiClient();
      const result = searchId ? await client.get(`/api/agent/searches/${encodeURIComponent(searchId)}`) : await client.get(`/api/agent/searches${limit ? `?limit=${limit}` : ""}`);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
}

// src/tools/crm.ts
import { z as z7 } from "zod";
var asText = (result) => ({
  content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
});
function registerCrmTools(server2) {
  server2.tool(
    "save-lead",
    "Save a lead from a previous search-leads call into the SiteBeacon CRM (free). Returns a leadId \u2014 required by find-contact, update-lead, and the rest of the outreach pipeline. Saving is idempotent: re-saving the same business returns the existing lead.",
    {
      placeId: z7.string().describe("The lead's place_id from search-leads results"),
      searchId: z7.string().optional().describe("The search that returned this lead (faster; otherwise recent searches are scanned)"),
      category: z7.string().optional().describe('Business category for outreach context (defaults to the originating search keyword, e.g. "pet grooming")'),
      city: z7.string().optional().describe('City for outreach context (defaults to the originating search location, e.g. "Corpus Christi, TX")'),
      teamId: z7.string().optional().describe("Save into a team CRM instead of the personal one (must be a member)")
    },
    async ({ placeId, searchId, category, city, teamId }) => {
      const client = getApiClient();
      return asText(await client.post("/api/agent/leads", { placeId, searchId, category, city, teamId }));
    }
  );
  server2.tool(
    "list-crm-leads",
    'List saved CRM leads (free). Personal CRM by default; pass teamId for a team CRM. Each lead includes `suppressed` (the permanent do-not-contact ledger \u2014 true means they said "no thanks", and drafting/hunting is refused) and `outreach.outreachStatus` (sent | replied | suppressed) so an automated run can respect prior contact BEFORE acting. Filter with `suppressed` and/or `outreachStatus`.',
    {
      teamId: z7.string().optional().describe("List a team's CRM instead of the personal one (must be a member)"),
      status: z7.enum(["New Lead", "Contacted", "Responded", "Meeting Scheduled", "Proposal Sent", "Closed - Won", "Closed - Lost"]).optional().describe("Filter by sales-pipeline status"),
      suppressed: z7.boolean().optional().describe('Do-not-contact filter: true = only suppressed ("no thanks") leads; false = only contactable leads; omit for all'),
      outreachStatus: z7.enum(["sent", "replied", "suppressed"]).optional().describe("Filter by per-channel send state"),
      limit: z7.number().int().min(1).max(200).optional().describe("Max leads to return (default 50)")
    },
    async ({ teamId, status, suppressed, outreachStatus, limit }) => {
      const client = getApiClient();
      const params = new URLSearchParams();
      if (teamId) params.set("teamId", teamId);
      if (status) params.set("status", status);
      if (typeof suppressed === "boolean") params.set("suppressed", String(suppressed));
      if (outreachStatus) params.set("outreachStatus", outreachStatus);
      if (limit) params.set("limit", String(limit));
      const qs = params.toString();
      return asText(await client.get(`/api/agent/leads${qs ? `?${qs}` : ""}`));
    }
  );
  server2.tool(
    "get-crm-lead",
    "Get one saved CRM lead by leadId (free), including `suppressed` (permanent do-not-contact ledger) and its outreach pipeline state: track routing, per-channel send status (sent/replied/suppressed) + follow-up cadence, verified social pages from find-contact, AI-visibility verdict, and PageSpeed scores.",
    {
      leadId: z7.string().describe("The CRM lead id (from save-lead or list-crm-leads)")
    },
    async ({ leadId }) => {
      const client = getApiClient();
      return asText(await client.get(`/api/agent/leads/${encodeURIComponent(leadId)}`));
    }
  );
  server2.tool(
    "update-lead",
    "Update a saved CRM lead (free): pipeline status, notes, and/or contact email.",
    {
      leadId: z7.string().describe("The CRM lead id"),
      status: z7.enum(["New Lead", "Contacted", "Responded", "Meeting Scheduled", "Proposal Sent", "Closed - Won", "Closed - Lost"]).optional().describe("New pipeline status"),
      notes: z7.string().max(5e3).optional().describe("Notes to store on the lead (replaces existing notes)"),
      contactEmail: z7.string().optional().describe("Set/replace the lead's contact email")
    },
    async ({ leadId, status, notes, contactEmail }) => {
      const client = getApiClient();
      return asText(
        await client.patch(`/api/agent/leads/${encodeURIComponent(leadId)}`, { status, notes, contactEmail })
      );
    }
  );
}

// src/tools/outreach.ts
import { z as z8 } from "zod";
var asText2 = (result) => ({
  content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
});
function registerOutreachTools(server2) {
  server2.tool(
    "find-contact",
    "Run SiteBeacon's Find Contact hunt on a saved CRM lead (save-lead first). For leads WITH a real website: free PageSpeed scoring + track routing, then an email scrape of their site (1 credit ONLY if an email is found), falling back to the social hunt. For leads with NO website / a third-party page: social discovery (3 credits, refunded on failure) \u2014 finds their Facebook/Instagram identity-matched against their Google listing, plus any real unlinked website. Returns contact channels and a rendered, honesty-gated first-touch message. NOTE: Facebook/Instagram sends are always human-executed (Meta terms) \u2014 the message is a draft for a person to review and send, never auto-sent.",
    {
      leadId: z8.string().describe("The CRM lead id (from save-lead)"),
      category: z8.string().optional().describe('Override the business category context, e.g. "pet grooming"'),
      city: z8.string().optional().describe('Override the city context, e.g. "Corpus Christi, TX"'),
      teamId: z8.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)"),
      force: z8.boolean().optional().describe("Re-run discovery on an already-verified lead (charges again)")
    },
    async ({ leadId, category, city, teamId, force }) => {
      const client = getApiClient();
      return asText2(await client.post("/api/outreach/find-contact", { leadId, category, city, teamId, force }));
    }
  );
  server2.tool(
    "ai-visibility",
    `Check whether an AI assistant (with live web search) recommends businesses for a category + city \u2014 the basis of SiteBeacon's honest "AI doesn't know you exist" outreach angle. Costs 3 credits per category+city; re-running within 30 days is free. Also stamps aiMentioned on all of your saved leads matching that category+city.`,
    {
      category: z8.string().describe('Business category, e.g. "pet grooming"'),
      city: z8.string().describe('City, e.g. "Corpus Christi, TX" or "Trieste"'),
      language: z8.string().optional().describe(
        `Language the simulated customer asks in, e.g. "Italian" \u2014 a Trieste customer asking in Italian gets a different answer set than an English query. Defaults to the account's outreach-language setting, else English. Each language is cached separately.`
      ),
      teamId: z8.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)")
    },
    async ({ category, city, language, teamId }) => {
      const client = getApiClient();
      return asText2(await client.post("/api/outreach/aivis", { category, city, language, teamId }));
    }
  );
  server2.tool(
    "set-lead-status",
    "Record outreach status on a saved lead (free) \u2014 the write half of compliance. Actions: 'sent' (logs a touch + schedules the follow-up cadence), 'replied' (stops the cadence), 'no-thanks' (adds a PERMANENT do-not-contact suppression \u2014 the lead can never be drafted or hunted again, in any channel, agent or UI), 'clear' (undo sent/replied; does NOT un-suppress). Always record 'no-thanks' the moment a prospect objects.",
    {
      leadId: z8.string().describe("The CRM lead id (team access is derived from the lead)"),
      action: z8.enum(["sent", "replied", "no-thanks", "clear"]).describe("The status to record")
    },
    async ({ leadId, action }) => {
      const client = getApiClient();
      return asText2(await client.post("/api/outreach/status", { leadId, action }));
    }
  );
  server2.tool(
    "website-audit",
    "Run a full website audit for a lead with a real site (2 credits): Google PageSpeed metrics (performance/SEO/accessibility/best practices), critical issues, opportunities, and a ready-to-use sales pitch. Slow \u2014 PageSpeed loads the site twice, allow up to 3 minutes.",
    {
      websiteUrl: z8.string().describe("The lead's website URL"),
      businessName: z8.string().describe("The business name (used in the generated pitch)"),
      teamId: z8.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)")
    },
    async ({ websiteUrl, businessName, teamId }) => {
      const client = getApiClient();
      return asText2(
        await client.post("/api/ai/website-audit", {
          websiteUrl,
          businessName,
          selectedContextId: teamId || "individual"
        })
      );
    }
  );
}

// src/tools/index.ts
function registerTools(server2) {
  registerSearchLeads(server2);
  registerEnrichLeads(server2);
  registerGetLead(server2);
  registerAnalyzeLead(server2);
  registerListSearches(server2);
  registerCrmTools(server2);
  registerOutreachTools(server2);
}

// src/index.ts
var server = new McpServer({
  name: "sitebeacon",
  version: "0.4.0"
});
registerTools(server);
var transport = new StdioServerTransport();
await server.connect(transport);
