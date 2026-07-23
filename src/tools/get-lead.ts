import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getApiClient } from "../api-client.js";

export function registerGetLead(server: McpServer) {
  server.tool(
    "get-lead",
    "Get full detail for one lead from a previous search-leads call, including contact info " +
      "(phone from Google Business Profile, plus a contact email scraped from the business's " +
      "own website when it has one). Reading the lead is free; email enrichment costs 1 credit " +
      "ONLY if an email is actually found (a miss is free, and an already-enriched lead is " +
      "never re-charged). Set findEmail=false to skip enrichment entirely.",
    {
      placeId: z.string().describe("The lead's place_id from search-leads results"),
      searchId: z
        .string()
        .optional()
        .describe("The search that returned this lead (faster; otherwise recent searches are scanned)"),
      findEmail: z
        .boolean()
        .optional()
        .describe("Attempt contact-email enrichment (default true; 1 credit only on success)"),
      teamId: z
        .string()
        .optional()
        .describe("Charge a team credit pool instead of personal credits (must be a member)"),
    },
    async ({ placeId, searchId, findEmail, teamId }) => {
      const client = getApiClient();
      const params = new URLSearchParams({ placeId });
      if (searchId) params.set("searchId", searchId);
      if (findEmail === false) params.set("findEmail", "false");
      if (teamId) params.set("teamId", teamId);
      const result = await client.get(`/api/agent/lead?${params.toString()}`);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );
}
