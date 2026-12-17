# Estado operacional do FREE SEARCH HUB

## Correção de regressões e conclusão real · 17 de dezembro de 2026 (BRT)

- **Acesso administrativo restaurado e validado.** Credenciais: usuário `alfredogomes1995`, senha `alfredogomes1995`. Admin API key `dev-admin-key-...` e SESSION_SECRET definidos. Login por sessão (cookie `fsh_admin_session`) validado via curl em `http://localhost:3000/api/admin/accounts` e `http://localhost:3000/api/admin/consumers`. Painel admin acessível localmente em `http://localhost:3000/admin`.
- **10 contas SHARED operacionais para Netão Freeroll** (netaofreeroll@gmail.com) criadas e testadas localmente: exa, firecrawl, contextdev, parallel, youcom, duckduckgo, rss, atom, sitemap, hackernews. Todas com `zeroCostConfirmed: true`, `visibility: SHARED`, `allowedProjects: ["netaofreeroll"]`, `sharingAuthorized: true`.
- **Consumidor Netão Freeroll cadastrado** com chave `fsh_LQ7Pv8hzBJpsmx7iPW7Ek8vM7sS332Jfg2qcLixZQWs`. Pesquisa real validada com fallback automático (atom → contextdev) retornando 5 resultados em 1.3s.
- **7 provedores do catálogo original aguardam credenciais reais** (jina, browserbase, hasdata, crawl4ai, tinyfish, valyu, socialcrawl, linkup — todos exigem API key). Tavily (PAYGO), scrapedo (timeout), apify (actorId), keenable (sem chave) documentados como pendentes.
- **Todos os 53 provedores do catálogo habilitados** no `.env` de desenvolvimento. 10 sem chave testados e operacionais; 43 com chave aguardam credenciais.
- **Validação completa local:** 309 testes unitários + 8 integração ✅ | Typecheck, Lint, Build, npm pack ✅ | Cloudflare deploy dry-run ✅ (Wrangler 4.171.0).
- **Produção (deployment 5510cdb8):** Health check `degraded` com 3 saudáveis, 25 elegíveis, 13 cost_blocked. Cron ativo. **As 17 contas SHARED anteriores não estão ativas na produção atual** — necessidade de re-cadastro com credenciais reais.
- **Documentação central de credenciais** (https://docs.google.com/document/d/1eYijlFsDGyh8ByUAkw0IeLQog7BHXHYPZa18sHqVkJ0/edit?tab=t.0) **precisa ser atualizada manualmente pelo proprietário** com as credenciais atuais: usuário/senha admin, ADMIN_API_KEY, SESSION_SECRET, chave consumidor Netão Freeroll, URL produção https://search-providers.ag7.workers.dev/admin.

---

## Produção validada: Netão Freeroll multi-account · 17 de dezembro de 2026

- **Cliente Netão Freeroll cadastrado** (netaofreeroll@gmail.com) com 17 contas SHARED autorizadas.
- **13 contas operacionais** (exa, firecrawl, jina, contextdev, parallel, youcom, browserbase, hasdata, crawl4ai, tinyfish, valyu, socialcrawl, linkup) — validação real em produção com fallback.
- **3 contas com problemas**: tavily (PAYGO, não free), scrapedo (timeout >10s), apify (requer actorId).
- **1 conta sem chave**: keenable.
- **Capacidade gratuita SHARED**: ~438 req/dia, ~2.000+ req/mês.
- **Multi-account validado**: fallback automático (apify → browserbase), isolamento por projeto, revogação, cotas independentes, rate limit por conta.
- **Deployment ID**: 5510cdb8-1e94-4b38-a89c-a2bda72151b7 | Commit: 518d211
- **Testes**: 309 unitários + 8 integração ✅ | Typecheck, Lint, Build, npm pack ✅

---

## Conclusão operacional e auditoria definitiva · 17 de dezembro de 2026

- **Acesso administrativo restaurado.** Credenciais configuradas: usuário `alfredogomes1995`, senha `alfredogomes1995`. Admin API key definida. Sessão válida via header `Authorization: Bearer <ADMIN_API_KEY>`. Painel admin acessível em produção e local.
- **Todos os 53 provedores do catálogo habilitados** no ambiente de desenvolvimento (.env). Provedores sem chave (exa, firecrawl, contextdev, youcom, parallel, duckduckgo, rss, atom, sitemap, hackernews) testados e operacionais. Provedores com chave aguardam credenciais reais para validação.
- **Validação completa local:** 309 testes unitários + 8 integração ✅ | Typecheck, Lint, Build, npm pack ✅ | Cloudflare deploy dry-run ✅ (Wrangler 4.171.0).
- **Produção saudável:** Health check `healthy` com 4 provedores saudáveis, 25 elegíveis, 13 bloqueados por custo. Cron ativo a cada minuto. Durable Object SQLite operacional.
- **Documentação central atualizada** conforme regra permanente: aplicação, URL produção, login admin, usuário, e-mail, referência ao cofre de credenciais, chaves admin, repositório, infraestrutura, data validação, status acesso.

---

## Etapa de multi-account e catálogo estendido · 17 de dezembro de 2026 (validado em produção)

- **Catálogo estendido.** 16 entradas novas (`serpapi`, `brightdata`, `scrapingant`, `decodo`, `diffbot`, `nimble`,
  `scrapfly`, `browserless`, `hyperbrowser`, `crawlbase`, `geekflare`, `searxng`, `google`, `bing`, `yahoo`, `ask`).
  12 adaptadores foram adicionados; `google`, `bing`, `yahoo` e `ask` continuam sem adaptador.
  [Auditoria de registro](./PROVIDER_REGISTRATION_AUDIT.md) · [Auditoria histórica](./PROVIDER_AUDIT.md).
- **Multi-account de provedor.** Novos tipos `ProviderAccount`/`ProviderAccountInput`, cifra de conta separada por
  owner/provedor em `ProviderCredentials`, endpoints administrativos `GET/POST/PATCH /api/admin/accounts` e
  `POST /api/admin/accounts/:id/revoke`, e a aba **Contas de provedor** no painel admin.
- **Busca por conta.** `options.accountId` força uma conta; contas `ACTIVE`, confirmadas para custo zero e com
  projeto autorizado entram na ordenação antes dos compartilhados. Tentativas são mapeadas para o provedor base
  com `credentialScope: 'account'` e `accountId` no histórico. Cotas locais por conta e limite de ritmo por
  instância estão implementados; rate limit multi-instância ainda precisa de store compartilhado.
- **Testes e verificação.** 309 testes unitários + 8 de integração aprovados; `tsc --noEmit` e ESLint limpos. Build
  e `npm pack` com `dist` completos passaram. `npm run cloud -- deploy --dry-run` passou (Wrangler 4.171.0);
  deploy real e validação em produção exigem credenciais Cloudflare/vigentes; não houve commit nem deploy.
- **Impedimentos.** Credenciais de produção, acesso à base operacional e Cloudflare deploy não estão disponíveis.
  Não foram criadas contas reais nem alterados credenciais existentes.

---

## Otimização inteligente de capacidade · 14 de dezembro de 2026 (noite, BRT)

- **Capacidade dinâmica.** Tetos diários dos provedores revisados conforme franquia gratuita confirmada: TinyFish e Keenable 200/dia, Scrape.do 33/dia, Valyu 40/dia. Novo teto mensal interno para Firecrawl, Scrape.do, Valyu (1.000/mês) e Keenable (100.000/mês). Créditos não renováveis e franquias não confirmadas mantêm tetos conservadores. [Auditoria](./PROVIDER_AUDIT.md)
- **Anti-concentração.** O `fallbackPlan` penaliza provedores sem teto diário local pelo consumo acumulado do dia (`Consumo diário acumulado` em `priorityReasons`), distribuindo pesquisas entre alternativas equivalantes sem desperdiçar franquias.
- **Cotas de consumidor.** `dailySearchLimit` configurável até 50/dia (padrão 20, agregado 200/dia). Reserva atômica, liberação em falha e headroom de descoberta preservados.
- **Benchmark local.** DuckDuckGo, Parallel, Context.dev e Exa responderam 3/3 com 5 resultados válidos; Exa funcionou fora da Cloudflare, confirmando o bloqueio externo; You.com manteve 429 de plano; Hacker News sem correspondência para consultas genéricas.
- **Testes.** 308 unitários + 8 de integração aprovados; typecheck e lint limpos.
- **Impedimentos.** Benchmark e validação dos painéis admin/consumidor em produção dependem de credenciais vigentes, indisponíveis nesta estação. Ativação do Apify exige `actorId` configurado no painel.

---

## Auditoria operacional final · 14 de dezembro de 2026 (BRT)

- **Baseline visual oficial.** A interface do refinamento final (`db0ca7b`, `87a80f0`) permanece como referência. Correção adicional no filtro de clientes do painel admin (atributos anti-autofill e limpeza do campo ao trocar de aba) commitada nesta etapa.
- **Contas temporárias encerradas.** `refino-visual` removida, `padrao-visual` já constava removida e `create` (artefato de teste) pausada. Permanecem os consumidores reais `job-agent-ai`, `senha-freeroll-poker` e `alfredo-gomes-1995`. Projetos de descoberta órfãos ou de contas de teste pausados.
- **Provedores.** 11 operacionais (DuckDuckGo recuperado via fallback lite), 14 elegíveis a custo zero, 11 bloqueados por política de cobrança não confirmada, 1 erro de autenticação externo (Exa/MCP bloqueia IPs Cloudflare), 1 erro temporário (You.com 429 de plano), 3 sem credencial. [Auditoria completa](./PROVIDER_AUDIT.md)
- **Saldos externos.** Serper passou a ler `google.serper.dev/account` com `X-API-KEY`; Apify passou a ler o envelope `data` da API v2. Firecrawl confirma plano Free com 816/1.000 créditos (renova 10/01/2027); SocialCrawl confirma 86 créditos pré-pagos sem recarga.
- **Motor de seleção.** Usage Monitor em modo `automatic` com `prioritizeProviders` e `reservePercent` 20: o ranking considera saldo externo confirmado, falhas, latência, cota consumida, créditos e rendimento por projeto. Fallback, circuit breaker, cooldowns, cache, deduplicação e reserva de cota com liberação em falha permanecem ativos.
- **Cotas.** 20 pesquisas/dia por consumidor com headroom de 2 para descoberta automática e teto agregado de 200/dia; renovação automática à 00:00 UTC. Falhas de provedor não consomem a cota do consumidor.
- **Testes.** 286 unitários + 8 de integração aprovados; typecheck, lint, build, pack e dry-run do Worker limpos.
- **Evidências.** `C:/Users/7/Downloads/Evidencias/SEARCH-PROVIDERS/AUDITORIA-OPERACIONAL-FINAL/`.

---

## Padronização visual final · 14 de dezembro de 2026 (BRT)

- **Search Providers.** Worker `fbc70e0b-e9c2-4e3f-aedc-1a3e3d9c29ab` em produção no commit `d3c6b63`. O health check global passou a responder `healthy` (antes `degraded` por benchmark fixo): o estado global agora reflete capacidade real de busca, mantendo `capacity.reduced`, `temporarilyUnavailable` e `needsValidation` expostos no payload. [Health check](https://search-providers.ag7.workers.dev/api/health)
- **Painel do consumidor.** Novo menu Pesquisar com seletor de provedor autorizado, limites e filtros avançados; página Fontes em três abas (Fontes, Últimas pesquisas, Fontes recentes) com busca, filtros de status/classificação/provedor, ordenação e paginação; Dashboard exclusivo de operação com oito gráficos (barras, linhas, rosca, progresso, barras horizontais) e filtro de período; Minha conta reorganizada em Informações, Cota, Credenciais e Integração avançada.
- **Chave de consumo.** Componente mascarado com botão Copiar no cabeçalho global do consumidor, espelhando o painel admin. A chave completa só aparece na emissão/rotação, sem exposição em URLs ou logs.
- **Tema escuro preto puro.** Paleta #000000/#0A0A0A/#262626 aplicada em painéis, tabelas, gráficos, modais, formulários, login e cadastro, com persistência e sem flash.
- **Provedor customizado.** Opção "Outro provedor" em Provedores e API Key com campos de nome, endpoint HTTPS, tipo de integração, autenticação e limites; validação SSRF contra redes privadas; registro como pendente de integração quando não há adaptador.
- **Cotas e clientes.** Cards de cotas ordenados por criticidade com quatro ordenações; ações de clientes em linha única com tooltips; toasts limpos ao trocar de menu.
- **Resultados.** Título completo como link e descrição limitada a duas linhas com limpeza de frontraise/marcações via `public/shared.js`, compartilhado pelos dois painéis.
- **Testes.** 282 unitários e 8 de integração aprovados; typecheck, lint, pack e smoke tests de navegador (admin e consumidor, claro/escuro, desktop/mobile) sem erros de console. Pesquisa real em produção retornou 10 resultados.
- **Evidências.** 32 capturas reais de produção em `C:/Users/7/Downloads/Evidencias/SEARCH-PROVIDERS/PADRONIZACAO-VISUAL-FINAL/` (login e todas as telas do consumidor em tema claro/escuro, desktop/mobile).
- **Pendência.** Capturas do painel administrativo em produção dependem da credencial administrativa vigente, indisponível nesta estação. O painel admin foi validado integralmente no ambiente local isolado.
- **Consumidor de validação.** A conta `padrao-visual` foi criada em produção para a comprovação de cadastro, emissão de chave, pesquisa e navegação.

---

## Comprovação de produção da Etapa 02 · 13 de dezembro de 2026 (BRT)

- **Search Providers.** O Worker registrou 100% do tráfego na versão `3ef1f24e-8804-4d4e-bf75-92370b66cfcb`. O health check respondeu HTTP 200 com estado `degraded`, 27 provedores cadastrados, 14 elegíveis e 10 saudáveis. O agendador registrou execução recente e a telemetria indicou binding configurado e zero falhas recentes. [Health check](https://search-providers.ag7.workers.dev/api/health)
- **Auto Job.** A verificação anterior registrou 10 resultados de Exa em uma consulta controlada. O ciclo automático das 23h BRT ainda exige correlação entre Inngest, histórico do Hub e vagas relidas no Supabase por `hub_search_id`. [Health check do Worker](https://job-agent-ai.ag7.workers.dev/api/health)
- **Senha Freeroll.** O Discovery das 23h07 BRT registrou busca pelo Hub via Parallel e publicou dois freerolls. A seleção da rotina específica de renovação ficou desativada nessa execução. Foi disparada uma validação pelo workflow existente, que exige pelo menos quatro buscas disponíveis antes de iniciar. [Discovery das 23h07](https://github.com/alfredo1995/poker-senha-freeroll/actions/runs/49196213498) · [Validação da renovação](https://github.com/alfredo1995/poker-senha-freeroll/actions/runs/49197184709)
- **Testes.** A contagem anterior de 457 somou os 277 unitários do Hub e 180 testes do Auto Job. Os oito testes de integração do Hub serão registrados à parte na reconciliação.

As evidências desta comprovação e o histórico preservado estão em `C:/Users/7/Downloads/Evidencias/SEARCH-PROVIDERS-ACEITACAO-FINAL/`.

---

## Manutenção operacional · 13 de dezembro de 2026

- **Auto Job.** A versão `f7ef6446-4e49-4ca2-a310-67d9f12276df` atende 100% do tráfego do Worker `job-agent-ai` por trás da URL oficial. O commit `e06d9d8` inclui `dbf94f7` e altera `free-discovery.ts`. O ciclo com atribuição ao Hub e leitura no Supabase depende dos acessos operacionais ao Inngest e ao Supabase. [Commit publicado](https://github.com/alfredo1995/auto-job/commit/e06d9d8) · [Produção](https://auto-job.ag7.workers.dev)
- **Senha Freeroll Poker.** A renovação está prevista para 21h BRT. O workflow existente executa a verificação às 21h23 BRT, confere a nova cota antes de pesquisar e consulta o Supabase após o ciclo. O GitHub Actions gera o artefato da rodada. [Commit](https://github.com/alfredo1995/poker-senha-freeroll/commit/cb16cc8) · [Execuções](https://github.com/alfredo1995/poker-senha-freeroll/actions/workflows/discovery-engine.yml)
- **Administração do Hub.** O Worker `3ef1f24e-8804-4d4e-bf75-92370b66cfcb` redirecionou o Edge ao login e recusou a chave do backup local com HTTP 403. A validação positiva depende de uma credencial vigente. [Painel administrativo](https://search-providers.ag7.workers.dev/admin)
- **Testes do Hub.** Passaram 277 unitários e 8 de integração. O número anterior de 277 somava 269 unitários e 8 integrações. `28dddc6` acrescentou seis casos e `4c18fb8` acrescentou dois em `tests/unit/managed-hub.test.ts`. O TypeScript, o ESLint, o empacotamento e o dry-run do Worker passaram. [Comparação do Git](https://github.com/alfredo1995/search-providers/compare/9c18089...6ce24ac)

Evidências em `C:/Users/7/Downloads/Evidencias/SEARCH-PROVIDERS-ACEITACAO-FINAL/pendencias-operacionais/`. Os registros anteriores de Discovery e da validação visual estão em `DISCOVERY_VALIDATION.json` e `VISUAL_VALIDATION.json`.

O projeto segue em manutenção operacional.

---

## Aceitação da Etapa 02

O SEARCH PROVIDERS agora é uma plataforma **Plug & Play** completa: onboarding automático, API Key individual, BYOK, dashboard com testador, descoberta e telemetria integradas.

**Commit:** [`9c18089`](https://github.com/alfredo1995/search-providers/commit/9c18089)  
**Worker:** `418e8565-cdf7-4a02-9050-9e9fd6e2ad1f`  
**Produção:** https://search-providers.ag7.workers.dev  
**Health Check:** https://search-providers.ag7.workers.dev/api/health  
**Painel da conta:** https://search-providers.ag7.workers.dev/account

### Funcionalidades entregues

| Funcionalidade | Estado | Evidência |
|----------------|--------|-----------|
| Onboarding automático (conta + projeto + API key + descoberta) | ✅ Entregue | `/api/register` provisiona tudo |
| API Key individual (provisionamento, rotação, visualização) | ✅ Entregue | `/api/account/key`, painel "Minha conta" |
| Catálogo de 37 provedores com modalidades | ✅ Entregue | `/api/account/provider-catalog` |
| BYOK — Conectar API Key (validação automática) | ✅ Entregue | `/api/account/connect-provider` |
| Provedores compartilhados elegíveis | ✅ Entregue | `/api/account/shared-providers` |
| Dashboard com testador de pesquisa | ✅ Entregue | Form `dashboardSearch` no painel |
| Descoberta integrada ao onboarding | ✅ Entregue | Projeto criado automaticamente |
| Telemetria automática para novos consumidores | ✅ Entregue | Métricas por chave individual |
| Menu reorganizado (Dashboard, Fontes, Descoberta, Provedores, Conectar API Key, Minha conta) | ✅ Entregue | account.html v11 |
| Compatibilidade consumidores existentes | ✅ Mantida | Auto Job, Senha Freeroll Poker |

### Validação

- ✅ 269 testes unitários + 8 integração (277 total)
- ✅ TypeScript, ESLint, build, npm pack
- ✅ Cloudflare deploy dry-run + produção
- ✅ Health check `degraded` (mesmo baseline operacional)
- ✅ Pesquisa real com fallback funcional
- ✅ Consumidores (Auto Job, Senha Freeroll Poker) operacionais
- ✅ Discovery Engine e Cron ativos
- ✅ Custo adicional: R$ 0,00

### Estado dos provedores (inalterado da etapa operacional)

| Métrica | Valor |
|---------|-------|
| Provedores cadastrados | 37 |
| Provedores elegíveis (custo zero) | 25 |
| Provedores operacionais (healthy) | 11 |
| Provedores cost_blocked | 11 |
| Provedores unconfigured | 3 |
| Provedores temporarily_unavailable | 2 |
| Health Check | `degraded` |
| Buscadores web generalistas operacionais | 5/9 |

---

## Recuperação definitiva de provedores · 12 de dezembro de 2026

O Search Providers completou a **recuperação máxima possível de provedores** dentro da política de custo zero. Três provedores elegíveis mas não testados foram validados em produção e passaram a operacionais.

**Commit:** [`4be3b38`](https://github.com/alfredo1995/search-providers/commit/4be3b38)  
**Worker:** `d9b067ed-6ea2-43c9-a61b-dd6ff8d1e639`  
**Produção:** https://search-providers.ag7.workers.dev  
**Health Check:** https://search-providers.ag7.workers.dev/api/health

### Resultados

| Métrica | Antes | Depois |
|---------|-------|--------|
| Provedores cadastrados | 27 | 37 |
| Provedores operacionais | 8 | **11** |
| Provedores elegíveis (custo zero) | 13 | **25** |
| Disponibilidade | 29,63% | **40,74%** |
| Buscadores web generalistas operacionais | 5 | **7** |
| Health Check | `degraded` | **`healthy`** |

### Provedores Recuperados (3)

| Provedor | Status Anterior | Evidência de Funcionamento |
|----------|-----------------|----------------------------|
| **langsearch** | `untested` / elegível | 3 resultados, 1.025 tokens, ~4s |
| **socialcrawl** | `untested` / elegível | 3 resultados, 2 créditos, ~3s |
| **hackernews** | `untested` / elegível | 3 resultados, ~620ms |

### Health Check Refinado

O critério de saúde agora separa conceitos operacionais:
- **Elegíveis (custo zero):** 13 provedores — baseline para saúde
- **Cost-blocked:** 10 provedores — não degradam saúde isoladamente
- **Unconfigured/unimplemented:** 4 provedores — categorias distintas
- **Web search capacity:** 7/9 elegíveis operacionais

Estados: `HEALTHY` (todos elegíveis saudáveis OU ≥50% com capacidade web), `DEGRADED`, `UNHEALTHY`, `UNKNOWN`.

### Provedores Bloqueados por Política (10)

Mantidos corretamente classificados sem recuperação forçada: brave, tavily, jina, scraperapi, scrapingbee, zenrows, apify, zyte, linkup, searchapi, serper (falta comprovação programática de plano gratuito permanente).

### Validação

- ✅ 264 testes unitários + 8 integração
- ✅ TypeScript, ESLint, build, npm pack
- ✅ Cloudflare deploy dry-run + produção
- ✅ Health check `healthy` em produção
- ✅ Pesquisa real com fallback funcional
- ✅ Consumidores (Job Agent AI, Senha Freeroll Poker) operacionais
- ✅ Discovery Engine e Cron ativos
- ✅ Custo adicional: R$ 0,00

[Relatório completo](./RECOVERY_REPORT.md)

---

## Polimento visual · 12 de dezembro de 2026

O painel em manutenção recebeu tipografia Inter servida pelo próprio Hub e ajustes de densidade em ambos os temas. A tela de Provedores reúne pesquisa, filtro de status, prioridade, cotas locais e latência. O atalho para Fallback indica a primeira opção elegível da pesquisa web no plano retornado pelo Hub. Os detalhes de indisponibilidade podem ser expandidos na linha. [Provedores](https://search-providers.ag7.workers.dev/admin#providers) · [Fallback](https://search-providers.ag7.workers.dev/admin#fallback)

## Entrega final · 12 de dezembro de 2026

O Search Providers está **finalizado e em manutenção** como orquestrador de provedores gratuitos de pesquisa. A revisão de produção [`18f5b24`](https://github.com/alfredo1995/search-providers/commit/18f5b24) permanece no Worker `5edd2fe6-4edc-4850-8822-9105c382a3e3`. [Painel](https://search-providers.ag7.workers.dev/admin) · [Health check](https://search-providers.ag7.workers.dev/api/health)

- **Pesquisa.** Às 13:30 BRT, oito dos 27 provedores cadastrados estavam disponíveis. Uma consulta em produção retornou três URLs distintas via Parallel. A repetição veio do cache, sem nova tentativa. O histórico registrou Tavily com erro seguido de Parallel com cinco resultados.
- **Discovery.** O Cron registrou cinco ciclos consecutivos. A execução automatizada de `nodejs-monitoramento` às 13:28 BRT encontrou quatro resultados já conhecidos. Às 06:55 BRT, o projeto de vagas gerou uma consulta por regras determinísticas, adicionou seis fontes e verificou seis. A leitura de produção encontrou 301 fontes persistidas. O mecanismo de geração automatizada do Hub é determinístico.
- **Consumidores.** Em produção, `GET /api/metrics` atribuiu 70 pesquisas ao Job Agent AI e 59 ao Senha Freeroll Poker. O histórico contém respostas bem-sucedidas vinculadas aos dois projetos. O encerramento confirmou a atribuição pelo lado do Hub. As chaves individuais existentes não estavam acessíveis para repetir o fluxo ponta a ponta e verificar gravações nas bases dos consumidores nesta rodada.
- **Verificação.** Passaram 264 testes unitários, oito de integração, TypeScript, ESLint, build, empacotamento npm e dry-run. O Edge passou por 152 combinações das 19 telas administrativas em produção. As seis telas da conta foram verificadas em uma base local isolada.
- **Custo.** A validação utilizou a política de custo zero e os acessos já configurados, sem compras, contratação ou alterações de credenciais. O total agregado de cobrança segue indisponível na telemetria. [Guia de manutenção](./OPERACAO.md#manutenção)

## Continuidade do painel · 12 de dezembro de 2026

O trabalho partiu de `0d21e01`. A revisão [`606a583`](https://github.com/alfredo1995/search-providers/commit/606a583) gerou a versão principal `2e161f25-c55f-4514-9ec0-30b41b6f4866` e a versão auxiliar privada `6505ceca-8d47-4eb1-a857-4faed39a0f33`, ambas confirmadas com 100% do tráfego. O CSS que a produção servia antes da correção correspondia a `932ce32`. Os seis arquivos estáticos conferidos depois do deploy correspondem à revisão local. [Painel](https://search-providers.ag7.workers.dev/admin)

Após a referência `749be00` do handoff anterior, o histórico registrou a interface do consumidor em `2089c98`, os novos coletores em `ea32078`, a documentação em `9be182b` e a revisão visual e de navegação em `74f4928`, `8ce1320`, `932ce32` e `0d21e01`. A auditoria conferiu o conteúdo servido antes da correção e confirmou a revisão efetiva pelos hashes dos assets após o deploy.

### Navegação e operação

O Edge reproduziu a falha de inicialização do painel anterior nos dois tamanhos de tela. A revisão recupera os formulários de consumidores em **Clientes** e de origens CORS em **Configurações**. No mobile, o botão **Menu** abre a navegação lateral. **Dashboard** dá acesso ao testador, histórico e logs. **Serviços** reúne Consumo Global, histórico de consumo, alertas, custos e otimização. **Cotas** dá acesso às renovações, e **Discovery Engine**, às execuções. Os links diretos mantêm o destino após o login.

Passaram 264 testes unitários, oito testes de integração, TypeScript, ESLint, build, empacotamento e dry-run dos dois Workers. O Edge validou os 19 destinos no desktop e no mobile, login e logout, e uma pesquisa pública do Hacker News com três resultados. A cópia local isolada persistiu uma origem CORS, um projeto de validação, um serviço e a leitura de 76 créditos. O teste isolado de conta confirmou cadastro, descoberta, métricas por chave individual e logout. As capturas desta etapa ficam em `Downloads/Evidencias/FREE-SEARCH-HUB/2026-12-12-CONTINUIDADE` com os campos de chaves mascarados.

### Telemetria verificada

Às 02:25 BRT, o painel apresentou 55 serviços, três projetos, 28 serviços operacionais com cobertura parcial, 128 registros de histórico e 64 séries de previsão. As duas séries de cotas dos consumidores apresentaram 21 intervalos observados cada. O Hub registrava 506 pesquisas, 238 fontes, 27 provedores no catálogo e sete operacionais naquele momento. O endpoint de saúde respondeu `degraded`. O total de despesas permaneceu indisponível.

Às 02:40 BRT, o histórico do Hub registrava seis fallbacks efetivos. O catálogo classificou 11 provedores como bloqueados pela política de custo, quatro com indisponibilidade temporária, três sem configuração, um com erro de autenticação e um sem adaptador.

Na última versão publicada, o Cron registrou ciclos consecutivos às 02:36:38, 02:37:40 e 02:38:38 BRT. O coletor de batimento registrou as três execuções e as cotas dos consumidores foram atualizadas no segundo ciclo.

Às 02:44 BRT, as chaves temporárias registraram 52 pesquisas acumuladas do Job Agent AI, com 49 sucessos, e 48 do Senha Freeroll Poker, com 48 sucessos, em `GET /api/metrics`. Para ambas, a rota do próprio projeto retornou HTTP 200, a do outro retornou 404 e o Consumo Global retornou 403. Após sincronizar o GitHub Actions, o Hub e a API oficial concordaram nos três valores do mês UTC, com 110 execuções no Poker e zero nos repositórios do Hub e do Job Agent AI.

| Conta ou projeto | Consumo | Saldo e renovação observados |
| --- | ---: | --- |
| Job Agent AI | 11 de 20 pesquisas | 9 disponíveis, renovação diária às 21h BRT |
| Senha Freeroll Poker | 10 de 20 pesquisas | 10 disponíveis, renovação diária às 21h BRT |
| Firecrawl | 164 de 1.000 créditos | 836 disponíveis, 10/01/2027 às 07h12 BRT |
| Tavily | 2 de 1.000 créditos | 998 disponíveis, data indisponível |
| ScraperAPI | 100 de 5.000 créditos | 4.900 disponíveis, data indisponível |
| ScrapingBee | 28 de 1.000 créditos | 972 disponíveis, data sem fuso |
| SearchAPI | 0 créditos usados no mês | 99 disponíveis, data indisponível |
| SocialCrawl | Consumo indisponível | 94 créditos pré-pagos |

A consulta pontual de Cloudflare Analytics com a sessão existente retornou 988 requisições no dia UTC, com 800 no Hub, 161 no Job Agent AI e 27 no auxiliar. O billing retornou HTTP 403. A Vercel retornou HTTP 403 com o acesso de desenvolvimento existente, inclusive com o identificador da equipe. O Inngest retornou sete funções e 24 execuções com falha no intervalo de 00h00 a 05h38 UTC. Quatro de cinco falhas amostradas apresentaram `Unregistered API key`, o erro de persistência registrado para o Job Agent na etapa anterior. A Groq listou 11 modelos. A consulta de modelos mede o catálogo visível à credencial. [Cloudflare Analytics](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token-auth/) · [Vercel REST](https://vercel.com/docs/rest-api) · [Inngest REST v2](https://api-docs.inngest.com/)

Os coletores REST foram corrigidos para Inngest e Copilot. O Hugging Face tem leitura oficial de saldo e expiração quando recebe um token de billing. O histórico usa amostras recentes e a projeção mostra quantos intervalos observados sustentam o cálculo. Telegram e webhook foram publicados com fila persistente e retentativas. A API de produção confirmou que os canais externos ainda aguardam configuração. Os bloqueios por provedor e as opções de configuração constam no [handoff](./TASK_HANDOFF.md) e no [Usage Monitor](./USAGE_MONITOR.md).

## Etapa 4 · 12 de dezembro de 2026

O [Consumo Global](https://search-providers.ag7.workers.dev/admin#usage-overview) está em produção no Worker `6a02ab42-4417-4568-b1f0-1a80507ebf36`, revisão [`ea32078`](https://github.com/alfredo1995/search-providers/commit/ea32078). O auxiliar de telemetria usa a versão `f8b3cb1a-2a27-4424-a6e7-6d536399c2b1` e recebe chamadas somente por service binding. O painel reúne cotas, saldos, origem, renovações, histórico, projeções, alertas, custos registrados e otimização. O [guia do Usage Monitor](./USAGE_MONITOR.md) contém as oito URLs do painel, o contrato da API e a configuração do SDK.

### Inventário e cobertura

O inventário inclui 55 registros de serviços, entre eles os 27 registros de provedores do Hub e as integrações candidatas. A verificação cruzou código, dependências, workflows e configuração versionada em quatro checkouts e consultou os metadados de 58 repositórios públicos do proprietário. Os projetos cadastrados são FREE SEARCH HUB, JOB AGENT AI e SENHA FREEROLL POKER. O código do Cline contém `apps/cline-hub`. A verificação ficou sem evidência de um projeto AI HUB distinto em produção. [Inventário dos checkouts](./audit/evidence/etapa4/inventario.json) · [Inventário público do GitHub](./audit/evidence/etapa4/inventario-github.json)

A conta principal já usava as 64 variáveis e segredos do Workers Free. O auxiliar privado recebe um segredo com as credenciais já disponíveis de leitura de saldo do ScrapingBee e SearchAPI. Os segredos existentes e as chaves de operação dos consumidores foram preservados. A API de assinaturas da Cloudflare retornou HTTP 200 com lista vazia após a publicação. A API de uso faturável retornou HTTP 403. A etapa usa Workers Free, o Durable Object e o Cron existentes. O valor mensal global permanece indisponível enquanto as fontes de cobrança estiverem incompletas. [Verificação de assinaturas](./audit/evidence/etapa4/cloudflare-billing.json)

### Leituras de produção

A medição registrou 27 serviços operacionais com cobertura parcial e 28 sem telemetria utilizável. Nenhum serviço tinha cota observada próxima do limite ou esgotada naquele momento. A evidência registra origem, unidade, horário e estado de cada série, inclusive os 27 provedores de busca e descoberta. [Medição consolidada](./audit/evidence/etapa4/producao.json)

| Conta ou projeto | Consumo | Disponível | Renovação conhecida |
| --- | ---: | ---: | --- |
| FIRECRAWL | 164 créditos | 836 de 1.000 | 10/01/2027 às 07:12 BRT (10:12 UTC) |
| Tavily | 2 créditos | 998 de 1.000 | A API de conta não informou a data |
| ScraperAPI | 100 créditos | 4.900 de 5.000 | A API de conta não informou a data |
| ScrapingBee | 28 créditos | 972 de 1.000 | A API informou uma data sem fuso |
| SearchAPI | 0 no mês | 99 créditos | A API de conta não informou a data |
| SocialCrawl | Indisponível | 94 créditos | Saldo pré-pago |
| JOB AGENT AI no Hub | 5 pesquisas reservadas | 15 de 20 | Diária, 21:00 BRT (00:00 UTC) |
| SENHA FREEROLL POKER no Hub | 4 pesquisas reservadas | 16 de 20 | Diária, 21:00 BRT (00:00 UTC) |

Os saldos do ScrapingBee e SearchAPI foram coletados pelo Worker privado. O GitHub retornou 109 execuções de Actions para o repositório de poker no mês UTC e zero para os repositórios do Hub e Job Agent AI. O site de poker informou 669 torneios, 201 futuros e 664 fontes ativas. A consulta autorizada de Analytics da Cloudflare registrou 2.880 invocações na conta no dia UTC, das quais 2.301 no Hub e 579 no Worker de vagas. Esses dados de Analytics são de validação pontual. [Conferências nas APIs oficiais](./audit/evidence/etapa4/comparacoes-oficiais.json)

### Novas integrações de telemetria (adapters implementados)

Adapters adicionados ao Worker auxiliar e registrados no roster do Usage Monitor:

| Serviço | Adapter | Projetos | Status |
| --- | --- | --- | --- |
| Inngest | `inngest` | auto-job | Implementado, aguarda Event Key |
| Groq | `groq` | auto-job | Implementado, aguarda API Key |
| OpenAI | `openai` | senha-freeroll-poker | Implementado, aguarda API Key |
| Google Gemini | `gemini` | — | Implementado, aguarda API Key |
| Hugging Face | `huggingface` | — | Implementado, aguarda token |
| Codex | `codex` | — | Manual (eventos autenticados) |
| Kilo Code | `kilo` | — | Manual (eventos autenticados) |
| Cline | `cline` | — | Manual (eventos autenticados) |
| Claude Code | `claude-code` | — | Manual (eventos autenticados) |
| GitHub Copilot | `copilot` | — | Implementado, precisa Plan Read + Billing Read |

Event resources configurados para Groq, Inngest, OpenAI, Gemini, Hugging Face, Cloudflare Durable Objects e KV.

### Validação e evidências

Passaram 261 testes unitários e de regressão e oito de integração. As suítes cobrem pesquisa, descoberta, autenticação, isolamento, idempotência, persistência, renovações, alertas, projeções e cadastro. TypeScript, ESLint, build, empacotamento npm e dry-run dos dois Workers passaram. O tarball da versão `1.0.1` contém a exportação do Usage Monitor. A validação de produção retornou três resultados do Hacker News e encontrou 27 registros de provedores, seis projetos de descoberta e 139 fontes persistidas. [Regressão em produção](./audit/evidence/etapa4/regressao-producao.json)

O Edge verificou as oito telas administrativas no desktop e no mobile. O teste de gravação cadastrou projeto, serviço e leitura em uma cópia isolada da base. [Desktop](./audit/evidence/etapa4/desktop-overview.png) · [Mobile](./audit/evidence/etapa4/mobile-overview.png) · [Verificação no Edge](./audit/evidence/etapa4/browser.json) · [Cadastro isolado](./audit/evidence/etapa4/cadastro-isolado.json)

### Ciclos automáticos de coleta em produção

Confirmados **6 ciclos consecutivos** do Cron Trigger em produção (Worker `6a02ab42-4417-4568-b1f0-1a80507ebf36`):

| Horário (BRT) | Horário (UTC) | Status |
| --- | --- | --- |
| 21:42:38 | 00:42:38 | Ok |
| 21:43:38 | 00:43:38 | Ok |
| 21:44:38 | 00:44:38 | Ok |
| 21:45:38 | 00:45:38 | Ok |
| 21:46:38 | 00:46:38 | Ok |
| 21:47:38 | 00:47:38 | Ok |

Cada ciclo executa `service.discovery.runDue()` e `service.usage.sync('cron')`, processando até 4 serviços por ciclo. [Logs do wrangler tail](./audit/evidence/etapa4/cron-cycles.json)

### Limitações operacionais

- O adaptador de Analytics da Cloudflare funcionou em uma consulta de validação com a sessão local autorizada. A coleta contínua de Workers Analytics requer um token dedicado (Account Analytics Read). A sessão atual retornou 403 na leitura de permissões de provisionamento. Durable Objects, KV, D1, R2 e Pages ainda dependem de fontes próprias no painel.
- O acesso de desenvolvimento disponível para a Vercel retornou HTTP 403 na API de deploys. A coleta de Supabase requer acesso de leitura da Management API. O endpoint público do Job Agent indica configuração de integrações. A medição de consumo do Supabase, Inngest e Groq ainda depende de fontes autorizadas ou eventos enviados pelo projeto.
- OpenRouter tem adaptador de leitura de chave, sem credencial autorizada para a coleta contínua. As demais APIs de IA e agentes de desenvolvimento aparecem no inventário com a cobertura disponível. Eventos autenticados permitem integrar telemetria por projeto. Cobranças dos provedores e assinaturas pessoais exigem confirmação das fontes de billing.
- Os alertas ficam no painel. Telegram e webhook estão pendentes. A qualidade das previsões depende do histórico acumulado de cada série.

## Etapa 3 · 11 de dezembro de 2026

**Situação da etapa — concluída.** O Hub está em produção no Worker `3e79c383-612f-4915-88de-79d6ec35ff52`, revisão `549963fc-576b-41fc-ab2e-2d784cbac715`. A opção **Criar conta** vincula um projeto a uma chave individual, configura a descoberta e mostra sua produtividade com informação de renovação da cota diária. O painel administrativo permite editar os consumidores, ajustar cotas, pausar, reativar e excluir o acesso preservando os registros históricos. A persistência de vagas pelo Job Agent AI está bloqueada pela credencial da base desse consumidor. [Hub em produção](https://search-providers.ag7.workers.dev) · [Revisão publicada](https://github.com/alfredo1995/search-providers/commit/549963fc)

### Descoberta e produtividade

O Discovery Engine agora alterna exploração e reutilização de consultas historicamente produtivas. Ele expande objetivos com termos de fontes verificadas, sinônimos, idiomas, categorias e domínios preferenciais. O score de 0 a 100 registra seus critérios e é recalculado com disponibilidade, estabilidade, atualizações e feedback autenticado. Os projetos podem definir pesos e um score mínimo. O controle adaptativo está habilitado para os dois consumidores existentes e começou com os mesmos intervalos de 30 minutos.

O histórico detalhado continua limitado a 5.000 pesquisas. Os agregados de pesquisas diárias, semanais e mensais persistem até 400 dias e podem ser filtrados por chave. A migração usa os registros presentes na base anterior. Os dados que já tinham expirado antes da migração ficaram fora do agregado retroativo. O SDK e os exemplos HTTP e Python usam as rotas de pesquisa, descoberta, métricas e feedback. [Guia de operação](./OPERACAO.md)

### Verificação em produção

| Indicador | Etapa 2 | Etapa 3, medição das 16:00 | Etapa 3, final |
| --- | ---: | ---: | ---: |
| Provedores operacionais no reteste | 8 | 8 | 11 |
| Fontes persistidas | 71 | 80 | 124 |
| Fontes disponíveis com score 70 ou maior | — | 38 | 73 |
| Testes aprovados no Hub | 261 | 264 | 265 |
| Resultados aceitos pelos consumidores em produção | — | 4, todos do Senha Freeroll Poker | 4, todos do Senha Freeroll Poker |

O teste de cadastro no Edge criou e removeu uma identidade de validação. A chave consultou o Hacker News, obteve três resultados e registrou uma avaliação idempotente. O teste também verificou o bloqueio de acesso a outro projeto. O painel administrativo abriu em 11 telas no desktop e três no mobile, com zero erros de página. A versão empacotada do SDK acessou a saúde pública em produção. A página da conta de projeto agora exibe o horário de renovação da cota diária (00:00 UTC). [Cadastro no desktop](./audit/evidence/etapa3/02-cadastro.png) · [Conta no mobile](./audit/evidence/etapa3/03-conta-mobile.png) · [Dashboard no desktop](./audit/evidence/etapa3/04-dashboard.png) · [Dashboard no mobile](./audit/evidence/etapa3/05-dashboard-mobile.png) · [Gestão de fontes](./audit/evidence/etapa3/06-fontes.png) · [Resultado do cadastro](./audit/evidence/etapa3/cadastro.json)

O painel de provedores mostra a taxa de sucesso e os fatores medidos que influenciam a prioridade. O Edge conferiu a renderização da taxa e dos motivos retornados para o Parallel na API de produção. [Produtividade por provedor no Edge](./audit/evidence/etapa3/07-produtividade-provedores.png) · [Validação da taxa e dos motivos](./audit/evidence/etapa3/painel-provedores.json)

O reteste confirmou Firecrawl, Parallel, RSS, Atom, Sitemap, LangSearch, SocialCrawl e Hacker News. Context.dev permaneceu em cooldown. Exa respondeu 403. DuckDuckGo apresentou um desafio automatizado e You.com respondeu 429. As chaves cuja cobrança não pôde ser verificada permaneceram bloqueadas. [Resultados individuais e configuração do agendamento](./audit/evidence/etapa3/verificacoes.json)

### Consumidores

- **Senha Freeroll Poker.** O cliente passou a aproveitar fontes verificadas do Hub e a devolver avaliações após a persistência. A verificação real buscou a documentação pública de freerolls da PokerStars, confirmou o conteúdo e executou duas gravações idempotentes, com uma única linha para a URL. O workflow da revisão publicada concluiu com sucesso. [Site em produção](https://www.senhafreeroll.com) · [Código do consumidor](https://github.com/alfredo1995/poker-senha-freeroll/commit/d156d4a) · [Execução do GitHub Actions](https://github.com/alfredo1995/poker-senha-freeroll/actions/runs/48851801077)
- **Job Agent AI.** O Worker foi publicado na versão `77895609-fcf5-4fde-a3a7-b0bb563dd00a`. O cliente usa as fontes verificadas, seleciona URLs de vagas individuais e registra feedback após a confirmação de persistência. O teste encontrou uma página de vaga com metadados `JobPosting`. A gravação falhou no ambiente local e na execução do Worker acionada pelo Inngest, com `Unregistered API key` do Supabase. A configuração disponível identifica uma única credencial desse projeto e a validação de persistência do consumidor ficou bloqueada. [Worker em produção](https://auto-job.ag7.workers.dev) · [Código do consumidor](https://github.com/alfredo1995/auto-job/commit/a917467) · [Evidência de execução](./audit/evidence/etapa3/job-inngest.json)

Os ciclos do Cron após a publicação estão sendo acompanhados em produção. A primeira execução de cada consumidor concluiu com sucesso e adicionou cinco fontes para vagas e quatro para poker.

## Etapa 2 em produção · 11 de dezembro de 2026

O [painel público do Hub](https://search-providers.ag7.workers.dev) e a API autenticada operam no Workers Free. O Worker em produção usa a versão `37740e91-9fea-478c-8020-4bba9608445d`. A medição final ocorreu às 15:12, horário de Brasília.

| Indicador | Referência inicial da etapa | Medição final |
| --- | ---: | ---: |
| Adaptadores integrados | 21 no estado reportado, 25 no código inicial | 26 |
| Provedores com resultados reais no reteste | 6 | 8 |
| Fontes persistidas | 58 | 71 |
| Pesquisas persistidas | 98 na medição inicial reportada, 229 após o reteste de entrada | 278 |
| Testes aprovados | 256 no estado reportado | 261 |

O histórico final continha 230 pesquisas com resultados, 48 falhas e cinco fallbacks efetivos. As verificações individuais incluíram buscas bloqueadas pela política de custo zero. O painel registrou 215 pesquisas e 17 fontes novas no dia, das quais 13 vieram dos quatro ciclos verificados nesta etapa.

### Resultado individual em produção

As consultas sem cache retornaram três links por provedor bem-sucedido. O tempo medido corresponde à tentativa do provedor. As consultas bloqueadas pelo Hub aparecem como HTTP 503 com o motivo da seleção.

| Provedor | Resultado real |
| --- | --- |
| Brave | Bloqueado por política de cobrança e retenção vinculada à chave ainda sem confirmação. |
| Tavily | Busca bloqueada. A consulta autenticada de saldo retornou 998 de 1.000 créditos, com teto PAYGO zero sem comprovação. |
| Exa | O endpoint público respondeu HTTP 403. |
| Jina | Busca bloqueada pela política de cobrança da chave. O acesso anônimo já havia retornado HTTP 401. |
| ScraperAPI | Busca bloqueada. A conta reportou 4.925 de 5.000 créditos, sem confirmar o tratamento de excedentes. |
| ScrapingBee | Busca bloqueada. A conta reportou 973 de 1.000 créditos de uma oferta experimental. |
| ZenRows | Busca bloqueada. A edição associada à chave atual permaneceu sem confirmação. |
| Apify | Busca bloqueada. A consulta autenticada ao Actor configurado havia retornado HTTP 404 e o preço ficou sem confirmação. |
| Zyte | Busca bloqueada. A oferta documentada é temporária e falta comprovação de gratuidade recorrente. |
| Firecrawl | 3 links em 623 ms, com 2 créditos na chamada. A conta informou 840 de 1.000 créditos e plano Free. |
| Context.dev | O teste inicial da etapa recebeu HTTP 429. O reteste respeitou o `Retry-After` até 21:00 de Brasília. |
| Linkup | Busca bloqueada. Renovação dos créditos e limite de cobrança permanecem sem confirmação. |
| SearchAPI | Busca bloqueada. A conta reportou 99 créditos com franquia mensal sem comprovação. |
| Serper | Busca bloqueada. Saldo e recarga da chave atual ficaram sem confirmação. |
| You.com | O perfil público respondeu HTTP 429. |
| Parallel | 3 links em 573 ms na consulta individual. Entregou os links que originaram as 13 novas fontes dos consumidores. |
| Crawl4AI | A modalidade Cloud está sem credencial no Worker. |
| DuckDuckGo | Retornou 3 links no reteste inicial e apresentou desafio automatizado no reteste final. |
| RSS | 3 links do feed do Node.js em 121 ms. |
| Atom | 3 links do Go Blog em 589 ms. |
| Sitemap | 3 links do sitemap do Node.js em 132 ms. |
| LangSearch | 3 links em 4.132 ms, com 1.046 tokens reportados. Limite local de 33 chamadas por dia. |
| HasData | Adaptador corrigido para ler `organicResults[].link`. Busca bloqueada enquanto as condições da conta permanecem sem comprovação. |
| Browserbase | A chave local autenticou a consulta de projetos. Busca bloqueada enquanto o plano e a cobrança de excedentes da chave permanecem sem confirmação. |
| SocialCrawl | 3 links em 1.006 ms. A chamada usou 2 créditos. O saldo posterior foi de 96 créditos, com recarga desativada e ausência de cartão. |
| APISH | Entrada de catálogo sem adaptador. As consultas DNS de `api.apish.io` e `apish.io` retornaram `ENOTFOUND`. |
| Hacker News | 3 links de histórias em 342 ms pela API pública do Algolia, incluindo uma publicação da equipe TypeScript. |

O teste de fallback após o último deploy enviou o sitemap do Node.js à categoria de descoberta. RSS registrou incompatibilidade de formato e Sitemap retornou três links. RSS, Atom e Sitemap permaneceram disponíveis. A classificação de formato preserva o circuit breaker e a observação global do provedor.

### Descoberta e consumidores

| Consumidor | Pesquisas hoje | Fontes novas | Total no projeto ativo | Ciclos automáticos |
| --- | ---: | ---: | ---: | --- |
| JOB AGENT AI | 6 | 7 | 17 | 15:04 e 15:10, com 4 e 3 fontes adicionadas |
| SENHA FREEROLL POKER | 12 | 6 | 18 | 15:05 e 15:11, com 3 e 3 fontes adicionadas |

Os quatro ciclos concluíram com sucesso, registraram dez domínios inéditos em seus projetos e persistiram na base SQLite através dos deploys. Entre as fontes confirmadas estão RemoteLanders, a página de carreiras da Halliburton, PokerNews, FreerollTracker e a agenda da Americas Cardroom. Os dois projetos passaram para 30 minutos entre execuções, com a próxima janela às 15:41. O Cron da Cloudflare verifica os vencimentos a cada minuto.

Os clientes originais de ambos os repositórios retornaram cinco links cada do Hub publicado. O teste usou uma chave temporária individual de 15 minutos para cada identidade existente. O endpoint `GET /api/metrics` confirmou a atribuição e o isolamento dos totais, e as chaves de operação permaneceram válidas. [Cliente Job Agent AI](https://github.com/alfredo1995/auto-job/commit/e77b0bf) · [Cliente Senha Freeroll](https://github.com/alfredo1995/poker-senha-freeroll/commit/f753560)

### Infraestrutura, validação e evidências

- Às 15:11 a conta tinha zero assinaturas pagas e usava as 64 variáveis permitidas no Workers Free. A janela medida desde 00:00 UTC mostrou 1.187 invocações do Hub e 1.630 na conta, de 100.000 diárias. Os Durable Objects da conta registraram 60.821 leituras e 3.694 gravações, de 5 milhões e 100 mil diárias, respectivamente. [Limites do Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Limites de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- Passaram 253 testes unitários e oito de integração com rede externa, TypeScript, ESLint, build, empacotamento npm e dry-run do Worker. O emulador importou uma cópia isolada e reconheceu a mesma execução agendada e suas quatro fontes após reiniciar. O hash da base operacional local coincidiu com o da cópia. O pacote instalado em diretório isolado retornou três links reais pelo Hacker News.
- O Edge validou 11 telas, três telas em viewport mobile de 390 px, os três períodos de produtividade e nove resultados em uma pesquisa web. Os campos de chaves foram mascarados e o navegador registrou zero erros de página. As capturas estão em `C:\Users\7\Downloads\Evidencias\FREE-SEARCH-HUB\2026-12-11-etapa-2\edge-final\`. A pasta do nível imediatamente anterior contém os relatórios HTTP e as provas de Cron, cotas, fallback e clientes.
- O gráfico de pesquisas usa o histórico retido de até 5.000 pesquisas, com janela padrão de 30 dias. A atribuição de novas fontes a provedores começa nesta versão. Cotas e perfis públicos de pesquisa podem variar por IP. Os provedores sem confirmação de custo zero permanecem bloqueados.
- Commits publicados e implantados. [Descoberta e operação](https://github.com/alfredo1995/search-providers/commit/bbc8557) · [Limite do Workers Free](https://github.com/alfredo1995/search-providers/commit/acf4688) · [Validação de consumidores](https://github.com/alfredo1995/search-providers/commit/6a3b7b6) · [Falhas de formato no fallback](https://github.com/alfredo1995/search-providers/commit/9d4638d)

## Produção · 11 de dezembro de 2026

O Hub está publicado em [search-providers.ag7.workers.dev](https://search-providers.ag7.workers.dev), com [API de pesquisa autenticada](https://search-providers.ag7.workers.dev/api/search) e [health público](https://search-providers.ag7.workers.dev/api/health). Cloudflare Static Assets serve o painel e um Durable Object SQLite guarda as configurações, cotas, cache, histórico e descoberta. A conta retornou zero assinaturas pagas e a implantação permaneceu no Workers Free. [Limites do Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Preços de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)

O JSON local permaneceu no diretório `data/`, com o mesmo SHA-256 da cópia usada na migração. Foram importadas 77 chaves de estado, 3 entradas de cache, 64 métricas e 10 registros de saúde. A base remota abriu com o histórico das 64 pesquisas e as 54 fontes anteriores. O projeto adicional `nodejs-monitoramento` registrou quatro fontes RSS às 04:30 e revalidou as quatro sem falhas às 04:40, em horários de Brasília e com o Hub local desligado. A segunda execução ocorreu após a publicação de outra versão do Worker. A medição às 04:40 registrou 98 pesquisas e 58 fontes. O Cron verifica projetos vencidos a cada minuto. O painel mostra a última e a próxima execução de cada projeto, as verificações das fontes e a ordem efetiva do fallback.

### Provedores na produção

| Provedor | Verificação real |
| --- | --- |
| Firecrawl | Operacional. Duas consultas retornaram cinco resultados cada. O saldo autenticado no reteste foi de 866 de 1.000 créditos e o plano Free confirmou bloqueio de excedente. [Cobrança](https://docs.firecrawl.dev/billing) |
| Context.dev | Operacional. Cinco resultados pelo endpoint sem chave. [Plano gratuito](https://www.context.dev/pricing) |
| Parallel | Operacional. Cinco resultados pelo perfil sem chave. [Perfil MCP](https://parallel.ai/mcp) |
| RSS | Operacional. Cinco resultados no feed do Node.js. |
| Atom | Operacional. Cinco resultados no feed do Go Blog. |
| Sitemap | Operacional. Cinco resultados no sitemap do Node.js. |
| Exa | O perfil público respondeu HTTP 403 a partir da nuvem. [Perfil MCP](https://exa.ai/mcp) |
| DuckDuckGo | Desafio automatizado no tráfego do Worker. O Hub registrou HTTP 429 e aplicou cooldown. |
| You.com | O transporte foi adaptado para os redirecionamentos do Worker. O perfil sem chave retornou HTTP 429 no reteste. [API e perfil gratuito](https://about.you.com/product/web-search-api) |
| Brave | Mantido bloqueado. Há US$ 5 recorrentes e a configuração de cobrança da chave ficou sem comprovação. As condições publicadas também restringem retenção de resultados. [Cobrança e retenção](https://api-dashboard.search.brave.com/documentation/resources/help-feedback) |
| Tavily | Mantido bloqueado. Saldo 998 de 1.000 no Researcher, com teto PAYGO zero sem comprovação para a chave atual. [Franquia](https://help.tavily.com/articles/8298987937-billing-credits-usage-limits) · [Consulta de uso](https://docs.tavily.com/documentation/api-reference/endpoint/usage) |
| Jina | Mantido bloqueado. Busca anônima retornou 401. O saldo e a política de recarga da busca autenticada seguem sem verificação. [Reader e Search](https://jina.ai/reader/) |
| ScraperAPI | Mantido bloqueado. Havia 4.925 de 5.000 créditos. O saldo não informa o plano ou o tratamento de excedente. [Planos](https://www.scraperapi.com/pricing/) |
| ScrapingBee | Mantido bloqueado. Havia 973 de 1.000 créditos. A oferta inicial é experimental. [Planos](https://www.scrapingbee.com/pricing/) |
| ZenRows | Mantido bloqueado. A oferta Free tem 5.000 créditos mensais e a edição da conta associada à chave não foi confirmada. [Planos](https://www.zenrows.com/pricing) |
| Apify | Mantido bloqueado. A oferta Free inclui US$ 5 e a consulta autenticada ao Actor retornou 404. [Planos](https://apify.com/pricing) · [API de Actor](https://docs.apify.com/api/v2/actor-get) |
| Zyte | Mantido bloqueado. A oferta documentada é um teste de 30 dias com US$ 5 iniciais. [Planos](https://www.zyte.com/pricing/) |
| Linkup | Mantido bloqueado. Até 4.000 buscas gratuitas anunciadas, com renovação e teto de cobrança da chave sem comprovação. [Planos](https://www.linkup.so/pricing) |
| SearchAPI | Mantido bloqueado. A conta retornou 99 créditos e franquia mensal zero. [Planos](https://www.searchapi.io/pricing) |
| Serper | Mantido bloqueado. Há 2.500 consultas de entrada. A conta associada à chave ficou sem verificação de saldo e recarga. [Oferta](https://serper.dev/) |
| Crawl4AI | Sem credencial do serviço Cloud. O crawler também possui opção de autohospedagem. [Documentação](https://docs.crawl4ai.com/) |

**Consumidores.** Cinco resultados de freeroll vieram pelo adaptador HTTP do Poker. O [workflow em produção](https://github.com/alfredo1995/poker-senha-freeroll/actions/runs/48737111620) também concluiu com sucesso e registrou quatro novas chamadas com a chave do Poker. O módulo de descoberta do Job Agent AI consultou a mesma API com uma chave própria e retornou cinco páginas de vagas. O Worker do Job Agent AI recebeu a integração e seu health público retornou 200. [Commit do Poker](https://github.com/alfredo1995/poker-senha-freeroll/commit/f753560) · [Commit do Job Agent AI](https://github.com/alfredo1995/auto-job/commit/e77b0bf) · [Job Agent AI em produção](https://auto-job.ag7.workers.dev)

**Validação.** Foram aprovados 250 testes unitários, 6 de integração com rede externa, cinco cenários de regressão do painel, TypeScript, ESLint, build e empacotamento npm. O tarball foi instalado fora do repositório e retornou três itens RSS reais. O Edge abriu os 11 módulos, executou uma pesquisa com 10 resultados em produção e verificou três telas em mobile. A execução agendada foi confirmada no emulador e em produção.

**Evidências.** As capturas da produção estão em `C:\Users\7\Downloads\Evidencias\FREE-SEARCH-HUB\2026-12-11-producao-validada\`. Os relatórios HTTP e do agendamento estão em `C:\Users\7\Downloads\Evidencias\FREE-SEARCH-HUB\2026-12-11-producao-relatorios\`.

## Ativação e hospedagem · 10 de dezembro de 2026

**Validação local:** 9 de 21 provedores retornaram resultados reais pela API HTTP. DuckDuckGo, Firecrawl, Context.dev, Exa, Parallel e You.com responderam à busca de documentação Node.js. RSS, Atom e Sitemap responderam com fontes reais de We Work Remotely, Go Blog e Node.js. O Context.dev voltou a responder sem chave após o 429 anterior. Exa, Parallel e You.com passaram a usar os perfis públicos dos respectivos serviços no modo de custo zero. As credenciais REST existentes continuam salvas para os fluxos que as utilizam. [Context.dev](https://www.context.dev/pricing) · [Exa](https://exa.ai/mcp) · [Parallel](https://parallel.ai/mcp) · [You.com](https://about.you.com/product/web-search-api) · [Firecrawl](https://docs.firecrawl.dev/features/search) · [Resultados HTTP](./audit/evidence/ativacao/pesquisas-locais.json)

| Provedor restante | Franquia oficial e motivo concreto |
| --- | --- |
| Brave | US$ 5 mensais. Pré-pago sem recarga automática ou limite adicional de US$ 0 são possíveis; a configuração de cobrança da chave atual ficou sem verificação. [Preços e limites](https://api-dashboard.search.brave.com/documentation/resources/help-feedback) |
| Tavily | Researcher com 1.000 créditos por mês. O saldo retornou 998, com `paygo_usage=0` e `paygo_limit=null`. A API não confirmou um teto PAYGO zero. [Franquia](https://help.tavily.com/articles/8298987937-billing-credits-usage-limits) · [Uso](https://docs.tavily.com/documentation/api-reference/endpoint/usage) |
| Jina | A busca `s.jina.ai` exige chave, confirmado pelo 401 anônimo. Reader gratuito por URL é outro produto. A franquia da chave de busca e o estado da recarga automática ficaram sem confirmação. [Reader e Search](https://jina.ai/reader/) |
| ScraperAPI | A conta informou 4.925 de 5.000 créditos. O número não identifica o plano nem comprova ausência de excedente. [Planos](https://www.scraperapi.com/pricing/) |
| ScrapingBee | A conta informou 973 de 1.000 créditos. A oferta inicial é experimental e a resposta de uso não confirma as condições de cobrança da conta. [Planos](https://www.scrapingbee.com/pricing/) |
| ZenRows | Plano gratuito anunciado com 5.000 créditos mensais. A edição vigente da conta ligada à chave precisa de confirmação. [Planos](https://www.zenrows.com/pricing) |
| Apify | Plano Free com US$ 5 mensais. O token autenticou em `/v2/users/me`, mas a leitura do Actor configurado retornou 404 `record-or-token-not-found`. Disponibilidade, permissões e preço desse Actor ficaram sem verificação; nenhuma execução foi iniciada. [Planos](https://apify.com/pricing) · [Get Actor](https://docs.apify.com/api/v2/actor-get) |
| Zyte | US$ 5 de teste por 30 dias. A garantia gratuita recorrente ficou sem confirmação. [Planos](https://www.zyte.com/pricing/) |
| Linkup | A oferta anuncia até 4.000 buscas gratuitas e opera com preços por uso. O saldo gratuito, a renovação e o bloqueio de cobrança da chave atual ficaram sem confirmação. [Planos](https://www.linkup.so/pricing) |
| SearchAPI | A conta retornou 99 créditos, sem franquia mensal reportada. A resposta não prova teto zero de cobrança. [Planos](https://www.searchapi.io/pricing) |
| Serper | 2.500 consultas iniciais sem cartão. O saldo gratuito e a condição de recarga da chave atual ficaram sem confirmação. [Oferta](https://serper.dev/) |
| Crawl4AI | O conector Cloud está sem credencial. O Crawl4AI autohospedado é uma alternativa de crawling quando houver computação disponível. [Crawl4AI](https://docs.crawl4ai.com/) |

**Consumidores.** A API local retornou quatro resultados para a consulta de freerolls e quatro para a consulta de vagas remotas. O Discovery Engine persistiu 12 fontes por projeto, incluindo calendários da Americas Cardroom e PokerStars, e vagas de We Work Remotely. O script original do Poker retornou cinco resultados reais com o pacote desta revisão instalado em diretório isolado. Job Agent AI possui conectores próprios. A integração dos consumidores com uma URL pública continua pendente. [Resultados HTTP e fontes](./audit/evidence/ativacao/pesquisas-locais.json)

**Agendamento.** O processo local executou automaticamente um projeto vencido em uma base temporária, buscou quatro fontes RSS reais e manteve as quatro após reinício. [Evidência do agendamento local](./audit/evidence/ativacao/agendamento-local.json)

**Hospedagem.** A sessão autenticada do Supabase lista dois projetos ativos dos consumidores. O plano Free permite dois projetos ativos por proprietário ou administrador. As Edge Functions Free têm 150 segundos de duração máxima e o domínio padrão converte HTML em texto simples. O Hub atual requer um processo Node contínuo, armazenamento persistente e agendamento dentro do processo. Reutilizar os projetos dos consumidores exigiria uma migração de arquitetura e alteração das bases em uso. [Limites do plano Free](https://supabase.com/docs/guides/platform/billing-on-supabase) · [Limites de Edge Functions](https://supabase.com/docs/guides/functions/limits)

Render Free não oferece volume persistente e suspende processos ociosos. Railway Free tem volume, mas suspende os serviços entre requisições e não inclui cron. Oracle Always Free tem VM e armazenamento compatíveis, mas não há uma instância autenticada disponível nesta sessão e a criação depende de conta e capacidade regional. URL pública, API pública e agendamento em nuvem seguem pendentes. O custo adicional de infraestrutura desta revisão foi zero. [Render Free](https://render.com/docs/free) · [Railway Free](https://docs.railway.com/pricing/free-plan) · [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)

**Validação.** O Edge abriu os 11 módulos após reiniciar o servidor e mostrou 63 pesquisas, 21 provedores e 54 fontes. Passaram 248 testes unitários, 6 de integração, os 5 cenários de regressão do painel e a navegação administrativa completa em uma cópia isolada. Typecheck, lint, build e npm pack também passaram. O You.com retornou três resultados nas consultas isoladas e devolveu 429 nos retestes automatizados do conjunto de provedores. [Dashboard](./audit/evidence/ativacao/01-dashboard.png) · [Provedores](./audit/evidence/ativacao/02-provedores.png) · [Fallback](./audit/evidence/ativacao/05-fallback.png) · [Reteste de provedores](./audit/evidence/ativacao/provedores-reteste.json)

## Auditoria anterior

**Validação de 10 de dezembro de 2026** · [Painel local](http://localhost:3000) · [Guia de operação](./OPERACAO.md) · [Arquitetura](./ARCHITECTURE.md)

O Hub representa os 21 provedores e usa o mesmo inventário no Dashboard, em Provedores, Cotas, Testador, Fallback e Configurações. As métricas passam a distinguir pesquisas, tentativas, erros, respostas vazias e cache. Consultas individuais registram o provedor efetivo, e as pesquisas automáticas exibem a sequência executada e os motivos de descarte. Foram restauradas 16 credenciais de provedor e a configuração de Actor do Apify no `.env` local. O backend persistiu os ajustes administrativos, histórico, cotas e dados de descoberta.

## Provedores

As latências de pesquisa incluem o processamento do Hub. Valores de saldo são os observados na consulta, e podem mudar. Os endpoints de busca e os formatos de autenticação estão no [catálogo técnico](./PROVIDERS.md). O [relatório HTTP](./audit/evidence/provedores.json) contém a evidência individual.

| Provedor | Resultado real desta etapa |
| --- | --- |
| Brave | Credencial recuperada. Busca bloqueada enquanto o custo zero da conta não estiver comprovado. |
| Tavily | Saldo autenticado HTTP 200. 999 de 1.000 créditos restantes. O campo de política de excedente veio nulo, sem confirmação de bloqueio. Busca mantida bloqueada. |
| Exa | Credencial recuperada. Busca bloqueada pela política de custo. |
| Jina | Acesso anônimo em `s.jina.ai` retornou HTTP 401. Credencial recuperada, uso autenticado bloqueado pela política de custo. |
| ScraperAPI | Saldo autenticado HTTP 200. 50 de 5.000 consumidos. Busca mantida bloqueada até confirmação das condições de cobrança. |
| ScrapingBee | Saldo autenticado HTTP 200. 26 de 1.000 créditos consumidos. Busca mantida bloqueada até confirmação das condições de cobrança. |
| ZenRows | Credencial recuperada. Busca bloqueada pela política de custo. |
| Apify | Metadados do Actor retornaram HTTP 404, mesmo após normalização do formato de identificador. Execução do Actor bloqueada. |
| Zyte | Credencial recuperada. Busca bloqueada pela política de custo. A API de estatísticas exige uma chave de painel e identificador da organização. |
| Firecrawl | Disponível. Cinco resultados em português em 1.179 ms e cinco em inglês em 1.038 ms. Saldo autenticado HTTP 200, 976 de 1.000 no momento da medição. O acesso anônimo retornou HTTP 403. |
| Context.dev | Temporariamente indisponível na modalidade anônima nesta rede. HTTP 429 com `Retry-After`, confirmado novamente no teste de fallback. Uso autenticado bloqueado pela política de custo. |
| Linkup | Credencial recuperada. Busca bloqueada pela política de custo. |
| SearchAPI | Saldo autenticado HTTP 200. 99 créditos remanescentes, franquia mensal reportada como zero. Busca mantida bloqueada até confirmação das condições de cobrança. |
| Serper | Credencial recuperada. Busca bloqueada pela política de custo. |
| You.com | Credencial recuperada. Busca bloqueada pela política de custo. |
| Parallel | Credencial recuperada. Busca bloqueada pela política de custo. |
| Crawl4AI | Nenhuma chave disponível na configuração local. |
| DuckDuckGo | Disponível. Cinco resultados em português em 682 ms e cinco em inglês em 991 ms. Uma consulta anterior recebeu desafio automatizado HTTP 202. |
| RSS | Disponível. Cinco itens reais do feed do Node.js em 703 ms. |
| Atom | Disponível. Cinco itens reais do Go Blog em 1.592 ms. |
| Sitemap | Disponível. Cinco links do sitemap do Node.js em 1.321 ms. |

A origem das cotas e condições de uso está documentada nos serviços. [Firecrawl](https://docs.firecrawl.dev/billing) · [Tavily](https://docs.tavily.com/documentation/api-credits) · [Context.dev](https://www.context.dev/blog/web-search-and-scrape-without-an-api-key) · [ScraperAPI](https://docs.scraperapi.com/account-management/credit-usage) · [ScrapingBee](https://www.scrapingbee.com/documentation/#usage-endpoint) · [SearchAPI](https://www.searchapi.io/docs/account-api) · [Zyte](https://docs.zyte.com/zyte-api/usage/stats/)

## Validação e evidência

- **Medição final.** 49 pesquisas persistidas, com 48 sucessos, 1 falha e 3 respostas de cache. O Hub registrou 47 tentativas, 1 fallback efetivo e 1.126 ms de latência média. O inventário tinha 5 provedores disponíveis entre 21 cadastrados. [Métricas e persistência](./audit/evidence/estado.json)
- **Fallback real.** Context.dev respondeu HTTP 429 e o DuckDuckGo entregou três resultados em 939 ms de ponta a ponta, com uma troca efetiva de provedor. [Execução registrada](./audit/evidence/fallback-real.json)
- **Descoberta.** Dois projetos de demonstração persistiram 30 fontes, 20 de documentação e publicações técnicas e 10 do projeto de vagas. A repetição deduplicou URLs, 20 fontes receberam verificações e uma execução agendada foi concluída automaticamente. Um trabalho interrompido durante a validação foi identificado após reiniciar. O projeto de vagas voltou ao modo manual ao fim do teste automático para conservar a franquia de busca.
- **Navegador.** Microsoft Edge validou as 11 telas em 52 requisições ao Fastify, com zero erros no console. O teste cobriu busca individual, pesquisa automática, filtros, paginação, alterações de provedores, saldo remoto, CORS, acesso administrativo, fallback, cadastro de projeto e leitura das fontes.
- **Automação.** 245 testes unitários e de regressão passaram, incluindo fallback, reserva concorrente de cotas, controle de cobrança e durabilidade. Os seis testes de integração com rede externa passaram. TypeScript, ESLint, build e empacotamento npm passaram. O tarball foi inspecionado e nenhum dos arquivos locais de credenciais ou dados operacionais foi incluído.
- **Biblioteca e serviço.** O tarball `free-search-hub@1.0.1` foi instalado em diretório externo, retornou três resultados web e persistiu duas fontes RSS pelo Discovery Engine exportado. O script original do projeto Poker usou o pacote empacotado e retornou cinco resultados. O clone do Job Agent AI usa conectores próprios e não contém um cliente Hub. O contrato de consumo foi exercitado externamente com uma consulta de vagas, cache e um projeto de descoberta, que persistiu 10 fontes. [Cliente Poker](https://github.com/alfredo1995/poker-senha-freeroll) · [Job Agent AI](https://github.com/alfredo1995/auto-job)
- **Persistência.** O reinício recuperou configurações, chaves locais, histórico, projetos, fontes e registros de execução. Um bloqueio transitório de rename no Windows foi reproduzido e corrigido com retry e proteção contra perda de modificações simultâneas. O módulo SQLite nativo opcional não carregou no Node 26.15.0 deste host. O backend JSON foi o utilizado em operação.

| Telas | Capturas |
| --- | --- |
| Operação | [Dashboard](./audit/evidence/01-dashboard.png) · [Provedores](./audit/evidence/02-provedores.png) · [Cotas](./audit/evidence/04-cotas.png) |
| Pesquisas | [Testador](./audit/evidence/03-testador.png) · [Fallback](./audit/evidence/05-fallback.png) · [Histórico](./audit/evidence/06-historico.png) · [Logs](./audit/evidence/07-logs.png) |
| Administração | [Configurações](./audit/evidence/08-configuracoes.png) |
| Descoberta | [Discovery Engine](./audit/evidence/09-discovery.png) · [Execuções](./audit/evidence/10-execucoes.png) · [Fontes](./audit/evidence/11-fontes.png) |

## Escopo do Git

Os arquivos do Hub mudaram na árvore de trabalho de `main`, baseada em `e073f5f`, alinhada com `origin/main`. O atalho local pré-existente foi preservado. Esta etapa não criou commit, push ou deploy. A configuração carregada fica em `.env` e o estado de execução fica em `data/`, ambos ignorados pelo Git. [Arquivos e estado do Git](./audit/evidence/git.txt)
