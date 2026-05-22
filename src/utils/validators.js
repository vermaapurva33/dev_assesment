/**
 * Input validation for handles.
 * Returns { valid: boolean, message: string }
 */

// GitHub handles: 1-39 chars, alphanumeric + hyphens, no leading/trailing hyphen
const GH_REGEX = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

// Codeforces handles: 1-24 chars, alphanumeric + underscores + hyphens
const CF_REGEX = /^[a-zA-Z0-9_-]{1,24}$/;

export function validateGitHubHandle(handle) {
  const trimmed = (handle || '').trim();

  if (!trimmed) {
    return { valid: false, message: 'GitHub handle is required.' };
  }

  if (trimmed.length > 39) {
    return { valid: false, message: 'Handle too long (max 39 chars).' };
  }

  if (!GH_REGEX.test(trimmed)) {
    return { valid: false, message: 'Invalid handle. Use letters, numbers, hyphens only.' };
  }

  return { valid: true, message: '' };
}

export function validateCodeforcesHandle(handle) {
  const trimmed = (handle || '').trim();

  // Codeforces handle is optional
  if (!trimmed) {
    return { valid: true, message: '' };
  }

  if (trimmed.length > 24) {
    return { valid: false, message: 'Handle too long (max 24 chars).' };
  }

  if (!CF_REGEX.test(trimmed)) {
    return { valid: false, message: 'Invalid handle. Use letters, numbers, underscores only.' };
  }

  return { valid: true, message: '' };
}
