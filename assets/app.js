(function () {
  'use strict';

  const TOP_TAGS = 12;
  const SORT_VALUES = ['recommended', 'stars', 'updated', 'name'];
  const DOCS_URL_RE = /(docs|readthedocs|musicdl\.readthedocs|lx-music-doc)/i;

  const state = {
    query: '',
    category: 'all',
    tags: new Set(),
    featuredOnly: false,
    sort: 'recommended',
    showAllTags: false,
  };

  let data = null;
  let categoryMap = new Map();
  let tagCounts = new Map();
  let tagList = [];

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  const els = {
    searchInput: $('#searchInput'),
    clearSearch: $('#clearSearch'),
    sortSelect: $('#sortSelect'),
    categoryFilters: $('#categoryFilters'),
    tagFilters: $('#tagFilters'),
    toggleTags: $('#toggleTags'),
    featuredToggle: $('#featuredToggle'),
    resultCount: $('#resultCount'),
    resetFilters: $('#resetFilters'),
    emptyReset: $('#emptyReset'),
    grid: $('#grid'),
    loading: $('#loadingState'),
    empty: $('#emptyState'),
    stats: $('#stats'),
    heroMeta: $('#heroMeta'),
    categoryLegend: $('#categoryLegend'),
    footerUpdated: $('#footerUpdated'),
    themeToggle: $('#themeToggle'),
    themeMeta: $('meta[name="theme-color"]'),
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function formatNumber(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n.toLocaleString('zh-CN') : '0';
  }

  function formatCompact(value) {
    const n = Number(value) || 0;
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    return formatNumber(n);
  }

  function formatDate(value) {
    return typeof value === 'string' && value.length >= 10 ? value.slice(0, 10) : '—';
  }

  function currentTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme, persist) {
    document.documentElement.dataset.theme = theme;
    if (els.themeMeta) {
      els.themeMeta.setAttribute('content', theme === 'dark' ? '#0d1311' : '#f6f4ee');
    }
    if (els.themeToggle) {
      const next = theme === 'dark' ? '浅色' : '深色';
      els.themeToggle.setAttribute('aria-label', '切换到' + next + '主题');
      els.themeToggle.setAttribute('title', '切换到' + next + '主题');
    }
    if (persist) {
      try {
        localStorage.setItem('msc-theme', theme);
      } catch (e) {}
    }
  }

  function initTheme() {
    const theme = currentTheme();
    applyTheme(theme, false);
    if (els.themeToggle) {
      els.themeToggle.addEventListener('click', function () {
        applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
      });
    }
  }

  function getProjects() {
    return data && Array.isArray(data.projects) ? data.projects : [];
  }

  function computeTagStats(projects) {
    tagCounts = new Map();
    projects.forEach(function (project) {
      (project.tags || []).forEach(function (tag) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      });
    });
    tagList = Array.from(tagCounts.keys()).sort(function (a, b) {
      return tagCounts.get(b) - tagCounts.get(a) || a.localeCompare(b, 'zh-CN');
    });
  }

  function categoryCount(categoryId) {
    return getProjects().filter(function (project) {
      return project.category === categoryId;
    }).length;
  }

  function renderStats() {
    const projects = getProjects();
    const totalStars = projects.reduce(function (sum, project) {
      return sum + (Number(project.stars) || 0);
    }, 0);
    const featured = projects.filter(function (project) {
      return project.featured;
    }).length;

    els.stats.innerHTML = [
      ['收录项目', formatNumber(projects.length)],
      ['分类', formatNumber(data.categories.length)],
      ['标签', formatNumber(tagList.length)],
      ['总星标', formatCompact(totalStars)],
    ]
      .map(function (item) {
        return (
          '<div class="stat">' +
          '<span class="stat-value">' + escapeHtml(item[1]) + '</span>' +
          '<span class="stat-label">' + escapeHtml(item[0]) + '</span>' +
          '</div>'
        );
      })
      .join('');

    const updateDate = data.meta && data.meta.updatedAt ? formatDate(data.meta.updatedAt) : '—';
    const note = data.meta && data.meta.updateNote ? data.meta.updateNote : '';
    els.heroMeta.textContent =
      '数据更新于 ' + updateDate + ' · ' + featured + ' 个精选' + (note ? ' · ' + note : '');
    els.footerUpdated.textContent = '数据更新：' + updateDate;
  }

  function renderCategoryFilters() {
    const projects = getProjects();
    const buttons = [];
    buttons.push(
      '<button class="chip" type="button" data-category="all" aria-pressed="' +
        (state.category === 'all') +
        '">全部<span class="chip-count">' + projects.length + '</span></button>'
    );
    data.categories.forEach(function (category) {
      buttons.push(
        '<button class="chip" type="button" data-category="' + escapeHtml(category.id) +
          '" aria-pressed="' + (state.category === category.id) + '">' +
          '<span class="chip-dot ' + escapeHtml(category.id) + '"></span>' +
          escapeHtml(category.name) +
          '<span class="chip-count">' + categoryCount(category.id) + '</span></button>'
      );
    });
    els.categoryFilters.innerHTML = buttons.join('');
  }

  function updateCategoryButtons() {
    $$('#categoryFilters [data-category]').forEach(function (button) {
      button.setAttribute('aria-pressed', button.dataset.category === state.category ? 'true' : 'false');
    });
  }

  function renderCategoryLegend() {
    els.categoryLegend.innerHTML = data.categories
      .map(function (category) {
        return (
          '<article class="legend-card" data-cat="' + escapeHtml(category.id) + '">' +
          '<div class="legend-top">' +
          '<span class="legend-dot"></span>' +
          '<span class="legend-name">' + escapeHtml(category.name) + '</span>' +
          '<span class="legend-count">' + categoryCount(category.id) + ' 个</span>' +
          '</div>' +
          '<p class="legend-desc">' + escapeHtml(category.description) + '</p>' +
          '</article>'
        );
      })
      .join('');
  }

  function renderTagFilters() {
    const selected = state.tags;
    let visible = tagList.slice();
    if (!state.showAllTags) {
      visible = visible.slice(0, TOP_TAGS);
      selected.forEach(function (tag) {
        if (visible.indexOf(tag) === -1 && tagCounts.has(tag)) visible.push(tag);
      });
    }
    els.tagFilters.innerHTML = visible
      .map(function (tag) {
        return (
          '<button class="chip" type="button" data-tag="' + escapeHtml(tag) +
          '" aria-pressed="' + (selected.has(tag) ? 'true' : 'false') + '">#' +
          escapeHtml(tag) + '<span class="chip-count">' + tagCounts.get(tag) + '</span></button>'
        );
      })
      .join('');

    const canToggle = tagList.length > TOP_TAGS;
    els.toggleTags.hidden = !canToggle;
    if (canToggle) {
      els.toggleTags.textContent = state.showAllTags ? '收起标签' : '展开全部标签（' + tagList.length + '）';
    }
  }

  function badgeClass(label) {
    switch (label) {
      case '官方':
        return 'badge-official';
      case '核心':
        return 'badge-core';
      case '本库采用':
        return 'badge-adopted';
      case '已停止更新':
        return 'badge-stopped';
      default:
        return '';
    }
  }

  function externalIcon() {
    return (
      '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M14 3h7v7"></path><path d="M10 14 21 3"></path>' +
      '<path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"></path></svg>'
    );
  }

  function cardHtml(project) {
    const category = categoryMap.get(project.category) || { name: project.category, id: project.category };
    const badges = [];
    if (project.featured) badges.push(['精选', 'badge-featured']);
    (project.badges || []).forEach(function (badge) {
      badges.push([badge, badgeClass(badge)]);
    });
    if (project.archived) badges.push(['已归档', 'badge-stopped']);

    const badgeHtml = badges
      .map(function (badge) {
        return '<span class="badge ' + badge[1] + '">' + escapeHtml(badge[0]) + '</span>';
      })
      .join('');

    const tags = (project.tags || [])
      .map(function (tag) {
        return (
          '<button class="tag" type="button" data-tag="' + escapeHtml(tag) +
          '" title="筛选标签：' + escapeHtml(tag) + '">#' + escapeHtml(tag) + '</button>'
        );
      })
      .join('');

    const metaItems = [];
    metaItems.push('<span class="meta-item stars" title="GitHub Stars">★ ' + escapeHtml(formatNumber(project.stars)) + '</span>');
    if (project.language) metaItems.push('<span class="meta-item">' + escapeHtml(project.language) + '</span>');
    if (project.pushedAt) metaItems.push('<span class="meta-item" title="最近一次推送时间">更新 ' + escapeHtml(formatDate(project.pushedAt)) + '</span>');
    if (project.license) {
      metaItems.push(
        '<span class="meta-item license" title="许可证：' + escapeHtml(project.license) + '">' +
          escapeHtml(project.license) + '</span>'
      );
    }

    const docsLabel = project.category === 'docs' || DOCS_URL_RE.test(project.homepage || '');
    const homepageAction = project.homepage
      ? '<a class="btn ghost" href="' + escapeHtml(project.homepage) + '" target="_blank" rel="noopener noreferrer">' +
        (docsLabel ? '文档' : '主页') + externalIcon() + '</a>'
      : '';

    return (
      '<article class="card" data-cat="' + escapeHtml(project.category) + '">' +
      '<div class="card-top">' +
      '<span class="category-badge">' + escapeHtml(category.name) + '</span>' +
      '<span class="badges">' + badgeHtml + '</span>' +
      '</div>' +
      '<h3 class="card-title"><a href="' + escapeHtml(project.url) + '" target="_blank" rel="noopener noreferrer">' +
      escapeHtml(project.name) + '</a></h3>' +
      '<p class="card-repo">' + escapeHtml(project.repo) + '</p>' +
      '<p class="card-desc">' + escapeHtml(project.description) + '</p>' +
      (project.note
        ? '<div class="note"><span class="note-label" aria-hidden="true">注</span><span>' + escapeHtml(project.note) + '</span></div>'
        : '') +
      '<div class="card-tags">' + tags + '</div>' +
      '<div class="card-meta">' + metaItems.join('') + '</div>' +
      '<div class="card-actions">' +
      '<a class="btn primary" href="' + escapeHtml(project.url) + '" target="_blank" rel="noopener noreferrer">打开仓库' +
      externalIcon() + '</a>' +
      homepageAction +
      '</div>' +
      '</article>'
    );
  }

  function sortProjects(projects) {
    const sorted = projects.slice();
    sorted.sort(function (a, b) {
      if (state.sort === 'stars') {
        return (Number(b.stars) || 0) - (Number(a.stars) || 0) || a.repo.localeCompare(b.repo, 'zh-CN');
      }
      if (state.sort === 'updated') {
        const aTime = a.pushedAt ? Date.parse(a.pushedAt) : 0;
        const bTime = b.pushedAt ? Date.parse(b.pushedAt) : 0;
        return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0) ||
          a.repo.localeCompare(b.repo, 'zh-CN');
      }
      if (state.sort === 'name') {
        return a.name.localeCompare(b.name, 'zh-CN') || a.repo.localeCompare(b.repo, 'zh-CN');
      }
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        (Number(b.stars) || 0) - (Number(a.stars) || 0) ||
        a.repo.localeCompare(b.repo, 'zh-CN');
    });
    return sorted;
  }

  function isDefaultState() {
    return (
      !state.query.trim() &&
      state.category === 'all' &&
      state.tags.size === 0 &&
      !state.featuredOnly &&
      state.sort === 'recommended'
    );
  }

  function syncUrl() {
    const params = new URLSearchParams();
    if (state.query) params.set('q', state.query);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.tags.size) params.set('tags', Array.from(state.tags).sort().join(','));
    if (state.featuredOnly) params.set('featured', '1');
    if (state.sort !== 'recommended') params.set('sort', state.sort);
    const search = params.toString();
    const target = location.pathname + (search ? '?' + search : '') + location.hash;
    if (location.search !== (search ? '?' + search : '')) {
      try {
        history.replaceState(null, '', target);
      } catch (e) {}
    }
  }

  function applyFilters() {
    if (!data) return;
    const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const projects = getProjects();

    const filtered = projects.filter(function (project) {
      if (state.category !== 'all' && project.category !== state.category) return false;
      if (state.featuredOnly && !project.featured) return false;
      for (const tag of state.tags) {
        if ((project.tags || []).indexOf(tag) === -1) return false;
      }
      if (tokens.length) {
        const category = categoryMap.get(project.category);
        const haystack = [
          project.name,
          project.repo,
          project.description,
          project.note,
          project.language,
          project.license,
          (project.tags || []).join(' '),
          (project.badges || []).join(' '),
          category ? category.name : '',
          project.category,
        ]
          .join(' ')
          .toLowerCase();
        if (!tokens.every(function (token) { return haystack.indexOf(token) !== -1; })) return false;
      }
      return true;
    });

    const sorted = sortProjects(filtered);
    els.grid.innerHTML = sorted.map(cardHtml).join('');
    els.grid.hidden = sorted.length === 0;
    els.empty.hidden = sorted.length > 0;
    els.resultCount.textContent = '显示 ' + sorted.length + ' / ' + projects.length + ' 个项目';
    els.clearSearch.hidden = !state.query;
    els.featuredToggle.checked = state.featuredOnly;
    els.sortSelect.value = state.sort;
    els.resetFilters.hidden = isDefaultState();

    renderTagFilters();
    updateCategoryButtons();
    syncUrl();
  }

  function toggleTag(tag, focusFilter) {
    if (state.tags.has(tag)) state.tags.delete(tag);
    else state.tags.add(tag);
    applyFilters();
    if (focusFilter) {
      const chip = $$('#tagFilters [data-tag]').find(function (button) {
        return button.dataset.tag === tag;
      });
      if (chip) chip.focus({ preventScroll: true });
    }
  }

  function resetAll() {
    state.query = '';
    state.category = 'all';
    state.tags.clear();
    state.featuredOnly = false;
    state.sort = 'recommended';
    state.showAllTags = false;
    els.searchInput.value = '';
    els.featuredToggle.checked = false;
    els.sortSelect.value = 'recommended';
    applyFilters();
    renderCategoryFilters();
  }

  function parseUrlState() {
    const params = new URLSearchParams(location.search);
    const q = params.get('q');
    if (q) state.query = q;
    const category = params.get('category');
    if (category && (category === 'all' || categoryMap.has(category))) state.category = category;
    const tags = params.get('tags');
    if (tags) {
      tags.split(',').forEach(function (tag) {
        if (tagCounts.has(tag)) state.tags.add(tag);
      });
    }
    if (params.get('featured') === '1') state.featuredOnly = true;
    const sort = params.get('sort');
    if (SORT_VALUES.indexOf(sort) !== -1) state.sort = sort;
  }

  function bindEvents() {
    els.searchInput.addEventListener('input', function (event) {
      state.query = event.target.value;
      applyFilters();
    });

    els.clearSearch.addEventListener('click', function () {
      state.query = '';
      els.searchInput.value = '';
      applyFilters();
      els.searchInput.focus();
    });

    els.sortSelect.addEventListener('change', function (event) {
      state.sort = event.target.value;
      applyFilters();
    });

    els.featuredToggle.addEventListener('change', function (event) {
      state.featuredOnly = event.target.checked;
      applyFilters();
    });

    els.categoryFilters.addEventListener('click', function (event) {
      const button = event.target.closest('[data-category]');
      if (!button) return;
      state.category = button.dataset.category;
      applyFilters();
    });

    els.tagFilters.addEventListener('click', function (event) {
      const button = event.target.closest('button[data-tag]');
      if (!button) return;
      toggleTag(button.dataset.tag, true);
    });

    els.grid.addEventListener('click', function (event) {
      const button = event.target.closest('button[data-tag]');
      if (!button) return;
      const tag = button.dataset.tag;
      toggleTag(tag, false);
      const heading = $('#results-title');
      if (heading) heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    els.toggleTags.addEventListener('click', function () {
      state.showAllTags = !state.showAllTags;
      renderTagFilters();
    });

    [els.resetFilters, els.emptyReset].forEach(function (button) {
      if (button) button.addEventListener('click', resetAll);
    });
  }

  async function loadData() {
    try {
      const response = await fetch('data/repos.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const next = await response.json();
      if (!next || !Array.isArray(next.projects) || !Array.isArray(next.categories)) {
        throw new Error('数据格式不正确');
      }
      data = next;
      categoryMap = new Map(data.categories.map(function (category) {
        return [category.id, category];
      }));
      computeTagStats(getProjects());
      parseUrlState();
      els.searchInput.value = state.query;
      els.featuredToggle.checked = state.featuredOnly;
      els.sortSelect.value = state.sort;
      renderStats();
      renderCategoryFilters();
      renderCategoryLegend();
      applyFilters();
      els.loading.hidden = true;
    } catch (error) {
      console.error(error);
      els.loading.textContent = '加载失败。请刷新页面，或前往 GitHub 仓库查看 data/repos.json。';
    }
  }

  initTheme();
  bindEvents();
  loadData();
})();
