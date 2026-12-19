// Cliente/Projeto Selector - Componente reutilizável de seleção pesquisável
// Suporta: dropdown, busca, seleção múltipla, agrupamento hierárquico, chips, temas, acessibilidade

(function () {
  'use strict';

  const DEFAULT_OPTIONS = {
    endpoint: '/api/admin/consumers?limit=200',
    projectEndpoint: '/api/admin/projects?limit=200',
    multiple: true,
    showSelectAll: true,
    showClear: true,
    placeholder: 'Buscar cliente ou projeto...',
    emptyMessage: 'Nenhum cliente ou projeto encontrado',
    loadingMessage: 'Carregando...',
    noSelectionMessage: 'Nenhum selecionado',
    selectAllLabel: 'Selecionar todos',
    clearLabel: 'Limpar seleção',
    clientLabel: 'Clientes',
    projectLabel: 'Projetos',
    groupByClient: true,
    allowClientSelection: true,
    allowProjectSelection: true,
    maxChipsVisible: 5,
    debounceMs: 200,
    minSearchLength: 0,
  };

  class ClientProjectSelector {
    constructor(container, options = {}) {
      this.container = typeof container === 'string' ? document.getElementById(container) : container;
      this.options = { ...DEFAULT_OPTIONS, ...options };
      this.clients = [];
      this.projects = [];
      this.filteredClients = [];
      this.filteredProjects = [];
      this.selectedClientIds = new Set();
      this.selectedProjectIds = new Set();
      this.isOpen = false;
      this.searchTimeout = null;
      this.currentSearch = '';
      this.onChange = this.options.onChange || (() => {});

      this.init();
    }

    async init() {
      this.render();
      this.bindEvents();
      await this.loadData();
    }

    render() {
      const { placeholder, noSelectionMessage, multiple } = this.options;
      const selectorId = 'cps-' + Math.random().toString(36).slice(2, 9);

      this.container.innerHTML = `
        <div class="cps-wrapper" data-cps-id="${selectorId}">
          <div class="cps-trigger" role="combobox" aria-expanded="false" aria-haspopup="listbox" aria-controls="${selectorId}-list" tabindex="0">
            <span class="cps-placeholder">${this.escapeHtml(noSelectionMessage)}</span>
            <span class="cps-arrow" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M6 9l6 6 6-6"/>
              </svg>
            </span>
            <input type="text" class="cps-search-input" placeholder="${this.escapeHtml(placeholder)}" aria-label="Buscar" hidden autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
          </div>
          <div class="cps-dropdown" id="${selectorId}-list" role="listbox" aria-label="Clientes e projetos" hidden>
            <div class="cps-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></svg>
              <input type="search" class="cps-search-field" placeholder="${this.escapeHtml(placeholder)}" aria-label="Filtrar clientes e projetos" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
            </div>
            <div class="cps-header-actions" ${!this.options.showSelectAll && !this.options.showClear ? 'hidden' : ''}>
              ${this.options.showSelectAll ? `<button type="button" class="cps-btn cps-btn-select-all" aria-label="${this.escapeHtml(this.options.selectAllLabel)}">${this.escapeHtml(this.options.selectAllLabel)}</button>` : ''}
              ${this.options.showClear ? `<button type="button" class="cps-btn cps-btn-clear" aria-label="${this.escapeHtml(this.options.clearLabel)}">${this.escapeHtml(this.options.clearLabel)}</button>` : ''}
            </div>
            <div class="cps-groups" role="group"></div>
            <div class="cps-empty" hidden>${this.escapeHtml(this.options.emptyMessage)}</div>
            <div class="cps-loading" hidden>${this.escapeHtml(this.options.loadingMessage)}</div>
          </div>
          <div class="cps-chips" role="status" aria-live="polite" aria-label="${this.selectedClientIds.size + this.selectedProjectIds.size} itens selecionados"></div>
          <input type="hidden" class="cps-value" name="${this.options.name || 'client-project-selection'}" value="">
        </div>
      `;

      this.wrapper = this.container.querySelector('.cps-wrapper');
      this.trigger = this.container.querySelector('.cps-trigger');
      this.dropdown = this.container.querySelector('.cps-dropdown');
      this.searchField = this.container.querySelector('.cps-search-field');
      this.searchInput = this.container.querySelector('.cps-search-input');
      this.placeholder = this.container.querySelector('.cps-placeholder');
      this.arrow = this.container.querySelector('.cps-arrow');
      this.groups = this.container.querySelector('.cps-groups');
      this.empty = this.container.querySelector('.cps-empty');
      this.loading = this.container.querySelector('.cps-loading');
      this.chips = this.container.querySelector('.cps-chips');
      this.valueInput = this.container.querySelector('.cps-value');
      this.selectAllBtn = this.container.querySelector('.cps-btn-select-all');
      this.clearBtn = this.container.querySelector('.cps-btn-clear');
    }

    bindEvents() {
      // Toggle dropdown
      this.trigger.addEventListener('click', (e) => {
        if (!e.target.closest('.cps-search-input')) {
          this.toggle();
        }
      });

      // Keyboard navigation
      this.trigger.addEventListener('keydown', (e) => this.handleTriggerKeydown(e));
      this.searchField.addEventListener('keydown', (e) => this.handleSearchKeydown(e));
      this.dropdown.addEventListener('keydown', (e) => this.handleDropdownKeydown(e));

      // Search
      this.searchField.addEventListener('input', (e) => this.handleSearch(e.target.value));
      this.searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));

      // Buttons
      if (this.selectAllBtn) {
        this.selectAllBtn.addEventListener('click', () => this.selectAll());
      }
      if (this.clearBtn) {
        this.clearBtn.addEventListener('click', () => this.clearSelection());
      }

      // Click outside to close
      document.addEventListener('click', (e) => {
        if (!this.wrapper.contains(e.target)) {
          this.close();
        }
      });

      // Prevent dropdown clicks from closing
      this.dropdown.addEventListener('click', (e) => e.stopPropagation());
    }

    handleTriggerKeydown(e) {
      switch (e.key) {
        case 'Enter':
        case ' ':
          e.preventDefault();
          this.toggle();
          break;
        case 'Escape':
          this.close();
          break;
        case 'ArrowDown':
          e.preventDefault();
          this.open();
          this.focusFirstItem();
          break;
      }
    }

    handleSearchKeydown(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        this.close();
        this.trigger.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.focusFirstItem();
      }
    }

    handleDropdownKeydown(e) {
      const items = this.getFocusableItems();
      const currentIndex = items.findIndex(item => item === document.activeElement);

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          this.focusItem(items, currentIndex + 1);
          break;
        case 'ArrowUp':
          e.preventDefault();
          this.focusItem(items, currentIndex - 1);
          break;
        case 'Home':
          e.preventDefault();
          this.focusItem(items, 0);
          break;
        case 'End':
          e.preventDefault();
          this.focusItem(items, items.length - 1);
          break;
        case 'Enter':
        case ' ':
          if (document.activeElement.classList.contains('cps-item-checkbox')) {
            e.preventDefault();
            document.activeElement.click();
          }
          break;
        case 'Escape':
          this.close();
          this.trigger.focus();
          break;
      }
    }

    getFocusableItems() {
      return Array.from(this.dropdown.querySelectorAll('[tabindex="0"], button:not([disabled]), input:not([disabled]), [href]'));
    }

    focusItem(items, index) {
      if (index < 0) index = items.length - 1;
      if (index >= items.length) index = 0;
      items[index]?.focus();
    }

    focusFirstItem() {
      const items = this.getFocusableItems();
      if (items.length > 0) items[0].focus();
    }

    toggle() {
      this.isOpen ? this.close() : this.open();
    }

    open() {
      if (this.isOpen) return;
      this.isOpen = true;
      this.dropdown.hidden = false;
      this.trigger.setAttribute('aria-expanded', 'true');
      this.arrow.style.transform = 'rotate(180deg)';
      this.searchField.value = '';
      this.currentSearch = '';
      this.filterAndRender();
      setTimeout(() => this.searchField.focus(), 0);
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.dropdown.hidden = true;
      this.trigger.setAttribute('aria-expanded', 'false');
      this.arrow.style.transform = 'rotate(0deg)';
      this.searchField.value = '';
      this.currentSearch = '';
      this.searchInput.value = '';
      this.placeholder.hidden = this.getSelectedCount() > 0;
    }

    async loadData() {
      this.loading.hidden = false;
      this.groups.hidden = true;
      this.empty.hidden = true;

      try {
        const [clientsRes, projectsRes] = await Promise.all([
          fetch(this.options.endpoint, { credentials: 'include' }),
          fetch(this.options.projectEndpoint, { credentials: 'include' }),
        ]);

        if (clientsRes.ok) {
          const data = await clientsRes.json();
          this.clients = data.items || data.consumers || data || [];
        }

        if (projectsRes.ok) {
          const data = await projectsRes.json();
          this.projects = data.items || data.projects || data || [];
        }

        this.filterAndRender();
      } catch (error) {
        console.error('Erro ao carregar clientes/projetos:', error);
        this.loading.hidden = true;
        this.empty.hidden = false;
        this.empty.textContent = 'Erro ao carregar dados';
      }
    }

    filterAndRender() {
      const search = this.currentSearch.toLowerCase().trim();
      this.loading.hidden = true;

      // Filter clients
      this.filteredClients = this.clients.filter(client => {
        if (!search) return true;
        const name = (client.label || client.name || client.id || '').toLowerCase();
        const id = (client.id || '').toLowerCase();
        return name.includes(search) || id.includes(search);
      });

      // Filter projects
      this.filteredProjects = this.projects.filter(project => {
        if (!search) return true;
        const name = (project.name || project.topic || project.id || '').toLowerCase();
        const id = (project.id || '').toLowerCase();
        const clientId = (project.consumerId || project.clientId || '').toLowerCase();
        return name.includes(search) || id.includes(search) || clientId.includes(search);
      });

      this.renderGroups();

      const hasResults = this.filteredClients.length > 0 || this.filteredProjects.length > 0;
      this.groups.hidden = !hasResults;
      this.empty.hidden = hasResults;
    }

    renderGroups() {
      const { groupByClient, allowClientSelection, allowProjectSelection } = this.options;
      const selectedClients = this.selectedClientIds;
      const selectedProjects = this.selectedProjectIds;

      let html = '';

      if (groupByClient) {
        // Group projects by client
        const clientMap = new Map();
        this.filteredClients.forEach(client => {
          clientMap.set(client.id, { client, projects: [] });
        });

        this.filteredProjects.forEach(project => {
          const clientId = project.consumerId || project.clientId;
          if (clientMap.has(clientId)) {
            clientMap.get(clientId).projects.push(project);
          } else {
            // Project without client - create a group
            const key = `__orphan__${project.id}`;
            if (!clientMap.has(key)) {
              clientMap.set(key, { client: null, projects: [] });
            }
            clientMap.get(key).projects.push(project);
          }
        });

        // Also add clients without projects
        this.filteredClients.forEach(client => {
          if (!clientMap.has(client.id)) {
            clientMap.set(client.id, { client, projects: [] });
          }
        });

        clientMap.forEach(({ client, projects }) => {
          if (client) {
            const isClientSelected = selectedClients.has(client.id);
            const clientProjects = projects.filter(p => this.filteredProjects.includes(p));
            const allProjectsSelected = clientProjects.length > 0 && clientProjects.every(p => selectedProjects.has(p.id));
            const someProjectsSelected = clientProjects.some(p => selectedProjects.has(p.id));

            html += `
              <div class="cps-client-group" data-client-id="${this.escapeHtml(client.id)}">
                <div class="cps-client-header">
                  ${allowClientSelection ? `
                    <label class="cps-checkbox-label">
                      <input type="checkbox" class="cps-item-checkbox cps-client-checkbox"
                        data-type="client" data-id="${this.escapeHtml(client.id)}"
                        ${isClientSelected ? 'checked' : ''}
                        ${clientProjects.length === 0 ? 'disabled' : ''}
                        aria-label="Selecionar todos os projetos de ${this.escapeHtml(client.label || client.name || client.id)}">
                      <span class="cps-checkbox-custom" aria-hidden="true"></span>
                    </label>
                  ` : ''}
                  <div class="cps-client-info">
                    <span class="cps-client-name">${this.escapeHtml(client.label || client.name || client.id)}</span>
                    <span class="cps-client-id">${this.escapeHtml(client.id)}</span>
                  </div>
                  <button type="button" class="cps-expand-btn" aria-expanded="${!this.isClientCollapsed(client.id)}" aria-controls="cps-projects-${this.escapeHtml(client.id)}" aria-label="${this.isClientCollapsed(client.id) ? 'Expandir' : 'Recolher'} projetos">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
                  </button>
                  ${(someProjectsSelected || allProjectsSelected) && clientProjects.length > 0 ? `
                    <span class="cps-client-count">${selectedProjects.size}/${clientProjects.length}</span>
                  ` : ''}
                </div>
                <div class="cps-projects" id="cps-projects-${this.escapeHtml(client.id)}" ${this.isClientCollapsed(client.id) ? 'hidden' : ''} role="group" aria-label="Projetos de ${this.escapeHtml(client.label || client.name || client.id)}">
                  ${clientProjects.map(project => this.renderProjectItem(project, selectedProjects)).join('')}
                </div>
              </div>
            `;
          } else if (projects.length > 0) {
            // Orphan projects
            html += `
              <div class="cps-client-group cps-orphan-group">
                <div class="cps-client-header">
                  <div class="cps-client-info">
                    <span class="cps-client-name">Projetos sem cliente</span>
                  </div>
                </div>
                <div class="cps-projects" role="group" aria-label="Projetos sem cliente vinculado">
                  ${projects.map(project => this.renderProjectItem(project, selectedProjects)).join('')}
                </div>
              </div>
            `;
          }
        });
      } else {
        // Flat list - clients first, then projects
        if (allowClientSelection && this.filteredClients.length > 0) {
          html += `<div class="cps-section-header">${this.escapeHtml(this.options.clientLabel)}</div>`;
          this.filteredClients.forEach(client => {
            const isSelected = selectedClients.has(client.id);
            html += this.renderClientItem(client, isSelected);
          });
        }

        if (allowProjectSelection && this.filteredProjects.length > 0) {
          html += `<div class="cps-section-header">${this.escapeHtml(this.options.projectLabel)}</div>`;
          this.filteredProjects.forEach(project => {
            html += this.renderProjectItem(project, selectedProjects);
          });
        }
      }

      this.groups.innerHTML = html;
      this.bindGroupEvents();
      this.updateChips();
      this.updateValueInput();
    }

    isClientCollapsed(clientId) {
      return this.collapsedClients?.has(clientId) ?? false;
    }

    renderClientItem(client, isSelected) {
      return `
        <div class="cps-item cps-client-item" data-type="client" data-id="${this.escapeHtml(client.id)}">
          <label class="cps-checkbox-label">
            <input type="checkbox" class="cps-item-checkbox cps-client-checkbox"
              data-type="client" data-id="${this.escapeHtml(client.id)}"
              ${isSelected ? 'checked' : ''}
              aria-label="Selecionar ${this.escapeHtml(client.label || client.name || client.id)}">
            <span class="cps-checkbox-custom" aria-hidden="true"></span>
          </label>
          <div class="cps-item-info">
            <span class="cps-item-name">${this.escapeHtml(client.label || client.name || client.id)}</span>
            <span class="cps-item-id">${this.escapeHtml(client.id)}</span>
          </div>
        </div>
      `;
    }

    renderProjectItem(project, selectedProjects) {
      const isSelected = selectedProjects.has(project.id);
      const clientId = project.consumerId || project.clientId;
      return `
        <div class="cps-item cps-project-item" data-type="project" data-id="${this.escapeHtml(project.id)}" ${clientId ? `data-client-id="${this.escapeHtml(clientId)}"` : ''}>
          <label class="cps-checkbox-label">
            <input type="checkbox" class="cps-item-checkbox cps-project-checkbox"
              data-type="project" data-id="${this.escapeHtml(project.id)}"
              ${isSelected ? 'checked' : ''}
              aria-label="Selecionar projeto ${this.escapeHtml(project.name || project.topic || project.id)}">
            <span class="cps-checkbox-custom" aria-hidden="true"></span>
          </label>
          <div class="cps-item-info">
            <span class="cps-item-name">${this.escapeHtml(project.name || project.topic || project.id)}</span>
            <span class="cps-item-id">${this.escapeHtml(project.id)}</span>
          </div>
          ${clientId ? `<span class="cps-item-client" title="Cliente: ${this.escapeHtml(clientId)}">${this.escapeHtml(clientId)}</span>` : ''}
        </div>
      `;
    }

    bindGroupEvents() {
      // Client checkboxes
      this.groups.querySelectorAll('.cps-client-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => this.handleClientCheckboxChange(e.target));
      });

      // Project checkboxes
      this.groups.querySelectorAll('.cps-project-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => this.handleProjectCheckboxChange(e.target));
      });

      // Expand/collapse buttons
      this.groups.querySelectorAll('.cps-expand-btn').forEach(btn => {
        btn.addEventListener('click', (e) => this.toggleClientGroup(e.currentTarget));
      });
    }

    handleClientCheckboxChange(checkbox) {
      const clientId = checkbox.dataset.id;
      const isChecked = checkbox.checked;

      if (isChecked) {
        this.selectedClientIds.add(clientId);
        // Select all projects of this client
        this.filteredProjects
          .filter(p => (p.consumerId || p.clientId) === clientId)
          .forEach(p => this.selectedProjectIds.add(p.id));
      } else {
        this.selectedClientIds.delete(clientId);
        // Deselect all projects of this client
        this.filteredProjects
          .filter(p => (p.consumerId || p.clientId) === clientId)
          .forEach(p => this.selectedProjectIds.delete(p.id));
      }

      this.updateUI();
      this.onChange(this.getSelection());
    }

    handleProjectCheckboxChange(checkbox) {
      const projectId = checkbox.dataset.id;
      const isChecked = checkbox.checked;

      if (isChecked) {
        this.selectedProjectIds.add(projectId);
        // Check if all projects of this client are now selected
        const project = this.projects.find(p => p.id === projectId);
        if (project) {
          const clientId = project.consumerId || project.clientId;
          if (clientId) {
            const clientProjects = this.projects.filter(p => (p.consumerId || p.clientId) === clientId);
            const allSelected = clientProjects.every(p => this.selectedProjectIds.has(p.id));
            if (allSelected) {
              this.selectedClientIds.add(clientId);
            }
          }
        }
      } else {
        this.selectedProjectIds.delete(projectId);
        // Unselect client if not all projects are selected
        const project = this.projects.find(p => p.id === projectId);
        if (project) {
          const clientId = project.consumerId || project.clientId;
          if (clientId) {
            const clientProjects = this.projects.filter(p => (p.consumerId || p.clientId) === clientId);
            const allSelected = clientProjects.every(p => this.selectedProjectIds.has(p.id));
            if (!allSelected) {
              this.selectedClientIds.delete(clientId);
            }
          }
        }
      }

      this.updateUI();
      this.onChange(this.getSelection());
    }

    toggleClientGroup(button) {
      const clientId = button.closest('.cps-client-group').dataset.clientId;
      const projectsList = button.closest('.cps-client-group').querySelector('.cps-projects');
      const isCollapsed = projectsList.hidden;

      if (!this.collapsedClients) this.collapsedClients = new Set();

      if (isCollapsed) {
        this.collapsedClients.delete(clientId);
        projectsList.hidden = false;
        button.setAttribute('aria-expanded', 'true');
        button.querySelector('svg').style.transform = 'rotate(180deg)';
      } else {
        this.collapsedClients.add(clientId);
        projectsList.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        button.querySelector('svg').style.transform = 'rotate(0deg)';
      }
    }

    selectAll() {
      this.filteredClients.forEach(c => this.selectedClientIds.add(c.id));
      this.filteredProjects.forEach(p => this.selectedProjectIds.add(p.id));
      this.updateUI();
      this.onChange(this.getSelection());
    }

    clearSelection() {
      this.selectedClientIds.clear();
      this.selectedProjectIds.clear();
      this.updateUI();
      this.onChange(this.getSelection());
    }

    getSelectedCount() {
      return this.selectedClientIds.size + this.selectedProjectIds.size;
    }

    getSelection() {
      return {
        clients: Array.from(this.selectedClientIds).map(id => {
          const client = this.clients.find(c => c.id === id);
          return client ? { id: client.id, label: client.label || client.name || client.id } : { id };
        }),
        projects: Array.from(this.selectedProjectIds).map(id => {
          const project = this.projects.find(p => p.id === id);
          return project ? { id: project.id, name: project.name || project.topic || project.id, clientId: project.consumerId || project.clientId } : { id };
        }),
        total: this.getSelectedCount(),
      };
    }

    setSelection(selection) {
      if (selection.clients) {
        this.selectedClientIds = new Set(selection.clients.map(c => c.id));
      }
      if (selection.projects) {
        this.selectedProjectIds = new Set(selection.projects.map(p => p.id));
      }
      this.updateUI();
    }

    updateUI() {
      this.updateCheckboxes();
      this.updateChips();
      this.updateValueInput();
      this.updatePlaceholder();
    }

    updateCheckboxes() {
      // Client checkboxes
      this.groups.querySelectorAll('.cps-client-checkbox').forEach(checkbox => {
        const clientId = checkbox.dataset.id;
        checkbox.checked = this.selectedClientIds.has(clientId);
        checkbox.indeterminate = false; // Could add indeterminate state for partial selection
      });

      // Project checkboxes
      this.groups.querySelectorAll('.cps-project-checkbox').forEach(checkbox => {
        const projectId = checkbox.dataset.id;
        checkbox.checked = this.selectedProjectIds.has(projectId);
      });
    }

    updateChips() {
      const { maxChipsVisible, noSelectionMessage } = this.options;
      const selected = [];

      this.selectedClientIds.forEach(id => {
        const client = this.clients.find(c => c.id === id);
        if (client) selected.push({ id, label: client.label || client.name || id, type: 'client' });
      });

      this.selectedProjectIds.forEach(id => {
        const project = this.projects.find(p => p.id === id);
        if (project) selected.push({ id, label: project.name || project.topic || id, type: 'project' });
      });

      if (selected.length === 0) {
        this.chips.innerHTML = `<span class="cps-no-selection">${this.escapeHtml(noSelectionMessage)}</span>`;
        return;
      }

      const visible = selected.slice(0, maxChipsVisible);
      const remaining = selected.length - maxChipsVisible;

      this.chips.innerHTML = visible.map(item => `
        <span class="cps-chip" data-type="${item.type}" data-id="${this.escapeHtml(item.id)}">
          ${this.escapeHtml(item.label)}
          <button type="button" class="cps-chip-remove" aria-label="Remover ${this.escapeHtml(item.label)}">&times;</button>
        </span>
      `).join('') + (remaining > 0 ? `<span class="cps-chip-more">+${remaining}</span>` : '');

      // Bind remove events
      this.chips.querySelectorAll('.cps-chip-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const chip = e.target.closest('.cps-chip');
          const type = chip.dataset.type;
          const id = chip.dataset.id;
          if (type === 'client') this.selectedClientIds.delete(id);
          else this.selectedProjectIds.delete(id);
          this.updateUI();
          this.onChange(this.getSelection());
        });
      });
    }

    updateValueInput() {
      const selection = this.getSelection();
      this.valueInput.value = JSON.stringify({
        clientIds: selection.clients.map(c => c.id),
        projectIds: selection.projects.map(p => p.id),
      });
    }

    updatePlaceholder() {
      const count = this.getSelectedCount();
      if (count > 0) {
        this.placeholder.textContent = `${count} selecionado${count > 1 ? 's' : ''}`;
        this.placeholder.hidden = false;
      } else {
        this.placeholder.textContent = this.options.noSelectionMessage;
        this.placeholder.hidden = false;
      }
    }

    handleSearch(value) {
      clearTimeout(this.searchTimeout);
      this.searchTimeout = setTimeout(() => {
        this.currentSearch = value;
        this.searchInput.value = value;
        this.filterAndRender();
      }, this.options.debounceMs);
    }

    escapeHtml(text) {
      if (text == null) return '';
      return String(text).replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      }[char]));
    }

    destroy() {
      clearTimeout(this.searchTimeout);
      document.removeEventListener('click', this.close.bind(this));
      this.container.innerHTML = '';
    }
  }

  // Expose globally
  window.ClientProjectSelector = ClientProjectSelector;

  // Auto-initialize elements with data-cps attribute
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-cps]').forEach(el => {
      const options = {};
      try {
        Object.assign(options, JSON.parse(el.dataset.cps || '{}'));
      } catch {}
      new ClientProjectSelector(el, options);
    });
  });
})();