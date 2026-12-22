import {AGENT_MODULES, AGENT_MODULE_MAP} from './modules/registry';
import type {
  AgentConfigState,
  AgentDefinition,
  AgentId,
  AutomationWorkflow,
  BuiltinAgentId,
  IntegrationBlueprint,
  KnowledgeNote,
  NovaTask,
  TaskTemplate,
  UserProfileSettings,
} from './types';

export const NOVA_VERSION = '0.1.0';
export const NOVA_BRAND_NAME = 'Aryans.AgenTs';
export const NOVA_AUTHOR = 'Aryan.AgenTs';
export const NOVA_CONTACT_EMAIL = 'balocharyanjan@gmail.com';
export const NOVA_FULL_NAME = 'Aryans.AgenTs — Autonomous Robotic OS';

export const SPECIALIZED_AGENTS: AgentDefinition[] = AGENT_MODULES;

export const AGENT_MAP: Record<string, AgentDefinition> = AGENT_MODULE_MAP;

export function resolveAgentDefinition(
  agentId: AgentId,
  customAgents: AgentDefinition[] = [],
  agentConfigs?: Record<string, AgentConfigState>,
): AgentDefinition {
  const builtin = AGENT_MODULE_MAP[agentId as BuiltinAgentId];
  const custom = customAgents.find((a) => a.id === agentId);
  const base: AgentDefinition = builtin ??
    custom ?? {
      id: agentId,
      name: 'Custom Agent (Archived)',
      shortName: 'Archived',
      specialty: 'Custom Module',
      responsibility: 'Custom agent definition no longer in directory.',
      description: 'Archived or deleted custom specialist module.',
      accent: 'blue',
      icon: 'layers',
      defaultDirective: AGENT_MODULE_MAP.manager.defaultDirective,
      defaultThinkingLevel: 'medium',
      capabilities: ['General assistance'],
      routingSignals: [],
      outputContract: 'Structured response.',
      requiresApiConfig: true,
      freeTierCapability: 'Runs on free Gemini tier when configured.',
      futureAdapters: [],
      isCustom: true,
    };

  const cfg = agentConfigs?.[agentId];
  if (!cfg) return base;

  const customName = cfg.customName?.trim();
  const customSpecialty = cfg.customSpecialty?.trim();
  const customResponsibility = cfg.customResponsibility?.trim();
  const customDescription = cfg.customDescription?.trim();

  return {
    ...base,
    name: customName || base.name,
    shortName: customName
      ? customName.replace(/\s+Agent$/i, '').slice(0, 18) || base.shortName
      : base.shortName,
    specialty: customSpecialty || base.specialty,
    responsibility: customResponsibility || base.responsibility,
    description: customDescription || base.description,
  };
}

export function createDefaultAgentConfigs(): Record<AgentId, AgentConfigState> {
  return SPECIALIZED_AGENTS.reduce(
    (acc, agent) => {
      acc[agent.id] = {
        id: agent.id,
        enabled: true,
        thinkingLevel: agent.defaultThinkingLevel,
        customDirective: agent.defaultDirective,
      };
      return acc;
    },
    {} as Record<AgentId, AgentConfigState>,
  );
}

export const DEFAULT_USER_SETTINGS: UserProfileSettings = {
  displayName: 'Aryan.AgenTs',
  contactEmail: 'balocharyanjan@gmail.com',
  roleTitle: 'AI Solutions & Full-Stack Freelancer',
  workspaceLabel: 'Aryans.AgenTs Studio',
  theme: 'navy-cobalt',
  defaultAgentId: 'manager',
  defaultThinkingLevel: 'medium',
  responseStyle: 'balanced',
  compactDensity: false,
  autoSaveHistory: true,
};

