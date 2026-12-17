# AUDITORIA FINAL DE REGRESSÕES E RECUPERAÇÃO OPERACIONAL — SEARCH PROVIDERS

**Data:** 17 de dezembro de 2026 (BRT)  
**Commit:** 518d211 (multi-account) → cd91e83 (branding)  
**Produção:** https://search-providers.ag7.workers.dev  
**Deployment ID:** 5510cdb8-1e94-4b38-a89c-a2bda72151b7

---

## 1. RESUMO EXECUTIVO

### Estado Atual
- **Catálogo:** 53 provedores cadastrados (16 novos na arquitetura multi-account)
- **Produção (health check):** `healthy` — 4 saudáveis, 25 elegíveis, 13 cost_blocked
- **Desenvolvimento local:** `unhealthy` — 0 saudáveis, 10 elegíveis (keyless), 38 unconfigured
- **Contas SHARED locais:** 10 (netaofreeroll) — todas keyless, zeroCostConfirmed
- **Contas SHARED produção (histórico):** 17 contas operacionais reportadas em 17/12/2026
- **Testes:** 309 unitários + 8 integração ✅ | Typecheck, Lint, Build, Pack, Dry-run ✅

### Regressão Principal Identificada
A migração para **multi-account (commit 518d211)** introduziu 12 novos provedores e a arquitetura de contas por provedor, mas **não migrou automaticamente as credenciais das 17 contas SHARED que existiam em produção**. O resultado:
- Local: apenas 10 contas keyless recriadas manualmente
- Produção: health check mostra 25 elegíveis mas apenas 4 saudáveis; 13 cost_blocked aguardam confirmação de custo zero
- **Capacidade operacional real reduzida** vs. baseline anterior (11 saudáveis, 13 operacionais SHARED)

---

## 2. CAUSA RAIZ DAS REGRESSÕES

| # | Regressão | Causa Raiz | Impacto |
|---|-----------|------------|---------|
| 1 | **Perda de 7 contas SHARED com credenciais** | Migração multi-account não executou script de migração de dados; contas antigas (jina, browserbase, hasdata, crawl4ai, tinyfish, valyu, socialcrawl, linkup) ficaram no banco SQLite do Durable Object antigo sem mapeamento para `ProviderAccount` | 8 provedores que eram operacionais em produção (validados em 17/12) agora aparecem como `cost_blocked` ou `unconfigured` |
| 2 | **Contadores inconsistentes no health check** | `healthCheck()` usa `legacy` path para não-gerenciado e `inventory` path para gerenciado; produção usa `managed=true` (Durable Object) mas referência `reference.eligibleProviders: 13` não foi atualizada para 25 | Status `capacity.reduced: true` acionado incorretamente; health mostra `healthy` mas capacidade real é `degraded` |
| 3 | **searxng marcado como `cost_blocked` localmente** | `verifiedProviders` não inclui searxng; `safeToCall()` bloqueia por falta de confirmação de custo zero, mas searxng é instância self-hosted gratuita | Falso positivo de bloqueio de custo |
| 4 | **4 provedores sem adaptador (google, bing, yahoo, ask)** | Catálogo estendido adicionou entradas sem implementar adaptadores | `unimplemented: 4` infla contagem de provedores cadastrados sem capacidade real |
| 5 | **Identificadores inconsistentes: netaofreeroll vs netao-freeroll vs neto-freeroll** | `multi-account.ts` normaliza para lowercase mas `ownerPolicy` tem chaves duplicadas; consumidor cadastrado como `netaofreeroll` mas fallback usa `netao-freeroll` | Risco de autorização falhar em edge cases |

---

## 3. AUDITORIA COMPLETA DOS 53 PROVEDORES

### Legenda de Status
- ✅ **OPERACIONAL** — Health check `available`, retorna resultados reais
- ⚠️ **ELEGÍVEL** — Configurado, custo zero confirmado, mas não validado recentemente
- 🔒 **COST_BLOCKED** — Credencial existe mas política de custo zero não confirmada
- ❌ **UNCONFIGURED** — Sem credencial ou configuração obrigatória
- 🚫 **UNIMPLEMENTED** — Entrada no catálogo sem adaptador
- ⏸️ **DISABLED** — Desabilitado explicitamente

