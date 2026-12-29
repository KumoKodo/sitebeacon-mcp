import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getApiClient } from "../api-client.js";

export function registerEnrichLeads(server: McpServer) {
  server.tool(
    "enrich-leads",
    "Turn rows from a search-leads preview into fully scored leads: website status " +
      "(HAS_WEBSITE | NO_WEBSITE | THIRD_PARTY), phone, hours, lead score/grade, insight and Google " +
      "Business Profile issues. 1 credit per lead delivered; a lead that can't be looked up is free and " +
      "comes back in `missing`. Up to 20 place_ids per call. Pass the SAME keyword, radiusMeters and " +
      "searchMode as the preview, plus its location.lat/lng. Returns a searchId, so get-lead and " +
      "analyze-lead work on the enriched leads. If it answers `expired`, run the preview again.",
    {
      placeIds: z.array(z.string()).min(1).max(20).describe("place_id values from the preview rows"),
      keyword: z.string().describe("The keyword the preview search used"),
      lat: z.number().describe("location.lat from the preview response"),
      lng: z.number().describe("location.lng from the preview response"),
      radiusMeters: z
        .number()
        .min(100)
        .max(50000)
        .optional()
        .describe("The radius the preview used (default 5000)"),
      searchMode: z
        .enum(["website", "reputation", "gmb"])
        .optional()
        .describe("The searchMode the preview used (default website)"),
      maxRating: z.string().optional().describe("The maxRating the preview used, if any"),
      location: z
        .string()
        .optional()
        .describe("Optional label for list-searches, e.g. the preview's location text"),
      teamId: z
        .string()
        .optional()
        .describe("Charge a team credit pool instead of personal credits (must be a member)"),
    },
    async (args) => {
      const client = getApiClient();
      const result = await client.post("/api/agent/enrich", args);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );
}
