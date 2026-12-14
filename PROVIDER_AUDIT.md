# PROVIDER AUDIT — 2026-12-14 (produção real, auditoria final)

Fonte: GET /api/admin/dashboard + POST /api/providers/:provider/account + testes controlados POST /api/providers/:provider/test e POST /api/search (sessão administrativa de produção).

## Inventário (27 provedores — confirmado)

| Provedor | Categoria | Status | Auth | Cota diária/local | Limite externo | Saldo externo | Latência média | Sucessos/Tentativas | Classificação |
|---|---|---|---|---|---|---|---|---|---|
| brave | search | cost_blocked | Bearer | — | desconhecido | leitura 403 | — | 0/0 | custo zero não confirmado; endpoint de saldo recusa a chave |
| tavily | search | cost_blocked | Bearer | 2/dia | 1.000/mês Researcher | 998 restantes, PAYGO não confirmado | 685ms | 0/9 | conta Researcher com excedente possível → restrito |
| exa | search | auth_error | keyless (MCP) | — | franquia gratuita MCP | — | ~200ms | 6/19 | MCP `mcp.exa.ai` responde 403 a IPs Cloudflare; funciona fora do Worker. Bloqueio externo |
| jina | search | cost_blocked | Bearer | — | desconhecido | leitura 404 | — | 0/0 | busca exige chave com cobrança verificada |
| scraperapi | scraping | cost_blocked | query key | — | 5.000/mês | 4.875 restantes | — | 0/0 | saldo existe, plano gratuito não confirmado |
| scrapingbee | scraping | cost_blocked | header | — | 1.000/mês | 971 restantes, renova 25/12 | — | 0/0 | créditos possivelmente de teste → restrito |
| zenrows | scraping | cost_blocked | Bearer | — | desconhecido | leitura 404 | — | 0/0 | custo zero não confirmado |
| apify | scraping | cost_blocked | Bearer+actor | — | USD/mês | parser corrigido (envelope `data`) | — | 0/0 | plano do Actor não confirmado |
| zyte | scraping | cost_blocked | Basic | — | teste 30 dias | leitura 404 | — | 0/0 | franquia sem confirmação |
| firecrawl | search | available | anônimo/Bearer | — | 1.000/mês | 816 restantes, renova 10/01/2027 | 2.631ms | 46/47 | verified-free, freePlan confirmado |
| contextdev | search | available | anônimo | — | franquia por IP | — | 990ms | 13/16 | verified-free, 429 com cooldown funcionam |
| linkup | search | cost_blocked | Bearer | — | desconhecido | leitura 404 | — | 0/0 | renovação de créditos não verificada |
| searchapi | search | cost_blocked | Bearer | — | desconhecido | 99 créditos, renovação desconhecida | — | 0/0 | franquia mensal não comprovada |
| serper | search | cost_blocked | X-API-KEY | — | créditos avulsos | endpoint `/account` corrigido | — | 0/0 | saldo legível; plano não confirmado |
| youcom | search | temporary_error | keyless (MCP free) | 100/dia local | plano free | — | 342ms | 1/13 | API free rejeita com 429 — limite de plano, não de conta |
| parallel | search | available | opcional | — | desconhecido | — | 552ms | 250/253 | verified-free, melhor desempenho |
| crawl4ai | crawling | unconfigured | Bearer | — | — | — | — | 0/0 | sem credencial |
| duckduckgo | search | available | nenhuma | ilimitado | anti-bot | — | ~10s (lite) | 8/20 histórico | **recuperado**: fallback `lite.duckduckgo.com` ativo; desafio 429 anterior não recorreu |
| rss | discovery | available | nenhuma | ilimitado | — | — | 160ms | 750/757 | verified-free |
| atom | discovery | available | nenhuma | ilimitado | — | — | 788ms | 19/20 | verified-free |
| sitemap | discovery | available | nenhuma | ilimitado | — | — | 3.754ms | 114/131 | verified-free |
| langsearch | search | available | Bearer | 33/dia | tokens | — | 2.405ms | 10/10 | verified-free |
| hasdata | scraping | unconfigured | Bearer | — | — | — | — | 0/0 | sem credencial |
| browserbase | search | unconfigured | Bearer | — | — | — | — | 0/0 | sem credencial |
| socialcrawl | scraping | available | x-api-key | 5/dia | créditos pré-pagos | 86 créditos, freePlan confirmado | 1.505ms | 5/5 | verified-free |
| apish | search | available | Bearer | 10/dia | créditos | saldo checado antes de cada busca | 4.504ms | 7/7 | verified-free |
| hackernews | search | available | nenhuma | 100/dia | — | — | 316ms | 15/15 | verified-free, seleção individual |

