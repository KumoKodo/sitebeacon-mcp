import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getApiClient } from "../api-client.js";

const asText = (result: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
});

export function registerCrmTools(server: McpServer) {
  server.tool(
    "save-lead",
    "Save a lead from a previous search-leads call into the SiteBeacon CRM (free). Returns a " +
      "leadId — required by find-contact, update-lead, and the rest of the outreach pipeline. " +
      "Saving is idempotent: re-saving the same business returns the existing lead.",
    {
      placeId: z.string().describe("The lead's place_id from search-leads results"),
      searchId: z
        .string()
        .optional()
        .describe("The search that returned this lead (faster; otherwise recent searches are scanned)"),
      category: z
        .string()
        .optional()
        .describe('Business category for outreach context (defaults to the originating search keyword, e.g. "pet grooming")'),
      city: z
        .string()
        .optional()
        .describe('City for outreach context (defaults to the originating search location, e.g. "Corpus Christi, TX")'),
      teamId: z.string().optional().describe("Save into a team CRM instead of the personal one (must be a member)"),
    },
    async ({ placeId, searchId, category, city, teamId }) => {
      const client = getApiClient();
      return asText(await client.post("/api/agent/leads", { placeId, searchId, category, city, teamId }));
    }
  );

  server.tool(
    "list-crm-leads",
    "List saved CRM leads (free). Personal CRM by default; pass teamId for a team CRM. " +
      "Optionally filter by status.",
    {
      teamId: z.string().optional().describe("List a team's CRM instead of the personal one (must be a member)"),
      status: z
        .enum(["New Lead", "Contacted", "Responded", "Meeting Scheduled", "Proposal Sent", "Closed - Won", "Closed - Lost"])
        .optional()
        .describe("Filter by pipeline status"),
      limit: z.number().int().min(1).max(200).optional().describe("Max leads to return (default 50)"),
    },
    async ({ teamId, status, limit }) => {
      const client = getApiClient();
      const params = new URLSearchParams();
      if (teamId) params.set("teamId", teamId);
      if (status) params.set("status", status);
      if (limit) params.set("limit", String(limit));
      const qs = params.toString();
      return asText(await client.get(`/api/agent/leads${qs ? `?${qs}` : ""}`));
    }
  );

  server.tool(
    "get-crm-lead",
    "Get one saved CRM lead by leadId (free), including its outreach pipeline state: track " +
      "routing, verified social pages from find-contact, AI-visibility verdict, and PageSpeed scores.",
    {
      leadId: z.string().describe("The CRM lead id (from save-lead or list-crm-leads)"),
    },
    async ({ leadId }) => {
      const client = getApiClient();
      return asText(await client.get(`/api/agent/leads/${encodeURIComponent(leadId)}`));
    }
  );

  server.tool(
    "update-lead",
    "Update a saved CRM lead (free): pipeline status, notes, and/or contact email.",
    {
      leadId: z.string().describe("The CRM lead id"),
      status: z
        .enum(["New Lead", "Contacted", "Responded", "Meeting Scheduled", "Proposal Sent", "Closed - Won", "Closed - Lost"])
        .optional()
        .describe("New pipeline status"),
      notes: z.string().max(5000).optional().describe("Notes to store on the lead (replaces existing notes)"),
      contactEmail: z.string().optional().describe("Set/replace the lead's contact email"),
    },
    async ({ leadId, status, notes, contactEmail }) => {
      const client = getApiClient();
      return asText(
        await client.patch(`/api/agent/leads/${encodeURIComponent(leadId)}`, { status, notes, contactEmail })
      );
    }
  );
}
