# Validate MCP Servers

## Purpose
Validate all 10 configured MCP servers for connectivity, authentication, and available tools.

## Usage
```
kilo validate-mcps
```

## Script
```bash
npm run validate:mcps
```

## MCP Servers to Validate

1. **playwright** - Browser automation
   - Command: `npx @playwright/mcp@latest`
   - Tools: browser navigation, click, fill, snapshot, screenshot, evaluate

2. **chrome-devtools** - Chrome DevTools integration
   - Command: `npx @chrome-devtools/mcp@latest`
   - Tools: network inspection, console, performance, elements

3. **context7** - Library documentation lookup
   - Command: `npx @context7/mcp@latest`
   - Tools: resolve-library-id, query-docs

4. **github** - GitHub API access
   - Command: `npx @github/mcp@latest`
   - Tools: repos, issues, PRs, actions, search

5. **filesystem** - File system access
   - Command: `npx @modelcontextprotocol/server-filesystem@latest C:\Users\7\Documents\GitHub\search-providers`
   - Tools: read, write, list, search, edit

6. **sqlite** - SQLite database access
   - Command: `npx @modelcontextprotocol/server-sqlite@latest data/free-search-hub.db`
   - Tools: query, schema, execute

7. **fetch** - HTTP fetch capabilities
   - Command: `npx @modelcontextprotocol/server-fetch@latest`
   - Tools: fetch, download

8. **memory** - Persistent memory
   - Command: `npx @modelcontextprotocol/server-memory@latest`
   - Tools: remember, recall, forget

9. **brave-search** - Brave Search API
   - Command: `npx @modelcontextprotocol/server-brave-search@latest`
   - Tools: search, news

10. **postgres** - PostgreSQL database access
    - Command: `npx @modelcontextprotocol/server-postgres@latest`
    - Tools: query, execute, schema

## Validation Criteria
- [ ] Server starts successfully
- [ ] Authentication works (if required)
- [ ] All advertised tools are available
- [ ] Tools execute without errors
- [ ] Response times are acceptable
- [ ] Rate limits documented
- [ ] Cost confirmed as zero

## Expected Output
- Table with server name, purpose, connection status, auth status, tools, test result, limitations, cost
- Summary: operational/total MCPs