import { afterEach, describe, expect, it, vi } from 'vitest';

const resolve4Mock = vi.hoisted(() => vi.fn<() => Promise<string[]>>());
const axiosGetMock = vi.hoisted(() => vi.fn());

vi.mock('node:dns/promises', () => ({ resolve4: resolve4Mock }));
vi.mock('axios', () => ({
  default: { get: axiosGetMock, post: vi.fn() },
  get: axiosGetMock,
}));

describe('public-fetch SSRF, redirect, DNS rebinding & Worker runtime protection', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('blocks obfuscated IPv4, IPv6, custom ports, embedded creds, and non-HTTP schemes', async () => {
    const { publicUrl } = await import('@/utils/public-fetch');
    const blocked = [
      'http://127.0.0.1/',
      'http://0x7f000001/',
      'http://2130706433/',
      'http://0177.0.0.1/',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.1/',
      'http://172.16.0.1/',
      'http://192.168.1.1/',
      'http://0.0.0.0/',
      'http://[::1]/',
      'http://[::ffff:127.0.0.1]/',
      'http://localhost/admin',
      'http://internal.service.local/',
      'https://example.com:8443/',
      'https://user:pass@example.com/',
      'file:///etc/passwd',
      'gopher://127.0.0.1:6379/',
    ];
    for (const url of blocked) {
      expect(() => publicUrl(url), url).toThrow();
    }
  });

  it('blocks redirect chains targeting private/metadata/IPv6/non-HTTP destinations in Node mode', async () => {
    const { fetchPublicText } = await import('@/utils/public-fetch');
    resolve4Mock.mockResolvedValue(['93.184.216.34']);

    for (const location of [
      'http://127.0.0.1/secret',
      'http://169.254.169.254/latest/meta-data/',
      'http://[::1]/secret',
      'file:///etc/passwd',
      'https://example.com:8443/internal',
      'https://user:pass@example.com/',
    ]) {
      axiosGetMock.mockResolvedValueOnce({ status: 302, headers: { location }, data: '' });
      await expect(
        fetchPublicText('https://public.example.com/start', { timeoutMs: 3000, respectRobotsTxt: false }),
        `redirect to ${location}`,
      ).rejects.toThrow();
    }
  });

  it('pins validated public IPv4 in axios lookup and blocks DNS rebinding on redirect hops', async () => {
    const { fetchPublicText } = await import('@/utils/public-fetch');
    resolve4Mock.mockResolvedValueOnce(['93.184.216.34']);
    axiosGetMock.mockImplementationOnce(async (_url: string, config: { lookup?: (...args: unknown[]) => Promise<Array<{ address: string; family: number }>> }) => {
      const resolved = await config.lookup?.('rebind.example.com', {});
      expect(resolved).toEqual([{ address: '93.184.216.34', family: 4 }]);
      return { status: 302, headers: { location: 'https://rebind-hop.example.com/next' }, data: '' };
    });
    // Simulate DNS rebinding on second hop returning loopback/metadata IP
    resolve4Mock.mockResolvedValueOnce(['169.254.169.254']);

    await expect(
      fetchPublicText('https://rebind.example.com/', { timeoutMs: 3000, respectRobotsTxt: false }),
    ).rejects.toThrow(/Destino privado ou reservado/);
    expect(axiosGetMock).toHaveBeenCalledTimes(1);
  });

  it('enforces max redirect hop limit (5)', async () => {
    const { fetchPublicText } = await import('@/utils/public-fetch');
    resolve4Mock.mockResolvedValue(['93.184.216.34']);
    axiosGetMock.mockResolvedValue({ status: 302, headers: { location: 'https://public.example.com/loop' }, data: '' });

    await expect(
      fetchPublicText('https://public.example.com/loop', { timeoutMs: 3000, respectRobotsTxt: false }),
    ).rejects.toThrow(/Limite de redirecionamentos/);
    expect(axiosGetMock).toHaveBeenCalledTimes(5);
  });

  it('blocks private redirect targets and DNS rebinding in Cloudflare Worker transport mode', async () => {
    vi.resetModules();
    const { fetchPublicText, useWorkerPublicFetch } = await import('@/utils/public-fetch');
    useWorkerPublicFetch();

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, {
      status: 302,
      headers: { location: 'http://169.254.169.254/latest/meta-data/' },
    }));
    vi.stubGlobal('fetch', fetchMock);
    resolve4Mock.mockResolvedValueOnce(['93.184.216.34']);

    await expect(
      fetchPublicText('https://public.example.com/start', { timeoutMs: 3000, respectRobotsTxt: false }),
    ).rejects.toThrow(/Endereço público inválido/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ redirect: 'manual' });
  });

  it('follows safe public redirects in Cloudflare Worker transport mode', async () => {
    vi.resetModules();
    const { fetchPublicText, useWorkerPublicFetch } = await import('@/utils/public-fetch');
    useWorkerPublicFetch();

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, {
        status: 302,
        headers: { location: 'https://public.example.com/final' },
      }))
      .mockResolvedValueOnce(new Response('<html><title>OK</title></html>', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    resolve4Mock.mockResolvedValue(['93.184.216.34']);

    const res = await fetchPublicText('https://public.example.com/start', { timeoutMs: 3000, respectRobotsTxt: false });
    expect(res.status).toBe(200);
    expect(res.url).toBe('https://public.example.com/final');
    expect(res.text).toContain('OK');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
