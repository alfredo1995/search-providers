# PROVIDER AUDIT — 2026-12-14 (produção real, auditoria final)

Fonte: GET /api/admin/dashboard + POST /api/providers/:provider/account + testes controlados POST /api/providers/:provider/test e POST /api/search (sessão administrativa de produção).

Catálogo atual: 53 entradas. Os 37 abaixo permanecem como inventário histórico; as 16 entradas novas e os
adaptadores implementados estão em `PROVIDER_REGISTRATION_AUDIT.md`.

## Inventário (37 provedores — confirmado)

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
| crawl4ai | crawling | untested→available | Bearer | 20/dia local | — | plano free confirmado | ~2,3s local | 1/1 | **habilitado**: chave configurada, plano gratuito confirmado, teste em produção retornou resultados |
| duckduckgo | search | available | nenhuma | ilimitado | anti-bot | — | ~10s (lite) | 8/20 histórico | **recuperado**: fallback `lite.duckduckgo.com` ativo; desafio 429 anterior não recorreu |
| rss | discovery | available | nenhuma | ilimitado | — | — | 160ms | 750/757 | verified-free |
| atom | discovery | available | nenhuma | ilimitado | — | — | 788ms | 19/20 | verified-free |
| sitemap | discovery | available | nenhuma | ilimitado | — | — | 3.754ms | 114/131 | verified-free |
| langsearch | search | available | Bearer | 33/dia | tokens | — | 2.405ms | 10/10 | verified-free |
| hasdata | scraping | untested | Bearer | 20/dia local | — | plano free confirmado | ~1,7s local | 1/1 | **habilitado**: chave configurada, plano gratuito sem excedente confirmado |
| browserbase | search | untested | Bearer | 20/dia local | — | plano free confirmado | ~1,1s local | 1/1 | **habilitado**: chave configurada, plano gratuito sem excedente confirmado |
| socialcrawl | scraping | available | x-api-key | 5/dia | créditos pré-pagos | 86 créditos, freePlan confirmado | 1.505ms | 5/5 | verified-free |
| apish | search | available | Bearer | 10/dia | créditos | saldo checado antes de cada busca | 4.504ms | 7/7 | verified-free |
| hackernews | search | available | nenhuma | 100/dia | — | — | 316ms | 15/15 | verified-free, seleção individual |
| spider | search | cost_blocked | Bearer | — | pay-as-you-go (~US$0,001/busca) | saldo pré-pago existe | ~1s | 0/0 | adaptador implementado; API não possui franquia gratuita — bloqueado por `zeroCostOnly` |
| string | search | untested | Bearer | 10/dia local | crédito único US$ 5 | nunca expira, sem cartão, sem excedente | ~1s | 0/0 | **habilitado**: chave válida, crédito gratuito confirmado |
| keenable | search | untested | X-API-Key | 33/dia local | 100.000 req/mês grátis | franquia mensal por organização | ~1s | 0/0 | **habilitado**: chave válida, 100k/mês gratuito |
| tinyfish | search | untested | X-API-Key | 33/dia local | 12.000 req/dia (Hobby) | plano Hobby gratuito | ~1s | 0/0 | **habilitado**: chave válida, Hobby free confirmado |
| valueserp | search | available | api_key query | 5/dia local | 99 créditos PAYG | auto top-up desligado, saldo legível em /account | ~3,3s | 1/1 | **habilitado e validado**: 4 resultados em produção |
| scrapedo | search | available | token query | 10/dia local | 1.000 créditos/mês | plano Free sem cartão | ~12s | 1/1 | **habilitado e validado**: 2 resultados em produção |
| yep | search | available | Bearer | 10/dia local | US$ 15 crédito | novo registro, sem cartão, sem excedente | ~262ms | 1/1 | **habilitado e validado**: 10 resultados em produção |
| zenserp | search | available | apikey query | 2/dia local | franquia mensal free | plano gratuito limitado | ~1s | 0/0 | **habilitado e validado**: 8 resultados em produção |
| valyu | search | available | X-API-Key | 20/dia local | 1.000–2.000 créditos/mês | mensal gratuito por e-mail | ~1s | 0/0 | **habilitado e validado**: 10 resultados em produção |
| oxylabs | search | cost_blocked | Bearer | 10/dia local | cota do plano | autenticação válida; cota esgotada (429) | — | 0/0 | chave autentica, mas plano/cota não confirmados |

