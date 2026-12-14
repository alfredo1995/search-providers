// Utilitários de exibição compartilhados entre o painel administrativo e o
// painel dos consumidores. Carregado antes de app.js e account.js.
(function () {
  function cleanSnippet(snippet, title) {
    let text = String(snippet ?? '');
    text = text.replace(/^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/, '');
    text = text.replace(/```[\s\S]*?```/g, ' ');
    text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
    text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
    text = text.replace(/<[^>]+>/g, ' ');
    text = text.replace(/^\s{0,3}#{1,6}\s+/gm, '');
    text = text.replace(/^\s{0,3}>\s?/gm, '');
    text = text.replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, ' ');
    text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
    text = text.replace(/__([^_]+)__/g, '$1');
    text = text.replace(/\*([^*\n]+)\*/g, '$1');
    text = text.replace(/(^|\W)_([^_\n]+)_(?=\W|$)/g, '$1$2');
    text = text.replace(/`([^`\n]+)`/g, '$1');
    text = text.replace(/^[ \t]*([-*_]\s*){3,}$/gm, ' ');
    text = text.replace(/\s+/g, ' ').trim();
    const cleanTitle = String(title ?? '').replace(/\s+/g, ' ').trim();
    if (cleanTitle && text.toLocaleLowerCase('pt-BR').startsWith(cleanTitle.toLocaleLowerCase('pt-BR'))) {
      text = text.slice(cleanTitle.length).replace(/^[\s:;,.\-–—]+/, '').trim();
    }
    return text;
  }
  window.fshCleanSnippet = cleanSnippet;

  var chartProbe;
  function chartTheme() {
    if (!chartProbe) {
      chartProbe = document.createElement('div');
      chartProbe.setAttribute('aria-hidden', 'true');
      chartProbe.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;pointer-events:none;';
      document.body.appendChild(chartProbe);
    }
    var read = function (name) {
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
  function withAlpha(color, alpha) {
    var match = String(color).match(/rgba?\(([^)]+)\)/);
    if (!match) return color;
    var parts = match[1].split(',').map(function (value) { return parseFloat(value); });
    return 'rgba(' + parts[0] + ', ' + parts[1] + ', ' + parts[2] + ', ' + alpha + ')';
  }
  var charts = {};
  function makeChart(name, config, reducedMotion) {
    var canvas = document.getElementById(name);
    if (!canvas || typeof Chart === 'undefined') return null;
    if (charts[name]) { charts[name].destroy(); delete charts[name]; }
    var theme = chartTheme();
    var base = config.options || {};
    var rawScales = base.scales || {};
    var themedScales = Object.keys(rawScales).length ? Object.fromEntries(Object.entries(rawScales).map(function (entry) {
      var key = entry[0], scale = entry[1];
      return [key, Object.assign({}, scale, {
        ticks: Object.assign({ color: theme.muted, font: { family: 'Inter', size: 11 } }, scale.ticks || {}),
        grid: Object.assign({ color: theme.grid }, scale.grid || {}) })];
    })) : undefined;
    var rest = Object.assign({}, base);
    delete rest.scales;
    delete rest.plugins;
    charts[name] = new Chart(canvas.getContext('2d'), {
      animation: reducedMotion ? false : { duration: 250 },
      type: config.type,
      data: config.data,
      options: Object.assign({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: theme.text, font: { family: 'Inter', size: 12 }, boxWidth: 10, boxHeight: 10, usePointStyle: true } },
          tooltip: { backgroundColor: theme.surface, titleColor: theme.text, bodyColor: theme.text,
            borderColor: theme.grid, borderWidth: 1, padding: 10, cornerRadius: 8 },
        },
      }, rest, {
        plugins: Object.assign({
          legend: Object.assign({ labels: { color: theme.text, font: { family: 'Inter', size: 12 }, boxWidth: 10, boxHeight: 10, usePointStyle: true } },
            (base.plugins && base.plugins.legend) || {}),
          tooltip: Object.assign({ backgroundColor: theme.surface, titleColor: theme.text, bodyColor: theme.text,
            borderColor: theme.grid, borderWidth: 1, padding: 10, cornerRadius: 8 },
            (base.plugins && base.plugins.tooltip) || {}),
        }, Object.keys(base.plugins || {}).filter(function (key) { return key !== 'legend' && key !== 'tooltip'; })
          .reduce(function (acc, key) { acc[key] = base.plugins[key]; return acc; }, {})),
        scales: themedScales,
      }),
    });
    return charts[name];
  }
  function destroyCharts(prefix) {
    Object.keys(charts).forEach(function (key) {
      if (key.startsWith(prefix)) { charts[key].destroy(); delete charts[key]; }
    });
  }
  window.fshCharts = { theme: chartTheme, withAlpha: withAlpha, makeChart: makeChart, destroyCharts: destroyCharts };
})();
