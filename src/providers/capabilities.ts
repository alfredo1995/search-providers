import { providerCatalog } from './catalog';

/** Operações normalizadas suportadas pelo gateway. */
export type ProviderCapability = 'search' | 'crawl' | 'scrape' | 'extract' | 'map';

export const providerCapabilityList: readonly ProviderCapability[] = ['search', 'crawl', 'scrape', 'extract', 'map'];

export interface ProviderFreeTier {
  /** Chamadas gratuitas por dia quando o fornecedor documenta o valor. */
  daily?: number;
  /** Chamadas gratuitas por mês quando o fornecedor documenta o valor. */
  monthly?: number;
  /** Cadência de renovação informada pelo fornecedor. */
  renewal?: string;
}

export interface ProviderCapabilityProfile {
  capabilities: readonly ProviderCapability[];
  /** `true` quando a classificação veio da especificação/documentação; `false` quando derivada da categoria. */
  verified: boolean;
  freeTier?: ProviderFreeTier;
  notes?: string;
}

/**
 * Classificação de capacidades dos provedores do catálogo.
 *
 * Fase 1 — Fundação: apenas dados de classificação, sem acoplar o roteador.
 * Categorias derivadas (verified: false) usam a categoria do catálogo como base e
 * devem ser confirmadas na documentação de cada fornecedor antes da ativação.
 */
export const providerCapabilities: Readonly<Record<string, ProviderCapabilityProfile>> = {
  // Provedores prioritários (capacidades informadas na especificação).
  tavily: { capabilities: ['search', 'crawl', 'extract'], verified: true, freeTier: { monthly: 1000, renewal: 'mensal' } },
  exa: { capabilities: ['search', 'extract'], verified: true, freeTier: { monthly: 1000, renewal: 'mensal' } },
  firecrawl: { capabilities: ['search', 'crawl', 'extract'], verified: true, notes: 'Modo anônimo limitado por IP; conta Free validada por saldo e ciclo.' },
  jina: { capabilities: ['search', 'extract'], verified: true, freeTier: { monthly: 10000, renewal: 'mensal' } },
  brave: { capabilities: ['search'], verified: true, freeTier: { monthly: 2000, renewal: 'mensal' } },
  duckduckgo: { capabilities: ['search'], verified: true },
  searxng: { capabilities: ['search'], verified: true },
  langsearch: { capabilities: ['search'], verified: true, notes: 'Plano Free único medido em tokens; Hub limita 33 tentativas/dia.' },
  apify: { capabilities: ['search', 'crawl', 'extract'], verified: true, notes: 'Execução depende do Actor indicado.' },
  rss: { capabilities: ['crawl', 'extract'], verified: true },
  atom: { capabilities: ['crawl', 'extract'], verified: true },
  sitemap: { capabilities: ['crawl'], verified: true },

  // Busca (categoria `search`).
  contextdev: { capabilities: ['search'], verified: false, notes: 'Busca básica anônima com franquia por IP.' },
  linkup: { capabilities: ['search'], verified: false },
  searchapi: { capabilities: ['search'], verified: false },
  serper: { capabilities: ['search'], verified: false },
  youcom: { capabilities: ['search'], verified: false },
  parallel: { capabilities: ['search'], verified: false },
  browserbase: { capabilities: ['search'], verified: false },
  apish: { capabilities: ['search'], verified: false, notes: 'Hub limita 10 tentativas/dia; consulta saldo gratuito antes de cada busca.' },
  hackernews: { capabilities: ['search'], verified: false, notes: 'Índice Algolia; Hub limita 100 chamadas/dia.' },
  spider: { capabilities: ['search'], verified: false, notes: 'Sem franquia gratuita confirmada; bloqueado pela política de custo zero.' },
  string: { capabilities: ['search'], verified: false, notes: 'Crédito único de US$ 5; Hub limita 10 tentativas/dia.' },
  keenable: { capabilities: ['search'], verified: false, freeTier: { monthly: 100000 }, notes: 'Chaves keen_ com franquia mensal; Hub limita 33 tentativas/dia.' },
  tinyfish: { capabilities: ['search'], verified: false, freeTier: { daily: 12000 }, notes: 'Plano Hobby.' },
  valueserp: { capabilities: ['search'], verified: false, notes: '99 créditos na conta; Hub limita 5 tentativas/dia.' },
  scrapedo: { capabilities: ['search'], verified: false },
  yep: { capabilities: ['search'], verified: false },
  zenserp: { capabilities: ['search'], verified: false },
  valyu: { capabilities: ['search'], verified: false },
  oxylabs: { capabilities: ['search'], verified: false },
  serpapi: { capabilities: ['search'], verified: false },
  nimble: { capabilities: ['search'], verified: false },
  geekflare: { capabilities: ['search'], verified: false },
  google: { capabilities: ['search'], verified: false },
  bing: { capabilities: ['search'], verified: false },
  yahoo: { capabilities: ['search'], verified: false },
  ask: { capabilities: ['search'], verified: false },

  // Scraping / SERP (categoria `scraping`).
  scraperapi: { capabilities: ['search', 'scrape'], verified: false },
  scrapingbee: { capabilities: ['search', 'scrape'], verified: false },
  zenrows: { capabilities: ['search', 'scrape'], verified: false },
  zyte: { capabilities: ['search', 'scrape'], verified: false },
  hasdata: { capabilities: ['search', 'scrape'], verified: false },
  socialcrawl: { capabilities: ['search', 'scrape'], verified: false, notes: 'Créditos pré-pagos; Hub exige saldo gratuito de leitura antes da busca.' },
  brightdata: { capabilities: ['search', 'scrape'], verified: false },
  scrapingant: { capabilities: ['search', 'scrape'], verified: false },
  decodo: { capabilities: ['search', 'scrape'], verified: false },
  scrapfly: { capabilities: ['search', 'scrape'], verified: false },
  diffbot: { capabilities: ['scrape', 'extract'], verified: false },

  // Crawling (categoria `crawling`).
  crawl4ai: { capabilities: ['crawl', 'scrape'], verified: false },
  browserless: { capabilities: ['crawl', 'scrape'], verified: false },
  hyperbrowser: { capabilities: ['crawl', 'scrape'], verified: false },
  crawlbase: { capabilities: ['crawl', 'scrape'], verified: false },
};

