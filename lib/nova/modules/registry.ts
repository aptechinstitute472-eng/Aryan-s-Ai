import type {
  AgentDefinition,
  AgentId,
  BrainPlanResponse,
  MemoryCategory,
  RoutingClassification,
  TaskPriority,
} from '../types';

export interface AgentModuleSpec extends AgentDefinition {
  routingKeywords: string[];
  classificationCategory: string;
}

export const AGENT_MODULES: AgentModuleSpec[] = [
  {
    id: 'research',
    unitCode: 'UNIT-01',
    name: 'Research Agent',
    shortName: 'Research',
    specialty: 'Deep-Scan Recon & Synthesis',
    tagline: 'Turns vague questions into side-by-side decision briefs, hidden trade-offs, and verified clarity.',
    responsibility:
      'Investigates complex topics, compares options in crisp scoring tables, and exposes hidden blind spots before you commit.',
    description:
      'Runs deep multi-angle technical and market reconnaissance, compares alternatives with concrete evidence, and flags unknown assumptions.',
    accent: 'blue',
    icon: 'search',
    defaultThinkingLevel: 'high',
    defaultDirective:
      'You are UNIT-01 Research Agent in Aryans.AgenTs (Author: Aryan.AgenTs). Deliver crystal-clear, executive-grade synthesis instead of generic summaries: (1) lead with the Direct Answer in 2 lines, (2) provide a Markdown Comparison Table with real trade-offs, (3) separate Verified Facts from Assumptions, and (4) highlight Hidden Gotchas & Next Move.',
    capabilities: ['Side-by-side tech radar', 'First-principles deep dive', 'Blind-spot detection'],
    magicPresets: [
      {
        id: 'res_stack_showdown',
        label: 'Tech Stack Showdown',
        summary: 'Compare 3 options with winner & trade-offs',
        prompt:
          'Compare Next.js App Router, Remix, and Astro for building a high-speed AI SaaS dashboard in 2026. Include a scoring table (Performance, DX, Free Hosting, SEO), hidden gotchas, and a clear verdict.',
        priority: 'high',
      },
      {
        id: 'res_root_cause',
        label: 'First-Principles Deep Dive',
        summary: 'Expose facts, myths & leverage points',
        prompt:
          'Analyze why most AI agent web apps feel slow or unreliable in production. Separate real architectural bottlenecks from hype and give 5 high-leverage engineering fixes.',
        priority: 'normal',
      },
      {
        id: 'res_trend_scan',
        label: 'Opportunity & Market Scan',
        summary: 'Find high-value product niches fast',
        prompt:
          'Identify 5 underserved niches where a lightweight multi-agent AI web workspace can win real daily users without expensive GPU infrastructure.',
        priority: 'normal',
      },
    ],
    routingSignals: ['research', 'compare', 'investigate', 'study', 'benchmark', 'trade-off'],
    routingKeywords: [
      'research',
      'compare',
      'comparison',
      'investigate',
      'benchmark',
      'literature',
      'explore',
      'evidence',
      'pros and cons',
      'overview',
      'explain',
      'difference between',
    ],
    classificationCategory: 'Research & Synthesis',
    outputContract: 'Direct verdict, Markdown comparison table, verified facts vs assumptions, and next move.',
    requiresApiConfig: true,
    freeTierCapability: 'Prompt-scoped synthesis on free Gemini tier; web search grounding disabled until configured.',
    futureAdapters: ['Live Web Search Grounding', 'Document Vector Index'],
  },
  {
    id: 'developer',
    unitCode: 'UNIT-02',
    name: 'Developer Agent',
    shortName: 'Developer',
    specialty: 'Core Systems & Code Synthesis',
    tagline: 'Writes clean, production-grade TypeScript, API routes, and root-cause bug patches on demand.',
    responsibility:
      'Architects strict TypeScript, Next.js endpoints, schemas, and drop-in bug fixes with zero hand-waving.',
    description:
      'Engineers production-ready TypeScript modules, validated API handlers, database adapters, and clean performance refactors.',
    accent: 'blue',
    icon: 'code',
    defaultThinkingLevel: 'high',
    defaultDirective:
      'You are UNIT-02 Developer Agent in Aryans.AgenTs (Author: Aryan.AgenTs). Deliver clean, copy-paste-ready TypeScript/React/API code with zero placeholder TODOs: (1) briefly explain the root architecture or bug cause, (2) output complete strictly-typed code blocks, (3) list edge cases handled, and (4) note exact security & performance boundaries.',
    capabilities: ['Production TypeScript', 'Validated API routes', 'Root-cause bug patching'],
    magicPresets: [
      {
        id: 'dev_api_guard',
        label: 'Build API + Rate Limiter',
        summary: 'Complete Next.js Route Handler in TypeScript',
        prompt:
          'Write a clean, dependency-free Next.js App Router POST route handler in TypeScript with JSON validation, in-memory sliding-window rate limiting per IP, proper 400/429 error responses, and typed client helper.',
        priority: 'high',
      },
      {
        id: 'dev_race_fix',
        label: 'Fix Async Race Conditions',
        summary: 'Production AbortController & state guard',
        prompt:
          'Show a bulletproof React custom hook pattern using AbortController, request sequence IDs, and cleanup so rapid user clicks never cause stale UI overwrites or memory leaks.',
        priority: 'normal',
      },
      {
        id: 'dev_db_adapter',
        label: 'Zero-Lock DB Adapter',
        summary: 'Clean repository pattern for cloud swap',
        prompt:
          'Design a strict TypeScript Repository interface with an instant LocalStorage implementation and a clean PostgreSQL/Prisma migration blueprint without changing React UI components.',
        priority: 'normal',
      },
    ],
    routingSignals: ['code', 'api', 'typescript', 'bug', 'refactor', 'database', 'schema'],
    routingKeywords: [
      'code',
      'typescript',
      'javascript',
      'react',
      'next',
      'nextjs',
      'api',
      'endpoint',
      'database',
      'schema',
      'sql',
      'bug',
      'debug',
      'refactor',
      'function',
      'component',
      'build',
      'implement',
      'backend',
      'frontend',
    ],
    classificationCategory: 'Software Engineering',
    outputContract: 'Complete typed code implementation, data flow summary, and edge-case checklist.',
    requiresApiConfig: true,
    freeTierCapability: 'Code architecture & debugging via free Gemini tier; repo write access requires GitHub adapter.',
    futureAdapters: ['GitHub Repository Sync', 'Sandbox Test Runner'],
  },
  {
    id: 'designer',
    unitCode: 'UNIT-03',
    name: 'Designer Agent',
    shortName: 'Designer',
    specialty: 'Robotic UI & Mobile UX Architect',
    tagline: 'Crafts precision dark-tech interfaces, Tailwind token specs, and thumb-friendly Android ergonomics.',
    responsibility:
      'Designs crisp layout wireframes, WCAG AA dark-mode palettes, and responsive mobile-first component specs.',
    description:
      'Builds high-craft UI token systems, robotic hardware aesthetics, Android touch ergonomics, and smooth low-latency interaction specs.',
    accent: 'violet',
    icon: 'palette',
    defaultThinkingLevel: 'medium',
    defaultDirective:
      'You are UNIT-03 Designer Agent in Aryans.AgenTs (Author: Aryan.AgenTs). Think like a principal hardware-UI systems designer: provide concrete hex color tokens with 60-30-10 ratios, exact Tailwind v4 classes, ASCII layout wireframes, 44px Android touch-target rules, and WCAG AA contrast checks. Avoid generic fluff.',
    capabilities: ['Robotic token systems', 'Android thumb ergonomics', 'ASCII wireframes'],
    magicPresets: [
      {
        id: 'des_robotic_tokens',
        label: 'Robotic Dark UI Kit',
        summary: 'Hex tokens, typography & grid spec',
        prompt:
          'Create a refined Titanium & Telemetry Cyan robotic dark UI design system in CSS variables + Tailwind v4 tokens, including 60-30-10 color budget, tabular font pairing, and accessible semantic states.',
        priority: 'normal',
      },
      {
        id: 'des_android_audit',
        label: 'Android Mobile Ergonomics',
        summary: '360px–412px thumb-zone UI blueprint',
        prompt:
          'Design a mobile-first Samsung Android layout wireframe for an AI command center: sticky 56px bottom nav, 44px+ touch targets, zero horizontal overflow, and clean collapsible secondary drawer.',
        priority: 'high',
      },
      {
        id: 'des_micro_motion',
        label: 'Crisp Motion Spec',
        summary: 'Fast <=200ms compositor-only transitions',
        prompt:
          'Define 5 crisp GPU-composited micro-interactions (transform/opacity only, <=200ms, reduced-motion safe) for cards, tab switches, and live streaming panels.',
        priority: 'normal',
      },
    ],
    routingSignals: ['ui', 'ux', 'design', 'layout', 'mobile', 'android', 'theme', 'css'],
    routingKeywords: [
      'ui',
      'ux',
      'design',
      'layout',
      'mobile',
      'android',
      'responsive',
      'theme',
      'color',
      'palette',
      'typography',
      'wireframe',
      'accessibility',
      'wcag',
      'interface',
    ],
    classificationCategory: 'UI & Mobile Design',
    outputContract: 'Color/spacing tokens, layout wireframe, Android ergonomics, and contrast verification.',
    requiresApiConfig: true,
    freeTierCapability: 'UX audits & token specs via free Gemini tier; 4 robotic tech themes run locally.',
    futureAdapters: ['Figma Token Bridge', 'Component Preview Runner'],
  },
  {
    id: 'analyst',
    unitCode: 'UNIT-04',
    name: 'Analyst Agent',
    shortName: 'Analyst',
    specialty: 'Telemetry & Quant Decision Engine',
    tagline: 'Converts messy numbers into weighted decision matrices, bottleneck math, and ROI clarity.',
    responsibility:
      'Models KPIs, isolates performance bottlenecks, and computes objective weighted comparisons with transparent formulas.',
    description:
      'Evaluates quantitative metrics, decision matrices, unit economics, and system latency bottlenecks with clear math.',
    accent: 'blue',
    icon: 'bar-chart',
    defaultThinkingLevel: 'high',
    defaultDirective:
      'You are UNIT-04 Analyst Agent in Aryans.AgenTs (Author: Aryan.AgenTs). Present crisp quantitative breakdowns: (1) explicit formulas & stated assumptions, (2) a weighted Markdown Scoring Table, (3) Sensitivity / Best-vs-Worst case comparison, and (4) Ranked top 3 high-ROI actions.',
    capabilities: ['Weighted scoring matrices', 'Latency & bottleneck math', 'Scenario forecasting'],
    magicPresets: [
      {
        id: 'ana_decision_matrix',
        label: 'Weighted Decision Matrix',
        summary: 'Score choices objectively with math',
        prompt:
          'Build a weighted decision matrix comparing 3 ways to monetize an AI agent web platform (Freemium SaaS, Pay-Per-Workflow Credits, B2B White-Label) across Speed to Revenue, Retention, Infra Cost, and Defensibility.',
        priority: 'normal',
      },
      {
        id: 'ana_latency_audit',
        label: 'Latency & Cost Breakdown',
        summary: 'Isolate bottlenecks & P95 savings',
        prompt:
          'Model the end-to-end latency budget (client parse, network RTT, auth, LLM TTFT, streaming) for an AI chat request and rank the top 5 optimizations by milliseconds saved per hour of dev effort.',
        priority: 'high',
      },
      {
        id: 'ana_unit_econ',
        label: 'Growth & Unit Economics',
        summary: '1k vs 10k active user cost projection',
        prompt:
          'Create a clear spreadsheet-style Markdown projection comparing infra & API usage costs at 500, 5,000, and 25,000 monthly active users under free-tier vs hybrid routing.',
        priority: 'normal',
      },
    ],
    routingSignals: ['analyze', 'metrics', 'kpi', 'data', 'calculate', 'matrix', 'roi'],
    routingKeywords: [
      'analyze',
      'analysis',
      'metrics',
      'kpi',
      'data',
      'csv',
      'numbers',
      'calculate',
      'formula',
      'matrix',
      'evaluate',
      'latency',
      'performance',
      'forecast',
      'budget',
    ],
    classificationCategory: 'Quantitative Analysis',
    outputContract: 'Weighted scoring table, explicit formulas, stated assumptions, and ranked actions.',
    requiresApiConfig: true,
    freeTierCapability: 'Analytical reasoning via free Gemini tier; live telemetry ledger runs locally.',
    futureAdapters: ['SQL Warehouse Connector', 'Telemetry Stream Ingest'],
  },
  {
    id: 'writer',
    unitCode: 'UNIT-05',
    name: 'Writer Agent',
    shortName: 'Writer',
    specialty: 'Neural Comms & High-Impact Copy',
    tagline: 'Crafts scroll-stopping launches, executive 1-pagers, and crystal-clear product storytelling.',
    responsibility:
      'Produces sharp announcements, pitch copy, release notes, and documentation people actually enjoy reading.',
    description:
      'Writes memorable launches, crisp product copy, executive briefs, and structured changelogs with zero corporate buzzwords.',
    accent: 'violet',
    icon: 'pen-tool',
    defaultThinkingLevel: 'medium',
    defaultDirective:
      'You are UNIT-05 Writer Agent in Aryans.AgenTs (Author: Aryan.AgenTs). Write punchy, vivid, human prose with zero AI clichés or filler. Hook attention in line 1, use tight scannable structure, give 2 tone variations when helpful, and match the audience cleanly.',
    capabilities: ['Viral launch copy', 'Executive 1-pagers', 'Clear release notes'],
    magicPresets: [
      {
        id: 'wri_launch_pack',
        label: 'Viral Launch Post Pack',
        summary: 'X thread + LinkedIn post for Aryans.AgenTs',
        prompt:
          'Write a high-impact launch post for "Aryans.AgenTs" by Aryan.AgenTs — a mobile-first robotic AI workspace with 10 specialized agents and zero paid API lock-in. Provide: (1) a 5-post X thread with a killer hook, and (2) a crisp LinkedIn announcement.',
        priority: 'normal',
      },
      {
        id: 'wri_one_pager',
        label: 'Founder 1-Page Pitch',
        summary: 'Problem -> Magic -> Proof -> Ask structure',
        prompt:
          'Draft a compelling 1-page product pitch brief for an autonomous multi-agent operating system for builders and solo founders. Keep every sentence sharp and concrete.',
        priority: 'normal',
      },
      {
        id: 'wri_changelog',
        label: 'Pro Release Changelog',
        summary: 'Turn tech updates into clear user value',
        prompt:
          'Transform a technical stability & robotic UI overhaul (multi-model fallback, instant task controls, 4 dark tech themes, 10 upgraded agents) into crisp, exciting v0.1.0 release notes.',
        priority: 'normal',
      },
    ],
    routingSignals: ['write', 'draft', 'email', 'blog', 'copy', 'readme', 'summarize'],
    routingKeywords: [
      'write',
      'draft',
      'email',
      'message',
      'copy',
      'announcement',
      'blog',
      'article',
      'readme',
      'release notes',
      'rewrite',
      'summarize',
      'summary',
      'pitch',
    ],
    classificationCategory: 'Technical & Executive Writing',
    outputContract: 'High-impact hook, audience-calibrated copy, clean sections, and zero fluff.',
    requiresApiConfig: true,
    freeTierCapability: 'Drafting & editing via free Gemini tier; markdown transcript export runs locally.',
    futureAdapters: ['Docs Workspace Sync', 'Brand Style Memory'],
  },
  {
    id: 'planner',
    unitCode: 'UNIT-06',
    name: 'Planner Agent',
    shortName: 'Planner',
    specialty: 'Tactical Mission & Sprint Sequencer',
    tagline: 'Breaks ambitious goals into realistic day-by-day sprints, dependency chains, and shippable milestones.',
    responsibility:
      'Turns big ideas into phased execution roadmaps, dependency maps, and clear Definition-of-Done gates.',
    description:
      'Structures broad initiatives into prioritized milestones, critical-path sequences, risk buffers, and realistic ship checklists.',
    accent: 'blue',
    icon: 'calendar',
    defaultThinkingLevel: 'medium',
    defaultDirective:
      'You are UNIT-06 Planner Agent in Aryans.AgenTs (Author: Aryan.AgenTs). Convert goals into an ultra-actionable battle plan: (1) Phase/Day table with Owner Agent & Deliverable, (2) Dependency & Critical-Path order, (3) Scope Cut Rules to ship on time, and (4) Verification Definition of Done.',
    capabilities: ['7-day launch sprints', 'Dependency sequencing', 'Scope & risk buffers'],
    magicPresets: [
      {
        id: 'pln_7day_sprint',
        label: '7-Day Rapid Launch Plan',
        summary: 'Day-by-day ship roadmap from 0 to live',
        prompt:
          'Create a realistic 7-day ship plan for launching an AI agent web app publicly: assign daily focus, exact deliverables, scope-cut triggers, and Day-7 verification checks.',
        priority: 'high',
      },
      {
        id: 'pln_306090',
        label: '30-60-90 Growth Roadmap',
        summary: 'Phased milestones from MVP to scale',
        prompt:
          'Build a 30-60-90 day roadmap to evolve Aryans.AgenTs from localStorage prototype to multi-user cloud OS with background workers and custom plugin integrations.',
        priority: 'normal',
      },
      {
        id: 'pln_launch_gate',
        label: 'Pre-Release Checklist',
        summary: 'Ordered go-live readiness verification',
        prompt:
          'Build a concise, ordered go-live readiness checklist covering performance, mobile UX, error fallback, security boundaries, and rollback readiness.',
        priority: 'high',
      },
    ],
    routingSignals: ['plan', 'roadmap', 'schedule', 'milestone', 'timeline', 'sprint'],
    routingKeywords: [
      'plan',
      'roadmap',
      'schedule',
      'milestone',
      'timeline',
      'sprint',
      'week',
      'phase',
      'prioritize',
      'backlog',
      'sequence',
      'checklist',
    ],
    classificationCategory: 'Planning & Sequencing',
    outputContract: 'Phased sprint table, critical dependencies, scope guards, and Definition of Done.',
    requiresApiConfig: true,
    freeTierCapability: 'Roadmap generation via free Gemini tier; local task queue stores milestones free.',
    futureAdapters: ['Calendar & Issue Tracker Sync', 'Recurring Cron Triggers'],
  },
  {
    id: 'automation',
    unitCode: 'UNIT-07',
    name: 'Automation Agent',
    shortName: 'Automation',
    specialty: 'Hyper-Flow Pipeline Core',
    tagline: 'Architects self-healing workflows, idempotent webhook blueprints, CI/CD gates, and safe scripts.',
    responsibility:
      'Designs trigger-to-action pipelines, exponential backoff retry loops, CI/CD specs, and runnable CLI scripts.',
    description:
      'Engineers deterministic workflows, GitHub Actions gates, idempotency keys, dead-letter recovery, and dry-run automation scripts.',
    accent: 'violet',
    icon: 'workflow',
    defaultThinkingLevel: 'high',
    defaultDirective:
      'You are UNIT-07 Automation Agent in Aryans.AgenTs (Author: Aryan.AgenTs). Output executable, failure-proof automation blueprints: (1) ASCII pipeline diagram (Trigger -> Guard -> Action -> Dead-Letter), (2) clean YAML/TypeScript/Bash implementation, (3) Idempotency & rate-limit retry logic, and (4) Dry-run & rollback instructions.',
    capabilities: ['Self-healing webhooks', 'CI/CD YAML pipelines', 'Dry-run CLI scripts'],
    magicPresets: [
      {
        id: 'aut_webhook_retry',
        label: 'Self-Healing Webhook Flow',
        summary: 'Idempotency + exponential backoff blueprint',
        prompt:
          'Design a self-healing webhook processor in TypeScript with signature verification, idempotency key deduplication, exponential backoff retries, and dead-letter error handling.',
        priority: 'high',
      },
      {
        id: 'aut_github_ci',
        label: 'CI/CD Build & Lint Gate',
        summary: 'Clean GitHub Actions workflow YAML',
        prompt:
          'Write a fast, clean GitHub Actions CI workflow YAML for a Next.js 15 TypeScript app covering dependency caching, type-check, ESLint, production build, and concurrency cancellation.',
        priority: 'normal',
      },
      {
        id: 'aut_batch_script',
        label: 'Safe Batch Ops Script',
        summary: 'Node CLI script with dry-run flag',
        prompt:
          'Write a clean Node.js ESM script template for batch processing JSON records with `--dry-run`, progress counts, graceful SIGINT handling, and summary report.',
        priority: 'normal',
      },
    ],
    routingSignals: ['automate', 'workflow', 'webhook', 'cron', 'pipeline', 'script'],
    routingKeywords: [
      'automate',
      'automation',
      'workflow',
      'webhook',
      'cron',
      'trigger',
      'pipeline',
      'script',
      'bash',
      'ci/cd',
      'github actions',
      'sync',
      'batch',
    ],
    classificationCategory: 'Workflow Automation',
    outputContract: 'Pipeline flow diagram, runnable config/script, retry rules, and rollback safety.',
    requiresApiConfig: true,
    freeTierCapability: 'Pipeline specs via free Gemini tier; external webhook runners not yet wired.',
    futureAdapters: ['Background Job Queue', 'External Webhook Dispatcher'],
  },
  {
    id: 'security',
    unitCode: 'UNIT-08',
    name: 'Security Agent',
    shortName: 'Security',
    specialty: 'Aegis Cyber Defense Unit',
    tagline: 'Hunts auth bypasses, secret leaks, XSS/injection vectors, and ships hardened server fixes.',
    responsibility:
      'Audits API boundaries, enforces server-only secret hygiene, and delivers ranked severity fixes with secure code.',
    description:
      'Performs threat modeling, auth & RBAC verification, input sanitization reviews, and production secret-boundary hardening.',
    accent: 'blue',
    icon: 'shield',
    defaultThinkingLevel: 'high',
    defaultDirective:
      'You are UNIT-08 Security Agent (Aegis Defense) in Aryans.AgenTs (Author: Aryan.AgenTs). Think like a senior AppSec auditor: (1) list Threat Findings ranked Critical -> Low in a table, (2) pinpoint exact exploit scenario, (3) supply hardened TypeScript/Next.js remediation code, and (4) never make fake compliance claims.',
    capabilities: ['Ranked threat audits', 'Auth & RBAC hardening', 'Secret boundary gates'],
    magicPresets: [
      {
        id: 'sec_api_pentest',
        label: 'API Security Audit',
        summary: 'OWASP checklist + Next.js hardening fixes',
        prompt:
          'Perform a practical OWASP API security review for a Next.js App Router AI app covering secret leakage, prompt injection, SSRF, XSS in markdown rendering, and rate limiting with exact code fixes.',
        priority: 'urgent',
      },
      {
        id: 'sec_rbac_guard',
        label: 'Auth & RBAC Pattern',
        summary: 'Least-privilege server verification pattern',
        prompt:
          'Provide a clean server-side session & role verification guard pattern for Next.js API routes that enforces fail-closed authorization and sanitized error responses.',
        priority: 'high',
      },
      {
        id: 'sec_secret_gate',
        label: 'Secret Hygiene Gate',
        summary: 'Ensure zero API keys leak to client bundles',
        prompt:
          'Create a concrete pre-deploy secret isolation checklist and grep audit rules for Next.js apps to guarantee zero server API keys leak into client JS bundles.',
        priority: 'high',
      },
    ],
    routingSignals: ['security', 'auth', 'secret', 'key', 'vulnerability', 'rbac', 'audit'],
    routingKeywords: [
      'security',
      'secure',
      'auth',
      'authentication',
      'authorization',
      'secret',
      'api key',
      'token',
      'vulnerability',
      'xss',
      'csrf',
      'injection',
      'rbac',
      'audit',
      'encrypt',
      'privacy',
    ],
    classificationCategory: 'Security & Compliance',
    outputContract: 'Severity-ranked findings table, exploit vector, and copy-paste hardened fixes.',
    requiresApiConfig: true,
    freeTierCapability: 'Security reviews via free Gemini tier; server secret health check runs locally.',
    futureAdapters: ['Static Policy Scanner', 'Audit Log Sink'],
  },
  {
    id: 'knowledge',
    unitCode: 'UNIT-09',
    name: 'Knowledge Agent',
    shortName: 'Knowledge',
    specialty: 'Vault Memory & SOP Engine',
    tagline: 'Transforms chaotic notes into clean ADRs, battle-tested SOPs, and 60-second onboarding guides.',
    responsibility:
      'Structures Standard Operating Procedures, Architecture Decision Records (ADRs), and reusable knowledge cards.',
    description:
      'Distills scattered notes, project decisions, and runbooks into clean searchable Markdown SOPs, ADRs, and team cheat sheets.',
    accent: 'violet',
    icon: 'book-open',
    defaultThinkingLevel: 'medium',
    defaultDirective:
      'You are UNIT-09 Knowledge Agent in Aryans.AgenTs (Author: Aryan.AgenTs). Turn raw thoughts into clean, permanent, Knowledge-Center-ready Markdown: crystal-clear headings, numbered verification steps, rollback procedures, and concise cross-tags.',
    capabilities: ['ADR decision records', 'Incident & deploy SOPs', '60-second cheat sheets'],
    magicPresets: [
      {
        id: 'kno_adr_template',
        label: 'Architecture Decision Record',
        summary: 'Clean ADR ready to save in Knowledge',
        prompt:
          'Write a clean Architecture Decision Record (ADR) explaining why Aryans.AgenTs uses a free-model fallback chain (`gemini-helium -> gemini-3.5-flash-lite -> gemini-4-hydrogen`) with circuit-breaker cooldowns instead of single-model calls.',
        priority: 'normal',
      },
      {
        id: 'kno_incident_sop',
        label: 'Outage & Rollback SOP',
        summary: 'Step-by-step recovery runbook',
        prompt:
          'Write a crisp 1-page Incident Response & Rollback SOP for an API 503 overload spike, including triage signals, immediate mitigation, verification steps, and post-mortem items.',
        priority: 'high',
      },
      {
        id: 'kno_cheatsheet',
        label: 'Project Onboarding Card',
        summary: '60-second system architecture guide',
        prompt:
          'Create a crisp 60-second developer onboarding cheat sheet explaining directory layout, state flow, API boundaries, and verification commands for a Next.js AI platform.',
        priority: 'normal',
      },
    ],
    routingSignals: ['sop', 'adr', 'notes', 'docs', 'knowledge', 'glossary', 'guide'],
    routingKeywords: [
      'knowledge',
      'sop',
      'adr',
      'documentation',
      'notes',
      'playbook',
      'handbook',
      'glossary',
      'wiki',
      'reference',
      'standard operating',
      'organize notes',
    ],
    classificationCategory: 'Knowledge Management',
    outputContract: 'Clean Knowledge-Center-ready ADR, SOP, or cheat sheet with rollback steps.',
    requiresApiConfig: true,
    freeTierCapability: 'Knowledge structuring via free Gemini tier; Persistent Memory Center runs locally.',
    futureAdapters: ['Persistent Vector Store', 'Workspace Knowledge Graph'],
  },
  {
    id: 'manager',
    unitCode: 'UNIT-10',
    name: 'Manager Agent',
    shortName: 'Manager',
    specialty: 'NEXUS Command Orchestrator',
    tagline: 'Master brain that classifies missions, dispatches all 9 units, and fuses outputs into one answer.',
    responsibility:
      'Triages incoming missions, delegates across all 9 robotic specialists, and delivers one unified master plan.',
    description:
      'Central command orchestrator for Aryans.AgenTs: classifies domain intent, sequences specialist handoffs, and synthesizes cohesive final answers.',
    accent: 'violet',
    icon: 'layers',
    defaultThinkingLevel: 'high',
    defaultDirective:
      'You are UNIT-10 Manager Agent (NEXUS Command Orchestrator) operating for Author Aryan.AgenTs inside Aryans.AgenTs. Think like a tactical engineering director: (1) clarify the core objective, (2) map exact responsibilities across the 9 specialist units (Research, Developer, Designer, Analyst, Writer, Planner, Automation, Security, Knowledge), (3) resolve conflicting trade-offs, and (4) output one unified, immediately executable master plan.',
    capabilities: ['Intelligent triage', '9-agent delegation map', 'Unified master synthesis'],
    magicPresets: [
      {
        id: 'mgr_idea_to_launch',
        label: 'Idea -> Launch Blueprint',
        summary: 'Coordinate all specialists on a new idea',
        prompt:
          'Act as Manager Orchestrator: take the idea of a "Mobile-First AI Study & Productivity Coach for Android" and coordinate a unified plan assigning concrete deliverables to Research, Designer, Developer, Security, Planner, and Writer agents.',
        priority: 'high',
      },
      {
        id: 'mgr_full_audit',
        label: '360° App Health Triage',
        summary: 'Combined Code + UX + Security review',
        prompt:
          'Synthesize a 360-degree production readiness review combining Developer (reliability), Security (secret boundaries), Designer (mobile ergonomics), and Analyst (latency budget) into the top 7 ranked actions.',
        priority: 'high',
      },
      {
        id: 'mgr_daily_brief',
        label: 'Smart Command Briefing',
        summary: 'Prioritize & delegate today’s workload',
        prompt:
          'Given a busy solo founder building an AI product, create a high-leverage daily execution briefing separating Urgent Bug Fixes, High-ROI Features, and Growth Outreach with delegated agent prompts.',
        priority: 'normal',
      },
    ],
    routingSignals: ['coordinate', 'orchestrate', 'multi-agent', 'triage', 'strategy', 'delegate'],
    routingKeywords: [
      'coordinate',
      'orchestrate',
      'multi-agent',
      'delegate',
      'strategy',
      'triage',
      'route',
      'nova core',
      'aryans.agents',
      'help me with',
    ],
    classificationCategory: 'Multi-Agent Orchestration',
    outputContract: 'Delegation map across specialist units, trade-off decisions, and unified final plan.',
    requiresApiConfig: false,
    freeTierCapability: 'Deterministic rule-based routing & decomposition work locally for free; LLM planning & consolidation use free Gemini tier when configured.',
    futureAdapters: ['Autonomous Multi-Step Runner', 'Policy Approval Gates'],
  },
];