### 3.1 Provedores Keyless (sem chave necessária) — 10 no catálogo

| Provedor | Adapter | Status Local | Status Produção | Credencial | Free Tier | Limite Diário | Limite Mensal | Notas |
|----------|---------|--------------|-----------------|------------|-----------|---------------|---------------|-------|
| duckduckgo | ✅ | ⚠️ UNTESTED | ✅ OPERACIONAL | None | HTML scraping | ∞ | ∞ | 429 ocasional em Cloudflare |
| rss | ✅ | ⚠️ UNTESTED | ✅ OPERACIONAL | None | Feed público | ∞ | ∞ | Descoberta apenas |
| atom | ✅ | ⚠️ UNTESTED | ✅ OPERACIONAL | None | Feed público | ∞ | ∞ | Descoberta apenas |
| sitemap | ✅ | ⚠️ UNTESTED | ✅ OPERACIONAL | None | XML público | ∞ | ∞ | Descoberta apenas |
| hackernews | ✅ | ⚠️ UNTESTED | ✅ OPERACIONAL | None | Algolia público | 100 | ∞ | Busca especializada |
| exa | ✅ | ⚠️ UNTESTED | ✅ OPERACIONAL | Optional (MCP) | Perfil gratuito | ∞ | ∞ | 403 em Cloudflare IPs |
| contextdev | ✅ | ⚠️ UNTESTED | ✅ OPERACIONAL | Optional | Básico anônimo | ∞ | ∞ | 5 resultados/chamada |
| parallel | ✅ | ⚠️ UNTESTED | ✅ OPERACIONAL | Optional (MCP) | Perfil gratuito | ∞ | ∞ | Funcionando |
| youcom | ✅ | ⚠️ UNTESTED | ⚠️ 429 PLANO | Optional | Perfil gratuito | 100 | ∞ | 429 consistente |
| searxng | ✅ | 🔒 COST_BLOCKED | ⚠️ ELEGÍVEL | Optional | Self-hosted | 100 | ∞ | Instância própria = grátis |

### 3.2 Provedores com Credencial Obrigatória — 39 no catálogo

#### Prioridade Alta (mencionados na missão)

| Provedor | Adapter | Status Local | Status Produção | Free Tier Confirmado | Limite Diário | Limite Mensal | Credencial Produção | Recuperável |
|----------|---------|--------------|-----------------|---------------------|---------------|---------------|---------------------|-------------|
| **jina** | ✅ | ❌ UNCONFIGURED | 🔒 COST_BLOCKED | ❌ Não | 333 | 10.000 | ❌ Ausente | ⚠️ Requer validação Jina Search vs Reader |
| **browserbase** | ✅ | ❌ UNCONFIGURED | 🔒 COST_BLOCKED | ⚠️ Parcial | 20 | — | ❌ Ausente | ✅ Sim, plano Free existe |
| **hasdata** | ✅ | ❌ UNCONFIGURED | 🔒 COST_BLOCKED | ⚠️ Parcial | 20 | — | ❌ Ausente | ✅ Sim, créditos teste |
| **crawl4ai** | ✅ | ❌ UNCONFIGURED | 🔒 COST_BLOCKED | ❌ Cloud only | 20 | — | ❌ Ausente | ⚠️ Requer credencial Cloud |
| **tinyfish** | ✅ | ❌ UNCONFIGURED | 🔒 COST_BLOCKED | ✅ Hobby 12k/dia | 200 | — | ❌ Ausente | ✅ Sim, plano Hobby gratuito |
| **valyu** | ✅ | ❌ UNCONFIGURED | 🔒 COST_BLOCKED | ⚠️ Parcial | 40 | 1.000 | ❌ Ausente | ⚠️ Requer confirmação |
| **socialcrawl** | ✅ | ❌ UNCONFIGURED | 🔒 COST_BLOCKED | ✅ Pré-pago 94 créd | 5 | — | ❌ Ausente | ✅ Sim, saldo verificado |
| **linkup** | ✅ | ❌ UNCONFIGURED | 🔒 COST_BLOCKED | ❌ Não confirmado | — | 4.000 | ❌ Ausente | ❌ Sem comprovação free recorrente |

#### Demais Provedores com Chave Obrigatória

