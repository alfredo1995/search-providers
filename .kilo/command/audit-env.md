# Audit Environment Variables

## Purpose
Audit all environment variables and credentials used by the Search Providers project.

## Usage
```
kilo audit-env
```

## Script
```bash
npm run audit:env
```

## Validation Steps
1. Check .env file exists
2. Verify required credentials are set:
   - ADMIN_API_KEY
   - SESSION_SECRET
   - ADMIN_USERNAME
   - ADMIN_PASSWORD
3. Check optional provider API keys
4. Validate DATABASE_URL format
5. Check for exposed secrets in git history

## Expected Output
- List of all configured environment variables
- Status of each credential (set/empty)
- Security warnings for any exposed secrets
- Recommendations for missing credentials