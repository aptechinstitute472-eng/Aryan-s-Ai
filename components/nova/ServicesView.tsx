'use client';

import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowRight,
  Bot,
  Briefcase,
  Check,
  Clock,
  Copy,
  FileText,
  Mail,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {NOVA_AUTHOR, NOVA_CONTACT_EMAIL} from '@/lib/nova/agents';
import {
  SERVICE_CATEGORIES,
  TRENDING_FREELANCE_SERVICES,
  buildServiceOrderMailto,
  buildServiceProposalText,
  type FreelanceService,
  type ServiceCategory,
  type ServiceTierId,
} from '@/lib/nova/freelanceCatalog';
import {AgentIcon} from './AgentIcon';
import {useNovaWorkspace} from './NovaWorkspaceContext';

const TIER_ORDER: ServiceTierId[] = ['starter', 'standard', 'pro'];

export function ServicesView() {
  const {
    workspace,
    getAgentDef,
    openChatWithAgent,
    createTask,
    setActiveNav,
  } = useNovaWorkspace();

  const authorEmail = workspace.settings.contactEmail?.trim() || NOVA_CONTACT_EMAIL;
  const authorName = workspace.settings.displayName?.trim() || NOVA_AUTHOR;

  const [category, setCategory] = useState<ServiceCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTiers, setSelectedTiers] = useState<
    Record<string, ServiceTierId>
  >({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Proposal / Order Drawer state
  const [activeOrder, setActiveOrder] = useState<{
    service: FreelanceService;
    tierId: ServiceTierId;
  } | null>(null);
  const [clientName, setClientName] = useState('');
  const [projectGoal, setProjectGoal] = useState('');
  const [proposalPlatform, setProposalPlatform] = useState<
    'Upwork' | 'Fiverr' | 'Direct Email'
  >('Upwork');
  const [taskSavedId, setTaskSavedId] = useState<string | null>(null);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TRENDING_FREELANCE_SERVICES.filter((srv) => {
      if (category !== 'all' && srv.category !== category) return false;
      if (!q) return true;
      return (
        srv.title.toLowerCase().includes(q) ||
        srv.tagline.toLowerCase().includes(q) ||
        srv.categoryLabel.toLowerCase().includes(q) ||
        srv.bestFor.toLowerCase().includes(q) ||
        srv.platforms.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [category, searchQuery]);

  const getTierForService = (srvId: string): ServiceTierId =>
    selectedTiers[srvId] ?? 'standard';

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failure silently
    }
  };

  const handleSaveAsTask = (service: FreelanceService, tierId: ServiceTierId) => {
    const pkg = service.packages[tierId];
    const proposalText = buildServiceProposalText({
      service,
      tier: pkg,
      clientName,
      projectGoal,
      platform: proposalPlatform,
    });
    const created = createTask({
      title: `[Client Service] ${service.title} (${pkg.label} · $${pkg.priceUsd})`,
      instructions: `Prepare deliverables and execution plan for ${service.title} (${pkg.label} package, $${pkg.priceUsd} USD, ${pkg.deliveryDays} days turnaround).\n\nClient: ${clientName.trim() || 'Prospective Client'}\nPlatform: ${proposalPlatform}\nProject Goal: ${projectGoal.trim() || 'Custom scope per client brief'}\n\nDeliverables:\n${pkg.deliverables.map((d) => `- ${d}`).join('\n')}\n\nDraft Proposal:\n${proposalText}`,
      agentId: service.agentId,
      priority: 'high',
      routedBy: 'direct',
      classificationCategory: service.categoryLabel,
      routingRationale: `Saved from Freelance Studio (${service.code}).`,
    });
    setTaskSavedId(created.id);
    setTimeout(() => setTaskSavedId(null), 2500);
  };

  const activeOrderPkg = activeOrder
    ? activeOrder.service.packages[activeOrder.tierId]
    : null;
  const activeProposalText =
    activeOrder && activeOrderPkg
      ? buildServiceProposalText({
          service: activeOrder.service,
          tier: activeOrderPkg,
          clientName,
          projectGoal,
          platform: proposalPlatform,
        })
      : '';
  const activeOrderMailto =
    activeOrder && activeOrderPkg
      ? buildServiceOrderMailto({
          service: activeOrder.service,
          tier: activeOrderPkg,
          clientName,
          projectGoal,
        })
      : `mailto:${authorEmail}`;

  const directInquiryMailto = `mailto:${authorEmail}?subject=${encodeURIComponent(
    `[Custom Project] Work with ${authorName}`,
  )}&body=${encodeURIComponent(
    `Hello ${authorName},\n\nI saw your trending freelance services studio and would like to discuss a custom project.\n\nProject summary:\n- Goal:\n- Timeline:\n- Budget range:\n\nThank you!`,
  )}`;

  return (
    <div className="space-y-6">
      {/* Studio Hero Header */}
      <section className="rounded-2xl robotic-chassis p-5 sm:p-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-nova-accent-text font-medium">
              <Briefcase className="h-3.5 w-3.5 shrink-0" />
              <span>Trending Freelance Studio</span>
              <span aria-hidden="true" className="text-[#475569]">
                ·
              </span>
              <span className="text-[#94A3B8]">
                {TRENDING_FREELANCE_SERVICES.length} Sellable Services
              </span>
              <span aria-hidden="true" className="text-[#475569]">
                ·
              </span>
              <span className="text-[#94A3B8]">Author: {authorName}</span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight leading-tight">
              High-Demand AI, Automation &amp; Web Services Ready to Sell
            </h2>

            <p className="text-sm text-[#94A3B8] leading-relaxed max-w-2xl">
              Packaged with transparent Starter, Standard, and Pro tiers so
              clients know exactly what they buy — and equipped with live AI
              demos, ready-to-paste Fiverr/Upwork gig pitches, and instant
              proposal generation powered by your 10 specialized robotic agents.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={directInquiryMailto}
                className="min-h-[44px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>Hire / Book via Email</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopyText('hero-email', authorEmail)}
                className="min-h-[44px] px-4 rounded-xl bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border text-sm font-medium text-[#E2E8F0] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {copiedKey === 'hero-email' ? (
                  <Check className="h-4 w-4 text-[#4ADE80] shrink-0" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {copiedKey === 'hero-email'
                    ? 'Email Copied'
                    : authorEmail}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveNav('automation')}
                className="min-h-[44px] px-4 rounded-xl bg-nova-bg hover:bg-nova-elevated border border-nova-border text-sm font-medium text-[#CBD5E1] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open Delivery Workflows</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>

          {/* Transparent Pricing & Contact Summary */}
          <div className="lg:col-span-4 rounded-xl bg-nova-bg border border-nova-border p-4 sm:p-5 space-y-3">
            <div className="text-xs font-medium text-[#94A3B8]">
              Studio Owner &amp; Pricing Range
            </div>
            <div className="grid grid-cols-2 gap-3 border-b border-nova-border pb-3">
              <div>
                <div className="font-display text-xl font-semibold text-white tabular-nums">
                  $69–$1,499
                </div>
                <div className="text-[11px] text-[#64748B]">
                  USD tiered packages
                </div>
              </div>
              <div>
                <div className="font-display text-xl font-semibold text-white tabular-nums">
                  2–14 days
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Typical turnaround
                </div>
              </div>
            </div>
            <div className="space-y-1.5 text-xs text-[#CBD5E1]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">Author</span>
                <span className="font-medium text-white truncate">
                  {authorName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">Contact</span>
                <a
                  href={`mailto:${authorEmail}`}
                  className="text-nova-accent-text hover:underline truncate"
                >
                  {authorEmail}
                </a>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">Platforms</span>
                <span className="text-[#E2E8F0]">Fiverr · Upwork · Direct</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Category Filter Bar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0"
          role="tablist"
          aria-label="Filter freelance services by category"
        >
          {SERVICE_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-nova-elevated border-nova-accent text-white'
                    : 'bg-nova-surface border-nova-border text-[#94A3B8] hover:text-white hover:bg-nova-elevated/60'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search services (n8n, SEO, MVP...)"
            aria-label="Search freelance services"
            className="w-full min-h-[42px] pl-9 pr-3.5 rounded-xl bg-nova-surface border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
          />
        </div>
      </section>

      {/* Service Cards Grid */}
      {filteredServices.length === 0 ? (
        <section className="rounded-2xl bg-nova-surface border border-nova-border p-10 text-center space-y-2">
          <p className="text-sm text-[#94A3B8]">
            No services match your current search filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setSearchQuery('');
            }}
            className="text-xs font-medium text-nova-accent-text hover:underline"
          >
            Reset filters
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredServices.map((service) => {
            const activeTierId = getTierForService(service.id);
            const pkg = service.packages[activeTierId];
            const agent = getAgentDef(service.agentId);
            const pitchKey = `pitch_${service.id}`;

            return (
              <article
                key={service.id}
                className="rounded-2xl robotic-panel p-5 flex flex-col gap-4"
              >
                {/* Header row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#94A3B8]">
                      <span className="text-nova-accent-text">
                        {service.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{service.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">
                        {service.platforms.join(' / ')}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-white leading-snug">
                      {service.title}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-display text-2xl font-semibold text-white tabular-nums leading-none">
                      ${pkg.priceUsd}
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-1">
                      USD · {pkg.label}
                    </div>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                  {service.tagline}
                </p>

                {/* Specialist & Ideal Client line */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#CBD5E1]">
                  <span className="inline-flex items-center gap-2 text-white font-medium">
                    <AgentIcon
                      icon={agent.icon}
                      accent={agent.accent}
                      size="sm"
                    />
                    <span>{agent.shortName}</span>
                  </span>
                  <span aria-hidden="true" className="text-[#475569]">
                    ·
                  </span>
                  <span className="text-[#94A3B8]">{service.bestFor}</span>
                </div>

                {/* Tier Switcher */}
                <div
                  className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-nova-bg border border-nova-border"
                  role="tablist"
                  aria-label={`${service.title} pricing tiers`}
                >
                  {TIER_ORDER.map((tierId) => {
                    const tierObj = service.packages[tierId];
                    const selected = activeTierId === tierId;
                    return (
                      <button
                        key={tierId}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() =>
                          setSelectedTiers((prev) => ({
                            ...prev,
                            [service.id]: tierId,
                          }))
                        }
                        className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition-colors flex flex-col items-center justify-center whitespace-nowrap ${
                          selected
                            ? 'bg-nova-elevated text-white border border-nova-accent/50'
                            : 'text-[#94A3B8] hover:text-white border border-transparent'
                        }`}
                      >
                        <span>{tierObj.label}</span>
                        <span className="text-[11px] font-mono tabular-nums opacity-80">
                          ${tierObj.priceUsd}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Package Details */}
                <div className="rounded-xl bg-nova-bg border border-nova-border p-3.5 space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-white font-medium">{pkg.summary}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-nova-accent-text shrink-0" />
                      {pkg.deliveryDays} day delivery
                    </span>
                    <span aria-hidden="true" className="text-[#475569]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <RefreshCw className="h-3.5 w-3.5 text-nova-secondary-text shrink-0" />
                      {pkg.revisions} revisions
                    </span>
                  </div>
                  <ul className="space-y-1.5 pt-1">
                    {pkg.deliverables.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs text-[#CBD5E1]"
                      >
                        <Check className="h-3.5 w-3.5 text-[#4ADE80] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Card Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveOrder({service, tierId: activeTierId});
                      setTaskSavedId(null);
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span>Order / Proposal</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openChatWithAgent(
                        service.agentId,
                        service.liveDemoPrompt,
                        {autoRoute: false},
                      )
                    }
                    className="min-h-[44px] px-3 rounded-xl bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border text-[#E2E8F0] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-nova-accent-text shrink-0" />
                    <span>Try Live AI Demo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(pitchKey, service.gigCopyPitch)
                    }
                    className="min-h-[44px] px-3 rounded-xl bg-nova-bg hover:bg-nova-elevated border border-nova-border text-[#CBD5E1] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    {copiedKey === pitchKey ? (
                      <Check className="h-3.5 w-3.5 text-[#4ADE80] shrink-0" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>
                      {copiedKey === pitchKey ? 'Pitch Copied' : 'Copy Gig Pitch'}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Transparent 3-Step Delivery Process */}
      <section className="rounded-2xl bg-nova-surface border border-nova-border p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            How Client Delivery Works
          </h3>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Clear milestones with zero guesswork — built for direct clients,
            Upwork, and Fiverr orders.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-nova-bg border border-nova-border p-4 space-y-1.5">
            <div className="text-xs font-mono text-nova-accent-text">01</div>
            <div className="text-sm font-medium text-white">
              Scope &amp; Fixed Package
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Send your brief via email or proposal drawer. Pick Starter,
              Standard, or Pro with exact deliverables and turnaround days
              locked in upfront.
            </p>
          </div>

          <div className="rounded-xl bg-nova-bg border border-nova-border p-4 space-y-1.5">
            <div className="text-xs font-mono text-nova-accent-text">02</div>
            <div className="text-sm font-medium text-white">
              Multi-Agent Accelerated Build
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Execute research, architecture, UI, copy, security checks, and
              automation workflows faster with your 10-unit {authorName} system.
            </p>
          </div>

          <div className="rounded-xl bg-nova-bg border border-nova-border p-4 space-y-1.5">
            <div className="text-xs font-mono text-nova-accent-text">03</div>
            <div className="text-sm font-medium text-white">
              Review, Polish &amp; Handover
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Deliver clean code, verified workflows, or ready-to-publish assets
              with revision rounds and a concise documentation handover.
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-nova-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-[#94A3B8]">
            <ShieldCheck className="h-4 w-4 text-nova-accent-text shrink-0 mt-0.5" />
            <span>
              Honest showcase: pricing and deliverables are real editable offer
              specs with zero fake reviews, star ratings, or fabricated sales
              counters.
            </span>
          </div>
          <a
            href={directInquiryMailto}
            className="min-h-[40px] px-4 rounded-xl bg-nova-elevated hover:bg-nova-accent border border-nova-border text-xs font-medium text-white inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5 shrink-0" />
            <span>{authorEmail}</span>
          </a>
        </div>
      </section>

      {/* Order & Proposal Brief Drawer / Modal */}
      <AnimatePresence>
        {activeOrder && activeOrderPkg && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              transition={{duration: 0.16}}
              onClick={() => setActiveOrder(null)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`Order and proposal brief for ${activeOrder.service.title}`}
              initial={{y: 40, opacity: 0}}
              animate={{y: 0, opacity: 1}}
              exit={{y: 40, opacity: 0}}
              transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
              className="relative w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-nova-surface border border-nova-border p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-nova-accent-text">
                    {activeOrder.service.code} · {activeOrderPkg.label} · $
                    {activeOrderPkg.priceUsd} USD
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white mt-0.5">
                    {activeOrder.service.title}
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Generate a ready-to-send client proposal, send an email
                    order to {authorEmail}, or queue it as a delivery task.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  aria-label="Close proposal brief"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-nova-elevated shrink-0"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Tier toggle inside drawer */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-nova-bg border border-nova-border">
                {TIER_ORDER.map((tierId) => {
                  const t = activeOrder.service.packages[tierId];
                  const selected = activeOrder.tierId === tierId;
                  return (
                    <button
                      key={tierId}
                      type="button"
                      onClick={() =>
                        setActiveOrder({
                          service: activeOrder.service,
                          tierId,
                        })
                      }
                      className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-nova-elevated text-white border border-nova-accent/50'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {t.label} · ${t.priceUsd}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="proposal-client-name"
                    className="block text-xs font-medium text-[#94A3B8]"
                  >
                    Client Name (optional)
                  </label>
                  <input
                    id="proposal-client-name"
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. Sarah / Bright Dental"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="proposal-platform"
                    className="block text-xs font-medium text-[#94A3B8]"
                  >
                    Selling Channel
                  </label>
                  <select
                    id="proposal-platform"
                    value={proposalPlatform}
                    onChange={(e) =>
                      setProposalPlatform(
                        e.target.value as 'Upwork' | 'Fiverr' | 'Direct Email',
                      )
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                  >
                    <option value="Upwork">Upwork</option>
                    <option value="Fiverr">Fiverr</option>
                    <option value="Direct Email">Direct Email</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="proposal-goal"
                  className="block text-xs font-medium text-[#94A3B8]"
                >
                  Client Project Goal / Brief
                </label>
                <textarea
                  id="proposal-goal"
                  rows={2}
                  value={projectGoal}
                  onChange={(e) => setProjectGoal(e.target.value)}
                  placeholder="Describe what the client wants built or solved..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#94A3B8]">
                    Ready-to-Send Proposal Preview
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText('drawer-proposal', activeProposalText)
                    }
                    className="text-xs font-medium text-nova-accent-text hover:underline inline-flex items-center gap-1"
                  >
                    {copiedKey === 'drawer-proposal' ? (
                      <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedKey === 'drawer-proposal'
                        ? 'Copied'
                        : 'Copy Proposal'}
                    </span>
                  </button>
                </div>
                <pre className="w-full max-h-52 overflow-y-auto whitespace-pre-wrap rounded-xl bg-nova-bg border border-nova-border p-3.5 text-xs font-sans text-[#E2E8F0] leading-relaxed">
                  {activeProposalText}
                </pre>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <a
                  href={activeOrderMailto}
                  className="min-h-[44px] px-3.5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Mail className="h-4 w-4 shrink-0" />
                  <span>Send Order Email</span>
                </a>

                <button
                  type="button"
                  onClick={() =>
                    handleSaveAsTask(activeOrder.service, activeOrder.tierId)
                  }
                  className="min-h-[44px] px-3.5 rounded-xl bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {taskSavedId ? (
                    <Check className="h-4 w-4 text-[#4ADE80] shrink-0" />
                  ) : (
                    <Bot className="h-4 w-4 text-nova-accent-text shrink-0" />
                  )}
                  <span>
                    {taskSavedId ? 'Saved to Tasks' : 'Save Order as Task'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText('drawer-btn', activeProposalText)
                  }
                  className="min-h-[44px] px-3.5 rounded-xl bg-nova-bg hover:bg-nova-elevated border border-nova-border text-[#CBD5E1] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {copiedKey === 'drawer-btn' ? (
                    <Check className="h-4 w-4 text-[#4ADE80] shrink-0" />
                  ) : (
                    <Copy className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {copiedKey === 'drawer-btn'
                      ? 'Proposal Copied'
                      : 'Copy Proposal'}
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