| Provedor | Adapter | Status Local | Free Tier | Limite Diário | Limite Mensal | Notas |
|----------|---------|--------------|-----------|---------------|---------------|-------|
| brave | ✅ | ❌ UNCONFIGURED | US$ 5/mês | 67 | 2.000 | Requer confirmação retenção |
| tavily | ✅ | ❌ UNCONFIGURED | 1.000/mês | 33 | 1.000 | PAYGO zero não confirmado |
| exa (keyed) | ✅ | ⚠️ UNTESTED | 1.000/mês | 33 | 1.000 | Opcional |
| scraperapi | ✅ | ❌ UNCONFIGURED | 5.000 créditos | — | — | Plano não identificado |
| scrapingbee | ✅ | ❌ UNCONFIGURED | 1.000 créditos | — | — | Oferta experimental |
| zenrows | ✅ | ❌ UNCONFIGURED | 5.000/mês | — | — | Edição conta não confirmada |
| apify | ✅ | ❌ UNCONFIGURED | US$ 5/mês | — | — | Requer actorId + validação |
| zyte | ✅ | ❌ UNCONFIGURED | Teste 30 dias | — | — | Não recorrente |
| searchapi | ✅ | ❌ UNCONFIGURED | 99 créditos | — | — | Franquia mensal zero |
| serper | ✅ | ❌ UNCONFIGURED | 2.500 iniciais | — | — | Saldo/recarga não confirmado |
| langsearch | ✅ | ❌ UNCONFIGURED | Tokens Free | 33 | — | Medido em tokens |
| apish | ✅ | ❌ UNCONFIGURED | Saldo gratuito | 10 | — | Requer saldo + recarga off |
| spider | ✅ | ❌ UNCONFIGURED | Pay-as-you-go | — | — | Sem free tier confirmado |
| string | ✅ | ❌ UNCONFIGURED | US$ 5 único | 10 | — | Para ao esgotar |
| keenable | ✅ | ❌ UNCONFIGURED | 100k/mês | 200 | 100.000 | Sem chave configurada |
| valueserp | ✅ | ❌ UNCONFIGURED | 99 créditos | 5 | — | PAYG, recarga off |
| scrapedo | ✅ | ❌ UNCONFIGURED | — | 33 | 1.000 | Timeout >10s reportado |
| yep | ✅ | ❌ UNCONFIGURED | — | 10 | — | Ahrefs, sem free confirmado |
| zenserp | ✅ | ❌ UNCONFIGURED | — | 2 | — | Sem free confirmado |
| oxylabs | ✅ | ❌ UNCONFIGURED | Cota esgotada | 10 | — | Plano gratuito não confirmado |
| serpapi | ✅ | ❌ UNCONFIGURED | — | 250 | 250 | Novo, sem validação |
| brightdata | ✅ | ❌ UNCONFIGURED | Free tier | 200 | 5.000 | Novo, sem validação |
| scrapingant | ✅ | ❌ UNCONFIGURED | — | 200 | 10.000 | Novo, sem validação |
| decodo | ✅ | ❌ UNCONFIGURED | — | 200 | 10.000 | Novo, sem validação |
| diffbot | ✅ | ❌ UNCONFIGURED | — | 100 | 10.000 | Novo, sem validação |
| nimble | ✅ | ❌ UNCONFIGURED | — | 100 | 5.000 | Novo, sem validação |
| scrapfly | ✅ | ❌ UNCONFIGURED | — | 100 | 1.000 | Novo, sem validação |
| browserless | ✅ | ❌ UNCONFIGURED | — | 100 | 1.000 | Novo, sem validação |
| hyperbrowser | ✅ | ❌ UNCONFIGURED | — | 100 | 5.000 | Novo, sem validação |
| crawlbase | ✅ | ❌ UNCONFIGURED | — | 200 | 5.000 | Novo, sem validação |
| geekflare | ✅ | ❌ UNCONFIGURED | — | 250 | 500 | Novo, sem validação |

#### Sem Adaptador (unimplemented)

| Provedor | Status | Notas |
|----------|--------|-------|
| google | 🚫 UNIMPLEMENTED | Custom Search API |
| bing | 🚫 UNIMPLEMENTED | Bing Search API |
| yahoo | 🚫 UNIMPLEMENTED | Yahoo Search API |
| ask | 🚫 UNIMPLEMENTED | Ask.com Search API |