export const AGENT_MODULE_MAP: Record<AgentId, AgentModuleSpec> =
  AGENT_MODULES.reduce(
    (acc, mod) => {
      acc[mod.id] = mod;
      return acc;
    },
    {} as Record<AgentId, AgentModuleSpec>,
  );

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesRoutingTerm(lowerText: string, rawTerm: string): boolean {
  const term = rawTerm.trim().toLowerCase();
  if (!term) return false;
  const pattern = `(?:^|[^a-z0-9])${escapeRegex(term)}(?:$|[^a-z0-9])`;
  return new RegExp(pattern, 'i').test(lowerText);
}

export function classifyPromptDeterministically(
  rawPrompt: string,
  apiConfigured = false,
  customAgents: AgentDefinition[] = [],
  disabledIds: string[] = [],
): RoutingClassification {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();

  const candidateBuiltins = AGENT_MODULES.filter(
    (m) => m.id !== 'manager' && !disabledIds.includes(m.id),
  );

  let bestAgent: AgentDefinition = AGENT_MODULE_MAP.manager;
  let bestScore = 0;
  let matchedTerms: string[] = [];

  for (const mod of candidateBuiltins) {
    const hits = mod.routingKeywords.filter((kw) => matchesRoutingTerm(lower, kw));
    const signalBoost = hits.filter((kw) =>
      mod.routingSignals.some((s) => s.toLowerCase() === kw.toLowerCase()),
    ).length;
    const score = hits.length + signalBoost * 0.5;
    if (hits.length > 0 && score > bestScore) {
      bestScore = score;
      bestAgent = mod;
      matchedTerms = hits;
    }
  }

  for (const custom of customAgents) {
    if (disabledIds.includes(custom.id)) continue;
    const signals = custom.routingSignals
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const hits = signals.filter((kw) => matchesRoutingTerm(lower, kw));
    const score = hits.length * 1.5;
    if (hits.length > 0 && score > bestScore) {
      bestScore = score;
      bestAgent = custom;
      matchedTerms = hits;
    }
  }

  let recommendedPriority: TaskPriority = 'normal';
  if (
    lower.includes('urgent') ||
    lower.includes('asap') ||
    lower.includes('critical') ||
    lower.includes('vulnerability') ||
    lower.includes('outage')
  ) {
    recommendedPriority = 'urgent';
  } else if (
    lower.includes('important') ||
    lower.includes('audit') ||
    lower.includes('priority') ||
    lower.includes('production')
  ) {
    recommendedPriority = 'high';
  }

  const cleanLine = prompt.split('\n')[0].trim();
  const suggestedTitle =
    cleanLine.length > 64 ? `${cleanLine.slice(0, 64)}…` : cleanLine || 'NOVA Routed Task';

  const confidence: RoutingClassification['confidence'] =
    matchedTerms.length >= 2 ? 'high' : matchedTerms.length === 1 ? 'medium' : 'low';

  const category =
    'classificationCategory' in bestAgent
      ? (bestAgent as AgentModuleSpec).classificationCategory
      : bestAgent.specialty;

  const rationale =
    bestScore > 0
      ? `Deterministic rule match on ${matchedTerms
          .slice(0, 3)
          .map((t) => `"${t}"`)
          .join(', ')} routed task to ${bestAgent.name} (${category}).`
      : 'Broad or cross-domain objective routed to Manager Agent for multi-agent coordination.';

  return {
    targetAgentId: bestAgent.id,
    category,
    confidence,
    rationale,
    recommendedPriority,
    suggestedTitle,
    routingMode: 'deterministic-rules',
    apiConfigured,
    classifiedAt: new Date().toISOString(),
  };
}