export function createInitialTasks(): NovaTask[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'task_arch_blueprint',
      title: 'Draft backend storage adapter migration plan',
      instructions:
        'Outline a clean migration path from browser LocalStorageRepository to a persistent PostgreSQL or Firestore repository for Aryans.AgenTs v0.2.0, keeping frontend components unchanged.',
      agentId: 'developer',
      routedBy: 'direct',
      classificationCategory: 'Software Engineering',
      priority: 'high',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      executionCount: 0,
    },
    {
      id: 'task_security_checklist',
      title: 'Verify server-side secret isolation and API boundary',
      instructions:
        'Review key security controls required before exposing Aryans.AgenTs multi-user endpoints: server-only environment secrets, rate limiting, request validation, and audit logging.',
      agentId: 'security',
      routedBy: 'direct',
      classificationCategory: 'Security & Compliance',
      priority: 'urgent',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      executionCount: 0,
    },
    {
      id: 'task_roadmap_sprint',
      title: 'Sequence Phase 2 autonomous scheduler roadmap',
      instructions:
        'Create a phased 4-week milestone plan to add background job queues, human-in-the-loop approval gates, and persistent execution telemetry to Aryans.AgenTs.',
      agentId: 'planner',
      routedBy: 'direct',
      classificationCategory: 'Planning & Sequencing',
      priority: 'normal',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      executionCount: 0,
    },
  ];
}

