import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerSearchLeads } from "./search-leads.js";
import { registerGetLead } from "./get-lead.js";
import { registerAnalyzeLead } from "./analyze-lead.js";
import { registerListSearches } from "./list-searches.js";

export function registerTools(server: McpServer) {
  registerSearchLeads(server);
  registerGetLead(server);
  registerAnalyzeLead(server);
  registerListSearches(server);
}
