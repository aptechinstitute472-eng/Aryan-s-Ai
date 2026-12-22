'use client';

import React, {useState} from 'react';
import Image from 'next/image';
import {
  Activity,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  CheckSquare,
  Database,
  History,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Plus,
  Radar,
  Settings,
  Workflow,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import aryansAgentsEmblem from '@/src/assets/images/aryans_agents_emblem_1797710540803.jpg';
import aryanBalochAvatar from '@/src/assets/images/aryan_baloch_avatar_1797710541118.jpg';
import {
  NOVA_AUTHOR,
  NOVA_BRAND_NAME,
  NOVA_CONTACT_EMAIL,
  NOVA_VERSION,
} from '@/lib/nova/agents';
import {TRENDING_FREELANCE_SERVICES} from '@/lib/nova/freelanceCatalog';
import {NOVA_THEMES} from '@/lib/nova/themes';
import type {NavSection} from '@/lib/nova/types';
import {useNovaWorkspace} from './NovaWorkspaceContext';

interface NavItem {
  id: NavSection;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{className?: string}>;
}

const NAV_ITEMS: NavItem[] = [
  {id: 'dashboard', label: 'Command Center', mobileLabel: 'Home', icon: LayoutDashboard},
  {id: 'services', label: 'Freelance Studio', mobileLabel: 'Services', icon: Briefcase},
  {id: 'mission', label: 'Mission Control', mobileLabel: 'Mission', icon: Radar},
  {id: 'brain', label: 'Central Brain', mobileLabel: 'Brain', icon: Brain},
  {id: 'chat', label: 'Agent Chat', mobileLabel: 'Chat', icon: MessageSquare},
  {id: 'tasks', label: 'Task History', mobileLabel: 'Tasks', icon: CheckSquare},
  {id: 'automation', label: 'Automation', mobileLabel: 'Auto', icon: Workflow},
  {id: 'knowledge', label: 'Knowledge', mobileLabel: 'Docs', icon: BookOpen},
  {id: 'memory', label: 'Memory Center', mobileLabel: 'Memory', icon: Database},
  {id: 'agents', label: '10 Robotic Units', mobileLabel: 'Units', icon: Bot},
  {id: 'history', label: 'Conversations', mobileLabel: 'History', icon: History},
  {id: 'monitoring', label: 'Telemetry', mobileLabel: 'Monitor', icon: Activity},
  {id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings},
];

// Primary 4 thumb tabs + "System" drawer on mobile Android screens
const MOBILE_PRIMARY_TABS: NavItem[] = [
  NAV_ITEMS[0], // Home (Command Center)
  NAV_ITEMS[1], // Services (Freelance Studio)
  NAV_ITEMS[4], // Chat (Agent Chat)
  NAV_ITEMS[5], // Tasks (Task History)
];

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: `${NOVA_BRAND_NAME} Command Center`,
  services: 'Freelance Studio — Sellable Skills',
  mission: `${NOVA_BRAND_NAME} Mission Control`,
  brain: `${NOVA_BRAND_NAME} Central Brain`,
  chat: `${NOVA_BRAND_NAME} Chat Interface`,
  agents: '10 Specialized Robotic Agents',
  tasks: 'Task History & Queue',
  automation: 'Automation Center',
  knowledge: 'Knowledge Center',
  memory: 'Memory & Archive System',
  history: 'Conversation History',
  monitoring: 'Telemetry & Model Health',
  settings: 'Profile & Robotic Themes',
};

