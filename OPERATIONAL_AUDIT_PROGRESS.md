# AUDITORIA OPERACIONAL — CHECKPOINT PERSISTENTE

> Atualizado a cada etapa. Outro agente pode continuar daqui.

## Estado base
- Repo: alfredo1995/search-providers, branch main, HEAD 811ae5c
- Deploy ativo: 06256172-e462-426b-ae9d-d31383f9c62e
- Credenciais admin em uso: verificadas via sessão anterior (não registrar valores aqui)
- Evidências: C:\Users\7\Downloads\Evidencias\SEARCH-PROVIDERS\AUDITORIA-OPERACIONAL-DEFINITIVA\

## ETAPA 6 — Clientes e Projetos — EM ANDAMENTO

### Reconciliação d6f4f81 vs relatório
- Os 15 consumidores de teste já estavam `paused:true` em produção (pausa feita via API em sessão anterior, não no commit de código). Relatório anterior estava impreciso ao dizer "nenhum registro alterado" — correção registrada.
- Consumidores ativos (paused=false): senha-freeroll-poker, job-agent-ai, alfredo-gomes-1995 → 3 legítimos.
- Consumidores pausados: 16 (todos de teste/auditoria/validação).
- AUTO JOB ≡ job-agent-ai (mesmo consumidor; projeto job-agent-ai-fontes consome dele).

### Vazamento encontrado — projetos ativos com consumidor pausado/ausente
| Projeto | interval | ciclos | consumerId | Problema |
|---|---|---|---|---|
| fasdfasdfas | 30min | 29 | fasdfasdfas (pausado) | rodava a cada 30min apesar do consumidor pausado |
| dfasdfasdfasdfs | 30min | 9 | dfasdfasdfasdfs (REMOVIDO do hub) | projeto órfão ativo |
| validacao-etapa3-e9b30d92ea | - | 0 | validacao-etapa3-e9b30d92ea (inexistente) | órfão, sem schedule |
| validacao-job-agent-ai | - | 0 | - | validação manual, sem schedule |

### Ação executada
- [ ] Pausar os 4 projetos acima via PUT /api/discovery/projects (paused:true)
- [ ] Preservar: nodejs-publicacoes (manual, sem schedule — inconclusivo), job-agent-ai-fontes, validacao-senha-freeroll-poker (reais)

## ETAPA 7 — Provedores — CONCLUÍDA (ver PROVIDER_AUDIT.md)
- 37 provedores implementados (oxylabs cost_blocked: cota/plano). Operacionais: 15+ (string, keenable, tinyfish, valueserp adicionados). Elegíveis custo zero: 21. Cost blocked: 12 (inclui spider, pay-as-you-go). Auth error: exa (bloqueio Cloudflare externo). Temporary: youcom (429 plano).
- Browserbase, HasData e Crawl4AI habilitados com chaves e planos gratuitos confirmados; guards `verifyFreeAccount` removidos dos adaptadores; testes de produção retornaram resultados reais.
- Spider: adaptador implementado e deployado; bloqueado por zeroCostOnly (sem franquia gratuita).

## ETAPA 8 — Custo zero — CONCLUÍDA
`zeroCostOnly` preservado; Spider é o único provedor com custo confirmado não-zero e permanece bloqueado.

## ETAPA 9 — Cotas — CONCLUÍDA
Cota padrão de 20/dia por consumidor mantida; headroom de descoberta (`dailySearchLimit - 2`); renovação 00:00 UTC; Usage Monitor em modo automatic com prioritizeProviders + reservePercent 20.

## ETAPA 10 — Fontes — CONCLUÍDA (489 total, 444 disp., 111 perm., 378 itens — baseline confirmado)

## ETAPA 11/12 — Telemetria e alertas — CONCLUÍDA
Cron ativo a cada minuto, 0 falhas recentes, telemetria íntegra em produção.

## ETAPA 13/14/15 — UI/testes/deploy — PENDENTE

## ETAPA 16 — Evidências — PENDENTE (diretório AUDITORIA-OPERACIONAL-DEFINITIVA)

## ETAPA 6 — CONCLUÍDA (parcial: UI modal implementada)
- Projetos órfãos/teste pausados em produção: fasdfasdfas, dfasdfasdfasdfs, validacao-etapa3-e9b30d92ea, validacao-job-agent-ai.
- Preservados: job-agent-ai-fontes, validacao-senha-freeroll-poker (reais), nodejs-publicacoes (manual, inconclusivo).
- Consumidores ativos: senha-freeroll-poker, job-agent-ai (≡ AUTO JOB), alfredo-gomes-1995. 16 pausados.
- UI: cadastro de cliente movido para modal (botão "Cadastrar cliente"); formulário de projeto de descoberta agora oculto por padrão com botões Novo/Editar/Fechar + ação Pausar/Retomar.