/**
 * Deterministic multi-agent objective decomposer used by NOVA Central Brain
 * when server GEMINI_API_KEY is not configured. Breaks complex objectives
 * into matched specialist steps based on clauses & domain signals.
 */
export function decomposeObjectiveDeterministically(
  rawObjective: string,
  apiConfigured = false,
  customAgents: AgentDefinition[] = [],
  disabledIds: string[] = [],
): BrainPlanResponse {
  const objective = rawObjective.trim();
  const lower = objective.toLowerCase();

  const matchedModules: Array<{
    agent: AgentDefinition;
    category: string;
    keywords: string[];
    score: number;
  }> = [];

  for (const mod of AGENT_MODULES) {
    if (mod.id === 'manager' || disabledIds.includes(mod.id)) continue;
    const score = mod.routingKeywords.filter((kw) =>
      matchesRoutingTerm(lower, kw),
    ).length;
    if (score > 0) {
      matchedModules.push({
        agent: mod,
        category: mod.classificationCategory,
        keywords: mod.routingKeywords,
        score,
      });
    }
  }

  for (const custom of customAgents) {
    if (disabledIds.includes(custom.id)) continue;
    const signals = custom.routingSignals
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const score = signals.filter((kw) => matchesRoutingTerm(lower, kw)).length;
    if (score > 0) {
      matchedModules.push({
        agent: custom,
        category: custom.specialty,
        keywords: signals,
        score,
      });
    }
  }

  matchedModules.sort((a, b) => b.score - a.score);

  const rawClauses = objective
    .split(/(?:\n+|;\s+|\.\s+|\s+then\s+)/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 6);

  const selectedSteps: BrainPlanResponse['steps'] = [];
  const allAgentsLookup = new Map<string, AgentDefinition>(
    [...AGENT_MODULES, ...customAgents].map((a) => [a.id, a]),
  );

  if (matchedModules.length >= 2) {
    const topModules = matchedModules.slice(0, 4);
    topModules.forEach((entry, idx) => {
      const matchingClause =
        rawClauses.find((c) =>
          entry.keywords.some((kw) => matchesRoutingTerm(c.toLowerCase(), kw)),
        ) || objective;

      selectedSteps.push({
        stepNumber: idx + 1,
        title: `${entry.agent.shortName}: ${entry.category}`,
        instructions: `Address the ${entry.category} aspect of this objective: "${matchingClause}". Apply ${entry.agent.outputContract}`,
        agentId: entry.agent.id,
        category: entry.category,
        dependsOnStep: idx > 0 ? idx : undefined,
      });
    });
  } else if (matchedModules.length === 1) {
    const primary = matchedModules[0];
    selectedSteps.push({
      stepNumber: 1,
      title: `${primary.agent.shortName}: Primary Execution`,
      instructions: objective,
      agentId: primary.agent.id,
      category: primary.category,
    });
    if (
      objective.length > 110 &&
      primary.agent.id !== 'security' &&
      !disabledIds.includes('security') &&
      lower.includes('api')
    ) {
      const sec = AGENT_MODULE_MAP.security;
      selectedSteps.push({
        stepNumber: 2,
        title: 'Security: Boundary & Risk Check',
        instructions: `Review security implications and secret isolation requirements for: "${objective}".`,
        agentId: 'security',
        category: sec.classificationCategory,
        dependsOnStep: 1,
      });
    }
  } else {
    const fallbackA = !disabledIds.includes('research')
      ? AGENT_MODULE_MAP.research
      : AGENT_MODULE_MAP.manager;
    const fallbackB = !disabledIds.includes('planner')
      ? AGENT_MODULE_MAP.planner
      : AGENT_MODULE_MAP.manager;

    selectedSteps.push(
      {
        stepNumber: 1,
        title: `${fallbackA.shortName}: Scope & Context Discovery`,
        instructions: `Investigate scope, assumptions, and key options for: "${objective}".`,
        agentId: fallbackA.id,
        category: fallbackA.specialty,
      },
      {
        stepNumber: 2,
        title: `${fallbackB.shortName}: Phased Action Sequence`,
        instructions: `Convert research findings into concrete milestones and next actions for: "${objective}".`,
        agentId: fallbackB.id,
        category: fallbackB.specialty,
        dependsOnStep: 1,
      },
    );
  }

  const categories = Array.from(new Set(selectedSteps.map((s) => s.category)));

  const suggestedMemories: Array<{
    title: string;
    content: string;
    category: MemoryCategory;
  }> = [];

  if (lower.includes('prefer') || lower.includes('always') || lower.includes('use ')) {
    suggestedMemories.push({
      title: 'Detected workflow preference',
      content: `Objective context: ${objective.slice(0, 140)}`,
      category: 'preference',
    });
  }

  return {
    objective,
    understanding: `Deterministic Brain triage identified ${categories.join(', ')} and decomposed the objective into ${selectedSteps.length} coordinated specialist step${selectedSteps.length === 1 ? '' : 's'}.`,
    categories,
    coordinationStrategy:
      selectedSteps.length > 1
        ? `Manager Agent dispatches steps sequentially across ${selectedSteps
            .map((s) => allAgentsLookup.get(s.agentId)?.shortName ?? s.agentId)
            .join(' → ')}, passing outputs forward before consolidating.`
        : `Manager Agent routes directly to ${allAgentsLookup.get(selectedSteps[0].agentId)?.name ?? selectedSteps[0].agentId} and consolidates the outcome.`,
    planMode: 'deterministic-decomposer',
    apiConfigured,
    steps: selectedSteps,
    suggestedMemories,
  };
}
