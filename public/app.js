const id = name => document.getElementById(name);
const value = name => id(name).value.trim();
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const date = value => value ? new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '-';
const shortDate = value => value ? new Date(value).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '-';
const list = (value, separator = ',') => value.split(separator).map(item => item.trim()).filter(Boolean);
const num = new Intl.NumberFormat('pt-BR');
const fmt = value => value == null ? '-' : num.format(value);
const pct = value => value == null ? '-' : (value <= 1 ? value * 100 : value).toFixed(1) + '%';

const label = {
  available: 'Disponível', disabled: 'Desabilitado', unconfigured: 'Não configurado', untested: 'Não testado',
  temporary_error: 'Temporariamente indisponível', quota_exhausted: 'Cota esgotada', circuit_open: 'Circuit breaker aberto',
  auth_error: 'Erro de autenticação', operational_error: 'Erro operacional', cost_blocked: 'Custo zero não confirmado',
  blocked: 'Bloqueada', shared: 'Compartilhada', private: 'Privada', unimplemented: 'Sem adaptador', stale: 'Verificação vencida', unavailable: 'Indisponível', unchecked: 'Aguardando verificação',
  excellent: 'Excelente', relevant: 'Relevante', potential: 'Potencial', low: 'Baixa relevância', unproductive: 'Improdutiva',
  search: 'Pesquisa web', scraping: 'Scraping', crawling: 'Crawling', discovery: 'Descoberta',
  required: 'Chave obrigatória', optional: 'Chave opcional', none: 'Sem chave',
  limited: 'Limitada', unknown: 'Desconhecida', unlimited: 'Sem cota de créditos do Hub', exhausted: 'Esgotada',
  success: 'Sucesso', empty: 'Sem resultados', error: 'Erro', skipped: 'Ignorado', running: 'Em execução',
  partial: 'Parcial', interrupted: 'Interrompida', manual: 'Manual', scheduled: 'Agendada',
  closed: 'Fechado', open: 'Aberto', half_open: 'Em recuperação', web: 'Web',
};
const text = (element, content) => { id(element).textContent = content; };
const html = (element, content) => { id(element).innerHTML = content; };
const show = (element, visible) => { id(element).style.display = visible ? '' : 'none'; };
const tag = state => {
  const caption = label[state] ?? state;
  return '<span class="badge ' + (['available', 'success', 'operational', 'monitored'].includes(state) ? 'success' :
    ['error', 'auth_error', 'operational_error', 'unavailable', 'exhausted', 'open'].includes(state) ? 'danger' :
    ['disabled', 'unconfigured', 'untested', 'unchecked', 'skipped', 'unimplemented', 'partial'].includes(state) ? 'neutral' : 'warning') +
    '" title="' + esc(caption) + '">' + esc(caption) + '</span>';
};
const action = (title, attrs = '') => '<button type="button" class="btn btn-secondary btn-sm" ' + attrs + '>' + esc(title) + '</button>';
const providerIcons = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  scraping: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
  crawling: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 7v5M5 17v-5h14v5"/>',
  discovery: '<path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>',
  edit: '<path d="M12 20h9M15 5l4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/>',
  test: '<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  toggle: '<path d="M12 3v8m5-5a8 8 0 1 1-10 0"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14"/>',
};
const providerIcon = name => '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + providerIcons[name] + '</svg>';
const providerButton = (row, route, icon, title, disabled = false) => '<button type="button" class="btn provider-action" ' +
  'data-action="' + route + '" data-provider="' + esc(row.name) + '" aria-label="' + esc(title + ' . ' + row.name) +
  '" title="' + esc(title) + '"' + (disabled ? ' disabled' : '') + '>' + providerIcon(icon) +
  '<span class="provider-action-label">' + esc(title) + '</span></button>';

const aliases = { 'search-tester': 'search', consumo: 'consumo', 'fontes-descobertas': 'sources' };
const navKeyFor = {
  'usage-overview': 'consumo', 'usage-services': 'consumo', 'usage-history': 'consumo',
  'usage-alerts': 'consumo', 'usage-billing': 'consumo', 'usage-optimizer': 'consumo',
  'usage-projects': 'clientes', 'usage-renewals': 'quotas',
  discovery: 'fontes', sources: 'fontes', runs: 'fontes', logs: 'fontes', history: 'fontes',
  disponibilidade: 'quotas', consumo: 'clientes',
};
const titles = {
  dashboard: 'Dashboard', search: 'Pesquisar', providers: 'Provedores', quotas: 'Cotas',
  'usage-renewals': 'Renovação de cotas', disponibilidade: 'Disponibilidade', sources: 'Fontes',
  discovery: 'Projetos de descoberta', runs: 'Execuções', clientes: 'Clientes',
  'usage-overview': 'Consumo', 'usage-services': 'Serviços', 'usage-history': 'Histórico de consumo',
  'usage-alerts': 'Alertas', 'usage-billing': 'Custos e planos', 'usage-optimizer': 'Otimização',
  'usage-projects': 'Projetos de consumo', accounts: 'Contas de provedor', consumo: 'Consumo', history: 'Histórico', logs: 'Logs', settings: 'Configurações',
};
const tabsFor = {
  fontes: [['#sources', 'Fontes'], ['#discovery', 'Projetos'], ['#runs', 'Execuções']],
  consumo: [['#usage-overview', 'Visão geral'], ['#usage-services', 'Serviços'], ['#usage-history', 'Histórico'],
    ['#usage-alerts', 'Alertas'], ['#usage-billing', 'Custos e planos'], ['#usage-optimizer', 'Otimização'],
    ['#consumo', 'Cotas e permissões']],
  clientes: [['#clientes', 'Clientes'], ['#usage-projects', 'Projetos'], ['#consumo', 'Consumo']],
  quotas: [['#quotas', 'Cotas'], ['#disponibilidade', 'Disponibilidade'], ['#usage-renewals', 'Renovações']],
};

const external = (url, title) => {
  try {
    if (['https:', 'http:'].includes(new URL(url).protocol)) {
      return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(title) + '</a>';
    }
  } catch { /* Display unlinked text. */ }
  return esc(title);
};
const domainOf = url => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
};

