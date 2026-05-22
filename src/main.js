/**
 * DevPulse — Main Application Entry Point
 */

import { validateGitHubHandle, validateCodeforcesHandle } from './utils/validators.js';
import { calculateScore } from './utils/score.js';
import * as gh from './api/github.js';
import * as cf from './api/codeforces.js';
import { getArticlesByTag } from './api/devto.js';
import { searchStories } from './api/hackernews.js';

// ── Theme Toggle ──
function initTheme() {
  const saved = localStorage.getItem('devpulse_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeIcons(saved);

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('devpulse_theme', next);
    updateThemeIcons(next);
  });
}

function updateThemeIcons(theme) {
  document.getElementById('theme-icon-light').style.display = theme === 'dark' ? 'none' : 'block';
  document.getElementById('theme-icon-dark').style.display = theme === 'dark' ? 'block' : 'none';
}

// ── Skeleton Loaders ──
function showSkeleton(containerId) {
  const el = document.getElementById(containerId);
  el.innerHTML = `
    <div class="skeleton skeleton--text"></div>
    <div class="skeleton skeleton--text-short"></div>
    <div class="skeleton skeleton--chart" style="margin-top:16px"></div>
    <div class="skeleton skeleton--text" style="margin-top:16px"></div>
    <div class="skeleton skeleton--text-short"></div>
  `;
}

function showError(containerId, title, message, retryFn) {
  const el = document.getElementById(containerId);
  el.innerHTML = `
    <div class="error-state">
      <div class="error-state__title">${escapeHtml(title)}</div>
      <div class="error-state__message">${escapeHtml(message)}</div>
      ${retryFn ? '<button class="btn" id="retry-' + containerId + '">Try Again</button>' : ''}
    </div>
  `;
  if (retryFn) {
    document.getElementById('retry-' + containerId)?.addEventListener('click', retryFn);
  }
}

// ── XSS Prevention ──
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ── Chart.js Theme Config ──
function getChartColors() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    text: isDark ? '#a3a3a3' : '#525252',
    grid: isDark ? '#262626' : '#e5e5e5',
    line: isDark ? '#fafafa' : '#0a0a0a',
    bars: isDark
      ? ['#fafafa','#a3a3a3','#737373','#525252','#404040','#303030']
      : ['#0a0a0a','#404040','#525252','#737373','#a3a3a3','#d4d4d4'],
  };
}

