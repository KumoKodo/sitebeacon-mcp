import { z } from "zod";

// API-mode only, deliberately: unlike the Kodokyo MCP there is no
// direct-DB mode, because every credit-bearing action must flow through
// the SiteBeacon API's credit system. A DB mode would be a free side
// door around it.
const ConfigSchema = z.object({
  apiKey: z.string().min(1, "SITEBEACON_API_KEY is required"),
  apiUrl: z.string().min(1),
});

export type Config = z.infer<typeof ConfigSchema>;

let _config: Config | null = null;

export function getConfig(): Config {
  if (!_config) {
    _config = ConfigSchema.parse({
      apiKey: process.env.SITEBEACON_API_KEY,
      apiUrl: process.env.SITEBEACON_API_URL || "https://www.sitebeacon.ai",
    });
  }
  return _config;
}
