/**
 * HackerNews Algolia Search API — free, no auth, 10k req/hr.
 */

import { apiFetch } from './base.js';

const BASE = 'https://hn.algolia.com/api/v1';

/**
 * Search HN stories by query.
 * @param {string} query - Search term
 * @param {number} hitsPerPage - Results per page
 */
export async function searchStories(query, hitsPerPage = 5) {
  const result = await apiFetch(
    `${BASE}/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=${hitsPerPage}`,
    {
      cacheKey: `hn_${query}_${hitsPerPage}`,
      cacheTtl: 15 * 60 * 1000,
    }
  );

  if (!result.success) return result;

  // Normalize HN response format
  const articles = (result.data.hits || []).map(hit => ({
    title: hit.title,
    url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
    points: hit.points,
    comments: hit.num_comments,
    author: hit.author,
    created_at: hit.created_at,
    source: 'HackerNews',
  }));

  return { ...result, data: articles };
}