// ── Render GitHub Panel ──
async function renderGitHub(handle) {
  showSkeleton('github-content');
  const [profileRes, reposRes, eventsRes] = await Promise.all([
    gh.getUserProfile(handle),
    gh.getUserRepos(handle),
    gh.getUserEvents(handle),
  ]);

  if (!profileRes.success) {
    showError('github-content', 'GitHub Error', profileRes.error, () => renderGitHub(handle));
    return null;
  }

  const profile = profileRes.data;
  const repos = reposRes.success ? reposRes.data : [];
  const events = eventsRes.success ? eventsRes.data : [];
  const languages = gh.aggregateLanguages(repos);
  const workPatterns = gh.analyzeWorkPatterns(events);
  const healthAudit = gh.auditRepoHealth(repos);
  const topRepos = gh.getTopRepos(repos);
  const techStack = gh.getTechStack(repos);
  const ownRepos = repos.filter(r => !r.fork);

  const container = document.getElementById('github-content');
  container.innerHTML = '';

  // Profile card
  const profileHtml = document.createElement('div');
  profileHtml.className = 'profile';
  profileHtml.innerHTML = `
    <img src="${escapeHtml(profile.avatar_url)}" alt="avatar" class="profile__avatar" />
    <div class="profile__info">
      <div class="profile__name">${escapeHtml(profile.name || profile.login)}</div>
      <div class="profile__bio">${escapeHtml(profile.bio || 'No bio')}</div>
      <div class="profile__stats">
        <div class="stat"><span class="stat__value">${profile.public_repos}</span><span class="stat__label">Repos</span></div>
        <div class="stat"><span class="stat__value">${profile.followers}</span><span class="stat__label">Followers</span></div>
        <div class="stat"><span class="stat__value">${profile.following}</span><span class="stat__label">Following</span></div>
      </div>
    </div>
  `;
  container.appendChild(profileHtml);

  // Stats grid
  const totalStars = ownRepos.reduce((s, r) => s + r.stargazers_count, 0);
  const totalForks = ownRepos.reduce((s, r) => s + r.forks_count, 0);
  const statsHtml = document.createElement('div');
  statsHtml.className = 'stats-grid';
  statsHtml.innerHTML = `
    <div class="card"><div class="stat"><span class="stat__value">${totalStars}</span><span class="stat__label">Total Stars</span></div></div>
    <div class="card"><div class="stat"><span class="stat__value">${totalForks}</span><span class="stat__label">Total Forks</span></div></div>
    <div class="card"><div class="stat"><span class="stat__value">${languages.length}</span><span class="stat__label">Languages</span></div></div>
    <div class="card"><div class="stat"><span class="stat__value">${ownRepos.length}</span><span class="stat__label">Own Repos</span></div></div>
  `;
  container.appendChild(statsHtml);

  // Language chart
  if (languages.length > 0) {
    const langSep = document.createElement('div');
    langSep.className = 'section-sep';
    langSep.textContent = 'Language Distribution';
    container.appendChild(langSep);

    const chartWrap = document.createElement('div');
    chartWrap.className = 'chart-container chart-container--small';
    const canvas = document.createElement('canvas');
    canvas.id = 'lang-chart';
    chartWrap.appendChild(canvas);
    container.appendChild(chartWrap);

    const colors = getChartColors();
    const top8 = languages.slice(0, 8);
    new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: top8.map(l => l.name),
        datasets: [{ data: top8.map(l => l.percentage), backgroundColor: colors.bars.concat(['#6b7280','#9ca3af']), borderWidth: 0 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'right', labels: { color: colors.text, font: { family: "'Inter'" }, padding: 12 } } },
      },
    });
  }

  // Work Patterns chart
  const patSep = document.createElement('div');
  patSep.className = 'section-sep';
  patSep.textContent = 'Work Patterns (Recent Activity)';
  container.appendChild(patSep);

  const patWrap = document.createElement('div');
  patWrap.className = 'chart-container chart-container--small';
  const patCanvas = document.createElement('canvas');
  patCanvas.id = 'work-chart';
  patWrap.appendChild(patCanvas);
  container.appendChild(patWrap);

  const colors = getChartColors();
  new Chart(patCanvas, {
    type: 'bar',
    data: {
      labels: workPatterns.map(d => d.day),
      datasets: [{ label: 'Commits', data: workPatterns.map(d => d.commits), backgroundColor: colors.bars[0], borderRadius: 4 }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false }, ticks: { color: colors.text } },
        y: { grid: { color: colors.grid }, ticks: { color: colors.text } },
      },
      plugins: { legend: { display: false } },
    },
  });

  // Top repos
  if (topRepos.length > 0) {
    const repoSep = document.createElement('div');
    repoSep.className = 'section-sep';
    repoSep.textContent = 'Top Repositories';
    container.appendChild(repoSep);

    const repoList = document.createElement('div');
    repoList.className = 'repo-list';
    for (const repo of topRepos) {
      const item = document.createElement('div');
      item.className = 'repo-item';
      item.innerHTML = `
        <div class="repo-item__header">
          <span class="repo-item__name"><a href="${escapeHtml(repo.html_url)}" target="_blank">${escapeHtml(repo.name)}</a></span>
          <span class="badge">${escapeHtml(repo.language || 'N/A')}</span>
        </div>
        <div class="repo-item__desc">${escapeHtml(repo.description || 'No description')}</div>
        <div class="repo-item__meta">
          <span>★ ${repo.stargazers_count}</span>
          <span>⑂ ${repo.forks_count}</span>
          <span>Updated ${new Date(repo.pushed_at).toLocaleDateString()}</span>
        </div>
      `;
      repoList.appendChild(item);
    }
    container.appendChild(repoList);
  }

  // Repo Health Audit
  const unhealthy = healthAudit.filter(r => !r.hasDescription || !r.hasLicense || r.isStale);
  if (unhealthy.length > 0) {
    const healthSep = document.createElement('div');
    healthSep.className = 'section-sep';
    healthSep.textContent = 'Repo Health Audit';
    container.appendChild(healthSep);

    const table = document.createElement('div');
    table.style.overflowX = 'auto';
    table.innerHTML = `
      <table class="health-table">
        <thead><tr><th>Repo</th><th>Description</th><th>License</th><th>Active</th></tr></thead>
        <tbody>
          ${unhealthy.slice(0, 10).map(r => `
            <tr>
              <td><a href="${escapeHtml(r.url)}" target="_blank">${escapeHtml(r.name)}</a></td>
              <td class="${r.hasDescription ? 'text-success' : 'text-danger'}">${r.hasDescription ? '✓' : '✗'}</td>
              <td class="${r.hasLicense ? 'text-success' : 'text-danger'}">${r.hasLicense ? '✓' : '✗'}</td>
              <td class="${r.isStale ? 'text-danger' : 'text-success'}">${r.isStale ? 'Stale' : 'Active'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    container.appendChild(table);
  }

  // Tech Stack tags
  if (techStack.languages.length > 0) {
    const tsSep = document.createElement('div');
    tsSep.className = 'section-sep';
    tsSep.textContent = 'Tech Stack';
    container.appendChild(tsSep);

    const tagCloud = document.createElement('div');
    tagCloud.className = 'tag-cloud';
    for (const lang of techStack.languages) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = lang;
      tagCloud.appendChild(badge);
    }
    for (const topic of techStack.topics.slice(0, 15)) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = topic;
      tagCloud.appendChild(badge);
    }
    container.appendChild(tagCloud);
  }

  return { profile, repos, events, languages, techStack };
}

