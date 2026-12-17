import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

const dotenvPath = resolve(process.cwd(), '.env');
if (existsSync(dotenvPath)) {
  for (const line of readFileSync(dotenvPath, 'utf8').split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const [, key, raw = ''] = match;
    const quoted = /^(['"])(.*?)\1\s*(?:#.*)?$/.exec(raw);
    if (quoted) {
      process.env[key] ??= quoted[2];
    } else {
      process.env[key] ??= raw.split('#', 1)[0].trim();
    }
  }
}

console.log('SESSION_SECRET:', process.env.SESSION_SECRET ? 'SET (' + process.env.SESSION_SECRET.length + ' chars)' : 'NOT SET');
console.log('ADMIN_API_KEY:', process.env.ADMIN_API_KEY ? 'SET (' + process.env.ADMIN_API_KEY.length + ' chars)' : 'NOT SET');
console.log('ADMIN_USERNAME:', process.env.ADMIN_USERNAME);
console.log('ADMIN_PASSWORD:', process.env.ADMIN_PASSWORD ? 'SET' : 'NOT SET');