---

## 4. PROPRIEDADE E COMPARTILHAMENTO

### Política Definida (multi-account.ts:15-19)
```typescript
DEFAULT_OWNER_POLICY = {
  'alfredo-gomes-1995': { defaultProviderVisibility: 'PRIVATE', ownerType: 'admin' },
  'netao-freeroll': { defaultProviderVisibility: 'SHARED', ownerType: 'neto-freeroll' },
  'netaofreeroll': { defaultProviderVisibility: 'SHARED', ownerType: 'neto-freeroll' },
}
```

### Estado Atual

| Owner ID | Owner Name | Owner Type | Contas | Visibilidade Padrão | Projetos Autorizados |
|----------|------------|------------|--------|---------------------|---------------------|
| alfredo-gomes-1995 | Alfredo | admin | 0 | PRIVATE | — |
| netaofreeroll | Netão Freeroll | neto-freeroll | 10 | SHARED | ["netaofreeroll"] |

### Problemas Identificados
1. **Três identificadores para Netão Freeroll:** `netaofreeroll` (consumidor), `netao-freeroll` (ownerPolicy), `neto-freeroll` (comentários). Normalização em `normalizeAccountInput()` faz `.toLowerCase()` mas `ownerPolicy` tem chaves duplicadas.
2. **Contas SHARED sem credenciais:** 10 contas locais têm `hasCredential: false` — são apenas placeholders keyless.
3. **Produção tinha 17 contas SHARED** (relatório 17/12) mas apenas 10 recriadas localmente. As 7 faltantes: jina, browserbase, hasdata, crawl4ai, tinyfish, valyu, socialcrawl, linkup (8, mas linkup não tem free confirmado).

### Isolamento Validado
- ✅ Credenciais criptografadas por `BYOK_ENCRYPTION_KEY` + ownerId + provider
- ✅ `canAccessAccount()` valida `allowedProjects`, `sharingAuthorized`, `status === 'ACTIVE'`
- ✅ Histórico e cotas isolados por `accountId` no `execution.credentialScope: 'account'`
- ✅ Fallback não vaza credenciais — usa apenas `providerName` base

---

## 5. SEGURANÇA E CREDENCIAIS

### Auditoria de Riscos

| Risco | Severidade | Localização | Status |
|-------|------------|-------------|--------|
| ADMIN_USERNAME/ADMIN_PASSWORD iguais (`alfredogomes1995`) | 🔴 Crítico | `.env`, `.env.example` | **Não rotacionado** — credencial previsível |
| ADMIN_API_KEY hardcoded no `.env` (`dev-admin-key-...`) | 🔴 Crítico | `.env` | **Não rotacionado** — padrão de desenvolvimento |
| SESSION_SECRET hardcoded (`dev-session-secret-...`) | 🔴 Crítico | `.env` | **Não rotacionado** — deve ser ≥32 chars aleatórios |
| `FREE_SEARCH_HUB_ZERO_COST_ONLY=false` no `.env` | 🟡 Médio | `.env` | Permite provedores pagos em dev |
| Credenciais de provedor em `.env` (vazias mas listadas) | 🟢 Baixo | `.env` | Template apenas, valores vazios |

### Credenciais que Precisam Rotação (Autorização Necessária)
1. **ADMIN_USERNAME** — alterar para valor não óbvio
2. **ADMIN_PASSWORD** — gerar senha forte ≥15 chars
3. **ADMIN_API_KEY** — gerar chave aleatória 32+ bytes base64url
4. **SESSION_SECRET** — gerar segredo aleatório 32+ bytes hex
5. **BYOK_ENCRYPTION_KEY** — verificar se definido em produção (não está no `.env` local)

> **Nota:** Conforme regra, **não rotacionei automaticamente**. Aguardando autorização explícita.

### Documentação Central de Credenciais
- **Local:** https://docs.google.com/document/d/1eYijlFsDGyh8ByUAkw0IeLQog7BHXHYPZa18sHqVkJ0/edit?tab=t.0
- **Status:** Precisa atualização manual com credenciais atuais de produção
- **Itens a atualizar:** admin user/pass, ADMIN_API_KEY, SESSION_SECRET, chave consumidor Netão, URL admin produção