export function createInitialTaskTemplates(): TaskTemplate[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tpl_security_audit',
      name: 'API Boundary & Secret Hygiene Audit',
      description:
        'Inspect route handlers, input bounds, and server-only environment secret boundaries.',
      category: 'Security',
      agentId: 'security',
      autoRoute: false,
      priority: 'urgent',
      instructions:
        'Review the described endpoint or feature for input validation gaps, XSS risks, secret leakage, and authorization checks. Rank findings by severity with concrete fixes.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_mobile_ux',
      name: 'Android Mobile Touch Ergonomics Review',
      description:
        'Audit responsive breakpoints, thumb-zone reach, and contrast legibility for Samsung Android screens.',
      category: 'Design',
      agentId: 'designer',
      autoRoute: false,
      priority: 'high',
      instructions:
        'Evaluate the described screen for 360px–412px Android mobile viewports, 44px touch targets, dark mode readability, and layout density without horizontal overflow.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_adr_note',
      name: 'Architecture Decision Record (ADR)',
      description:
        'Synthesize context, considered options, trade-offs, and the final technical decision.',
      category: 'Knowledge',
      agentId: 'knowledge',
      autoRoute: false,
      priority: 'normal',
      instructions:
        'Produce a clean Architecture Decision Record (Context, Decision, Alternatives, Consequences) ready to save in NOVA Knowledge Center.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_manager_triage',
      name: 'Manager Smart Triage & Dispatch',
      description:
        'Let Manager Agent classify an incoming request and assign the right specialist.',
      category: 'Orchestration',
      agentId: 'manager',
      autoRoute: true,
      priority: 'normal',
      instructions:
        'Analyze this objective, identify its primary domain, and deliver a structured, immediately actionable plan.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_freelance_ai_chatbot',
      name: 'Trending: AI Support & Lead Chatbot Blueprint',
      description:
        'Client-ready architecture for a 24/7 website/WhatsApp AI support and lead qualification bot.',
      category: 'Freelance · AI',
      agentId: 'automation',
      autoRoute: false,
      priority: 'high',
      instructions:
        'Design a sellable AI Customer Support & Lead Capture Chatbot blueprint for the client business described. Include: (1) conversation flow & qualification questions, (2) knowledge-base ingestion schema, (3) safe fallback-to-human escalation rules, and (4) deployment checklist for web/WhatsApp.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_freelance_n8n_automation',
      name: 'Trending: n8n / Make.com Lead & CRM Workflow',
      description:
        'High-demand workflow automating inbound leads to Google Sheets/CRM with instant WhatsApp or email alerts.',
      category: 'Freelance · Automation',
      agentId: 'automation',
      autoRoute: false,
      priority: 'high',
      instructions:
        'Create a production-ready n8n/Make.com automation blueprint for the client workflow described. Provide trigger webhook payload, data validation, retry/error handling, CRM/Sheets mapping, automated follow-up email copy, and a client handover SOP.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_freelance_seo_cluster',
      name: 'Trending: SEO Content Cluster & On-Page Kit',
      description:
        'Keyword map, pillar article outline, 5 cluster topics, meta tags, and FAQ schema ready to sell to SaaS & local brands.',
      category: 'Freelance · Growth',
      agentId: 'writer',
      autoRoute: false,
      priority: 'normal',
      instructions:
        'Build a high-converting SEO Topical Authority Pack for the client niche described: (1) 1 pillar page + 5 commercial cluster article outlines, (2) search-intent keywords, (3) title tags & meta descriptions under 160 chars, and (4) internal linking map + FAQ JSON-LD schema.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_freelance_landing_page',
      name: 'Trending: High-Converting Landing Page & UI Spec',
      description:
        'Hero copy, section wireframe, mobile-first Tailwind layout tokens, and conversion CTA strategy.',
      category: 'Freelance · Web & Design',
      agentId: 'designer',
      autoRoute: false,
      priority: 'high',
      instructions:
        'Create a complete landing page design & conversion spec for the client offer described: (1) above-the-fold hero headline, subheadline & CTA, (2) 5-section layout wireframe (Desktop + Android Mobile), (3) cohesive color/type tokens, and (4) concrete conversion-lift improvements.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_freelance_video_scripts',
      name: 'Trending: Viral Reels / TikTok / Shorts Script Pack',
      description:
        '5 retention-engineered short-form video scripts with 3-second hooks, visual cues, and CTAs.',
      category: 'Freelance · Video Copy',
      agentId: 'writer',
      autoRoute: false,
      priority: 'normal',
      instructions:
        'Write a sellable pack of 5 short-form vertical video scripts (30-45 sec each) for Instagram Reels, TikTok, and YouTube Shorts based on the client offer described. For each script include: (1) 3-second scroll-stopping hook, (2) spoken lines with pacing, (3) B-roll/on-screen caption cues, and (4) direct conversion CTA.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_freelance_upwork_proposal',
      name: 'Trending: Winning Upwork / Fiverr Proposal Writer',
      description:
        'Tailored, zero-fluff client proposal highlighting deliverables, timeline, proof strategy, and clear CTA.',
      category: 'Freelance · Sales',
      agentId: 'writer',
      autoRoute: false,
      priority: 'high',
      instructions:
        'Draft a high-converting freelance proposal on behalf of Aryan.AgenTs (balocharyanjan@gmail.com) for the client job post described. Keep it concise, open with a direct solution to the client problem in line 1, list exact deliverables + milestones + transparent scope boundaries, and close with a simple reply CTA.',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createInitialWorkflows(): AutomationWorkflow[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'wf_feature_ship',
      name: 'Feature Design → Engineering → Security Gate',
      description:
        'Three-stage delivery workflow converting a feature idea into architecture, code blueprint, and security checklist.',
      category: 'Engineering Delivery',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
      steps: [
        {
          id: 'wf_step_1',
          stepNumber: 1,
          title: 'Scope & Architectural Trade-offs',
          agentId: 'research',
          instructions:
            'Investigate requirements, constraints, and architectural trade-offs for: {{input}}',
        },
        {
          id: 'wf_step_2',
          stepNumber: 2,
          title: 'TypeScript & API Specification',
          agentId: 'developer',
          instructions:
            'Produce clean TypeScript interfaces, API contracts, and implementation sequence based on the research findings for: {{input}}',
        },
        {
          id: 'wf_step_3',
          stepNumber: 3,
          title: 'Security & Validation Review',
          agentId: 'security',
          instructions:
            'Audit the proposed implementation for input validation, secret isolation, and failure boundaries for: {{input}}',
        },
      ],
    },
    {
      id: 'wf_knowledge_sop',
      name: 'Research → Plan → SOP Documentation',
      description:
        'Turns any operational topic into a phased execution plan and a formatted SOP ready for the Knowledge Center.',
      category: 'Operations & Docs',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
      steps: [
        {
          id: 'wf_sop_1',
          stepNumber: 1,
          title: 'Gather Key Facts & Pitfalls',
          agentId: 'research',
          instructions:
            'Identify critical facts, failure modes, and best practices regarding: {{input}}',
        },
        {
          id: 'wf_sop_2',
          stepNumber: 2,
          title: 'Sequence Operational Milestones',
          agentId: 'planner',
          instructions:
            'Turn the research brief into clear ordered steps and verification criteria for: {{input}}',
        },
        {
          id: 'wf_sop_3',
          stepNumber: 3,
          title: 'Draft Canonical SOP Document',
          agentId: 'knowledge',
          instructions:
            'Format the plan into a clean Standard Operating Procedure (Purpose, Prerequisites, Steps, Rollback) for: {{input}}',
        },
      ],
    },
    {
      id: 'wf_freelance_client_delivery',
      name: 'Client Offer → Live MVP Blueprint → Sales Proposal',
      description:
        'Turn any buyer request into a market-checked scope, technical/design deliverable, and ready-to-send closing proposal for Aryan.AgenTs.',
      category: 'Freelance Delivery',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
      steps: [
        {
          id: 'wf_fl_1',
          stepNumber: 1,
          title: 'Client Pain Points & Scope Positioning',
          agentId: 'research',
          instructions:
            'Analyze the client request, competitive landscape, hidden risks, and fastest ROI deliverables for: {{input}}',
        },
        {
          id: 'wf_fl_2',
          stepNumber: 2,
          title: 'Solution Blueprint & Architecture',
          agentId: 'developer',
          instructions:
            'Draft a clear, sellable technical implementation blueprint, stack choices, and timeline milestones for: {{input}}',
        },
        {
          id: 'wf_fl_3',
          stepNumber: 3,
          title: 'Closing Proposal & Package Email',
          agentId: 'writer',
          instructions:
            'Write a crisp, high-converting freelance proposal (Starter, Standard, Pro scopes) ready to send from Aryan.AgenTs (balocharyanjan@gmail.com) for: {{input}}',
        },
      ],
    },
    {
      id: 'wf_freelance_growth_launch',
      name: 'Offer Audit → Landing Copy → Reels & Outreach Pack',
      description:
        'Package any business or freelance service into conversion-focused page copy, viral short-form scripts, and B2B outreach messages.',
      category: 'Freelance Growth',
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
      steps: [
        {
          id: 'wf_gl_1',
          stepNumber: 1,
          title: 'Landing Page Conversion Wireframe',
          agentId: 'designer',
          instructions:
            'Design a mobile-first conversion wireframe (hero, proof, deliverables, FAQ, direct contact CTA) for: {{input}}',
        },
        {
          id: 'wf_gl_2',
          stepNumber: 2,
          title: 'Landing Copy, 3 Reels Scripts & Cold DMs',
          agentId: 'writer',
          instructions:
            'Write punchy landing page copy, 3 viral Reels/TikTok scripts, and 2 short cold outreach DMs pointing to balocharyanjan@gmail.com for: {{input}}',
        },
        {
          id: 'wf_gl_3',
          stepNumber: 3,
          title: 'Pricing & ROI Funnel Review',
          agentId: 'analyst',
          instructions:
            'Score offer positioning, suggest Starter/Standard/Pro pricing anchors, and identify top 3 conversion levers for: {{input}}',
        },
      ],
    },
  ];
}

