import {NOVA_AUTHOR, NOVA_CONTACT_EMAIL} from './agents';
import type {BuiltinAgentId} from './types';

export type ServiceCategory =
  | 'all'
  | 'ai_automation'
  | 'web_saas'
  | 'content_growth'
  | 'security_data';

export type ServiceTierId = 'starter' | 'standard' | 'pro';

export interface ServicePackage {
  id: ServiceTierId;
  label: string;
  priceUsd: number;
  deliveryDays: number;
  revisions: number | 'Unlimited';
  summary: string;
  deliverables: string[];
}

export interface FreelanceService {
  id: string;
  code: string;
  title: string;
  tagline: string;
  category: Exclude<ServiceCategory, 'all'>;
  categoryLabel: string;
  demandFocus: string;
  agentId: BuiltinAgentId;
  bestFor: string;
  platforms: string[];
  packages: Record<ServiceTierId, ServicePackage>;
  liveDemoPrompt: string;
  gigCopyPitch: string;
}

export const SERVICE_CATEGORIES: Array<{
  id: ServiceCategory;
  label: string;
}> = [
  {id: 'all', label: 'All Services'},
  {id: 'ai_automation', label: 'AI & Automation'},
  {id: 'web_saas', label: 'Web & SaaS'},
  {id: 'content_growth', label: 'Content & Growth'},
  {id: 'security_data', label: 'Security & Data'},
];

