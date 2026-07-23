import { getConfig } from "./config.js";

export class SiteBeaconClient {
  private apiUrl: string;
  private apiKey: string;

  constructor() {
    const config = getConfig();
    this.apiUrl = config.apiUrl.replace(/\/$/, "");
    this.apiKey = config.apiKey;
  }

  private async request(method: string, path: string, body?: unknown): Promise<unknown> {
    const url = `${this.apiUrl}${path}`;
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      // Agent-surface errors are JSON {message}; surface that text so the
      // calling model can react (e.g. "Insufficient credits").
      const text = await res.text().catch(() => "Unknown error");
      throw new Error(`SiteBeacon API ${res.status}: ${text}`);
    }

    return res.json();
  }

  async get(path: string): Promise<unknown> {
    return this.request("GET", path);
  }

  async post(path: string, body: unknown): Promise<unknown> {
    return this.request("POST", path, body);
  }

  async patch(path: string, body: unknown): Promise<unknown> {
    return this.request("PATCH", path, body);
  }
}

let _client: SiteBeaconClient | null = null;

export function getApiClient(): SiteBeaconClient {
  if (!_client) {
    _client = new SiteBeaconClient();
  }
  return _client;
}
