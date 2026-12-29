import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getApiClient } from "../api-client.js";

const asText = (result: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
});

export function registerOutreachTools(server: McpServer) {
  server.tool(
    "find-contact",
    "Run SiteBeacon's Find Contact hunt on a saved CRM lead (save-lead first). For leads WITH a " +
      "real website: free PageSpeed scoring + track routing, then an email scrape of their site " +
      "(1 credit ONLY if an email is found), falling back to the social hunt. For leads with NO " +
      "website / a third-party page: social discovery (3 credits, refunded on failure) — finds " +
      "their Facebook/Instagram identity-matched against their Google listing, plus any real " +
      "unlinked website. Returns contact channels and a rendered, honesty-gated first-touch " +
      "message. NOTE: Facebook/Instagram sends are always human-executed (Meta terms) — the " +
      "message is a draft for a person to review and send, never auto-sent.",
    {
      leadId: z.string().describe("The CRM lead id (from save-lead)"),
      category: z.string().optional().describe('Override the business category context, e.g. "pet grooming"'),
      city: z.string().optional().describe('Override the city context, e.g. "Corpus Christi, TX"'),
      teamId: z.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)"),
      force: z.boolean().optional().describe("Re-run discovery on an already-verified lead (charges again)"),
    },
    async ({ leadId, category, city, teamId, force }) => {
      const client = getApiClient();
      return asText(await client.post("/api/outreach/find-contact", { leadId, category, city, teamId, force }));
    }
  );

  server.tool(
    "ai-visibility",
    "Check whether an AI assistant (with live web search) recommends businesses for a category + " +
      "city — the basis of SiteBeacon's honest \"AI doesn't know you exist\" outreach angle. Costs " +
      "3 credits per category+city; re-running within 30 days is free. Also stamps aiMentioned on " +
      "all of your saved leads matching that category+city.",
    {
      category: z.string().describe('Business category, e.g. "pet grooming"'),
      city: z.string().describe('City, e.g. "Corpus Christi, TX" or "Trieste"'),
      language: z
        .string()
        .optional()
        .describe(
          'Language the simulated customer asks in, e.g. "Italian" — a Trieste customer asking in Italian gets a different answer set than an English query. Defaults to the account\'s outreach-language setting, else English. Each language is cached separately.'
        ),
      teamId: z.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)"),
    },
    async ({ category, city, language, teamId }) => {
      const client = getApiClient();
      return asText(await client.post("/api/outreach/aivis", { category, city, language, teamId }));
    }
  );

  server.tool(
    "set-lead-status",
    "Record outreach status on a saved lead (free) — the write half of compliance. Actions: " +
      "'sent' (logs a touch + schedules the follow-up cadence), 'replied' (stops the cadence), " +
      "'no-thanks' (adds a PERMANENT do-not-contact suppression — the lead can never be drafted or " +
      "hunted again, in any channel, agent or UI), 'clear' (undo sent/replied; does NOT un-suppress). " +
      "Always record 'no-thanks' the moment a prospect objects.",
    {
      leadId: z.string().describe("The CRM lead id (team access is derived from the lead)"),
      action: z
        .enum(["sent", "replied", "no-thanks", "clear"])
        .describe("The status to record"),
    },
    async ({ leadId, action }) => {
      const client = getApiClient();
      return asText(await client.post("/api/outreach/status", { leadId, action }));
    }
  );

  server.tool(
    "website-audit",
    "Run a full website audit for a lead with a real site (2 credits): Google PageSpeed metrics " +
      "(performance/SEO/accessibility/best practices), critical issues, opportunities, and a " +
      "ready-to-use sales pitch. Slow — PageSpeed loads the site twice, allow up to 3 minutes.",
    {
      websiteUrl: z.string().describe("The lead's website URL"),
      businessName: z.string().describe("The business name (used in the generated pitch)"),
      teamId: z.string().optional().describe("Charge a team credit pool instead of personal credits (must be a member)"),
    },
    async ({ websiteUrl, businessName, teamId }) => {
      const client = getApiClient();
      return asText(
        await client.post("/api/ai/website-audit", {
          websiteUrl,
          businessName,
          selectedContextId: teamId || "individual",
        })
      );
    }
  );
}