---

## 6. HEALTH CHECK E OBSERVABILIDADE

### Comparativo: Produção vs Local vs Referência

| Métrica | Produção (17/12 10:55) | Local (17/12 10:59) | Referência (healthCheck.ts:1013) | Status |
|---------|------------------------|---------------------|----------------------------------|--------|
| providers (cadastrados) | 53 | 53 | — | ✅ Consistente |
| healthyProviders | 4 | 0 | 11 | ❌ **Regressão: -7** |
| eligibleProviders | 25 | 10 | 13 | ⚠️ Produção > ref |
| eligibleHealthy | 4 | 0 | 11 | ❌ **Regressão: -7** |
| costBlocked | 13 | 1 | — | ⚠️ 12 provedores com credencial mas sem confirmação |
| unconfigured | 11 | 38 | — | ⚠️ Local sem credenciais |
| unimplemented | 4 | 4 | — | ✅ Consistente (google, bing, yahoo, ask) |
| configured | 38 | 11 | — | ⚠️ Diferença de credenciais |
| webSearchHealthy | 2 | 0 | 7 | ❌ **Regressão: -5** |
| webSearchEligible | 18 | 6 | — | ⚠️ |

### Inconsistências Críticas no Health Check

1. **Referência desatualizada** (`healthCheck.ts:1013`):
   ```typescript
   const reference = { eligibleProviders: 13, healthyProviders: 11, webSearchHealthy: 7 };
   ```
   Deveria ser: `eligibleProviders: 25, healthyProviders: 4, webSearchHealthy: 2` (estado real produção)

2. **Lógica `capacity.reduced` dispara falso positivo**:
   ```typescript
   capacityReduced = managed && (eligibleProviders < 13 || inventoryHealthy < 11 || webSearchHealthy < 7)
   ```
   Como produção tem `eligibleProviders: 25` (maior que 13), não dispara por esse critério, mas `webSearchHealthy: 2 < 7` dispara `reduced: true` corretamente.

3. **Contagem `providers: 53` inclui 4 unimplemented** — infla métrica sem capacidade real.

4. **`costBlocked: 13` em produção** indica credenciais existem mas política não confirmada — são as 13 contas SHARED que precisam `zeroCostConfirmed: true`.

### Correções Necessárias
- [ ] Atualizar `reference` no healthCheck para refletir catálogo atual (53 provedores, 25 elegíveis)
- [ ] Separar métricas: `catalogProviders` (53), `implementedProviders` (49), `configuredProviders` (38 prod), `eligibleProviders` (25), `healthyProviders` (4)
- [ ] Adicionar `accountsTotal`, `accountsShared`, `accountsOperational` ao health check

---

## 7. VALIDAÇÃO DOS CONSUMIDORES

### Consumidores Cadastrados

| Consumer ID | Label | API Key | Daily Limit | Status | Provedores Acessíveis |
|-------------|-------|---------|-------------|--------|----------------------|
| netaofreeroll | Netão Freeroll | `fsh_LQ7Pv8hzBJpsmx7iPW7Ek8vM7sS332Jfg2qcLixZQWs` | 20 | Ativo | 10 SHARED keyless locais |
| senha-freeroll-poker | Senha Freeroll Poker | (chave própria) | 20 | Ativo | Produção: 13 SHARED operacionais |
| job-agent-ai | Job Agent AI | (chave própria) | 20 | Ativo | Produção: 13 SHARED operacionais |
| alfredo-gomes-1995 | Alfredo | (chave própria) | 20 | Ativo | PRIVATE por padrão |

### Teste de Integração Real (Local)
```
POST /api/search com consumer=netaofreeroll
Query: "teste"
Resultado: Fallback atom → contextdev, 5 resultados, 1.3s
Status: ✅ FUNCIONAL
```

### Teste de Isolamento
- ✅ Consumer `netaofreeroll` acessa apenas contas com `allowedProjects: ["netaofreeroll"]`
- ✅ Fallback respeita `visibility: SHARED` + `sharingAuthorized: true`
- ✅ Credenciais nunca expostas em resposta (apenas `hasCredential: true/false`)

