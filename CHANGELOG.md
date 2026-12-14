# Changelog

All notable changes to FREE SEARCH HUB are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added

- **13 novos provedores de busca** (total: 21): ScraperAPI, ScrapingBee e Zenrows (Google SERP via scraping/proxy), Zyte Search, Firecrawl, Context.dev, Linkup, SearchAPI.io, Serper, You.com, Parallel e Crawl4AI (Search APIs), e Apify (actor platform configurável via `APIFY_ACTOR_ID`/`APIFY_ACTOR_INPUT`). Base comum `SearchApiAdapter` para as APIs REST; SCRAPERAPI/ScrapingBee/Zenrows seguem o padrão dos adapters existentes.
- Chaves exclusivamente via variáveis de ambiente (`.env`, gitignored) — nenhuma credencial no código. `ConfigurationManager` carrega `.env` local e expõe `actorId`/`actorInput` no `ProviderConfig`.
- `ProviderFactory` registra os 21 provedores; `validateConfig` exige chave nos provedores pagos (Jina e Context.dev seguem opcionais) e `actorId` no Apify.
- **Auditoria operacional final dos 27 provedores**: inventário por categoria com autenticação, cotas, saldos externos, latência, taxa de sucesso e classificações (disponível, custo bloqueado, autenticação, temporário, sem configuração). DuckDuckGo recuperado em produção via fallback lite.
- **Saldos externos corrigidos**: Serper lê `GET google.serper.dev/account` com `X-API-KEY` (o endpoint `/usage` com Bearer retornava 403) e aceita `balance`/`credits`; Apify lê o envelope `data` da API v2 com `maxMonthlyUsageUsd`/`totalUsd`. Janela do Serper classificada como `nonrenewing`.
- **Priorização por saldo no motor**: Usage Monitor em modo `automatic` com `prioritizeProviders` e `reservePercent` 20 — o fallback ordena provedores pelo saldo externo confirmado, preservando reserva para buscas interativas.
- **Limpeza de contas temporárias**: remoção de `refino-visual` e pausa de `create` e dos projetos de descoberta órfãos em produção.
- `tests/unit/account-usage.test.ts` — cobertura dos formatos de saldo do Serper e do envelope do Apify.
- **Três provedores habilitados a custo zero**: Browserbase, HasData e Crawl4AI configurados com chaves reais e planos gratuitos confirmados administrativamente; limites diários conservadores de 20 tentativas cada. Removida a guarda `verifyFreeAccount` dos adaptadores Browserbase e HasData que impedia chamadas após a confirmação.
- **Spider integrado (28º provedor)**: novo adaptador `spider-adapter.ts` para `POST api.spider.cloud/search` (Bearer, resultados ranqueados sem fetch de páginas), registro no catálogo e na fábrica, rótulos no painel e no Usage Monitor. Permanece `cost_blocked` pois a API é pay-as-you-go sem franquia gratuita confirmada.
- Contagens de catálogo atualizadas para 28 provedores nos testes unitários e scripts e2e.
- **Quatro novos provedores integrados (32 no total)**: String (`POST request.usestring.ai/v1/search`, crédito gratuito único de US$ 5 sem cartão), Keenable (`POST api.keenable.ai/v1/search`, 100 mil requisições/mês grátis), TinyFish (`GET api.search.tinyfish.ai`, Hobby gratuito até 12 mil/dia) e ValueSERP (`GET api.valueserp.com/search`, créditos PAYG sem recarga automática, saldo via `/account`). Todos com limites diários conservadores; ValueSERP entrou também no monitoramento de saldo (`account-usage`).
- **Scrape.do integrado (33º provedor)**: `GET api.scrape.do/plugin/google/search` com token, resultados orgânicos estruturados e filtro de links de redirect do Google. Plano Free de 1.000 créditos/mês sem cartão; limite local de 10 tentativas diárias.
- **Yep integrado (34º provedor)**: `POST platform.yep.com/api/v1/search` no índice Ahrefs com highlights por resultado. US$ 15 de crédito gratuito sem cartão; limite local de 10 tentativas diárias.
- **Zenserp e Valyu integrados (36 provedores)**: Zenserp (`GET app.zenserp.com/api/v2/search`, SERP Google com franquia mensal gratuita, teto local de 2/dia) e Valyu (`POST api.valyu.ai/v1/search`, índice web + datasets, 1.000–2.000 créditos/mês gratuitos, teto de 20/dia).
- **Oxylabs integrado (37º provedor)**: `POST realtime.oxylabs.io/v1/queries` com Bearer e `source=google_search`. A chave autentica, mas a cota do plano retornou 429 e a modalidade gratuita não foi confirmada — permanece `cost_blocked` até confirmação administrativa.

