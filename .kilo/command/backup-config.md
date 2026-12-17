# Backup Configuration

## Purpose
Create complete backup of Kilo Code configuration including global settings, project settings, MCP configs, and credentials references.

## Usage
```
kilo backup-config
```

## Script
```bash
npm run backup:config
```

## Backup Contents
1. **Global Config** (`C:\Users\7\.config\kilo\`)
   - kilo.jsonc
   - GLOBAL_EXECUTION_PROTOCOL.md
   - KILO_CREDENTIALS_AUDIT.md
   - KILO_ENVIRONMENT_AUDIT.md
   - KILO_INTEGRATIONS_STATUS.md
   - command/*.md
   - agent/*.md

2. **Project Config** (`.kilo/`)
   - kilo.json
   - command/*.md
   - agent/*.md

3. **Credentials Reference** (not actual secrets)
   - List of all credential names
   - Where each is stored (env, secret manager, etc.)
   - Last validation date
   - Status (valid/expired/missing)

4. **MCP Configurations**
   - Server definitions
   - Connection parameters
   - Authentication methods

5. **Agent Configurations**
   - Agent definitions
   - Permissions
   - Model assignments

## Backup Location
`backups/kilo-config-YYYY-MM-DD-HH-MM-SS/`

## Retention
- Keep last 30 daily backups
- Keep last 12 monthly backups
- Compress with gzip

## Expected Output
- Backup archive path
- File count and size
- Verification checksum
- Any errors during backup