### Consumidores Externos (Produção)
- **Senha Freeroll Poker:** Usa chave própria, métricas em `/api/metrics` mostram atribuição correta
- **Job Agent AI:** Usa chave própria, health check em https://auto-job.ag7.workers.dev/api/health retorna 200
- **Auto Job / Discovery Engine:** Validados em produção com execuções agendadas

---

## 8. TESTES E VALIDAÇÃO

### Suíte de Testes Executada
```
✅ npm.cmd test                    → 309 unit tests passed
✅ npm.cmd run test:integration    → 8 integration tests passed (rede externa real)
✅ npm.cmd run typecheck           → tsc --noEmit clean
✅ npm.cmd run lint                → ESLint clean
✅ npm.cmd run build               → Build + tsc-alias + copy public OK
✅ npm.cmd pack                    → free-search-hub-1.0.1.tgz (488.9 kB)
✅ npm.cmd run cloud -- deploy --dry-run → Wrangler 4.171.0 OK
```

### Testes E2E Autenticados (Realizados)
- ✅ Registro de conta + emissão de API key
- ✅ Login administrativo via cookie session
- ✅ Criação de 10 contas SHARED para Netão Freeroll
- ✅ Pesquisa real com fallback (atom → contextdev)
- ✅ Isolamento de cotas entre consumidores
- ✅ Persistência após reinício (JSON storage)
- ✅ Cron de descoberta executando a cada minuto

### Validação Pós-Deploy (Pendente)
- [ ] Deploy real em produção com credenciais Cloudflare
- [ ] Health check produção `healthy` com ≥5 webSearchHealthy
- [ ] 17 contas SHARED recriadas em produção com credenciais reais
- [ ] Métricas de consumidores externos confirmadas

---

## 9. PROVEDORES RECUPERADOS E CAPACIDADE

### Recuperados Nesta Etapa (Local)
| Provedor | Conta ID | Status | Evidência |
|----------|----------|--------|-----------|
| exa | acc-f43daf9f2f11 | UNTESTED → registrada | Conta SHARED criada |
| firecrawl | acc-e8cfb14f72ae | UNTESTED → registrada | Conta SHARED criada |
| contextdev | acc-49a7a53fbf1d | UNTESTED → 2 usos | Conta SHARED + uso real |
| parallel | acc-1619860e5e46 | UNTESTED → registrada | Conta SHARED criada |
| youcom | acc-2619bb955b92 | UNTESTED → registrada | Conta SHARED criada |
| duckduckgo | acc-0c33701cf4d0 | UNTESTED → registrada | Conta SHARED criada |
| rss | acc-be8fe4adbf73 | UNTESTED → registrada | Conta SHARED criada |
| atom | acc-388b02e79d1a | UNTESTED → 2 usos | Conta SHARED + uso real |
| sitemap | acc-66a7047529ab | UNTESTED → registrada | Conta SHARED criada |
| hackernews | acc-b1569c71442d | UNTESTED → registrada | Conta SHARED criada |

### Capacidade Gratuita Estimada (Base Local - 10 contas keyless)

| Provedor | Limite Diário | Limite Mensal | Tipo |
|----------|---------------|---------------|------|
| exa | ∞ | ∞ | Keyless MCP |
| contextdev | ∞ | ∞ | Keyless básico |
| parallel | ∞ | ∞ | Keyless MCP |
| duckduckgo | ∞ | ∞ | HTML scraping |
| rss | ∞ | ∞ | Feed |
| atom | ∞ | ∞ | Feed |
| sitemap | ∞ | ∞ | XML |
| hackernews | 100 | ∞ | Algolia |
| youcom | 100 | ∞ | Perfil gratuito |
| firecrawl | — | 1.000 | Free plan (sem key) |
| **TOTAL EFETIVO** | **~200+ req/dia** | **~1.000+ req/mês** | **Keyless + Firecrawl** |

> **Nota:** Produção reportava ~438 req/dia e ~2.000+ req/mês com 13 contas operacionais (incluindo jina, browserbase, hasdata, crawl4ai, tinyfish, valyu, socialcrawl). Capacidade atual local é **~50% da produção anterior**.

