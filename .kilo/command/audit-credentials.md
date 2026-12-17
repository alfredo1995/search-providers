# Audit Credentials

## Purpose
Comprehensive audit of all credentials, access tokens, API keys, and service accounts across all projects and services.

## Usage
```
kilo audit-credentials
```

## Script
```bash
npm run audit:credentials
```

## Audit Scope

### Applications & Services to Audit
- Auto Work
- Discovery Engine
- Search Providers
- AI Hub
- AI Hub Runtime
- Infra Quota Hub
- Senha Freeroll Poker
- Projetos white-label
- Projetos legados
- Serviços de infraestrutura
- Provedores de pesquisa
- Serviços de SEO
- Serviços de monetização
- Bancos de dados
- APIs externas
- Contas administrativas

### For Each Access, Record:
- Aplicação
- Serviço
- URL
- URL administrativa
- URL de login
- E-mail
- Usuário
- Referência recuperável da senha (não a senha)
- Referência recuperável das chaves e tokens (não os secrets)
- Proprietário
- Projetos autorizados
- Plano
- Status
- Última validação

## Data Sources
1. **Google Doc**: https://docs.google.com/document/d/1eYijlFsDGyh8ByUAkw0IeLQog7BHXHYPZa18sHqVkJ0/edit?tab=t.0
2. **Environment Variables** (.env files)
3. **GitHub Secrets** (via API)
4. **Cloudflare Workers Secrets** (via API)
5. **Credential Managers** (OS keychain, 1Password, etc.)
6. **Browser Sessions** (cookies, localStorage)
7. **MCP Server Configs**

## Security Requirements
- NEVER log actual secrets
- NEVER commit secrets to git
- NEVER rotate credentials without explicit authorization
- NEVER leave owner without access
- Mask all sensitive fields in output
- Store recovery references in secure location

## Expected Output
- Comprehensive credentials inventory (markdown table)
- Status summary (valid/expired/missing/unknown)
- Recovery references for owner
- Action items for expired/missing credentials
- Link to updated Google Doc