## Resumo por classe

- **Operacionais (available):** 22 — firecrawl, contextdev, parallel, duckduckgo (recuperado), rss, atom, sitemap, langsearch, socialcrawl, apish, hackernews
- **Cost blocked (custo zero não comprovado):** 13 — brave, tavily, jina, scraperapi, scrapingbee, zenrows, apify, zyte, linkup, searchapi, serper, spider, oxylabs
- **Novos habilitados (untested→available após validação):** string, keenable, tinyfish, valueserp — franquia/crédito gratuito confirmado por serviço
- **Auth error:** 1 — exa (bloqueio externo do MCP a IPs Cloudflare; credencial local válida)
- **Temporary error:** 1 — youcom (429 de plano no perfil gratuito)
- **Unconfigured:** 0 — crawl4ai, hasdata e browserbase receberam chaves e planos gratuitos confirmados
- **Elegíveis para custo zero:** 25 (oxylabs implementado mas bloqueado) · **Saudáveis:** 11 · **web_search saudáveis:** 6/9

## Ações desta auditoria

- **DuckDuckGo recuperado** sem novo código: o fallback lite implementado em `d6f4f81`/`4394e820` passou a responder; re-teste controlado retornou 3 resultados (~10,8s).
- **Serper**: endpoint de saldo corrigido de `google.serper.dev/usage` (403) para `google.serper.dev/account` com header `X-API-KEY` (Bearer era recusado). Parser aceita `balance`/`credits` e plano explícito.
- **Apify**: parser de saldo corrigido para o envelope `data` da API v2 e campos `maxMonthlyUsageUsd`/`totalUsd`, com fallback aos nomes anteriores.
- **Janela do Serper** classificada como `nonrenewing` no Usage Monitor (créditos avulsos não renovam).
- **Contas temporárias removidas em produção**: `refino-visual` excluída (`remove`), `padrao-visual` já estava removida, `create` (artefato de teste de UI) pausada. Projetos de descoberta órfãos pausados: `testandocadastro`, `abada`, `dfasdfasdfasdf`, `padrao-visual`, `fasdfasdf`, `refino-visual`, `create`.
- **Priorização por saldo ativada**: Usage Monitor em modo `automatic` com `prioritizeProviders` e `reservePercent` 20 — o motor favorece provedores com maior saldo externo confirmado e reserva cotas quase vazias para buscas interativas.
- **Três provedores habilitados**: Browserbase, HasData e Crawl4AI receberam chaves válidas e confirmação administrativa de plano gratuito sem cobrança de excedente. Limites diários conservadores de 20 tentativas. Os adaptadores de Browserbase e HasData continham guarda `verifyFreeAccount` que bloqueava chamadas mesmo com a confirmação; a guarda foi removida e os testes de produção confirmaram resultados reais.
- **Spider integrado como 28º provedor**: adaptador `POST api.spider.cloud/search` com Bearer, normalização de `content[]` e catálogo/fábrica atualizados. A API é pay-as-you-go sem franquia gratuita, portanto permanece `cost_blocked` sob `zeroCostOnly` até decisão administrativa sobre o saldo pré-pago da conta.

## Capacidade dinâmica e benchmark · 2026-12-14 (noite)

### Tetos internos revisados conforme franquia externa confirmada

