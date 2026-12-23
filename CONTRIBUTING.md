# Contributing

Contributions to Search Providers are welcome. Discuss substantial changes in an issue before implementing them. Keep pull requests focused, explain the motivation and include regression tests.

## Local checks

Use Node.js 20 or newer and npm. Install dependencies with `npm install`, then run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Do not use live paid APIs in tests; mock provider responses. Never commit credentials, local databases, or account data.

Provider additions should document authentication, upstream terms, quotas, error handling and fallback behavior. Do not bypass access restrictions or assume a free tier is unlimited.

Use descriptive commit messages and disclose any checks that could not be run. Report security issues privately as described in SECURITY.md.