### Changed

- **Capacidade dinâmica por provedor**: tetos diários locais revisados conforme a franquia gratuita confirmada — TinyFish e Keenable sobem para 200 tentativas/dia (12.000 req/dia e 100.000 req/mês externos), Scrape.do para 33/dia (1.000 créditos/mês), Valyu para 40/dia (1.000–2.000 créditos/mês). Novo teto mensal interno para provedores com franquia mensal comprovada: Firecrawl, Scrape.do e Valyu em 1.000/mês e Keenable em 100.000/mês. Provedores com crédito único, pré-pago ou franquia não confirmada mantêm tetos conservadores.
- **Anti-concentração no roteamento**: novo fator `Consumo diário acumulado` no `fallbackPlan` penaliza provedores sem teto diário local conforme o uso do dia, distribuindo pesquisas entre alternativas equivalentes. O motivo entra em `priorityReasons` junto aos demais fatores.
- **Cota por consumidor configurável até 50/dia**: `dailySearchLimit` aceita 1–50 (antes 1–20). O padrão continua 20/dia e o teto agregado de 200/dia permanece, preservando isolamento e reserva de descoberta (`limite − 2`).

### Fixed

- Painel admin: campo de busca de clientes ganha atributos anti-autofill (`data-lpignore`, `data-1p-ignore`) e é limpo ao entrar na aba, corrigindo filtro residual entre navegações.
- ScrapingBee: removido `extra_params=num=...` (parâmetro não suportado causava HTTP 400).
- Zyte: URLs relativas `/goto?...` agora são absolutizadas para `https://www.google.com/...`.

### Validation

- 308 testes unitários + 8 de integração; typecheck, lint, build, npm pack e `wrangler deploy --dry-run` aprovados.
- Benchmark local controlado dos provedores sem chave (DuckDuckGo, Parallel, Context.dev, Exa, You.com, Hacker News): 3 consultas representativas cada — Exa respondeu 3/3 localmente (confirma que o 403 é restrição a IPs Cloudflare), You.com manteve 429 de plano, demais com 5 resultados válidos em ~0,4–1,5s.
- Evidências em `Downloads/Evidencias/SEARCH-PROVIDERS/AUDITORIA-OPERACIONAL-FINAL/`.

---

## [1.1.0] — 2026-12-13 — ETAPA 02 Plug & Play

### Added

- **Onboarding automático Plug & Play**: `POST /api/register` cria conta, projeto, provisiona API Key individual (`fsh_...`), configura descoberta com consultas padrão e cota diária de 20 pesquisas — tudo em uma requisição idempotente.
- **API Key individual no painel**: Visualização mascarada, data de criação, último uso, botão copiar, rotação via `POST /api/account/key` (com `replace: true`).
- **Catálogo completo de 27 provedores**: `GET /api/account/provider-catalog` expõe nome, label, categoria, autenticação, documentação, modalidade (`required`/`optional`/`none`), disponibilidade de adaptador e limite diário padrão.
- **BYOK — Conectar API Key**: `POST /api/account/connect-provider` com formulário simplificado (projeto, provedor, API Key). Validação automática: identifica provedor, resolve endpoint, configura auth, valida credencial, executa pesquisa de teste, registra resultado, vincula ao projeto, ativa no orquestrador, integra ao Discovery e telemetria.
- **Provedores compartilhados**: `GET /api/account/shared-providers` lista apenas elegíveis com cota, status, última validação e modo de acesso.
- **Dashboard com testador integrado**: Formulário `dashboardSearch` executa pesquisa autenticada, mostra resultados, provedor usado, latência, fallbacks, cota consumida e JSON expansível.
- **Menu da conta reorganizado**: Dashboard, Fontes, Descoberta, Provedores, Conectar API Key, Minha conta. Substitui "Como conectar" por "Conectar API Key" como experiência principal.
- **Preferência de pesquisa**: Seleção entre Automático, Priorizar meus provedores, Priorizar compartilhados, Somente meus provedores.
- **Endpoints administrativos preservados**: Compatibilidade total com consumidores existentes (Auto Job, Senha Freeroll Poker).

### Changed

- `POST /api/register` agora retorna `{ apiKey, projectId }` além da sessão.
- `POST /api/account/key` exige `replace: true` para rotacionar chave existente.
- Projeto de descoberta criado automaticamente no onboarding com `autoQueries: true`, intervalo 30 min, fontes web/rss/atom/sitemap/html.

### Validation

