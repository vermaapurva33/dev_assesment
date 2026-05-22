# ANSWERS.md

## 1. How to Run

```bash
# Prerequisites: Node.js 18+ (tested on Node 20)
# No API keys required — works out of the box

git clone https://github.com/vermaapurva33/dev_assesment.git
cd dev_assesment
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser. Enter a GitHub handle (required) and optionally a Codeforces handle, then click "Analyze."

**Optional:** For higher GitHub API rate limits (5000/hr instead of 60/hr), create a free Personal Access Token at [github.com/settings/tokens](https://github.com/settings/tokens) with no scopes, copy `.env.example` to `.env`, and paste the token.

---

## 2. Stack Choice

**Chosen: Vite + Vanilla HTML/CSS/JS + Chart.js**

I picked vanilla JavaScript over React/Vue because this project is fundamentally a data-fetching + visualization dashboard — the DOM updates are straightforward (fetch data → render panels) and don't benefit from virtual DOM diffing or reactive state management. Vanilla JS also produces a smaller bundle with zero runtime overhead, which matters when we're already loading Chart.js from CDN.

Vite was chosen over Webpack because it starts in <200ms with no config and supports ES modules natively, which is all this project needs.

**Worse choice: Next.js or a full React SPA.** For a dashboard that has no routing, no server-side rendering needs, and no complex component state, React adds ~40KB of runtime for no benefit. The JSX compilation step and component lifecycle overhead would slow development for what is essentially "fetch JSON → build HTML."

---

## 3. One Real Edge Case

**File:** `src/api/base.js`, **Lines 90–100** (the AbortController timeout + retry logic)

```javascript
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), timeout);

try {
  const response = await fetch(url, {
    headers: { 'Accept': 'application/json', ...headers },
    signal: controller.signal,
  });
  clearTimeout(timeoutId);
```

**What it handles:** When the Codeforces API is slow (which happens frequently — their servers are in Russia and often lag 5-15 seconds), the `AbortController` fires after 10 seconds, converting an indefinite hang into a caught `AbortError`. The retry loop then waits with exponential backoff (1s, 2s) and tries again.

**Without this handling:** The user would see the loading skeleton forever with no feedback. The `Promise` from `fetch()` would hang indefinitely because `fetch()` has no built-in timeout. The UI would appear frozen, and there's no way for the user to know whether it's still loading or has silently failed.

Additionally, on **line 148**, we specifically check for `AbortError` by name rather than catching all errors the same way — this lets us show "API is slow, retrying…" instead of a generic error message.

---

## 4. AI Usage

I used AI (Gemini via Antigravity) in the following places:

1. **Project scaffolding and boilerplate** — I described the project concept and asked AI to help generate the initial file structure, CSS design system tokens, and Vite config. This saved time on repetitive setup.

2. **Chart.js configuration** — I asked AI for the correct Chart.js v4 config syntax for radar and doughnut charts. The AI gave me configurations with `scales.r.angleLines` which is deprecated in v4; I removed that and used `scales.r.grid` instead.

3. **Codeforces API response format** — I asked AI about the CF API response structure. It correctly told me responses wrap in `{ status, result }` but initially didn't handle the `status: "FAILED"` case, which I added in `src/api/codeforces.js` lines 18-23.

4. **CSS design system** — AI helped generate the initial CSS custom properties for the monochrome theme. I changed the shadow values from AI's suggestion of `rgba(0,0,0,0.1)` box shadows to much subtler `rgba(0,0,0,0.04)` because the AI's version looked too heavy on a pure dark background.

**One specific change I made:** The AI initially implemented the `aggregateLanguages` function in `github.js` by making a separate `GET /repos/{owner}/{repo}/languages` API call for every single repository. With a user who has 30+ repos, this would burn through the 60-request unauthenticated rate limit immediately. I changed it to use the `language` field already present in the repos list response (which is free — no extra API calls) combined with `repo.size` as a byte approximation. This trades precision for reliability, which is the right tradeoff for a dashboard that needs to work within rate limits.

---

## 5. Honest Gap

**The DevPulse Score algorithm is naive and not calibrated against real developer populations.**

The score uses arbitrary linear mappings (e.g., "20 repos = max activity score," "50 stars = max quality score") that I chose based on intuition, not data. A developer with 5 high-quality repos and 200 stars would score lower on "activity" than someone with 20 empty repos, which is misleading.

**To fix with another day:** I would collect anonymized data from ~1000 GitHub/CF profiles, compute percentile distributions for each metric (repos, stars, rating, etc.), and use percentile-based scoring instead of absolute thresholds. For example, if the median developer has 12 repos, having 12 repos should score 50th percentile (12.5/25), not the current linear mapping. I'd also add weighting — a repo with 100 stars should count more than 10 repos with 0 stars.
