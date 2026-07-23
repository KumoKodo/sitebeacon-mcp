import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getApiClient } from "../api-client.js";

export function registerListSearches(server: McpServer) {
  server.tool(
    "list-searches",
    "List past lead searches (free). Without searchId, returns summaries of recent searches " +
      "(keyword, location, mode, result count, date). With searchId, returns that search's full " +
      "stored results — the same scored businesses search-leads returned, at no credit cost. " +
      "ALWAYS check here before running search-leads for a query you may have already run.",
    {
      searchId: z
        .string()
        .optional()
        .describe("Return the full stored results of this specific past search"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Max number of search summaries to return (default 20)"),
    },
    async ({ searchId, limit }) => {
      const client = getApiClient();
      const result = searchId
        ? await client.get(`/api/agent/searches/${encodeURIComponent(searchId)}`)
        : await client.get(`/api/agent/searches${limit ? `?limit=${limit}` : ""}`);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );
}
