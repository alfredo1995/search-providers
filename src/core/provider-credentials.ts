import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export const personalProviderModes = {
  firecrawl: 'optional', tavily: 'required', langsearch: 'required', socialcrawl: 'required', apish: 'required',
  contextdev: 'none', exa: 'none', parallel: 'none', youcom: 'none', duckduckgo: 'none',
  hackernews: 'none', rss: 'none', atom: 'none', sitemap: 'none',
} as const;

export function personalProviderMode(name: string): 'optional' | 'required' | 'none' | undefined {
  return Object.hasOwn(personalProviderModes, name) ? personalProviderModes[name as keyof typeof personalProviderModes] : undefined;
}

export class ProviderCredentials {
  private readonly key?: Buffer;

  constructor(secret = process.env.BYOK_ENCRYPTION_KEY) {
    if (secret && secret.length >= 32) this.key = createHash('sha256').update(secret).digest();
  }

  get available() { return this.key !== undefined; }

  encrypt(consumer: string, provider: string, value: string) {
    if (!this.key) throw new Error('Proteção de credenciais indisponível');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from(JSON.stringify([consumer, provider])));
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
  }

  encryptAccount(ownerId: string, provider: string, value: string) {
    return this.encrypt(ownerId, `account:${provider}`, value);
  }

  decryptAccount(ownerId: string, provider: string, value: string) {
    return this.decrypt(ownerId, `account:${provider}`, value);
  }

  decrypt(consumer: string, provider: string, value: string) {
    if (!this.key) throw new Error('Proteção de credenciais indisponível');
    const buffer = Buffer.from(value, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', this.key, buffer.subarray(0, 12));
    decipher.setAAD(Buffer.from(JSON.stringify([consumer, provider])));
    decipher.setAuthTag(buffer.subarray(12, 28));
    return Buffer.concat([decipher.update(buffer.subarray(28)), decipher.final()]).toString('utf8');
  }
}
