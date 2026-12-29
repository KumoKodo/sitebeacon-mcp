import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getApiClient } from "../api-client.js";

export function registerSearchLeads(server: McpServer) {
  server.tool(
    "search-leads",
    "Search for local-business leads by category and location (worldwide). Two levels of detail:\n" +
      "- detail=\"preview\" (default): 1 credit for up to 20 businesses per page with name, address, " +
      "rating, review count and coordinates, worst-rated first. Page on with `offset` (0, 20, 40; Google " +
      "stops at 60). Then call enrich-leads with the place_ids worth a closer look (1 credit each). " +
      "Cheapest way to cover a market. Refunded if the page is empty.\n" +
      "- detail=\"full\": 2 credits for up to 20 fully scored leads: lead score/grade, opportunity+fit insight, " +
      "website status (HAS_WEBSITE | NO_WEBSITE | THIRD_PARTY), tech stack, ad platforms, Google Business " +
      "Profile issues and GBP phone numbers. Refunded if the search fails. An identical full search within " +
      "24 hours is free.\n" +
      "Full results and enriched leads come with a searchId for get-lead / analyze-lead / list-searches.",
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
      detail: z
        .enum(["preview", "full"])
        .optional()
        .describe('"preview" (default, 1 credit a page, enrich chosen rows with enrich-leads) or "full" (2 credits, 20 scored leads)'),
      offset: z
        .number()
        .int()
        .min(0)
        .max(59)
        .optional()
        .describe("Preview only: rows to skip. Use the nextOffset from the previous page (0, 20, 40)."),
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
        offset,
      });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );
}
