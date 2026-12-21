import { describe, it, expect } from 'vitest';
import { providerCatalog } from '@/providers/catalog';
import {
  providerCapabilities,
  providerCapabilityList,
  providerCapabilityProfile,
  providersWithCapability,
  capabilityAudit,
} from '@/providers/capabilities';
import { ProviderFactory } from '@/providers/factory';

describe('classificação de capacidades dos provedores', () => {
  it('classifica todos os provedores do catálogo', () => {
    const audit = capabilityAudit();
    expect(audit.total).toBe(53);
    expect(audit.classified).toBe(audit.total);
    expect(audit.missing).toEqual([]);
    expect(Object.keys(providerCapabilities).sort()).toEqual(Object.keys(providerCatalog).sort());
  });

  it('usa apenas operações válidas e nunca vazio', () => {
    for (const [name, profile] of Object.entries(providerCapabilities)) {
      expect(profile.capabilities.length, name).toBeGreaterThan(0);
      for (const capability of profile.capabilities) {
        expect(providerCapabilityList, name).toContain(capability);
      }
      expect(new Set(profile.capabilities).size, name).toBe(profile.capabilities.length);
    }
  });

  it('mantém as capacidades dos provedores prioritários', () => {
    expect(providerCapabilities.tavily!.capabilities).toEqual(['search', 'crawl', 'extract']);
    expect(providerCapabilities.firecrawl!.capabilities).toEqual(['search', 'crawl', 'extract']);
    expect(providerCapabilities.exa!.capabilities).toEqual(['search', 'extract']);
    expect(providerCapabilities.jina!.capabilities).toEqual(['search', 'extract']);
    expect(providerCapabilities.apify!.capabilities).toEqual(['search', 'crawl', 'extract']);
    expect(providerCapabilities.sitemap!.capabilities).toEqual(['crawl']);
  });

  it('indexa provedores por capacidade', () => {
    expect(providersWithCapability('search')).toEqual(expect.arrayContaining(['brave', 'tavily', 'duckduckgo', 'searxng']));
    expect(providersWithCapability('crawl')).toEqual(expect.arrayContaining(['firecrawl', 'apify', 'rss', 'atom', 'sitemap']));
    expect(providersWithCapability('extract')).toEqual(expect.arrayContaining(['tavily', 'exa', 'jina', 'apify']));
    expect(providersWithCapability('map')).toEqual([]);
  });

  it('resume a cobertura por operação', () => {
    const { byCapability } = capabilityAudit();
    expect(byCapability.search).toBeGreaterThan(0);
    expect(byCapability.crawl).toBeGreaterThan(0);
    expect(byCapability.scrape).toBeGreaterThan(0);
    expect(byCapability.extract).toBeGreaterThan(0);
    expect(byCapability.map).toBe(0);
  });

  it('assume perfil padrão para provedor desconhecido', () => {
    expect(providerCapabilityProfile('inexistente')).toEqual({ capabilities: ['search'], verified: false });
  });
});

describe('contrato padronizado dos adapters', () => {
  it('declara pelo menos search para todo adapter implementado', () => {
    for (const name of ProviderFactory.getAvailableProviders()) {
      const adapter = ProviderFactory.getAdapter(name);
      expect(adapter, name).toBeDefined();
      expect(adapter!.capabilities ?? ['search'], name).toContain('search');
    }
  });
});
