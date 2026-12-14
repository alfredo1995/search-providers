const id = name => document.getElementById(name);
const projectForm = id('accountProject');
const lists = ['categories', 'keywords', 'negativeKeywords', 'relatedTerms', 'languages', 'regions', 'preferredDomains', 'excludedDomains'];
const dimensions = {
  relevance: 'Relevância', availability: 'Disponibilidade', activity: 'Atividade', content: 'Conteúdo',
  freshness: 'Atualidade', acceptance: 'Aproveitamento', uniqueness: 'Duplicidade', stability: 'Estabilidade',
};
for (const [dimension, label] of Object.entries(dimensions)) {
  const field = document.createElement('label');
  const input = document.createElement('input');
  input.name = 'weight-' + dimension;
  input.type = 'number';
  input.min = '0';
  input.max = '100';
  input.placeholder = 'Padrão do Hub';
  field.append(label, input);
  id('accountWeights').append(field);
}
const toList = value => value.split(',').map(item => item.trim()).filter(Boolean);
const localDate = value => new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const dateOrEmpty = value => value ? localDate(value) : 'Sem registro';
const providerLabels = {
  duckduckgo: 'DuckDuckGo', firecrawl: 'Firecrawl', contextdev: 'Context.dev', exa: 'Exa', parallel: 'Parallel',
  youcom: 'You.com', hackernews: 'Hacker News', langsearch: 'LangSearch', socialcrawl: 'SocialCrawl',
  tavily: 'Tavily', apish: 'API.SH', rss: 'RSS', atom: 'Atom', sitemap: 'Sitemap',
  brave: 'Brave', jina: 'Jina', scraperapi: 'ScraperAPI', scrapingbee: 'ScrapingBee',
  zenrows: 'ZenRows', apify: 'Apify', zyte: 'Zyte', linkup: 'Linkup', searchapi: 'SearchAPI',
  serper: 'Serper', crawl4ai: 'Crawl4AI', hasdata: 'HasData', browserbase: 'Browserbase',
};
const providerLabel = name => providerLabels[name] ?? name;
const providerStatus = { available: 'Operacional', untested: 'A validar', stale: 'Validação antiga', disabled: 'Desativado',
  cost_blocked: 'Bloqueado por custo', unconfigured: 'Sem configuração', unimplemented: 'Sem adaptador',
  temporary_error: 'Temporariamente indisponível', quota_exhausted: 'Cota esgotada', circuit_open: 'Em recuperação',
  auth_error: 'Falha de autenticação', operational_error: 'Falha operacional', empty: 'Sem resultados' };

let issuedKey;
try {
  const pendingKey = sessionStorage.getItem('fsh-onboarding-key');
  sessionStorage.removeItem('fsh-onboarding-key');
  if (pendingKey) issuedKey = JSON.parse(pendingKey);
} catch { /* The dashboard remains available without session storage. */ }

function status(message) {
  id('accountStatus').textContent = message;
}