// ── Render Codeforces Panel ──
async function renderCodeforces(handle) {
  if (!handle) {
    document.getElementById('codeforces-content').innerHTML = '<div class="empty-state"><p>Enter a Codeforces handle to see competitive programming analytics.</p></div>';
    return null;
  }

  showSkeleton('codeforces-content');
  const [infoRes, ratingRes, subsRes] = await Promise.all([
    cf.getUserInfo(handle),
    cf.getUserRating(handle),
    cf.getUserSubmissions(handle),
  ]);

  if (!infoRes.success) {
    showError('codeforces-content', 'Codeforces Error', infoRes.error, () => renderCodeforces(handle));
    return null;
  }

  const info = infoRes.data;
  const ratingHistory = ratingRes.success ? ratingRes.data : [];
  const submissions = subsRes.success ? subsRes.data : [];
  const { topics, weakTopics } = cf.analyzeTopics(submissions);
  const difficulty = cf.analyzeDifficulty(submissions);
  const uniqueSolved = cf.countUniqueSolved(submissions);

  const container = document.getElementById('codeforces-content');
  container.innerHTML = '';

  // Profile
  const profileEl = document.createElement('div');
  profileEl.className = 'profile';
  const rankColor = cf.getRankColor(info.rating || 0);
  profileEl.innerHTML = `
    <img src="${escapeHtml(info.titlePhoto?.startsWith('//') ? 'https:' + info.titlePhoto : (info.titlePhoto || ''))}" alt="avatar" class="profile__avatar" />
    <div class="profile__info">
      <div class="profile__name" style="color:${rankColor}">${escapeHtml(info.handle)}</div>
      <div class="profile__bio">${escapeHtml(info.rank || 'Unrated')} — Max: ${escapeHtml(info.maxRank || 'N/A')}</div>
      <div class="profile__stats">
        <div class="stat"><span class="stat__value" style="color:${rankColor}">${info.rating || 0}</span><span class="stat__label">Rating</span></div>
        <div class="stat"><span class="stat__value">${info.maxRating || 0}</span><span class="stat__label">Max Rating</span></div>
        <div class="stat"><span class="stat__value">${uniqueSolved}</span><span class="stat__label">Solved</span></div>
      </div>
    </div>
  `;
  container.appendChild(profileEl);

  const colors = getChartColors();

  // Rating chart
  if (ratingHistory.length > 0) {
    const ratSep = document.createElement('div');
    ratSep.className = 'section-sep';
    ratSep.textContent = 'Rating Trajectory';
    container.appendChild(ratSep);

    const chartWrap = document.createElement('div');
    chartWrap.className = 'chart-container';
    const canvas = document.createElement('canvas');
    chartWrap.appendChild(canvas);
    container.appendChild(chartWrap);

    new Chart(canvas, {
      type: 'line',
      data: {
        labels: ratingHistory.map(r => new Date(r.ratingUpdateTimeSeconds * 1000).toLocaleDateString()),
        datasets: [{
          label: 'Rating', data: ratingHistory.map(r => r.newRating),
          borderColor: colors.line, backgroundColor: 'transparent',
          tension: 0.3, pointRadius: 2, borderWidth: 2,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        scales: {
          x: { display: false },
          y: { grid: { color: colors.grid }, ticks: { color: colors.text } },
        },
        plugins: { legend: { display: false } },
      },
    });
  }

  // Topic Radar (top 8)
  if (topics.length > 0) {
    const topSep = document.createElement('div');
    topSep.className = 'section-sep';
    topSep.textContent = 'Topic Strengths';
    container.appendChild(topSep);

    const chartWrap = document.createElement('div');
    chartWrap.className = 'chart-container';
    const canvas = document.createElement('canvas');
    chartWrap.appendChild(canvas);
    container.appendChild(chartWrap);

    const top8 = topics.slice(0, 8);
    new Chart(canvas, {
      type: 'radar',
      data: {
        labels: top8.map(t => t.name),
        datasets: [{
          label: 'Solved', data: top8.map(t => t.solved),
          borderColor: colors.line, backgroundColor: colors.line + '1a',
          pointBackgroundColor: colors.line, borderWidth: 2,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        scales: { r: { grid: { color: colors.grid }, ticks: { display: false }, pointLabels: { color: colors.text, font: { size: 11 } } } },
        plugins: { legend: { display: false } },
      },
    });
  }

  // Difficulty distribution
  if (difficulty.length > 0) {
    const diffSep = document.createElement('div');
    diffSep.className = 'section-sep';
    diffSep.textContent = 'Difficulty Distribution';
    container.appendChild(diffSep);

    const chartWrap = document.createElement('div');
    chartWrap.className = 'chart-container chart-container--small';
    const canvas = document.createElement('canvas');
    chartWrap.appendChild(canvas);
    container.appendChild(chartWrap);

    new Chart(canvas, {
      type: 'bar',
      data: {
        labels: difficulty.map(d => d.rating),
        datasets: [{ label: 'Problems', data: difficulty.map(d => d.count), backgroundColor: colors.bars[0], borderRadius: 4 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, indexAxis: 'y',
        scales: {
          x: { grid: { color: colors.grid }, ticks: { color: colors.text } },
          y: { grid: { display: false }, ticks: { color: colors.text, font: { family: "'JetBrains Mono'" } } },
        },
        plugins: { legend: { display: false } },
      },
    });
  }

  // Weakness report
  if (weakTopics.length > 0) {
    const weakSep = document.createElement('div');
    weakSep.className = 'section-sep';
    weakSep.textContent = 'Areas to Improve';
    container.appendChild(weakSep);

    for (const topic of weakTopics.slice(0, 5)) {
      const card = document.createElement('div');
      card.className = 'weakness-card';
      card.innerHTML = `
        <div class="weakness-card__topic">${escapeHtml(topic.name)}</div>
        <div class="weakness-card__detail">${topic.rate}% acceptance (${topic.solved}/${topic.attempted}) — Try more ${escapeHtml(topic.name)} problems on Codeforces</div>
      `;
      container.appendChild(card);
    }
  }

  return { info, ratingHistory, submissions };
}

// ── Render Score Panel ──
function renderScore(githubData, cfData) {
  const container = document.getElementById('score-content');

  if (!githubData) {
    container.innerHTML = '<div class="empty-state"><p>Analyze a profile to see the DevPulse score.</p></div>';
    return;
  }

  const cfInput = {
    info: cfData?.info || null,
    submissions: cfData?.submissions || [],
    ratingHistory: cfData?.ratingHistory || [],
  };

  const score = calculateScore(
    { profile: githubData.profile, repos: githubData.repos, events: githubData.events },
    cfInput
  );

  const circumference = 2 * Math.PI * 70;
  const offset = circumference - (score.total / 100) * circumference;

  container.innerHTML = `
    <div class="score-display">
      <div class="score-circle">
        <svg viewBox="0 0 160 160">
          <circle class="score-circle__bg" cx="80" cy="80" r="70" />
          <circle class="score-circle__progress" cx="80" cy="80" r="70"
            stroke-dasharray="${circumference}" stroke-dashoffset="${offset}" />
        </svg>
        <div class="score-circle__value">
          <span>${score.total}</span>
          <span class="score-circle__label">DevPulse</span>
        </div>
      </div>
      <div class="score-breakdown">
        ${renderScoreItem('Activity', score.activity, 25)}
        ${renderScoreItem('Quality', score.quality, 25)}
        ${renderScoreItem('CP Rating', score.cpRating, 25)}
        ${renderScoreItem('Consistency', score.consistency, 25)}
      </div>
      <div style="max-width:400px;width:100%">
        ${score.recommendations.map(r => `<p style="font-size:var(--font-size-xs);color:var(--text-secondary);margin-bottom:8px;">→ ${escapeHtml(r)}</p>`).join('')}
      </div>
    </div>
  `;
}

function renderScoreItem(label, value, max) {
  const pct = (value / max) * 100;
  return `
    <div class="score-item">
      <span class="score-item__label">${label}</span>
      <div class="score-item__bar"><div class="score-item__bar-fill" style="width:${pct}%"></div></div>
      <span class="score-item__value">${value}/${max}</span>
    </div>
  `;
}

// ── Render News Panel ──
async function renderNews(techStack) {
  const container = document.getElementById('news-content');
  container.innerHTML = '<div class="skeleton skeleton--card"></div><div class="skeleton skeleton--card"></div>';

  const topLangs = (techStack?.languages || ['javascript', 'python', 'programming']).slice(0, 3);
  const results = await Promise.all([
    ...topLangs.map(lang => getArticlesByTag(lang.toLowerCase(), 3)),
    ...topLangs.map(lang => searchStories(lang, 3)),
  ]);

  const articles = [];
  for (let i = 0; i < topLangs.length; i++) {
    if (results[i].success) {
      for (const a of results[i].data) {
        articles.push({ title: a.title, url: a.url, points: a.positive_reactions_count || 0, source: 'Dev.to', date: a.published_at });
      }
    }
    if (results[i + topLangs.length]?.success) {
      for (const a of results[i + topLangs.length].data) {
        articles.push({ title: a.title, url: a.url, points: a.points || 0, source: 'HackerNews', date: a.created_at });
      }
    }
  }

  // Deduplicate by title and sort by points
  const seen = new Set();
  const unique = articles.filter(a => {
    if (!a.title || seen.has(a.title)) return false;
    seen.add(a.title);
    return true;
  }).sort((a, b) => b.points - a.points).slice(0, 12);

  container.innerHTML = '';
  if (unique.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No news articles found for your tech stack.</p></div>';
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'news-grid';
  for (const article of unique) {
    const card = document.createElement('a');
    card.className = 'news-card';
    card.href = article.url;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    card.innerHTML = `
      <div class="news-card__source">${escapeHtml(article.source)}</div>
      <div class="news-card__title">${escapeHtml(article.title)}</div>
      <div class="news-card__meta">
        <span>▲ ${article.points}</span>
        <span>${article.date ? new Date(article.date).toLocaleDateString() : ''}</span>
      </div>
    `;
    grid.appendChild(card);
  }
  container.appendChild(grid);
}

// ── Main Analyze Flow ──
let lastTechStack = null;

async function analyze() {
  const ghInput = document.getElementById('github-handle');
  const cfInput = document.getElementById('cf-handle');
  const ghError = document.getElementById('github-error');
  const cfError = document.getElementById('cf-error');
  const btn = document.getElementById('analyze-btn');

  const ghHandle = ghInput.value.trim();
  const cfHandle = cfInput.value.trim();

  // Validate
  const ghValidation = validateGitHubHandle(ghHandle);
  const cfValidation = validateCodeforcesHandle(cfHandle);

  ghInput.classList.toggle('input--error', !ghValidation.valid);
  ghError.textContent = ghValidation.message;
  cfInput.classList.toggle('input--error', !cfValidation.valid);
  cfError.textContent = cfValidation.message;

  if (!ghValidation.valid) return;

  // Switch to dashboard
  document.getElementById('landing-section').style.display = 'none';
  document.getElementById('dashboard-section').style.display = '';

  // Show loading state
  btn.disabled = true;
  btn.classList.add('btn--loading');

  // Fetch all data in parallel
  const [ghData, cfData] = await Promise.all([
    renderGitHub(ghHandle),
    renderCodeforces(cfHandle),
  ]);

  // Render score
  renderScore(ghData, cfData);

  // Render news based on detected tech stack
  lastTechStack = ghData?.techStack || null;
  await renderNews(lastTechStack);

  btn.disabled = false;
  btn.classList.remove('btn--loading');
}

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  lucide.createIcons();

  document.getElementById('analyze-btn').addEventListener('click', analyze);

  // Enter key triggers analyze
  document.getElementById('github-handle').addEventListener('keydown', e => { if (e.key === 'Enter') analyze(); });
  document.getElementById('cf-handle').addEventListener('keydown', e => { if (e.key === 'Enter') analyze(); });

  // Refresh news
  document.getElementById('refresh-news-btn').addEventListener('click', () => renderNews(lastTechStack));
});
