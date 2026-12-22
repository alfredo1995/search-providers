# SEARCH PROVIDERS — Free Search & Crawl Gateway (`/v1`)

Independent, zero-cost-first HTTP gateway for **Search**, **Scrape**, **Map**, **Crawl**, and **Extract**.

## Endpoints

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/v1/health` | `GET` | Public | Health status and per-operation readiness |
| `/v1/openapi.json` | `GET` | Public | OpenAPI 3.1.0 specification |
| `/v1/free-tiers/catalog` | `GET` | Bearer / Session | Auditable free & open-source provider catalog (no auto-signup) |
| `/v1/providers` | `GET` | Bearer / Session | 53-provider inventory + operation capabilities + local `free-http` engine |
| `/v1/quotas` | `GET` | Bearer / Session | Per-provider quotas separated by unit (never mixes incompatible units) |
| `/v1/usage` | `GET` | Bearer / Session | Tenant-isolated usage, cache hit rate, estimated saved requests |
| `/v1/search` | `POST` | Bearer / Session | Search router with free-only guard, fallback, cache & single-flight dedup |
| `/v1/scrape` | `POST` | Bearer / Session | SSRF-safe HTTP/Cheerio scrape with `robots.txt` and cache |
| `/v1/map` | `POST` | Bearer / Session | Sitemap + same-origin link discovery (bounded, SSRF-safe) |
| `/v1/crawl` | `POST` | Bearer / Session | Bounded BFS crawl (`maxDepth <= 3`, `maxPages <= 25`, `maxDurationMs <= 30000`) |
| `/v1/extract` | `POST` | Bearer / Session | Deterministic extraction via CSS selectors, JSON-LD, OpenGraph, and meta tags |

Legacy `/api/*` routes remain intact for full backward compatibility.

## Self-Hosted Quick Start

```bash
npm install
npm run build
HOST=0.0.0.0 PORT=3000 npm run start:admin
```

Configure optional keys via environment variables (see `.env.example`). Never commit secrets.

## Free-Only Policy & Safety Limits

- The gateway enforces `zeroCostOnly: true` for managed execution.
- Public HTTP operations block loopback, private/link-local IPv4, IPv6 literals, non-standard ports, embedded URL credentials, and redirect hops to restricted targets.
- `robots.txt` is respected by default (`respectRobotsTxt: true`).
- Providers requiring billing confirmation remain blocked until explicitly verified.
- No accounts are created automatically and no terms are accepted automatically.

## SDK Usage

- **TypeScript**: `sdk/typescript/search-providers-client.ts`
- **Python**: `sdk/python/search_providers_client.py`
