# PROVIDER AUDIT — 2026-12-14 (produção real)

Fonte: GET /api/admin/dashboard + testes controlados POST /api/search (consumer key).

## Inventário (27 provedores — confirmado)

| Provedor | Status | Exec/Succ | Último erro | Classificação |
|---|---|---|---|---|
| brave | cost_blocked | 0/0 | — | custo zero não confirmado (política de cobrança da chave) |
| tavily | cost_blocked | 7/0 | PAYGO zero sem confirmação | conta Researcher 998/1000 restantes, mas excedente não confirmado → restrito |
| exa | auth_error | 16/6 | Authentication failed: 403 | chave rejeitada por api.exa.ai e MCP; último sucesso 2026-12-11. Requer nova credencial válida — não rotacionada automaticamente |
| jina | cost_blocked | 0/0 | — | busca exige chave com cobrança verificada |
| scraperapi | cost_blocked | 0/0 | — | saldo 4.875/5.000 mas plano não confirmado como gratuito |
| scrapingbee | cost_blocked | 0/0 | — | 971/1000 restantes, créditos possivelmente de teste → restrito |
| zenrows | cost_blocked | 0/0 | — | custo zero não confirmado |
| apify | cost_blocked | 0/0 | — | custo zero não confirmado |
| zyte | cost_blocked | 0/0 | — | custo zero não confirmado |
| firecrawl | available | 45/44 | timeout isolado | verified-free |
| contextdev | available | 14/11 | 429 com retry-after | verified-free, cooldown funciona |
| linkup | cost_blocked | 0/0 | — | custo zero não confirmado |
| searchapi | cost_blocked | 0/0 | — | custo zero não confirmado |
| serper | cost_blocked | 0/0 | — | custo zero não confirmado |
| youcom | temporary_error | 11/1 | Rate limited (429) | cooldown ativo até ~06:55 UTC; quota diária 1/100 mas API rejeita — provável limite de plano/free tier |
| parallel | available | 231/228 | 429 transitório | verified-free, melhor desempenho |
| crawl4ai | unconfigured | 0/0 | — | sem credencial |
| duckduckgo | operational_error→em recuperação | 19/8 histórico | timeout 10s / Too many subrequests | correção: orçamento de subrequests (d6f4f81) + timeout 20s + fallback lite.duckdropgo.com (este commit) |
| rss | available | 757/750 | 403 isolado python.org | verified-free |
| atom | available | 19/18 | documento inválido | verified-free |
| sitemap | available | 128/111 | timeout | verified-free |
| langsearch | available | 9/9 | — | verified-free |
| hasdata | unconfigured | 0/0 | — | sem credencial |
| browserbase | unconfigured | 0/0 | — | sem credencial |
| socialcrawl | available | 5/5 | — | verified-free |
| apish | available | 6/6 | — | verified-free |
| hackernews | available | 8/8 | — | verified-free |

## Resumo
- Operacionais (available): 10 — firecrawl, contextdev, parallel, rss, atom, sitemap, langsearch, socialcrawl, apish, hackernews
- Cost blocked (custo zero não comprovado): 11
- Auth error: 1 (exa — credencial inválida, não substituída)
- Temporary error: 1 (youcom — rate limit com cooldown)
- Unconfigured: 3 (crawl4ai, hasdata, browserbase)
- Recuperação em andamento: duckduckgo (fallback lite implementado; re-teste após cooldown 06:27 UTC)

## Ações de código
- `src/core/subrequest-budget.ts` — orçamento de subrequests por execução (commit d6f4f81)
- `src/adapters/duckduckgo-adapter.ts` — timeout 20s, maxRetries 1, fallback para lite.duckduckgo.com/lite/ com parser próprio
- Cooldowns/circuit breaker já existentes confirmados em produção ("Aguarde até ..." nas respostas 503)
