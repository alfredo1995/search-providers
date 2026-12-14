import { describe, it, expect, vi, afterEach } from 'vitest';
import axios from 'axios';
import { readAccountUsage } from '@/providers/account-usage';

afterEach(() => vi.restoreAllMocks());

describe('readAccountUsage', () => {
  it('consulta o saldo do Serper em /account com X-API-KEY e aceita créditos avulsos', async () => {
    const get = vi.spyOn(axios, 'get').mockResolvedValue({
      data: { balance: 1234, rateLimit: 5 },
    });
    const account = await readAccountUsage('serper', 'serper-key');
    expect(get).toHaveBeenCalledWith('https://google.serper.dev/account', expect.objectContaining({
      headers: expect.objectContaining({ 'X-API-KEY': 'serper-key' }),
    }));
    expect(account).toMatchObject({ remaining: 1234, used: null, limit: null, freePlan: false });
  });

  it('reconhece plano gratuito do Serper somente com campo de plano explícito', async () => {
    vi.spyOn(axios, 'get').mockResolvedValue({ data: { credits: 2500, plan: 'Free' } });
    const account = await readAccountUsage('serper', 'serper-key');
    expect(account).toMatchObject({ remaining: 2500, freePlan: true });
  });

  it('lê o envelope data da API do Apify e normaliza o plano', async () => {
    vi.spyOn(axios, 'get').mockResolvedValue({
      data: {
        data: {
          username: 'tester',
          plan: { id: 'FREE', description: 'Free plan', maxMonthlyUsageUsd: 5 },
          usage: { totalUsd: 1.25 },
        },
      },
    });
    const account = await readAccountUsage('apify', 'apify-token');
    expect(account).toMatchObject({ used: 1.25, limit: 5, remaining: 3.75, plan: 'Free plan', freePlan: true });
  });

  it('propaga falha de leitura como erro de saldo indisponível', async () => {
    vi.spyOn(axios, 'get').mockRejectedValue(new Error('boom'));
    await expect(readAccountUsage('serper', 'k')).rejects.toThrow('Consulta de saldo indisponível');
  });
});