async function api(path, body, method = 'GET') {
  const response = await fetch(path, {
    method, cache: 'no-store', headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 401) {
    location.assign('/login');
    throw new Error('Entre na sua conta de projeto.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.issues?.[0]?.message || data.message || 'Não foi possível concluir a solicitação.');
  return data;
}

const SOURCES_PAGE_SIZE = 25;
let sourcesState = { projectId: null, page: 0, total: 0 };

function sourceLink(source) {
  const link = document.createElement('a');
  link.href = source.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = source.title || source.url;
  return link;
}

function sourceMeta(source) {
  const bits = [];
  if (typeof source.quality?.score === 'number') bits.push(`score ${Math.round(source.quality.score)}`);
  if (source.quality?.classification) bits.push(source.quality.classification);
  if (source.lastSeen) bits.push(localDate(source.lastSeen));
  return bits.join(' · ');
}

function sourceRow(source) {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.append(sourceLink(source));
  try {
    const domain = document.createElement('div');
    domain.className = 'help-text';
    domain.textContent = new URL(source.url).hostname;
    cell.append(domain);
  } catch { /* URL inválida: mantém apenas o título */ }
  row.append(cell);
  const score = document.createElement('td');
  const badge = document.createElement('span');
  badge.className = 'badge ' + (source.quality?.classification === 'excellent' ? 'success' : source.quality?.classification === 'relevant' ? '' : 'warning');
  badge.textContent = typeof source.quality?.score === 'number' ? Math.round(source.quality.score) : '—';
  score.append(badge);
  row.append(score);
  const classification = document.createElement('td');
  classification.textContent = source.quality?.classification || '—';
  row.append(classification);
  const seen = document.createElement('td');
  seen.textContent = source.lastSeen ? localDate(source.lastSeen) : '—';
  row.append(seen);
  return row;
}

async function loadSources(projectId, append = false) {
  const summary = id('accountSourcesSummary');
  const recentSummary = id('accountRecentSummary');
  const table = id('accountSourcesTable');
  const recent = id('accountRecentSources');
  const more = id('accountSourcesMore');
  if (!projectId) {
    sourcesState = { projectId: null, page: 0, total: 0 };
    const text = 'Nenhum projeto de descoberta vinculado a esta conta ainda.';
    summary.textContent = text;
    recentSummary.textContent = text;
    table.replaceChildren();
    recent.replaceChildren();
    more.hidden = true;
    return;
  }
  try {
    const page = append ? sourcesState.page + 1 : 1;
    const data = await api(`/api/sources?project=${encodeURIComponent(projectId)}&page=${page}&limit=${SOURCES_PAGE_SIZE}&sort=recent`);
    sourcesState = { projectId, page, total: data.total };
    const text = data.total
      ? `${data.total} ${data.total === 1 ? 'fonte descoberta' : 'fontes descobertas'}`
      : 'Nenhuma fonte descoberta ainda para este projeto.';
    summary.textContent = append ? text : `${text}${data.total ? ' · exibindo as mais recentes' : ''}`;
    recentSummary.textContent = text;
    if (!append) {
      table.replaceChildren();
      recent.replaceChildren();
    }
    if (!data.items.length && !append) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 4;
      cell.textContent = text;
      row.append(cell);
      table.append(row);
    }
    let recentCount = recent.children.length;
    for (const source of data.items) {
      table.append(sourceRow(source));
      if (!append && recentCount < 5) {
        const item = document.createElement('li');
        item.append(sourceLink(source));
        const metaText = sourceMeta(source);
        if (metaText) {
          const meta = document.createElement('span');
          meta.className = 'help-text';
          meta.textContent = ` · ${metaText}`;
          item.append(meta);
        }
        recent.append(item);
        recentCount++;
      }
    }
    more.hidden = sourcesState.page * SOURCES_PAGE_SIZE >= data.total;
  } catch {
    summary.textContent = 'Não foi possível carregar as fontes do projeto.';
    recentSummary.textContent = 'Não foi possível carregar as fontes do projeto.';
    more.hidden = true;
  }
}

async function loadProviders() {
  const summary = id('accountProvidersSummary');
  const list = id('accountSharedProviders');
  list.replaceChildren();
  try {
    const [data, own] = await Promise.all([api('/api/account/shared-providers'), api('/api/account/providers')]);
    const providers = data.providers ?? [];
    summary.textContent = providers.length
      ? `${providers.length} provedores compartilhados disponíveis`
      : 'Nenhum provedor compartilhado disponível no momento.';
    for (const provider of providers) {
      const item = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = providerLabel(provider.name);
      const badge = document.createElement('span');
      badge.className = 'badge ' + (provider.healthy ? 'success' : 'warning');
      badge.textContent = providerStatus[provider.status] ?? provider.status;
      if (provider.quota?.limit !== undefined) {
        const quotaInfo = document.createElement('small');
        quotaInfo.className = 'help-text';
        quotaInfo.textContent = `Cota: ${provider.quota.remaining}/${provider.quota.limit} hoje`;
        item.append(label, badge, quotaInfo);
      } else {
        item.append(label, badge);
      }
      list.append(item);
    }
    renderPersonalProviders(own);
  } catch {
    summary.textContent = 'Não foi possível carregar os provedores da sua conta.';
  }
}

let personalState = { providers: [], modes: {}, preference: 'automatic', canStoreKeys: false };
const editor = id('personalProviderForm');
const selection = id('personalProvider');
const personalInput = id('personalApiKey');

function configureProviderEditor() {
  const name = selection.value;
  const mode = personalState.modes[name];
  const existing = personalState.providers.find(row => row.provider === name);
  id('personalKeyField').hidden = mode === 'none' || !personalState.canStoreKeys;
  id('personalSourceField').hidden = !['rss', 'atom', 'sitemap'].includes(name);
  id('personalProviderHelp').textContent = mode === 'none' ? 'Ativação direta sem chave. O teste consome uma pesquisa.'
    : existing?.hasKey ? 'Deixe a chave em branco para usar a credencial salva no teste. Cada teste consome uma pesquisa.'
      : 'Use uma chave da modalidade gratuita. Cada teste consome uma pesquisa.';
  id('testPersonalProvider').disabled = !name;
  id('savePersonalProvider').disabled = !name;
}

function renderPersonalProviders(own) {
  personalState = own;
  id('providerPreference').value = own.preference;
  const prior = selection.value;
  selection.replaceChildren(...Object.entries(own.modes).filter(([, mode]) => own.canStoreKeys || mode !== 'required')
    .map(([value]) => new Option(providerLabel(value), value)));
  if (Array.from(selection.options).some(option => option.value === prior)) selection.value = prior;
  configureProviderEditor();
  const list = id('personalProviders');
  list.replaceChildren();
  if (!own.providers.length) {
    const item = document.createElement('li');
    item.textContent = 'Você ainda não adicionou um provedor.';
    list.append(item);
  }
  for (const row of own.providers) {
    const item = document.createElement('li');
    const detail = document.createElement('div');
    const daily = row.quota?.daily;
    const title = document.createElement('strong');
    title.textContent = providerLabel(row.provider);
    const note = document.createElement('small');
    note.className = 'help-text';
    note.textContent = [
      row.status === 'untested' ? row.hasKey ? 'Credencial salva, aguardando validação' : 'Aguardando validação'
        : providerStatus[row.status] ?? (row.available ? 'Operacional' : 'Aguardando validação'),
      daily ? `${daily.used} de ${daily.limit ?? 'cota livre'} tentativas hoje` : null,
      daily?.resetAt ? `renova às ${localDate(daily.resetAt)}` : null,
      row.lastSeen ? `última atividade em ${localDate(row.lastSeen)}` : null,
      row.lastError ? `último erro: ${row.lastError}` : null,
    ].filter(Boolean).join(' · ');
    detail.append(title, note);
    const actions = document.createElement('div');
    actions.className = 'hub-actions';
    for (const [action, label] of [['edit', 'Testar ou atualizar'], ['toggle', row.enabled ? 'Desativar' : 'Ativar'], ['remove', 'Remover']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-secondary btn-sm';
      button.textContent = label;
      button.onclick = async () => {
        if (action === 'edit') {
          id('personalProviderEditor').open = true;
          selection.value = row.provider;
          personalInput.value = '';
          configureProviderEditor();
          selection.focus();
          return;
        }
        if (action === 'remove' && !window.confirm('Remover este provedor e a credencial salva?')) return;
        button.disabled = true;
        try {
          renderPersonalProviders(await api('/api/account/providers/' + row.provider,
            action === 'remove' ? { remove: true } : { enabled: !row.enabled }, 'PUT'));
          status('Provedor atualizado.');
        } catch (error) { status(error.message); button.disabled = false; }
      };
      actions.append(button);
    }
    item.append(detail, actions);
    list.append(item);
  }
}

selection.onchange = () => { personalInput.value = ''; configureProviderEditor(); };
id('providerPreference').onchange = async event => {
  try {
    const result = await api('/api/account/provider-preference', { preference: event.target.value }, 'PUT');
    personalState.preference = result.preference;
    status('Preferência de pesquisa salva.');
  } catch (error) { status(error.message); event.target.value = personalState.preference; }
};

editor.onsubmit = async event => {
  event.preventDefault();
  const output = id('personalProviderResult');
  const button = id('savePersonalProvider');
  button.disabled = true;
  try {
    const data = await api('/api/account/providers/' + selection.value, { apiKey: personalInput.value || undefined, enabled: true }, 'PUT');
    personalInput.value = '';
    renderPersonalProviders(data);
    output.textContent = 'Provedor salvo.';
  } catch (error) { output.textContent = error.message; }
  finally { button.disabled = false; }
};

id('testPersonalProvider').onclick = async event => {
  const button = event.target;
  const output = id('personalProviderResult');
  button.disabled = true;
  output.textContent = 'Consultando provedor…';
  try {
    const result = await api('/api/account/providers/' + selection.value + '/test', {
      apiKey: personalInput.value || undefined, sourceUrl: id('personalSourceUrl').value || undefined,
    }, 'POST');
    output.textContent = result.success ? `${result.count} resultados em ${result.latencyMs} ms.`
      : result.reason ?? 'Conexão recebida sem resultados úteis.';
  } catch (error) { output.textContent = error.message; }
  finally { button.disabled = false; }
};

function loadDashboardChart(metrics) {
  const chart = id('accountDailyChart');
  const empty = id('accountDailyEmpty');
  chart.replaceChildren();
  try {
    const daily = (metrics.aggregates?.daily ?? []).slice(-14);
    empty.hidden = daily.length > 0;
    chart.hidden = daily.length === 0;
    const max = Math.max(1, ...daily.map(row => row.searches));
    for (const row of daily) {
      const wrap = document.createElement('div');
      wrap.className = 'account-bar-wrap';
      const bar = document.createElement('div');
      bar.className = 'account-bar';
      bar.style.height = `${Math.max(4, Math.round(row.searches / max * 100))}%`;
      bar.title = `${row.date}: ${row.searches} pesquisas`;
      const count = document.createElement('span');
      count.className = 'account-bar-date';
      count.textContent = row.searches;
      const date = document.createElement('span');
      date.className = 'account-bar-date';
      date.textContent = `${row.date.slice(8, 10)}/${row.date.slice(5, 7)}`;
      wrap.append(bar, count, date);
      chart.append(wrap);
    }
  } catch {
    chart.hidden = true;
    empty.hidden = false;
    empty.textContent = 'Não foi possível carregar o histórico de pesquisas.';
  }
}

const apiBase = location.origin;
id('accountApiUrl').textContent = apiBase + '/api/search';
let accountProject;
let connectionChecked = '';
const queryBody = '{"query":"TypeScript official documentation","options":{"maxResults":5}}';
const webExample = [
  'async function search(base, key) {',
  '  const response = await fetch(base + "/api/search", {',
  '    method: "POST",',
  '    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },',
  '    body: JSON.stringify(' + queryBody + '),',
  '  });',
  '  if (!response.ok) throw new Error("HTTP " + response.status);',
  '  return response.json();',
  '}',
];
const integrationExamples = {
  env: [
    'SEARCH_PROVIDERS_URL=' + apiBase, 'SEARCH_PROVIDERS_API_KEY=SUA_CHAVE', '',
    '# Nomes usados pelo Auto Job e Senha Freeroll Poker',
    'SEARCH_HUB_URL=' + apiBase, 'SEARCH_HUB_API_KEY=SUA_CHAVE',
  ],
  curl: [
    'curl -X POST ' + apiBase + '/api/search \\',
    '  -H "Authorization: Bearer $SEARCH_PROVIDERS_API_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    "  --data '" + queryBody + "'",
  ],
  js: [...webExample, '', 'await search("' + apiBase + '", chaveDoServidor);'],
  ts: webExample.map((line, index) => index === 0 ? 'async function search(base: string, key: string) {' : line)
    .concat(['', 'await search("' + apiBase + '", chaveDoServidor);']),
  node: [...webExample, '', 'const base = process.env.SEARCH_PROVIDERS_URL || "' + apiBase + '";',
    'const key = process.env.SEARCH_PROVIDERS_API_KEY;', 'if (!key) throw new Error("Configure SEARCH_PROVIDERS_API_KEY");',
    'console.log(await search(base, key));'],
  python: ['import json, os', 'from urllib.request import Request, urlopen', '',
    'request = Request("' + apiBase + '/api/search",', '    data=json.dumps(' + queryBody + ').encode(),',
    '    headers={"Authorization": "Bearer " + os.environ["SEARCH_PROVIDERS_API_KEY"],',
    '             "Content-Type": "application/json"}, method="POST")', 'with urlopen(request) as response:', '    print(json.load(response))'],
  csharp: ['using System.Net.Http.Headers;', 'using System.Net.Http.Json;', '', 'using var client = new HttpClient();',
    'var key = Environment.GetEnvironmentVariable("SEARCH_PROVIDERS_API_KEY");',
    'client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", key);',
    'using var response = await client.PostAsJsonAsync("' + apiBase + '/api/search",',
    '    new { query = "TypeScript official documentation", options = new { maxResults = 5 } });',
    'response.EnsureSuccessStatusCode();', 'Console.WriteLine(await response.Content.ReadAsStringAsync());'],
};
const renderExample = () => { id('integrationCode').textContent = integrationExamples[id('integrationLanguage').value].join('\n'); };
id('integrationLanguage').onchange = renderExample;
renderExample();
id('copyIntegration').onclick = async () => {
  try { await navigator.clipboard.writeText(id('integrationCode').textContent); status('Exemplo copiado.'); }
  catch { status('Selecione o exemplo para copiar.'); }
};

async function loadConnectProviders() {
  const projectSelect = id('connectProject');
  const providerSelect = id('connectProvider');
  try {
    const account = await api('/api/account');
    projectSelect.replaceChildren(new Option(account.label, account.id));
    projectSelect.value = account.id;
    const catalog = await api('/api/account/provider-catalog');
    const previous = providerSelect.value;
    const options = catalog.providers.map(row => new Option(providerLabel(row.name), row.name));
    const names = new Map(catalog.providers.map(row => [row.name, row]));
    providerSelect.replaceChildren(new Option('Selecione um provedor', ''), ...options, new Option('Outro provedor', 'other'));
    providerSelect.value = previous && (previous === 'other' || names.has(previous)) ? previous : '';
    const otherName = id('connectOtherName');
    const key = id('connectApiKey');
    const source = id('connectSourceUrl');
    function fields() {
      const other = providerSelect.value === 'other';
      const name = other ? otherName.value.toLowerCase().replace(/[^a-z0-9]/g, '') : providerSelect.value;
      const selected = names.get(name);
      id('connectOtherField').hidden = !other;
      otherName.required = other;
      id('connectKeyField').hidden = selected?.mode !== 'required' && selected?.mode !== 'optional';
      key.required = selected?.mode === 'required';
      id('connectSourceField').hidden = !selected?.requiresSource;
      source.required = Boolean(selected?.requiresSource);
      id('connectProviderHelp').textContent = selected?.requiresAdditionalConfiguration
        ? 'Requer configuração adicional pela administração.'
        : selected?.mode === 'required' ? 'Informe sua API Key para validar o acesso individual.'
          : selected?.mode === 'optional' ? 'A API Key é opcional para a modalidade gratuita.'
            : selected?.requiresSource ? 'Informe a URL pública da fonte. Este provedor dispensa API Key.'
              : selected?.mode === 'none' ? 'Este provedor dispensa API Key na modalidade gratuita.'
                : selected?.sharedStatus === 'cost_blocked' ? 'Bloqueado pela política de custo zero.'
                  : selected ? 'Indisponível para conexão individual.'
                    : other ? 'Informe o nome de um provedor para consultar o suporte à conexão individual.' : '';
    }
    providerSelect.onchange = () => { key.value = ''; source.value = ''; otherName.value = ''; fields(); };
    otherName.oninput = () => { key.value = ''; source.value = ''; fields(); };
    fields();
  } catch (error) { status(error.message); }
}

id('connectProviderForm').onsubmit = async event => {
  event.preventDefault();
  const button = id('connectProviderBtn');
  const output = id('connectProviderResult');
  button.disabled = true;
  output.textContent = 'Conectando provedor…';
  try {
    const provider = id('connectProvider').value;
    const apiKey = id('connectKeyField').hidden ? undefined : id('connectApiKey').value || undefined;
    const sourceUrl = id('connectSourceField').hidden ? undefined : id('connectSourceUrl').value || undefined;
    const providerName = provider === 'other' ? id('connectOtherName').value : undefined;
    const result = await api('/api/account/connect-provider', { provider, providerName, apiKey, sourceUrl }, 'POST');
    output.textContent = result.success
      ? `Conectado e operacional. ${result.test.count} resultados em ${result.test.latencyMs} ms.`
      : [apiKey ? 'Credencial salva' : 'Provedor salvo', providerStatus[result.status], result.test?.reason].filter(Boolean).join(' · ');
    id('connectApiKey').value = '';
    await loadProviders();
    await loadAccount();
  } catch (error) { output.textContent = error.message; }
  finally { button.disabled = false; }
};

function renderIssuedKey(account) {
  const key = issuedKey && issuedKey.account === account ? issuedKey.key : undefined;
  const input = id('newAccountKey');
  const reveal = id('revealAccountKey');
  input.value = key ?? '';
  input.hidden = reveal.hidden = !key;
  id('copyAccountKey').disabled = !key;
  id('onboardingKeyNotice').hidden = !key;
}

id('revealAccountKey').onclick = event => {
  const input = id('newAccountKey');
  const revealed = input.type === 'password';
  input.type = revealed ? 'text' : 'password';
  event.target.textContent = revealed ? 'Ocultar chave' : 'Mostrar chave';
  event.target.setAttribute('aria-pressed', String(revealed));
};

id('copyAccountKey').onclick = async () => {
  try { await navigator.clipboard.writeText(id('newAccountKey').value); status('Chave copiada.'); }
  catch { status('Use Mostrar chave para copiar manualmente.'); }
};

id('copyAccountUrl').onclick = async () => {
  try { await navigator.clipboard.writeText(id('accountApiUrl').textContent); status('URL copiada.'); }
  catch { status('Selecione a URL para copiar.'); }
};

id('rotateAccountKey').onclick = async event => {
  if (!window.confirm('Emitir uma nova chave e invalidar a chave anterior?')) return;
  const button = event.target;
  button.disabled = true;
  try {
    const data = await api('/api/account/key', { replace: true }, 'POST');
    issuedKey = { account: id('accountId').textContent, key: data.apiKey };
    await loadAccount();
  } catch (error) { status(error.message); }
  finally { button.disabled = false; }
};

id('copyIntegration').onclick = async () => {
  try { await navigator.clipboard.writeText(id('integrationCode').textContent); status('Exemplo copiado.'); }
  catch { status('Selecione o exemplo para copiar.'); }
};

id('dashboardSearch').onsubmit = async event => {
  event.preventDefault();
  const button = event.target.querySelector('button');
  const resultStatus = id('dashboardSearchStatus');
  const list = id('dashboardSearchResults');
  const details = id('dashboardSearchDetails');
  const json = id('dashboardSearchJson');
  button.disabled = true;
  resultStatus.textContent = 'Pesquisando…';
  list.replaceChildren();
  details.hidden = true;
  try {
    const response = await api('/api/search', { query: id('dashboardQuery').value, options: { maxResults: 5 } }, 'POST');
    const account = await api('/api/account');
    const execution = response.execution;
    const usage = Object.entries(response.usage ?? {}).filter(([, value]) => typeof value === 'number')
      .map(([key, value]) => key + ' ' + value);
    resultStatus.textContent = [providerLabel(response.provider), response.tookMs + ' ms',
      response.results.length + ' resultados', (execution?.fallbacks ?? 0) + ' fallbacks', '1 pesquisa consumida',
      account.quota.remaining + ' pesquisas restantes', response.fromCache ? 'Resultado do cache' : null, ...usage].filter(Boolean).join(' · ');
    for (const row of response.results) {
      const item = document.createElement('li');
      item.append(sourceLink(row));
      if (row.snippet) {
        const description = document.createElement('p');
        description.className = 'help-text';
        description.textContent = row.snippet;
        item.append(description);
      }
      list.append(item);
    }
    json.textContent = JSON.stringify(response, null, 2);
    details.hidden = false;
    await loadAccount();
  } catch (error) { resultStatus.textContent = error.message; }
  finally { button.disabled = false; }
};

function renderDefinitions(target, rows) {
  target.replaceChildren(...rows.map(([label, value]) => {
    const row = document.createElement('div');
    const title = document.createElement('dt');
    const description = document.createElement('dd');
    title.textContent = label;
    description.textContent = value;
    row.append(title, description);
    return row;
  }));
}

async function loadAccount() {
  const account = await api('/api/account');
  id('accountTitle').textContent = account.label;
  id('accountId').textContent = account.id;
  id('accountSearches').textContent = account.metrics.totalSearches;
  id('accountProducts').textContent = account.metrics.successfulSearches;
  id('accountQuota').textContent = account.quota.remaining;
  id('accountProviders').textContent = account.sharedAvailable;
  const quotaReset = account.quota.resetAt ? new Date(account.quota.resetAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';
  id('accountQuotaReset').textContent = account.quota.remaining > 0 ? `Renova em ${quotaReset}` : `Cota esgotada · Renova em ${quotaReset}`;
  id('accountInfoName').textContent = account.label;
  id('accountInfoId').textContent = account.id;
  id('accountInfoQuota').textContent = account.quota.limit === null || account.quota.limit === undefined
    ? 'Sem limite diário' : `${account.quota.used ?? 0} de ${account.quota.limit} hoje`;
  id('accountInfoReset').textContent = quotaReset;
  const project = account.project;
  accountProject = project;
  const { metrics, history: searches = [], sources } = account;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const todaySearches = metrics.aggregates?.daily?.find(row => row.date === today)?.searches ?? 0;
  const successRate = metrics.totalSearches ? Math.round(metrics.successfulSearches / metrics.totalSearches * 100) + '%' : '—';
  renderDefinitions(id('accountActivity'), [
    ['Pesquisas hoje', todaySearches], ['Sem resultados', metrics.emptySearches], ['Falhas', metrics.failedSearches],
    ['Taxa com resultados', successRate], ['Provedores utilizados', Object.keys(metrics.providerBreakdown ?? {}).map(providerLabel).join(', ') || 'Sem registro'],
    ['Provedores compartilhados operacionais', account.sharedAvailable], ['Provedores próprios ativos', account.personalActive],
    ['Fontes descobertas', sources?.total ?? 0], ['Fontes válidas', sources?.valid ?? 0], ['Última pesquisa', dateOrEmpty(searches[0]?.timestamp)],
    ['Última descoberta', dateOrEmpty(sources?.lastDiscovery)], ['Próxima descoberta', project?.nextRun ? localDate(project.nextRun) : 'Manual ou pausada'],
    ['Latência média', metrics.totalSearches ? Math.round(metrics.averageLatencyMs) + ' ms' : '—'],
    ['Fallbacks', metrics.fallbacks], ['Custo registrado', account.cost ?? 'Sem valor informado'],
  ]);
  const historyList = id('accountHistory');
  historyList.replaceChildren();
  for (const row of searches.length ? searches : [{ query: 'Sem pesquisas registradas' }]) {
    const item = document.createElement('li');
    item.textContent = [row.query, row.provider && providerLabel(row.provider), row.timestamp && localDate(row.timestamp),
      typeof row.results === 'number' && row.results + ' resultados'].filter(Boolean).join(' · ');
    historyList.append(item);
  }
  if (account.hasKey) {
    id('accountApiKey').textContent = account.keyHint ?? 'fsh_••••••••';
    id('accountKeyCreated').textContent = dateOrEmpty(account.keyCreatedAt);
    id('accountKeyLastUsed').textContent = dateOrEmpty(account.external?.at);
  } else {
    id('accountApiKey').textContent = 'Chave não gerada';
    id('accountKeyCreated').textContent = '—';
    id('accountKeyLastUsed').textContent = '—';
  }
  renderIssuedKey(account.id);
  id('accountInfoStatus').textContent = !project ? 'Sem projeto de descoberta' : project.paused ? 'Descoberta pausada' : 'Descoberta ativa';
  id('accountRun').disabled = !project || project.paused;
  loadDashboardChart(metrics);
  await Promise.all([loadSources(project?.id), loadProviders(), loadConnectProviders()]);
  if (!project) return;
  for (const field of lists) projectForm.elements[field].value = project[field]?.join(', ') ?? '';
  for (const dimension of Object.keys(dimensions)) {
    projectForm.elements['weight-' + dimension].value = project.qualityWeights?.[dimension] ?? '';
  }
  for (const field of ['sourceTypes', 'topic', 'intervalMinutes', 'monitorMinutes', 'minQuality', 'maxResults', 'webhookUrl']) {
    projectForm.elements[field].value = field === 'sourceTypes' ? project[field]?.join(', ') ?? '' : project[field] ?? '';
  }
  const [seed] = project.seeds;
  projectForm.elements.seed.value = seed ? seed.type + ' ' + seed.url : '';
  projectForm.elements.adaptiveSchedule.checked = Boolean(project.adaptiveSchedule);
  projectForm.elements.paused.checked = Boolean(project.paused);
  id('projectSchedule').textContent = project.nextRun ? 'Próxima execução ' + localDate(project.nextRun) : 'Execução manual ou pausada';
}

const viewTitles = { dashboard: 'Dashboard', sources: 'Fontes', discovery: 'Descoberta', providers: 'Provedores', connect: 'Conectar API Key', account: 'Minha conta' };
const accountNavigation = [...document.querySelectorAll('.account-nav .nav-item')];
const smallScreen = matchMedia('(max-width: 1024px)');
function toggleAccountNavigation(open, restoreFocus = false) {
  id('accountSidebar').classList.toggle('open', open);
  id('accountMenuToggle').setAttribute('aria-expanded', String(open));
  id('accountBackdrop').hidden = !open;
  id('accountMain').inert = open;
  if (open) id('accountMenuClose').focus();
  else if (restoreFocus) id('accountMenuToggle').focus();
}

function showView(name) {
  document.querySelectorAll('.account-main .view').forEach(view => view.classList.toggle('active', view.id === 'view-' + name));
  for (const item of accountNavigation) {
    const current = item.dataset.nav === name;
    item.classList.toggle('active', current);
    if (current) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  id('accountPageTitle').textContent = viewTitles[name] ?? 'Dashboard';
  toggleAccountNavigation(false);
  window.scrollTo(0, 0);
}

function openAccountView(name) {
  const link = accountNavigation.find(item => item.dataset.nav === name);
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  showView(name);
  id('accountPageTitle').focus({ preventScroll: true });
}

function showLinkedAccountView() {
  showView(accountNavigation.find(link => link.hash === location.hash)?.dataset.nav ?? 'dashboard');
}

for (const link of accountNavigation) {
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openAccountView(link.dataset.nav);
  });
}

for (const button of document.querySelectorAll('[data-goto]')) {
  button.addEventListener('click', () => openAccountView(button.dataset.goto));
}

document.querySelector('.skip-link').onclick = event => {
  event.preventDefault();
  id('accountPageTitle').focus();
};

id('accountMenuToggle').onclick = () => toggleAccountNavigation(true);
id('accountMenuClose').onclick = id('accountBackdrop').onclick = () => toggleAccountNavigation(false, true);
smallScreen.addEventListener('change', () => toggleAccountNavigation(false));
window.addEventListener('hashchange', showLinkedAccountView);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && id('accountSidebar').classList.contains('open')) toggleAccountNavigation(false, true);
});
showLinkedAccountView();
id('accountSourcesMore').addEventListener('click', () => { void loadSources(sourcesState.projectId, true); });