export const TRENDING_FREELANCE_SERVICES: FreelanceService[] = [
  {
    id: 'srv_ai_chatbot',
    code: 'SRV-01',
    title: 'AI Support & Lead Capture Chatbot',
    tagline:
      'Custom website and WhatsApp/CRM assistant that answers FAQs, qualifies leads, and routes bookings 24/7.',
    category: 'ai_automation',
    categoryLabel: 'AI & Automation',
    demandFocus: 'High buyer demand for agencies, SaaS & local businesses',
    agentId: 'developer',
    bestFor: 'Service businesses, clinics, e-commerce & SaaS teams',
    platforms: ['Fiverr', 'Upwork', 'Direct'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 149,
        deliveryDays: 3,
        revisions: 2,
        summary: 'Single-channel FAQ & lead capture bot with system prompts.',
        deliverables: [
          'Custom persona & safety prompt sheet',
          'Up to 25 FAQ knowledge entries',
          'Lead capture fields (name, email, need)',
          'Embeddable web setup guide',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 349,
        deliveryDays: 5,
        revisions: 3,
        summary: 'Multi-flow sales qualifier integrated with email or sheet CRM.',
        deliverables: [
          'Everything in Starter package',
          'Webhook / Google Sheets or email handoff',
          'Fallback & human escalation rules',
          'Test conversation QA report',
          '14-day post-delivery tuning notes',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 699,
        deliveryDays: 8,
        revisions: 5,
        summary: 'Full Next.js API-backed assistant with admin prompt controls.',
        deliverables: [
          'Everything in Standard package',
          'Server-side secure API route (zero leaked keys)',
          'Multi-step booking & qualification flow',
          'Deployment & environment variable checklist',
          'Handover video script & runbook',
        ],
      },
    },
    liveDemoPrompt:
      'Design a complete AI Support & Lead Capture Chatbot blueprint for a dental clinic website: include conversation flow, lead qualification fields, system prompt guardrails, and webhook CRM handoff schema.',
    gigCopyPitch: `Need a 24/7 AI assistant that actually qualifies leads instead of giving generic replies?\n\nI'm ${NOVA_AUTHOR}, and I build secure, conversion-focused AI Support & Lead Capture Chatbots tailored to your business FAQs, booking flow, and CRM.\n\nWhat you get:\n- Clean system prompts with strict safety & escalation guardrails\n- Structured lead capture (name, contact, service interest, budget)\n- Ready-to-deploy web integration & documentation\n\nSend your website URL or FAQ list to ${NOVA_CONTACT_EMAIL} to get a custom build plan.`,
  },
  {
    id: 'srv_n8n_automation',
    code: 'SRV-02',
    title: 'n8n & Make.com CRM Automation',
    tagline:
      'Eliminate manual copy-pasting with reliable webhook pipelines for leads, invoices, Slack alerts, and follow-ups.',
    category: 'ai_automation',
    categoryLabel: 'AI & Automation',
    demandFocus: 'Top recurring workflow skill sold by solo automation freelancers',
    agentId: 'automation',
    bestFor: 'Agencies, real estate teams, founders & ops managers',
    platforms: ['Upwork', 'Direct', 'Fiverr'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 129,
        deliveryDays: 2,
        revisions: 2,
        summary: 'One end-to-end 3-step automation workflow with error alert.',
        deliverables: [
          'Trigger to action flow design (n8n or Make)',
          'Field mapping & deduplication logic',
          'Basic error notification setup',
          'Importable blueprint documentation',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 299,
        deliveryDays: 4,
        revisions: 3,
        summary: 'Connected lead-to-CRM-to-follow-up pipeline across 3 apps.',
        deliverables: [
          'Multi-branch conditional routing',
          'Retry & exponential backoff handling',
          'Google Sheets / HubSpot / Notion / Slack sync',
          'End-to-end test log verification',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 649,
        deliveryDays: 7,
        revisions: 5,
        summary: 'Complete agency ops automation stack with SOPs & monitoring.',
        deliverables: [
          'Up to 4 connected automation workflows',
          'Idempotent webhook architecture',
          'AI enrichment / email drafting step',
          'Client onboarding & failure recovery SOP',
        ],
      },
    },
    liveDemoPrompt:
      'Architect a production-ready n8n CRM automation pipeline: when a Typeform/webhook lead arrives, enrich and score it, prevent duplicates, save to Google Sheets/CRM, notify Slack, and draft a personalized follow-up email with retry error handling.',
    gigCopyPitch: `Stop losing leads to slow manual follow-ups.\n\nI'm ${NOVA_AUTHOR} — I design fault-tolerant n8n and Make.com automations that connect your forms, CRM, email, Slack, and invoices with proper retry logic and zero silent failures.\n\nIdeal for agencies and founders ready to save 10+ hours every week.\nEmail your current workflow steps to ${NOVA_CONTACT_EMAIL} for a fast automation map.`,
  },
  {
    id: 'srv_landing_page',
    code: 'SRV-03',
    title: 'High-Converting Landing Page & UI Spec',
    tagline:
      'Sharp SaaS and product landing page architecture designed for clarity, mobile responsiveness, and buyer action.',
    category: 'web_saas',
    categoryLabel: 'Web & SaaS',
    demandFocus: 'Consistent evergreen bestseller for startups & product launches',
    agentId: 'designer',
    bestFor: 'SaaS launches, freelancers, mobile apps & digital products',
    platforms: ['Fiverr', 'Upwork', 'Direct'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 179,
        deliveryDays: 3,
        revisions: 2,
        summary: 'Hero + value prop + pricing wireframe & copy hierarchy.',
        deliverables: [
          'Above-the-fold layout blueprint',
          'Color & typography token system',
          'Mobile-first section hierarchy',
          'Conversion CTA placement plan',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 399,
        deliveryDays: 5,
        revisions: 3,
        summary: 'Full responsive Next.js + Tailwind landing page implementation.',
        deliverables: [
          'Complete responsive sections (Hero, Features, Tiers, FAQ)',
          'Clean Next.js / React + Tailwind code',
          'Fast-loading mobile Android polish',
          'SEO meta tags & OpenGraph setup',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 799,
        deliveryDays: 9,
        revisions: 5,
        summary: 'Multi-page product site with interactive demo & lead capture.',
        deliverables: [
          'Up to 4 cohesive responsive pages',
          'Interactive pricing / ROI or demo view',
          'Reusable component design system',
          'Performance, contrast & accessibility audit',
        ],
      },
    },
    liveDemoPrompt:
      'Create a high-converting landing page UI spec and conversion copy blueprint for a B2B AI automation agency: include hero headline, subheadline, proof structure (no fake stats), 3-tier pricing layout, FAQ objections, and mobile responsive rules.',
    gigCopyPitch: `Your landing page has 5 seconds to earn trust and convert visitors into inquiries.\n\nI'm ${NOVA_AUTHOR}, crafting modern, mobile-first Next.js & Tailwind landing pages with sharp hierarchy, fast load times, and clear buyer-focused copy.\n\nNo bloated templates — just clean design engineered to sell.\nReach out at ${NOVA_CONTACT_EMAIL} with your offer and goal.`,
  },
  {
    id: 'srv_nextjs_mvp',
    code: 'SRV-04',
    title: 'Full-Stack Next.js MVP & API Build',
    tagline:
      'Turn an idea into a launch-ready web app with clean TypeScript architecture, secure API routes, and responsive UX.',
    category: 'web_saas',
    categoryLabel: 'Web & SaaS',
    demandFocus: 'Highest ticket freelance skill on Upwork & direct retainers',
    agentId: 'developer',
    bestFor: 'Startup founders, indie hackers & internal business tools',
    platforms: ['Upwork', 'Direct'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 299,
        deliveryDays: 4,
        revisions: 2,
        summary: 'Architecture blueprint + starter API & responsive shell.',
        deliverables: [
          'System & folder structure plan',
          'Typed Next.js API route scaffold',
          'Responsive dashboard shell',
          'Deployment & env-var guide',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 749,
        deliveryDays: 8,
        revisions: 3,
        summary: 'Core working MVP with 3 key user flows and validation.',
        deliverables: [
          'Frontend + backend API routes',
          'Input validation & clean error handling',
          'Mobile-friendly dashboard views',
          'TypeScript typecheck & lint pass',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 1499,
        deliveryDays: 14,
        revisions: 5,
        summary: 'Production-ready SaaS MVP with tests & handover runbook.',
        deliverables: [
          'Multi-view interactive app workflows',
          'Automated unit tests for core logic',
          'Security & secret-isolation checklist',
          'Production build & handover documentation',
        ],
      },
    },
    liveDemoPrompt:
      'Outline a clean Next.js 15 + TypeScript MVP architecture for a freelance client portal: list routes, data models, server-side API endpoints, input validation, mobile UX structure, and a 7-day build milestone schedule.',
    gigCopyPitch: `Ready to launch your SaaS idea or internal tool without wasting months in endless planning?\n\nI'm ${NOVA_AUTHOR}. I build crisp Next.js 15 + TypeScript MVPs with secure server-side APIs, clean error handling, and mobile-first responsive UI.\n\nSend your feature list or wireframe to ${NOVA_CONTACT_EMAIL} for a realistic timeline and fixed quote.`,
  },
  {
    id: 'srv_seo_cluster',
    code: 'SRV-05',
    title: 'SEO Content Cluster & On-Page Kit',
    tagline:
      'Intent-mapped keyword strategy, pillar-article briefs, and search-ready blog drafts engineered for organic traffic.',
    category: 'content_growth',
    categoryLabel: 'Content & Growth',
    demandFocus: 'Strong monthly retainer demand from SaaS & niche sites',
    agentId: 'writer',
    bestFor: 'B2B blogs, Shopify stores, SaaS sites & affiliate publishers',
    platforms: ['Fiverr', 'Upwork', 'Direct'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 99,
        deliveryDays: 2,
        revisions: 2,
        summary: '15-keyword topic cluster map + 2 detailed article briefs.',
        deliverables: [
          'Search intent grouping (info, commercial, buyer)',
          'Internal linking structure map',
          '2 SEO outlines with H1–H3 & FAQs',
          'Meta title & description templates',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 249,
        deliveryDays: 5,
        revisions: 3,
        summary: '1 pillar guide + 3 supporting SEO articles ready to publish.',
        deliverables: [
          '4 structured long-form drafts',
          'On-page meta titles, slugs & descriptions',
          'Semantic heading & FAQ schema ideas',
          'Clean internal-link anchor plan',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 549,
        deliveryDays: 8,
        revisions: 4,
        summary: 'Full 30-day authority content sprint with editorial calendar.',
        deliverables: [
          '25-topic cluster matrix',
          '6 publication-ready drafts',
          'Landing page copy optimization suggestions',
          'Monthly publishing & refresh roadmap',
        ],
      },
    },
    liveDemoPrompt:
      'Build an SEO content cluster plan for a small-business AI automation studio: include 1 pillar topic, 6 supporting blog topics grouped by buyer intent, suggested URL slugs, internal linking plan, and 1 complete H1-H3 article outline.',
    gigCopyPitch: `Publishing random blog posts rarely brings paying customers.\n\nI'm ${NOVA_AUTHOR} — I create buyer-intent SEO content clusters, structured outlines, and clear articles built to rank and convert.\n\nEvery deliverable includes meta titles, descriptions, internal links, and clean H1–H3 structure.\nShare your website and target niche at ${NOVA_CONTACT_EMAIL}.`,
  },
  {
    id: 'srv_video_scripts',
    code: 'SRV-06',
    title: 'Viral Reels, TikTok & Shorts Script Pack',
    tagline:
      'Scroll-stopping 3-second hooks, punchy visual beats, captions, and CTAs written for creator & brand growth.',
    category: 'content_growth',
    categoryLabel: 'Content & Growth',
    demandFocus: 'Fast-turning repeat order service for creators & coaches',
    agentId: 'writer',
    bestFor: 'Coaches, YouTubers, DTC brands, SaaS founders & educators',
    platforms: ['Fiverr', 'Upwork', 'Direct'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 69,
        deliveryDays: 2,
        revisions: 2,
        summary: '5 short-form scripts with hook variations & visual cues.',
        deliverables: [
          '5 complete 30–60s video scripts',
          '2 hook options per video',
          'On-screen text & b-roll cue notes',
          'CTA line + short caption draft',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 169,
        deliveryDays: 4,
        revisions: 3,
        summary: '15 short-form scripts mapped to awareness, trust & offer.',
        deliverables: [
          '15 formatted short-form scripts',
          'Content pillar rotation calendar',
          'Retention pacing & cut suggestions',
          'Hashtag & pinned comment ideas',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 349,
        deliveryDays: 6,
        revisions: 4,
        summary: '30-day multi-platform script engine + batch filming guide.',
        deliverables: [
          '30 short-form scripts (Reels, TikTok, Shorts)',
          '2 long-form YouTube intro/outline scripts',
          'Batch-recording checklist for 1-day shoot',
          'Repurposing guide for X/LinkedIn posts',
        ],
      },
    },
    liveDemoPrompt:
      'Write 5 high-retention 45-second TikTok/Reels/Shorts scripts teaching small business owners how AI automation saves time: include 2 hook options, exact spoken lines, b-roll/on-screen text cues, and a soft CTA.',
    gigCopyPitch: `Great editing cannot save a weak hook or flat script.\n\nI'm ${NOVA_AUTHOR}, writing punchy TikTok, Reels, and YouTube Shorts script packs built with strong 3-second hooks, fast visual pacing, and natural CTAs.\n\nReady to batch-film a full month of content? Message ${NOVA_CONTACT_EMAIL} with your niche and audience.`,
  },
  {
    id: 'srv_security_audit',
    code: 'SRV-07',
    title: 'App Security & API Hardening Audit',
    tagline:
      'Structured review for exposed API keys, unsafe HTML injection, weak validation, auth gaps, and deployment risks.',
    category: 'security_data',
    categoryLabel: 'Security & Data',
    demandFocus: 'Growing demand from rapid AI-built apps heading to production',
    agentId: 'security',
    bestFor: 'Startup MVPs, Next.js apps, APIs & agency client launches',
    platforms: ['Upwork', 'Direct'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 159,
        deliveryDays: 2,
        revisions: 1,
        summary: 'Checklist review of secrets, env handling & API inputs.',
        deliverables: [
          'Client/server secret boundary audit',
          'API input validation review',
          'Risk-ranked issue summary table',
          'Quick-fix remediation list',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 349,
        deliveryDays: 4,
        revisions: 2,
        summary: 'Full web app hardening review with code-level fix patches.',
        deliverables: [
          'Auth, CSRF, XSS & injection risk review',
          'Security header & CORS recommendations',
          'Rate-limit & error-handling check',
          'Concrete TypeScript patch suggestions',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 699,
        deliveryDays: 6,
        revisions: 3,
        summary: 'Pre-launch security audit + re-test verification & SOP.',
        deliverables: [
          'Deep codebase & API route audit',
          'Threat model & attack-surface summary',
          'Post-fix verification re-check',
          'Developer security launch SOP',
        ],
      },
    },
    liveDemoPrompt:
      'Perform a pre-launch security and API hardening checklist for a Next.js 15 app that calls an LLM API: cover server-side secret isolation, input validation, rate limiting, prompt injection mitigations, security headers, and safe error messages.',
    gigCopyPitch: `Launching fast is great — leaking an API key or shipping an unprotected endpoint is expensive.\n\nI'm ${NOVA_AUTHOR}. I deliver practical App Security & API Hardening Audits for Next.js and Node.js apps before you go live.\n\nNo fake compliance badges — just clear, severity-ranked findings and exact fix steps.\nEmail ${NOVA_CONTACT_EMAIL} to schedule a pre-launch review.`,
  },
  {
    id: 'srv_pitch_research',
    code: 'SRV-08',
    title: 'Pitch Deck & Market Research Brief',
    tagline:
      'Investor-ready narrative structure, competitor matrix, positioning wedge, and structured go-to-market brief.',
    category: 'content_growth',
    categoryLabel: 'Content & Growth',
    demandFocus: 'Popular package among early-stage founders & agencies',
    agentId: 'research',
    bestFor: 'Pre-seed founders, product managers & grant applicants',
    platforms: ['Upwork', 'Direct', 'Fiverr'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 139,
        deliveryDays: 3,
        revisions: 2,
        summary: 'Competitor matrix + problem/solution positioning brief.',
        deliverables: [
          '5-competitor comparison table',
          'ICP & buyer pain breakdown',
          'Positioning & differentiation angle',
          'Key open risks to validate',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 319,
        deliveryDays: 5,
        revisions: 3,
        summary: '12-slide investor pitch narrative with data-source checklist.',
        deliverables: [
          'Slide-by-slide headline & bullet copy',
          'Market sizing framework (TAM/SAM/SOM)',
          'Business model & pricing slide plan',
          'Visual chart/layout recommendation per slide',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 629,
        deliveryDays: 8,
        revisions: 4,
        summary: 'Research brief + pitch deck spec + 90-day GTM plan.',
        deliverables: [
          'Full competitor & pricing research pack',
          '14-slide investor deck content & Q&A prep',
          '90-day launch channel roadmap',
          'Executive 1-page summary memo',
        ],
      },
    },
    liveDemoPrompt:
      'Produce a 10-slide investor pitch deck outline and competitor research matrix template for an AI-powered client onboarding SaaS targeting digital agencies. Clearly flag assumptions requiring verified market figures.',
    gigCopyPitch: `Investors decide quickly whether your story makes sense and your market is real.\n\nI'm ${NOVA_AUTHOR}, turning raw product ideas into sharp Market Research Briefs and structured Pitch Deck narratives — with honest assumptions and clear competitive positioning.\n\nSend a short summary of your startup to ${NOVA_CONTACT_EMAIL} to kick off.`,
  },
  {
    id: 'srv_kpi_dashboard',
    code: 'SRV-09',
    title: 'Data Dashboard & Growth Audit',
    tagline:
      'Turn scattered spreadsheets and exports into clean executive KPI models, funnel metrics, and action priorities.',
    category: 'security_data',
    categoryLabel: 'Security & Data',
    demandFocus: 'Strong demand from e-commerce, SaaS & service owners',
    agentId: 'analyst',
    bestFor: 'Online stores, SaaS operators, marketing leads & agencies',
    platforms: ['Upwork', 'Fiverr', 'Direct'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 119,
        deliveryDays: 2,
        revisions: 2,
        summary: 'KPI definition sheet + funnel drop-off diagnostic.',
        deliverables: [
          'Core metric tree & formulas',
          'Data-cleaning & tracking gap checklist',
          'Top 5 priority optimization hypotheses',
          'Weekly reporting template',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 279,
        deliveryDays: 4,
        revisions: 3,
        summary: 'Interactive dashboard UI layout + executive insights memo.',
        deliverables: [
          'Structured KPI dashboard specification',
          'Cohort, LTV/CAC or conversion model formulas',
          'Anomalies & bottleneck breakdown',
          'Actionable 30-day experiment plan',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 599,
        deliveryDays: 7,
        revisions: 4,
        summary: 'Live Next.js analytics dashboard view + automated reporting spec.',
        deliverables: [
          'Responsive web KPI dashboard component',
          'CSV / JSON data ingestion schema',
          'Executive weekly digest structure',
          'Documentation & handover walkthrough',
        ],
      },
    },
    liveDemoPrompt:
      'Design a complete KPI dashboard specification and growth audit framework for a digital product store: define revenue, conversion, AOV, repeat buyer, and churn formulas, plus 5 practical weekly insights to track.',
    gigCopyPitch: `More spreadsheets don't equal clarity — clean KPIs do.\n\nI'm ${NOVA_AUTHOR}. I help founders and agencies transform messy business data into sharp KPI frameworks, funnel diagnostics, and responsive executive dashboards.\n\nSend your reporting goals to ${NOVA_CONTACT_EMAIL} to simplify your numbers.`,
  },
  {
    id: 'srv_b2b_outreach',
    code: 'SRV-10',
    title: 'LinkedIn Ghostwriting & B2B Outreach Kit',
    tagline:
      'Authority content systems, cold DM/email sequences, and Upwork/Fiverr proposal templates that win conversations.',
    category: 'content_growth',
    categoryLabel: 'Content & Growth',
    demandFocus: 'High-ROI client acquisition service for founders & freelancers',
    agentId: 'planner',
    bestFor: 'B2B founders, agency owners, consultants & solo freelancers',
    platforms: ['Direct', 'Upwork', 'Fiverr'],
    packages: {
      starter: {
        id: 'starter',
        label: 'Starter',
        priceUsd: 89,
        deliveryDays: 2,
        revisions: 2,
        summary: 'Profile positioning rewrite + 3 winning proposal templates.',
        deliverables: [
          'LinkedIn headline & About section rewrite',
          '3 customizable cold outreach / DM scripts',
          '2 follow-up nudge templates',
          '1 clean Upwork/Fiverr pitch framework',
        ],
      },
      standard: {
        id: 'standard',
        label: 'Standard',
        priceUsd: 219,
        deliveryDays: 4,
        revisions: 3,
        summary: '12 LinkedIn authority posts + full cold email sequence.',
        deliverables: [
          '12 structured posts (hooks, stories, offers)',
          '4-step B2B email outreach sequence',
          'Objection-handling reply bank',
          'Weekly posting & engagement schedule',
        ],
      },
      pro: {
        id: 'pro',
        label: 'Pro',
        priceUsd: 449,
        deliveryDays: 7,
        revisions: 4,
        summary: 'Complete 30-day founder growth & client pipeline playbook.',
        deliverables: [
          '20 authority posts + 4 carousel outlines',
          'Multi-channel DM + email follow-up flow',
          'Lead qualification & discovery call script',
          'Monthly KPI tracker for replies & booked calls',
        ],
      },
    },
    liveDemoPrompt:
      'Create a B2B client acquisition kit for a freelance AI & Next.js developer: write a sharp LinkedIn headline, 3 high-converting authority post drafts, a 3-step cold email sequence, and a reply-focused Upwork proposal template.',
    gigCopyPitch: `Struggling to turn profile views and cold proposals into booked client calls?\n\nI'm ${NOVA_AUTHOR} — I craft sharp LinkedIn authority posts, natural B2B outreach sequences, and proposal kits designed to start real sales conversations (no spammy fluff).\n\nEmail your offer and target client type to ${NOVA_CONTACT_EMAIL} to build your outreach engine.`,
  },
];

export function buildServiceProposalText(params: {
  service: FreelanceService;
  tier: ServicePackage;
  clientName: string;
  projectGoal: string;
  platform: 'Upwork' | 'Fiverr' | 'Direct Email';
}): string {
  const greeting = params.clientName.trim()
    ? `Hi ${params.clientName.trim()},`
    : 'Hi there,';
  const goal =
    params.projectGoal.trim() ||
    `launch a high-quality ${params.service.title.toLowerCase()} tailored to your workflow and customers`;

  return `${greeting}

I reviewed your request regarding ${goal}. This is right in my wheelhouse — I specialize in ${params.service.title} with clean architecture, clear communication, and zero bloated filler.

Recommended Package: ${params.tier.label} ($${params.tier.priceUsd} USD · ${params.tier.deliveryDays} days delivery · ${params.tier.revisions} revisions)
Scope: ${params.tier.summary}

Exact Deliverables Included:
${params.tier.deliverables.map((d) => `- ${d}`).join('\n')}

How we work together:
1. Quick scope confirmation (${params.platform}) so deliverables match your exact goal.
2. Fast build with structured milestone updates.
3. Review, polish (${params.tier.revisions} revisions), and clean handover documentation.

If this looks aligned, reply here or reach me directly at ${NOVA_CONTACT_EMAIL} so we can lock in Day 1.

Best regards,
${NOVA_AUTHOR}
${NOVA_CONTACT_EMAIL}`;
}

export function buildServiceOrderMailto(params: {
  service: FreelanceService;
  tier: ServicePackage;
  clientName?: string;
  projectGoal?: string;
}): string {
  const subject = `[Project Inquiry] ${params.service.title} — ${params.tier.label} ($${params.tier.priceUsd})`;
  const bodyLines = [
    `Hello ${NOVA_AUTHOR},`,
    '',
    `I would like to book or discuss the following service:`,
    `- Service: ${params.service.title} (${params.service.code})`,
    `- Package: ${params.tier.label} ($${params.tier.priceUsd} USD)`,
    `- Estimated Turnaround: ${params.tier.deliveryDays} days`,
    '',
    `My Name: ${params.clientName?.trim() || '[Your Name]'}`,
    `Project Goal / Details:`,
    params.projectGoal?.trim() || '[Describe your project, website, or goal here]',
    '',
    'Looking forward to your reply.',
  ];
  return `mailto:${NOVA_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
}
