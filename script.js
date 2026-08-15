'use strict';

/* ==========================================================
   Config
   ========================================================== */
const GH_USER = 'DanielCosta1997';
const API_BASE = 'https://api.github.com';

/* Paleta fixa por linguagem (aprox. cores oficiais do GitHub Linguist),
   com fallback determinístico por hash pra linguagens não mapeadas —
   nunca "cor no olho" aleatória a cada load. */
const LANG_COLORS = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5',
  HTML: '#e34c26', CSS: '#563d7c', SCSS: '#c6538c',
  Java: '#b07219', 'C#': '#178600', C: '#555555', 'C++': '#f34b7d',
  Go: '#00ADD8', Rust: '#dea584', PHP: '#4F5D95', Ruby: '#701516',
  Shell: '#89e051', PowerShell: '#012456', Dockerfile: '#384d54',
  Vue: '#41b883', Svelte: '#ff3e00', Kotlin: '#A97BFF', Swift: '#F05138',
  Jupyter_Notebook: '#DA5B0B', 'Jupyter Notebook': '#DA5B0B',
  SQL: '#e38c00', Lua: '#000080', Dart: '#00B4AB', R: '#198CE7',
};
function langColor(name) {
  if (LANG_COLORS[name]) return LANG_COLORS[name];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return `hsl(${h % 360} 62% 58%)`;
}

/* ==========================================================
   Tema (claro/escuro, persistido)
   ========================================================== */
(function initTheme() {
  const saved = localStorage.getItem('daniel-site-theme');
  const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  const theme = saved || (prefersLight ? 'light' : 'dark');
  document.body.setAttribute('data-theme', theme);
})();

document.getElementById('theme-toggle').addEventListener('click', () => {
  const current = document.body.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.body.setAttribute('data-theme', next);
  localStorage.setItem('daniel-site-theme', next);
});

/* ==========================================================
   Tooltip customizado (nunca `title` nativo)
   Suporta formato "Título||linha||linha||..." via data-tooltip
   ========================================================== */
const tooltipEl = document.getElementById('tooltip');
let tooltipTarget = null;

function buildTooltipHTML(raw) {
  const parts = raw.split('||').map(s => s.trim()).filter(Boolean);
  if (parts.length === 0) return '';
  const [title, ...lines] = parts;
  const titleHtml = `<strong>${title}</strong>`;
  const linesHtml = lines.map(l => `<div class="tt-line">${l}</div>`).join('');
  return titleHtml + linesHtml;
}

function showTooltip(target) {
  const raw = target.getAttribute('data-tooltip');
  if (!raw) return;
  tooltipEl.innerHTML = buildTooltipHTML(raw);
  tooltipEl.hidden = false;
  tooltipTarget = target;

  const rect = target.getBoundingClientRect();
  const ttRect = tooltipEl.getBoundingClientRect();
  let top = rect.bottom + 10;
  let left = rect.left + rect.width / 2 - ttRect.width / 2;

  // clamp horizontal
  left = Math.max(12, Math.min(left, window.innerWidth - ttRect.width - 12));

  // se não couber embaixo, mostra em cima
  if (top + ttRect.height > window.innerHeight - 12) {
    top = rect.top - ttRect.height - 10;
  }

  tooltipEl.style.top = `${Math.max(12, top)}px`;
  tooltipEl.style.left = `${left}px`;
  requestAnimationFrame(() => tooltipEl.classList.add('visible'));
}

function hideTooltip() {
  tooltipEl.classList.remove('visible');
  tooltipTarget = null;
  setTimeout(() => { if (!tooltipTarget) tooltipEl.hidden = true; }, 140);
}

document.addEventListener('mouseover', (e) => {
  const target = e.target.closest('[data-tooltip]');
  if (target) showTooltip(target);
});
document.addEventListener('mouseout', (e) => {
  const target = e.target.closest('[data-tooltip]');
  if (target && target === tooltipTarget) hideTooltip();
});
document.addEventListener('focusin', (e) => {
  const target = e.target.closest('[data-tooltip]');
  if (target) showTooltip(target);
});
document.addEventListener('focusout', (e) => {
  const target = e.target.closest('[data-tooltip]');
  if (target && target === tooltipTarget) hideTooltip();
});

