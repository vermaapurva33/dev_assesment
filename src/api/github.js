/**
 * GitHub REST API client.
 * Uses unauthenticated requests (60/hr) or token-based (5000/hr).
 */

import { apiFetch } from './base.js';

const BASE = 'https://api.github.com';

function getHeaders() {
  const headers = { 'Accept': 'application/vnd.github+json' };
  const token = import.meta.env.VITE_GITHUB_TOKEN;
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

/** Fetch user profile */
export async function getUserProfile(handle) {
  return apiFetch(`${BASE}/users/${encodeURIComponent(handle)}`, {
    headers: getHeaders(),
    cacheKey: `gh_profile_${handle}`,
    cacheTtl: 15 * 60 * 1000,
  });
}

/** Fetch all public repos (paginated, up to 300) */
export async function getUserRepos(handle) {
  const allRepos = [];
  const maxPages = 3; // 100 per page × 3 = 300 repos max

  for (let page = 1; page <= maxPages; page++) {
    const result = await apiFetch(
      `${BASE}/users/${encodeURIComponent(handle)}/repos?per_page=100&page=${page}&sort=updated`,
      {
        headers: getHeaders(),
        cacheKey: `gh_repos_${handle}_p${page}`,
        cacheTtl: 10 * 60 * 1000,
      }
    );

    if (!result.success) return result;
    allRepos.push(...result.data);

    // If we got fewer than 100, there are no more pages
    if (result.data.length < 100) break;
  }

  return { success: true, data: allRepos, error: null, status: 200 };
}

/** Fetch language breakdown for a single repo */
export async function getRepoLanguages(owner, repo) {
  return apiFetch(`${BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`, {
    headers: getHeaders(),
    cacheKey: `gh_lang_${owner}_${repo}`,
    cacheTtl: 30 * 60 * 1000,
  });
}

/** Fetch recent public events for a user (max 100) */
export async function getUserEvents(handle) {
  return apiFetch(`${BASE}/users/${encodeURIComponent(handle)}/events/public?per_page=100`, {
    headers: getHeaders(),
    cacheKey: `gh_events_${handle}`,
    cacheTtl: 5 * 60 * 1000,
  });
}

/**
 * Aggregate language data across all repos.
 * Returns sorted array: [{ name, bytes, percentage }]
 */
export function aggregateLanguages(repos) {
  const langMap = {};
  let totalBytes = 0;

  // Use the `language` field from repos as a proxy
  // (avoids extra API calls for per-repo language breakdown)
  for (const repo of repos) {
    if (repo.language) {
      // Approximate bytes using repo size (in KB)
      const bytes = (repo.size || 1) * 1024;
      langMap[repo.language] = (langMap[repo.language] || 0) + bytes;
      totalBytes += bytes;
    }
  }

  return Object.entries(langMap)
    .map(([name, bytes]) => ({
      name,
      bytes,
      percentage: totalBytes > 0 ? Math.round((bytes / totalBytes) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes);
}

/**
 * Analyze work patterns from events.
 * Returns commit counts by day of week.
 */
export function analyzeWorkPatterns(events) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const counts = new Array(7).fill(0);

  for (const event of events) {
    if (event.type === 'PushEvent') {
      const day = new Date(event.created_at).getDay();
      const commitCount = event.payload?.commits?.length || 1;
      counts[day] += commitCount;
    }
  }

  return days.map((name, i) => ({ day: name, commits: counts[i] }));
}

/**
 * Audit repo health — identify repos missing key attributes.
 * Returns array of repos with health flags.
 */
export function auditRepoHealth(repos) {
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  return repos
    .filter(r => !r.fork) // Only analyze owned repos
    .map(repo => ({
      name: repo.name,
      url: repo.html_url,
      hasDescription: !!repo.description,
      hasLicense: !!repo.license,
      hasHomepage: !!repo.homepage,
      isStale: new Date(repo.pushed_at) < sixMonthsAgo,
      lastPushed: repo.pushed_at,
      stars: repo.stargazers_count,
      issues: repo.open_issues_count,
    }))
    .sort((a, b) => {
      // Sort by health score (worse first)
      const scoreA = (a.hasDescription ? 1 : 0) + (a.hasLicense ? 1 : 0) + (a.isStale ? 0 : 1);
      const scoreB = (b.hasDescription ? 1 : 0) + (b.hasLicense ? 1 : 0) + (b.isStale ? 0 : 1);
      return scoreA - scoreB;
    });
}

/**
 * Get top repositories sorted by stars.
 */
export function getTopRepos(repos, limit = 6) {
  return repos
    .filter(r => !r.fork)
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, limit);
}

/**
 * Get unique tech stack (languages + topics).
 */
export function getTechStack(repos) {
  const langs = new Set();
  const topics = new Set();

  for (const repo of repos) {
    if (repo.language) langs.add(repo.language);
    if (repo.topics) repo.topics.forEach(t => topics.add(t));
  }

  return {
    languages: [...langs],
    topics: [...topics],
  };
}
