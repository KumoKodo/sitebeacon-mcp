import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTools } from "./tools/index.js";

const server = new McpServer({
  name: "sitebeacon",
  version: "0.2.0",
});

registerTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