## Resumo por classe

- **Operacionais (available):** 11 — firecrawl, contextdev, parallel, duckduckgo (recuperado), rss, atom, sitemap, langsearch, socialcrawl, apish, hackernews
- **Cost blocked (custo zero não comprovado):** 11 — brave, tavily, jina, scraperapi, scrapingbee, zenrows, apify, zyte, linkup, searchapi, serper
- **Auth error:** 1 — exa (bloqueio externo do MCP a IPs Cloudflare; credencial local válida)
- **Temporary error:** 1 — youcom (429 de plano no perfil gratuito)
- **Unconfigured:** 3 — crawl4ai, hasdata, browserbase
- **Elegíveis para custo zero:** 14 · **Saudáveis:** 11 · **web_search saudáveis:** 6/9

## Ações desta auditoria

- **DuckDuckGo recuperado** sem novo código: o fallback lite implementado em `d6f4f81`/`4394e820` passou a responder; re-teste controlado retornou 3 resultados (~10,8s).
- **Serper**: endpoint de saldo corrigido de `google.serper.dev/usage` (403) para `google.serper.dev/account` com header `X-API-KEY` (Bearer era recusado). Parser aceita `balance`/`credits` e plano explícito.
- **Apify**: parser de saldo corrigido para o envelope `data` da API v2 e campos `maxMonthlyUsageUsd`/`totalUsd`, com fallback aos nomes anteriores.
- **Janela do Serper** classificada como `nonrenewing` no Usage Monitor (créditos avulsos não renovam).
- **Contas temporárias removidas em produção**: `refino-visual` excluída (`remove`), `padrao-visual` já estava removida, `create` (artefato de teste de UI) pausada. Projetos de descoberta órfãos pausados: `testandocadastro`, `abada`, `dfasdfasdfasdf`, `padrao-visual`, `fasdfasdf`, `refino-visual`, `create`.
- **Priorização por saldo ativada**: Usage Monitor em modo `automatic` com `prioritizeProviders` e `reservePercent` 20 — o motor favorece provedores com maior saldo externo confirmado e reserva cotas quase vazias para buscas interativas.

## Limitações externas (não recuperáveis autonomamente)

- **Exa**: `mcp.exa.ai` responde 403 a requisições originadas de IPs Cloudflare (validado: mesmo payload funciona localmente e via curl residencial). Recuperação automática via probe horário caso o bloqueio cesse.
- **You.com**: perfil gratuito do MCP rejeita com 429 — limite do plano, não da implementação. Cooldown automático ativo.
- **11 provedores cost_blocked**: saldos existem em vários, mas nenhum confirmou plano gratuito com excedente bloqueado. Exigem confirmação administrativa de cobrança na conta de cada provedor — não é possível verificar sem acesso aos dashboards.

## Testes

- 286 unitários + 8 integração aprovados; typecheck, lint, build e `wrangler deploy --dry-run` limpos.
- `tests/unit/account-usage.test.ts` — 4 testes novos cobrindo Serper (`/account`, `X-API-KEY`, formatos de saldo) e Apify (envelope `data`).
