# Provedores do SEARCH PROVIDERS

O catálogo em [src/providers/catalog.ts](./src/providers/catalog.ts) alimenta o painel, a fábrica e os tipos de consulta. O [estado operacional](./PROJECT_STATUS.md) registra quais provedores responderam na última validação. As cotas de conta variam conforme o plano, o endpoint usado, a data de renovação e o saldo disponível.

| Provedor | Categoria | Autenticação | Endpoint usado |
| --- | --- | --- | --- |
| [Brave](https://api-dashboard.search.brave.com/app/documentation/web-search/get-started) | Pesquisa | `BRAVE_API_KEY` | `api.search.brave.com/res/v1/web/search` |
| [Tavily](https://docs.tavily.com/documentation/api-reference/endpoint/search) | Pesquisa | `TAVILY_API_KEY` | `api.tavily.com/search` |
| [Exa](https://docs.exa.ai/reference/search) | Pesquisa | `EXA_API_KEY` | `api.exa.ai/search` |
| [Jina](https://jina.ai/reader/) | Pesquisa | `JINA_API_KEY`, acesso anônimo sujeito a disponibilidade | `s.jina.ai/search` |
| [ScraperAPI](https://docs.scraperapi.com/) | Scraping SERP | `SCRAPERAPI_API_KEY` | `api.scraperapi.com/structured/google/search` |
| [ScrapingBee](https://www.scrapingbee.com/documentation/) | Scraping SERP | `SCRAPINGBEE_API_KEY` | `app.scrapingbee.com/api/v1/google` |
| [ZenRows](https://docs.zenrows.com/) | Scraping SERP | `ZENROWS_API_KEY` | `api.zenrows.com/v1` |
| [Apify](https://docs.apify.com/api/v2/actor-get) | Actor | `APIFY_API_TOKEN` e `APIFY_ACTOR_ID` | `api.apify.com/v2/actors/:id/run-sync-get-dataset-items` |
| [Zyte](https://docs.zyte.com/zyte-api/usage/search/index.html) | Scraping SERP | `ZYTE_API_KEY` | `api.zyte.com/v1/search` |
| [Firecrawl](https://docs.firecrawl.dev/api-reference/endpoint/search) | Pesquisa | Anônimo ou `FIRECRAWL_API_KEY` | `api.firecrawl.dev/v2/search` |
| [Context.dev](https://www.context.dev/search) | Pesquisa | Anônimo, `CONTEXTDEV_API_KEY` ou `CONTEXT_DEV_API_KEY` | `api.context.dev/v1/web/search` |
| [Linkup](https://docs.linkup.so/) | Pesquisa | `LINKUP_API_KEY` | `api.linkup.so/v1/search` |
| [SearchAPI](https://www.searchapi.io/docs/google) | Pesquisa | `SEARCHAPI_API_KEY` | `www.searchapi.io/api/v1/search` |
| [Serper](https://serper.dev/) | Pesquisa | `SERPER_API_KEY` | `google.serper.dev/search` |
| [You.com](https://you.com/docs/agents/mcp-server) | Pesquisa | Perfil gratuito sem chave no Worker | `api.you.com/mcp/free` |
| [Parallel](https://docs.parallel.ai/search/search-quickstart) | Pesquisa | `PARALLEL_API_KEY` | `api.parallel.ai/v1/search` |
| [Crawl4AI](https://docs.crawl4ai.com/) | Crawling | `CRAWL4AI_API_KEY` | `api.crawl4ai.com/tools/search` |
| [DuckDuckGo](https://duckduckgo.com/duckduckgo-help-pages/features/non-js) | Pesquisa HTML | Sem chave | `html.duckduckgo.com/html/` |
| [RSS](https://www.rssboard.org/rss-specification) | Descoberta | Sem chave | URL pública do feed |
| [Atom](https://www.rfc-editor.org/rfc/rfc4287) | Descoberta | Sem chave | URL pública do feed |
| [Sitemap](https://www.sitemaps.org/protocol.html) | Descoberta | Sem chave | URL pública do sitemap |
| [LangSearch](https://langsearch.com/pricing) | Pesquisa | `LANGSEARCH_API_KEY` | `api.langsearch.com/v1/web-search` |
| [HasData](https://hasdata.com/apis/google-serp-api) | Scraping SERP | `HASDATA_API_KEY` | `api.hasdata.com/scrape/google/serp` |
| [Browserbase](https://github.com/browserbase/skills/blob/main/skills/search/REFERENCE.md) | Pesquisa | `BROWSERBASE_API_KEY` | `api.browserbase.com/v1/search` |
| [SocialCrawl](https://www.socialcrawl.dev/docs/web) | Scraping SERP | `SOCIALCRAWL_API_KEY` | `www.socialcrawl.dev/v1/web/search` |
| [Hacker News](https://hn.algolia.com/api) | Pesquisa especializada | Sem chave | `hn.algolia.com/api/v1/search` |
| [API.SH](https://api.sh/docs/google-search) | Pesquisa web via SERP | `APISH_API_KEY` | `api.api.sh/google/v1/search` |
| [Spider](https://spider.cloud/docs/api/search/) | Pesquisa | `SPIDER_API_KEY` | `api.spider.cloud/search` |
| [String](https://docs.usestring.ai/search) | Pesquisa | `STRING_API_KEY` | `request.usestring.ai/v1/search` |
| [Keenable](https://docs.keenable.ai/api-reference/search) | Pesquisa | `KEENABLE_API_KEY` | `api.keenable.ai/v1/search` |
| [TinyFish](https://docs.tinyfish.ai/tinysearch/api/search) | Pesquisa | `TINYFISH_API_KEY` | `api.search.tinyfish.ai` |
| [ValueSERP](https://docs.trajectdata.com/valueserp/search-api/overview) | Pesquisa Google | `VALUESERP_API_KEY` | `api.valueserp.com/search` |
| [Scrape.do](https://scrape.do/documentation/google-scraper-api/search/search/) | Pesquisa Google | `SCRAPEDO_API_KEY` | `api.scrape.do/plugin/google/search` |
| [Yep](https://platform.yep.com/en/docs/reference/search/post-search/) | Pesquisa | `YEP_API_KEY` | `platform.yep.com/api/v1/search` |
| [Zenserp](https://app.zenserp.com/api) | Pesquisa Google | `ZENSERP_API_KEY` | `app.zenserp.com/api/v2/search` |
| [Valyu](https://docs.valyu.ai/api-reference/endpoint/search) | Pesquisa + datasets | `VALYU_API_KEY` | `api.valyu.ai/v1/search` |
| [Oxylabs](https://developers.oxylabs.io/products/web-scraper-api/) | Pesquisa Google | `OXYLABS_API_KEY` | `realtime.oxylabs.io/v1/queries` |

## Capacidades de operação

A classificação fica em [src/providers/capabilities.ts](./src/providers/capabilities.ts) e é apenas descritiva: não altera o roteamento nem o fluxo de cotas atual. Cada provedor recebe o conjunto de operações normalizadas (`search`, `crawl`, `scrape`, `extract`, `map`) para uso futuro do Free Quota Router. Entradas com `verified: false` usam a categoria do catálogo como base e precisam ser confirmadas na documentação do fornecedor antes da ativação; as franquias registradas em `freeTier` refletem apenas o que já está documentado neste arquivo.

| Provedor | Operações | Verificado | Franquia gratuita (referência) |
| --- | --- | --- | --- |
| Tavily | search, crawl, extract | Sim | 1.000/mês |
| Exa | search, extract | Sim | 1.000/mês |
| Firecrawl | search, crawl, extract | Sim | anônimo limitado por IP |
| Jina | search, extract | Sim | 10.000/mês |
| Brave | search | Sim | 2.000/mês |
| DuckDuckGo | search | Sim | — |
| SearXNG | search | Sim | — |
| LangSearch | search | Sim | tokens; Hub limita 33/dia |
| Apify | search, crawl, extract | Sim | depende do Actor |
| RSS | crawl, extract | Sim | — |
| Atom | crawl, extract | Sim | — |
| Sitemap | crawl | Sim | — |

Os demais provedores do catálogo estão classificados de forma derivada (`verified: false`): busca (`search`) para a maioria dos provedores de pesquisa, `search, scrape` para os serviços de scraping/SERP e `crawl, scrape` para os de crawling. Use `providerCapabilityProfile()` e `providersWithCapability()` para consultar a classificação efetiva em [src/providers/capabilities.ts](./src/providers/capabilities.ts).

## Política de chamadas e limites

- O serviço libera uma credencial externa quando há confirmação de bloqueio de cobrança no provedor e um teto local adequado. O painel indica as contas que ainda precisam dessa confirmação. O limite local contabiliza tentativas e o valor informado pelo serviço externo contabiliza créditos ou unidades da conta.
- O Firecrawl permite o modo anônimo e a pesquisa autenticada em conta cujo saldo e ciclo comprovem o plano Free. Para chamadas anônimas aplica limite por IP. [Billing](https://docs.firecrawl.dev/billing) · [Rate limits](https://docs.firecrawl.dev/rate-limits)
- Context.dev aceita busca básica anônima, com franquia por IP. O Hub limita essa modalidade a cinco resultados por chamada. [Acesso anônimo](https://www.context.dev/blog/web-search-and-scrape-without-an-api-key)
- A conta gratuita Tavily inclui 1.000 créditos mensais, com um crédito para busca básica. O endpoint de saldo em modo somente leitura informa plano, uso e política de excedente. [Créditos e preços](https://docs.tavily.com/documentation/api-credits) · [Uso](https://docs.tavily.com/documentation/api-reference/endpoint/usage)
- A oferta pública Brave é baseada em créditos e preços por volume. Os limites históricos do pacote de versões anteriores devem ser tratados como informativos. [Planos Brave](https://brave.com/search/api/)
- RSS, Atom e Sitemap exigem seleção individual e uma URL ou um domínio de origem. O Discovery Engine usa esses provedores ao processar sementes do tipo correspondente.
- LangSearch documenta um único plano Free de busca, medido em tokens. O Hub pede snippets, registra a utilização respondida pela API e limita as tentativas a 33 por dia. [Plano LangSearch](https://langsearch.com/pricing)
- SocialCrawl usa créditos pré-pagos. Antes de cada pesquisa de até dez resultados, o Hub consulta o saldo gratuito de leitura e exige pelo menos dois créditos, recarga desligada e ausência de cartão. O Hub permite até cinco tentativas diárias. [Saldo e recarga](https://www.socialcrawl.dev/docs/api-reference/account) · [Créditos por pesquisa](https://www.socialcrawl.dev/docs/web)
- Hacker News pesquisa histórias publicadas no índice Algolia sem chave. Use `options.provider: "hackernews"` ou `searchProvider: "hackernews"` em um projeto. O Hub limita a 100 chamadas diárias. [API HN Search](https://hn.algolia.com/api)
- API.SH consulta `get_balance` antes de cada pesquisa. A chamada requer saldo gratuito suficiente, recarga desligada e ausência de saldo pago ou plano. Cada página usa até 3 créditos e o Hub permite 10 tentativas diárias. A resposta rápida pode trazer um link de saída do Google ou uma URL provável, identificada nos metadados. [Busca](https://api.sh/docs/google-search) · [Saldo](https://api.sh/mcp)
- Spider executa `POST /search` com resultados ranqueados (título, descrição e URL) sem buscar o conteúdo das páginas. A API opera em pay-as-you-go por requisição e não possui franquia gratuita confirmada; permanece bloqueada pela política de custo zero até confirmação administrativa. [Busca](https://spider.cloud/docs/api/search/) · [Preços](https://spider.cloud/pricing/)
- String executa `POST /v1/search` (Google, DuckDuckGo ou Brave) com resultados orgânicos estruturados. O plano Free concede crédito único de US$ 5 que nunca expira e sem cartão; a API para de responder ao esgotar o crédito, sem cobrança de excedente. O Hub limita a 10 tentativas diárias. [Busca](https://docs.usestring.ai/search) · [Preços](https://usestring.ai/pricing)
- Keenable executa `POST /v1/search` com índice semântico próprio. Chaves `keen_` incluem 100.000 requisições gratuitas por mês; acima disso exige saldo pré-pago. O Hub limita a 33 tentativas diárias. [Busca](https://docs.keenable.ai/api-reference/search) · [Preços](https://docs.keenable.ai/pricing)
- TinyFish executa `GET api.search.tinyfish.ai` com resultados orgânicos, filtro de domínios e data. O plano Hobby é gratuito até 12.000 requisições por dia; o Builder cobra por consulta. O Hub limita a 33 tentativas diárias. [Busca](https://docs.tinyfish.ai/tinysearch/api/search) · [Planos](https://docs.tinyfish.ai/tinysearch/tutorial)
- ValueSERP executa `GET /search` com resultados orgânicos do Google e saldo legível em `GET /account` (chamada gratuita). A conta opera em Pay As You Go com créditos pré-pagos, recarga automática desligada e 99 créditos restantes; o Hub limita a 5 tentativas diárias para conservar a franquia. [Busca](https://docs.trajectdata.com/valueserp/search-api/searches/google/search) · [Conta](https://docs.trajectdata.com/valueserp/account-api)

Para cada provedor é possível configurar `*_ENABLED`, `*_PRIORITY`, `*_DAILY_QUOTA` e `*_MONTHLY_QUOTA` no ambiente. O valor `*_FREE_ONLY=true` indica confirmação administrativa de que a conta bloqueia cobrança. Ajustes persistidos no painel prevalecem. O Apify só participa de buscas individuais, pois o tipo de execução depende do Actor indicado.
