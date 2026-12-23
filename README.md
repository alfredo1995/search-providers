# Search Providers

An independent, self-hostable TypeScript gateway for search, crawl, scrape, extract and map operations. It routes requests across eligible providers using quotas, caching, single-flight deduplication, fallback and circuit breakers.

The software is MIT-licensed. Third-party services have their own terms and pricing. Free-only routing is a policy, not a guarantee that external accounts or hosting will never incur charges. Verify each account's limits and disable paid usage before enabling it. No hosted instance is required or promised.

## Quick start

Requires Node.js 20+ and npm. Clone this repository, then run:

```sh
npm ci
cp .env.example .env
npm run dev:admin
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`. Configure local secrets before starting the service: `ADMIN_API_KEY` for administration, `API_KEY` or an issued consumer key for requests, and a random `BYOK_ENCRYPTION_KEY` of at least 32 characters for provider credentials. Never commit real keys. For local JSON storage, set `DATABASE_URL=json:./data/free-search-hub.json`.

The local dashboard is at http://localhost:3000 and health is available at `/api/health`.

## Architecture

| Module | Responsibility |
| --- | --- |
| `src/api/` | Fastify HTTP API, authentication and validation |
| `src/core/` | Routing, fallback, circuit breakers, quotas and caching |
| `src/providers/`, `src/adapters/` | Provider catalog and adapters |
| `src/discovery/` | Source discovery, scoring and revalidation |
| `src/storage/` | Local persistence |
| `src/cloud/` | Optional Cloudflare Workers and Durable Objects |
| `public/` | Dashboard |
| `sdk/` | TypeScript and Python clients |

The local server and optional cloud runtime share handlers but maintain separate state. Cloud deployment is not required.

## API

```sh
curl -X POST http://localhost:3000/api/search \
  -H "Authorization: Bearer $FSH_CONSUMER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"query":"Node.js documentation","options":{"category":"search","maxResults":5}}'
```

Set the consumer key in your local environment first.

| Endpoint | Purpose |
| --- | --- |
| GET /v1/health | Gateway health |
| GET /v1/openapi.json | OpenAPI specification |
| POST /v1/search | Search |
| POST /v1/scrape | Extract public HTTP content |
| POST /v1/map | Discover URLs |
| POST /v1/crawl | Bounded crawling |
| POST /v1/extract | Structured extraction |
| GET /v1/providers | Provider inventory |
| GET /v1/quotas | Quotas |
| GET /v1/usage | Usage |

See [gateway documentation](./docs/GATEWAY.md), [TypeScript SDK](./sdk/typescript/search-providers-client.ts) and [Python SDK](./sdk/python/search_providers_client.py).

## Embedded client

```typescript
import { createHubClient } from 'free-search-hub';

const hub = createHubClient({
  baseUrl: 'http://localhost:3000',
  apiKey: process.env.FSH_CONSUMER_KEY,
});
const response = await hub.search({
  query: 'Node.js documentation',
  options: { category: 'search', maxResults: 5 },
});
console.log(response.results);
```

The package also exposes an embedded search engine. Build a local tarball with `npm pack`; this does not publish to npm.

## Development

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Integration tests can contact real providers; run them only with isolated configuration and verified zero-cost limits. See [contributing](./CONTRIBUTING.md).

## Provider terms and responsible use

Consult the [provider catalog](./PROVIDERS.md) before enabling adapters. Respect applicable terms, robots directives, rate limits, privacy and copyright. Do not bypass access controls. Do not assume a free tier permits redistribution or commercial use. Keep provider credentials private and use only authorized accounts. Report vulnerabilities privately as described in [SECURITY.md](./SECURITY.md).

## Further documentation

- [Operations guide (Portuguese)](./OPERACAO.md)
- [Project status (historical)](./PROJECT_STATUS.md)
- [Usage monitor](./USAGE_MONITOR.md)
- [Code of conduct](./CODE_OF_CONDUCT.md)

## License

[MIT](./LICENSE). The software is provided as is, without warranty.