id('accountLogout').onclick = async () => {
  try {
    await api('/api/admin/logout', undefined, 'POST');
    issuedKey = undefined;
    renderIssuedKey();
    location.assign('/login');
  } catch (error) { status(error.message); }
};

projectForm.onsubmit = async event => {
  event.preventDefault();
  const button = projectForm.querySelector('[type=submit]');
  button.disabled = true;
  try {
    const fields = new FormData(projectForm);
    const get = name => String(fields.get(name) ?? '').trim();
    const values = Object.fromEntries(lists.map(field => [field, toList(get(field))]));
    const qualityWeights = Object.fromEntries(Object.keys(dimensions).flatMap(dimension => {
      const weight = get('weight-' + dimension);
      return weight ? [[dimension, Number(weight)]] : [];
    }));
    const [type, url] = get('seed').split(/\s+/, 2);
    const seed = type ? [{ type, url }] : [];
    const initialSeed = accountProject?.seeds?.[0];
    const seeds = initialSeed && initialSeed.type === type && initialSeed.url === url ? accountProject.seeds : seed;
    await api('/api/account/project', {
      ...values, topic: get('topic'), autoQueries: true, paused: fields.has('paused'), adaptiveSchedule: fields.has('adaptiveSchedule'), qualityWeights,
      sourceTypes: get('sourceTypes') ? toList(get('sourceTypes')) : undefined, seeds,
      intervalMinutes: Number(get('intervalMinutes')) || null, monitorMinutes: Number(get('monitorMinutes')) || undefined,
      minQuality: Number(get('minQuality')), maxResults: Number(get('maxResults')) || 10, webhookUrl: get('webhookUrl') || undefined,
    }, 'PUT');
    await loadAccount();
    status('Configuração de descoberta salva.');
  } catch (error) { status(error.message); }
  finally { button.disabled = false; }
};

id('accountRun').onclick = async () => {
  id('accountRun').disabled = true;
  status('Descoberta em execução…');
  try {
    const run = await api('/api/discovery/run', {}, 'POST');
    await loadAccount();
    status(run.added + ' fontes novas foram registradas.');
  } catch (error) {
    status(error.message);
    id('accountRun').disabled = false;
  }
};

void loadAccount().catch(error => status(error.message));
