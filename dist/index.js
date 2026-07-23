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
    "Search for scored local-business leads by category and location (worldwide). Costs 2 credits, refunded if the search fails. Returns businesses with lead score/grade, opportunity+fit insight, website status (HAS_WEBSITE | NO_WEBSITE | THIRD_PARTY), detected tech stack and ad platforms, Google Business Profile issues, rating/review data, and phone numbers from GBP. The response includes a searchId \u2014 pass it to get-lead / analyze-lead / list-searches to reuse these results without paying for a new search.",
    {
      keyword: z2.string().describe('Business category to search, e.g. "auto repair"'),
      location: z2.string().describe('Where to search: a ZIP/postal code ("78401") or freeform city ("Corpus Christi, TX", "Madrid, Spain") \u2014 worldwide, pair non-US postal codes with the `country` param'),
      searchMode: z2.enum(["website", "reputation", "gmb"]).optional().describe(
        "Lead qualification mode: website = businesses with missing/third-party websites (default), reputation = low-rated businesses (combine with maxRating), gmb = incomplete Google Business Profiles"
      ),
      radiusMeters: z2.number().min(100).max(5e4).optional().describe("Search radius in meters (default 5000, max 50000)"),
      maxRating: z2.string().optional().describe('For reputation mode: only return businesses rated at or below this, e.g. "4.0"'),
      country: z2.string().length(2).optional().describe('ISO-3166-1 alpha-2 country code for non-US postal codes, e.g. "TH"'),
      teamId: z2.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)")
    },
    async ({ keyword, location, searchMode, radiusMeters, maxRating, country, teamId }) => {
      const client = getApiClient();
      const result = await client.post("/api/agent/search", {
        keyword,
        location,
        searchMode,
        radiusMeters,
        maxRating,
        country,
        teamId
      });
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
}

// src/tools/get-lead.ts
import { z as z3 } from "zod";
function registerGetLead(server2) {
  server2.tool(
    "get-lead",
    "Get full detail for one lead from a previous search-leads call, including contact info (phone from Google Business Profile, plus a contact email scraped from the business's own website when it has one). Reading the lead is free; email enrichment costs 1 credit ONLY if an email is actually found (a miss is free, and an already-enriched lead is never re-charged). Set findEmail=false to skip enrichment entirely.",
    {
      placeId: z3.string().describe("The lead's place_id from search-leads results"),
      searchId: z3.string().optional().describe("The search that returned this lead (faster; otherwise recent searches are scanned)"),
      findEmail: z3.boolean().optional().describe("Attempt contact-email enrichment (default true; 1 credit only on success)"),
      teamId: z3.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)")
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
import { z as z4 } from "zod";
function registerAnalyzeLead(server2) {
  server2.tool(
    "analyze-lead",
    "Run SiteBeacon's AI deficiency analysis on one lead from a previous search-leads call. Costs 1 credit. Returns a short opportunity summary, an opportunityScore (1-10), and a personalized outreach email draft (subject + body) for the business.",
    {
      placeId: z4.string().describe("The lead's place_id from search-leads results"),
      searchId: z4.string().optional().describe("The search that returned this lead (faster; otherwise recent searches are scanned)"),
      teamId: z4.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)")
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
import { z as z5 } from "zod";
function registerListSearches(server2) {
  server2.tool(
    "list-searches",
    "List past lead searches (free). Without searchId, returns summaries of recent searches (keyword, location, mode, result count, date). With searchId, returns that search's full stored results \u2014 the same scored businesses search-leads returned, at no credit cost. ALWAYS check here before running search-leads for a query you may have already run.",
    {
      searchId: z5.string().optional().describe("Return the full stored results of this specific past search"),
      limit: z5.number().int().min(1).max(100).optional().describe("Max number of search summaries to return (default 20)")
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

// src/tools/index.ts
function registerTools(server2) {
  registerSearchLeads(server2);
  registerGetLead(server2);
  registerAnalyzeLead(server2);
  registerListSearches(server2);
}

// src/index.ts
var server = new McpServer({
  name: "sitebeacon",
  version: "0.2.2"
});
registerTools(server);
var transport = new StdioServerTransport();
await server.connect(transport);
