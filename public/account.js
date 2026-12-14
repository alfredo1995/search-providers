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
const shortDate = value => value ? new Date(value).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';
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
const providerStatus = {
  available: 'Operacional', untested: 'A validar', stale: 'Validação antiga', disabled: 'Desativado',
  unconfigured: 'Sem configuração', unimplemented: 'Pendente de integração',
  cost_blocked: 'Bloqueado por custo', temporary_error: 'Temporariamente indisponível',
  quota_exhausted: 'Cota esgotada', circuit_open: 'Em recuperação',
  auth_error: 'Falha de autenticação', operational_error: 'Falha operacional', empty: 'Sem resultados',
};
const classificationLabels = {
  excellent: 'Excelente', relevant: 'Relevante', potential: 'Potencial', low: 'Baixa relevância', unproductive: 'Improdutiva',
};
const availabilityLabels = {
  available: 'Disponível', unavailable: 'Indisponível', stale: 'Desatualizada', unchecked: 'Não verificada',
};
const searchStatusLabels = { success: 'Sucesso', empty: 'Sem resultados', error: 'Erro' };
const fmt = value => value == null ? '—' : new Intl.NumberFormat('pt-BR').format(value);

let issuedKey;
try {
  const pendingKey = sessionStorage.getItem('fsh-onboarding-key');
  sessionStorage.removeItem('fsh-onboarding-key');
  if (pendingKey) issuedKey = JSON.parse(pendingKey);
} catch { /* The dashboard remains available without session storage. */ }

let accountProject;
let accountData;
let providerCatalog = [];
let catalogModes = {};
let allSources = [];
let allSearches = [];
let sharedProviders = [];
let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dashPeriod = { value: 'today' };
const sourcesState = { tab: 'fontes', page: 1, total: 0, historyPage: 1, PAGE_SIZE: 25, HISTORY_SIZE: 5 };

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

