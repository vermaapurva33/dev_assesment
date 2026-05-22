# DevPulse — Developer Analytics Dashboard

A minimal, monochrome web dashboard that combines **GitHub**, **Codeforces**, **Dev.to**, and **HackerNews** APIs to deliver cross-platform developer insights you can't get from any single platform alone.

![DevPulse Screenshot](https://img.shields.io/badge/Stack-Vite%20%2B%20Vanilla%20JS-black?style=flat-square)

## Quick Start

```bash
# Prerequisites: Node.js 18+ installed
# 1. Clone and install
git clone https://github.com/vermaapurva33/dev_assesment.git
cd dev_assesment
npm install

# 2. Run the dev server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Optional: GitHub API Token (Higher Rate Limits)

Without a token, GitHub API allows 60 requests/hour. With a token, you get 5,000/hour.

```bash
# 1. Go to https://github.com/settings/tokens
# 2. Click "Generate new token (classic)"
# 3. No scopes needed — just click "Generate token"
# 4. Copy .env.example to .env and paste your token
cp .env.example .env
# Edit .env and add your token:
# VITE_GITHUB_TOKEN=ghp_your_token_here
```

## Features

### GitHub Analytics
- **Cross-repo language distribution** — aggregated across all repositories (GitHub only shows per-repo)
- **Repo Health Audit** — flags repos missing descriptions, licenses, or inactive >6 months
- **Work Patterns** — commit frequency by day of week derived from events API
- **Tech Stack Overview** — unified tag cloud of all languages and topics
- **Top Repositories** — sorted by stars with metadata

### Codeforces Analytics
- **Rating Trajectory** — line chart of rating history over time
- **Topic Radar** — radar chart showing strengths across problem categories
- **Difficulty Distribution** — what problem ratings you solve most
- **Weakness Report** — topics with <50% acceptance rate flagged for improvement

### Combined Score
- **DevPulse Score (0-100)** — synthesized from GitHub Activity, Code Quality, CP Rating, and Consistency
- **Personalized Recommendations** based on weak areas

### Tech News Feed
- Auto-detects your top languages from GitHub repos
- Fetches relevant articles from **Dev.to** and **HackerNews**
- Sorted by engagement, deduplicated across sources

## Error Handling

| Scenario | How It's Handled |
|----------|-----------------|
| **Slow API** | 10-second timeout with AbortController, 3 retries with exponential backoff |
| **API Error** | Status-specific messages (404, 403/429 rate limit, 500), retry button |
| **Bad Input** | Client-side regex validation, XSS prevention via `textContent` |

## Architecture

```
src/
├── api/           # API clients with shared fetch wrapper
│   ├── base.js    # Timeout, retry, caching layer
│   ├── github.js  # GitHub REST API + data aggregation
│   ├── codeforces.js  # CF API + topic/difficulty analysis
│   ├── devto.js   # Dev.to articles
│   └── hackernews.js  # HN Algolia search
├── components/    # (rendering integrated in main.js)
├── utils/
│   ├── validators.js  # Input validation
│   └── score.js       # DevPulse score algorithm
└── styles/
    ├── index.css      # Design system tokens + themes
    ├── components.css # Component styles
    └── dashboard.css  # Layout + responsive
```

## Tech Stack

- **Vite 5** — build tool
- **Vanilla HTML/CSS/JS** — no framework
- **Chart.js** — charts (CDN)
- **Lucide Icons** — icons (CDN)
- **Inter + JetBrains Mono** — typography (Google Fonts)
