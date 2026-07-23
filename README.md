# SiteBeacon MCP Server

[![npm](https://img.shields.io/npm/v/%40kumokodo%2Fsitebeacon-mcp)](https://www.npmjs.com/package/@kumokodo/sitebeacon-mcp)

Drive [SiteBeacon](https://www.sitebeacon.ai)'s AI lead-gen engine from Claude Code, Claude Desktop, or any MCP-capable agent. This is a stdio MCP server that runs on your machine — every tool call hits the SiteBeacon API with your personal API key, and credits are charged exactly like web-app usage (same prices, same pools).

Full developer docs: **https://www.sitebeacon.ai/developers**

## Tools

| Tool | Credits | What it does |
|---|---|---|
| `search-leads` | **2** (refunded on failure) | Category + location (any city or postal code, worldwide) → scored leads with website status, tech stack, GBP issues, ratings, phone numbers |
| `get-lead` | free · **1** only if an email is found | Full detail for one lead, incl. contact-email enrichment (charge-on-success) |
| `analyze-lead` | **1** | AI deficiency analysis + outreach email draft for one lead |
| `list-searches` | free | Past searches and their stored results — reuse instead of re-searching |

## Setup

**1. Get an API key** — sign in at [sitebeacon.ai](https://www.sitebeacon.ai), go to **Account → API keys**, and create one (`sbk_…`). It's shown once — copy it immediately.

**2. Add the server to Claude Code:**

```sh
claude mcp add sitebeacon -e SITEBEACON_API_KEY=sbk_your_key_here -- npx -y @kumokodo/sitebeacon-mcp
```

Or in `.mcp.json` / Claude Desktop config:

```json
{
  "mcpServers": {
    "sitebeacon": {
      "command": "npx",
      "args": ["-y", "@kumokodo/sitebeacon-mcp"],
      "env": {
        "SITEBEACON_API_KEY": "sbk_your_key_here"
      }
    }
  }
}
```

That's it — ask your agent to "find 20 plumbers in Madrid with no website and analyze the top 3."

## Environment

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `SITEBEACON_API_KEY` | yes | — | Your personal key from Account → API keys |
| `SITEBEACON_API_URL` | no | `https://www.sitebeacon.ai` | Override for testing |

## REST API

The MCP server is a thin wrapper over `https://www.sitebeacon.ai/api/agent/*` (`Authorization: Bearer sbk_…`) — you can call those endpoints directly from anything that speaks HTTP. Endpoint reference, credit costs, and rate limits: https://www.sitebeacon.ai/developers

## Notes

- Successful searches are stored server-side, so `get-lead` / `analyze-lead` / `list-searches` reuse results without re-paying.
- Rate limits: 20 searches/min, 30 analyses/min, 100/min otherwise. No daily caps — your credit balance is the ceiling.
- Keys are revocable any time from Account → API keys.

## Developing

```sh
npm install
npm run build   # emits dist/index.js
npm run dev     # run from source
```

## Releasing (maintainers)

Publishing is automated via npm Trusted Publishing: bump the version in `package.json`, push, then tag `vX.Y.Z` and push the tag — `.github/workflows/publish.yml` builds and publishes with provenance.

MIT © KumoKodo
