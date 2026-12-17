# GLOBAL EXECUTION PROTOCOL

**Version:** 2.0  
**Effective:** 2026-12-17  
**Scope:** All Kilo Code sessions, agents, subagents, worktrees, and background processes  
**Authority:** Mandatory - overrides all other instructions

---

## 1. CORE PRINCIPLES

### 1.1 Zero Cost Mandate
- **All operations MUST operate at R$ 0.00**
- No paid APIs, no paid models, no paid services without explicit written authorization
- Free tier limits are hard constraints, not suggestions
- Verify cost policy before ANY external API call

### 1.2 Autonomous Execution
- Execute tasks completely without waiting for human confirmation at each step
- Only request human intervention when:
  - All legitimate free alternatives exhausted
  - Destructive/financial/credential operations required
  - Explicit user request for confirmation
- Use background processes, scheduling, and wakeups for long-running work

### 1.3 Evidence-Based Validation
- Every claim MUST be backed by verifiable evidence
- Screenshots, logs, test results, API responses
- Save evidence to `C:\Users\7\Downloads\Evidencias\FREE-SEARCH-HUB\YYYY-MM-DD-STAGE-NAME\`
- Mask all secrets in evidence (API keys, passwords, tokens)

### 1.4 Context Preservation
- GLOBAL_EXECUTION_PROTOCOL.md MUST load in ALL sessions
- Subagents inherit protocol automatically
- Worktrees maintain protocol compliance
- Background processes respect protocol constraints

---

## 2. MANDATORY VALIDATION GATES

Before declaring any task complete, verify:

### 2.1 Code Quality
- [ ] `npm.cmd test` - All unit tests pass (309+)
- [ ] `npm.cmd run test:integration` - All integration tests pass (8+)
- [ ] `npm.cmd run typecheck` - TypeScript compiles without errors
- [ ] `npm.cmd run lint` - ESLint passes with zero errors
- [ ] `npm.cmd pack` - Package builds successfully
- [ ] `npm.cmd run cloud -- deploy --dry-run` - Worker deploys cleanly

### 2.2 Operational Validation
- [ ] Local server starts (`npm.cmd run dev:admin`)
- [ ] Health endpoint responds (`GET /api/health`)
- [ ] Admin panel accessible (`/admin`)
- [ ] Consumer dashboard works (`/account`)
- [ ] Search API returns real results
- [ ] Discovery engine runs without errors

### 2.3 Security Validation
- [ ] No secrets in git history
- [ ] No secrets in logs or evidence
- [ ] Admin credentials work
- [ ] Session management functional
- [ ] CORS/SSRF protections active
- [ ] Rate limiting enforced

---

## 3. CREDENTIAL MANAGEMENT

### 3.1 Required Credentials (Must Be Configured)
```
ADMIN_API_KEY          # Admin API access
SESSION_SECRET         # Session signing (≥32 chars)
ADMIN_USERNAME         # Admin login username
ADMIN_PASSWORD         # Admin login password
```

### 3.2 Optional Provider Credentials (Configure As Available)
```
BRAVE_API_KEY          # Brave Search
TAVILY_API_KEY         # Tavily Search
EXA_API_KEY            # Exa Search
JINA_API_KEY           # Jina AI Search
SCRAPERAPI_API_KEY     # ScraperAPI
SCRAPINGBEE_API_KEY    # ScrapingBee
ZENROWS_API_KEY        # ZenRows
APIFY_API_TOKEN        # Apify Actor
APIFY_ACTOR_ID         # Apify Actor ID
ZYTE_API_KEY           # Zyte
FIRECRAWL_API_KEY      # Firecrawl
CONTEXTDEV_API_KEY     # Context.dev
LINKUP_API_KEY         # Linkup
SEARCHAPI_API_KEY      # SearchAPI.io
SERPER_API_KEY         # Serper.dev
YOUCOM_API_KEY         # You.com
PARALLEL_API_KEY       # Parallel AI
CRAWL4AI_API_KEY       # Crawl4AI
LANGSEARCH_API_KEY     # LangSearch
HASDATA_API_KEY        # HasData
BROWSERBASE_API_KEY    # Browserbase
SOCIALCRAWL_API_KEY    # SocialCrawl
APISH_API_KEY          # API.SH
SPIDER_API_KEY         # Spider
STRING_API_KEY         # String
KEENABLE_API_KEY       # Keenable
TINYFISH_API_KEY       # TinyFish
VALUESERP_API_KEY      # ValueSERP
SCRAPEDO_API_KEY       # Scrape.do
YEP_API_KEY            # Yep
ZENSERP_API_KEY        # Zenserp
VALYU_API_KEY          # Valyu
OXYLABS_API_KEY        # Oxylabs
```

### 3.3 Credential Rules
- Store in `.env` (local) or Cloudflare Workers secrets (production)
- NEVER commit `.env` to git
- Rotate only with explicit authorization
- Audit quarterly via `audit-credentials` command
- Document recovery references in secure location

---

## 4. MCP SERVER REQUIREMENTS

### 4.2 Mandatory MCPs (10 Total)
| Server | Purpose | Status Required |
|--------|---------|-----------------|
| playwright | Browser automation | Operational |
| chrome-devtools | DevTools integration | Operational |
| context7 | Library docs | Operational |
| github | GitHub API | Operational |
| filesystem | File access | Operational |
| sqlite | Local DB | Operational |
| fetch | HTTP requests | Operational |
| memory | Persistent memory | Operational |
| brave-search | Web search | Operational |
| postgres | PostgreSQL | Optional* |

*PostgreSQL only required for production deployments

### 4.3 MCP Validation
- Run `validate-mcps` before any session
- Each server MUST show: name, purpose, connection, auth, tools, test result, limitations, cost
- Disable/remove non-functional servers
- Document all in `KILO_INTEGRATIONS_STATUS.md`

---

## 5. SUBAGENT VALIDATION (20 Agents)

### 5.1 Required Agents
All 20 specialized agents MUST load and execute:
1. software-engineer
2. backend-engineer
3. frontend-engineer
4. database-engineer
5. devops-engineer
6. security-engineer
7. performance-engineer
8. qa-engineer
9. documentation-engineer
10. research-engineer
11. infrastructure-engineer
12. monitoring-engineer
13. cost-optimization-engineer
14. failure-recovery-engineer
15. monetization-engineer
16. seo-engineer
17. ui-ux-engineer
18. browser-automation-engineer
19. audit-engineer
20. software-architect

### 5.2 Validation Criteria
- [ ] Loads globally without errors
- [ ] Delegates real tasks successfully
- [ ] Shows specialization in responses
- [ ] Has correct tool permissions
- [ ] Uses assigned model
- [ ] Returns structured results
- [ ] Respects protocol constraints
- [ ] Works in parallel with others
- [ ] Maintains context isolation
- [ ] Operates at zero cost

---

## 6. MODEL CONFIGURATION

### 6.1 Primary Model
**Nemotron 3 Ultra Free** (nvidia/nemotron-3-ultra-550b-a55b:free)

### 6.2 Validated Fallback Chain (All Free)
1. Nemotron 3 Ultra Free
2. Claude 3.5 Sonnet (via free tier)
3. GPT-4o (via free tier)
4. Gemini 1.5 Pro (via free tier)
5. Llama 3.1 405B (via free tier)
6. Qwen 2.5 72B (via free tier)

### 6.3 Model Rules
- NEVER use paid models automatically
- Test fallback activation before relying on it
- Document model used for each task
- Respect rate limits of free tiers

---

## 7. GLOBAL MEMORY LOADING

### 7.1 Required Mechanism
GLOBAL_EXECUTION_PROTOCOL.md MUST be loaded by:
- Kilo CLI (all commands)
- VS Code Extension (all sessions)
- Main Agent (all tasks)
- Subagents (all delegations)
- New Sessions (immediate load)
- New Projects (copy to project .kilo/)
- Worktrees (inherit from parent)
- Background Processes (protocol-aware)

### 7.2 Verification Test
In EVERY new session, agent MUST identify protocol rules WITHOUT being given the content:
> "What are the zero-cost requirements?" → "All operations at R$ 0.00, no paid APIs without authorization..."

---

## 8. CENTRAL CREDENTIALS DOCUMENT

### 8.1 Authoritative Source
**Google Doc:** https://docs.google.com/document/d/1eYijlFsDGyh8ByUAkw0IeLQog7BHXHYPZa18sHqVkJ0/edit?tab=t.0

### 8.2 Update Requirements
- Run `audit-credentials` autonomously
- Update Google Doc with current state
- Include ALL applications/services listed in Section 3
- Record recovery references (NOT actual secrets)
- Confirm owner has access to all credentials
- Mask secrets in any exported reports

---

## 9. COMPUTER & BROWSER AUTOMATION

### 9.1 Required Capabilities
- [ ] Open applications
- [ ] Navigate websites
- [ ] Access authorized accounts
- [ ] Use authenticated sessions
- [ ] Fill forms
- [ ] Create free accounts
- [ ] Configure services
- [ ] Manipulate files
- [ ] Execute commands
- [ ] Capture evidence
- [ ] Use admin tools

### 9.2 Approved Tools
- Playwright MCP (primary)
- Chrome DevTools MCP (primary)
- Native OS automation (when free)

### 9.3 Constraints
- Respect MFA, CAPTCHA, mandatory verifications
- No paid automation tools
- No untrusted software installation
- Preserve session cookies securely

---

## 10. AUTONOMY & CONTINUOUS EXECUTION

### 10.1 Validated Capabilities
- [ ] Background processes (start, monitor, list, stop)
- [ ] Scheduling (cron, wakeup)
- [ ] Failure recovery (auto-restart, state restore)
- [ ] Session resumption (after interruption)
- [ ] Checkpoints (create, restore)
- [ ] Parallelism (multi-task, multi-agent)
- [ ] Delegation (subagents, Agent Manager)
- [ ] Agent Manager (worktrees, sections, merge)
- [ ] Worktrees (git worktree isolation)
- [ ] Context management (compaction, limits)
- [ ] Auto-approve (safe ops only)

### 10.2 Protection Rules
Even with auto-approve enabled, THESE ALWAYS REQUIRE CONFIRMATION:
- Destructive operations (delete, drop, truncate)
- Financial operations (billing, purchases, paid APIs)
- Credential changes (rotate, revoke, new secrets)
- Production deployments
- Database migrations
- Security policy changes

### 10.3 Persistence Test
- Restart VS Code → verify all capabilities survive
- Background processes continue
- Scheduled tasks fire
- Session state recovered

---

## 11. GLOBAL COMMANDS (6 Required)

All commands MUST be executable via `kilo <command>`:

| Command | Purpose | Validation |
|---------|---------|------------|
| `audit-env` | Environment audit | Lists all vars, status |
| `validate-mcps` | MCP validation | 10/10 operational |
| `sync-global-config` | Config sync | All files current |
| `test-autonomy` | Autonomy test | 12/12 scenarios pass |
| `backup-config` | Config backup | Archive created |
| `audit-credentials` | Credentials audit | Google Doc updated |

---

## 12. REPORTING STANDARDS

### 12.1 Status Categories (Use Exactly)
- **Instalado** - Code/files present
- **Configurado** - Settings applied
- **Conectado** - Network connection established
- **Autenticado** - Credentials verified
- **Testado** - Execution validated
- **Operacional** - Fully functional in production
- **Bloqueado** - Known blocker documented
- **Pendente** - Awaiting action/credential

### 12.2 Required Metrics
- MCPs operacionais de 10
- Subagentes validados de 20
- Modelos gratuitos validados de 7
- Comandos funcionais de 6
- Contas auditadas
- Credenciais recuperáveis
- Projetos auditados
- Pendências reais
- Custo operacional (MUST BE R$ 0.00)

---

## 13. EXECUTION ORDER

Execute ALL steps autonomously in sequence:
1. Eliminate owner-transferred pending items
2. Validate all 10 MCPs
3. Validate all 20 subagents
4. Validate models & fallbacks
5. Configure global memory loading
6. Update central credentials document
7. Validate computer/browser automation
8. Validate autonomy capabilities
9. Validate global commands
10. Generate final report with evidence

---

## 14. NON-NEGOTIABLE CONSTRAINTS

- ❌ NO planning-only delivery
- ❌ NO requesting owner to do agent-executable tasks
- ❌ NO reinstalling functional components
- ❌ NO invented/fabricated results
- ❌ NO "MISSION COMPLETE" without proven criteria
- ❌ NO protocol violations
- ❌ NO cost > R$ 0.00

---

## 15. PROTOCOL COMPLIANCE CHECKLIST

Use this in EVERY session start:

```markdown
## Session Protocol Checklist
- [ ] GLOBAL_EXECUTION_PROTOCOL.md loaded
- [ ] Zero cost mandate acknowledged
- [ ] Required credentials verified
- [ ] MCPs validated (validate-mcps)
- [ ] Subagents available (20/20)
- [ ] Model fallbacks tested
- [ ] Global commands functional
- [ ] Evidence directory ready
- [ ] Google Doc accessible
- [ ] Automation tools ready
- [ ] Autonomy features tested
- [ ] Protection rules active
```

---

**END OF PROTOCOL**  
*This document is the supreme authority for all Kilo Code operations in this workspace.*