/* ==========================================================
   ESC fecha overlay aberto (tooltip) + tira foco de inputs
   Listener único, consulta cada overlay conhecido.
   ========================================================== */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;

  if (tooltipTarget) {
    hideTooltip();
    tooltipTarget.blur?.();
    return;
  }

  const active = document.activeElement;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
    active.blur();
  }
});

/* ==========================================================
   Count-up ao entrar na viewport
   ========================================================== */
function animateCount(el, target, duration = 1400) {
  const suffix = el.getAttribute('data-suffix') ?? '';
  const start = 0;
  const startTime = performance.now();
  function tick(now) {
    const p = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    const value = Math.round(start + (target - start) * eased);
    el.textContent = value.toLocaleString('pt-BR') + suffix;
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

const countObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    const target = Number(el.getAttribute('data-count-to')) || 0;
    animateCount(el, target);
    countObserver.unobserve(el);
  });
}, { threshold: 0.4 });

const achvObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in-view');
      achvObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.2 });

/* ==========================================================
   Fetch GitHub (com fallback gracioso)
   ========================================================== */
async function fetchJSON(url) {
  const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) {
    throw new Error(`GitHub API respondeu ${res.status} em ${url}`);
  }
  return res.json();
}

async function loadGitHubData() {
  const statusEl = document.getElementById('api-status');
  statusEl.textContent = 'Consultando api.github.com…';

  const [profile, repos, events] = await Promise.all([
    fetchJSON(`${API_BASE}/users/${GH_USER}`),
    fetchJSON(`${API_BASE}/users/${GH_USER}/repos?per_page=100&sort=updated`),
    fetchJSON(`${API_BASE}/users/${GH_USER}/events/public`).catch(() => []), // eventos é o menos crítico
  ]);

  return { profile, repos, events };
}

/* ==========================================================
   Derivar métricas a partir dos dados reais
   ========================================================== */
