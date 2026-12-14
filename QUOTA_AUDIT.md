# QUOTA AUDIT — 2026-12-14

## Modelo
- Limite padrão: 20 pesquisas/dia por consumidor (`accountDailyLimit`), agregado 200/dia.
- Reserva atômica via fila (`usageQueue`) em `src/api/accounts.ts` — sem race conditions.
- Renovação: 00:00 UTC (chave `account:searches:YYYY-MM-DD`, TTL 48h).
- Persistência: storage do Worker (SQLite/Durable Object) — sobrevive a deploys.

## Problemas encontrados e corrigidos
1. **Reserva não liberada em falha** — antes, pesquisa com erro consumia cota. Corrigido:
   - `accounts.releaseSearch(id)` decrementa conta do dia (piso zero).
   - `/api/search` e testes de provedor pessoal liberam a reserva quando a execução falha.
   - Discovery Engine libera reserva quando o ciclo termina com status `error` (não `partial`/`success`).
2. **Descoberta consumia cota total** — projetos agendados podiam esgotar as 20 vagas diárias do consumidor, zerando a reserva para operações manuais. Corrigido: `reserveDiscoveryUse` usa limite efetivo `dailySearchLimit - 2` (headroom de 2 pesquisas para uso manual/prioritário).
3. **AUTO JOB / SENHA FREEROLL POKER 20/20 e 19/20** — era consumo real de ciclos de descoberta (1 reserva por ciclo de projeto), não duplicidade. Com adaptiveSchedule (intervalo dobra após 2 ciclos sem novidades, até 24h) + headroom, o consumo fica limitado a 18/dia para automação.

## Testes
- `tests/unit/account-quota.test.ts` — 4 novos testes: limite, liberação, piso zero, isolamento entre consumidores.

## Pendente
- Auditoria de reservas históricas (impossível retroativamente — contadores diários expiram).

## Atualização · 2026-12-14 (capacidade dinâmica)

- **Cota por consumidor**: `dailySearchLimit` configurável de 1–50/dia (antes 1–20); padrão e cadastro continuam 20/dia. Teto agregado de 200/dia inalterado. Projetos internos autorizados podem receber limite maior via painel admin sem abrir acesso ilimitado.
- **Tetos de provedor**: `defaultDailyLimits` revisados para a capacidade gratuita confirmada (TinyFish/Keenable 200/dia, Scrape.do 33/dia, Valyu 40/dia). Novo `defaultMonthlyLimits` aplica teto mensal interno a Firecrawl, Scrape.do, Valyu (1.000) e Keenable (100.000), ambos limitados também por `monthlyQuota` configurável.
- **Anti-concentração**: `fallbackPlan` passou a penalizar (`Consumo diário acumulado`, peso 2) provedores sem teto diário local conforme `quota.daily.used`, distribuindo a carga entre alternativas equivalentes. O motivo é exposto em `priorityReasons`.
