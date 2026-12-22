# Aryans.AgenTs

**Author:** Aryan.AgenTs  
**Contact:** [balocharyanjan@gmail.com](mailto:balocharyanjan@gmail.com)

A mobile-first autonomous multi-agent AI workspace and trending freelance services studio built with **Next.js 15**, **TypeScript**, and **Tailwind CSS**.

## Core Features

- **Freelance Studio (`10 Trending Services`)** — Ready-to-sell Starter, Standard, and Pro service packages across AI Chatbots, n8n/Make.com Automation, Next.js MVPs, UI/UX Landing Pages, SEO Content Clusters, Short-Form Video Scripts, App Security Audits, Pitch Research Briefs, KPI Dashboards, and B2B Outreach Kits. Includes live AI demo dispatch, ready-to-paste gig pitches, an interactive client proposal generator, and pre-filled `mailto:balocharyanjan@gmail.com` booking links.
- **10 Specialized Robotic Agents** — Research, Developer, Designer, Analyst, Writer, Planner, Automation, Security, Knowledge, and Manager units with distinct responsibilities, custom directives, enable/disable toggles, and status tracking.
- **Mission Control (20-Module Autonomous Engine)** — Capability registry, task decomposition, dependency graphs, parallel/sequential execution waves, inter-agent handoffs, shared working memory, conflict detection, output verification, recovery, approval gates, and mission reports.
- **Central Brain & Agent Chat** — Streaming multi-agent orchestration, task classification, safe retry/backoff over free-tier Gemini models (`gemini-helium`, `gemini-3.5-flash-lite`, `gemini-4-hydrogen`), and honest error reporting when server secrets are missing.
- **Automation, Knowledge, Memory & Task History** — Reusable freelance task templates, multi-step workflows, searchable project notes/files, user-approved persistent memory, and full cancellation/re-run controls stored locally in the browser.
- **4 Robotic Dark Themes & Android-First UI** — Navy Cobalt, Obsidian Emerald, Graphite Crimson, and Carbon Amber themes with thumb-friendly mobile navigation.

## Security & Free-First Design

- `GEMINI_API_KEY` stays strictly server-side inside Next.js API routes (`/api/nova/*`) and is never sent to browser code.
- Local workspace data (tasks, notes, settings, memories) is stored in browser `localStorage` without requiring a paid database.
- Paid-only AI models are filtered out on the server when using the free-tier model fallback chain.

## Local Development

```bash
npm install
cp .env.example .env.local
# Add your GEMINI_API_KEY in .env.local (optional for browsing UI/local triage)
npm run dev
```

Open `http://localhost:3000`.

## Verification Commands

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

## Deployment Notes

- **Full-Stack Live App (Recommended):** Because live AI agent execution runs through server-side Next.js API routes (`/api/nova/*`), deploy on a Node.js host such as **AI Studio Publish**, **Vercel**, or **Google Cloud Run** and set `GEMINI_API_KEY` in the host's server environment variables.
- **Public GitHub Repository:** Push this repository publicly via GitHub; `.gitignore` protects `.env*`, `node_modules/`, and build artifacts so secrets are never committed. *(Note: GitHub Pages only serves static HTML/JS and cannot run server-side `/api/nova/*` routes.)*

## Contact & Services

For custom AI automation, Next.js web builds, security audits, or freelance collaborations, email **[balocharyanjan@gmail.com](mailto:balocharyanjan@gmail.com)**.