- ✅ 269 testes unitários + 8 integração (277 total)
- ✅ TypeScript, ESLint, build, npm pack
- ✅ Cloudflare deploy dry-run + produção (Worker `418e8565-cdf7-4a02-9050-9e9fd6e2ad1f`)
- ✅ Health check `degraded` (baseline operacional mantido: 10/14 elegíveis saudáveis)
- ✅ Consumidores existentes sem regressão (Auto Job 70 pesquisas, Senha Freeroll Poker 59 pesquisas atribuídas)
- ✅ Custo adicional: R$ 0,00

---

## [1.0.1] — 2026-12-10

### Fixed (P1 — DuckDuckGo returning a single result per query)

- **DuckDuckGo HTML parser triplication** (`src/adapters/duckduckgo-adapter.ts`): `parseHtmlResults` iterated `.result__snippet, .result__url, .result__title`, emitting each real result three times (30 records for 10 real results). It now iterates each `.result` container exactly once, preserving document order, title, URL and snippet, and discarding entries without a title or a valid URL. Supports HTML variations (`a.result__a`, relative `/l/` hrefs, absolute redirect hrefs, `&amp;` entities, `.result__url` text fallback).
- **DuckDuckGo redirect URLs not decoded**: result URLs were left as `duckduckgo.com/l/?uddg=...` redirects. `cleanUrl` now decodes the `uddg` parameter and returns the real destination, validates `http(s)` URLs, and returns `null` for invalid entries so they are discarded.
- **Deduplication collapsed all DuckDuckGo results into one** (`src/core/result-processor.ts`): the deduplication key dropped the entire querystring, so every `duckduckgo.com/l/?uddg=...` URL mapped to `https://duckduckgo.com/l`. The key now decodes `uddg` (recursively, depth-limited) before normalising, preserves meaningful query parameters (sorted, so parameter order does not matter), strips only known tracking parameters (`utm_*`, `fbclid`, `gclid`, …), and preserves path case. Distinct destinations are no longer merged; the same destination reached via redirect/direct/trailing-slash/tracking variants still deduplicates.

### Tests

- New regression suite `tests/unit/duckduckgo-regression.test.ts` (12 tests, deterministic fixtures, no network): 10-results-in/10-out parsing, duplicate removal, distinct `uddg` destinations, same-destination deduplication, invalid URL/title handling, multi-query independence, fallback when DuckDuckGo fails, HTML variations, ordering and limits.
- Updated `tests/unit/result-processor.test.ts` expectations for the corrected key (path case preserved, meaningful query parameters preserved, tracking parameters stripped).
- Full unit suite: **215 tests passed** (14 files). Integration: 6 passed, 7 skipped (no API keys). Real DuckDuckGo smoke test: 10 valid results per query after deduplication (was 1 in v1.0.0).

### Compatibility

- Public API unchanged (exports, `SearchQuery`/`SearchOptions`/`SearchResponse`/`NormalizedSearchResult` shapes). No consumer changes required. Fallback, circuit breaker, cache TTL, quotas, retry, timeout and shutdown behaviour preserved. No new dependencies.

---

## [1.0.0] — 2026-12-10

### First stable release

#### Core engine
- `SearchEngine` with full provider lifecycle (init, search, shutdown)
- `createSearchEngine(config?)` factory — async, initialises storage and providers
- `getSearchEngine(config?)` singleton factory
- `resetSearchEngine()` to clear the singleton (useful in tests)

#### Providers (8 total)
- **Brave Search** — official REST API, 2 000 req/month free tier, requires API key
- **Tavily** — official REST API, 1 000 req/month free tier, requires API key
- **Exa** — neural + keyword search, 1 000 req/month free tier, requires API key
- **Jina AI Search** — 10 000 req/month free tier, API key optional
- **DuckDuckGo** — HTML scraping, unlimited, no key required
- **RSS** — feed parsing via `rss-parser`, no key required
- **Atom** — feed parsing via cheerio XML mode, no key required
- **Sitemap XML** — XML parsing via xml2js, no key required

#### Fallback and resilience
- Priority-ordered provider fallback with configurable `maxFallbacks`
- Circuit breaker per provider: CLOSED → OPEN → HALF_OPEN → CLOSED
- Quota manager: monthly and daily limits tracked in persistent storage
- Exponential backoff retry in base adapter (configurable `maxRetries`)
- Non-fatal cache write failures (search continues on storage error)

#### Result processing
- `ResultNormalizer` — scoring by position, provider score, recency, include/exclude domains
- `DeduplicationEngine` — deduplication by normalised URL (strips trailing slash, lowercases)

#### Cache
- Integrated into `SearchEngine.search()`
- SHA-256 key from semantic query fields (excludes `maxResults`)
- Query normalised before hashing (lowercase, trim)
- `clearCache()` and `invalidateCacheKey(query)` public methods
- Write failures are non-fatal
- Configurable TTL (`CACHE_TTL_SECONDS`, default 300 s)

