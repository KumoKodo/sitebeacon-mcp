import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getApiClient } from "../api-client.js";

export function registerAnalyzeLead(server: McpServer) {
  server.tool(
    "analyze-lead",
    "Run SiteBeacon's AI deficiency analysis on one lead from a previous search-leads call. " +
      "Costs 1 credit. Returns a short opportunity summary, an opportunityScore (1-10), and a " +
      "personalized outreach email draft (subject + body) for the business.",
    {
      placeId: z.string().describe("The lead's place_id from search-leads results"),
      searchId: z
        .string()
        .optional()
        .describe("The search that returned this lead (faster; otherwise recent searches are scanned)"),
      teamId: z
        .string()
        .optional()
        .describe("Charge a team credit pool instead of personal credits (must be a member)"),
    },
    async ({ placeId, searchId, teamId }) => {
      const client = getApiClient();
      const result = await client.post("/api/agent/analyze", { placeId, searchId, teamId });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );
}