function sourceLink(source) {
  const link = document.createElement('a');
  link.href = source.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = source.title || source.url;
  return link;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

/* ---------- Preferência de pesquisa (seletor acessível) ---------- */

const preferenceOptions = [
  ['automatic', 'Automático', 'O Hub escolhe a melhor ordem conforme disponibilidade, cotas e latência. Recomendado.'],
  ['prefer_personal', 'Priorizar meus provedores', 'Suas chaves e provedores cadastrados tentam primeiro; os compartilhados entram como reserva.'],
  ['prefer_shared', 'Priorizar provedores compartilhados', 'Os provedores do Hub tentam primeiro; os seus entram como reserva.'],
  ['personal_only', 'Utilizar somente meus provedores', 'Apenas provedores cadastrados por você podem atender as pesquisas.'],
];

let prefOutsideBound = false;
function renderPreferenceSelect(current) {
  const container = id('providerPreference');
  const selected = preferenceOptions.find(([value]) => value === current) ?? preferenceOptions[0];
  container.innerHTML =
    '<button type="button" class="pref-select-trigger" aria-haspopup="listbox" aria-expanded="false">' +
      '<span class="pref-select-value"><strong>' + esc(selected[1]) + '</strong><small>' + esc(selected[2]) + '</small></span>' +
      '<svg class="pref-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>' +
    '<ul class="pref-select-menu" role="listbox" aria-label="Preferência de pesquisa">' +
      preferenceOptions.map(([value, title, description]) =>
        '<li role="option" tabindex="-1" data-value="' + value + '" aria-selected="' + (value === selected[0]) + '">' +
          '<strong>' + esc(title) + '</strong><small>' + esc(description) + '</small></li>').join('') + '</ul>';
  const trigger = container.querySelector('.pref-select-trigger');
  const menu = container.querySelector('.pref-select-menu');
  const setOpen = open => {
    container.classList.toggle('open', open);
    trigger.setAttribute('aria-expanded', String(open));
  };
  trigger.onclick = () => setOpen(!container.classList.contains('open'));
  menu.onkeydown = event => {
    const options = [...menu.querySelectorAll('[role="option"]')];
    const index = options.indexOf(document.activeElement);
    if (event.key === 'Escape') { setOpen(false); trigger.focus(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = options[(index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length];
      next.focus();
    }
    if (event.key === 'Enter' && document.activeElement.dataset?.value) select(document.activeElement.dataset.value);
  };
  const select = async value => {
    const option = preferenceOptions.find(([key]) => key === value);
    if (!option) return;
    trigger.querySelector('strong').textContent = option[1];
    trigger.querySelector('small').textContent = option[2];
    menu.querySelectorAll('[role="option"]').forEach(item => item.setAttribute('aria-selected', String(item.dataset.value === value)));
    setOpen(false);
    trigger.focus();
    try {
      const result = await api('/api/account/provider-preference', { preference: value }, 'PUT');
      if (accountData?.personal) accountData.personal.preference = result.preference;
      status('Preferência de pesquisa salva.');
    } catch (error) {
      status(error.message);
      renderPreferenceSelect(accountData?.personal?.preference ?? 'automatic');
    }
  };
  menu.onclick = event => {
    const option = event.target.closest('[role="option"]');
    if (option) void select(option.dataset.value);
  };
  if (!prefOutsideBound) {
    prefOutsideBound = true;
    document.addEventListener('click', event => {
      const open = document.querySelector('.pref-select.open');
      if (open && !open.contains(event.target)) open.classList.remove('open');
    });
  }
}

/* ---------- Provedores ---------- */

let personalState = { providers: [], modes: {}, preference: 'automatic', canStoreKeys: false };
const editor = id('personalProviderEditor');
const selection = id('personalProvider');
const personalInput = id('personalApiKey');

function modeFor(name) {
  return catalogModes[name] ?? personalState.modes[name];
}

function isCustomSelection(select) {
  return select.value === 'other' || Boolean(personalState.providers.find(row => row.provider === select.value)?.custom);
}

function customPayload(prefix) {
  const num = name => {
    const raw = id(prefix + 'Custom' + name).value.trim();
    return raw ? Number(raw) : undefined;
  };
  return {
    label: id(prefix + 'CustomName').value.trim() || undefined,
    baseUrl: id(prefix + 'CustomBaseUrl').value.trim(),
    integration: id(prefix + 'CustomIntegration').value,
    authMethod: id(prefix + 'CustomAuth').value,
    dailyLimit: num('Daily'),
    monthlyLimit: num('Monthly'),
    notes: id(prefix + 'CustomNotes').value.trim() || undefined,
  };
}

function customSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function configureProviderFields(prefix) {
  const select = id(prefix + 'Provider');
  const mode = select.value === 'other' ? undefined : modeFor(select.value);
  const existing = personalState.providers.find(row => row.provider === select.value);
  const custom = select.value === 'other' || Boolean(existing?.custom);
  const fields = id(prefix + 'CustomFields');
  if (fields) fields.hidden = !custom;
  const keyField = id(prefix + 'KeyField');
  if (keyField) keyField.hidden = custom ? false : (mode === 'none' || !personalState.canStoreKeys);
  const sourceField = id(prefix + 'SourceField');
  if (sourceField) sourceField.hidden = custom || !['rss', 'atom', 'sitemap'].includes(select.value);
  const help = id(prefix === 'personal' ? 'personalProviderHelp' : 'connectProviderHelp');
  if (help) {
    help.textContent = custom
      ? 'Provedores sem adaptador ficam pendentes de integração até a validação. O endpoint precisa ser HTTPS público.'
      : mode === 'none' ? 'Ativação direta sem chave. O teste consome uma pesquisa.'
        : existing?.hasKey ? 'Deixe a chave em branco para usar a credencial salva no teste. Cada teste consome uma pesquisa.'
          : 'Use uma chave da modalidade gratuita. Cada teste consome uma pesquisa.';
  }
  const testButton = id(prefix === 'personal' ? 'testPersonalProvider' : 'testConnectProvider');
  if (testButton) testButton.disabled = !select.value;
}

function fillCustomFields(prefix, custom) {
  if (!custom) return;
  id(prefix + 'CustomName').value = custom.label ?? '';
  id(prefix + 'CustomBaseUrl').value = custom.baseUrl ?? '';
  id(prefix + 'CustomIntegration').value = custom.integration ?? 'rest';
  id(prefix + 'CustomAuth').value = custom.authMethod ?? 'bearer';
  id(prefix + 'CustomDaily').value = custom.dailyLimit ?? '';
  id(prefix + 'CustomMonthly').value = custom.monthlyLimit ?? '';
  id(prefix + 'CustomNotes').value = custom.notes ?? '';
}

function readProviderPayload(prefix) {
  const select = id(prefix + 'Provider');
  const apiKey = id(prefix + 'ApiKey') ? id(prefix + 'ApiKey').value.trim() : '';
  const sourceUrl = id(prefix + 'SourceUrl') ? id(prefix + 'SourceUrl').value.trim() : '';
  const existing = personalState.providers.find(row => row.provider === select.value);
  if (select.value === 'other' || existing?.custom) {
    const name = select.value === 'other' ? customSlug(id(prefix + 'CustomName').value) : select.value;
    if (!name) throw new Error('Informe o nome do provedor.');
    return {
      provider: name,
      body: {
        ...(apiKey ? { apiKey } : {}), enabled: true,
        custom: customPayload(prefix),
      },
    };
  }
  const mode = modeFor(select.value);
  if (mode === 'required' && !apiKey && !existing?.hasKey) {
    throw new Error('Este provedor requer uma API Key.');
  }
  return {
    provider: select.value,
    body: { ...(apiKey && mode !== 'none' ? { apiKey } : {}), enabled: true },
    test: { apiKey: apiKey || undefined, sourceUrl: sourceUrl || undefined },
  };
}

async function saveProviderEntry(prefix, output) {
  const { provider, body } = readProviderPayload(prefix);
  const data = await api('/api/account/providers/' + provider, body, 'PUT');
  renderPersonalProviders(data);
  if (output) output.textContent = body.custom ? 'Provedor registrado como pendente de integração.' : 'Provedor salvo.';
  return data;
}

async function testProviderEntry(prefix, output) {
  const select = id(prefix + 'Provider');
  if (!select.value) throw new Error('Selecione um provedor.');
  const existing = personalState.providers.find(row => row.provider === select.value);
  let provider = select.value;
  let test;
  if (select.value === 'other') {
    throw new Error('Salve o provedor personalizado antes de testar a conexão.');
  }
  if (existing?.custom) {
    provider = select.value;
    test = {};
  } else {
    test = readProviderPayload(prefix).test ?? {};
  }
  return api('/api/account/providers/' + provider + '/test', test, 'POST');
}

function renderPersonalProviders(own) {
  personalState = own;
  renderPreferenceSelect(own.preference ?? 'automatic');
  const prior = selection.value;
  selection.replaceChildren(new Option('Selecione um provedor', ''),
    ...Object.entries(own.modes).filter(([, mode]) => own.canStoreKeys || mode !== 'required')
      .map(([value]) => new Option(providerLabel(value), value)),
    new Option('Outro provedor', 'other'));
  const existingNames = new Set(own.providers.map(row => row.provider));
  for (const row of own.providers) {
    if (row.custom && !Object.hasOwn(personalState.modes, row.provider)) {
      selection.append(new Option(row.custom.label ?? providerLabel(row.provider), row.provider));
    }
  }
  if (Array.from(selection.options).some(option => option.value === prior)) selection.value = prior;
  configureProviderFields('personal');
  const list = id('personalProviders');
  list.replaceChildren();
  if (!own.providers.length) {
    const item = document.createElement('li');
    item.className = 'help-text';
    item.textContent = 'Nenhum provedor próprio cadastrado. Use "Adicionar provedor" para conectar uma chave sua.';
    list.append(item);
  }
  for (const row of own.providers) {
    const item = document.createElement('li');
    const detail = document.createElement('div');
    const daily = row.quota?.daily;
    const title = document.createElement('strong');
    title.textContent = row.custom?.label ?? providerLabel(row.provider);
    const note = document.createElement('small');
    note.className = 'help-text';
    note.textContent = [
      row.custom ? 'Integração pendente' : row.status === 'untested' ? row.hasKey ? 'Credencial salva, aguardando validação' : 'Aguardando validação'
        : providerStatus[row.status] ?? (row.available ? 'Operacional' : 'Aguardando validação'),
      row.custom?.baseUrl ? row.custom.baseUrl : null,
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
          editor.open = true;
          selection.value = row.provider;
          personalInput.value = '';
          fillCustomFields('personal', row.custom);
          configureProviderFields('personal');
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

selection.onchange = () => { personalInput.value = ''; configureProviderFields('personal'); };
id('openPersonalProviderEditor').onclick = () => { editor.open = true; selection.focus(); };

id('personalProviderForm').onsubmit = async event => {
  event.preventDefault();
  const output = id('personalProviderResult');
  const button = id('savePersonalProvider');
  button.disabled = true;
  try {
    await saveProviderEntry('personal', output);
    personalInput.value = '';
  } catch (error) { output.textContent = error.message; }
  finally { button.disabled = false; }
};

id('testPersonalProvider').onclick = async event => {
  const button = event.target;
  const output = id('personalProviderResult');
  button.disabled = true;
  output.textContent = 'Consultando provedor…';
  try {
    const result = await testProviderEntry('personal');
    output.textContent = result.success ? `${result.count} resultados em ${result.latencyMs} ms.`
      : result.reason ?? 'Conexão recebida sem resultados úteis.';
  } catch (error) { output.textContent = error.message; }
  finally { button.disabled = false; }
};

/* ---------- Conectar API Key (mesma lógica centralizada) ---------- */

const connectSelect = id('connectProvider');

function renderConnectProviders() {
  const previous = connectSelect.value;
  const options = providerCatalog.filter(row => row.mode !== 'unsupported')
    .map(row => new Option(providerLabel(row.name), row.name));
  connectSelect.replaceChildren(new Option('Selecione um provedor', ''), ...options, new Option('Outro provedor', 'other'));
  if (previous && (previous === 'other' || providerCatalog.some(row => row.name === previous))) connectSelect.value = previous;
  id('connectProjectName').textContent = accountProject?.label ?? accountData?.label ?? '—';
  configureProviderFields('connect');
}

connectSelect.onchange = () => {
  id('connectApiKey').value = '';
  id('connectSourceUrl').value = '';
  configureProviderFields('connect');
};
for (const field of ['connectCustomName', 'connectCustomBaseUrl', 'connectCustomIntegration', 'connectCustomAuth',
  'connectCustomDaily', 'connectCustomMonthly', 'connectCustomNotes']) {
  id(field).addEventListener('input', () => configureProviderFields('connect'));
}
id('toggleConnectKey').onclick = event => {
  const input = id('connectApiKey');
  const revealed = input.type === 'password';
  input.type = revealed ? 'text' : 'password';
  event.target.textContent = revealed ? 'Mostrar' : 'Ocultar';
  event.target.setAttribute('aria-pressed', String(revealed));
};

async function loadConnectProviders() {
  try {
    const catalog = await api('/api/account/provider-catalog');
    providerCatalog = catalog.providers ?? [];
    catalogModes = Object.fromEntries(providerCatalog.map(row => [row.name, row.mode]));
    renderConnectProviders();
  } catch (error) { status(error.message); }
}

id('connectProviderForm').onsubmit = async event => {
  event.preventDefault();
  const button = id('connectProviderBtn');
  const output = id('connectProviderResult');
  button.disabled = true;
  output.textContent = 'Salvando provedor…';
  try {
    const data = await saveProviderEntry('connect', output);
    id('connectApiKey').value = '';
    await loadProviders();
    await loadAccount();
  } catch (error) { output.textContent = error.message; }
  finally { button.disabled = false; }
};

id('testConnectProvider').onclick = async event => {
  const button = event.target;
  const output = id('connectProviderResult');
  button.disabled = true;
  output.textContent = 'Testando conexão…';
  try {
    const result = await testProviderEntry('connect');
    output.textContent = result.success ? `Conexão validada: ${result.count} resultados em ${result.latencyMs} ms.`
      : result.reason ?? 'Conexão recebida sem resultados úteis.';
  } catch (error) { output.textContent = error.message; }
  finally { button.disabled = false; }
};

async function loadProviders() {
  const summary = id('accountProvidersSummary');
  const list = id('accountSharedProviders');
  list.replaceChildren();
  try {
    const [data, own] = await Promise.all([api('/api/account/shared-providers'), api('/api/account/providers')]);
    const providers = data.providers ?? [];
    sharedProviders = providers;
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
    renderSearchProviders();
  } catch {
    summary.textContent = 'Não foi possível carregar os provedores da sua conta.';
  }
}

/* ---------- Pesquisar ---------- */

function renderSearchProviders() {
  const select = id('accountSearchProvider');
  const current = select.value;
  const shared = sharedProviders.filter(row => row.eligible && !['quota_exhausted', 'circuit_open'].includes(row.status));
  const personal = (personalState.providers ?? []).filter(row => row.enabled && row.available !== false);
  select.innerHTML = '<option value="auto">Automático (com fallback)</option>' +
    shared.map(row => '<option value="' + esc(row.name) + '"' +
      (['quota_exhausted', 'circuit_open'].includes(row.status) ? ' disabled' : '') + '>' +
      esc(providerLabel(row.name) + ' · compartilhado · ' + (providerStatus[row.status] ?? row.status)) + '</option>').join('') +
    personal.map(row => '<option value="personal:' + esc(row.provider) + '">' +
      esc((row.custom?.label ?? providerLabel(row.provider)) + ' · meu provedor') + '</option>').join('');
  if ([...select.options].some(option => option.value === current && !option.disabled)) select.value = current;
}

function searchTrace(run) {
  if (!run) return '';
  if (run.fromCache) return '<li class="trace-item trace-cache"><span class="trace-dot"></span><span>Resposta servida do cache.</span></li>';
  const tone = { success: 'ok', empty: 'warn', error: 'fail', skipped: 'skip' };
  return (run.attempts ?? []).map(attempt => '<li class="trace-item trace-' + (tone[attempt.status] ?? 'skip') + '">' +
    '<span class="trace-dot"></span><span><strong>' + esc(providerLabel(attempt.provider)) + '</strong> ' +
    '<span class="badge ' + (attempt.status === 'success' ? 'success' : attempt.status === 'error' ? 'danger' : 'neutral') + '">' +
    esc(searchStatusLabels[attempt.status] ?? attempt.status) + '</span>' +
    (attempt.latencyMs == null ? '' : ' <small>' + attempt.latencyMs + ' ms</small>') +
    (attempt.reason ? ' <small>' + esc(attempt.reason) + '</small>' : '') + '</span></li>').join('');
}

id('accountSearchForm').onsubmit = async event => {
  event.preventDefault();
  const button = id('accountSearchBtn');
  if (button.disabled) return;
  button.disabled = true;
  const original = button.textContent;
  button.textContent = 'Pesquisando…';
  id('accountSearchError').hidden = true;
  id('accountResultsCard').hidden = true;
  const provider = id('accountSearchProvider').value;
  const options = {
    provider: provider === 'auto' ? undefined : provider.startsWith('personal:') ? provider.split(':').pop() : provider,
    maxResults: Number(id('accountSearchMaxResults').value) || 10,
    language: id('accountSearchLanguage').value || undefined,
    region: id('accountSearchRegion').value || undefined,
    safeSearch: id('accountSearchSafeSearch').value === 'true',
    timeRange: id('accountSearchTimeRange').value,
  };
  const personalOnly = provider.startsWith('personal:');
  try {
    const response = await api('/api/search', {
      query: id('accountSearchQuery').value,
      options: { ...options, ...(personalOnly ? { provider: options.provider } : {}) },
    }, 'POST');
    id('accountResultsCard').hidden = false;
    id('accountFallbackSequence').hidden = !(response.execution && !response.fromCache);
    id('accountResultProvider').textContent = (response.provider ? providerLabel(response.provider) : '—') + (response.fromCache ? ' · cache' : '');
    id('accountResultTookMs').textContent = response.tookMs ?? '—';
    id('accountResultTotal').textContent = (response.execution?.beforeDeduplication ?? response.results.length) + ' recebidos → ' + response.results.length + ' após deduplicação';
    id('accountResultFallbacks').textContent = (response.execution?.fallbacks ?? 0) + ' fallbacks';
    id('accountFallbackSteps').innerHTML = '<ol class="trace-timeline">' + searchTrace(response.execution) + '</ol>';
    id('accountResultsList').innerHTML = response.results.map(result => {
      let host = '';
      try { host = new URL(result.url).hostname.replace(/^www\./, ''); } catch { /* exibe sem domínio */ }
      return '<article class="result-item"><div class="result-head"><h4>' +
        (function () { try { return '<a href="' + esc(result.url) + '" target="_blank" rel="noopener noreferrer">' + esc(result.title) + '</a>'; }
          catch { return esc(result.title); } })() + '</h4>' +
        (host ? '<span class="result-domain">' + esc(host) + '</span>' : '') + '</div>' +
        '<p class="result-snippet">' + esc(window.fshCleanSnippet(result.snippet, result.title)) + '</p>' +
        '<div class="result-meta"><span>' + esc(providerLabel(result.provider ?? response.provider)) + '</span>' +
        (result.source ? '<span>' + esc(result.source) + '</span>' : '') + '</div></article>';
    }).join('') || '<p class="empty-state">Nenhum resultado para esta consulta.</p>';
    id('accountSearchJson').textContent = JSON.stringify(response, null, 2);
    const account = await api('/api/account').catch(() => null);
    if (account) {
      accountData = account;
      id('accountResultQuota').textContent = account.quota.remaining + ' pesquisas restantes hoje';
      renderQuota(account.quota);
    }
  } catch (error) {
    id('accountSearchError').hidden = false;
    id('accountSearchError').innerHTML = '<p>' + esc(error.message) + '</p>';
  } finally {
    button.textContent = original;
    button.disabled = false;
  }
};

/* ---------- Fontes (abas, filtros, paginação) ---------- */

const classificationOptions = Object.entries(classificationLabels);
const availabilityOptions = Object.entries(availabilityLabels);

const knownSourceProviders = new Set();

function fillSourcesFilters() {
  const statusSelect = document.querySelector('#sourcesFilterForm [name="status"]');
  const classSelect = document.querySelector('#sourcesFilterForm [name="classification"]');
  statusSelect.innerHTML = '<option value="">Todos os status</option>' +
    availabilityOptions.map(([value, label]) => '<option value="' + value + '">' + label + '</option>').join('');
  classSelect.innerHTML = '<option value="">Todas as classificações</option>' +
    classificationOptions.map(([value, label]) => '<option value="' + value + '">' + label + '</option>').join('');
  const providerSelect = document.querySelector('#sourcesFilterForm [name="provider"]');
  const currentProvider = providerSelect.value;
  const providers = [...knownSourceProviders].sort();
  providerSelect.innerHTML = '<option value="">Todos os provedores</option>' +
    providers.map(name => '<option value="' + esc(name) + '">' + esc(providerLabel(name)) + '</option>').join('');
  if (providers.includes(currentProvider)) providerSelect.value = currentProvider;
}

function sourceStatusBadge(source) {
  const availability = source.availability ?? 'unchecked';
  const cls = availability === 'available' ? 'success' : availability === 'unchecked' ? 'neutral' : 'warning';
  return '<span class="badge ' + cls + '">' + esc(availabilityLabels[availability] ?? availability) + '</span>';
}

function renderSourcesTable() {
  const tbody = id('accountSourcesTable');
  tbody.innerHTML = allSources.map(source => {
    const score = typeof source.quality?.score === 'number' ? Math.round(source.quality.score) : null;
    const classification = source.quality?.classification;
    return '<tr><td><strong>' +
      (function () { try { return '<a href="' + esc(source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(source.title || source.url) + '</a>'; }
        catch { return esc(source.title || source.url); } })() + '</strong>' +
      '<small>' + esc(source.url) + '</small></td>' +
      '<td>' + (score == null ? '—' : '<span class="badge">' + score + '</span>') + '</td>' +
      '<td>' + esc(classification ? classificationLabels[classification] ?? classification : '—') + '</td>' +
      '<td>' + sourceStatusBadge(source) + (source.monitoringError ? '<small>' + esc(source.monitoringError) + '</small>' : '') + '</td>' +
      '<td>' + esc(source.lastChecked ? localDate(source.lastChecked) : 'Sem registro') +
      (source.lastSeen ? '<small>Detectada ' + esc(localDate(source.lastSeen)) + '</small>' : '') + '</td></tr>';
  }).join('') || '<tr><td colspan="5" class="empty-state">Nenhuma fonte encontrada para os filtros.</td></tr>';
}

function renderSourcesPager() {
  const last = Math.max(1, Math.ceil(sourcesState.total / sourcesState.PAGE_SIZE));
  id('sourcesPager').innerHTML =
    '<span class="help-text">' + sourcesState.total + ' ' + (sourcesState.total === 1 ? 'fonte' : 'fontes') +
    ' · página ' + sourcesState.page + ' de ' + last + '</span>' +
    '<button type="button" class="btn btn-secondary btn-sm" data-page="-1"' + (sourcesState.page <= 1 ? ' disabled' : '') + '>Anterior</button>' +
    '<button type="button" class="btn btn-secondary btn-sm" data-page="1"' + (sourcesState.page >= last ? ' disabled' : '') + '>Próxima</button>';
}

async function loadSources() {
  const projectId = accountProject?.id;
  const filters = Object.fromEntries(new FormData(id('sourcesFilterForm')).entries());
  const params = new URLSearchParams({ page: String(sourcesState.page), limit: String(sourcesState.PAGE_SIZE) });
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  try {
    const data = projectId
      ? await api('/api/sources?' + params.toString())
      : { items: [], total: 0 };
    allSources = data.items ?? [];
    for (const row of allSources) if (row.provider) knownSourceProviders.add(row.provider);
    fillSourcesFilters();
    sourcesState.total = data.total ?? 0;
    renderSourcesTable();
    renderSourcesPager();
    id('sourcesFilterCount').textContent = sourcesState.total + ' ' + (sourcesState.total === 1 ? 'resultado' : 'resultados') + ' para os filtros aplicados.';
  } catch (error) {
    id('accountSourcesTable').innerHTML = '<tr><td colspan="5" class="empty-state">' + esc(error.message) + '</td></tr>';
    id('sourcesPager').innerHTML = '';
  }
}

id('sourcesFilterForm').onsubmit = event => {
  event.preventDefault();
  sourcesState.page = 1;
  void loadSources();
};
id('sourcesPager').onclick = event => {
  const button = event.target.closest('[data-page]');
  if (!button || button.disabled) return;
  sourcesState.page += Number(button.dataset.page);
  void loadSources();
};

/* ---------- Últimas pesquisas (aba) ---------- */

function filteredSearches() {
  const filters = new FormData(id('historyFilterForm'));
  const q = String(filters.get('q') ?? '').toLowerCase();
  const statusFilter = String(filters.get('status') ?? '');
  const providerFilter = String(filters.get('provider') ?? '');
  return allSearches.filter(row => {
    if (q && !String(row.query ?? '').toLowerCase().includes(q)) return false;
    if (statusFilter && row.status !== statusFilter) return false;
    if (providerFilter && row.provider !== providerFilter) return false;
    return true;
  });
}

function fillHistoryProviderOptions() {
  const select = document.querySelector('#historyFilterForm [name="provider"]');
  if (!select) return;
  const current = select.value;
  const providers = [...new Set(allSearches.map(row => row.provider).filter(Boolean))].sort();
  select.innerHTML = '<option value="">Todos</option>' +
    providers.map(name => '<option value="' + esc(name) + '">' + esc(providerLabel(name)) + '</option>').join('');
  if (providers.includes(current)) select.value = current;
}

id('historyFilterForm').onsubmit = event => {
  event.preventDefault();
  sourcesState.historyPage = 1;
  renderHistory();
};

function renderHistory() {
  const rows = filteredSearches();
  const last = Math.max(1, Math.ceil(rows.length / sourcesState.HISTORY_SIZE));
  sourcesState.historyPage = Math.min(sourcesState.historyPage, last);
  const slice = rows.slice((sourcesState.historyPage - 1) * sourcesState.HISTORY_SIZE, sourcesState.historyPage * sourcesState.HISTORY_SIZE);
  const list = id('accountHistory');
  list.innerHTML = slice.map(row => '<li>' +
    esc(row.query || 'Fonte direta') +
    (row.provider ? ' · ' + esc(providerLabel(row.provider)) : '') +
    (row.status ? ' · ' + esc(searchStatusLabels[row.status] ?? row.status) : '') +
    (row.results != null ? ' · ' + row.results + ' resultados' : '') +
    (row.timestamp ? ' · ' + esc(localDate(row.timestamp)) : '') + '</li>').join('') ||
    '<li class="help-text">Nenhuma pesquisa registrada.</li>';
  id('historyPager').innerHTML = rows.length > sourcesState.HISTORY_SIZE
    ? '<span class="help-text">' + rows.length + ' pesquisas · página ' + sourcesState.historyPage + ' de ' + last + '</span>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-hpage="-1"' + (sourcesState.historyPage <= 1 ? ' disabled' : '') + '>Anterior</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-hpage="1"' + (sourcesState.historyPage >= last ? ' disabled' : '') + '>Próxima</button>'
    : '<span class="help-text">' + rows.length + ' ' + (rows.length === 1 ? 'pesquisa' : 'pesquisas') + '</span>';
}

id('historyPager').onclick = event => {
  const button = event.target.closest('[data-hpage]');
  if (!button || button.disabled) return;
  sourcesState.historyPage += Number(button.dataset.hpage);
  renderHistory();
};

/* ---------- Fontes recentes (aba) ---------- */

async function loadRecentSources() {
  const summary = id('accountRecentSummary');
  const list = id('accountRecentSources');
  const projectId = accountProject?.id;
  if (!projectId) {
    summary.textContent = 'Nenhum projeto de descoberta vinculado a esta conta ainda.';
    list.innerHTML = '';
    return;
  }
  try {
    const data = await api('/api/sources?project=' + encodeURIComponent(projectId) + '&page=1&limit=10&sort=recent');
    const items = data.items ?? [];
    summary.textContent = data.total
      ? `${data.total} ${data.total === 1 ? 'fonte descoberta' : 'fontes descobertas'} · exibindo as mais recentes`
      : 'Nenhuma fonte descoberta ainda para este projeto.';
    list.innerHTML = items.map(source => {
      const meta = [
        typeof source.quality?.score === 'number' ? 'score ' + Math.round(source.quality.score) : null,
        source.quality?.classification ? classificationLabels[source.quality.classification] ?? source.quality.classification : null,
        source.lastSeen ? localDate(source.lastSeen) : null,
      ].filter(Boolean).join(' · ');
      return '<li><a href="' + esc(source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(source.title || source.url) + '</a>' +
        (meta ? ' <span class="help-text">· ' + esc(meta) + '</span>' : '') + '</li>';
    }).join('');
  } catch {
    summary.textContent = 'Não foi possível carregar as fontes do projeto.';
    list.innerHTML = '';
  }
}

for (const tab of document.querySelectorAll('[data-sources-tab]')) {
  tab.onclick = () => {
    sourcesState.tab = tab.dataset.sourcesTab;
    document.querySelectorAll('[data-sources-tab]').forEach(item => item.setAttribute('aria-selected', String(item === tab)));
    for (const panel of ['fontes', 'pesquisas', 'recentes']) {
      id('sourcesPanel' + panel[0].toUpperCase() + panel.slice(1)).hidden = panel !== sourcesState.tab;
    }
    if (sourcesState.tab === 'recentes') void loadRecentSources();
    if (sourcesState.tab === 'pesquisas') renderHistory();
    if (sourcesState.tab === 'fontes') void loadSources();
  };
}

/* ---------- Dashboard: gráficos ---------- */

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
const todayKey = () => dayFormat.format(new Date());

function periodRows(daily) {
  const rows = daily ?? [];
  const period = dashPeriod.value;
  if (period === 'all') return rows;
  const days = period === 'today' ? 1 : period === 'week' ? 7 : 30;
  const cutoff = dayFormat.format(new Date(Date.now() - (days - 1) * 86400000));
  return rows.filter(row => row.date >= cutoff);
}

function renderQuota(quota) {
  const limit = quota?.limit;
  const used = quota?.used ?? 0;
  const remaining = quota?.remaining ?? 0;
  const pctValue = limit ? Math.min(100, Math.round(100 * used / limit)) : 0;
  const tone = pctValue >= 100 ? 'danger' : pctValue >= 90 ? 'danger' : pctValue >= 70 ? 'warning' : 'normal';
  for (const bar of [id('accountQuotaBar'), id('accountQuotaBar2')]) {
    if (!bar) continue;
    bar.style.width = limit ? pctValue + '%' : '0%';
    bar.className = 'quota-fill ' + (limit ? tone : 'normal');
  }
  id('accountQuotaDetail').textContent = (limit == null
    ? `${used} pesquisas utilizadas · sem limite diário`
    : `${used} de ${limit} pesquisas utilizadas · ${remaining} restantes`) +
    ' · inclui painel, API, descoberta e testes de provedor';
  id('accountQuotaBarNote').textContent = quota?.resetAt ? 'Renova em ' + localDate(quota.resetAt) : '—';
  id('accountQuotaLimit').textContent = limit == null ? 'Sem limite diário' : fmt(limit);
  id('accountQuotaUsed').textContent = fmt(used);
  id('accountQuotaRemaining').textContent = limit == null ? 'Sem limite' : fmt(remaining);
  id('accountQuotaRenewal').textContent = quota?.resetAt ? localDate(quota.resetAt) : '—';
}

function renderDashboardCharts(account) {
  const metrics = account.metrics ?? {};
  const daily = metrics.aggregates?.daily ?? [];
  const rows = periodRows(daily);
  const theme = window.fshCharts.theme();
  const labels = rows.map(row => row.date.slice(8, 10) + '/' + row.date.slice(5, 7));
  const searches = rows.map(row => row.searches ?? 0);
  const successful = rows.map(row => row.successful ?? 0);

  window.fshCharts.makeChart('chartDaily', {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Pesquisas', data: searches, backgroundColor: theme.primary, borderRadius: 4, maxBarThickness: 26 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
  }, reducedMotion);
  id('chartDailySub').textContent = labels.length ? labels[0] + ' → ' + labels[labels.length - 1] : 'Sem dados no período';

  window.fshCharts.makeChart('chartTrend', {
    type: 'line',
    data: { labels, datasets: [
      { label: 'Pesquisas', data: searches, borderColor: theme.secondary, backgroundColor: window.fshCharts.withAlpha(theme.secondary, 0.16), fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 },
      { label: 'Com resultados', data: successful, borderColor: theme.success, backgroundColor: window.fshCharts.withAlpha(theme.success, 0.16), fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 },
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
  }, reducedMotion);

  const totals = {
    success: rows.reduce((t, r) => t + (r.successful ?? 0), 0),
    empty: rows.reduce((t, r) => t + (r.empty ?? 0), 0),
    error: rows.reduce((t, r) => t + (r.errors ?? 0), 0),
  };
  const hasDetail = rows.some(row => row.empty !== undefined || row.errors !== undefined);
  const outcomeTotal = totals.success + totals.empty + totals.error;
  const outcomeItems = hasDetail ? [
    ['Com resultados', totals.success, theme.success],
    ['Sem resultados', totals.empty, theme.warning],
    ['Falhas', totals.error, theme.danger],
  ] : [];
  id('chartOutcomeSub').textContent = hasDetail ? outcomeTotal + ' pesquisas no período' : 'Série detalhada disponível nos próximos registros';
  id('chartOutcomeDist').innerHTML = outcomeItems.length ? '<ul class="dist-list">' + outcomeItems.map(([name, count, color]) =>
    '<li><span class="dist-dot" style="background:' + color + '" aria-hidden="true"></span>' +
    '<span class="dist-name">' + esc(name) + '</span><strong>' + fmt(count) + '</strong>' +
    '<span class="dist-pct">' + (outcomeTotal ? (count / outcomeTotal * 100).toFixed(1) + '%' : '—') + '</span></li>').join('') + '</ul>' : '';
  if (outcomeItems.length) {
    window.fshCharts.makeChart('chartOutcome', {
      type: 'doughnut',
      data: { labels: outcomeItems.map(i => i[0]), datasets: [{ data: outcomeItems.map(i => i[1]), backgroundColor: outcomeItems.map(i => i[2]), borderWidth: 2, borderColor: theme.surface }] },
      options: { cutout: '62%', plugins: { legend: { display: false } } },
    }, reducedMotion);
  } else {
    window.fshCharts.destroyCharts('chartOutcome');
    const canvas = id('chartOutcome');
    if (canvas) canvas.style.display = 'none';
  }

  const breakdown = Object.entries(metrics.providerBreakdown ?? {})
    .map(([name, row]) => ({ name, searches: row.searches ?? 0 }))
    .filter(row => row.searches > 0).sort((a, b) => b.searches - a.searches).slice(0, 8);
  window.fshCharts.makeChart('chartProviders', {
    type: 'bar',
    data: { labels: breakdown.map(row => providerLabel(row.name)), datasets: [{ label: 'Pesquisas', data: breakdown.map(row => row.searches),
      backgroundColor: theme.info, borderRadius: 4, maxBarThickness: 22 }] },
    options: { indexAxis: 'y', plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } } },
  }, reducedMotion);

  renderSourcesChart(rows, theme);
  renderLatencyChart(rows, theme);
  renderFallbacksChart(rows, theme);
}

function renderSourcesChart(rows, theme) {
  const byDay = new Map();
  for (const source of allSources) {
    const day = String(source.firstSeen ?? '').slice(0, 10);
    if (!day || day < (rows[0]?.date ?? '')) continue;
    const entry = byDay.get(day) ?? { discovered: 0, valid: 0 };
    entry.discovered++;
    if (source.availability === 'available') entry.valid++;
    byDay.set(day, entry);
  }
  const dates = [...byDay.keys()].sort();
  const hasData = dates.length > 0;
  id('chartSourcesSub').textContent = hasData ? dates.length + ' dias com descobertas no período' : 'Sem fontes descobertas no período';
  if (!hasData) { window.fshCharts.destroyCharts('chartSources'); return; }
  const sourceLabels = dates.map(day => day.slice(8, 10) + '/' + day.slice(5, 7));
  window.fshCharts.makeChart('chartSources', {
    type: 'line',
    data: { labels: sourceLabels, datasets: [
      { label: 'Descobertas', data: dates.map(day => byDay.get(day).discovered), borderColor: theme.primary, backgroundColor: window.fshCharts.withAlpha(theme.primary, 0.14), fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 },
      { label: 'Válidas', data: dates.map(day => byDay.get(day).valid), borderColor: theme.success, backgroundColor: window.fshCharts.withAlpha(theme.success, 0.14), fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 },
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
  }, reducedMotion);
}

function renderLatencyChart(rows, theme) {
  const latency = rows.map(row => row.latencyCount ? Math.round((row.latencySum ?? 0) / row.latencyCount) : null);
  const hasData = latency.some(value => value != null);
  id('chartLatencySub').textContent = hasData ? 'Média por dia no período' : 'Sem dados de latência no período';
  if (!hasData) { window.fshCharts.destroyCharts('chartLatency'); return; }
  window.fshCharts.makeChart('chartLatency', {
    type: 'line',
    data: { labels: rows.map(row => row.date.slice(8, 10) + '/' + row.date.slice(5, 7)), datasets: [
      { label: 'Latência média (ms)', data: latency, borderColor: theme.warning, backgroundColor: window.fshCharts.withAlpha(theme.warning, 0.14),
        fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2, spanGaps: true },
    ] },
    options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } },
  }, reducedMotion);
}

function renderFallbacksChart(rows, theme) {
  const fallbacks = rows.map(row => row.fallbacks ?? 0);
  const total = fallbacks.reduce((a, b) => a + b, 0);
  id('chartFallbacksSub').textContent = total ? total + ' fallbacks no período' : 'Nenhum fallback registrado no período';
  if (!total) { window.fshCharts.destroyCharts('chartFallbacks'); return; }
  window.fshCharts.makeChart('chartFallbacks', {
    type: 'bar',
    data: { labels: rows.map(row => row.date.slice(8, 10) + '/' + row.date.slice(5, 7)), datasets: [
      { label: 'Fallbacks', data: fallbacks, backgroundColor: theme.danger, borderRadius: 4, maxBarThickness: 26 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
  }, reducedMotion);
}

for (const button of document.querySelectorAll('#accountPeriod .period-btn')) {
  button.onclick = () => {
    dashPeriod.value = button.dataset.period;
    document.querySelectorAll('#accountPeriod .period-btn').forEach(row => row.classList.toggle('active', row === button));
    if (accountData) renderDashboardCharts(accountData);
  };
}
new MutationObserver(() => { if (accountData) renderDashboardCharts(accountData); })
  .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

function renderIssuedKey(account) {
  const key = issuedKey && issuedKey.account === account ? issuedKey.key : undefined;
  const input = id('newAccountKey');
  const reveal = id('revealAccountKey');
  input.value = key ?? '';
  input.hidden = reveal.hidden = !key;
  id('copyAccountKey').disabled = !key;
  id('accountCopyKey').disabled = !key;
  id('accountCopyKey').title = key ? 'Copiar chave de consumo' : 'A chave completa fica disponível apenas na emissão ou rotação';
  updateKeyHeader(accountData);
}

function updateKeyHeader(account) {
  if (!account) return;
  id('accountKeyValue').textContent = account.keyHint ?? 'fsh_••••••••';
}

id('accountCopyKey').onclick = async () => {
  const key = issuedKey?.key;
  if (!key) { status('A chave completa só fica disponível logo após a emissão ou rotação.'); return; }
  try { await navigator.clipboard.writeText(key); status('Chave copiada.'); }
  catch { status('Use Minha conta para copiar manualmente.'); }
};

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
    issuedKey = { account: id('accountInfoId').textContent, key: data.apiKey };
    await loadAccount();
    status('Chave rotacionada. Guarde a nova chave.');
  } catch (error) { status(error.message); }
  finally { button.disabled = false; }
};

id('copyIntegration').onclick = async () => {
  try { await navigator.clipboard.writeText(id('integrationCode').textContent); status('Exemplo copiado.'); }
  catch { status('Selecione o exemplo para copiar.'); }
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
  accountData = account;
  id('accountTitle').textContent = account.label;
  id('accountId').textContent = account.id;
  id('accountSearches').textContent = account.metrics.totalSearches;
  id('accountProducts').textContent = account.metrics.successfulSearches;
  id('accountQuota').textContent = account.quota.remaining;
  id('accountProviders').textContent = account.sharedAvailable;
  const quotaReset = account.quota.resetAt ? new Date(account.quota.resetAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';
  id('accountQuotaReset').textContent = account.quota.limit == null
    ? `Sem limite diário · ${account.quota.used ?? 0} utilizadas`
    : (account.quota.remaining > 0 ? `Renova em ${quotaReset}` : `Cota esgotada · Renova em ${quotaReset}`);
  renderQuota(account.quota);
  const project = account.project;
  accountProject = project;
  const { metrics, history: searches = [], sources } = account;
  allSearches = searches;
  const today = todayKey();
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
  if (account.hasKey) {
    id('accountApiKey').textContent = account.keyHint ?? 'fsh_••••••••';
    id('accountKeyCreated').textContent = dateOrEmpty(account.keyCreatedAt);
    id('accountKeyLastUsed').textContent = dateOrEmpty(account.external?.at);
  } else {
    id('accountApiKey').textContent = 'Chave não gerada';
    id('accountKeyCreated').textContent = '—';
    id('accountKeyLastUsed').textContent = '—';
  }
  updateKeyHeader(account);
  renderIssuedKey(account.id);
  id('accountInfoName').textContent = account.label;
  id('accountInfoId').textContent = account.id;
  id('accountInfoAccountStatus').textContent = 'Ativa';
  id('accountInfoStatus').textContent = !project ? 'Sem projeto de descoberta' : project.paused ? 'Descoberta pausada' : 'Descoberta ativa';
  id('accountRun').disabled = !project || project.paused;
  id('connectProjectName').textContent = account.label;
  await Promise.all([loadProviders(), loadConnectProviders(), loadAllSourcesForCharts()]);
  renderHistory();
  fillSourcesFilters();
  fillHistoryProviderOptions();
  renderDashboardCharts(account);
  void loadSources();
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

async function loadAllSourcesForCharts() {
  const projectId = accountProject?.id;
  if (!projectId) { allSources = []; return; }
  try {
    const data = await api('/api/sources?project=' + encodeURIComponent(projectId) + '&page=1&limit=100&sort=discovered');
    allSources = data.items ?? [];
    for (const row of allSources) if (row.provider) knownSourceProviders.add(row.provider);
  } catch { allSources = []; }
}

const apiBase = location.origin;
id('accountApiUrl').textContent = apiBase + '/api/search';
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

/* ---------- Navegação e sidebar ---------- */

const viewTitles = { dashboard: 'Dashboard', search: 'Pesquisar', sources: 'Fontes', discovery: 'Descoberta', providers: 'Provedores', connect: 'API Key', account: 'Minha conta' };
const accountNavigation = [...document.querySelectorAll('.account-nav .nav-item')];
const smallScreen = matchMedia('(max-width: 1024px)');
const collapsedKey = 'fsh-account-sidebar-collapsed';

function toggleAccountNavigation(open, restoreFocus = false) {
  id('accountSidebar').classList.toggle('open', open);
  id('accountMenuToggle').setAttribute('aria-expanded', String(open));
  id('accountBackdrop').hidden = !open;
  id('accountMain').inert = open;
  if (open) id('accountMenuClose').focus();
  else if (restoreFocus) id('accountMenuToggle').focus();
}

function updateSidebarState() {
  const sidebar = id('accountSidebar');
  const collapsed = !smallScreen.matches && sidebar.classList.contains('collapsed');
  id('accountSidebarToggle').setAttribute('aria-label', collapsed ? 'Expandir navegação' : 'Recolher navegação');
  id('accountMenuToggle').setAttribute('aria-label', smallScreen.matches ? 'Abrir navegação' : collapsed ? 'Expandir navegação' : 'Recolher navegação');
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
  status('');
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
  link.title = link.textContent.trim();
  link.dataset.tip = link.title;
  link.setAttribute('aria-label', link.title);
}

document.querySelector('.skip-link').onclick = event => {
  event.preventDefault();
  id('accountPageTitle').focus();
};

id('accountMenuToggle').onclick = () => {
  if (smallScreen.matches) toggleAccountNavigation(true);
  else {
    const sidebar = id('accountSidebar');
    sidebar.classList.toggle('collapsed');
    localStorage.setItem(collapsedKey, sidebar.classList.contains('collapsed') ? '1' : '0');
    updateSidebarState();
  }
};
id('accountSidebarToggle').onclick = () => {
  if (smallScreen.matches) { toggleAccountNavigation(false, true); return; }
  const sidebar = id('accountSidebar');
  sidebar.classList.toggle('collapsed');
  localStorage.setItem(collapsedKey, sidebar.classList.contains('collapsed') ? '1' : '0');
  updateSidebarState();
};
id('accountMenuClose').onclick = id('accountBackdrop').onclick = () => toggleAccountNavigation(false, true);
smallScreen.addEventListener('change', () => { toggleAccountNavigation(false); updateSidebarState(); });
window.addEventListener('hashchange', showLinkedAccountView);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && id('accountSidebar').classList.contains('open')) toggleAccountNavigation(false, true);
});
if (!smallScreen.matches && localStorage.getItem(collapsedKey) === '1') id('accountSidebar').classList.add('collapsed');
updateSidebarState();
showLinkedAccountView();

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
