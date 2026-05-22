/**
 * Codeforces API client.
 * All endpoints are free and require no authentication.
 */

import { apiFetch } from './base.js';

const BASE = 'https://codeforces.com/api';

/** Fetch user info */
export async function getUserInfo(handle) {
  const result = await apiFetch(`${BASE}/user.info?handles=${encodeURIComponent(handle)}`, {
    cacheKey: `cf_info_${handle}`,
    cacheTtl: 15 * 60 * 1000,
  });

  if (!result.success) return result;

  // Codeforces wraps responses in { status, result }
  if (result.data.status === 'FAILED') {
    return {
      success: false,
      data: null,
      error: result.data.comment || 'User not found on Codeforces.',
      status: 404,
    };
  }

  return { ...result, data: result.data.result[0] };
}

/** Fetch rating history */
export async function getUserRating(handle) {
  const result = await apiFetch(`${BASE}/user.rating?handle=${encodeURIComponent(handle)}`, {
    cacheKey: `cf_rating_${handle}`,
    cacheTtl: 15 * 60 * 1000,
  });

  if (!result.success) return result;

  if (result.data.status === 'FAILED') {
    return { success: false, data: null, error: result.data.comment || 'Failed to fetch rating.', status: 400 };
  }

  return { ...result, data: result.data.result };
}

/** Fetch user submissions */
export async function getUserSubmissions(handle, count = 5000) {
  const result = await apiFetch(
    `${BASE}/user.status?handle=${encodeURIComponent(handle)}&from=1&count=${count}`,
    {
      cacheKey: `cf_subs_${handle}`,
      cacheTtl: 10 * 60 * 1000,
    }
  );

  if (!result.success) return result;

  if (result.data.status === 'FAILED') {
    return { success: false, data: null, error: result.data.comment || 'Failed to fetch submissions.', status: 400 };
  }

  return { ...result, data: result.data.result };
}

/**
 * Analyze topic strengths and weaknesses from submissions.
 * Returns: { topics: [{ name, solved, attempted, rate }], weakTopics: [...] }
 */
export function analyzeTopics(submissions) {
  const topicStats = {};

  for (const sub of submissions) {
    const tags = sub.problem?.tags || [];
    const isAC = sub.verdict === 'OK';

    for (const tag of tags) {
      if (!topicStats[tag]) {
        topicStats[tag] = { attempted: 0, solved: 0 };
      }
      topicStats[tag].attempted++;
      if (isAC) topicStats[tag].solved++;
    }
  }

  const topics = Object.entries(topicStats)
    .map(([name, stats]) => ({
      name,
      solved: stats.solved,
      attempted: stats.attempted,
      rate: stats.attempted > 0 ? Math.round((stats.solved / stats.attempted) * 100) : 0,
    }))
    .sort((a, b) => b.solved - a.solved);

  // Weak topics: attempted >= 3 times but acceptance rate < 50%
  const weakTopics = topics
    .filter(t => t.attempted >= 3 && t.rate < 50)
    .sort((a, b) => a.rate - b.rate);

  return { topics, weakTopics };
}

/**
 * Analyze difficulty distribution of solved problems.
 * Returns array: [{ rating, count }]
 */
export function analyzeDifficulty(submissions) {
  const solved = new Set();
  const diffMap = {};

  for (const sub of submissions) {
    if (sub.verdict !== 'OK') continue;

    const problemKey = `${sub.problem.contestId}-${sub.problem.index}`;
    if (solved.has(problemKey)) continue;
    solved.add(problemKey);

    const rating = sub.problem.rating || 0;
    if (rating === 0) continue;

    // Round to nearest 100
    const bucket = Math.round(rating / 100) * 100;
    diffMap[bucket] = (diffMap[bucket] || 0) + 1;
  }

  return Object.entries(diffMap)
    .map(([rating, count]) => ({ rating: parseInt(rating), count }))
    .sort((a, b) => a.rating - b.rating);
}

/**
 * Get Codeforces rank color class.
 */
export function getRankColor(rating) {
  if (rating >= 2400) return '#ff0000'; // red
  if (rating >= 2100) return '#ff8c00'; // orange
  if (rating >= 1900) return '#aa00aa'; // purple
  if (rating >= 1600) return '#0000ff'; // blue
  if (rating >= 1400) return '#03a89e'; // cyan
  if (rating >= 1200) return '#008000'; // green
  return '#808080'; // gray
}

/**
 * Calculate unique problems solved.
 */
export function countUniqueSolved(submissions) {
  const solved = new Set();
  for (const sub of submissions) {
    if (sub.verdict === 'OK') {
      solved.add(`${sub.problem.contestId}-${sub.problem.index}`);
    }
  }
  return solved.size;
}
