'use client';

import React, {useState} from 'react';
import Image from 'next/image';
import {Check, Download, Mail, RotateCcw, ShieldCheck} from 'lucide-react';
import aryanBalochAvatar from '@/src/assets/images/aryan_baloch_avatar_1797710541118.jpg';
import {
  NOVA_AUTHOR,
  NOVA_BRAND_NAME,
  NOVA_CONTACT_EMAIL,
  NOVA_VERSION,
} from '@/lib/nova/agents';
import {NOVA_THEMES} from '@/lib/nova/themes';
import type {AgentId, ThinkingLevel} from '@/lib/nova/types';
import {useNovaWorkspace} from './NovaWorkspaceContext';

export function SettingsView() {
  const {
    workspace,
    allAgents,
    serverHealth,
    updateSettings,
    exportWorkspaceJson,
    resetWorkspace,
  } = useNovaWorkspace();

  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportSnapshot = () => {
    const json = exportWorkspaceJson();
    const blob = new Blob([json], {type: 'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aryans-agents-workspace-v${NOVA_VERSION}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const triggerSavedNotice = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Profile &amp; Robotic Settings
          </h2>
          <p className="text-sm text-[#94A3B8] mt-1">
            Author: {NOVA_AUTHOR} ·{' '}
            <a
              href={`mailto:${workspace.settings.contactEmail || NOVA_CONTACT_EMAIL}`}
              className="text-nova-accent-text hover:underline"
            >
              {workspace.settings.contactEmail || NOVA_CONTACT_EMAIL}
            </a>{' '}
            · Manage {NOVA_BRAND_NAME} workspace identity, robotic OS themes,
            and local data portability.
          </p>
        </div>
        {savedNotice && (
          <span className="text-xs font-medium text-[#4ADE80] inline-flex items-center gap-1.5 whitespace-nowrap">
            <Check className="h-3.5 w-3.5" />
            <span>Saved</span>
          </span>
        )}
      </div>

      {/* Robotic Theme & Visual Identity Selector (4 Options) */}
      <section className="rounded-2xl robotic-panel p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Robotic Theme &amp; Chassis Identity
          </h3>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Switch between 4 precision robotic-tech dark palettes calibrated for
            high legibility on desktop and Android.
          </p>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          role="radiogroup"
          aria-label={`${NOVA_BRAND_NAME} Robotic Theme Options`}
        >
          {NOVA_THEMES.map((themeOpt) => {
            const isSelected = workspace.settings.theme === themeOpt.id;
            return (
              <button
                key={themeOpt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => {
                  updateSettings({theme: themeOpt.id});
                  triggerSavedNotice();
                }}
                className={`p-4 rounded-xl border text-left transition-colors flex items-start justify-between gap-3 min-h-[72px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nova-accent-text ${
                  isSelected
                    ? 'bg-nova-elevated border-nova-accent'
                    : 'bg-nova-bg hover:bg-nova-elevated/60 border-nova-border'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-medium text-white flex items-center gap-2">
                    <span>{themeOpt.name}</span>
                    {themeOpt.id === 'navy-cobalt' && (
                      <span className="text-[11px] font-normal text-[#94A3B8]">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-snug">
                    {themeOpt.subtitle}
                  </p>
                </div>

                {/* Crisp 4-swatch preview + active check */}
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <div className="flex items-center gap-1">
                    <span
                      className="h-4 w-4 rounded-sm border border-white/15"
                      style={{backgroundColor: themeOpt.swatches.bg}}
                      aria-hidden="true"
                    />
                    <span
                      className="h-4 w-4 rounded-sm border border-white/15"
                      style={{backgroundColor: themeOpt.swatches.surface}}
                      aria-hidden="true"
                    />
                    <span
                      className="h-4 w-4 rounded-sm"
                      style={{backgroundColor: themeOpt.swatches.accent}}
                      aria-hidden="true"
                    />
                    <span
                      className="h-4 w-4 rounded-sm"
                      style={{backgroundColor: themeOpt.swatches.secondary}}
                      aria-hidden="true"
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      isSelected ? 'text-nova-accent-text' : 'text-[#64748B]'
                    }`}
                  >
                    {isSelected ? 'Active' : 'Select'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Owner Profile Section */}
      <section className="rounded-2xl bg-nova-surface border border-nova-border p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16 rounded-xl overflow-hidden border border-nova-accent/40 shrink-0">
            <Image
              src={aryanBalochAvatar}
              alt={workspace.settings.displayName}
              fill
              sizes="64px"
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              {workspace.settings.displayName}
            </h3>
            <p className="text-xs text-[#94A3B8]">
              {workspace.settings.roleTitle} · {workspace.settings.workspaceLabel}
            </p>
            <a
              href={`mailto:${workspace.settings.contactEmail || NOVA_CONTACT_EMAIL}`}
              className="mt-1 inline-flex items-center gap-1.5 text-xs text-nova-accent-text hover:underline"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span>{workspace.settings.contactEmail || NOVA_CONTACT_EMAIL}</span>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-name"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Display Name / Author
            </label>
            <input
              id="profile-name"
              type="text"
              value={workspace.settings.displayName}
              onChange={(e) => {
                updateSettings({displayName: e.target.value});
                triggerSavedNotice();
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-email"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Contact Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={workspace.settings.contactEmail ?? NOVA_CONTACT_EMAIL}
              onChange={(e) => {
                updateSettings({contactEmail: e.target.value});
                triggerSavedNotice();
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-role"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Role Title
            </label>
            <input
              id="profile-role"
              type="text"
              value={workspace.settings.roleTitle}
              onChange={(e) => {
                updateSettings({roleTitle: e.target.value});
                triggerSavedNotice();
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-workspace"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Workspace Label
            </label>
            <input
              id="profile-workspace"
              type="text"
              value={workspace.settings.workspaceLabel}
              onChange={(e) => {
                updateSettings({workspaceLabel: e.target.value});
                triggerSavedNotice();
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
            />
          </div>
        </div>
      </section>

      {/* AI Dispatch Preferences */}
      <section className="rounded-2xl bg-nova-surface border border-nova-border p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Default Routing & Reasoning Preferences
          </h3>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Applied to new sessions and fallback task execution.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="default-agent"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Default Agent
            </label>
            <select
              id="default-agent"
              value={workspace.settings.defaultAgentId}
              onChange={(e) => {
                updateSettings({defaultAgentId: e.target.value as AgentId});
                triggerSavedNotice();
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
            >
              {allAgents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="default-thinking"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Default Reasoning Depth
            </label>
            <select
              id="default-thinking"
              value={workspace.settings.defaultThinkingLevel}
              onChange={(e) => {
                updateSettings({
                  defaultThinkingLevel: e.target.value as ThinkingLevel,
                });
                triggerSavedNotice();
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
            >
              <option value="low">Low (Fastest)</option>
              <option value="medium">Medium (Balanced)</option>
              <option value="high">High (Deep)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="response-style"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Response Style
            </label>
            <select
              id="response-style"
              value={workspace.settings.responseStyle}
              onChange={(e) => {
                updateSettings({
                  responseStyle: e.target.value as
                    | 'concise'
                    | 'balanced'
                    | 'detailed',
                });
                triggerSavedNotice();
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
            >
              <option value="concise">Concise</option>
              <option value="balanced">Balanced</option>
              <option value="detailed">Detailed</option>
            </select>
          </div>
        </div>
      </section>

      {/* Transparent Security & Data Scope Notice */}
      <section className="rounded-2xl bg-nova-surface border border-nova-border p-5 sm:p-6 flex items-start gap-3.5">
        <ShieldCheck className="h-5 w-5 text-nova-accent-text shrink-0 mt-0.5" />
        <div className="space-y-1.5">
          <h3 className="font-display text-sm font-semibold text-white">
            API Key Isolation &amp; Local Storage Scope
          </h3>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            AI provider credentials (
            <span className="font-mono">GEMINI_API_KEY</span>) stay strictly inside
            server-side environment variables and are never sent to browser code or
            client storage; all{' '}
            <span className="font-mono">/api/nova/*</span> inputs are validated
            and sanitized on the server. Note that conversations, Knowledge notes,
            and tasks are stored locally in browser{' '}
            <span className="font-mono">localStorage</span> (unencrypted on this
            device, without cloud authentication). Gateway status:{' '}
            <span className="text-white font-medium">
              {serverHealth?.configured
                ? `Active (${serverHealth.model})`
                : 'Awaiting server secret configuration'}
            </span>
            .
          </p>
        </div>
      </section>

      {/* Data Portability & Reset */}
      <section className="rounded-2xl bg-nova-surface border border-nova-border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Local Workspace Data
          </h3>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Export your conversations, tasks, and agent settings or reset local
            state to v{NOVA_VERSION} defaults.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportSnapshot}
            className="min-h-[42px] px-4 rounded-xl bg-nova-bg hover:bg-nova-elevated border border-nova-border text-xs font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Export JSON</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[#1A0E16] hover:bg-[#2A1420] border border-[#DC2626]/40 text-xs font-medium text-[#FCA5A5] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset Workspace</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetWorkspace();
                  setConfirmReset(false);
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-medium text-white whitespace-nowrap"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[42px] px-3 rounded-xl bg-nova-bg border border-nova-border text-xs text-[#94A3B8] whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
