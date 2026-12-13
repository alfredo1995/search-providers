# Continuidade do FREE SEARCH HUB · 13 de dezembro de 2026

## Manutenção operacional

O estado das pendências e as versões publicadas estão em [PROJECT_STATUS.md](./PROJECT_STATUS.md). As evidências desta rodada estão em `C:/Users/7/Downloads/Evidencias/SEARCH-PROVIDERS-ACEITACAO-FINAL/pendencias-operacionais/`.

O Hub passou com 285 testes, sendo 277 unitários e 8 de integração. A revisão de referência com 269 unitários produziu o total anterior de 277.

---

## Acesso pelo painel

| Menu existente | Atalhos e formulários |
| --- | --- |
| Dashboard | Consumo Global, Testador de Pesquisa, Histórico de Pesquisas e Logs |
| Serviços | Consumo Global, Histórico de Consumo, Alertas, Custos e Planos, Otimização de Recursos |
| Cotas | Renovação de Cotas |
| Clientes | Projetos e consumidores com chave individual |
| Discovery Engine | Execuções de descoberta |
| Configurações | Chaves, origens CORS e encerramento da sessão |

O teste `tests/e2e/continuity-browser.mjs` usa Edge, abre links profundos a partir do login e verifica os 19 destinos nos tamanhos desktop e mobile. Em produção, use o modo de leitura. Em uma base isolada, `FSH_BROWSER_WRITE_TEST=1` habilita a verificação de gravação.

---

## Verificações em aberto

1. Execute um ciclo controlado do Auto Job com o Inngest autenticado. Correlacione os IDs retornados pelo Hub com histórico, telemetria e as vagas relidas do Supabase.
2. Confira o artefato `poker-hub-renewal` do workflow de 21h23 BRT. A coleta local de evidências está agendada para 21h25 BRT.
3. Verifique login, sessão após recarga, acesso a configurações e logout no Hub com a credencial administrativa vigente.
