/**
 * DevPulse Score Calculator
 *
 * Generates a 0-100 score from GitHub + Codeforces data.
 * Breakdown: Activity (25) + Quality (25) + CP Rating (25) + Consistency (25)
 */

/**
 * Calculate the DevPulse score.
 * @param {object} githubData - { profile, repos, events }
 * @param {object} cfData - { info, submissions } (can be null if no CF handle)
 * @returns {{ total, activity, quality, cpRating, consistency, recommendations }}
 */
export function calculateScore(githubData, cfData) {
  const activity = calcActivity(githubData);
  const quality = calcQuality(githubData);
  const cpRating = calcCPRating(cfData);
  const consistency = calcConsistency(githubData, cfData);
  const total = Math.round(activity + quality + cpRating + consistency);
  const recommendations = getRecommendations(activity, quality, cpRating, consistency);

  return { total, activity, quality, cpRating, consistency, recommendations };
}

/** GitHub Activity Score (0-25): repos, commits, language diversity */
function calcActivity(gh) {
  if (!gh?.repos) return 0;

  const repoCount = gh.repos.filter(r => !r.fork).length;
  const repoScore = Math.min(repoCount / 20, 1) * 10; // 20 repos = max

  // Commit frequency from events
  const pushEvents = (gh.events || []).filter(e => e.type === 'PushEvent');
  const commitCount = pushEvents.reduce((sum, e) => sum + (e.payload?.commits?.length || 0), 0);
  const commitScore = Math.min(commitCount / 50, 1) * 8; // 50 recent commits = max

  // Language diversity
  const langs = new Set(gh.repos.map(r => r.language).filter(Boolean));
  const langScore = Math.min(langs.size / 5, 1) * 7; // 5 languages = max

  return Math.round((repoScore + commitScore + langScore) * 10) / 10;
}

/** Code Quality Score (0-25): stars, descriptions, licenses */
function calcQuality(gh) {
  if (!gh?.repos) return 0;

  const ownRepos = gh.repos.filter(r => !r.fork);
  if (ownRepos.length === 0) return 0;

  // Stars
  const totalStars = ownRepos.reduce((sum, r) => sum + r.stargazers_count, 0);
  const starScore = Math.min(totalStars / 50, 1) * 10;

  // Description coverage
  const withDesc = ownRepos.filter(r => r.description).length;
  const descRate = withDesc / ownRepos.length;
  const descScore = descRate * 8;

  // License coverage
  const withLicense = ownRepos.filter(r => r.license).length;
  const licenseRate = withLicense / ownRepos.length;
  const licenseScore = licenseRate * 7;

  return Math.round((starScore + descScore + licenseScore) * 10) / 10;
}

/** Competitive Programming Score (0-25): mapped from CF rating */
function calcCPRating(cf) {
  if (!cf?.info?.rating) return 0;

  const rating = cf.info.rating;

  // Linear mapping: 800->5, 1200->10, 1600->15, 2000->20, 2400->25
  const score = Math.min(Math.max((rating - 400) / 80, 0), 25);
  return Math.round(score * 10) / 10;
}

/** Consistency Score (0-25): recency of activity */
function calcConsistency(gh, cf) {
  let score = 0;
  const now = Date.now();

  // GitHub: last push recency
  if (gh?.repos?.length) {
    const lastPush = Math.max(...gh.repos.map(r => new Date(r.pushed_at).getTime()));
    const daysSincePush = (now - lastPush) / (1000 * 60 * 60 * 24);
    score += daysSincePush < 7 ? 12.5 : daysSincePush < 30 ? 8 : daysSincePush < 90 ? 4 : 1;
  }

  // Codeforces: last contest recency
  if (cf?.ratingHistory?.length) {
    const lastContest = cf.ratingHistory[cf.ratingHistory.length - 1];
    const daysSinceContest = (now - lastContest.ratingUpdateTimeSeconds * 1000) / (1000 * 60 * 60 * 24);
    score += daysSinceContest < 30 ? 12.5 : daysSinceContest < 90 ? 8 : daysSinceContest < 180 ? 4 : 1;
  } else {
    // No CF data — give partial credit based on GitHub alone
    score += score > 8 ? 4 : 2;
  }

  return Math.round(score * 10) / 10;
}

/** Generate recommendations based on weak areas */
function getRecommendations(activity, quality, cpRating, consistency) {
  const recs = [];

  if (activity < 12) recs.push('Create more repositories and commit more frequently to boost your activity score.');
  if (quality < 12) recs.push('Add descriptions, licenses, and README files to your repos to improve code quality signals.');
  if (cpRating < 12) recs.push('Practice competitive programming on Codeforces to improve your problem-solving score.');
  if (consistency < 12) recs.push('Stay active — push code and participate in contests regularly to maintain consistency.');

  if (recs.length === 0) recs.push('Great profile! Keep up the consistent work across both platforms.');

  return recs;
}