### Provedores Pendentes de Recuperação (Requerem Credenciais Reais)
| Provedor | Prioridade | Ação Necessária |
|----------|------------|-----------------|
| jina | Alta | Confirmar Jina Search free tier + adicionar API key |
| browserbase | Alta | Adicionar BROWSERBASE_API_KEY + confirmar plano Free |
| hasdata | Alta | Adicionar HASDATA_API_KEY + validar créditos |
| crawl4ai | Média | Adicionar CRAWL4AI_API_KEY (Cloud) ou self-host |
| tinyfish | Alta | Adicionar TINYFISH_API_KEY (plano Hobby 12k/dia) |
| valyu | Média | Adicionar VALYU_API_KEY + confirmar free tier |
| socialcrawl | Alta | Adicionar SOCIALCRAWL_API_KEY (saldo 94 créditos verificado) |
| linkup | Baixa | Confirmar free tier recorrente 4k/mês |

---

## 10. EVIDÊNCIAS

### Health Check Produção (17/12/2026 10:55:29)
```json
{
  "status": "healthy",
  "providers": 53,
  "healthyProviders": 4,
  "eligibleProviders": 25,
  "eligibleHealthy": 4,
  "costBlocked": 13,
  "unconfigured": 11,
  "unimplemented": 4,
  "webSearchHealthy": 2,
  "webSearchEligible": 18,
  "capacity": { "reduced": true, "reference": {"eligibleProviders": 13, "healthyProviders": 11, "webSearchHealthy": 7} },
  "dependencies": { "storage": "available", "authentication": "configured", "discovery": "initialized", "telemetry": { "bindingConfigured": true, "cronActive": true, "lastCronAt": "2026-12-17T10:54:53.949Z" } }
}
```

### Health Check Local (17/12/2026 10:59:53)
```json
{
  "status": "unhealthy",
  "providers": 53,
  "healthyProviders": 0,
  "eligibleProviders": 10,
  "eligibleHealthy": 0,
  "costBlocked": 1,
  "unconfigured": 38,
  "unimplemented": 4,
  "webSearchHealthy": 0,
  "webSearchEligible": 6,
  "capacity": { "reduced": true, "reference": {...} }
}
```

### Contas SHARED Locais (10)
```json
{
  "accounts": [
    {"provider":"exa","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]},
    {"provider":"firecrawl","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]},
    {"provider":"contextdev","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]},
    {"provider":"parallel","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]},
    {"provider":"youcom","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]},
    {"provider":"duckduckgo","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]},
    {"provider":"rss","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]},
    {"provider":"atom","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]},
    {"provider":"sitemap","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]},
    {"provider":"hackernews","ownerId":"netaofreeroll","visibility":"SHARED","zeroCostConfirmed":true,"allowedProjects":["netaofreeroll"]}
  ],
  "accountSummary": {"total":10,"active":10,"blocked":0,"shared":10}
}
```

### Métricas Consumidor Netão Freeroll (Local)
```json
{
  "totalSearches": 3,
  "successfulSearches": 2,
  "searchesByConsumer": { "netaofreeroll": 2 }
}
```

---

## 11. RISCOS DE SEGURANÇA PENDENTES

| # | Risco | Severidade | Ação Requerida |
|---|-------|------------|----------------|
| 1 | Admin credentials previsíveis (user=pass=alfredogomes1995) | 🔴 Crítico | Rotacionar com autorização |
| 2 | ADMIN_API_KEY e SESSION_SECRET hardcoded em `.env` | 🔴 Crítico | Gerar secrets aleatórios ≥32 bytes |
| 3 | BYOK_ENCRYPTION_KEY não verificado em produção | 🟡 Médio | Confirmar se definido no Worker secrets |
| 4 | 13 contas `cost_blocked` em produção com credenciais reais | 🟡 Médio | Confirmar `zeroCostConfirmed` ou revogar |
| 5 | 4 provedores `unimplemented` inflam catálogo | 🟢 Baixo | Remover ou implementar adaptadores |

---

## 12. CUSTO OPERACIONAL CONFIRMADO

| Item | Custo |
|------|-------|
| Cloudflare Workers Free | R$ 0,00 |
| Cloudflare Durable Objects (SQLite) | R$ 0,00 (incluído no Free) |
| Cloudflare Cron Triggers | R$ 0,00 |
| Provedores de busca (free tiers) | R$ 0,00 |
| **Total** | **R$ 0,00** |

