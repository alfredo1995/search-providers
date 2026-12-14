# SOURCE QUALITY AUDIT — 2026-12-14

## Números reais (GET /api/sources, 489 registros)
- Total: 489 | kind=source: 111 | kind=content: 378
- Tipos: web 312, sitemap 121, html 40, rss 13, atom 3
- Por projeto: job-agent-ai-fontes 244, validacao-senha-freeroll-poker 147, nodejs-publicacoes 20, fasdfasdfas 41, validacao-job-agent-ai 12, aceite02-* 13, nodejs-monitoramento 4, dfasdfasdfasdfs 5, audit-ops-93ddd3ed 3
- Score de relevância (score bruto 0-1): ~1.0 → 148, 0.7-1 → 20, 0.4-0.7 → 211, <0.4 → 110

## Conclusões
- Fontes com relevância ~1.0 são majoritariamente legítimas (freerolls de poker, Node.js releases) — o score alto reflete correspondência temática real, não falha.
- Lixo confirmado concentrado em projetos de teste: tester.pt, dictionary.com/browse/tester (queries "teSTER") — origem `fasdfasdfas` e similares.
- Projetos de teste pausados nesta auditoria → seus ciclos param; fontes permanecem como histórico (não excluídas — reversível).

## Classificação de qualidade (existente)
`scoreSource()` em src/discovery/quality.ts combina 8 dimensões (relevância 32, aceitação 25, disponibilidade 12, estabilidade 7, conteúdo 6, frescor 8, atividade 5, unicidade 5) → excellent/relevant/potential/low/unproductive. Relevância temática ≠ disponibilidade — já separado.

## Pendências
- Quarentena formal de fontes de projetos pausados (requer campo `quarantined` no schema + UI) — não implementado nesta sessão.
- Reprocessamento em lote das 489 fontes — não executado (depende de quarentena).