const fallbackProfile: ProviderCapabilityProfile = { capabilities: ['search'], verified: false };

export function providerCapabilityProfile(name: string): ProviderCapabilityProfile {
  return providerCapabilities[name] ?? fallbackProfile;
}

export function providersWithCapability(capability: ProviderCapability): string[] {
  return Object.entries(providerCapabilities)
    .filter(([, profile]) => profile.capabilities.includes(capability))
    .map(([name]) => name)
    .sort();
}

export interface CapabilityAudit {
  total: number;
  classified: number;
  missing: string[];
  verified: number;
  byCapability: Record<ProviderCapability, number>;
}

/** Confere a classificação contra o catálogo e resume a cobertura por operação. */
export function capabilityAudit(): CapabilityAudit {
  const catalogNames = Object.keys(providerCatalog).sort();
  const byCapability = Object.fromEntries(providerCapabilityList.map(cap => [cap, 0])) as Record<ProviderCapability, number>;
  let verified = 0;
  for (const name of catalogNames) {
    const profile = providerCapabilities[name];
    if (!profile) continue;
    if (profile.verified) verified += 1;
    for (const capability of profile.capabilities) byCapability[capability] += 1;
  }
  return {
    total: catalogNames.length,
    classified: catalogNames.filter(name => Boolean(providerCapabilities[name])).length,
    missing: catalogNames.filter(name => !providerCapabilities[name]),
    verified,
    byCapability,
  };
}