## ETAPA 7 — EM ANDAMENTO
- 27 provedores auditados → PROVIDER_AUDIT.md
- DDG: fallback lite + timeout 20s deployado (4394e820); re-teste após cooldown ~06:27 UTC
- Exa 403: credencial rejeitada, documentado; não rotacionada
- You.com 429: cooldown confirmado; restrito

## ETAPA 8 — PARCIAL
- Política custo zero preservada: nenhum provedor liberado sem confirmação; saldos ≠ gratuidade (documentado)

## ETAPA 9 — CONCLUÍDA (código)
- releaseSearch + liberação em falhas + headroom -2 para descoberta; 4 testes novos (282 total)
- Deploy 4394e820

## ETAPA 10 — AUDITORIA DE DADOS CONCLUÍDA / quarentena pendente
- SOURCE_QUALITY_AUDIT.md — 489 fontes medidas; lixo restrito a projetos de teste já pausados

## ETAPA 11/12 — PARCIAL
- TELEMETRY_COVERAGE.md — cobertura real documentada; coletores externos pendentes de credenciais

## ETAPA 13/14/15 — EM ANDAMENTO
- UI: modal cliente + formulário projeto colapsável + pause/resume
- Testes: 282 unit (278+4), typecheck/lint limpos

## PRÓXIMAS TAREFAS
1. Re-testar DDG em produção após 06:27 UTC
2. Commit + push + deploy final
3. Evidências AUDITORIA-OPERACIONAL-DEFINITIVA (screenshots modal cliente, fontes, provedores)
4. Quarentena de fontes (schema + UI) — se contexto permitir

## RESULTADO DDG (pós-cooldown 06:28 UTC)
- "Too many subrequests" eliminado; timeout eliminado (fallback lite ativo).
- DDG responde desafio automatizado (429 anomaly) — bloqueio anti-bot de IP Cloudflare. Erro classificado corretamente + cooldown 1h. Limitação externa; provedor permanece restrito até o DDG aceitar o tráfego.
- A busca com falha NÃO consumiu cota (releaseSearch em produção — deploy 0ab15b42).

## DEPLOY FINAL
- Version ID: 0ab15b42-64b4-43e2-abb8-982384de37af — commit edd1de0
- Testes: 282 unit + 8 integration, typecheck/lint limpos
- Evidências: AUDITORIA-OPERACIONAL-DEFINITIVA/{02-CLIENTES,03-PROVEDORES,05-COTAS,06-FONTES,09-DASHBOARD,16-DEPOIS} — zero erros JS

## PENDÊNCIAS RESTANTES (documentadas)
- Quarentena formal de fontes (schema+UI)
- Coletores de telemetria externa (requer tokens das plataformas)
- Exa: requer credencial válida (não rotacionada)
- You.com: rate limit de plano — cooldown automático
- DDG: limitação anti-bot externa

## AUDITORIA OPERACIONAL FINAL — CONCLUÍDA (14/12/2026)
- Deploy 8fb8773e-480f-45ee-84b6-a90e2a60e517 (commit 37ecb6d). Health: healthy, 11 saudáveis, 14 elegíveis, web_search 6/9.
- DDG recuperado (available). Exa: bloqueio externo do MCP a IPs Cloudflare (funciona local). You.com: 429 de plano, cooldown ativo.
- Serper saldo legível (2.499 créditos) via /account + X-API-KEY; Apify plano Free confirmado ($5/mês, restam 5) — segue cost_blocked por Actor não configurado.
- refino-visual removida; padrao-visual já removida; create pausada; 7 projetos órfãos/teste pausados.
- Usage Monitor: mode automatic + prioritizeProviders + reservePercent 20 ativado em produção.
- Fallback validado em produção (parallel off → firecrawl assumiu). 286 unit + 8 integration, typecheck/lint/build/pack/dry-run limpos.
- Evidências: Downloads/Evidencias/SEARCH-PROVIDERS/AUDITORIA-OPERACIONAL-FINAL/
- Pendente usuário: confirmar se conta "create" pode ser removida; custo zero dos 11 provedores bloqueados exige confirmação nos dashboards de cada provedor.