export function NovaShell({children}: {children: React.ReactNode}) {
  const {
    activeNav,
    setActiveNav,
    startNewThread,
    workspace,
    allAgents,
    serverHealth,
    runningTaskIds,
    isBrainRunning,
    isWorkflowRunning,
    isMissionRunning,
    updateSettings,
  } = useNovaWorkspace();
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const handleNewChat = () => {
    startNewThread(workspace.settings.defaultAgentId);
    setActiveNav('chat');
    setMobileSheetOpen(false);
  };

  const handleSelectNav = (id: NavSection) => {
    setActiveNav(id);
    setMobileSheetOpen(false);
  };

  const isSecondaryMobileActive =
    activeNav === 'mission' ||
    activeNav === 'brain' ||
    activeNav === 'automation' ||
    activeNav === 'knowledge' ||
    activeNav === 'memory' ||
    activeNav === 'agents' ||
    activeNav === 'history' ||
    activeNav === 'monitoring' ||
    activeNav === 'settings';

  return (
    <div className="min-h-dvh bg-nova-bg text-[#F1F5F9] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar (260px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 robotic-panel border-r border-nova-border z-30">
        {/* Brand Lockup */}
        <div className="h-16 px-4 flex items-center gap-3 border-b border-nova-border">
          <div className="relative h-9 w-9 rounded-md overflow-hidden border border-nova-accent/40 bg-nova-elevated shrink-0">
            <Image
              src={aryansAgentsEmblem}
              alt={`${NOVA_BRAND_NAME} emblem`}
              fill
              sizes="36px"
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap truncate">
              {NOVA_BRAND_NAME}
            </div>
            <div className="text-[11px] font-mono text-[#94A3B8] tabular-nums whitespace-nowrap truncate">
              v{NOVA_VERSION} · {NOVA_AUTHOR}
            </div>
          </div>
        </div>

        {/* Primary Action */}
        <div className="p-4">
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nova-accent-text whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>New Session</span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Primary Workspace Navigation"
          className="flex-1 px-3 space-y-1 overflow-y-auto"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            const badgeCount =
              item.id === 'services'
                ? TRENDING_FREELANCE_SERVICES.length
                : item.id === 'mission'
                  ? (workspace.missions ?? []).length
                  : item.id === 'tasks'
                    ? workspace.tasks.filter((t) => t.status === 'pending')
                        .length
                    : item.id === 'automation'
                      ? workspace.workflows.length
                      : item.id === 'knowledge'
                        ? workspace.knowledgeNotes.length +
                          workspace.knowledgeFiles.length
                        : item.id === 'memory'
                          ? workspace.memories.filter((m) => m.approved).length
                          : item.id === 'agents'
                            ? allAgents.length
                            : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl flex items-center justify-between text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nova-accent-text whitespace-nowrap ${
                  active
                    ? 'bg-nova-elevated text-white border border-nova-accent/40'
                    : 'text-[#94A3B8] hover:text-white hover:bg-nova-elevated/60 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-nova-accent-text' : 'text-[#64748B]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount !== null && (
                  <span className="text-xs font-mono tabular-nums text-[#64748B]">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Compact Theme Swatches + User Profile Footer */}
        <div className="p-3 border-t border-nova-border space-y-2.5">
          <div className="px-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#94A3B8]">
              Theme
            </span>
            <div
              className="flex items-center gap-1.5"
              role="radiogroup"
              aria-label={`Select ${NOVA_BRAND_NAME} theme`}
            >
              {NOVA_THEMES.map((themeOpt) => {
                const isSelected = workspace.settings.theme === themeOpt.id;
                return (
                  <button
                    key={themeOpt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    title={themeOpt.name}
                    aria-label={themeOpt.name}
                    onClick={() => updateSettings({theme: themeOpt.id})}
                    className={`h-6 w-6 rounded-md border flex items-center justify-center transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nova-accent-text ${
                      isSelected
                        ? 'border-white scale-105'
                        : 'border-nova-border opacity-75 hover:opacity-100'
                    }`}
                    style={{backgroundColor: themeOpt.swatches.surface}}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{backgroundColor: themeOpt.swatches.accent}}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleSelectNav('settings')}
              className="w-full min-h-[48px] p-2 rounded-xl hover:bg-nova-elevated flex items-center gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nova-accent-text"
            >
              <div className="relative h-9 w-9 rounded-md overflow-hidden border border-nova-border bg-nova-elevated shrink-0">
                <Image
                  src={aryanBalochAvatar}
                  alt={workspace.settings.displayName}
                  fill
                  sizes="36px"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-white truncate">
                  {workspace.settings.displayName}
                </div>
                <div className="text-xs text-[#64748B] truncate">
                  {workspace.settings.roleTitle}
                </div>
              </div>
            </button>
            <a
              href={`mailto:${workspace.settings.contactEmail || NOVA_CONTACT_EMAIL}`}
              className="block px-2 text-[11px] text-nova-accent-text hover:underline truncate"
            >
              {workspace.settings.contactEmail || NOVA_CONTACT_EMAIL}
            </a>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[260px]">
        {/* Mobile Compact Top App Bar (48px) */}
        <header className="lg:hidden sticky top-0 z-30 h-12 px-4 bg-nova-surface/95 backdrop-blur-md border-b border-nova-border flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleSelectNav('dashboard')}
            className="flex items-center gap-2.5 min-h-[44px] whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            <div className="relative h-7 w-7 rounded-md overflow-hidden border border-nova-accent/40 bg-nova-elevated shrink-0">
              <Image
                src={aryansAgentsEmblem}
                alt={NOVA_BRAND_NAME}
                fill
                sizes="28px"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
            <span className="font-display text-sm font-semibold text-white">
              {NOVA_BRAND_NAME}
            </span>
          </button>

          <span className="text-xs font-medium text-[#94A3B8] truncate">
            {SECTION_TITLES[activeNav]}
          </span>

          <button
            type="button"
            onClick={() => handleSelectNav('settings')}
            aria-label="Open profile and settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-end focus-visible:outline-none"
          >
            <div className="relative h-7 w-7 rounded-md overflow-hidden border border-nova-border bg-nova-elevated">
              <Image
                src={aryanBalochAvatar}
                alt={workspace.settings.displayName}
                fill
                sizes="28px"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
          </button>
        </header>

        {/* Desktop 3-Zone Top Bar */}
        <header className="hidden lg:flex h-16 px-8 items-center justify-between gap-8 border-b border-nova-border bg-nova-bg/90 backdrop-blur-sm sticky top-0 z-20">
          {/* Zone 1: Context Title */}
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-display text-base font-semibold text-white whitespace-nowrap shrink-0">
              {SECTION_TITLES[activeNav]}
            </h1>
          </div>

          {/* Zone 2: Clean unboxed metadata */}
          <div className="flex items-center gap-2 text-xs text-[#94A3B8] whitespace-nowrap">
            <span>
              {serverHealth?.configured
                ? 'Server AI Ready'
                : 'Server Key Required'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {serverHealth?.model ?? 'gemini-helium'}
            </span>
            <span aria-hidden="true">·</span>
            <span>On-Demand Dispatch</span>
            {(runningTaskIds.length > 0 ||
              isBrainRunning ||
              isWorkflowRunning ||
              isMissionRunning) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#4ADE80] font-mono tabular-nums">
                  {isMissionRunning
                    ? 'Mission Running'
                    : isBrainRunning
                      ? 'Brain Coordinating'
                      : isWorkflowRunning
                        ? 'Workflow Running'
                        : `${runningTaskIds.length} running`}
                </span>
              </>
            )}
          </div>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleSelectNav('mission')}
              className="px-4 py-2 min-h-[38px] rounded-lg bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nova-accent-text"
            >
              Open Mission Control
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 pb-20 lg:pb-8">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-7">
            {children}
          </div>
        </main>
      </div>

      {/* Android / Mobile Fixed Bottom Thumb-Zone Navigation (56px) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-nova-surface/95 backdrop-blur-md border-t border-nova-border grid grid-cols-5 items-center"
      >
        {MOBILE_PRIMARY_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none ${
                active ? 'text-nova-accent-text' : 'text-[#94A3B8]'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" />
              <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none ${
            isSecondaryMobileActive || mobileSheetOpen
              ? 'text-nova-secondary-text'
              : 'text-[#94A3B8]'
          }`}
        >
          <Menu className="h-[19px] w-[19px]" />
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
            System
          </span>
        </button>
      </nav>

      {/* Mobile System Bottom Sheet */}
      <AnimatePresence>
        {mobileSheetOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              transition={{duration: 0.16}}
              onClick={() => setMobileSheetOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{y: '100%'}}
              animate={{y: 0}}
              exit={{y: '100%'}}
              transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
              className="relative bg-nova-surface border-t border-nova-border rounded-t-3xl px-5 pt-3 pb-7 space-y-4 max-h-[85dvh] overflow-y-auto"
            >
              <div className="w-10 h-1 bg-[#334155] rounded-full mx-auto" />
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-display text-base font-semibold text-white">
                    {NOVA_BRAND_NAME} System
                  </div>
                  <div className="text-xs text-[#94A3B8]">
                    v{NOVA_VERSION} · Author: {NOVA_AUTHOR} ·{' '}
                    <a
                      href={`mailto:${workspace.settings.contactEmail || NOVA_CONTACT_EMAIL}`}
                      className="text-nova-accent-text hover:underline"
                    >
                      {workspace.settings.contactEmail || NOVA_CONTACT_EMAIL}
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#94A3B8] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Mobile Quick Theme Picker */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#94A3B8]">
                  Theme Color
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {NOVA_THEMES.map((themeOpt) => {
                    const isSelected = workspace.settings.theme === themeOpt.id;
                    return (
                      <button
                        key={themeOpt.id}
                        type="button"
                        onClick={() => updateSettings({theme: themeOpt.id})}
                        className={`min-h-[44px] px-3 rounded-xl border flex items-center gap-2.5 text-left transition-colors ${
                          isSelected
                            ? 'bg-nova-elevated border-nova-accent text-white'
                            : 'bg-nova-bg border-nova-border text-[#CBD5E1]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-sm shrink-0"
                          style={{backgroundColor: themeOpt.swatches.accent}}
                        />
                        <span className="text-xs font-medium truncate">
                          {themeOpt.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="divide-y divide-nova-border border border-nova-border rounded-2xl overflow-hidden bg-nova-bg">
                {(
                  [
                    'mission',
                    'brain',
                    'automation',
                    'knowledge',
                    'memory',
                    'agents',
                    'history',
                    'monitoring',
                    'settings',
                  ] as NavSection[]
                ).map((sec) => {
                  const item = NAV_ITEMS.find((n) => n.id === sec)!;
                  const Icon = item.icon;
                  const active = activeNav === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleSelectNav(sec)}
                      className={`w-full min-h-[52px] px-4 flex items-center justify-between text-left transition-colors ${
                        active
                          ? 'bg-nova-elevated text-white'
                          : 'text-[#CBD5E1] hover:bg-nova-elevated/50'
                      }`}
                    >
                      <span className="flex items-center gap-3 text-sm font-medium">
                        <Icon
                          className={`h-4 w-4 ${
                            active ? 'text-nova-secondary-text' : 'text-[#94A3B8]'
                          }`}
                        />
                        <span>{item.label}</span>
                      </span>
                      <span className="text-xs text-[#64748B]">Open</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleNewChat}
                className="w-full min-h-[48px] rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Start New Chat Session</span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
