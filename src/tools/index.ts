import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerSearchLeads } from "./search-leads.js";
import { registerEnrichLeads } from "./enrich-leads.js";
import { registerGetLead } from "./get-lead.js";
import { registerAnalyzeLead } from "./analyze-lead.js";
import { registerListSearches } from "./list-searches.js";
import { registerCrmTools } from "./crm.js";
import { registerOutreachTools } from "./outreach.js";

export function registerTools(server: McpServer) {
  registerSearchLeads(server);
  registerEnrichLeads(server);
  registerGetLead(server);
  registerAnalyzeLead(server);
  registerListSearches(server);
  // CRM read/write: save-lead, list-crm-leads, get-crm-lead, update-lead
  registerCrmTools(server);
  // Outreach pipeline: find-contact, ai-visibility, website-audit
  registerOutreachTools(server);
}