function computeMetrics({ profile, repos, events }) {
  const ownRepos = repos.filter(r => !r.fork);

  const languageCounts = {};
  let totalStars = 0;
  let totalForks = 0;
  ownRepos.forEach(r => {
    if (r.language) languageCounts[r.language] = (languageCounts[r.language] || 0) + 1;
    totalStars += r.stargazers_count || 0;
    totalForks += r.forks_count || 0;
  });

  const languages = Object.entries(languageCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count, pct: Math.round((count / ownRepos.length) * 100) }));

  const createdAt = new Date(profile.created_at);
  const ageMs = Date.now() - createdAt.getTime();
  const ageYearsExact = ageMs / (1000 * 60 * 60 * 24 * 365.25);
  const ageYears = Math.max(0, Math.floor(ageYearsExact));

  const hasStarredRepo = ownRepos.some(r => (r.stargazers_count || 0) > 0);
  const hasForkedByOthers = ownRepos.some(r => (r.forks_count || 0) > 0);
  const recentEventDays = events.length
    ? Math.round((Date.now() - new Date(events[0].created_at).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return {
    publicRepos: profile.public_repos ?? ownRepos.length,
    ownReposCount: ownRepos.length,
    followers: profile.followers ?? 0,
    following: profile.following ?? 0,
    languages,
    languageCount: languages.length,
    totalStars,
    totalForks,
    ageYears,
    ageYearsExact,
    hasStarredRepo,
    hasForkedByOthers,
    hasBio: Boolean(profile.bio),
    hasCompany: Boolean(profile.company),
    hasBlog: Boolean(profile.blog),
    eventCount90d: events.length, // API já retorna só os eventos mais recentes (~90 dias/300 itens)
    recentEventDays,
    reposWithDescription: ownRepos.filter(r => r.description).length,
  };
}

/* ==========================================================
   Sistema de XP / Nível
   Fórmula (transparente, exibida na página via tooltip):
     XP = repos×15 + anos_de_conta×40 + seguidores×3
          + linguagens_distintas×25 + estrelas×10
     Nível = piso(raiz(XP / 20)) + 1
   Curva de raiz quadrada: cada nível seguinte exige mais XP que o
   anterior (progressão de RPG clássica), sem crescer absurdamente rápido.
   ========================================================== */
function computeXP(m) {
  const xp = Math.round(
    m.ownReposCount * 15 +
    m.ageYears * 40 +
    m.followers * 3 +
    m.languageCount * 25 +
    m.totalStars * 10
  );
  return xp;
}

function levelFromXP(xp) {
  return Math.floor(Math.sqrt(xp / 20)) + 1;
}

function xpForLevel(level) {
  // XP mínimo necessário para atingir esse nível (inverso de levelFromXP)
  return Math.pow(level - 1, 2) * 20;
}

/* ==========================================================
   Ícones de conquista — SVG de linha fina (mesmo estilo dos
   stat-cards), nunca emoji/glifo decorativo.
   ========================================================== */
const ACHV_ICONS = {
  polyglot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/></svg>',
  veteran: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2 3 6v6c0 5 3.8 8.5 9 10 5.2-1.5 9-5 9-10V6l-9-4Z"/><path d="m9 12 2 2 4-4"/></svg>',
  collaborator: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2 15 9l7 1-5 5 1.5 7-6.5-3.5L5 22l1.5-7-5-5 7-1Z"/></svg>',
  builder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
  prolific: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 20 9 8l4 6 3-4 5 10"/></svg>',
  network: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="12" cy="18" r="2.4"/><path d="M8 7.2 10.5 16M16 7.2 13.5 16M8.4 6h7.2"/></svg>',
  forked: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="6" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="9" r="2.2"/><path d="M6 7.2V16.8M6 12a6 6 0 0 0 6 0M18 11.2V16.8a3 3 0 0 1-3 3H6"/></svg>',
  documented: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 2h9l5 5v15H6Z"/><path d="M15 2v5h5M9 12h6M9 16h6M9 8h2"/></svg>',
  active: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
  identity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8.5" r="3.5"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/></svg>',
  level10: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2 4 7v10l8 5 8-5V7Z"/></svg>',
  level20: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2 4 7v10l8 5 8-5V7Z"/><path d="M12 2v20"/></svg>',
};
const ACHV_LOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></svg>';

/* ==========================================================
   Conquistas — condições calculadas a partir de dados reais
   ========================================================== */
function buildAchievements(m) {
  return [
    {
      id: 'polyglot',
      name: 'Poliglota',
      desc: 'Usa 5 ou mais linguagens de programação distintas em repositórios públicos.',
      req: `Linguagens distintas ≥ 5 (atual: ${m.languageCount})`,
      unlocked: m.languageCount >= 5,
    },
    {
      id: 'veteran',
      name: 'Veterano',
      desc: 'Mantém conta ativa no GitHub há 3 anos ou mais.',
      req: `Idade da conta ≥ 3 anos (atual: ${m.ageYears})`,
      unlocked: m.ageYears >= 3,
    },
    {
      id: 'collaborator',
      name: 'Colaborador',
      desc: 'Tem pelo menos um repositório que recebeu estrelas de outras pessoas.',
      req: `Estrelas recebidas ≥ 1 (atual: ${m.totalStars})`,
      unlocked: m.hasStarredRepo,
    },
    {
      id: 'builder',
      name: 'Construtor',
      desc: 'Publicou 10 ou mais repositórios próprios (sem contar forks).',
      req: `Repositórios próprios ≥ 10 (atual: ${m.ownReposCount})`,
      unlocked: m.ownReposCount >= 10,
    },
    {
      id: 'prolific',
      name: 'Produtivo',
      desc: 'Publicou 20 ou mais repositórios próprios.',
      req: `Repositórios próprios ≥ 20 (atual: ${m.ownReposCount})`,
      unlocked: m.ownReposCount >= 20,
    },
    {
      id: 'network',
      name: 'Rede em construção',
      desc: 'Já conquistou seguidores reais na plataforma.',
      req: `Seguidores ≥ 5 (atual: ${m.followers})`,
      unlocked: m.followers >= 5,
    },
    {
      id: 'forked',
      name: 'Referência',
      desc: 'Algum repositório próprio já foi bifurcado (fork) por outra pessoa.',
      req: `Forks recebidos ≥ 1 (atual: ${m.totalForks})`,
      unlocked: m.hasForkedByOthers,
    },
    {
      id: 'documented',
      name: 'Bem documentado',
      desc: 'A maioria dos repositórios públicos tem descrição preenchida.',
      req: `Repositórios com descrição ≥ 60% (atual: ${m.ownReposCount ? Math.round((m.reposWithDescription / m.ownReposCount) * 100) : 0}%)`,
      unlocked: m.ownReposCount > 0 && (m.reposWithDescription / m.ownReposCount) >= 0.6,
    },
    {
      id: 'active',
      name: 'Ativo recentemente',
      desc: 'Teve atividade pública no GitHub nos últimos 30 dias.',
      req: m.recentEventDays === null ? 'Sem eventos públicos recentes' : `Último evento há ≤ 30 dias (atual: ${m.recentEventDays})`,
      unlocked: m.recentEventDays !== null && m.recentEventDays <= 30,
    },
    {
      id: 'identity',
      name: 'Perfil completo',
      desc: 'Preencheu bio, empresa e site pessoal no perfil do GitHub.',
      req: 'Bio + empresa + site preenchidos',
      unlocked: m.hasBio && m.hasCompany && m.hasBlog,
    },
    {
      id: 'level10',
      name: 'Nível 10',
      desc: 'Alcançou o nível 10 no sistema de progressão deste perfil.',
      req: 'Nível ≥ 10',
      unlocked: null, // preenchido depois de calcular o nível
    },
    {
      id: 'level20',
      name: 'Nível 20',
      desc: 'Alcançou o nível 20 no sistema de progressão deste perfil.',
      req: 'Nível ≥ 20',
      unlocked: null,
    },
  ];
}

/* ==========================================================
   Render
   ========================================================== */
function renderProfile(profile) {
  const img = document.getElementById('avatar-img');
  const fallback = document.getElementById('avatar-fallback');
  if (profile.avatar_url) {
    img.src = profile.avatar_url;
    img.alt = `Foto de perfil de ${profile.name || GH_USER} no GitHub`;
    img.hidden = false;
    fallback.style.display = 'none';
  }
}

function renderStats(m) {
  const map = {
    repos: m.publicRepos,
    languages: m.languageCount,
    followers: m.followers,
    years: m.ageYears,
    stars: m.totalStars,
    events: m.eventCount90d,
  };
  Object.entries(map).forEach(([key, value]) => {
    const card = document.querySelector(`.stat-card[data-stat="${key}"] .stat-value`);
    if (!card) return;
    card.setAttribute('data-count-to', String(value));
    countObserver.observe(card);
  });
}

function renderXP(xp, level) {
  const currentLevelFloor = xpForLevel(level);
  const nextLevelFloor = xpForLevel(level + 1);
  const span = nextLevelFloor - currentLevelFloor;
  const progressInLevel = xp - currentLevelFloor;
  const pct = span > 0 ? Math.max(2, Math.min(100, (progressInLevel / span) * 100)) : 100;

  document.getElementById('level-value').textContent = level;
  document.getElementById('xp-current-label').textContent = `${xp.toLocaleString('pt-BR')} XP`;
  document.getElementById('xp-next-label').textContent = `${nextLevelFloor.toLocaleString('pt-BR')} XP`;

  const track = document.getElementById('xp-bar-track');
  const fill = document.getElementById('xp-bar-fill');
  const glow = document.getElementById('xp-bar-glow');
  track.setAttribute('aria-valuenow', String(Math.round(pct)));
  track.classList.add('animating');

  requestAnimationFrame(() => {
    fill.style.width = `${pct}%`;
    glow.style.left = `calc(${pct}% - 24px)`;
  });
  setTimeout(() => track.classList.remove('animating'), 1400);

  document.getElementById('xp-hint').textContent =
    `${xp.toLocaleString('pt-BR')} XP acumulados · faltam ${(nextLevelFloor - xp).toLocaleString('pt-BR')} XP para o nível ${level + 1}.`;
}

function renderAchievements(achievements) {
  const grid = document.getElementById('achv-grid');
  grid.innerHTML = '';
  achievements.forEach(a => {
    const card = document.createElement('article');
    card.className = `achv-card ${a.unlocked ? 'unlocked' : 'locked'}`;
    card.innerHTML = `
      <div class="achv-top">
        <div class="achv-icon">${a.unlocked ? ACHV_ICONS[a.id] : ACHV_LOCK_ICON}</div>
        <span class="achv-state">${a.unlocked ? 'Desbloqueada' : 'Bloqueada'}</span>
      </div>
      <h3 class="achv-name">${a.name}</h3>
      <p class="achv-desc">${a.desc}</p>
      <p class="achv-req">${a.req}</p>
    `;
    grid.appendChild(card);
    achvObserver.observe(card);
  });
}

function renderLanguages(languages) {
  const container = document.getElementById('lang-bars');
  container.innerHTML = '';
  if (!languages.length) {
    container.innerHTML = '<p class="xp-hint">Nenhuma linguagem identificada nos repositórios públicos.</p>';
    return;
  }
  languages.slice(0, 10).forEach(lang => {
    const color = langColor(lang.name);
    const row = document.createElement('div');
    row.className = 'lang-row';
    row.innerHTML = `
      <span class="lang-name"><span class="lang-dot" style="background:${color}"></span>${lang.name}</span>
      <span class="lang-track"><span class="lang-fill" style="width:0%;background:${color}"></span></span>
      <span class="lang-pct">${lang.pct}%</span>
    `;
    container.appendChild(row);
  });

  // anima depois de montar no DOM
  requestAnimationFrame(() => {
    container.querySelectorAll('.lang-fill').forEach((el, i) => {
      const pct = languages[i]?.pct ?? 0;
      requestAnimationFrame(() => { el.style.width = `${pct}%`; });
    });
  });
}

function setApiStatus(kind, message) {
  const el = document.getElementById('api-status');
  el.textContent = message;
  el.classList.toggle('is-ok', kind === 'ok');
  el.classList.toggle('is-error', kind === 'error');
}

/* ==========================================================
   Fallback gracioso — dados indisponíveis
   ========================================================== */
function renderUnavailableState(reason) {
  document.getElementById('level-value').textContent = '—';
  document.getElementById('xp-current-label').textContent = '— XP';
  document.getElementById('xp-next-label').textContent = '— XP';
  document.getElementById('xp-hint').textContent =
    'Dados indisponíveis no momento — a API pública do GitHub pode estar limitando requisições (60/hora sem autenticação). Tente novamente em alguns minutos.';

  document.querySelectorAll('.stat-card .stat-value').forEach(el => {
    el.textContent = '—';
  });

  document.getElementById('achv-grid').innerHTML =
    '<p class="xp-hint">Não foi possível calcular as conquistas agora — os dados de origem (API do GitHub) estão indisponíveis. Recarregue a página em instantes.</p>';

  document.getElementById('lang-bars').innerHTML =
    '<p class="xp-hint">Distribuição de linguagens indisponível no momento.</p>';

  setApiStatus('error', `Dados indisponíveis no momento (${reason}). Isso normalmente é rate limit da API pública do GitHub — tente recarregar em alguns minutos.`);
}

/* ==========================================================
   Bootstrap
   ========================================================== */
async function init() {
  try {
    const data = await loadGitHubData();
    renderProfile(data.profile);

    const metrics = computeMetrics(data);
    const xp = computeXP(metrics);
    const level = levelFromXP(xp);

    renderStats(metrics);
    renderXP(xp, level);

    const achievements = buildAchievements(metrics);
    achievements.forEach(a => {
      if (a.id === 'level10') a.unlocked = level >= 10;
      if (a.id === 'level20') a.unlocked = level >= 20;
    });
    renderAchievements(achievements);
    renderLanguages(metrics.languages);

    setApiStatus('ok', `Sincronizado com api.github.com/users/${GH_USER} · dados atualizados nesta visita.`);
  } catch (err) {
    console.error('[perfil-gamificado] falha ao carregar dados do GitHub:', err);
    renderUnavailableState(err.message || 'erro de rede');
  }
}

init();