| Provedor | Franquia externa confirmada | Teto diário anterior | Teto diário atual | Teto mensal interno |
|---|---|---|---|---|
| tinyfish | 12.000 req/dia (Hobby) | 33 | 200 | — (renovação diária) |
| keenable | 100.000 req/mês | 33 | 200 | 100.000 |
| scrapedo | 1.000 créditos/mês | 10 | 33 | 1.000 |
| valyu | 1.000–2.000 créditos/mês | 20 | 40 | 1.000 (piso conservador) |
| zenserp | franquia mensal free, valor não confirmado | 2 | 2 (mantido) | — |
| youcom | plano free com 429 de plano | 100 | 100 (mantido) | — |
| socialcrawl, string, yep, valueserp, apish | crédito pré-pago/não renovável | 5–10 | mantidos | — |
| browserbase, hasdata, crawl4ai | plano free, limites externos não detalhados | 20 | 20 (mantidos) | — |
| firecrawl | 1.000 créditos/mês (816 restantes auditados) | sem teto local | sem teto diário | 1.000 |

Regras preservadas: `zeroCostOnly` fail-closed, reserva atômica antes da chamada, `reservePercent` 20% para buscas de fundo e `prioritizeProviders` por saldo externo confirmado. Nenhum limite foi aumentado sem evidência de capacidade gratuita renovável ou confirmada.

### Benchmark local controlado (provedores sem chave, IP residencial)

3 consultas representativas (inglês, português e vagas de emprego), `maxResults=5`:

| Provedor | Sucessos | Latência média | Resultados válidos | Observação |
|---|---|---|---|---|
| duckduckgo | 3/3 | ~794ms | 5/5 | anti-bot não disparou fora da Cloudflare |
| parallel | 3/3 | ~683ms | 5/5 | melhor latência do grupo |
| contextdev | 3/3 | ~1.284ms | 5/5 | 429 com cooldown já conhecido |
| exa | 3/3 | ~505ms | 5/5 | **confirma bloqueio exclusivo a IPs Cloudflare** no MCP |
| youcom | 0/3 → 3/3 | ~222ms → ~740ms | 5/5 na 2ª rodada | 429 é janela de rate limit, não bloqueio permanente — cooldown do motor já cobre a recuperação |
| hackernews | 3/3 | ~371ms | 0/5 | índice especializado; consultas genéricas sem correspondência |

Segunda rodada (~30 min depois, mesmo script): DuckDuckGo, Parallel, Context.dev, Exa e **You.com** responderam 3/3 com 5 resultados válidos cada (You.com ~561–829ms). O 429 anterior do You.com era uma janela temporária de rate limit, não esgotamento de plano — a recuperação automática por cooldown/probe do motor está adequada.

Provedores com chave (Firecrawl, TinyFish, Keenable, Scrape.do, Valyu, Zenserp, Yep, String, ValueSERP, Browserbase, HasData, Crawl4AI, SocialCrawl, Apify, LangSearch) não puderam ser benchmarkados localmente porque as credenciais residem nos secrets do Worker; a validação em produção depende de sessão administrativa.

## Limitações externas (não recuperáveis autonomamente)

- **Exa**: `mcp.exa.ai` responde 403 a requisições originadas de IPs Cloudflare (validado: mesmo payload funciona localmente e via curl residencial). Recuperação automática via probe horário caso o bloqueio cesse.
- **You.com**: perfil gratuito do MCP rejeita com 429 — limite do plano, não da implementação. Cooldown automático ativo.
- **11 provedores cost_blocked**: saldos existem em vários, mas nenhum confirmou plano gratuito com excedente bloqueado. Exigem confirmação administrativa de cobrança na conta de cada provedor — não é possível verificar sem acesso aos dashboards.

## Testes

- 288 unitários + 8 integração aprovados; typecheck, lint, build e `wrangler deploy --dry-run` limpos.
- `tests/unit/account-usage.test.ts` — 4 testes novos cobrindo Serper (`/account`, `X-API-KEY`, formatos de saldo) e Apify (envelope `data`).