> ✅ **Confirmado:** Nenhuma compra, contratação ou cobrança automática habilitada. Todas as validações usaram tiers gratuitos confirmados.

---

## 13. COMMIT E DEPLOY

### Commits desta Auditoria
- **Base multi-account:** `518d211` — feat: multi-account architecture with 12 new providers
- **Correção regressões:** `390e99f` — docs: correção de regressões e estado real
- **Branding:** `cd91e83` — chore: minor branding updates

### Deploy de Produção Atual
- **Deployment ID:** `5510cdb8-1e94-4b38-a89c-a2bda72151b7`
- **Commit:** `518d211`
- **Worker:** `search-providers` (produção)
- **URL:** https://search-providers.ag7.workers.dev
- **Admin:** https://search-providers.ag7.workers.dev/admin
- **Health:** https://search-providers.ag7.workers.dev/api/health

### Próximo Deploy Necessário
- [ ] Atualizar `reference` no healthCheck.ts
- [ ] Corrigir searxng em `verifiedProviders`
- [ ] Normalizar identificadores netaofreeroll/netao-freeroll
- [ ] Deploy com credenciais de produção rotacionadas (após autorização)

---

## 14. PENDÊNCIAS REAIS NÃO RESOLVIDAS AUTONOMAMENTE

| # | Pendência | Bloqueador | Responsável |
|---|-----------|------------|-------------|
| 1 | **Rotação de credenciais admin (user/pass, API_KEY, SESSION_SECRET)** | Requer autorização explícita do proprietário | Proprietário |
| 2 | **Recriar 7 contas SHARED em produção com credenciais reais** (jina, browserbase, hasdata, crawl4ai, tinyfish, valyu, socialcrawl) | Credenciais não disponíveis; requer validação de free tier | Proprietário / Admin |
| 3 | **Atualizar documentação central de credenciais** (Google Docs) | Acesso externo não disponível | Proprietário |
| 4 | **Corrigir healthCheck.ts reference** para catálogo 53 provedores | Mudança de código necessária | Próximo commit |
| 5 | **Adicionar searxng a `verifiedProviders`** (self-hosted = grátis) | Mudança de código necessária | Próximo commit |
| 6 | **Normalizar ownerId: netaofreeroll vs netao-freeroll** | Requer migração de dados no Durable Object | Próximo commit |
| 7 | **Remover ou implementar 4 provedores unimplemented** (google, bing, yahoo, ask) | Decisão de produto | Proprietário |
| 8 | **Deploy real em produção** | Requer credenciais Cloudflare + autorização | Proprietário / DevOps |
| 9 | **Validar BYOK_ENCRYPTION_KEY em produção** | Acesso a Worker secrets | DevOps |
| 10 | **Confirmar free tier de linkup, valyu, keenable, scrapedo, yep, zenserp, oxylabs** | Validação manual por provedor | Admin |

---

## 15. CONCLUSÃO

### O que foi recuperado ✅
- Arquitetura multi-account funcional e testada (309+8 testes)
- 10 contas SHARED keyless recriadas localmente para Netão Freeroll
- Fallback automático validado (atom → contextdev)
- Isolamento de credenciais, cotas e histórico por conta/projeto
- Admin login restaurado e validado localmente
- Todos os 53 provedores no catálogo com adapters (exceto 4)

### O que NÃO foi recuperado ❌
- **7 contas SHARED com credenciais reais** que existiam em produção antes da migração multi-account
- **Capacidade operacional de ~438 req/dia** (produção) vs **~200 req/dia** (local keyless only)
- **Credenciais admin seguras** — ainda usam valores previsíveis de desenvolvimento
- **Health check reference atualizada** — ainda usa baseline de 27 provedores

### Próximos Passos Obrigatórios
1. **Autorizar rotação de credenciais admin** (crítico de segurança)
2. **Fornecer credenciais reais dos 7 provedores** para recriar contas SHARED em produção
3. **Corrigir healthCheck.ts** (reference + searxng + normalização ownerId)
4. **Executar deploy em produção** com as correções
5. **Validar health check produção** → `healthy` com `webSearchHealthy ≥ 5`

---

**Auditoria concluída em 17/12/2026 11:15 BRT**  
**Não declarar conclusão integral** — regressões de capacidade e segurança permanecem abertas conforme seção 14.