#### Storage
- `SQLiteStorageManager` — WAL mode, full schema (quota, cache, metrics, health, discovered URLs)
- `JsonStorageManager` — automatic fallback when SQLite is unavailable
  - Write lock via promise chain (no race conditions)
  - Atomic write via `.tmp` + rename
  - Flush-on-close guarantees no data loss
- Auto-detection: SQLite attempted first, JSON fallback on failure

#### Security
- SSRF protection in RSS/Atom/Sitemap adapters
  - Blocks private IP ranges (10.x, 172.16-31.x, 192.168.x, 127.x, 169.254.x)
  - Blocks cloud metadata endpoints (169.254.169.254, metadata.google.internal, etc.)
  - Redirect loop protection (configurable `maxRedirects`)
- Pino log redaction for `apiKey`, `authorization`, `token`, `password`, `secret`, `cookie`
- HTTP API: rate limiting (100 req/min), Helmet security headers, Bearer token auth

#### HTTP API (Fastify)
- `POST /api/search` — execute search
- `GET /api/health` — service health check
- `GET /api/providers` — provider status and quotas
- `GET /api/metrics` — search metrics
- `POST /api/providers/:name/enable|disable` — runtime provider management
- CORS, rate limiting, static file serving for admin panel

#### Package
- ESM-only, `"type": "module"`
- Sub-path exports: `/types`, `/core`, `/providers`, `/adapters`, `/storage`, `/config`
- Full TypeScript declarations (`.d.ts` + source maps)
- 28 public exports
- Node.js >= 20

#### Tests
- 202 unit tests across 13 files (all mocked, no network)
- 6 real integration tests (DuckDuckGo, RSS, Atom, Sitemap, Jina public)
- 7 integration tests skip automatically without API keys (Brave, Tavily, Exa, Jina+key)
- Separate `vitest.integration.config.ts` for real network tests

---

### Release candidate hardening

#### Fixed
- **Partial config crash**: `new SearchEngine(partial)` / `createSearchEngine(partial)` / `createServer(partial)` now merge overrides over environment defaults via `resolveAppConfig()` instead of casting an incomplete object to `AppConfig` (previously `config.fallback.providers` threw at runtime). The `providers` map, when provided, replaces the whole set and each entry is validated with schema defaults.
- **Storage singleton leak**: `SearchEngine.shutdown()` now releases the module-level storage backend, so a subsequent engine no longer reuses a closed instance.
- **HTTP entrypoints**: `npm start`/`npm run dev` now execute `dist/cli.js`/`src/cli.ts` (previously `index.js`, which has no side effects). `isMainModule` detection in `api/server.ts` now works on Windows.
- **Admin panel assets**: `publicDir` resolves `dist/public` inside the packed tarball (previously pointed to unpackaged `<root>/public`, breaking `fastify-static` for consumers).
- **Jina AI without API key**: `requiresApiKey` corrected to `false` in the factory and adapter, matching documented behaviour (works without key at reduced rate limit).
- **Fallback on auth errors**: HTTP 401/403 from one provider no longer aborts the entire fallback chain — the next provider is tried.
- **`logLevel: 'silent'`**: added to the config schema (valid Pino level used in tests/embeddings).

#### Added
- **Metrics recording**: every provider attempt (`search` operation, success/failure, latency, error) and cache hit (`cache`/`search-hit`) is persisted via `storage.recordMetric()` when `metrics.enabled` is true; `cleanupMetrics(retentionDays)` runs on engine init. `getMetrics()` and `GET /api/metrics` now return real data.
- **`free-search-hub/api` subpath export**: programmatic access to `createServer()`/`startServer()` (Fastify).
- **`resolveAppConfig()`** export from `free-search-hub/config`.
- `CHANGELOG.md` included in the npm package (`files`).

#### Changed
- `better-sqlite3` moved to `optionalDependencies` — install no longer fails on Node versions without prebuilt binaries (e.g. Node 26+); JSON storage fallback engages automatically.
- Removed unused `ioredis` dependency (Redis support was never implemented; `cache.redisUrl` remains reserved in config).
- `build` script now cleans `dist/` before compiling.
- Package `author` field filled.

---

## Upgrade notes

**1.0.0 → 1.0.1**: drop-in patch.sem alterações de API pública — consumidores não precisam mudar código. Apenas passe a consumir a nova versão/tag (ver relatório de integração). DuckDuckGo passa a retornar múltiplos resultados reais por query, com URLs de destino já decodificadas (sem redirect `uddg`).

This was the initial public release in 1.0.0. No prior version existed before it.

---

## Known limitations

See `README.md → Limitações conhecidas` for the current list.