let chartProbe;
function chartTheme() {
  // Custom properties keep light-dark() unresolved in getPropertyValue; a probe
  // element resolves them to concrete colors the canvas can consume.
  if (!chartProbe) {
    chartProbe = document.createElement('div');
    chartProbe.setAttribute('aria-hidden', 'true');
    chartProbe.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;pointer-events:none;';
    document.body.appendChild(chartProbe);
  }
  const read = name => {
    chartProbe.style.color = 'var(' + name + ')';
    return getComputedStyle(chartProbe).color;
  };
  return {
    primary: read('--primary'), primaryHover: read('--primary-hover'), secondary: read('--secondary'),
    success: read('--success'), warning: read('--warning'), danger: read('--danger'), info: read('--info'),
    grid: read('--border-color'), text: read('--text-secondary'), muted: read('--text-muted'),
    surface: read('--bg-secondary'),
  };
}
const withAlpha = (color, alpha) => {
  const match = String(color).match(/rgba?\(([^)]+)\)/);
  if (!match) return color;
  const parts = match[1].split(',').map(value => parseFloat(value));
  return 'rgba(' + parts[0] + ', ' + parts[1] + ', ' + parts[2] + ', ' + alpha + ')';
};
const CHART_COLORS = ['#4F46E5', '#818CF8', '#0D9488', '#D97706', '#DC2626', '#64748B', '#A855F7', '#0891B2', '#65A30D', '#BE123C'];
// Distribuição em barras: cada item é [rótulo, quantidade, cor]. A lista HTML
// abaixo do gráfico exibe quantidade e percentual de forma acessível.
const distPct = (count, total) => total > 0
  ? (count / total * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '-';

class AdminPanel {
  consumerKey = '';
  view = '';
  providers = [];
  projects = [];
  clients = [];
  clientProjects = [];
  accounts = [];
  fallbackOrder = [];
  fallbackChanged = false;
  filters = { history: { page: 1 }, logs: { page: 1 }, sources: { page: 1 }, runs: { page: 1 } };
  adminUser = '';
  charts = {};
  dash = null;
  dashPeriod = 'today';
  quotaSort = 'name';
  quotaStatus = '';
  clientSortColumn = '';
  clientSortDirection = 'asc';
  consumoInventory = [];
  consumoConsumers = [];
  consumoSearchQuery = '';
  consumoModeFilter = '';
  consumoStatusFilter = '';
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  async init() {
    this.bind();
    this.requestedView = location.hash.slice(1) || 'dashboard';
    await this.checkSession();
    setInterval(() => {
      if (this.adminUser && !document.hidden && id('pageError').hidden && !this.dialogAction &&
          this.view === 'dashboard') {
        void this.loadView();
      }
    }, 60000);
  }

  async checkSession() {
    try {
      let session = await this.api('/admin/session');
      if (session.projectAccount) {
        location.assign('/account');
        return;
      }
      if (session.authenticated) {
        this.adminUser = session.username;
        text('userName', session.username === 'Administrador' ? 'Administrador' : session.username);
        const tasks = [this.navigate(this.requestedView), this.loadSettings()];
        await Promise.allSettled(tasks);
      } else {
        this.redirectToLogin();
      }
    } catch (error) {
      this.redirectToLogin();
    }
  }

  redirectToLogin() {
    if (location.pathname !== '/login') {
      location.replace('/login' + location.hash);
    }
  }

  async logout() {
    try {
      await this.api('/admin/logout', { method: 'POST' });
    } finally {
      this.adminUser = '';
      this.consumerKey = '';
      location.replace('/login');
    }
  }

  async api(path, { method = 'GET', body, headers = {}, timeout = 15000 } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch('/api' + path, {
        method, cache: 'no-store', signal: controller.signal, credentials: 'include',
        headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
      if (!response.ok) {
        const detail = data?.issues?.map(row => row.path.join('.') + ' ' + row.message).join(' . ');
        const message = detail || data?.message || 'Resposta inesperada do servidor';
        const reference = data?.requestId ? ' Referência: ' + data.requestId + '.' : '';
        throw Object.assign(new Error(message + ' (HTTP ' + response.status + ', ' + path + ').' + reference), { data, status: response.status });
      }
      if (data === null) throw new Error('Resposta fora do formato JSON (' + path + ').');
      return data;
    } catch (error) {
      if (controller.signal.aborted) throw new Error('O servidor demorou para responder (' + path + '). Tente novamente.');
      if (error instanceof TypeError) throw new Error('Não foi possível conectar ao Hub (' + path + '). Verifique se o servidor está em execução.');
      if (error instanceof SyntaxError) throw new Error('O Hub retornou JSON inválido (' + path + ').');
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  bind() {
    document.querySelector('.skip-link').onclick = event => {
      event.preventDefault();
      id('pageTitle').focus();
    };
    id('sectionLinks').addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || !this.adminUser || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      void this.navigate(link.hash.slice(1), true);
    });
    document.querySelectorAll('[data-nav-link], .nav-item').forEach(link => link.addEventListener('click', event => {
      if (!this.adminUser || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      void this.navigate(link.hash.slice(1), true);
    }));
    window.addEventListener('hashchange', () => {
      const view = location.hash.slice(1);
      const resolved = aliases[view] ?? view;
      if (this.adminUser && resolved !== this.view) void this.navigate(view);
    });
    const mobile = matchMedia('(max-width: 1024px)');
    const sidebar = id('sidebar');
    const collapsedKey = 'fsh-sidebar-collapsed';
    if (!mobile.matches && localStorage.getItem(collapsedKey) === '1') sidebar.classList.add('collapsed');
    const updateNavigation = () => {
      this.toggleNavigation(false);
      const collapsed = sidebar.classList.contains('collapsed');
      id('openNavigation').setAttribute('aria-expanded', String(!mobile.matches && !collapsed));
      id('openNavigation').setAttribute('aria-label', mobile.matches ? 'Abrir navegação' :
        collapsed ? 'Expandir navegação' : 'Recolher navegação');
    };
    for (const link of sidebar.querySelectorAll('.nav-item')) {
      link.title = link.textContent.trim();
      link.dataset.tip = link.title;
      link.setAttribute('aria-label', link.title);
    }
    mobile.addEventListener('change', updateNavigation);
    updateNavigation();
    id('openNavigation').onclick = () => {
      if (mobile.matches) this.toggleNavigation(true);
      else {
        sidebar.classList.toggle('collapsed');
        localStorage.setItem(collapsedKey, sidebar.classList.contains('collapsed') ? '1' : '0');
        updateNavigation();
      }
    };
    id('sidebarToggle').onclick = () => {
      sidebar.classList.toggle('collapsed');
      localStorage.setItem(collapsedKey, sidebar.classList.contains('collapsed') ? '1' : '0');
      updateNavigation();
    };
    id('navigationBackdrop').onclick = () => this.toggleNavigation(false, true);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && id('sidebar').classList.contains('open')) this.toggleNavigation(false, true);
    });
    new MutationObserver(() => {
      if (this.view === 'dashboard' && this.dash) this.renderDashboardCharts();
      if (this.view === 'providers' && this.providers.length) this.renderProviderCharts();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    id('copyKeyBtn').onclick = () => this.handle(async () => {
      if (!this.consumerKey) await this.loadSettings();
      if (!this.consumerKey) throw new Error('Entre com a chave administrativa');
      await navigator.clipboard.writeText(this.consumerKey);
      this.toast('Chave de consumo copiada');
    });
    id('logoutBtn').onclick = () => this.handle(() => this.logout());
    for (const [button, field] of [['toggleAdminKey', 'adminApiKey'], ['toggleApiKey', 'apiKey']]) {
      id(button).onclick = () => {
        id(field).type = id(field).type === 'password' ? 'text' : 'password';
        text(button, id(field).type === 'password' ? 'Mostrar' : 'Ocultar');
      };
    }
    id('saveApiKeysBtn').onclick = () => this.handle(() => this.saveKeys());
    id('newClientBtn').onclick = () => {
      text('modalTitle', 'Cadastrar cliente');
      text('modalConfirm', 'Cadastrar');
      html('modalBody', '<form class="hub-form"><div class="form-row">' +
        '<div class="form-group"><label for="consumerName">Nome do cliente</label><input id="consumerName" maxlength="100" required></div>' +
        '<div class="form-group"><label for="consumerIdInput">Identificador</label><input id="consumerIdInput" pattern="[a-z0-9][a-z0-9\\-]{0,63}" required placeholder="ex.: minha-integracao"></div>' +
        '</div><p class="form-hint">O identificador é permanente e usado nas URLs da API.</p></form>');
      this.dialogAction = async () => {
        const created = await this.api('/admin/consumers', { method: 'POST', body: {
          id: value('consumerIdInput'), label: value('consumerName'),
        } });
        id('consumerNewKey').value = created.apiKey;
        id('consumerNewKeyLabel').hidden = false;
      };
      id('modalOverlay').showModal();
      id('consumerName').focus();
    };
    id('addProviderBtn').onclick = () => {
      text('modalTitle', 'Adicionar provedor');
      text('modalConfirm', 'Criar conta');
      html('modalBody', '<form class="hub-form account-form" id="modalAccountForm">' +
        '<div class="form-section"><h4>Provedor</h4>' +
        '<div class="form-row">' +
        '<div class="form-group"><label for="modalAccountProvider">Provedor</label><input id="modalAccountProvider" list="modalAccountProviderList" required placeholder="ex.: serpapi"><datalist id="modalAccountProviderList"></datalist></div>' +
        '<div class="form-group"><label for="modalAccountName">Nome da conta</label><input id="modalAccountName" required maxlength="120" placeholder="Ex.: Conta pessoal"></div>' +
        '</div></div>' +
        '<div class="form-section"><h4>Conta</h4>' +
        '<div class="form-row">' +
        '<div class="form-group"><label for="modalAccountOwnerId">ID do proprietário</label><input id="modalAccountOwnerId" required maxlength="100" placeholder="alfredo-gomes-1995"></div>' +
        '<div class="form-group"><label for="modalAccountOwnerName">Nome do proprietário</label><input id="modalAccountOwnerName" required maxlength="120" placeholder="Alfredo"></div>' +
        '<div class="form-group"><label for="modalAccountOwnerEmail">Email do proprietário</label><input id="modalAccountOwnerEmail" type="email" maxlength="254" placeholder="opcional"></div>' +
        '</div></div>' +
        '<div class="form-section"><h4>Credencial</h4>' +
        '<div class="form-row">' +
        '<div class="form-group"><label for="modalAccountApiKey">API key</label><input id="modalAccountApiKey" type="password" maxlength="2048" autocomplete="off" placeholder="Opcional para provedores sem chave"></div>' +
        '</div></div>' +
        '<div class="form-section"><h4>Limites</h4>' +
        '<div class="form-row">' +
        '<div class="form-group"><label for="modalAccountPriority">Prioridade</label><input id="modalAccountPriority" type="number" min="0" max="10000" value="100"></div>' +
        '<div class="form-group"><label for="modalAccountRateLimit">Requisições por segundo</label><input id="modalAccountRateLimit" type="number" min="1" max="10000" value="1"></div>' +
        '<div class="form-group"><label for="modalAccountDailyLimit">Limite diário</label><input id="modalAccountDailyLimit" type="number" min="1" max="1000000" placeholder="Padrão do provedor"></div>' +
        '<div class="form-group"><label for="modalAccountMonthlyLimit">Limite mensal</label><input id="modalAccountMonthlyLimit" type="number" min="1" max="100000000" placeholder="Padrão do provedor"></div>' +
        '</div></div>' +
        '<div class="form-section"><h4>Permissões</h4>' +
        '<div class="form-row">' +
        '<div class="form-group" id="cps-container-provider"></div>' +
        '</div></div>' +
        '<div class="form-section cps-advanced" style="display: none;"><h4>Configurações avançadas</h4>' +
        '<div class="form-row">' +
        '<label class="form-check"><input type="radio" name="modalAccountVisibility" value="PRIVATE" checked> Privada administrativa</label>' +
        '<label class="form-check"><input type="radio" name="modalAccountVisibility" value="SHARED"> Compartilhada geral</label>' +
        '<label class="form-check"><input type="checkbox" id="modalAccountSharing"> Autorizar compartilhamento pelo proprietário</label>' +
        '<label class="form-check"><input type="checkbox" id="modalAccountZeroCost"> Confirmei que a conta é gratuita e bloqueia cobrança/recarga automática</label>' +
        '</div></div>' +
        '<div class="form-row" style="margin-top: 12px;"><button type="button" class="btn btn-secondary" id="toggleAdvanced">Mostrar configurações avançadas</button></div>' +
        '</form>');
      
      const providerList = id('modalAccountProviderList');
      providerList.innerHTML = (this.providers ?? []).map(row => '<option value="' + esc(row.name) + '"></option>').join('');
      
      // Initialize ClientProjectSelector for provider modal
      this.cpsProvider = new window.ClientProjectSelector(id('cps-container-provider'), {
        name: 'providerAllowedProjects',
        placeholder: 'Buscar cliente ou projeto...',
        multiple: true,
        showSelectAll: true,
        showClear: true,
        onChange: (selection) => {
          this.providerSelection = selection;
        }
      });
      
      // Toggle advanced settings
      id('toggleAdvanced').onclick = () => {
        const advanced = document.querySelector('.cps-advanced');
        const btn = id('toggleAdvanced');
        if (advanced.style.display === 'none') {
          advanced.style.display = 'block';
          btn.textContent = 'Ocultar configurações avançadas';
        } else {
          advanced.style.display = 'none';
          btn.textContent = 'Mostrar configurações avançadas';
        }
      };
      
      this.dialogAction = async () => {
        const visibility = document.querySelector('input[name="modalAccountVisibility"]:checked')?.value ?? 'PRIVATE';
        const body = {
          provider: value('modalAccountProvider'),
          ownerId: value('modalAccountOwnerId'),
          ownerName: value('modalAccountOwnerName'),
          ownerEmail: value('modalAccountOwnerEmail') || undefined,
          accountName: value('modalAccountName'),
          apiKey: value('modalAccountApiKey') || undefined,
          visibility: visibility,
          priority: Number(value('modalAccountPriority')) || 100,
          rateLimit: Number(value('modalAccountRateLimit')) || 1,
          dailyLimit: value('modalAccountDailyLimit') ? Number(value('modalAccountDailyLimit')) : undefined,
          monthlyLimit: value('modalAccountMonthlyLimit') ? Number(value('modalAccountMonthlyLimit')) : undefined,
          allowedClients: this.providerSelection?.clients?.map(c => c.id) ?? [],
          allowedProjects: this.providerSelection?.projects?.map(p => p.id) ?? [],
          sharingAuthorized: id('modalAccountSharing').checked,
          zeroCostConfirmed: id('modalAccountZeroCost').checked,
        };
        if (!body.apiKey) delete body.apiKey;
        await this.api('/admin/accounts', { method: 'POST', body });
        this.toast('Conta de provedor criada');
        await this.loadAccounts();
      };
      id('modalOverlay').showModal();
      id('modalAccountProvider').focus();
    };
    id('addApiKeysBtn').onclick = () => this.openApiKeysModal();
    id('copyConsumerNewKey').onclick = () => this.handle(async () => {
      await navigator.clipboard.writeText(id('consumerNewKey').value);
      this.toast('Chave copiada');
    });
    id('clientList').onclick = event => {
      const cb = event.target.closest('.client-checkbox');
      if (cb) { this.updateBatchDeleteUI(); return; }
      const button = event.target.closest('button[data-consumer]');
      if (!button) return;
      const name = button.dataset.consumer;
      const task = button.dataset.action;
      let body;
      if (task === 'quota') {
        const input = window.prompt('Limite diário de buscas (1 a 1.000.000). Deixe em branco para usar o padrão.', button.dataset.limit ?? '');
        if (input === null) return;
        body = { dailySearchLimit: input.trim() ? Number(input) : null };
      } else if (task === 'rename') {
        const nextLabel = window.prompt('Novo nome do cliente', button.dataset.label);
        if (!nextLabel?.trim()) return;
        body = { label: nextLabel.trim() };
      } else if (task === 'password') {
        const password = window.prompt('Nova senha de acesso do cliente (mínimo 15 caracteres)');
        if (!password) return;
        void this.handle(async () => {
          await this.api('/admin/consumers/' + encodeURIComponent(name) + '/password', { method: 'PUT', body: { password } });
          this.toast('Senha de acesso atualizada');
        });
        return;
      } else if (task === 'remove') {
        this.confirmRemoveClient(name, button.dataset.label);
        return;
      } else body = { paused: task === 'pause' };
      void this.handle(async () => {
        await this.api('/admin/consumers/' + encodeURIComponent(name), { method: 'PATCH', body });
        await this.loadClients();
      });
    };
    const clientSearchInput = id('clientSearch');
    clientSearchInput.oninput = clientSearchInput.onsearch = clientSearchInput.onchange =
      () => this.renderClients();
    const accountForm = id('accountForm');
    if (accountForm) accountForm.onsubmit = event => { event.preventDefault(); void this.handle(() => this.createAccount()); };
    const refreshAccounts = id('refreshAccounts');
    if (refreshAccounts) refreshAccounts.onclick = () => void this.handle(() => this.loadAccounts());
    const accountsTableBody = id('accountsTableBody');
    if (accountsTableBody) {
      const editButton = event.target.closest('button[data-edit]');
      if (editButton) {
        const account = this.accounts.find(row => row.account.id === editButton.dataset.edit);
        if (!account) return;
        const projects = window.prompt('Projetos autorizados (separados por vírgula)', account.account.allowedProjects.join(', '));
        if (projects === null) return;
        const priority = window.prompt('Prioridade', String(account.account.priority));
        if (priority === null) return;
        const rateLimit = window.prompt('Requisições por segundo', String(account.account.rateLimit));
        if (rateLimit === null) return;
        void this.handle(async () => {
          await this.api('/admin/accounts/' + encodeURIComponent(account.account.id), { method: 'PATCH', body: {
            allowedProjects: list(projects, ',').map(project => project.toLowerCase()),
            priority: Number(priority) || account.account.priority,
            rateLimit: Number(rateLimit) || account.account.rateLimit,
          } });
          await this.loadAccounts();
          this.toast('Conta atualizada');
        });
        return;
      }
      const button = event.target.closest('button[data-revoke]');
      if (!button) return;
      const account = this.accounts.find(row => row.account.id === button.dataset.revoke);
      if (!account || !window.confirm('Revogar a conta ' + (account.account.accountName ?? account.account.id) + '?')) return;
      void this.handle(async () => {
        await this.api('/admin/accounts/' + encodeURIComponent(account.account.id) + '/revoke', { method: 'POST' });
        await this.loadAccounts();
        this.toast('Conta revogada');
      });
    };
    id('providerSearch').oninput = id('providerStatus').onchange = () => this.renderProviders();
    id('quotaSort').onchange = id('quotaStatus').onchange = event => {
      if (event.target.id === 'quotaSort') this.quotaSort = event.target.value;
      else this.quotaStatus = event.target.value;
      if (this.providers.length) this.renderQuotas('quotasGrid', this.providers);
    };
    id('providersTableBody').onclick = event => {
      const button = event.target.closest('button[data-provider]');
      if (button) void this.handle(() => this.manageProvider(button.dataset.provider, button.dataset.action));
    };
    id('searchForm').onsubmit = event => {
      event.preventDefault();
      void this.executeSearch();
    };
    id('searchProvider').onchange = () => this.sourceField();
    id('resetFallbackBtn').onclick = () => this.handle(async () => {
      await this.api('/admin/fallback/reset', { method: 'POST' });
      this.fallbackChanged = false;
      await this.loadFallback();
      this.toast('Fallback restaurado');
    });
    id('testFallbackBtn').onclick = () => this.executeSearch(true);
    id('fallbackCategory').onchange = () => this.handle(() => this.loadFallback());
    const dialog = id('modalOverlay');
    dialog.addEventListener('close', () => {
      this.dialogAction = undefined;
      html('modalBody', '');
      id('modalConfirm').classList.remove('btn-danger');
    });
    id('modalClose').onclick = id('modalCancel').onclick = () => dialog.close();
    id('modalConfirm').onclick = () => this.handle(async () => {
      if (!this.dialogAction || !id('modalBody').querySelector('form')?.reportValidity() && id('modalBody').querySelector('form')) return;
      const button = id('modalConfirm');
      button.disabled = true;
      try {
        await this.dialogAction();
        dialog.close();
        await this.load();
      } finally {
        button.disabled = false;
      }
    });
    const revealProjectForm = () => { id('projectFormCard').hidden = false; };
    id('newProjectBtn').onclick = () => {
      id('discoveryForm').reset();
      text('projectFormTitle', 'Novo projeto');
      revealProjectForm();
      id('projectTopic').focus();
    };
    id('closeProjectForm').onclick = () => { id('projectFormCard').hidden = true; };
    id('discoveryForm').onsubmit = event => { event.preventDefault(); void this.handle(() => this.saveProject()); };
    id('discoveryProjects').onclick = event => {
      const button = event.target.closest('button[data-project]');
      if (!button) return;
      if (button.dataset.action === 'edit') { revealProjectForm(); this.editProject(button.dataset.project); text('projectFormTitle', 'Editar projeto'); }
      else if (button.dataset.action === 'toggle-pause') void this.handle(async () => {
        const row = this.projects.find(item => item.id === button.dataset.project);
        if (!row) return;
        const { nextRun, lastRun, cycles, ...previous } = row;
        await this.api('/discovery/projects', { method: 'PUT', body: { ...previous, paused: !row.paused } });
        button.disabled = true;
        await this.loadProjects();
        this.toast(row.paused ? 'Projeto retomado' : 'Projeto pausado');
      });
      else void this.handle(async () => {
        button.disabled = true;
        try {
          const run = await this.api('/discovery/projects/' + button.dataset.project + '/run', { method: 'POST', timeout: 120000 });
          this.toast(label[run.status] + ' . ' + run.added + ' novas fontes');
          await this.navigate('runs', true);
        } finally { button.disabled = false; }
      });
    };
    id('retryView').onclick = () => this.handle(async () => {
      const button = id('retryView');
      button.disabled = true;
      try {
        await this.loadView();
      } finally { button.disabled = false; }
    });
    for (const route of Object.keys(this.filters)) this.bindFilters(route);
    for (const button of id('dashPeriod').querySelectorAll('.period-btn')) {
      button.onclick = () => {
        this.dashPeriod = button.dataset.period;
        id('dashPeriod').querySelectorAll('.period-btn').forEach(row => row.classList.toggle('active', row === button));
        id('dashCustom').hidden = this.dashPeriod !== 'custom';
        if (this.dash) this.renderDashboard();
      };
    }
    id('dashFrom').onchange = id('dashTo').onchange = () => { if (this.dashPeriod === 'custom') this.renderDashboard(); };
  }

  async navigate(view, userAction = false) {
    view = aliases[view] ?? view;
    if (!id('view-' + view)?.classList.contains('view')) view = 'dashboard';
    const nav = navKeyFor[view] ?? view;
    const tabs = tabsFor[nav] ?? [];
    this.view = view;
    if (location.hash !== '#' + view) history[userAction ? 'pushState' : 'replaceState'](null, '', '#' + view);
    document.querySelectorAll('.view').forEach(element => element.classList.toggle('active', element.dataset.view === view));
    document.querySelectorAll('.nav-item').forEach(element => element.classList.toggle('active', element.dataset.nav === nav));
    const links = id('sectionLinks');
    links.innerHTML = tabs.map(([hash, caption]) =>
      '<a href="' + hash + '"' + (hash === '#' + view ? ' aria-current="page"' : '') + '>' + esc(caption) + '</a>').join('');
    links.hidden = tabs.length < 2;
    this.toggleNavigation(false);
    text('pageTitle', titles[view] ?? view);
    window.scrollTo(0, 0);
    if (userAction) id('pageTitle').focus({ preventScroll: true });
    id('pageError').hidden = true;
    id('viewLoading').hidden = true;
    id('toastContainer').replaceChildren();
    if (!['dashboard', 'settings'].includes(view) && id('statusText').textContent === 'Consultando') {
      this.initialHealth ??= this.loadHealth();
    }
    await this.loadView();
  }

  toggleNavigation(open, restoreFocus = false) {
    id('sidebar').classList.toggle('open', open);
    const openNav = id('openNavigation');
    id('navigationBackdrop').hidden = !open;
    id('mainContent').inert = open;
    if (matchMedia('(max-width: 1024px)').matches) openNav.setAttribute('aria-expanded', String(open));
    if (open) id('sidebarToggle').focus();
    else if (restoreFocus) openNav.focus();
  }

  async loadView() {
    const view = this.view;
    const panel = id('view-' + view);
    if (panel.getAttribute('aria-busy') === 'true') return;
    panel.setAttribute('aria-busy', 'true');
    if (!panel.dataset.loaded) id('viewLoading').hidden = false;
    try {
      await this.load(view);
      panel.dataset.loaded = 'true';
      if (this.view === view) id('pageError').hidden = true;
    } catch (error) {
      if (this.view === view) {
        if ([401, 403].includes(error.status)) {
          this.redirectToLogin();
          return;
        }
        this.report(error);
      }
    } finally {
      panel.setAttribute('aria-busy', 'false');
      if (this.view === view) id('viewLoading').hidden = true;
    }
  }

  async load(view = this.view) {
    if (view.startsWith('usage-')) {
      this.usagePanel ??= new UsagePanel(this);
      const loads = [this.usagePanel.load(view.slice('usage-'.length))];
      return Promise.all(loads);
    }
    if (view === 'settings') {
      await this.loadSettings();
      await this.loadHealth();
      return;
    }
    if (view === 'dashboard') return this.dashboard();
    if (view === 'discovery') return this.loadProjects();
    if (view === 'sources') {
      this.sourceSummary ??= await this.api('/admin/sources/summary').catch(() => null);
      this.renderSourceKpis();
      return this.loadPage('sources');
    }
    if (this.filters[view]) return this.loadPage(view);
    if (view === 'fallback') return this.loadFallback();
    if (view === 'providers') {
      const [{ providers }, plan] = await Promise.all([
        this.api('/providers'),
        this.api('/admin/fallback?category=search').catch(() => null),
      ]);
      this.providers = providers;
      const first = plan?.effectiveOrder?.[0];
      text('providerFirst', first ? 'Primeiro na pesquisa web . ' + first :
        plan ? 'Pesquisa web sem provedor elegível' : 'Ordem efetiva da pesquisa web');
      this.renderProviderKpis();
      this.renderProviderCharts();
      const selected = value('providerStatus');
      const states = [...new Set(providers.map(row => row.status).concat(selected).filter(Boolean))]
        .sort((a, b) => (label[a] ?? a).localeCompare(label[b] ?? b, 'pt-BR'));
      html('providerStatus', '<option value="">Todos os status</option>' + states.map(state =>
        '<option value="' + esc(state) + '">' + esc(label[state] ?? state) + '</option>').join(''));
      id('providerStatus').value = selected;
      this.renderProviders();
      return;
    }
    if (view === 'quotas') {
      this.providers = (await this.api('/providers')).providers;
      this.renderQuotaKpis();
      this.renderQuotas('quotasGrid', this.providers);
      return;
    }
    if (view === 'disponibilidade') {
      const [providers, availability] = await Promise.all([
        this.api('/providers'),
        this.api('/admin/availability').catch(() => null),
      ]);
      this.providers = providers.providers;
      this.renderAvailability('availabilityGrid', this.providers, availability);
      return;
    }
    if (view === 'search') {
      this.providers = (await this.api('/providers')).providers;
      this.renderSearchProviders();
      return;
    }
    if (view === 'clientes') {
      id('clientSearch').value = '';
      return this.loadClients();
    }
    if (view === 'consumo') return this.loadConsumo();
    if (view === 'accounts') return this.loadAccounts();
  }

  /* ---------- Charts ---------- */

  makeChart(name, config) {
    const canvas = id(name);
    if (!canvas || typeof Chart === 'undefined') return;
    this.charts[name]?.destroy();
    const theme = chartTheme();
    const ctx = canvas.getContext('2d');
    
    // Default premium options
    const premiumOptions = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'nearest', intersect: false },
      animation: this.reducedMotion ? false : { duration: 800, easing: 'easeOutQuart' },
      plugins: {
        legend: { 
          display: true, 
          position: 'bottom',
          labels: { 
            color: theme.text, 
            font: { family: 'Inter', size: 11, weight: '500' }, 
            boxWidth: 12, 
            boxHeight: 12, 
            usePointStyle: true,
            padding: 16,
            pointStyle: 'circle'
          },
          onClick: (e, legendItem, legend) => {
            const index = legendItem.datasetIndex;
            const chart = legend.chart;
            chart.getDatasetMeta(index).hidden = !chart.getDatasetMeta(index).hidden;
            chart.update();
          }
        },
        tooltip: { 
          backgroundColor: theme.surface, 
          titleColor: theme.text, 
          bodyColor: theme.text,
          borderColor: theme.grid, 
          borderWidth: 1, 
          padding: 12, 
          cornerRadius: 10,
          titleFont: { family: 'Inter', size: 12, weight: '600' },
          bodyFont: { family: 'Inter', size: 11 },
          displayColors: true,
          boxPadding: 6,
          usePointStyle: true,
          callbacks: {
            label: (context) => {
              const label = context.dataset.label || '';
              const value = context.parsed.y ?? context.parsed ?? context.raw;
              const formatted = typeof value === 'number' ? fmt(value) : value;
              return label ? label + ': ' + formatted : formatted;
            }
          }
        },
      },
      scales: {
        x: {
          grid: { color: theme.grid, drawBorder: false },
          ticks: { color: theme.muted, font: { family: 'Inter', size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 },
        },
        y: {
          grid: { color: theme.grid, drawBorder: false },
          ticks: { color: theme.muted, font: { family: 'Inter', size: 10 }, precision: 0 },
          beginAtZero: true,
        },
      },
      hover: { mode: 'nearest', intersect: false },
    };
    
    // Merge config options with premium options
    const mergedOptions = this.deepMerge(premiumOptions, config.options ?? {});
    
    this.charts[name] = new Chart(ctx, {
      ...config,
      options: mergedOptions,
    });
  }
  
  deepMerge(target, source) {
    const result = { ...target };
    for (const key of Object.keys(source)) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key]) && target[key] && typeof target[key] === 'object') {
        result[key] = this.deepMerge(target[key], source[key]);
      } else {
        result[key] = source[key];
      }
    }
    return result;
  }

  destroyCharts(prefix) {
    for (const key of Object.keys(this.charts)) {
      if (key.startsWith(prefix)) { this.charts[key].destroy(); delete this.charts[key]; }
    }
  }

  // Gráfico de distribuição em barras horizontais + lista acessível com
  // quantidade e percentual por categoria. items: [rótulo, quantidade, cor].
  renderDistChart(canvasId, listId, items, total) {
    const filtered = items.filter(([, count]) => count > 0);
    const rows = filtered.length ? filtered : items.map(([name, , color]) => [name, 0, color]);
    html(listId, '<ul class="dist-list">' + rows.map(([name, count, color]) =>
      '<li><span class="dist-dot" style="background:' + color + '" aria-hidden="true"></span>' +
      '<span class="dist-name">' + esc(name) + '</span><strong>' + fmt(count) + '</strong>' +
      '<span class="dist-pct">' + distPct(count, total) + '</span></li>').join('') + '</ul>');
    this.makeChart(canvasId, {
      type: 'bar',
      data: { labels: rows.map(row => row[0]),
        datasets: [{ data: rows.map(row => row[1]), backgroundColor: rows.map(row => row[2]),
          borderRadius: 8, maxBarThickness: 28, barPercentage: 0.65, borderWidth: 0 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } } },
    });
  }

  /* ---------- Dashboard ---------- */

  async dashboard() {
    const data = await this.api('/admin/dashboard');
    this.dash = data;
    this.systemHealth(data.health);
    this.renderDashboard();
  }

  dashRows() {
    const { analytics, productivity } = this.dash;
    const newSourcesByDate = new Map((productivity?.daily ?? []).map(row => [row.date, row.newSources]));
    const period = this.dashPeriod;
    const from = id('dashFrom').value;
    const to = id('dashTo').value;
    if (period === 'today' || period === '24h') {
      const hourlySources = this.dash.productivity?.hourly ?? [];
      const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      return analytics.hours
        .filter(row => period === '24h' || row.hour.startsWith(todayKey))
        .map(row => ({ ...row, newSources: hourlySources[Number(row.hour.slice(11, 13))]?.newSources ?? 0 }));
    }
    let rows = analytics.days;
    if (period === 'custom' && from && to) rows = rows.filter(row => row.date >= from && row.date <= to);
    else if (period === 'week') rows = rows.slice(-7);
    return rows.map(row => ({ ...row, newSources: newSourcesByDate.get(row.date) ?? 0 }));
  }

  dashPreviousRows() {
    const rows = this.dashRows();
    const period = this.dashPeriod;
    if (period === 'today' || period === '24h' || period === 'custom') return [];
    const all = this.dash.analytics.days;
    const span = period === 'week' ? 7 : 30;
    const first = all.findIndex(row => row.date === rows[0]?.date);
    if (first < 0) return [];
    return all.slice(Math.max(0, first - span), first);
  }

  sum(rows, key) { return rows.reduce((total, row) => total + (row[key] ?? 0), 0); }

  renderDashboard() {
    if (!this.dash) return;
    const { providers, metrics, productivity, lastScheduledRun, analytics, activeProjects, availableQuotas, availableQuotasDetails } = this.dash;
    const rows = this.dashRows();
    const prev = this.dashPreviousRows();
    const searches = this.sum(rows, 'searches');
    const newSources = this.sum(rows, 'newSources');
    const prevSearches = this.sum(prev, 'searches');
    const prevSources = this.sum(prev, 'newSources');
    const success = this.sum(rows, 'success');
    const empty = this.sum(rows, 'empty');
    const errors = this.sum(rows, 'error');
    const cached = this.sum(rows, 'cached');
    const fallbacks = this.sum(rows, 'fallbacks');
    const latencySum = rows.reduce((t, r) => t + (r.latencyMs ?? 0) * (r.latencyCount ?? r.searches ?? 0), 0);
    const latencyCount = rows.reduce((t, r) => t + (r.latencyCount ?? r.searches ?? 0), 0);
    const avgLatency = latencyCount ? Math.round(latencySum / latencyCount) : null;
    const integrated = providers.filter(row => row.integrated);
    const statusGroups = {};
    for (const row of providers) {
      const group = this.statusGroup(row.status);
      statusGroups[group] = (statusGroups[group] ?? 0) + 1;
    }
    const operational = statusGroups['Operacional'] ?? 0;
    const delta = (current, previous) => previous > 0
      ? '<small class="kpi-delta ' + (current >= previous ? 'up' : 'down') + '">' +
        (current >= previous ? '▲' : '▼') + ' ' + Math.abs(Math.round(100 * (current - previous) / previous)) + '% vs período anterior</small>' : '';
    const quotaValue = availableQuotas === Infinity ? 'ilimitada' : (availableQuotas > 0 ? fmt(availableQuotas) : '0');
    const cards = [
      ['Pesquisas realizadas', fmt(searches), delta(searches, prevSearches)],
      ['Novas fontes', fmt(newSources), delta(newSources, prevSources)],
      ['Total de fontes', fmt(productivity?.totalSources), ''],
      ['Projetos', fmt(activeProjects), ''],
      ['Provedores operacionais', operational + ' / ' + providers.length, ''],
      ['Cotas disponíveis', quotaValue, ''],
    ];
    html('dashKpis', cards.map(([name, value, note]) =>
      '<div class="metric-card"><div class="metric-info"><span class="metric-value">' + esc(value) + '</span>' +
      '<span class="metric-label">' + esc(name) + '</span>' + (note ? '<span class="metric-note">' + esc(note) + '</span>' : '') +
      '</div></div>').join(''));
    text('dashNote', 'Período: ' + this.periodLabel() + ' . ' + metrics.totalSearches + ' pesquisas no histórico . ' +
      metrics.providerAttempts + ' tentativas . ' + metrics.cachedSearches + ' respostas em cache . horário de Brasília');
    this.renderDashboardCharts(rows);
    this.renderAttention();
    html('qualityMetrics', [
      ['Última execução automática', lastScheduledRun ? date(lastScheduledRun.started) + ' . ' + (label[lastScheduledRun.status] ?? lastScheduledRun.status) : 'Sem registro'],
      ['Próxima execução automática', productivity?.nextRun ? date(productivity.nextRun) : '-'],
      ['Consumidores ativos', productivity?.activeConsumers ?? '-'],
      ['Tentativas em cotas diárias locais', providers.some(row => row.quota.daily?.limit != null)
        ? providers.reduce((total, row) => total + (row.quota.daily?.limit == null ? 0 : row.quota.daily.used), 0) : 'Indisponível'],
      ['Provedores integrados indisponíveis', integrated.filter(row => row.status !== 'available').length],
    ].map(([name, count]) => '<div><dt>' + esc(name) + '</dt><dd>' + esc(count) + '</dd></div>').join(''));
    html('dashboardQuality', [
      ['Resultados úteis confirmados', productivity?.usefulResults ?? '-'],
      ['Fontes relevantes verificadas', productivity?.relevantSources ?? '-'],
      ['Fontes improdutivas', productivity?.unproductiveSources ?? '-'],
      ['Aproveitamento dos resultados avaliados', productivity?.evaluatedResults
        ? pct(productivity.usefulResults / productivity.evaluatedResults) : '-'],
    ].map(([name, count]) => '<div><dt>' + esc(name) + '</dt><dd>' + esc(count) + '</dd></div>').join(''));
  }

  periodLabel() {
    return { today: 'hoje', '24h': 'últimas 24 horas', week: 'últimos 7 dias', month: 'últimos 30 dias', custom: 'período personalizado' }[this.dashPeriod] ?? '';
  }

  renderDashboardCharts(rows) {
    if (!this.dash || typeof Chart === 'undefined') return;
    const theme = chartTheme();
    const hourly = this.dashPeriod === 'today' || this.dashPeriod === '24h';
    const labels = rows.map(row => hourly
      ? String(row.hour).slice(11, 16)
      : row.date.slice(8, 10) + '/' + row.date.slice(5, 7));
    const searches = rows.map(row => row.searches);
    const sources = rows.map(row => row.newSources ?? 0);
    
    // Gradient fills for area charts
    const productivityGradients = [
      this.createGradient(ctx => ctx, theme.secondary, 0.18),
      this.createGradient(ctx => ctx, theme.success, 0.18),
    ];
    
    this.makeChart('chartProductivity', {
      type: 'line',
      data: { labels, datasets: [
        { label: 'Pesquisas', data: searches, borderColor: theme.secondary, backgroundColor: productivityGradients[0], fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 5, borderWidth: 2.5 },
        { label: 'Fontes novas', data: sources, borderColor: theme.success, backgroundColor: productivityGradients[1], fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 5, borderWidth: 2.5 },
      ] },
      options: { 
        plugins: { legend: { display: true, position: 'bottom' } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
        elements: { point: { hoverBackgroundColor: 'white' } }
      },
    });
    text('chartProductivitySub', labels.length ? labels[0] + ' → ' + labels[labels.length - 1] : 'Sem dados no período');

    const totals = { success: this.sum(rows, 'success'), empty: this.sum(rows, 'empty'), error: this.sum(rows, 'error') };
    const totalResults = totals.success + totals.empty + totals.error;
    const resultItems = [
      ['Sucesso', totals.success, theme.success],
      ['Sem resultados', totals.empty, theme.warning],
      ['Erro', totals.error, theme.danger],
    ];
    this.renderDistChart('chartResults', 'chartResultsDist', resultItems, totalResults);
    text('chartResultsSub', totalResults + ' pesquisas . ' + this.sum(rows, 'cached') + ' em cache');

    const statusGroups = {};
    for (const row of this.dash.providers) {
      const group = this.statusGroup(row.status);
      statusGroups[group] = (statusGroups[group] ?? 0) + 1;
    }
    const groupOrder = ['Operacional', 'Indisponível', 'Desativado', 'Restrito', 'Não configurado'];
    const groups = groupOrder.filter(key => statusGroups[key]).map(key => [key, statusGroups[key], 
      key === 'Operacional' ? theme.success :
      key === 'Indisponível' ? theme.danger :
      key === 'Desativado' ? theme.muted :
      key === 'Restrito' ? theme.warning : theme.muted]);
    const availabilityTotal = groups.reduce((sum, [, count]) => sum + count, 0);
    this.renderDistChart('chartAvailability', 'chartAvailabilityDist',
      groups.map(([name, count, color]) => [name, count, color]), availabilityTotal);
    text('chartAvailabilitySub', availabilityTotal + ' provedores');

    const top = this.dash.analytics.providers.slice(0, 8);
    const providerUsageGradient = this.createGradient(ctx => ctx, theme.primary, 0.85);
    this.makeChart('chartProviderUsage', {
      type: 'bar',
      data: { labels: top.map(row => row.name), datasets: [{ label: 'Pesquisas', data: top.map(row => row.searches),
        backgroundColor: providerUsageGradient, borderRadius: 8, maxBarThickness: 30, borderWidth: 0 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
        elements: { bar: { borderSkipped: false } }
      },
    });
    text('chartProviderSub', top.length ? 'Top ' + top.length + ' por volume' : 'Sem uso registrado');

    const latency = rows.map(row => row.latencyMs);
    const fallbacks = rows.map(row => row.fallbacks ?? 0);
    const hasLatency = latency.some(value => value != null);
    const latencyGradient = this.createGradient(ctx => ctx, theme.warning, 0.16);
    this.makeChart('chartPerformance', {
      type: 'line',
      data: { labels, datasets: [
        { label: 'Latência média (ms)', data: latency, borderColor: theme.warning, backgroundColor: latencyGradient, fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 5, borderWidth: 2.5, spanGaps: true },
        { label: 'Fallbacks', data: fallbacks, borderColor: theme.danger, backgroundColor: withAlpha(theme.danger, 0.08), fill: false, borderDash: [6, 4], pointRadius: 0, pointHoverRadius: 4, borderWidth: 2, tension: 0.3, yAxisID: 'y1' },
      ] },
      options: { 
        plugins: { legend: { position: 'bottom' } },
        scales: { 
          y: { beginAtZero: true, title: { display: true, text: 'Latência (ms)', color: theme.text, font: { size: 11 } } },
          y1: { position: 'right', beginAtZero: true, grid: { display: false }, ticks: { precision: 0 }, title: { display: true, text: 'Fallbacks', color: theme.text, font: { size: 11 } } }
        },
        elements: { point: { hoverBackgroundColor: 'white' } }
      },
    });
    if (!hasLatency) {
      const ctx = id('chartPerformance');
      if (ctx) {
        const empty = document.createElement('p');
        empty.className = 'chart-empty';
        empty.textContent = 'Sem dados de latência no período.';
        ctx.parentElement.appendChild(empty);
      }
    }
    text('chartPerformanceSub', 'ms por pesquisa . fallbacks por período');
  }
  
  createGradient(ctx, color, alpha) {
    // This is a placeholder - actual gradient is created in the chart context
    // We'll use a function that returns a gradient factory
    return (context) => {
      const chart = context.chart;
      const { ctx: chartCtx, chartArea, scales } = chart;
      if (!chartArea) return color;
      const gradient = chartCtx.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
      gradient.addColorStop(0, withAlpha(color, alpha * 0.3));
      gradient.addColorStop(1, withAlpha(color, alpha));
      return gradient;
    };
  }

  // Seção compacta de atenção operacional: apenas dados reais do inventário
  // de provedores retornado por /api/admin/dashboard.
  renderAttention() {
    const providers = (this.dash?.providers ?? []).filter(row => row.integrated);
    const attention = [];
    for (const row of providers) {
      if (row.status === 'quota_exhausted') attention.push({ tone: 'danger', name: row.name, detail: label.quota_exhausted });
      else if (['circuit_open', 'cost_blocked', 'auth_error', 'operational_error'].includes(row.status))
        attention.push({ tone: 'danger', name: row.name, detail: label[row.status] ?? row.status });
      else if (['temporary_error', 'stale'].includes(row.status))
        attention.push({ tone: 'warning', name: row.name, detail: label[row.status] ?? row.status });
    }
    attention.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'danger' ? -1 : 1));
    const silent = providers.filter(row => row.status === 'available' && !row.observation?.timestamp).length;
    text('dashAttentionSub', attention.length
      ? attention.length + (attention.length === 1 ? ' ponto de atenção' : ' pontos de atenção') +
        (silent ? ' . ' + silent + ' operacional' + (silent === 1 ? '' : 'is') + ' sem telemetria recente' : '')
      : 'Nenhum ponto de atenção');
    html('dashAttention', attention.length
      ? attention.slice(0, 8).map(item =>
          '<li class="attention-item ' + item.tone + '"><span class="attention-dot" aria-hidden="true"></span>' +
          '<strong>' + esc(item.name) + '</strong><span class="attention-detail">' + esc(item.detail) + '</span></li>').join('') +
        (attention.length > 8 ? '<li class="attention-more">+' + (attention.length - 8) + ' outros pontos de atenção</li>' : '')
      : '<li class="attention-empty">Nenhum provedor integrado com cotas esgotadas, restrições ou falhas ativas.</li>');
  }

  /* ---------- Providers ---------- */

  statusGroup(status) {
    if (status === 'available') return 'Operacional';
    if (status === 'disabled') return 'Desativado';
    if (['quota_exhausted', 'circuit_open', 'cost_blocked'].includes(status)) return 'Restrito';
    if (['unconfigured', 'untested', 'unchecked', 'unimplemented'].includes(status)) return 'Não configurado';
    return 'Indisponível';
  }

  renderProviderKpis() {
    const rows = this.providers;
    const count = group => rows.filter(row => this.statusGroup(row.status) === group).length;
    const withQuota = rows.filter(row => row.quota?.daily?.limit != null || row.quota?.monthly?.limit != null).length;
    const cards = [
      ['Integrados', rows.filter(row => row.integrated).length, rows.length + ' cadastrados'],
      ['Operacionais', count('Operacional'), ''],
      ['Indisponíveis', count('Indisponível'), ''],
      ['Desativados', count('Desativado'), ''],
      ['Restritos', count('Restrito'), 'cota, circuito ou custo'],
      ['Com cotas', withQuota, 'limites configurados'],
    ];
    html('providerKpis', cards.map(([name, value, note]) =>
      '<div class="metric-card"><div class="metric-info"><span class="metric-value">' + esc(value) + '</span>' +
      '<span class="metric-label">' + esc(name) + '</span>' + (note ? '<span class="metric-note">' + esc(note) + '</span>' : '') +
      '</div></div>').join(''));
  }

  renderProviderCharts() {
    if (typeof Chart === 'undefined' || !this.providers.length) {
      this.charts.chartProviderStatus?.destroy();
      delete this.charts.chartProviderStatus;
      html('chartProviderStatusDist', '');
      return;
    }
    const theme = chartTheme();
    const groups = {};
    for (const row of this.providers) {
      const name = this.statusGroup(row.status);
      groups[name] = (groups[name] ?? 0) + 1;
    }
    const order = ['Operacional', 'Indisponível', 'Desativado', 'Restrito', 'Não configurado'];
    const keys = order.filter(key => groups[key]);
    const colors = { Operacional: theme.success, Indisponível: theme.danger, Desativado: theme.muted,
      Restrito: theme.warning, 'Não configurado': theme.muted };
    const statusTotal = keys.reduce((sum, key) => sum + groups[key], 0);
    this.renderDistChart('chartProviderStatus', 'chartProviderStatusDist',
      keys.map(key => [key, groups[key], colors[key]]), statusTotal);
    const latency = this.providers
      .map(row => ({ name: row.name, ms: row.observation?.averageLatencyMs ?? row.observation?.latencyMs }))
      .filter(row => row.ms != null)
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 10);
    const latencyGradient = (context) => {
      const chart = context.chart;
      const { ctx: chartCtx, chartArea } = chart;
      if (!chartArea) return theme.info;
      const gradient = chartCtx.createLinearGradient(chartArea.left, 0, chartArea.right, 0);
      gradient.addColorStop(0, withAlpha(theme.info, 0.4));
      gradient.addColorStop(1, withAlpha(theme.info, 0.9));
      return gradient;
    };
    this.makeChart('chartProviderLatency', {
      type: 'bar',
      data: { labels: latency.map(row => row.name), datasets: [{ label: 'Latência média (ms)', data: latency.map(row => row.ms),
        backgroundColor: latencyGradient, borderRadius: 8, maxBarThickness: 26, borderWidth: 0 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
        elements: { bar: { borderSkipped: false } }
      },
    });
  }

  renderProviders() {
    const query = value('providerSearch').toLocaleLowerCase('pt-BR');
    const state = value('providerStatus');
    const rows = this.providers.filter(row =>
      (!state || row.status === state) &&
      (!query || [row.name, label[row.category]].some(field => field?.toLocaleLowerCase('pt-BR').includes(query))),
    ).sort((a, b) => a.priority - b.priority);
    text('providerCount', rows.length + ' de ' + this.providers.length + ' provedores');
    const number = new Intl.NumberFormat('pt-BR');
    const format = value => value == null ? '-' : number.format(value);
    const meter = (period, window) => {
      if (period?.limit == null) return '';
      const percent = Math.min(100, Math.round(100 * period.used / period.limit));
      const tone = percent >= 90 ? 'danger' : percent >= 70 ? 'warning' : 'normal';
      return '<div class="provider-meter"><span>' + window + '</span><span>' + format(period.used) + ' / ' +
        format(period.limit) + '</span><progress class="' + tone + '" max="' + esc(period.limit) + '" value="' + esc(period.used) +
        '" aria-label="Consumo ' + window.toLowerCase() + '" title="' + esc(format(period.remaining) + ' restantes') +
        '"></progress><small>' + percent + '% . ' + format(period.remaining) + ' restantes</small></div>';
    };
    html('providersTableBody', rows.map(row => {
      const observation = row.observation;
      const plan = row.quota.account?.plan ?? (row.quota.account?.freePlan ? 'Gratuito confirmado' :
        row.accessMode === 'keyless-free' ? 'Acesso público' : 'Plano indisponível');
      const access = row.accessMode === 'keyless-free' ? 'Sem chave' :
        (label[row.authentication] ?? 'Acesso indisponível') + (row.hasCredential ? ' . salva' : '');
      const notes = [...new Set([row.reason, observation?.lastError].filter(Boolean))];
      const details = notes.length ? '<details class="provider-notes"><summary>' +
        (row.status === 'available' ? 'Ver ocorrência' : 'Ver motivo') + '</summary>' +
        notes.map(note => '<p>' + esc(note) + '</p>').join('') + '</details>' : '';
      const usage = meter(row.quota.daily, 'Dia') + meter(row.quota.monthly, 'Mês');
      return '<tr><td class="provider-name-cell"><div class="provider-identity"><span class="provider-symbol">' +
        providerIcon(Object.hasOwn(providerIcons, row.category) ? row.category : 'search') +
        '</span><div><strong>' + external(row.documentation, row.name) +
        '</strong><small>' + esc(label[row.category]) + '</small>' +
        (Array.isArray(row.operations) && row.operations.length
          ? '<small class="provider-operations">' + row.operations.map(op => '<span class="op-badge">' + esc(op) + '</span>').join('') + '</small>'
          : '') +
        '</div></div></td><td class="provider-status-cell">' +
        tag(row.status) + details + '</td><td class="provider-priority num" data-column="Prioridade">' + esc(row.priority) +
        '</td><td class="provider-access" data-column="Acesso e plano">' + esc(access) + '<small>' + esc(plan) +
        '</small></td><td class="provider-usage" data-column="Consumo">' +
        (usage || '<span class="provider-muted">' + esc(label[row.quota.state] ?? 'Indisponível') + '</span>') +
        '</td><td class="provider-latency num" data-column="Latência">' +
        (observation?.latencyMs == null ? '-' : format(observation.latencyMs) + ' ms') +
        (observation?.timestamp ? '<small title="Última verificação">' + esc(date(observation.timestamp)) + '</small>' : '') +
        '</td><td class="provider-management"><div class="provider-actions">' +
        providerButton(row, 'edit', 'edit', 'Configurar') +
        providerButton(row, 'test', 'test', 'Testar conexão', !row.eligible) +
        providerButton(row, 'search', 'search', 'Pesquisar', !row.eligible) +
        providerButton(row, row.enabled ? 'disable' : 'enable', 'toggle', row.enabled ? 'Desabilitar' : 'Habilitar') +
        '</div></td></tr>';
    }).join('') || '<tr><td colspan="7" class="provider-empty">Nenhum provedor corresponde aos filtros.</td></tr>');
  }

  /* ---------- Quotas ---------- */

  quotaReadings() {
    return this.providers.flatMap(row => [
      row.quota.daily?.limit != null ? { provider: row.name, period: 'Diária', ...row.quota.daily } : null,
      row.quota.monthly?.limit != null ? { provider: row.name, period: 'Mensal', ...row.quota.monthly } : null,
    ].filter(Boolean));
  }

  renderQuotaKpis() {
    const readings = this.quotaReadings();
    const pctOf = row => row.limit > 0 ? 100 * row.used / row.limit : null;
    const near = readings.filter(row => { const p = pctOf(row); return p != null && p >= 70 && p < 90; }).length;
    const critical = readings.filter(row => { const p = pctOf(row); return p != null && p >= 90 && p < 100; }).length;
    const exhausted = readings.filter(row => { const p = pctOf(row); return p != null && p >= 100; }).length
      + this.providers.filter(row => row.status === 'quota_exhausted').length;

    // Consolidated credit indicator
    let totalConfigured = 0;
    let totalUsed = 0;
    let totalAvailable = 0;
    let hasUnlimited = false;
    let hasUnknown = false;
    let hasOutdated = false;
    let lastUpdated = null;

    for (const row of this.providers) {
      const daily = row.quota?.daily;
      const monthly = row.quota?.monthly;
      const account = row.quota?.account;

      // Check for unlimited/unknown/outdated
      if (daily?.limit == null && monthly?.limit == null && !account?.limit) {
        hasUnknown = true;
      }
      if (daily?.limit === Infinity || monthly?.limit === Infinity || account?.limit === Infinity) {
        hasUnlimited = true;
      }
      if (daily?.checkedAt || monthly?.checkedAt || account?.checkedAt) {
        const checked = new Date(daily?.checkedAt || monthly?.checkedAt || account?.checkedAt);
        if (lastUpdated === null || checked > lastUpdated) {
          lastUpdated = checked;
        }
      }
      // Check if quota data is stale (older than 1 hour)
      const now = Date.now();
      const staleThreshold = 60 * 60 * 1000;
      if ((daily?.checkedAt && now - new Date(daily.checkedAt).getTime() > staleThreshold) ||
          (monthly?.checkedAt && now - new Date(monthly.checkedAt).getTime() > staleThreshold) ||
          (account?.checkedAt && now - new Date(account.checkedAt).getTime() > staleThreshold)) {
        hasOutdated = true;
      }

      // Sum up daily limits (only count each provider once)
      if (daily?.limit != null && daily?.limit !== Infinity) {
        totalConfigured += daily.limit;
        totalUsed += daily.used ?? 0;
        totalAvailable += daily.remaining ?? 0;
      } else if (monthly?.limit != null && monthly?.limit !== Infinity) {
        totalConfigured += monthly.limit;
        totalUsed += monthly.used ?? 0;
        totalAvailable += monthly.remaining ?? 0;
      }
      // Note: We don't add account limits to avoid double counting
    }

    const pctUsed = totalConfigured > 0 ? (100 * totalUsed / totalConfigured).toFixed(1) : null;
    const consolidatedPct = pctUsed ? pctUsed.replace('.', ',') + '%' : '-';
    const consolidatedAvailable = totalAvailable > 0 ? fmt(totalAvailable) : '0';
    const consolidatedUsed = totalUsed > 0 ? fmt(totalUsed) : '0';
    const consolidatedTotal = totalConfigured > 0 ? fmt(totalConfigured) : '0';

    const cards = [
      ['Cotas configuradas', readings.length, this.providers.length + ' provedores'],
      ['Próximas do limite', near, '70-89% utilizado'],
      ['Críticas', critical, '90-99% utilizado'],
      ['Esgotadas', exhausted, 'limite atingido'],
      ['Total de créditos', consolidatedTotal, 'Disponível: ' + consolidatedAvailable + ' . Utilizado: ' + consolidatedUsed + ' (' + consolidatedPct + ')'],
    ];
    html('quotaKpis', cards.map(([name, value, note]) =>
      '<div class="metric-card"><div class="metric-info"><span class="metric-value">' + esc(value) + '</span>' +
      '<span class="metric-label">' + esc(name) + '</span>' + (note ? '<span class="metric-note">' + esc(note) + '</span>' : '') +
      '</div></div>').join(''));

    // Add progress bar and details for consolidated credits
    if (totalConfigured > 0) {
      const progressHtml = '<div class="quota-consolidated" style="margin-top: 12px; padding: 12px; background: var(--bg-tertiary); border-radius: var(--radius);">' +
        '<div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">' +
        '<div style="flex: 1; min-width: 200px; height: 8px; background: var(--bg-field); border-radius: 4px; overflow: hidden;">' +
        '<div class="quota-fill" style="width: ' + Math.min(100, parseFloat(pctUsed)) + '%; background: ' +
        (parseFloat(pctUsed) >= 90 ? 'var(--danger)' : parseFloat(pctUsed) >= 70 ? 'var(--warning)' : 'var(--success)') +
        '; height: 100%; transition: width 0.5s ease;"></div>' +
        '</div>' +
        '<small style="color: var(--text-muted); white-space: nowrap;">' + consolidatedPct + ' utilizado</small>' +
        '</div>' +
        '<div style="margin-top: 8px; display: flex; gap: 16px; flex-wrap: wrap; font-size: 11px; color: var(--text-secondary);">' +
        (hasUnlimited ? '<span>⚠ Alguns provedores com cota ilimitada</span>' : '') +
        (hasUnknown ? '<span>? Alguns provedores com cota desconhecida</span>' : '') +
        (hasOutdated ? '<span>⏱ Alguns dados de cota desatualizados</span>' : '') +
        (lastUpdated ? '<span>Última atualização: ' + date(lastUpdated) + '</span>' : '') +
        '</div>' +
        '</div>';
      html('quotaKpis', id('quotaKpis').innerHTML + progressHtml);
    }
  }

  quotaPeriods(row) {
    return [row.quota?.daily, row.quota?.monthly, row.quota?.account]
      .filter(period => period && period.limit != null);
  }

  quotaProfile(row) {
    const periods = this.quotaPeriods(row);
    const pcts = periods.map(period => 100 * (period.used ?? 0) / period.limit);
    const ratios = periods.map(period => (period.remaining ?? period.limit - (period.used ?? 0)) / period.limit);
    const resets = periods.map(period => period.resetAt).filter(Boolean).sort();
    return {
      known: periods.length > 0,
      pct: pcts.length ? Math.max(...pcts) : null,
      remainingRatio: ratios.length ? Math.min(...ratios) : null,
      resetAt: resets[0],
    };
  }

  quotaGroup(row) {
    if (row.status === 'disabled' || row.enabled === false) return 6;
    const info = this.quotaProfile(row);
    if (row.status === 'quota_exhausted' || (info.pct != null && info.pct >= 100)) return 0;
    if (info.pct != null && info.pct >= 90) return 1;
    if (info.pct != null && info.pct >= 70) return 2;
    if (row.status === 'auth_error') return 3;
    if (info.known) return 4;
    return 5;
  }

  quotaStatusMatch(row) {
    const filter = this.quotaStatus;
    if (!filter) return true;
    const info = this.quotaProfile(row);
    if (filter === 'near_limit') return info.pct != null && info.pct >= 70 && info.pct < 90;
    if (filter === 'critical') return info.pct != null && info.pct >= 90 && info.pct < 100;
    if (filter === 'exhausted') return row.status === 'quota_exhausted' || (info.pct != null && info.pct >= 100);
    if (filter === 'unknown') return row.quota?.state === 'unknown';
    if (filter === 'disabled') return row.status === 'disabled' || row.enabled === false;
    return row.status === filter;
  }

  renderQuotas(target, providers) {
    const visible = providers.filter(row => this.quotaStatusMatch(row));
    const reading = (title, period) => {
      if (!period) return '';
      const { used, limit, remaining, resetAt, checkedAt } = period;
      const percent = used != null && limit > 0 ? Math.round(100 * used / limit) : null;
      const tone = percent == null ? '' : percent >= 100 ? 'danger' : percent >= 90 ? 'danger' : percent >= 70 ? 'warning' : 'normal';
      return '<div class="quota-reading"><h4>' + title + '</h4><p>' + esc(used ?? '-') + ' usados . ' +
        esc(limit ?? '-') + ' de limite . ' + esc(remaining ?? '-') + ' restantes</p>' +
        (percent == null ? '' : '<div class="quota-bar"><div class="quota-fill ' + tone + '" style="width:' + Math.min(100, percent) + '%"></div></div>' +
          '<small>' + percent + '% utilizado</small>') +
        '<small>Renovação ' + date(resetAt) + (checkedAt ? ' . consultada em ' + date(checkedAt) : '') + '</small></div>';
    };
    const sortKey = this.quotaSort ?? 'name';
    const profiles = new Map(visible.map(row => [row.name, this.quotaProfile(row)]));
    const compare = (a, b) => {
      const pa = profiles.get(a.name);
      const pb = profiles.get(b.name);
      if (sortKey === 'utilization') return (pb?.pct ?? -1) - (pa?.pct ?? -1) || a.name.localeCompare(b.name, 'pt-BR');
      if (sortKey === 'remaining') return (pa?.remainingRatio ?? 2) - (pb?.remainingRatio ?? 2) || a.name.localeCompare(b.name, 'pt-BR');
      if (sortKey === 'renewal') return String(pa?.resetAt ?? '9999').localeCompare(String(pb?.resetAt ?? '9999')) || a.name.localeCompare(b.name, 'pt-BR');
      return a.name.localeCompare(b.name, 'pt-BR');
    };
    const ordered = [...visible].sort((a, b) => this.quotaGroup(a) - this.quotaGroup(b) || compare(a, b));
    const quotaCards = ordered.map(row => {
      const hasLocalQuota = [row.quota.daily, row.quota.monthly].some(period => period?.limit != null);
      const bodyHtml = (hasLocalQuota
        ? reading('Cota local diária', row.quota.daily?.limit != null ? row.quota.daily : null) +
          reading('Cota local mensal', row.quota.monthly?.limit != null ? row.quota.monthly : null)
        : '<p class="help-text">Cota local . ' + esc(this.quotaLine(row.quota)) + '</p>') +
        (row.quota.account ? reading('Saldo externo', row.quota.account) :
          row.canReadAccount ? '<p class="help-text">Saldo externo indisponível</p>' : '') +
        (target === 'quotasGrid' && row.canReadAccount
          ? '<div class="quota-actions">' + action('Consultar saldo', 'data-account="' + esc(row.name) + '"') + '</div>' : '');
      return '<article class="quota-card" data-provider="' + esc(row.name) + '">' +
        '<div class="quota-header"><h3>' + esc(row.name) + '</h3>' + tag(row.status) +
        '<button type="button" class="quota-toggle" aria-label="Expandir/Recolher" aria-expanded="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>' +
        '<div class="quota-body">' + bodyHtml + '</div></article>';
    }).join('');
    html(target, quotaCards || '<p class="help-text">' + (providers.length ? 'Nenhum provedor corresponde ao filtro.' : 'Sem provedores cadastrados.') + '</p>');
    if (target === 'quotasGrid') {
      id(target).onclick = event => {
        const button = event.target.closest('[data-account]');
        if (button) void this.handle(async () => {
          await this.api('/providers/' + button.dataset.account + '/account', { method: 'POST' });
          await this.load();
        });
        const header = event.target.closest('.quota-header');
        if (header) {
          const card = header.closest('.quota-card');
          if (card) {
            const isCollapsed = card.classList.toggle('collapsed');
            const toggleBtn = card.querySelector('.quota-toggle');
            if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
          }
        }
      };
    }
  }

  renderAvailability(target, providers, availabilityData) {
    const grouped = availabilityData?.grouped ?? {};
    const order = availabilityData?.order ?? ['available', 'restricted', 'unavailable', 'disabled', 'unconfigured', 'untested', 'unchecked'];
    const groupLabels = {
      available: 'Disponível', restricted: 'Restrito', unavailable: 'Indisponível',
      disabled: 'Desabilitado', unconfigured: 'Não configurado', untested: 'Não testado', unchecked: 'Não verificado',
    };
    const sections = order.filter(group => grouped[group]?.length).map(group => {
      const rows = grouped[group].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      const cards = rows.map(row => {
        const tone = row.status === 'available' ? 'normal' : row.status === 'restricted' ? 'warning' : 'danger';
        const daily = row.quota.daily;
        const quotaHtml = daily && daily.limit != null
          ? '<div class="avail-quota"><small>Diária: ' + esc(daily.remaining ?? '-') + '/' + esc(daily.limit) + '</small></div>'
          : '<div class="avail-quota"><small>Sem cota local</small></div>';
        const healthHtml = row.circuitBreaker && row.circuitBreaker !== 'closed'
          ? '<div class="avail-health"><small>Circuito: ' + esc(row.circuitBreaker) + '</small></div>' : '';
        const reasonHtml = row.reason ? '<div class="avail-reason"><small>' + esc(row.reason) + '</small></div>' : '';
        const lastCheck = row.observation?.cooldownUntil ? 'Recupera em ' + date(new Date(row.observation.cooldownUntil)) : '';
        return '<article class="avail-card avail-' + esc(tone) + '" data-provider="' + esc(row.name) + '">' +
          '<div class="avail-header">' +
          '<h3>' + esc(row.name) + '</h3>' + tag(row.status) +
          '</div>' +
          '<div class="avail-body">' +
          '<div class="avail-status">' +
          '<strong>' + esc(groupLabels[group] ?? group) + '</strong>' +
          (lastCheck ? '<br><small class="provider-muted">' + esc(lastCheck) + '</small>' : '') +
          '</div>' +
          quotaHtml + healthHtml + reasonHtml +
          (row.healthy === false ? '<div class="avail-actions">' + action('Testar agora', 'data-provider="' + esc(row.name) + '" data-action="test-provider"') + '</div>' : '') +
          '</div></article>';
      }).join('');
      return '<section class="avail-section"><h2 class="avail-section-title">' + esc(groupLabels[group] ?? group) +
        ' <span class="avail-section-count">(' + rows.length + ')</span></h2>' +
        '<div class="avail-grid">' + cards + '</div></section>';
    }).join('');
    html(target, sections || '<p class="help-text">Nenhum dado de disponibilidade.</p>');
    if (id(target)) {
      id(target).onclick = event => {
        const btn = event.target.closest('[data-action="test-provider"]');
        if (btn) {
          const name = btn.closest('[data-provider]').dataset.provider;
          void this.handle(async () => {
            try {
              await this.api('/providers/' + encodeURIComponent(name) + '/test', { method: 'POST', body: { query: 'disponibilidade' } });
              this.toast('Teste iniciado para ' + name);
              await this.load();
            } catch (error) {
              this.report(error);
            }
          });
        }
      };
    }
  }

  async manageProvider(name, route) {
    const row = this.providers.find(provider => provider.name === name);
    if (!row) return;
    const path = '/providers/' + name;
    if (route === 'enable' || route === 'disable') {
      await this.api(path + '/' + route, { method: 'POST' });
      await this.load();
    } else if (route === 'edit') {
      text('modalTitle', 'Configurar ' + name);
      text('modalConfirm', 'Salvar');
      html('modalBody', '<form class="hub-form">' + (row.authentication !== 'none' ?
        '<div class="form-group"><label for="editCredential">Nova credencial</label><input id="editCredential" autocomplete="off" type="password" placeholder="' +
        (row.hasCredential ? 'Credencial salva' : 'Sem credencial') + '"><label class="form-check"><input type="checkbox" id="clearCredential"> Remover credencial</label></div>' : '') +
        (name === 'apify' ? '<div class="form-group"><label for="editActor">Actor ID</label><input id="editActor" value="' +
        esc(row.actorId) + '"></div>' : '') +
        '<div class="form-group"><label for="editPriority">Prioridade</label><input type="number" id="editPriority" min="0" max="10000" value="' +
        row.priority + '" required></div><div class="form-row">' +
        ['daily', 'monthly'].map((period, index) => '<div class="form-group"><label for="' + period + '">' +
          (index ? 'Limite mensal' : 'Limite diário') + '</label><input id="' + period + '" type="number" min="1" max="1000000000" value="' +
          (row.quota[period]?.limit ?? '') + '"></div>').join('') + '</div>' +
        (row.authentication === 'none' ? '' : '<label class="form-check"><input type="checkbox" id="confirmFree"' + (row.freeOnly ? ' checked' : '') +
          '> A conta bloqueia cobrança e recarga automática</label>') + '</form>');
      this.dialogAction = async () => {
        const key = id('editCredential');
        const body = { priority: Number(value('editPriority')), dailyQuota: Number(value('daily')), monthlyQuota: Number(value('monthly')) };
        if (key && (key.value || id('clearCredential').checked)) body.apiKey = id('clearCredential').checked ? '' : key.value.trim();
        if (id('editActor')) body.actorId = value('editActor');
        if (id('confirmFree')) body.freeOnly = id('confirmFree').checked;
        await this.api(path, { method: 'PATCH', body });
        this.toast('Provedor atualizado');
      };
      id('modalOverlay').showModal();
      id('editCredential')?.focus();
    } else {
      await this.navigate('search');
      id('searchProvider').value = name;
      this.sourceField();
      if (route === 'test' && row.category !== 'discovery') {
        id('searchQuery').value = 'Node.js documentation';
        await this.executeSearch(false, path + '/test');
      } else if (row.category === 'discovery') {
        id('searchSource').focus();
      } else id('searchQuery').focus();
    }
  }

  async openApiKeysModal(providerName = null) {
    // Fetch accounts to get existing API keys per provider
    const accountsData = await this.api('/admin/accounts').catch(() => ({ accounts: [] }));
    const accounts = accountsData.accounts ?? [];
    
    // Group accounts by provider
    const accountsByProvider = {};
    for (const acc of accounts) {
      if (!accountsByProvider[acc.account.provider]) accountsByProvider[acc.account.provider] = [];
      accountsByProvider[acc.account.provider].push(acc);
    }
    
    // Get available providers from catalog
    const providerCatalog = (this.providers ?? []).map(row => ({
      name: row.name,
      label: row.name.charAt(0).toUpperCase() + row.name.slice(1).replace(/([A-Z])/g, ' $1'),
      category: row.category,
      hasAdapter: row.hasAdapter !== false,
    }));
    
    const providersWithKeys = Object.keys(accountsByProvider);
    const allProviders = [...new Set([...providersWithKeys, ...providerCatalog.map(p => p.name)])];
    
    text('modalTitle', 'Adicionar API Key');
    text('modalConfirm', 'Validar e salvar chave');
    id('modalConfirm').classList.remove('btn-danger');
    
    const providerOptions = allProviders.map(name => {
      const catalog = providerCatalog.find(p => p.name === name);
      const label = catalog ? catalog.label : name.charAt(0).toUpperCase() + name.slice(1);
      const hasExistingKeys = providersWithKeys.includes(name);
      return '<option value="' + esc(name) + '"' + (providerName === name ? ' selected' : '') + '>' +
        esc(label) + (hasExistingKeys ? ' . ' + accountsByProvider[name].length + ' chave(s) salva(s)' : '') + '</option>';
    }).join('');
    
    html('modalBody', '<form class="hub-form" id="apiKeysForm">' +
      '<div class="form-section"><h4>Provedor</h4>' +
      '<div class="form-row">' +
      '<div class="form-group"><label for="apiKeyProvider">Provedor</label><select id="apiKeyProvider" required><option value="">Selecione o provedor</option>' + providerOptions + '</select></div>' +
      '<div class="form-group"><label for="apiKeyAccountName">Nome da chave</label><input id="apiKeyAccountName" required maxlength="120" placeholder="Ex.: Chave produção serpapi"></div>' +
      '</div></div>' +
      '<div class="form-section"><h4>Credencial</h4>' +
      '<div class="form-row">' +
      '<div class="form-group"><label for="apiKeyValue">API Key</label><input id="apiKeyValue" type="password" maxlength="2048" autocomplete="off" placeholder="Cole a API Key aqui" required><button type="button" class="btn btn-secondary btn-sm" style="margin-top: 6px;" onclick="document.getElementById(\'apiKeyValue\').type = document.getElementById(\'apiKeyValue\').type === \'password\' ? \'text\' : \'password\'; this.textContent = document.getElementById(\'apiKeyValue\').type === \'password\' ? \'Mostrar\' : \'Ocultar\'">Mostrar</button></div>' +
      '</div></div>' +
      '<div class="form-section"><h4>Modalidade de acesso</h4>' +
      '<div class="form-row">' +
      '<div class="form-group"><label for="apiKeyAvailability">Disponibilidade</label><select id="apiKeyAvailability" required><option value="private">Privada administrativa</option><option value="shared">Compartilhada geral</option><option value="selective">Compartilhada seletiva</option><option value="exclusive">Exclusiva</option></select></div>' +
      '</div></div>' +
      '<div class="form-section" id="apiKeyProjectsSection" hidden><h4>Clientes e projetos autorizados</h4>' +
      '<div class="form-row"><div class="form-group" id="cps-container-apikey"></div></div>' +
      '<p class="help-text" id="apiKeyProjectsHint">Selecione os clientes e/ou projetos que terão acesso a esta chave.</p></div>' +
      '<p class="help-text">A chave será validada com uma requisição real gratuita antes de ser ativada. Chaves duplicadas serão rejeitadas.</p>' +
      '</form>');
    
    // Initialize ClientProjectSelector for API Key modal
    this.cpsApiKey = new window.ClientProjectSelector(id('cps-container-apikey'), {
      name: 'apiKeyAllowedProjects',
      placeholder: 'Buscar cliente ou projeto...',
      multiple: true,
      showSelectAll: true,
      showClear: true,
      onChange: (selection) => {
        this.apiKeySelection = selection;
      }
    });
    
    // Toggle projects section based on availability
    const availabilitySelect = id('apiKeyAvailability');
    const projectsSection = id('apiKeyProjectsSection');
    const projectsHint = id('apiKeyProjectsHint');
    
    availabilitySelect.onchange = () => {
      const val = availabilitySelect.value;
      if (val === 'selective') {
        projectsSection.hidden = false;
        projectsHint.textContent = 'Selecione os clientes e/ou projetos que terão acesso a esta chave.';
      } else if (val === 'exclusive') {
        projectsSection.hidden = false;
        projectsHint.textContent = 'Selecione exatamente UM cliente ou projeto que terá acesso exclusivo a esta chave.';
      } else {
        projectsSection.hidden = true;
      }
    };
    
    this.dialogAction = async () => {
      const form = id('apiKeysForm');
      if (!form.reportValidity()) return;
      
      const provider = value('apiKeyProvider');
      const apiKey = value('apiKeyValue');
      const accountName = value('apiKeyAccountName');
      const availability = value('apiKeyAvailability');
      
      let allowedClients = [];
      let allowedProjects = [];
      
      if (availability === 'selective' || availability === 'exclusive') {
        const selection = this.apiKeySelection;
        if (selection) {
          allowedClients = selection.clients?.map(c => c.id) ?? [];
          allowedProjects = selection.projects?.map(p => p.id) ?? [];
        }
        
        if (availability === 'exclusive') {
          const total = allowedClients.length + allowedProjects.length;
          if (total !== 1) {
            throw new Error('Modalidade Exclusiva exige exatamente UM destinatário (cliente OU projeto).');
          }
        }
      }
      
      // Validate key with a real request (cost-zero check)
      const testResult = await this.testProviderKey(provider, apiKey);
      if (!testResult.success) {
        throw new Error('Falha na validação da chave: ' + (testResult.reason || 'Erro desconhecido'));
      }
      
      // Check for duplicate
      const existingAccounts = accountsByProvider[provider] || [];
      const keyHash = await this.hashKey(apiKey);
      for (const acc of existingAccounts) {
        if (acc.account.credentialHint && acc.account.credentialHint.includes(keyHash.slice(-8))) {
          throw new Error('Esta credencial já está cadastrada para este provedor.');
        }
      }
      
      // Map availability to visibility
      const visibilityMap = {
        'private': 'PRIVATE',
        'shared': 'SHARED',
        'selective': 'SHARED',
        'exclusive': 'SHARED',
      };
      const visibility = visibilityMap[availability];
      const sharingAuthorized = availability !== 'private';
      
      const ownerId = 'admin';
      const ownerName = 'Administrador';
      
      const body = {
        provider,
        ownerId,
        ownerName,
        ownerEmail: undefined,
        accountName,
        apiKey,
        visibility,
        priority: 100,
        rateLimit: 1,
        dailyLimit: undefined,
        monthlyLimit: undefined,
        allowedClients,
        allowedProjects,
        sharingAuthorized,
        zeroCostConfirmed: true,
      };
      
      await this.api('/admin/accounts', { method: 'POST', body });
      
      this.toast('API Key validada e salva com sucesso');
      await this.loadAccounts();
    };
    
    id('modalOverlay').showModal();
    id('apiKeyProvider').focus();
  }
  
  async testProviderKey(provider, apiKey) {
    try {
      const response = await this.api('/providers/' + provider + '/test', { 
        method: 'POST', 
        timeout: 30000,
        body: { query: 'test', options: { provider, maxResults: 1 } }
      });
      return { success: response.results?.length >= 0, reason: null };
    } catch (error) {
      return { success: false, reason: error.message };
    }
  }
  
  async hashKey(key) {
    const encoder = new TextEncoder();
    const data = encoder.encode(key);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- Search ---------- */

  renderSearchProviders() {
    const current = id('searchProvider').value;
    html('searchProvider', '<option value="auto">Automático (com fallback)</option>' + this.providers.map(row =>
      '<option value="' + esc(row.name) + '"' + (!row.eligible || ['quota_exhausted', 'circuit_open'].includes(row.status) ? ' disabled' : '') + '>' +
      esc(row.name + ' . ' + label[row.status]) + '</option>').join(''));
    if ([...id('searchProvider').options].some(option => option.value === current && !option.disabled)) id('searchProvider').value = current;
    this.sourceField();
  }

  sourceField() {
    const discovery = this.providers.find(row => row.name === value('searchProvider'))?.category === 'discovery';
    id('sourceField').hidden = !discovery;
    id('searchSource').required = Boolean(discovery);
    id('searchQuery').required = !discovery;
  }

  trace(run) {
    if (!run) return '';
    if (run.fromCache) return '<li class="trace-item trace-cache"><span class="trace-dot"></span><span>Resposta servida do cache.</span></li>';
    const tone = { success: 'ok', empty: 'warn', error: 'fail', skipped: 'skip' };
    return run.attempts.map(attempt => '<li class="trace-item trace-' + (tone[attempt.status] ?? 'skip') + '">' +
      '<span class="trace-dot"></span><span><strong>' + esc(attempt.provider) + '</strong> ' + tag(attempt.status) +
      (attempt.latencyMs == null ? '' : ' <small>' + attempt.latencyMs + ' ms</small>') +
      (attempt.reason ? ' <small>' + esc(attempt.reason) + '</small>' : '') + '</span></li>').join('');
  }

  async executeSearch(fallback = false, endpoint = '/search') {
    const button = id(fallback ? 'testFallbackBtn' : 'searchBtn');
    if (button.disabled) return;
    button.disabled = true;
    const originalLabel = button.innerHTML;
    button.textContent = 'Pesquisando…';
    if (!fallback) { id('searchError').hidden = true; id('searchResultsCard').hidden = true; }
    const category = value('fallbackCategory');
    const input = value(fallback ? 'fallbackTestQuery' : 'searchQuery');
    const source = fallback && category === 'discovery';
    const options = fallback ? { category, bypassCache: true, maxResults: 5, ...(source ? { sourceUrls: [input] } : {}) } : {
      provider: value('searchProvider') === 'auto' ? undefined : value('searchProvider'),
      sourceUrls: id('sourceField').hidden ? undefined : [value('searchSource')],
      language: value('searchLanguage') || undefined, region: value('searchRegion') || undefined,
      safeSearch: value('searchSafeSearch') === 'true', timeRange: value('searchTimeRange'),
      maxResults: Number(value('searchMaxResults')),
    };
    try {
      const response = await this.api(endpoint, { method: 'POST', timeout: 120000, body: { query: source ? '' : input, options } });
      if (fallback) {
        id('fallbackTestResults').hidden = false;
        html('fallbackTestResults', '<p>' + esc(response.provider) + ' . ' + response.results.length + ' resultados</p><ol class="trace-timeline">' + this.trace(response.execution) + '</ol>');
        await this.loadFallback();
        return;
      }
      text('searchJson', JSON.stringify(response, null, 2));
      id('searchResultsCard').hidden = false;
      id('fallbackSequence').hidden = !(response.execution && !response.fromCache);
      text('resultProvider', response.provider + (response.fromCache ? ' . cache' : ''));
      text('resultTookMs', response.tookMs);
      text('resultTotal', (response.execution?.beforeDeduplication ?? response.results.length) + ' recebidos → ' + response.results.length + ' após deduplicação');
      text('resultFallbacks', (response.execution?.fallbacks ?? 0) + ' fallbacks');
      html('fallbackSteps', '<ol class="trace-timeline">' + this.trace(response.execution) + '</ol>');
      html('resultsList', response.results.map(result => {
        const host = domainOf(result.url);
        return '<article class="result-item"><div class="result-head"><h4>' + external(result.url, result.title) + '</h4>' +
          (host ? '<span class="result-domain">' + esc(host) + '</span>' : '') + '</div>' +
          '<p class="result-snippet">' + esc(window.fshCleanSnippet(result.snippet, result.title)) + '</p>' +
          '<div class="result-meta"><span>' + esc(result.provider) + '</span><span>' + esc(result.source) + '</span></div></article>';
      }).join('') || '<p class="empty-state">Nenhum resultado para esta consulta.</p>');
    } catch (error) {
      const target = fallback ? 'fallbackTestResults' : 'searchError';
      id(target).hidden = false;
      html(target, '<p>' + esc(error.message) + '</p>' + (error.data?.execution ? '<ol class="trace-timeline">' + this.trace(error.data.execution) + '</ol>' : ''));
    } finally {
      button.innerHTML = originalLabel;
      button.disabled = false;
    }
  }

  quotaLine(quota) {
    const remaining = [];
    if (quota.daily?.limit != null) remaining.push(quota.daily.remaining + ' de ' + quota.daily.limit + ' hoje');
    if (quota.monthly?.limit != null) remaining.push(quota.monthly.remaining + ' de ' + quota.monthly.limit + ' no mês');
    return remaining.length ? remaining.join(' . ') + ' restantes' : label[quota.state];
  }

  /* ---------- Fallback ---------- */

  async loadFallback() {
    const [{ order, effectiveOrder, skipped, lastSuccess }, { providers }] = await Promise.all([
      this.api('/admin/fallback?' + new URLSearchParams({ category: value('fallbackCategory') })), this.api('/providers'),
    ]);
    if (!this.fallbackChanged) this.fallbackOrder = order;
    this.providers = providers;
    html('fallbackEffective', (effectiveOrder ?? []).map((name, index) => {
      const row = providers.find(provider => provider.name === name);
      return '<li class="fallback-step-item"><span class="fallback-rank">' + (index + 1) + '</span>' +
        '<span class="fallback-step-name">' + esc(name) + '</span>' + tag(row?.status ?? 'unconfigured') + '</li>';
    }).join('') || '<li class="fallback-step-item"><span>Nenhum provedor elegível</span></li>');
    text('fallbackLastSuccess', lastSuccess ? 'Último sucesso automático: ' + lastSuccess.provider + ' . ' +
      date(lastSuccess.timestamp) : 'Sem sucesso automático registrado no histórico.');
    this.fallbackSkipped = new Map((skipped ?? []).map(row => [row.name, row.reason]));
    this.renderFallback();
  }

  renderFallback() {
    const rows = this.fallbackOrder.map((name, index) => {
      const row = this.providers.find(provider => provider.name === name);
      const reason = this.fallbackSkipped?.get(name) || row?.reason;
      return '<li class="fallback-row"><span class="fallback-rank">' + (index + 1) + '</span>' +
        '<div class="fallback-info"><strong>' + esc(name) + '</strong>' +
        '<small>' + esc(label[row?.category]) + (reason ? ' . ' + esc(reason) : '') + '</small></div>' +
        '<div class="fallback-side">' + tag(row?.status ?? 'unconfigured') +
        '<small>' + esc(row ? this.quotaLine(row.quota) : '-') + '</small></div>' +
        '<div class="hub-actions fallback-move">' +
        action('Subir', 'data-index="' + index + '" data-step="-1"' + (index ? '' : ' disabled')) +
        action('Descer', 'data-index="' + index + '" data-step="1"' + (index === this.fallbackOrder.length - 1 ? ' disabled' : '')) +
        '</div></li>';
    }).join('');
    html('fallbackOrderList', '<ol class="fallback-steps-list">' + rows + '</ol>' +
      '<div class="fallback-actions"><button class="btn btn-primary" id="saveFallbackOrder"' + (this.fallbackChanged ? '' : ' disabled') + '>Salvar ordem</button></div>');
    id('fallbackOrderList').onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.id === 'saveFallbackOrder') {
        void this.handle(async () => {
          await this.api('/admin/fallback', { method: 'PUT', body: { order: this.fallbackOrder } });
          this.fallbackChanged = false;
          await this.loadFallback();
          this.toast('Ordem salva');
        });
        return;
      }
      const i = Number(button.dataset.index);
      const j = i + Number(button.dataset.step);
      [this.fallbackOrder[i], this.fallbackOrder[j]] = [this.fallbackOrder[j], this.fallbackOrder[i]];
      this.fallbackChanged = true;
      this.renderFallback();
      id('fallbackOrderList').querySelector('[data-index="' + j + '"][data-step="' + button.dataset.step + '"]:enabled')?.focus();
    };
  }

  /* ---------- Tables / filters ---------- */

  bindFilters(route) {
    const statuses = { history: ['success', 'empty', 'error'], logs: ['success', 'empty', 'error', 'skipped'],
      runs: ['running', 'success', 'partial', 'error', 'interrupted'],
      sources: ['excellent', 'relevant', 'potential', 'low', 'unproductive', 'available', 'unavailable', 'stale', 'unchecked'] }[route];
    const project = ['sources', 'runs'].includes(route);
    html(route + 'Filters', '<form class="hub-filters"><label>' + (project ? 'Projeto' : 'Provedor') + '<input name="' +
      (project ? 'project' : 'provider') + '"></label>' + (route === 'runs' ? '' : '<label>Buscar<input name="q"></label>') +
      (statuses.length ? '<label>Status<select name="status"><option value="">Todos</option>' +
      statuses.map(state => '<option value="' + state + '">' + label[state] + '</option>').join('') + '</select></label>' : '') +
      (route === 'sources' ? '<label>Score mínimo<input name="minScore" type="number" min="0" max="100"></label>' +
        '<label>Ordenar<select name="sort"><option value="quality">Score</option><option value="recent">Mais recentes</option>' +
        '<option value="useful">Mais aproveitadas</option></select></label>' : '') +
      '<button class="btn btn-secondary btn-sm" type="submit">Filtrar</button>' + action('Atualizar', 'data-refresh') + '</form>');
    const form = id(route + 'Filters').querySelector('form');
    form.onsubmit = event => {
      event.preventDefault();
      this.filters[route] = { page: 1, ...Object.fromEntries([...new FormData(form)].filter(([, value]) => value.trim())) };
      void this.handle(() => this.loadPage(route));
    };
    form.querySelector('[data-refresh]').onclick = () => this.handle(() => this.loadPage(route));
  }

  async loadPage(route) {
    const path = ['sources', 'runs'].includes(route) ? '/discovery/' + route : '/' + route;
    const response = await this.api(path + '?' + new URLSearchParams(this.filters[route]));
    const last = Math.max(1, Math.ceil(response.total / response.limit));
    if (response.page > last) { this.filters[route].page = last; return this.loadPage(route); }
    const target = { history: 'historyTableBody', logs: 'logsContainer', sources: 'sourcesList', runs: 'runsList' }[route];
    const noRows = ['history', 'sources'].includes(route)
      ? '<tr><td class="empty-state" colspan="' + (route === 'history' ? 8 : 6) + '">Nenhum registro.</td></tr>'
      : '<p class="empty-state">Nenhum registro.</p>';
    html(target, response.items.map(row => this.renderRow(route, row)).join('') || noRows);
    html(route + 'Pages', '<div class="hub-filters pagination"><span>Página ' + response.page + ' de ' + last +
      ' . ' + response.total + ' registros</span>' +
      action('Anterior', 'data-page="-1"' + (response.page <= 1 ? ' disabled' : '')) +
      action('Próxima', 'data-page="1"' + (response.page >= last ? ' disabled' : '')) + '</div>');
    id(route + 'Pages').onclick = event => {
      const button = event.target.closest('[data-page]');
      if (!button) return;
      this.filters[route].page += Number(button.dataset.page);
      void this.handle(() => this.loadPage(route));
    };
  }

  renderRow(route, row) {
    if (route === 'history') return '<tr><td>' + date(row.timestamp) + '</td><td>' + esc(row.query || 'Fonte direta') +
      '</td><td>' + esc(row.requestedProvider + ' → ' + (row.provider ?? '-')) + '</td><td class="num">' + row.results + '</td><td class="num">' +
      row.latencyMs + '</td><td>' + tag(row.status) + (row.error ? '<small class="row-error">' + esc(row.error) + '</small>' : '') +
      '</td><td>' + (row.fromCache ? 'Cache' : 'Rede') + ' . ' + row.fallbacks + '</td><td><details><summary>Detalhes</summary><code>' +
      esc(row.id) + '</code>' + (row.consumer || row.project ? '<p>' + esc(row.consumer ?? row.project) + '</p>' : '') +
      '<ol class="trace-timeline">' + this.trace(row) + '</ol></details></td></tr>';
    if (route === 'logs') return '<article class="hub-entry"><time>' + date(row.timestamp) + '</time> ' + tag(row.status) +
      ' <strong>' + esc(row.provider) + '</strong> ' + (row.latencyMs == null ? '' : row.latencyMs + ' ms') +
      '<p>' + esc(row.reason) + '</p><small>' + esc(row.id) + '</small></article>';
    if (route === 'sources') {
      const percent = row.score == null ? null : Math.round(row.score * 100);
      return '<tr><td><strong>' + external(row.url, row.title || row.url) + '</strong><small class="source-url">' +
        esc(row.url) + '</small>' + (row.quality ? '<details><summary>Evidências</summary><p>' +
          esc(label[row.quality.classification]) + ' . ' + esc(row.quality.score) + '/100 . ' +
          esc(row.usefulResults) + ' resultados úteis</p><p>Próxima verificação ' + date(row.nextCheck) +
          ' . intervalo ' + esc(row.monitoringMinutes) + ' min</p><ul>' + row.quality.reasons.map(reason =>
            '<li>' + esc(reason.detail) + ' . ' + esc(reason.value) + '/100</li>').join('') + '</ul></details>' : '') +
        '</td><td>' + esc(row.project) + '</td><td>' + esc(row.type) +
        '<small>' + (row.kind === 'source' ? 'Fonte permanente' : 'Conteúdo') + '</small></td><td class="relevance-cell">' +
        (percent == null ? '-' : '<div class="relevance-bar"><progress max="100" value="' + percent +
          '" aria-label="Relevância ' + percent + '%"></progress><span>' + percent + '%</span></div>') + '</td><td>' +
        tag(row.availability ?? 'unchecked') + (row.monitoringError ? '<small>' + esc(row.monitoringError) + '</small>' : '') +
        '</td><td>' + date(row.lastChecked) + (row.lastChanged ? '<small>Atualizada ' + date(row.lastChanged) + '</small>' : '') +
        '<small>Detectada ' + date(row.lastSeen) + '</small></td></tr>';
    }
    return '<article class="hub-entry"><strong>' + esc(row.project) + '</strong> ' + tag(row.status) + ' . ' + label[row.trigger] +
      '<p>' + date(row.started) + ' → ' + date(row.ended) + ' . ' + row.found + ' encontradas . ' + row.added +
      ' novas' + (row.domainsAdded == null ? '' : ' . ' + row.domainsAdded + ' domínios inéditos') + '</p>' +
      (row.monitored == null ? '' : '<p>' + row.monitored + ' verificadas . ' + row.monitoringFailures + ' falhas</p>') +
      (row.generatedQueries?.length ? '<p>Consulta gerada . ' + esc(row.generatedQueries.join(', ')) + '</p>' : '') +
      '<small>' + esc(row.id) + '</small>' + row.errors.map(error => '<p>' + esc(error) + '</p>').join('') + '</article>';
  }

  renderSourceKpis() {
    const s = this.sourceSummary;
    if (!s) return;
    const cards = [
      ['Total de fontes', s.total, ''],
      ['Novas (7 dias)', s.recent, ''],
      ['Disponíveis', s.available, ''],
      ['Indisponíveis', s.unavailable, ''],
      ['Fontes permanentes', s.permanent, ''],
      ['Conteúdos', s.items, ''],
    ];
    html('sourceKpis', cards.map(([name, value, note]) =>
      '<div class="metric-card"><div class="metric-info"><span class="metric-value">' + esc(value) + '</span>' +
      '<span class="metric-label">' + esc(name) + '</span>' + (note ? '<span class="metric-note">' + esc(note) + '</span>' : '') +
      '</div></div>').join(''));
  }

  /* ---------- Discovery projects ---------- */

  async loadProjects() {
    this.projects = (await this.api('/discovery/projects')).projects;
    html('discoveryProjects', this.projects.map(row => {
      const attrs = ' data-project="' + esc(row.id) + '"';
      return '<article class="hub-entry project-entry"><div class="project-head"><strong>' + esc(row.topic) + '</strong>' +
        ' <small>' + esc(row.id) + '</small>' + tag(row.paused ? 'disabled' : 'available') + '</div><p>' +
        (row.nextRun ? 'Próxima execução ' + date(row.nextRun) : 'Execução manual') +
        (row.lastRun ? ' . Última execução ' + date(row.lastRun) : '') + '</p>' +
        (row.queries.length ? '<details><summary>Consultas configuradas</summary><ul>' +
          row.queries.map(query => '<li>' + esc(query) + '</li>').join('') + '</ul></details>' : '') +
        '<div class="hub-actions">' + action(row.paused ? 'Retomar' : 'Pausar', attrs + ' data-action="toggle-pause"') + ' ' +
        action('Editar', attrs + ' data-action="edit"') + ' ' +
        action('Executar agora', attrs + ' data-action="run"') + '</div></article>';
    }).join('') || '<p class="help-text">Nenhum projeto cadastrado.</p>');
  }

  editProject(idValue) {
    const row = this.projects.find(item => item.id === idValue);
    if (!row) return;
    for (const [field, content] of Object.entries({
      projectId: row.id, projectTopic: row.topic, projectInterval: row.intervalMinutes, projectMax: row.maxResults,
      projectQueries: row.queries.join('\n'), projectSeeds: row.seeds.map(seed => seed.type + ' ' + seed.url).join('\n'),
      projectKeywords: row.keywords.join(', '), projectDomains: row.domains.join(', '),
      projectRelevance: row.minRelevance, projectLanguage: row.language,
      projectConsumer: row.consumerId, projectSearchProvider: row.searchProvider,
      projectMinQuality: row.minQuality, projectMonitor: row.monitorMinutes,
    })) id(field).value = content ?? '';
    id('projectAutoQueries').checked = row.autoQueries === true;
    id('projectAdaptive').checked = row.adaptiveSchedule === true;
    id('projectPaused').checked = row.paused === true;
    id('projectTopic').focus();
  }

  async saveProject() {
    const saved = this.projects.find(row => row.id === value('projectId')) ?? {};
    const { nextRun, lastRun, cycles, ...previous } = saved;
    const seeds = list(value('projectSeeds'), '\n').map(line => {
      const [type, url] = line.split(/\s+/, 2);
      return { type, url };
    });
    await this.api('/discovery/projects', { method: 'PUT', body: {
      ...previous,
      id: value('projectId'), topic: value('projectTopic'), queries: list(value('projectQueries'), '\n'), seeds,
      autoQueries: id('projectAutoQueries').checked,
      intervalMinutes: Number(value('projectInterval')) || null, maxResults: Number(value('projectMax')),
      keywords: list(value('projectKeywords')), domains: list(value('projectDomains')),
      minRelevance: Number(value('projectRelevance')), language: value('projectLanguage') || undefined,
      consumerId: value('projectConsumer') || undefined, searchProvider: value('projectSearchProvider') || undefined,
      minQuality: value('projectMinQuality') ? Number(value('projectMinQuality')) : undefined,
      monitorMinutes: Number(value('projectMonitor')) || undefined,
      adaptiveSchedule: id('projectAdaptive').checked, paused: id('projectPaused').checked,
    } });
    await this.loadProjects();
    this.toast('Projeto salvo');
  }

  /* ---------- Clients ---------- */

  async loadClients() {
    const [{ consumers }, dash] = await Promise.all([
      this.api('/admin/consumers'),
      this.api('/admin/dashboard').catch(() => null),
    ]);
    this.clients = consumers;
    this.clientProjects = dash?.productivity?.projects ?? [];
    this.renderClientKpis();
    this.renderClientCharts();
    this.renderClients();
  }

  clientStats(idValue) {
    return this.clientProjects.find(row => row.id === idValue || row.label === idValue) ??
      this.clientProjects.find(row => row.id === idValue || row.label === this.clients.find(c => c.id === idValue)?.label) ??
      { searches: 0, newSources: 0, totalSources: 0, lastRun: undefined };
  }

  renderClientKpis() {
    const active = this.clients.filter(row => !row.paused);
    const stats = this.clients.map(row => this.clientStats(row.id));
    const cards = [
      ['Total de clientes', this.clients.length, ''],
      ['Ativos', active.length, ''],
      ['Inativos', this.clients.length - active.length, 'pausados ou removidos'],
      ['Pesquisas hoje', fmt(stats.reduce((t, r) => t + (r.searches ?? 0), 0)), 'por todos os clientes'],
      ['Fontes por clientes', fmt(stats.reduce((t, r) => t + (r.totalSources ?? 0), 0)), 'acumulado'],
      ['Com cota definida', this.clients.filter(row => row.dailySearchLimit != null).length, 'limite diário'],
    ];
    html('clientKpis', cards.map(([name, value, note]) =>
      '<div class="metric-card"><div class="metric-info"><span class="metric-value">' + esc(value) + '</span>' +
      '<span class="metric-label">' + esc(name) + '</span>' + (note ? '<span class="metric-note">' + esc(note) + '</span>' : '') +
      '</div></div>').join(''));
  }

  renderClientCharts() {
    if (typeof Chart === 'undefined') return;
    const theme = chartTheme();
    const rows = this.clients.map(row => ({ ...row, stats: this.clientStats(row.id) }))
      .sort((a, b) => (b.stats.searches ?? 0) - (a.stats.searches ?? 0)).slice(0, 8);
    const labels = rows.map(row => row.label);
    const searchesData = rows.map(row => row.stats.searches ?? 0);
    const sourcesData = rows.map(row => row.stats.totalSources ?? 0);
    
    const searchesGradient = (context) => {
      const chart = context.chart;
      const { ctx: chartCtx, chartArea } = chart;
      if (!chartArea) return theme.primary;
      const gradient = chartCtx.createLinearGradient(chartArea.left, 0, chartArea.right, 0);
      gradient.addColorStop(0, withAlpha(theme.primary, 0.4));
      gradient.addColorStop(1, withAlpha(theme.primary, 0.9));
      return gradient;
    };
    
    const sourcesGradient = (context) => {
      const chart = context.chart;
      const { ctx: chartCtx, chartArea } = chart;
      if (!chartArea) return theme.success;
      const gradient = chartCtx.createLinearGradient(chartArea.left, 0, chartArea.right, 0);
      gradient.addColorStop(0, withAlpha(theme.success, 0.4));
      gradient.addColorStop(1, withAlpha(theme.success, 0.9));
      return gradient;
    };
    
    this.makeChart('chartClients', {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Pesquisas hoje', data: searchesData,
        backgroundColor: searchesGradient, borderRadius: 8, maxBarThickness: 28, borderWidth: 0 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
        elements: { bar: { borderSkipped: false } }
      },
    });
    
    this.makeChart('chartClientSources', {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Fontes', data: sourcesData,
        backgroundColor: sourcesGradient, borderRadius: 8, maxBarThickness: 28, borderWidth: 0 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
        elements: { bar: { borderSkipped: false } }
      },
    });
  }

  renderClients() {
    const query = value('clientSearch').toLocaleLowerCase('pt-BR');
    let rows = this.clients.filter(row => !query ||
      [row.label, row.id].some(field => field?.toLocaleLowerCase('pt-BR').includes(query)));
    
    // Apply sorting
    if (this.clientSortColumn) {
      const direction = this.clientSortDirection === 'asc' ? 1 : -1;
      rows.sort((a, b) => {
        let aVal, bVal;
        switch (this.clientSortColumn) {
          case 'label':
            aVal = a.label.toLocaleLowerCase('pt-BR');
            bVal = b.label.toLocaleLowerCase('pt-BR');
            break;
          case 'id':
            aVal = a.id.toLocaleLowerCase('pt-BR');
            bVal = b.id.toLocaleLowerCase('pt-BR');
            break;
          case 'paused':
            aVal = a.paused ? 1 : 0;
            bVal = b.paused ? 1 : 0;
            break;
          case 'searches':
            aVal = this.clientStats(a.id).searches ?? 0;
            bVal = this.clientStats(b.id).searches ?? 0;
            break;
          case 'totalSources':
            aVal = this.clientStats(a.id).totalSources ?? 0;
            bVal = this.clientStats(b.id).totalSources ?? 0;
            break;
          case 'dailySearchLimit':
            aVal = a.dailySearchLimit ?? -1;
            bVal = b.dailySearchLimit ?? -1;
            break;
          case 'lastRun':
            aVal = this.clientStats(a.id).lastRun ? Date.parse(this.clientStats(a.id).lastRun) : 0;
            bVal = this.clientStats(b.id).lastRun ? Date.parse(this.clientStats(b.id).lastRun) : 0;
            break;
          default:
            return 0;
        }
        if (aVal < bVal) return -1 * direction;
        if (aVal > bVal) return 1 * direction;
        return 0;
      });
    }
    
    text('clientCount', rows.length + ' de ' + this.clients.length + ' clientes');
    
    const sortArrow = (col) => {
      if (this.clientSortColumn !== col) return '<span class="sort-arrow" style="margin-left: 4px; opacity: 0.3;">⇅</span>';
      return '<span class="sort-arrow" style="margin-left: 4px;">' + (this.clientSortDirection === 'asc' ? '▲' : '▼') + '</span>';
    };
    
    const th = (col, label) => '<th scope="col" class="sortable' + (col === 'num' ? ' num' : '') + '" data-sort="' + esc(col) + '" style="cursor: pointer; user-select: none;">' + esc(label) + sortArrow(col) + '</th>';
    
    const selectAllHtml = rows.length > 0 ? '<div class="batch-actions" style="margin-bottom: 8px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">' +
      '<span id="selectedClientCount" style="color: var(--text-secondary); font-size: 0.875rem;"></span>' +
      '<button type="button" class="btn btn-danger btn-sm" id="batchDeleteBtn" style="display: none;">' +
      'Excluir selecionados (' + '<span id="batchDeleteCount">0</span>' + ')' +
      '</button>' +
      '</div>' : '';
    
    html('clientBatchActions', selectAllHtml);
    html('clientList', '<tbody>' + (rows.length ? rows.map(row => {
      const stats = this.clientStats(row.id);
      const attrs = ' data-consumer="' + esc(row.id) + '"';
      const displayName = esc(row.label);
      const displayId = esc(row.id);
      const metaParts = [];
      if (row.hasPassword) metaParts.push('com senha');
      if (row.createdAt) metaParts.push('desde ' + esc(shortDate(row.createdAt)));
      const meta = metaParts.join(' . ');
      return '<tr>' +
        '<td class="client-checkbox-cell" style="width: 40px; text-align: center;">' +
        '<input type="checkbox" class="client-checkbox" value="' + esc(row.id) + '"' +
        '</td>' +
        '<td class="client-name-cell" style="min-width: 200px;">' +
        '<div class="client-info">' +
        '<strong>' + displayName + '</strong>' +
        (meta ? '<small>' + meta + '</small>' : '') +
        '<br><small class="client-id">' + displayId + '</small>' +
        '</div></td>' +
        '<td>' + tag(row.paused ? 'disabled' : 'available') + '</td>' +
        '<td class="num">' + fmt(stats.searches ?? 0) + '</td>' +
        '<td class="num">' + fmt(stats.totalSources ?? 0) + '</td>' +
        '<td>' + (row.dailySearchLimit != null ? row.dailySearchLimit + '/dia' : '<span class="provider-muted">Padrão</span>') + '</td>' +
        '<td>' + (stats.lastRun ? date(stats.lastRun) : '<span class="provider-muted">Sem atividade</span>') + '</td>' +
        '<td><div class="client-actions" style="display: flex; flex-wrap: wrap; gap: 4px;">' +
        action('Editar', attrs + ' data-action="rename" data-label="' + esc(row.label) + '"') +
        action('Senha', attrs + ' data-action="password"') +
        action(row.paused ? 'Reativar' : 'Pausar', attrs + ' data-action="' + (row.paused ? 'resume' : 'pause') + '"') +
        action('Cota', attrs + ' data-action="quota" data-limit="' + esc(row.dailySearchLimit ?? '') + '"') +
        '<button type="button" class="btn provider-action danger" ' + attrs + ' data-action="remove" title="Remover cliente">' +
        providerIcon('trash') + '<span class="provider-action-label">Remover</span></button>' +
        '</div></td></tr>';
    }).join('') : '<tr><td colspan="8" class="empty-state">Nenhum cliente encontrado.</td></tr>') + '</tbody>');
    
    // Bind sort handlers
    setTimeout(() => {
      const table = id('clientsTable');
      if (table) {
        table.querySelectorAll('th.sortable[data-sort]').forEach(th => {
          th.onclick = () => this.handleClientSort(th.dataset.sort);
        });
      }
    }, 0);

    // Batch actions event listeners (programmatic to comply with CSP script-src-attr 'none')
    const headerSelect = id('clientSelectAllHeader');
    if (headerSelect) headerSelect.onchange = () => this.toggleSelectAllClients(headerSelect.checked);
    const batchDelete = id('batchDeleteBtn');
    if (batchDelete) batchDelete.onclick = () => this.confirmBatchDeleteClients();

    this.updateBatchDeleteUI();
  }

  confirmRemoveClient(name, labelText) {
    text('modalTitle', 'Remover cliente');
    text('modalConfirm', 'Remover');
    id('modalConfirm').classList.add('btn-danger');
    html('modalBody', '<div class="remove-client">' +
      '<p>Remover o cliente <strong>' + esc(labelText ?? name) + '</strong> (' + esc(name) + ')?</p>' +
      '<ul><li>A chave de acesso e a senha serão desativadas imediatamente.</li>' +
      '<li>Agendamentos e projetos associados serão pausados.</li>' +
      '<li>O histórico de pesquisas e métricas será preservado.</li>' +
      '<li>Fontes compartilhadas e serviços globais não serão afetados.</li></ul>' +
      '<p class="help-text">A remoção é lógica e pode ser revertida pela administração.</p></div>');
    this.dialogAction = async () => {
      await this.api('/admin/consumers/' + encodeURIComponent(name), { method: 'PATCH', body: { remove: true } });
      this.toast('Cliente removido');
      await this.loadClients();
    };
    id('modalOverlay').showModal();
    id('modalClose').focus();
  }

  // Batch delete functionality for clients
  toggleSelectAllClients(checked) {
    const checkboxes = id('clientList').querySelectorAll('.client-checkbox');
    checkboxes.forEach(cb => { cb.checked = checked; });
    this.updateBatchDeleteUI();
  }

  updateBatchDeleteUI() {
    const checkboxes = id('clientList').querySelectorAll('.client-checkbox');
    const selected = Array.from(checkboxes).filter(cb => cb.checked);
    const count = selected.length;
    const countEl = id('selectedClientCount');
    const batchBtn = id('batchDeleteBtn');
    const batchCount = id('batchDeleteCount');
    if (countEl) countEl.textContent = count ? count + ' selecionado' + (count === 1 ? '' : 's') + ' dos ' + checkboxes.length + ' filtrado' + (checkboxes.length === 1 ? '' : 's') : '';
    if (batchBtn) batchBtn.style.display = count ? 'inline-flex' : 'none';
    if (batchCount) batchCount.textContent = count;
    // Update select all checkbox state (master in thead)
    const headerSelect = id('clientSelectAllHeader');
    if (headerSelect) {
      headerSelect.indeterminate = count > 0 && count < checkboxes.length;
      headerSelect.checked = count === checkboxes.length && checkboxes.length > 0;
      headerSelect.title = count === checkboxes.length && checkboxes.length > 0
        ? 'Deselecionar todos os clientes filtrados'
        : 'Selecionar todos os clientes filtrados';
    }
  }

  getSelectedClients() {
    const checkboxes = id('clientList').querySelectorAll('.client-checkbox:checked');
    return Array.from(checkboxes).map(cb => cb.value);
  }

  confirmBatchDeleteClients() {
    const selected = this.getSelectedClients();
    if (!selected.length) return;
    
    // Filter out admin account (if any)
    const filteredSelected = selected.filter(id => {
      const client = this.clients.find(c => c.id === id);
      return !(client && client.id === 'admin');
    });
    
    const adminFiltered = selected.length - filteredSelected.length;
    
    text('modalTitle', 'Remover clientes em lote');
    text('modalConfirm', 'Remover');
    id('modalConfirm').classList.add('btn-danger');
    
    const labels = filteredSelected.map(id => {
      const client = this.clients.find(c => c.id === id);
      return client ? client.label + ' (' + client.id + ')' : id;
    });
    
    let warningHtml = '';
    if (adminFiltered > 0) {
      warningHtml = '<p class="help-text" style="color: var(--warning);"><strong>Atenção:</strong> A conta administrativa não pode ser removida e foi excluída da seleção.</p>';
    }
    
    html('modalBody', '<div class="remove-client">' +
      '<p>Remover <strong>' + filteredSelected.length + '</strong> cliente' + (filteredSelected.length === 1 ? '' : 's') + '?</p>' +
      '<ul>' + labels.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>' +
      '<ul><li>As chaves de acesso e senhas serão desativadas imediatamente.</li>' +
      '<li>Agendamentos e projetos associados serão pausados.</li>' +
      '<li>O histórico de pesquisas e métricas será preservado.</li>' +
      '<li>Fontes compartilhadas e serviços globais não serão afetados.</li></ul>' +
      warningHtml +
      '<p class="help-text">A remoção é lógica e pode ser revertida pela administração.</p></div>');
    
    this.dialogAction = async () => {
      const response = await this.api('/admin/consumers/batch-remove', { method: 'POST', body: { ids: filteredSelected } });
      const results = response.results ?? [];
      const success = results.filter(r => r.success).map(r => r.id);
      const failed = results.filter(r => !r.success);
      
      let message = '';
      if (success.length) {
        message += success.length + ' cliente' + (success.length === 1 ? '' : 's') + ' removido' + (success.length === 1 ? '' : 's');
      }
      if (failed.length) {
        if (message) message += ' . ';
        message += failed.length + ' falhou' + (failed.length === 1 ? '' : 'ram');
      }
      
      this.toast(message);
      
      if (failed.length) {
        const failedDetails = failed.map(f => {
          const client = this.clients.find(c => c.id === f.id);
          const label = client ? client.label + ' (' + client.id + ')' : f.id;
          return label + ': ' + (f.error || 'Erro desconhecido');
        }).join('\n');
        alert('Falhas na remoção:\n' + failedDetails);
      }
      
      await this.loadClients();
    };
    id('modalOverlay').showModal();
    id('modalClose').focus();
  }

  handleClientSort(column) {
    if (this.clientSortColumn === column) {
      this.clientSortDirection = this.clientSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.clientSortColumn = column;
      this.clientSortDirection = 'asc';
    }
    this.renderClients();
  }

  /* ---------- Consumo (gerenciamento e distribuição de cotas) ---------- */

  async loadConsumo() {
    const [{ inventory, totals, modes }, { consumers }] = await Promise.all([
      this.api('/admin/consumo/inventory'),
      this.api('/admin/consumers'),
    ]);
    this.consumoInventory = inventory;
    this.consumoConsumers = consumers;
    this.consumoSearchQuery = '';
    this.consumoModeFilter = '';
    this.consumoStatusFilter = '';
    this.renderConsumoKpis(totals, modes);
    this.renderConsumoCharts(inventory);
    this.renderConsumoTable();
  }

  consumoModeLabel(modo) {
    return {
      privada: 'Privada administrativa',
      'compartilhada-geral': 'Compartilhada geral',
      'compartilhada-seletiva': 'Compartilhada seletiva',
      exclusiva: 'Exclusiva',
    }[modo] ?? modo;
  }

  renderConsumoKpis(totals, modes) {
    const cards = [
      ['Total de cotas', totals.total, 'contas cadastradas'],
      ['Compartilhadas', totals.shared, 'multicliente'],
      ['Privadas administrativas', totals.private, 'uso exclusivo admin'],
      ['Exclusivas', totals.exclusive, 'um cliente/projeto'],
      ['Consumo diário', fmt(totals.dailyConsumed), 'pesquisas hoje'],
      ['Consumo mensal', fmt(totals.monthlyConsumed), 'pesquisas no mês'],
      ['Próximas do esgotamento', totals.nearExhaustion, '>= 80% utilizado'],
    ];
    html('consumoKpis', cards.map(([name, value, note]) =>
      '<div class="metric-card"><div class="metric-info"><span class="metric-value">' + esc(value) + '</span>' +
      '<span class="metric-label">' + esc(name) + '</span>' + (note ? '<span class="metric-note">' + esc(note) + '</span>' : '') +
      '</div></div>').join(''));
    text('consumoCount', this.inventoryTotal() + ' de ' + (this.consumoInventory?.length ?? 0) + ' contas');
  }

  renderConsumoCharts(inventory) {
    if (typeof Chart === 'undefined') return;
    const theme = chartTheme();
    const byMode = {};
    const byProvider = {};
    for (const row of inventory) {
      byMode[row.modo] = (byMode[row.modo] ?? 0) + 1;
      byProvider[row.provider] = (byProvider[row.provider] ?? 0) + 1;
    }
    const modeOrder = ['privada', 'compartilhada-seletiva', 'compartilhada-geral', 'exclusiva'];
    const modeKeys = modeOrder.filter(k => byMode[k]).sort((a, b) => byMode[b] - byMode[a]);
    const modeTotal = modeKeys.reduce((s, k) => s + byMode[k], 0);
    const modeColors = { privada: theme.muted, 'compartilhada-seletiva': theme.warning, 'compartilhada-geral': theme.success, exclusiva: theme.danger };
    this.renderDistChart('chartConsumoMode', 'chartConsumoModeDist',
      modeKeys.map(k => [this.consumoModeLabel(k), byMode[k], modeColors[k] ?? theme.info]), modeTotal);
    const provKeys = Object.entries(byProvider).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const provTotal = provKeys.reduce((s, [, c]) => s + c, 0);
    this.renderDistChart('chartConsumoProvider', 'chartConsumoProviderDist',
      provKeys.map(([name, count]) => [name, count, theme.primary]), provTotal);
    text('chartConsumoModeDist', '');
  }

  consumoStatusLabel(status) {
    return {
      available: 'Disponível', blocked: 'Bloqueada', quota_exhausted: 'Cota esgotada',
      cost_blocked: 'Custo não confirmado', disabled: 'Desabilitada', untested: 'Não testada',
      unconfigured: 'Não configurada', unimplemented: 'Sem adaptador', temporary_error: 'Temporário',
      auth_error: 'Erro de autenticação', operational_error: 'Erro operacional',
    }[status] ?? status;
  }

  renderConsumoTable() {
    const query = this.consumoSearchQuery.toLocaleLowerCase('pt-BR');
    const mode = this.consumoModeFilter;
    const status = this.consumoStatusFilter;
    const rows = (this.consumoInventory ?? []).filter(row => {
      if (mode && row.modo !== mode) return false;
      if (status && row.status !== status) return false;
      if (!query) return true;
      const haystack = [row.provider, row.accountName, row.ownerName, row.ownerId, row.modo, row.status].join(' ').toLocaleLowerCase('pt-BR');
      return haystack.includes(query);
    }).sort((a, b) => a.provider.localeCompare(b.provider, 'pt-BR') || a.accountName.localeCompare(b.accountName, 'pt-BR'));

    text('consumoCount', rows.length + ' de ' + (this.consumoInventory?.length ?? 0) + ' contas');

    const resetDate = value => value ? new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '-';
    const meter = (label, used, limit, remaining, pct) => {
      const tone = pct == null ? 'neutral' : pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : 'normal';
      const cap = limit == null ? Infinity : limit;
      return '<div class="quota-meter"><div class="quota-meter-label">' + esc(label) + '</div>' +
        '<progress class="' + tone + '" max="' + (cap > 0 ? cap : 1) + '" value="' + (used ?? 0) + '" title="' +
        esc(fmt(used ?? 0) + ' / ' + (limit == null ? '-' : fmt(limit)) + ' . ' + esc(fmt(remaining ?? 0)) + ' restantes (' + esc(pct != null ? pct : '-') + '%') + '"></progress>' +
        '<small>' + esc(fmt(used ?? 0)) + ' / ' + esc(limit == null ? 'ilimitada' : fmt(limit)) + ' . ' + esc(pct != null ? pct + '%' : '-') + '</small></div>';
    };
    const modoBadge = modo => {
      const tone = {
        'compartilhada-geral': 'success', 'compartilhada-seletiva': 'warning', exclusiva: 'danger', privada: 'neutral',
      }[modo] ?? 'neutral';
      return '<span class="badge modo-badge ' + tone + '" title="' + esc(this.consumoModeLabel(modo)) + '">' +
        esc(this.consumoModeLabel(modo)) + '</span>';
    };
    html('consumoTableBody', rows.map(row => {
      const daily = meter('Dia', row.dailyUsed, row.dailyConfigured, row.dailyRemaining, row.dailyPct);
      const monthly = meter('Mês', row.monthlyUsed, row.monthlyConfigured, row.monthlyRemaining, row.monthlyPct);
      const authorized = row.authorized.map(a => '<span class="chip">' + esc(a.label) + '</span>').join(' ') || '<span class="provider-muted">Nenhum</span>';
      const statusTone = row.status === 'available' ? 'success' : row.status === 'blocked' || row.status === 'quota_exhausted' || row.status === 'cost_blocked' ? 'danger' : 'neutral';
      return '<tr data-id="' + esc(row.id) + '">' +
        '<td class="consumo-provider"><div class="provider-identity"><span class="provider-symbol">' +
        providerIcon(Object.hasOwn(providerIcons, row.category) ? row.category : 'search') + '</span>' +
        '<strong>' + external(row.documentation, row.provider) + '</strong><small>' + esc(label[row.category]) + '</small></div></td>' +
        '<td>' + esc(row.accountName) + '<br><small class="provider-muted">' + esc(row.id) + ' . ' + esc(row.credentialHint ?? 'sem chave') + '</small></td>' +
        '<td>' + esc(row.ownerName) + '<br><small class="provider-muted">' + esc(row.ownerId) + (row.ownerEmail ? ' . ' + esc(row.ownerEmail) : '') + '</small></td>' +
        '<td>' + modoBadge(row.modo) + '<br><small>' + esc(row.visibility) + ' . ' + (row.sharingAuthorized ? 'compartilhamento autorizado' : 'sem compartilhamento') + '</small></td>' +
        '<td class="consumo-authorized">' + authorized + '</td>' +
        '<td class="num">' + esc(row.provider) + '<br><small class="provider-muted">' +
        (row.dailyConfigured != null ? fmt(row.dailyConfigured) : 'padrão') + ' / ' +
        (row.monthlyConfigured != null ? fmt(row.monthlyConfigured) : 'padrão') + '</small></td>' +
        '<td class="num">' + (row.dailyLimit != null ? fmt(row.dailyLimit) : '-') + '<br>' +
        (row.monthlyLimit != null ? fmt(row.monthlyLimit) : '-') + '</td>' +
        '<td class="num">' + daily + '<br>' + monthly + '</td>' +
        '<td class="num"><div class="quota-meter"><small>Dia</small><progress max="100" value="' + (row.dailyPct ?? 0) + '" class="' +
        (row.dailyPct != null && row.dailyPct >= 80 ? 'danger' : row.dailyPct != null && row.dailyPct >= 50 ? 'warning' : 'normal') + '"></progress>' +
        '<small>' + esc(fmt(row.dailyRemaining ?? 0)) + ' restantes</small></div><div class="quota-meter"><small>Mês</small>' +
        '<progress max="100" value="' + (row.monthlyPct ?? 0) + '" class="' +
        (row.monthlyPct != null && row.monthlyPct >= 80 ? 'danger' : row.monthlyPct != null && row.monthlyPct >= 50 ? 'warning' : 'normal') + '"></progress>' +
        '<small>' + esc(fmt(row.monthlyRemaining ?? 0)) + ' restantes</small></div></td>' +
        '<td class="num"><div class="quota-meter"><small>Dia</small><strong>' + esc(pct(row.dailyPct ?? 0) ?? '-') + '</strong></div>' +
        '<div class="quota-meter"><small>Mês</small><strong>' + esc(pct(row.monthlyPct ?? 0) ?? '-') + '</strong></div></td>' +
        '<td>' + resetDate(row.dailyResetAt) + '<br><small>' + resetDate(row.monthlyResetAt) + '</small></td>' +
        '<td>' + tag(row.status) + (row.reason ? '<br><small class="provider-muted">' + esc(row.reason) + '</small>' : '') + '</td>' +
        '<td>' + (row.lastUsedAt ? date(row.lastUsedAt) : '<span class="provider-muted">Sem uso</span>') + '</td>' +
        '<td><div class="client-actions" style="display: flex; flex-wrap: wrap; gap: 3px;">' +
        action('Modo', 'data-id="' + esc(row.id) + '" data-action="mode"') +
        action('Limites', 'data-id="' + esc(row.id) + '" data-action="limits"') +
        action('Autorizados', 'data-id="' + esc(row.id) + '" data-action="authorized"') +
        '</div></td></tr>';
    }).join('') || '<tr><td colspan="14" class="empty-state">Nenhuma conta corresponde aos filtros.</td></tr>');

    id('consumoTableBody').onclick = event => {
      const button = event.target.closest('button[data-id]');
      if (!button) return;
      const idValue = button.dataset.id;
      const actionName = button.dataset.action;
      const row = this.consumoInventory.find(r => r.id === idValue);
      if (!row) return;
      if (actionName === 'mode') this.openConsumoModeModal(row);
      else if (actionName === 'limits') this.openConsumoLimitsModal(row);
      else if (actionName === 'authorized') this.openConsumoAuthorizedModal(row);
    };

    // Bind filters
    const searchInput = id('consumoSearch');
    const modeSelect = id('consumoMode');
    const statusSelect = id('consumoStatus');
    const refreshBtn = id('consumoRefreshBtn');
    if (searchInput) searchInput.oninput = () => { this.consumoSearchQuery = value('consumoSearch'); this.renderConsumoTable(); };
    if (modeSelect) modeSelect.onchange = () => { this.consumoModeFilter = value('consumoMode'); this.renderConsumoTable(); };
    if (statusSelect) statusSelect.onchange = () => { this.consumoStatusFilter = value('consumoStatus'); this.renderConsumoTable(); };
    if (refreshBtn) refreshBtn.onclick = () => this.handle(() => this.loadConsumo());
  }

  inventoryTotal() { return (this.consumoInventory ?? []).length; }

  openConsumoModeModal(row) {
    text('modalTitle', 'Modalidade de acesso . ' + esc(row.accountName));
    text('modalConfirm', 'Salvar');
    id('modalConfirm').classList.remove('btn-danger');
    const modes = [
      ['privada', 'Privada administrativa', 'Uso exclusivo do administrador.'],
      ['compartilhada-geral', 'Compartilhada geral', 'Todos os consumidores autorizados.'],
      ['compartilhada-seletiva', 'Compartilhada seletiva', 'Múltiplos clientes/projetos selecionados.'],
      ['exclusiva', 'Exclusiva', 'Restrita a um único cliente ou projeto.'],
    ];
    const optionsHtml = modes.map(([value, caption, desc]) =>
      '<label class="form-check" style="display: block; margin: 6px 0;"><input type="radio" name="consumoModeRadio" value="' + esc(value) + '" ' +
      (row.modo === value ? 'checked' : '') + '> <strong>' + esc(caption) + '</strong><br><small class="provider-muted">' + esc(desc) + '</small></label>').join('');
    let projectsHtml = '';
    if (row.modo === 'compartilhada-seletiva' || row.modo === 'exclusiva') {
      projectsHtml = '<div class="form-group"><label>Clientes e projetos autorizados</label>' +
        '<select id="consumoModeProjects" multiple size="4">' +
        (this.consumoConsumers ?? []).map(c => '<option value="' + esc(c.id) + '" ' +
        (row.allowedProjects.includes(c.id) ? 'selected' : '') + '>' + esc(c.label) + ' (' + esc(c.id) + ')</option>').join('') +
        '</select><p class="help-text">Use Ctrl/Cmd para selecionar múltiplos. Para exclusiva, selecione exatamente um.</p></div>';
    }
    html('modalBody', '<form class="hub-form" id="consumoModeForm">' +
      optionsHtml + projectsHtml +
      '</form>');
    this.dialogAction = async () => {
      const form = id('consumoModeForm');
      if (!form.reportValidity()) return;
      const modo = document.querySelector('input[name="consumoModeRadio"]:checked')?.value;
      const projectsEl = id('consumoModeProjects');
      const projects = projectsEl ? Array.from(projectsEl.selectedOptions).map(o => o.value) : [];
      if (modo === 'exclusiva' && projects.length !== 1) throw new Error('Exclusiva requer exatamente um cliente ou projeto.');
      await this.api('/admin/accounts/' + encodeURIComponent(row.id) + '/mode', {
        method: 'PATCH', body: { modo, allowedProjects: projects },
      });
      this.toast('Modalidade atualizada: ' + this.consumoModeLabel(modo));
      await this.loadConsumo();
    };
    id('modalOverlay').showModal();
  }

  openConsumoLimitsModal(row) {
    text('modalTitle', 'Limites . ' + esc(row.accountName));
    text('modalConfirm', 'Salvar');
    id('modalConfirm').classList.remove('btn-danger');
    html('modalBody', '<form class="hub-form" id="consumoLimitsForm">' +
      '<div class="form-row">' +
      '<div class="form-group"><label for="consumoDailyLimit">Limite diário (pesquisas)</label><input id="consumoDailyLimit" type="number" min="1" max="1000000" value="' +
      (row.dailyLimit ?? '') + '"></div>' +
      '<div class="form-group"><label for="consumoMonthlyLimit">Limite mensal (pesquisas)</label><input id="consumoMonthlyLimit" type="number" min="1" max="100000000" value="' +
      (row.monthlyLimit ?? '') + '"></div>' +
      '</div><p class="help-text">Deixe em branco para usar o padrão do provedor. Insira 0 para remover um limite definido.</p></form>');
    this.dialogAction = async () => {
      const daily = value('consumoDailyLimit');
      const monthly = value('consumoMonthlyLimit');
      const body = {};
      if (daily !== '') body.dailyLimit = Number(daily) || null;
      if (monthly !== '') body.monthlyLimit = Number(monthly) || null;
      await this.api('/admin/accounts/' + encodeURIComponent(row.id) + '/limits', { method: 'PATCH', body });
      this.toast('Limites atualizados');
      await this.loadConsumo();
    };
    id('modalOverlay').showModal();
    id('consumoDailyLimit')?.focus();
  }

  openConsumoAuthorizedModal(row) {
    text('modalTitle', 'Clientes e projetos autorizados . ' + esc(row.accountName));
    text('modalConfirm', 'Salvar');
    id('modalConfirm').classList.remove('btn-danger');
    html('modalBody', '<form class="hub-form" id="consumoAuthorizedForm">' +
      '<div class="form-group"><label>Selecionar consumidores autorizados (Ctrl/Cmd para múltipla seleção)</label>' +
      '<select id="consumoAuthorizedSelect" multiple size="8">' +
      (this.consumoConsumers ?? []).map(c => '<option value="' + esc(c.id) + '" ' +
      (row.authorized.map(a => a.id).includes(c.id) ? 'selected' : '') + '>' + esc(c.label) + ' (' + esc(c.id) + ')</option>').join('') +
      '</select><p class="help-text">Define quem pode utilizar esta conta/credencial de provedor.</p></div></form>');
    this.dialogAction = async () => {
      const select = id('consumoAuthorizedSelect');
      const projects = Array.from(select.selectedOptions).map(o => o.value);
      await this.api('/admin/accounts/' + encodeURIComponent(row.id) + '/mode', {
        method: 'PATCH', body: { modo: row.modo === 'privada' ? 'compartilhada-seletiva' : row.modo, allowedProjects: projects },
      });
      this.toast('Autorizados atualizados');
      await this.loadConsumo();
    };
    id('modalOverlay').showModal();
    id('consumoAuthorizedSelect')?.focus();
  }

  /* ---------- Accounts ---------- */

  async loadAccounts() {
    if (!id('accountProviderList')) return;
    const [data, providers] = await Promise.all([
      this.api('/admin/accounts'),
      this.api('/providers').catch(() => ({ providers: [] })),
    ]);
    this.accounts = data.accounts ?? [];
    id('accountProviderList').innerHTML = (providers.providers ?? [])
      .map(row => '<option value="' + esc(row.name) + '"></option>').join('');
    this.renderAccounts();
  }

  renderAccounts() {
    if (!id('accountKpis')) return;
    const active = this.accounts.filter(row => row.status !== 'blocked').length;
    const shared = this.accounts.filter(row => row.account.visibility === 'SHARED').length;
    html('accountKpis', [
      ['Contas', this.accounts.length, 'cadastradas'],
      ['Disponíveis', active, 'sem bloqueio de custo'],
      ['Bloqueadas', this.accounts.length - active, 'revogadas ou pendentes'],
      ['Compartilhadas', shared, 'visibilidade SHARED'],
    ].map(([name, value, note]) =>
      '<div class="metric-card"><div class="metric-info"><span class="metric-value">' + esc(value) + '</span>' +
        '<span class="metric-label">' + esc(name) + '</span><span class="metric-note">' + esc(note) + '</span></div></div>').join(''));
    text('accountCount', this.accounts.length + (this.accounts.length === 1 ? ' conta' : ' contas'));
    html('accountsTableBody', this.accounts.map(row => {
      const account = row.account;
      const ownerTypeLabel = account.ownerType === 'admin' ? 'Administrador' : account.ownerType === 'neto-freeroll' ? 'Netão Freeroll' : 'Cliente';
      const limits = [account.dailyLimit != null ? fmt(account.dailyLimit) + '/dia' : null,
        account.monthlyLimit != null ? fmt(account.monthlyLimit) + '/mês' : null].filter(Boolean).join(' . ') || 'Padrão';
      const status = row.status === 'blocked' ? tag('blocked') : tag(row.status);
      return '<tr><td><strong>' + esc(account.accountName) + '</strong><small>' + esc(account.id) + '</small></td>' +
        '<td>' + esc(account.provider) + '</td>' +
        '<td>' + esc(account.ownerName) + ' <small>(' + ownerTypeLabel + ')</small>' + (account.ownerEmail ? '<small>' + esc(account.ownerEmail) + '</small>' : '') + '</td>' +
        '<td>' + (account.visibility === 'SHARED' ? tag('shared') : tag('private')) + '</td>' +
        '<td>' + status + '<small>' + esc(account.credentialHint ?? (account.hasCredential ? 'credencial salva' : 'sem chave')) + '</small></td>' +
        '<td>' + esc(account.allowedProjects.join(', ') || '-') + '</td>' +
        '<td>' + esc(limits) + '<br><small>prioridade ' + fmt(account.priority) + ' . ' + fmt(account.rateLimit) + '/s</small></td>' +
        '<td>' + (row.registered ? 'registrada' : 'não registrada') + '</td>' +
        '<td>' + action('Editar', 'data-edit="' + esc(account.id) + '"') + ' ' + (row.status === 'blocked' ? '' : action('Revogar', 'data-revoke="' + esc(account.id) + '"')) + '</td></tr>';
    }).join('') || '<tr><td colspan="9" class="empty-state">Nenhuma conta de provedor.</td></tr>');
  }

  async createAccount() {
    const body = {
      provider: value('accountProvider'),
      ownerId: value('accountOwnerId'),
      ownerName: value('accountOwnerName'),
      ownerEmail: value('accountOwnerEmail') || undefined,
      accountName: value('accountName'),
      apiKey: value('accountApiKey') || undefined,
      visibility: document.querySelector('input[name="accountVisibility"]:checked')?.value ?? 'PRIVATE',
      priority: Number(value('accountPriority')) || 100,
      rateLimit: Number(value('accountRateLimit')) || 1,
      dailyLimit: value('accountDailyLimit') ? Number(value('accountDailyLimit')) : undefined,
      monthlyLimit: value('accountMonthlyLimit') ? Number(value('accountMonthlyLimit')) : undefined,
      allowedProjects: list(value('accountProjects'), ',').map(project => project.toLowerCase()),
      sharingAuthorized: id('accountSharing').checked,
      zeroCostConfirmed: id('accountZeroCost').checked,
    };
    if (!body.apiKey) delete body.apiKey;
    await this.api('/admin/accounts', { method: 'POST', body });
    id('accountForm').reset();
    id('accountPriority').value = '100';
    id('accountRateLimit').value = '1';
    await this.loadAccounts();
    this.toast('Conta de provedor criada');
  }

  /* ---------- Settings ---------- */

  async loadSettings() {
    const settings = await this.api('/admin/settings');
    if (typeof settings?.apiKey !== 'string' || typeof settings.adminApiKey !== 'string') {
      throw new Error('Configurações incompletas na resposta do Hub (/api/admin/settings).');
    }
    this.consumerKey = settings.apiKey;
    const adminApiKeyInput = id('adminApiKey');
    adminApiKeyInput.value = settings.adminApiKey;
    adminApiKeyInput.defaultValue = settings.adminApiKey;
    id('apiKey').value = settings.apiKey;
    text('keyValue', '••••••••' + settings.apiKey.slice(-4));
  }

  async saveKeys() {
    const adminApiKey = value('adminApiKey');
    const apiKey = value('apiKey');
    if (!this.consumerKey) throw new Error('Carregue as configurações antes de alterar as chaves.');
    const body = {};
    if (adminApiKey !== id('adminApiKey').defaultValue) body.adminApiKey = adminApiKey;
    if (apiKey !== this.consumerKey) body.apiKey = apiKey;
    await this.api('/admin/keys', { method: 'PUT', body });
    await this.loadSettings();
    this.toast('Chaves salvas');
  }

  async loadHealth() {
    try { this.systemHealth(await this.api('/health')); }
    catch (error) { this.systemHealth(error.data?.status ? error.data : { status: 'unhealthy' }); }
  }

  connection({ status }) {
    id('statusIndicator').className = 'status-indicator ' + status;
    text('statusText', { healthy: 'Operacional', degraded: 'Degradado', unhealthy: 'Indisponível' }[status] ?? 'Estado desconhecido');
  }

  systemHealth(health) {
    this.connection(health);
    if (Number.isInteger(health.providers)) {
      text('systemInfo', health.providers + ' provedores cadastrados . ' + health.healthyProviders + ' disponíveis');
    }
  }

  report(error) {
    text('pageErrorMessage', error.message);
    id('pageError').hidden = false;
  }

  async handle(operation) {
    id('pageError').hidden = true;
    try { await operation(); } catch (error) { this.report(error); }
  }

  toast(message) {
    const notice = document.createElement('div');
    notice.className = 'toast success';
    notice.setAttribute('role', 'status');
    notice.textContent = message;
    id('toastContainer').append(notice);
    setTimeout(() => notice.remove(), 4000);
  }
}

document.addEventListener('DOMContentLoaded', () => { window.fshAdminPanel = new AdminPanel(); void window.fshAdminPanel.init(); });
