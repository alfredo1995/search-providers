# Auditoria de registro — 16 entradas novas (2026-12-17)

Catálogo atual: **53 entradas**. Esta etapa adicionou 16 nomes ao catálogo e 12 adaptadores; quatro entradas
(`google`, `bing`, `yahoo`, `ask`) ficaram apenas como metadados sem adaptador. As chaves de operação,
credenciais e contas existentes não foram alteradas. Nenhuma conta real foi criada nesta sessão.

## Registros

| Provedor | Categoria | Adaptador | Oferta gratuita verificada | Situação |
|---|---|---|---|---|
| `serpapi` | search | `SerpApiSearchProvider` | 250 buscas/mês (Free) | Candidato; confirmar condições da conta |
| `brightdata` | scraping | `BrightDataSearchProvider` | 5.000 créditos/mo; Web Unlocker/SERP podem exigir e-mail empresarial verificado e método de pagamento | `cost_blocked` até confirmação |
| `scrapingant` | scraping | `ScrapingAntSearchProvider` | 10.000 créditos/mo, sem cartão conforme página oficial | Candidato |
| `decodo` | scraping | `DecodoSearchProvider` | 10.000 requisições/mo grátis + US$ 5 de crédito | Candidato |
| `diffbot` | scraping | `DiffbotSearchProvider` | 10.000 créditos/mo, 5 chamadas/min | Candidato |
| `nimble` | search | `NimbleSearchProvider` | 30 execuções de agente + 5.000 chamadas API/mo, sem cartão | Candidato |
| `scrapfly` | scraping | `ScrapflySearchProvider` | 1.000 créditos por período, cota rígida | Candidato; cota dura |
| `browserless` | crawling | `BrowserlessSearchProvider` | 1.000 unidades/mo | Candidato |
| `hyperbrowser` | crawling | `HyperbrowserSearchProvider` | 5.000 créditos/mo | Candidato |
| `crawlbase` | crawling | `CrawlbaseSearchProvider` | 5.000 requisições grátis, sem cartão | Candidato |
| `geekflare` | search | `GeekflareSearchProvider` | 500 créditos/mo, sem cartão | Candidato |
| `searxng` | search | `SearXngSearchProvider` | Instância própria; sem chave obrigatória | Requer `baseUrl` e JSON habilitado; muitos públicos desabilitam |
| `google` | search | sem adaptador | Catálogo aponta para Custom Search JSON | Não implementado |
| `bing` | search | sem adaptador | Catálogo aponta para busca pública | Não implementado |
| `yahoo` | search | sem adaptador | Catálogo aponta para busca pública | Não implementado |
| `ask` | search | sem adaptador | Catálogo aponta para busca pública | Não implementado |

Fonte oficial usada na coleta: páginas de preços/documentação dos provedores, consultadas em 2026-12-17.
Ofertas gratuitas podem mudar; o saldo e as condições de cobrança só são validados com a conta real.

## Regras de custo zero

- Nenhum crédito, plano pago, cartão, recarga automática ou compra foi usado.
- Uma conta só entra em busca com `zeroCostConfirmed: true` e `status: ACTIVE`.
- `cost_blocked`, `REVOKED`, `PENDING`, conta desativada ou compartilhamento não autorizado bloqueiam a execução.
- O campo `zeroCostConfirmed` é obrigatório para ativar; o PATCH de ativação recusa `ACTIVE` sem essa confirmação.
- Cotas locais por conta são independentes; o limite diário/mensal pode ser definido pelo admin.
- O limite de ritmo é aplicado em memória por instância do Hub; em multi-instância, o rate limit precisa de store compartilhado.

## Implementação e verificação

- Endpoints administrativos: `GET/POST /api/admin/accounts`, `GET/PATCH /api/admin/accounts/:id`, `POST /api/admin/accounts/:id/revoke`.
- UI: novo item **Contas de provedor** no admin, com KPIs, cadastro, edição de projetos/prioridade/ritmo e revogação.
- Busca: `options.accountId` força uma conta; contas `ACTIVE` com custo zero e projeto autorizado entram antes dos provedores compartilhados.
- Histórico: tentativas de conta são mapeadas para o provedor base e marcam `credentialScope: 'account'` e `accountId`.
- Teste adicionado em `tests/unit/managed-hub.test.ts`: cria conta de teste, busca com `accountId`, bloqueia outro consumidor e verifica revogação.
- O catálogo do teste passou de 37 para 53 entradas.
- O total atual é 309 testes unitários + 8 de integração; `tsc --noEmit` e ESLint passam; build e `npm pack` com `dist` completos passaram.
- **Não validado nesta sessão:** deploy real e validação de provedores pagos com contas reais. `npm run cloud -- deploy --dry-run` passou (Wrangler 4.171.0). Alterações permanecem sem commit e sem deploy.