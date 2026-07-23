import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getApiClient } from "../api-client.js";

export function registerSearchLeads(server: McpServer) {
  server.tool(
    "search-leads",
    "Search for scored local-business leads by category and location (worldwide). Costs 2 credits, refunded if the search fails. " +
      "Returns businesses with lead score/grade, opportunity+fit insight, website status " +
      "(HAS_WEBSITE | NO_WEBSITE | THIRD_PARTY), detected tech stack and ad platforms, " +
      "Google Business Profile issues, rating/review data, and phone numbers from GBP. " +
      "The response includes a searchId — pass it to get-lead / analyze-lead / list-searches " +
      "to reuse these results without paying for a new search.",
    {
      keyword: z.string().describe('Business category to search, e.g. "auto repair"'),
      location: z
        .string()
        .describe('Where to search: a ZIP/postal code ("78401") or freeform city ("Corpus Christi, TX", "Madrid, Spain") — worldwide, pair non-US postal codes with the `country` param'),
      searchMode: z
        .enum(["website", "reputation", "gmb"])
        .optional()
        .describe(
          "Lead qualification mode: website = businesses with missing/third-party websites (default), " +
            "reputation = low-rated businesses (combine with maxRating), gmb = incomplete Google Business Profiles"
        ),
      radiusMeters: z
        .number()
        .min(100)
        .max(50000)
        .optional()
        .describe("Search radius in meters (default 5000, max 50000)"),
      maxRating: z
        .string()
        .optional()
        .describe('For reputation mode: only return businesses rated at or below this, e.g. "4.0"'),
      country: z
        .string()
        .length(2)
        .optional()
        .describe('ISO-3166-1 alpha-2 country code for non-US postal codes, e.g. "TH"'),
      teamId: z
        .string()
        .optional()
        .describe("Charge a team credit pool instead of personal credits (must be a member)"),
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
        teamId,
      });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );
}
