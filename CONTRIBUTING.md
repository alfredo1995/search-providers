# Contributing to Search Providers

Contributions are welcome from the community. Search Providers is a self-hostable, MIT-licensed free-tier quota router for search and crawl operations.

## Local development

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/alfredo1995/search-providers.git
cd search-providers
npm ci
npm run typecheck
npm test
npm run lint
```

Copy `.env.example` to `.env` and configure your own credentials if you need the HTTP server. Start it with `npm run dev:admin`. Keep all secrets outside Git and use an isolated local database.

## Changes and pull requests

1. Fork the repository and create a branch.
2. Explain the problem and your proposed change in an issue or pull request.
3. Add tests for behavior changes, especially quota reservations, provider fallback, cache and error handling.
4. Run the local checks above. Use mocked providers or verified free-tier accounts for integration tests, and never run tests against someone else's credentials or production data.
5. Open a pull request with the relevant evidence and any limitations.

For provider adapters, document supported operations, authentication, quota units, free-tier eligibility and how eligibility is verified. Respect service terms, robots.txt where applicable and rate limits. Do not add automatic account creation or introduce paid usage as a fallback.

## Security and licensing

Never commit API keys, passwords, cookies, session secrets, production databases or unredacted diagnostic captures. Follow [SECURITY.md](./SECURITY.md) when reporting vulnerabilities. Contributions are licensed under the existing [MIT license](./LICENSE).
