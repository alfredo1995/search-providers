# Sync Global Configuration

## Purpose
Synchronize global Kilo Code configuration across all projects and sessions.

## Usage
```
kilo sync-global-config
```

## Script
```bash
npm run sync:global-config
```

## Sync Operations
1. Copy GLOBAL_EXECUTION_PROTOCOL.md to project .kilo directory
2. Sync kilo.json with global settings
3. Update agent configurations
4. Sync command definitions
5. Validate MCP configurations
6. Update model fallbacks

## Files to Sync
- `C:\Users\7\.config\kilo\GLOBAL_EXECUTION_PROTOCOL.md` → `.kilo/GLOBAL_EXECUTION_PROTOCOL.md`
- `C:\Users\7\.config\kilo\kilo.jsonc` → `kilo.json` (merge)
- `C:\Users\7\.config\kilo\command\*.md` → `.kilo\command\*.md`
- `C:\Users\7\.config\kilo\agent\*.md` → `.kilo\agent\*.md`

## Validation
- Verify all files copied successfully
- Check no conflicts in merged configurations
- Confirm GLOBAL_EXECUTION_PROTOCOL.md loads in all sessions
- Test agent loading with new config

## Expected Output
- List of synced files
- Any conflicts resolved
- Confirmation of global protocol availability