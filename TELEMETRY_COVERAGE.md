# TELEMETRY COVERAGE — 2026-12-14

## Estado
- Menu Consumo operado pelo UsagePanel (usage.js) + worker USAGE_TELEMETRY dedicado.
- 55 serviços inventariados; telemetria oficial disponível apenas onde a API do serviço expõe métricas autenticadas (provedores de busca com account-usage, ex.: tavily/scraperapi/scrapingbee reportam saldo via API).
- Sem coleta nova nesta sessão — APIs externas de telemetria (Cloudflare GraphQL, Vercel, Supabase etc.) exigem tokens que não estão no ambiente autorizado.

## Classificação de confiabilidade (já existente na UI)
- Telemetria oficial / medição interna / estimativa / manual / indisponível — diferenciados no painel.
- Ausência de dados ≠ indisponibilidade; custo desconhecido não é exibido como R$ 0.

## Pendências
- Coletores individuais por serviço (Cloudflare GraphQL Analytics, GitHub API, etc.) — requer credenciais de cada plataforma; não inventar endpoints.
- Alertas de threshold (50/75/90/95%) — infraestrutura de alertas existe em usage-alerts; validar regras em sessão dedicada.
