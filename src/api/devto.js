/**
 * Dev.to API client — free, no auth required.
 */

import { apiFetch } from './base.js';

const BASE = 'https://dev.to/api';

/**
 * Fetch articles by tag.
 * @param {string} tag - Technology tag (e.g., 'javascript', 'python')
 * @param {number} perPage - Number of articles to fetch (max 30)
 */
export async function getArticlesByTag(tag, perPage = 5) {
  return apiFetch(`${BASE}/articles?tag=${encodeURIComponent(tag)}&per_page=${perPage}&top=7`, {
    cacheKey: `devto_${tag}_${perPage}`,
    cacheTtl: 15 * 60 * 1000,
  });
}
