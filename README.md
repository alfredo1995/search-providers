# Search Providers

**Open-source free-tier quota router for Search & Crawl.**

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg) ![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6) ![Self-hosted](https://img.shields.io/badge/Self--hosted-ready-brightgreen)

O Search Providers é uma plataforma open source de roteamento de cotas gratuitas para busca e crawling. Uma API unificada seleciona provedores elegíveis, distribui consultas conforme a capacidade disponível, reaproveita respostas em cache e alterna automaticamente entre provedores quando ocorre uma falha ou esgotamento de cota.

An open-source, self-hostable gateway for search, crawling, scraping, extraction and URL mapping, with free-tier quota management, provider fallback, caching and a unified API. External provider quotas and terms may change. The gateway does not provide unlimited free access to third-party services.

**[Quick start](#executar-localmente) · [API Gateway](./docs/GATEWAY.md) · [Provider catalog](./PROVIDERS.md) · [Contributing](./CONTRIBUTING.md) · [Security](./SECURITY.md)**

> Status: projeto de código aberto disponível para instalação local e contribuições. A operação da instância pública e suas cotas não são garantidas. Priorize uma instalação própria com credenciais de sua titularidade.

## Demonstração

https://github.com/user-attachments/assets/f4e3ee0a-3da4-4dff-bf5d-d317964ea806





O **SEARCH PROVIDERS** é um **Free Search & Crawl Gateway** independente e **Plug & Play** para aplicações, com roteamento inteligente estritamente gratuito (`free-only`) para operações de **Search, Crawl, Scrape, Extract e Map**. O usuário cria uma conta, recebe automaticamente seu projeto, uma API Key individual e acesso aos provedores compartilhados elegíveis. Pode conectar suas próprias chaves (BYOK) e operar usando uma única chave — o gateway gerencia provedores, cotas, cache, deduplicação single-flight, fallback, descoberta, telemetria, proteção SSRF e recuperação operacional.

[Instância de referência (operação não garantida)](https://search-providers.ag7.workers.dev) · [Gateway `/v1/*`](./docs/GATEWAY.md) · [Guia de operação](./OPERACAO.md) · [Estado operacional](./PROJECT_STATUS.md)

## Arquitetura

O servidor Fastify e o Durable Object executam os mesmos handlers. A biblioteca expõe o motor diretamente para aplicações Node.js. Cada ambiente mantém seu próprio estado.

```mermaid
flowchart LR
    UI["Navegador<br/>Painel, conta e administração"]
    APPS["Aplicações consumidoras<br/>Chave individual"]
    LIB["Aplicação Node.js<br/>Biblioteca TypeScript"]
    WEB["Provedores externos<br/>Busca, scraping, crawling e fontes públicas"]

    subgraph NODE["Execução local em Node.js"]
        FASTIFY["Fastify<br/>API e arquivos estáticos"]
        TIMER["Temporizador local"]
        LOCAL["Serviço Hub<br/>Handlers, pesquisa e descoberta"]
        FILES[("JSON ou SQLite local")]
        EMBEDDED["SearchEngine / DiscoveryEngine<br/>Embutidos na aplicação"]
        LIBDB[("Armazenamento da aplicação")]
        FASTIFY --> LOCAL
        TIMER --> LOCAL
        LOCAL --> FILES
        EMBEDDED --> LIBDB
    end

    subgraph CLOUD["Execução em Cloudflare"]
        WORKER["Worker HTTP<br/>Roteamento e arquivos estáticos"]
        CRON["Cron Trigger<br/>A cada minuto"]
        subgraph DO["Durable Object"]
            CLOUDHUB["Serviço Hub<br/>Handlers, pesquisa e descoberta"]
            SQL[("SQLite do Durable Object")]
            CLOUDHUB --> SQL
        end
        WORKER --> CLOUDHUB
        CRON --> CLOUDHUB
        CLOUDHUB --> USAGE["Worker de telemetria<br/>Usage Monitor"]
    end

    UI --> FASTIFY
    UI --> WORKER
    APPS --> FASTIFY
    APPS --> WORKER
    LIB --> EMBEDDED
    LOCAL --> WEB
    CLOUDHUB --> WEB
    EMBEDDED --> WEB
```

O armazenamento do Hub conserva configurações, cache, cotas, histórico de pesquisas, projetos, execuções e fontes. O Usage Monitor reúne consumo, limites, renovações, alertas e custos registrados por serviço ou projeto. [Usage Monitor](./USAGE_MONITOR.md)

## Onboarding Plug & Play (instância configurada)

1. **Criar conta** no painel da sua instância (`/login`) — o sistema provisiona automaticamente:
   - Conta e perfil do usuário
   - Projeto inicial com descoberta configurada
   - API Key individual (`fsh_...`)
   - Cota diária de 20 pesquisas (renova à meia-noite UTC)
   - Provedores compartilhados elegíveis ativados
   - Redirecionamento para `/account`

2. **Dashboard** — teste de pesquisa integrado, métricas, histórico, fontes recentes

3. **Conectar API Key** — adicione suas próprias chaves de provedores (BYOK) com validação automática

4. **Provedores** — gerencie seus provedores e veja os compartilhados disponíveis

5. **Minha conta** — visualize e rotacione sua API Key, exemplos de integração

## Conectar uma aplicação

Use `SEARCH_PROVIDERS_URL` e `SEARCH_PROVIDERS_API_KEY` (novas aplicações) ou `SEARCH_HUB_URL` e `SEARCH_HUB_API_KEY` (Auto Job, Senha Freeroll Poker). O painel confirma atividade externa após receber uma pesquisa autenticada.

**Provedores** reúne o catálogo compartilhado e os provedores da conta (BYOK). Modalidades: sem credencial, com chave obrigatória, com chave opcional. Chaves próprias são cifradas com `BYOK_ENCRYPTION_KEY`. Configure um segredo aleatório ≥32 chars fora do Git em novas instalações. O seletor de preferência aplica-se também às pesquisas do motor de descoberta.

### Contas de provedor (admin)

O painel administrativo inclui **Contas de provedor** para múltiplas chaves por provedor, com owner, projetos autorizados, visibilidade `PRIVATE`/`SHARED`, prioridade, limite diário/mensal, ritmo de requisições e confirmação explícita de custo zero. Criação, edição e revogação usam `POST/PATCH /api/admin/accounts` e `POST /api/admin/accounts/:id/revoke`. Uma conta só é registrada quando está `ACTIVE`, confirmada para custo zero e com ao menos um projeto autorizado; a busca aceita `options.accountId` para forçar uma conta e isola o histórico e a cota por conta. Credenciais são cifradas com `BYOK_ENCRYPTION_KEY` e nunca retornadas em texto claro.

## Tecnologias e módulos

| Camada | Tecnologias | Código e responsabilidade |
| --- | --- | --- |
| Painel web | HTML, CSS e JavaScript | [public/](./public) para busca, provedores, cotas, histórico, fontes e administração |
| API HTTP | TypeScript, Fastify e Zod | [src/api/](./src/api) para autenticação, validação e handlers compartilhados |
| Hospedagem | Cloudflare Workers, Durable Objects e Wrangler | [src/cloud/](./src/cloud) para roteamento, persistência e execução agendada |
| Orquestração | TypeScript | [src/core/](./src/core) para seleção, fallback, circuit breaker, cotas e tratamento de resultados |
| Integração com provedores | Adaptadores HTTP, parsers HTML e XML | [src/providers/](./src/providers) e [src/adapters/](./src/adapters) para catálogo, configuração e normalização |
| Descoberta | TypeScript, feeds e sitemaps | [src/discovery/](./src/discovery) para rotinas por projeto, qualidade e revalidação de fontes |
| Persistência | JSON, SQLite opcional no Node.js e SQLite no Durable Object | [src/storage/](./src/storage) e [src/cloud/storage.ts](./src/cloud/storage.ts) |
| Desenvolvimento | npm, tsx, Vitest e ESLint | [package.json](./package.json) e [tests/](./tests) para execução, verificação e empacotamento |

## Fluxo de pesquisa

A API valida a chave e a consulta. O fluxo automático filtra provedores pela categoria, estado, política de custo, cotas, cooldown e circuit breaker. A ordem efetiva considera a prioridade configurada e sinais operacionais. Buscas com `options.provider` usam o provedor selecionado e **participam do cache** com chave normalizada (incluindo provedor, parâmetros e espaços colapsados) e deduplicação single-flight para requisições concorrentes idênticas.

```mermaid
flowchart TD
    REQ["POST /api/search"] --> AUTH["Autenticar e validar consulta"]
    AUTH --> CACHE{"Há cache aplicável?"}
    CACHE -->|Sim| HIT["Reutilizar resposta em cache"]
    CACHE -->|Não| PLAN["Montar plano automático ou selecionar provedor explícito"]
    PLAN --> NEXT{"Há provedor elegível no plano?"}
    NEXT -->|Sim| QUOTA["Reservar cota local"]
    QUOTA --> CALL["Consultar adaptador e registrar tentativa"]
    CALL --> RESULT{"Há resultados úteis?"}
    RESULT -->|Sim| NORMAL["Processar e deduplicar resultados"]
    RESULT -->|Não| NEXT
    NEXT -->|Não| END["Concluir com resposta vazia ou erro conforme as tentativas"]
    NORMAL --> LOG["Registrar execução e métricas"]
    END --> LOG
    HIT --> LOG
    LOG --> RESP["Responder ao consumidor"]
```

O fallback automático passa ao próximo provedor elegível quando uma tentativa falha ou retorna vazia. Respostas elegíveis com resultados podem ser armazenadas no cache. O histórico registra as tentativas efetivas e os motivos de descarte. A cota local conta tentativas. Os saldos remotos, quando disponíveis, são medidos em unidades do provedor. Confirme a política de cobrança da conta antes de ativar um provedor autenticado. [Catálogo e política de custo](./PROVIDERS.md)

## Fluxo de descoberta

Um projeto reúne consultas, sementes de origem, frequência e critérios de qualidade. A execução pode partir do painel, da API ou do agendador do ambiente.

```mermaid
flowchart TD
    TRIGGER["Execução manual ou agendada"] --> PROJECT["Carregar projeto e configuração"]
    PROJECT --> SEARCH["Consultar o motor de pesquisa"]
    PROJECT --> SEED["Processar sementes de origem"]
    SEARCH --> URLS["Normalizar e deduplicar URLs candidatas"]
    SEED --> URLS
    URLS --> CHECK["Verificar disponibilidade e conteúdo"]
    CHECK --> SCORE["Calcular qualidade e atualizar fontes"]
    SCORE --> STORE[("Persistir fontes e execução")]
    STORE --> API["Exibir fontes, histórico e produtividade"]
    STORE --> DUE["Revalidar fontes quando vencerem"]
    DUE --> CHECK
    USER["Feedback sobre resultado entregue"] --> SCORE
```

As sementes podem incluir feeds RSS, Atom e sitemaps. A pontuação considera relevância, disponibilidade, conteúdo, estabilidade, atividade e feedback. A chave de consumo delimita o acesso aos dados do projeto e atribui pesquisas às métricas do consumidor. Poker e Job Agent AI são exemplos de aplicações que mantêm sua lógica de negócio nos próprios repositórios. [Integração de consumidores](./OPERACAO.md#integração-de-projetos-na-etapa-3)

## Executar localmente

Requer Node.js 20 ou superior e npm. Clone o repositório e abra o diretório:

```bash
git clone https://github.com/alfredo1995/search-providers.git
cd search-providers
```

Em Linux ou macOS:

```bash
[ -f .env ] || cp .env.example .env
npm ci
npm run dev:admin
```

No PowerShell:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run dev:admin
```

Configure `ADMIN_API_KEY` no `.env` para entrar no painel e use `API_KEY` ou uma chave individual emitida pelo painel para consumir a API. Em instalações novas, use `DATABASE_URL=json:./data/free-search-hub.json` para selecionar JSON explicitamente. Mantenha credenciais no `.env` local ou nos segredos do Worker.

- Painel local em [localhost:3000](http://localhost:3000).
- Verificação pública em [GET /api/health](http://localhost:3000/api/health).
- Execução compilada com `npm.cmd run build` seguido de `npm.cmd start`.

## Consumir a API

```powershell
$headers = @{ Authorization = "Bearer $env:FSH_CONSUMER_KEY" }
$body = @{
    query = "documentação do Node.js"
    options = @{ category = "search"; maxResults = 5 }
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/search" `
    -Headers $headers -ContentType "application/json" -Body $body
```

Defina `FSH_CONSUMER_KEY` no ambiente do terminal com a chave de consumo antes de executar o exemplo. A resposta inclui `results`, `provider`, `tookMs`, `fromCache` e os detalhes da execução.

| Rota | Finalidade |
| --- | --- |
| `GET /api/health` | Consultar a saúde do serviço |
| `POST /api/search` | Buscar com seleção automática ou provedor explícito |
| `GET /api/metrics` | Consultar contagens e latência com o escopo da chave |
| `GET /api/sources` | Listar fontes no escopo do consumidor |
| `GET /api/discovery/status` | Consultar o estado da descoberta |
| `POST /api/discovery/run` | Executar o projeto vinculado à chave |
| `POST /api/feedback` | Registrar feedback sobre um resultado entregue à mesma chave |

### API Gateway `/v1/*` (OpenAPI 3.1.0)

| Rota | Autenticação | Finalidade |
| --- | --- | --- |
| `GET /v1/health` | Pública | Saúde do gateway e disponibilidade das 5 operações |
| `GET /v1/openapi.json` | Pública | Especificação OpenAPI 3.1.0 completa |
| `POST /v1/search` | Chave / Sessão | Pesquisa web `free-only` com cache e fallback |
| `POST /v1/scrape` | Chave / Sessão | Extração limpa de conteúdo HTTP público (`free-http`, SSRF-safe) |
| `POST /v1/map` | Chave / Sessão | Mapeamento de URLs via sitemap e links internos |
| `POST /v1/crawl` | Chave / Sessão | Crawl BFS limitado por profundidade, páginas e duração |
| `POST /v1/extract` | Chave / Sessão | Extração estruturada (seletores CSS, JSON-LD, OpenGraph) |
| `GET /v1/providers` | Chave / Sessão | Inventário dos 53 provedores, capacidades e motor local `free-http` |
| `GET /v1/quotas` | Chave / Sessão | Cotas separadas por unidade e renovações |
| `GET /v1/usage` | Chave / Sessão | Consumo isolado por cliente e economia estimada por cache |
| `GET /v1/free-tiers/catalog` | Chave / Sessão | Catálogo auditável de franquias gratuitas (sem cadastro automático) |
| `GET /v1/free-tiers/monitor` | Chave / Sessão | Monitoramento periódico (cache 24h) de deriva e quarentena |

SDKs sem dependências externas: [TypeScript](./sdk/typescript/search-providers-client.ts) · [Python](./sdk/python/search_providers_client.py) · [Documentação do Gateway](./docs/GATEWAY.md)

### Uso como pacote TypeScript

O pacote exporta `createHubClient` para chamar uma instância HTTP e `createSearchEngine` para executar o motor no mesmo processo. `DiscoveryEngine` permite incorporar a descoberta à aplicação.

```typescript
import { createHubClient } from 'free-search-hub';

const hub = createHubClient({
  baseUrl: 'http://localhost:3000',
  apiKey: process.env.FSH_CONSUMER_KEY,
});

const response = await hub.search({
  query: 'documentação do Node.js',
  options: { category: 'search', maxResults: 5 },
});

console.log(response.results);
```

Para gerar um tarball instalável em outro projeto, execute `npm.cmd pack` na raiz. Consulte a [referência de integração](./OPERACAO.md#http-e-biblioteca-npm) para configuração do motor embutido.

## Verificação

```powershell
npm.cmd test
npm.cmd run test:integration
npm.cmd run typecheck
npm.cmd run lint
npm.cmd pack
npm.cmd run cloud -- deploy --dry-run
```

A integração consulta provedores reais. Para validar com dados existentes, use uma cópia isolada da base. Consulte as evidências de operação e os detalhes de hospedagem em [PROJECT_STATUS.md](./PROJECT_STATUS.md) e [OPERACAO.md](./OPERACAO.md).

## Contribuições

Contribuições são bem-vindas. Consulte [CONTRIBUTING.md](./CONTRIBUTING.md) para preparar alterações, adicionar adaptadores, testar localmente e abrir pull requests. Para vulnerabilidades, siga [SECURITY.md](./SECURITY.md).

## Licença

[MIT](./LICENSE). O código licenciado pode ser usado, modificado e redistribuído conforme os termos da licença. APIs, conteúdo, marcas e serviços de terceiros mantêm seus respectivos termos e limites de uso.