export function createInitialKnowledgeNotes(): KnowledgeNote[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'note_nova_arch',
      title: 'Aryans.AgenTs Free-First Robotic Architecture',
      category: 'architecture',
      tags: ['architecture', 'free-tier', 'adapters'],
      pinned: true,
      content: `# Aryans.AgenTs Architecture Overview (Author: Aryan.AgenTs · balocharyanjan@gmail.com)

- **AI Execution Layer**: Server-side Next.js API Route Handlers (\`/api/nova/chat\`, \`/api/nova/route\`, \`/api/nova/brain\`, \`/api/nova/health\`) using a free-tier fallback chain (\`gemini-helium\` → \`gemini-3.5-flash-lite\` → \`gemini-4-hydrogen\`) when \`GEMINI_API_KEY\` is configured in environment secrets.
- **Secret Boundary**: API credentials never leave server memory and are omitted from browser bundles.
- **Persistence Boundary**: Workspace state, tasks, custom agents, workflows, notes, and approved memories persist in browser \`localStorage\` behind \`IStorageRepository\`, allowing future database swap without rewriting UI modules.
- **Local Free Capabilities**: Deterministic task triage, Brain fallback decomposition, 10 specialized robotic agents with 1-click presets, Automation workflows, Knowledge notes, and all 4 robotic tech themes operate locally at zero cost.`,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note_deploy_sop',
      title: 'Public Deployment & Security Verification Checklist',
      category: 'sop',
      tags: ['deployment', 'security', 'checklist'],
      pinned: false,
      content: `# Pre-Deployment Checklist

1. Configure \`GEMINI_API_KEY\` in hosting secret management (never commit to Git).
2. Verify \`npm run build\` and \`npm run lint\` pass cleanly with zero TypeScript errors.
3. Confirm \`/api/nova/health\` reports \`configured: true\` in production.
4. Keep browser \`localStorage\` scope clear: local browser storage is device-local and unencrypted; avoid storing sensitive passwords in client notes.`,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export const INTEGRATION_BLUEPRINTS: IntegrationBlueprint[] = [
  {
    id: 'int_ai_router',
    layer: 'AI Model Router',
    title: 'Free-Tier Gemini Interactions & Manager Classifier',
    activeImplementation:
      'Next.js Route Handlers (/api/nova/chat, /api/nova/route, /api/nova/brain) via free-model fallback chain (gemini-helium -> gemini-3.5-flash-lite -> gemini-4-hydrogen)',
    futureTarget: 'Multi-provider Model Router (Gemini + Custom Endpoints)',
    status: 'Active',
    requiresApiConfig: true,
    notes:
      'Uses free-tier Gemini models only with exponential backoff and circuit-breaker cooldowns. Paid models are blocked. Requires GEMINI_API_KEY in server environment secrets for live AI inference.',
  },
  {
    id: 'int_manager_triage',
    layer: 'NOVA CORE Routing',
    title: 'Manager Agent Classification & Brain Planner',
    activeImplementation:
      'Gemini JSON Classifier/Planner when configured, with local rule-based fallback triage',
    futureTarget: 'Persistent Background Queue with Multi-User RBAC',
    status: 'Active',
    requiresApiConfig: false,
    notes:
      'Deterministic rule classification operates free locally; LLM-powered semantic routing activates when GEMINI_API_KEY is present.',
  },
  {
    id: 'int_storage',
    layer: 'Persistence',
    title: 'Workspace, Automation & Knowledge Repository',
    activeImplementation: 'LocalStorageRepository (IStorageRepository interface)',
    futureTarget: 'Hosted PostgreSQL / Cloud SQL or Firestore Adapter',
    status: 'Adapter Ready',
    requiresApiConfig: false,
    notes:
      '100% free device-local browser persistence with JSON & Markdown export. Interface ready for future backend DB swap.',
  },
  {
    id: 'int_tools',
    layer: 'External Tools',
    title: 'Workspace, Search & Webhook Connectors',
    activeImplementation: 'Interactive on-demand workflows & local file ingestion',
    futureTarget: 'OAuth Workspace Tools, Web Grounding & Server Cron Workers',
    status: 'Planned',
    requiresApiConfig: true,
    notes:
      'External integrations are not connected yet; background cron daemons require a persistent server worker.',
  },
];
