'use client';

import React, {useState} from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Bot,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Database,
  GitBranch,
  Loader2,
  Play,
  Send,
  ShieldAlert,
  Workflow,
  XCircle,
} from 'lucide-react';
import aryansAgentsEmblem from '@/src/assets/images/aryans_agents_emblem_1797710540803.jpg';
import {NOVA_AUTHOR, NOVA_BRAND_NAME, NOVA_VERSION} from '@/lib/nova/agents';
import type {AgentId, TaskPriority} from '@/lib/nova/types';
import {AgentIcon} from './AgentIcon';
import {AgentStatusBadge} from './AgentStatusBadge';
import {useNovaWorkspace} from './NovaWorkspaceContext';

export function DashboardView() {
  const {
    workspace,
    serverHealth,
    allAgents,
    getAgentDef,
    agentStatuses,
    isRouting,
    lastRoutingDecision,
    setActiveNav,
    openChatWithAgent,
    submitTaskViaManager,
    executeTask,
    cancelTask,
    toggleTaskManualComplete,
    refreshHealth,
    runningTaskIds,
  } = useNovaWorkspace();

  const [commandInput, setCommandInput] = useState('');
  const [routingMode, setRoutingMode] = useState<'auto' | 'direct'>('auto');
  const [selectedAgent, setSelectedAgent] = useState<AgentId>(
    workspace.settings.defaultAgentId,
  );
  const [commandNotice, setCommandNotice] = useState<string | null>(null);
  const [submittingTask, setSubmittingTask] = useState(false);
  const [activeUnitId, setActiveUnitId] = useState<AgentId>('research');
  const [presetRunningTitle, setPresetRunningTitle] = useState<string | null>(
    null,
  );

  const selectedDeckUnit =
    allAgents.find((a) => a.id === activeUnitId) ?? allAgents[0];

  const handleRunMagicPreset = async (
    agentId: AgentId,
    title: string,
    prompt: string,
    priority: TaskPriority,
  ) => {
    if (presetRunningTitle || submittingTask) return;
    setPresetRunningTitle(title);
    setCommandNotice(null);
    try {
      const {task, execution} = await submitTaskViaManager({
        title,
        prompt,
        agentId,
        autoRoute: false,
        priority,
        routedBy: 'direct',
        runImmediately: true,
      });
      void refreshHealth();
      const assignedName = getAgentDef(task.agentId).name;
      if (execution?.status === 'completed') {
        setCommandNotice(
          `${assignedName} completed "${task.title}" via ${execution.modelUsed} (${execution.latencyMs} ms). Open Task History to inspect the full deliverable.`,
        );
      } else {
        setCommandNotice(
          `${assignedName} could not complete "${task.title}": ${execution?.errorMessage || 'Server execution failed.'}`,
        );
      }
    } catch (err) {
      setCommandNotice(
        err instanceof Error ? err.message : 'Unable to execute mission.',
      );
    } finally {
      setPresetRunningTitle(null);
    }
  };

  const activeCount = Object.values(agentStatuses).filter(
    (s) => s.status === 'Active',
  ).length;
  const errorCount = Object.values(agentStatuses).filter(
    (s) => s.status === 'Error',
  ).length;
  const pendingTasks = workspace.tasks.filter((t) => t.status === 'pending');
  const recentExecutions = workspace.executions.slice(0, 4);

  const handleDispatchChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed) {
      openChatWithAgent(routingMode === 'auto' ? 'manager' : selectedAgent);
      return;
    }
    setCommandInput('');
    setCommandNotice(null);
    openChatWithAgent(
      routingMode === 'auto' ? 'manager' : selectedAgent,
      trimmed,
      {autoRoute: routingMode === 'auto'},
    );
  };

  const handleSubmitTask = async (runImmediately: boolean) => {
    const trimmed = commandInput.trim();
    if (!trimmed || submittingTask || isRouting) return;
    setSubmittingTask(true);
    setCommandNotice(null);
    try {
      const {task, execution, routing} = await submitTaskViaManager({
        prompt: trimmed,
        agentId: routingMode === 'auto' ? undefined : selectedAgent,
        autoRoute: routingMode === 'auto',
        runImmediately,
      });
      setCommandInput('');
      const assignedName = getAgentDef(task.agentId).name;
      if (runImmediately) {
        void refreshHealth();
        if (execution?.status === 'completed') {
          setCommandNotice(
            `Task "${task.title}" routed to ${assignedName} and completed via ${execution.modelUsed} (${execution.latencyMs} ms).`,
          );
        } else if (execution?.status === 'cancelled') {
          setCommandNotice(`Task "${task.title}" was cancelled.`);
        } else {
          setCommandNotice(
            `Task "${task.title}" failed on ${assignedName}: ${execution?.errorMessage || 'Server execution failed.'}`,
          );
        }
      } else {
        setCommandNotice(
          routing
            ? `Manager Agent classified task as ${routing.category} and queued it for ${assignedName}.`
            : `Task queued directly for ${assignedName}.`,
        );
      }
    } catch (err) {
      setCommandNotice(
        err instanceof Error ? err.message : 'Unable to submit task.',
      );
    } finally {
      setSubmittingTask(false);
    }
  };

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Focal Hero: Aryans.AgenTs Robotic Command Center */}
      <section className="rounded-2xl robotic-chassis p-5 sm:p-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:items-stretch">
          <div className="lg:col-span-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                <span className="font-mono font-medium text-nova-accent-text">
                  {NOVA_BRAND_NAME}
                </span>
                <span aria-hidden="true">·</span>
                <span>Author: {NOVA_AUTHOR}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">v{NOVA_VERSION}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {serverHealth?.configured
                    ? `Free AI Online (${serverHealth.model})`
                    : 'Local Mode · Requires GEMINI_API_KEY'}
                </span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-white max-w-2xl">
                {NOVA_BRAND_NAME} Command Center
              </h2>

              <p className="text-sm sm:text-base text-[#94A3B8] max-w-2xl leading-relaxed">
                Command {allAgents.length} high-precision robotic AI units engineered
                for research, full-stack code, UI systems, analytics, content,
                planning, automation, security, knowledge, and multi-agent ops.
              </p>
            </div>

            {/* Central Command Input & Manager Routing Bar */}
            <form onSubmit={handleDispatchChat} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div
                  className="inline-flex items-center p-1 rounded-xl bg-nova-bg border border-nova-border"
                  role="group"
                  aria-label="Command Routing Mode"
                >
                  <button
                    type="button"
                    onClick={() => setRoutingMode('auto')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      routingMode === 'auto'
                        ? 'bg-nova-accent text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    <span>Manager Auto-Route</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoutingMode('direct')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      routingMode === 'direct'
                        ? 'bg-nova-secondary text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    Direct Agent
                  </button>
                </div>

                {routingMode === 'direct' ? (
                  <div className="w-full sm:w-56">
                    <label className="sr-only" htmlFor="dashboard-agent-select">
                      Target Agent
                    </label>
                    <select
                      id="dashboard-agent-select"
                      value={selectedAgent}
                      onChange={(e) =>
                        setSelectedAgent(e.target.value as AgentId)
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl bg-nova-bg border border-nova-border text-xs sm:text-sm text-white focus:outline-none focus:border-nova-accent"
                    >
                      {allAgents.map((agent) => (
                        <option key={agent.id} value={agent.id}>
                          {agent.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="text-xs text-[#94A3B8]">
                    Manager Agent selects best enabled module automatically
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder={`Command any of the 10 robotic units in ${NOVA_BRAND_NAME}...`}
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
                />

                <div className="flex flex-wrap sm:flex-nowrap gap-2 shrink-0">
                  <button
                    type="submit"
                    disabled={isRouting || submittingTask}
                    className="flex-1 sm:flex-initial min-h-[46px] px-4 py-2.5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nova-accent-text"
                  >
                    <Send className="h-4 w-4" />
                    <span>{commandInput.trim() ? 'Route in Chat' : 'Open Chat'}</span>
                  </button>

                  {commandInput.trim() && (
                    <button
                      type="button"
                      disabled={isRouting || submittingTask}
                      onClick={() => void handleSubmitTask(true)}
                      className="flex-1 sm:flex-initial min-h-[46px] px-4 py-2.5 rounded-xl bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                    >
                      {isRouting || submittingTask ? (
                        <Loader2 className="h-4 w-4 animate-spin text-nova-accent-text" />
                      ) : (
                        <Play className="h-4 w-4 text-nova-accent-text" />
                      )}
                      <span>Run as Task</span>
                    </button>
                  )}
                </div>
              </div>

              {commandNotice && (
                <div className="rounded-xl bg-nova-bg border border-nova-border px-3.5 py-2.5 text-xs text-[#E2E8F0] flex items-center justify-between gap-3">
                  <span>{commandNotice}</span>
                  <button
                    type="button"
                    onClick={() => setActiveNav('tasks')}
                    className="text-nova-accent-text hover:underline whitespace-nowrap shrink-0"
                  >
                    View Task History
                  </button>
                </div>
              )}

              {lastRoutingDecision && (
                <div className="rounded-xl bg-nova-bg/80 border border-nova-border px-3.5 py-2.5 text-xs text-[#94A3B8] space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[#E2E8F0]">
                    <span className="font-medium text-nova-secondary-text">
                      Last Manager Classification
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-white">
                      {getAgentDef(lastRoutingDecision.targetAgentId).name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{lastRoutingDecision.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#94A3B8]">
                      {lastRoutingDecision.routingMode === 'gemini-classifier'
                        ? 'Gemini Classifier'
                        : 'Free Rule Triage'}
                    </span>
                  </div>
                  <p className="text-[#94A3B8] leading-relaxed">
                    {lastRoutingDecision.rationale}
                  </p>
                </div>
              )}
            </form>
          </div>

          {/* Right Robotic Core Architecture & Quick Actions Card */}
          <div className="lg:col-span-4 rounded-xl bg-nova-bg border border-nova-border p-5 flex flex-row lg:flex-col items-center justify-between gap-4">
            <div className="relative h-20 w-20 sm:h-24 sm:w-24 lg:h-28 lg:w-28 rounded-xl overflow-hidden border border-nova-accent/40 shrink-0">
              <Image
                src={aryansAgentsEmblem}
                alt={`${NOVA_BRAND_NAME} Robotic Core`}
                fill
                sizes="(max-width: 1024px) 96px, 112px"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
            <div className="flex-1 lg:text-center space-y-2.5">
              <div className="text-sm font-medium text-white">
                Core Chassis Controls
              </div>
              <div className="text-xs text-[#94A3B8] leading-relaxed font-mono">
                {serverHealth?.model ?? 'gemini-helium'} · {activeCount} active
                · {errorCount} error
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveNav('services')}
                  className="col-span-2 min-h-[40px] px-3 rounded-lg bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>Freelance Studio · 10 Services</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('brain')}
                  className="min-h-[38px] px-2.5 rounded-lg bg-nova-elevated hover:bg-nova-accent border border-nova-border text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Brain className="h-3.5 w-3.5" />
                  <span>Central Brain</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('automation')}
                  className="min-h-[38px] px-2.5 rounded-lg bg-nova-surface hover:bg-nova-elevated border border-nova-border text-xs font-medium text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Workflow className="h-3.5 w-3.5" />
                  <span>Automation</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('knowledge')}
                  className="min-h-[38px] px-2.5 rounded-lg bg-nova-surface hover:bg-nova-elevated border border-nova-border text-xs font-medium text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Knowledge</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('memory')}
                  className="min-h-[38px] px-2.5 rounded-lg bg-nova-surface hover:bg-nova-elevated border border-nova-border text-xs font-medium text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Database className="h-3.5 w-3.5" />
                  <span>Memory</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Free Resources vs API Configuration Notice */}
      {serverHealth && !serverHealth.configured && (
        <section className="rounded-xl bg-nova-elevated border border-[#D97706]/40 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-[#FBBF24] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
              <span className="font-medium text-white">
                API Configuration Needed for Live AI Responses:
              </span>{' '}
              Server secret{' '}
              <span className="font-mono text-xs">GEMINI_API_KEY</span> is not set
              in <span className="font-mono text-xs">Settings &gt; Secrets</span>.
              {NOVA_BRAND_NAME} uses free local rule triage, task queueing, and browser
              storage without paid APIs, and will honestly report an error on live
              model runs until configured.
            </div>
          </div>
        </section>
      )}

      {/* 4-Column Tabular KPI Strip */}
      <section
        aria-label={`${NOVA_BRAND_NAME} Telemetry Summary`}
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <div className="rounded-xl robotic-panel p-4 sm:p-5">
          <div className="text-xs text-[#94A3B8]">Robotic Units</div>
          <div className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
            {allAgents.length}
          </div>
          <div className="mt-1 text-xs text-[#64748B] tabular-nums">
            {activeCount} Active · {errorCount} Error
          </div>
        </div>

        <div className="rounded-xl robotic-panel p-4 sm:p-5">
          <div className="text-xs text-[#94A3B8]">Pending Tasks</div>
          <div className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
            {pendingTasks.length}
          </div>
          <div className="mt-1 text-xs text-[#64748B] tabular-nums">
            {workspace.tasks.length} total queued
          </div>
        </div>

        <div className="rounded-xl robotic-panel p-4 sm:p-5">
          <div className="text-xs text-[#94A3B8]">Workflows &amp; Runs</div>
          <div className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
            {workspace.workflows.length} / {workspace.executions.length}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Automation · On-demand runs
          </div>
        </div>

        <div className="rounded-xl robotic-panel p-4 sm:p-5">
          <div className="text-xs text-[#94A3B8]">Knowledge Docs</div>
          <div className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
            {workspace.knowledgeNotes.length + workspace.knowledgeFiles.length}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Notes &amp; uploaded files
          </div>
        </div>
      </section>

      {/* Interactive 10 Robotic Units — 1-Click High-Impact Missions */}
      {selectedDeckUnit && (
        <section className="rounded-2xl robotic-panel overflow-hidden">
          <div className="px-5 py-4 border-b border-nova-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                10 Robotic Units — 1-Click Signature Missions
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Select any specialized unit to deploy pro-grade workflows directly
                in Chat or live Task Execution.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('agents')}
              className="text-xs font-medium text-nova-accent-text hover:text-nova-accent-soft whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Inspect All 10 Units
            </button>
          </div>

          {/* Interactive 10-Unit Matrix Selector */}
          <div
            role="tablist"
            aria-label="Select Robotic Unit"
            className="grid grid-cols-2 sm:grid-cols-5 border-b border-nova-border divide-y sm:divide-y-0 sm:divide-x divide-nova-border bg-nova-bg/60"
          >
            {allAgents.slice(0, 10).map((unit, idx) => {
              const isSelected = selectedDeckUnit.id === unit.id;
              const code =
                unit.unitCode ??
                `UNIT-${String(idx + 1).padStart(2, '0')}`;
              return (
                <button
                  key={unit.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveUnitId(unit.id)}
                  className={`min-h-[52px] px-3 py-2.5 text-left transition-colors flex items-center gap-2.5 focus-visible:outline-none ${
                    isSelected
                      ? 'bg-nova-elevated text-white'
                      : 'text-[#94A3B8] hover:text-white hover:bg-nova-elevated/40'
                  }`}
                >
                  <AgentIcon icon={unit.icon} accent={unit.accent} size="sm" />
                  <div className="min-w-0">
                    <div
                      className={`text-[10px] font-mono tabular-nums ${
                        isSelected ? 'text-nova-accent-text' : 'text-[#64748B]'
                      }`}
                    >
                      {code}
                    </div>
                    <div className="text-xs font-medium truncate">
                      {unit.shortName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Unit Spec & 3 Actionable Presets */}
          <div className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-nova-accent-text">
                    {selectedDeckUnit.unitCode ?? 'UNIT'}
                  </span>
                  <span aria-hidden="true" className="text-[#64748B]">
                    ·
                  </span>
                  <h4 className="font-display text-base font-semibold text-white">
                    {selectedDeckUnit.name}
                  </h4>
                  <span aria-hidden="true" className="text-[#64748B]">
                    ·
                  </span>
                  <span className="text-xs text-[#94A3B8]">
                    {selectedDeckUnit.specialty}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#CBD5E1]">
                  {selectedDeckUnit.tagline ?? selectedDeckUnit.responsibility}
                </p>
                <p className="text-xs text-[#64748B]">
                  {selectedDeckUnit.capabilities.join(' · ')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => openChatWithAgent(selectedDeckUnit.id)}
                className="min-h-[42px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Open {selectedDeckUnit.shortName} Chat</span>
              </button>
            </div>

            {selectedDeckUnit.magicPresets &&
              selectedDeckUnit.magicPresets.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {selectedDeckUnit.magicPresets.map((preset) => {
                    const isRunningPreset = presetRunningTitle === preset.label;
                    return (
                      <div
                        key={preset.id}
                        className="rounded-xl bg-nova-bg border border-nova-border p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="text-sm font-medium text-white leading-snug">
                            {preset.label}
                          </div>
                          <p className="text-xs text-[#94A3B8] leading-relaxed">
                            {preset.summary}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              openChatWithAgent(
                                selectedDeckUnit.id,
                                preset.prompt,
                              )
                            }
                            className="flex-1 min-h-[38px] px-3 rounded-lg bg-nova-elevated hover:bg-nova-accent border border-nova-border text-xs font-medium text-white transition-colors whitespace-nowrap"
                          >
                            Launch Chat
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(presetRunningTitle) || submittingTask}
                            onClick={() =>
                              void handleRunMagicPreset(
                                selectedDeckUnit.id,
                                preset.label,
                                preset.prompt,
                                preset.priority ?? 'normal',
                              )
                            }
                            className="min-h-[38px] px-3 rounded-lg bg-nova-surface hover:bg-nova-elevated disabled:opacity-50 border border-nova-border text-xs font-medium text-nova-accent-text inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                          >
                            {isRunningPreset ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                            <span>{isRunningPreset ? 'Running' : 'Auto-Run'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
          </div>
        </section>
      )}

      {/* Complete Agent Modules Status Matrix + Actionable Task Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: All Specialized Agent Modules with Live Active / Idle / Error Status */}
        <section className="lg:col-span-7 rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
          <div className="px-5 py-4 border-b border-nova-border flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Agent Activity Monitor ({allAgents.length})
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Live Active, Idle, and Error states across built-in and custom
                modules
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('agents')}
              className="text-xs font-medium text-nova-accent-text hover:text-nova-accent-soft whitespace-nowrap shrink-0 min-h-[36px] px-2 inline-flex items-center gap-1"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>Manage Directory</span>
            </button>
          </div>

          <div className="divide-y divide-nova-border">
            {allAgents.map((agent) => {
              const cfg = workspace.agentConfigs[agent.id];
              const runtime = agentStatuses[agent.id] ?? {
                agentId: agent.id,
                status: 'Idle' as const,
                reason: 'Ready',
              };
              return (
                <div
                  key={agent.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-nova-elevated/60 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <AgentIcon
                      icon={agent.icon}
                      accent={agent.accent}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <span className="text-sm font-medium text-white truncate">
                          {agent.name}
                        </span>
                        <span className="text-[11px] text-[#64748B]">
                          {agent.specialty}
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] line-clamp-1 mt-0.5">
                        {agent.responsibility}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <AgentStatusBadge
                      status={runtime.status}
                      paused={cfg ? !cfg.enabled : false}
                      compact
                    />
                    <button
                      type="button"
                      onClick={() => openChatWithAgent(agent.id)}
                      disabled={cfg ? !cfg.enabled : false}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-nova-elevated hover:bg-nova-accent disabled:opacity-40 disabled:hover:bg-nova-elevated border border-nova-border text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      Chat
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Recent Tasks + Recent Project History */}
        <div className="lg:col-span-5 space-y-6 self-start">
          <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-nova-border flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Recent Tasks &amp; Execution
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Run or cancel queued operations
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('tasks')}
                className="text-xs font-medium text-nova-accent-text hover:text-nova-accent-soft whitespace-nowrap shrink-0 min-h-[36px] px-2"
              >
                Full Queue
              </button>
            </div>

            <div className="divide-y divide-nova-border flex-1">
              {workspace.tasks.slice(0, 4).map((task) => {
                const agent = getAgentDef(task.agentId);
                const isRunning = runningTaskIds.includes(task.id);
                const statusColor = isRunning
                  ? 'text-nova-accent-text'
                  : task.status === 'completed'
                    ? 'text-[#4ADE80]'
                    : task.status === 'failed'
                      ? 'text-[#F87171]'
                      : task.status === 'cancelled'
                        ? 'text-[#FBBF24]'
                        : 'text-[#94A3B8]';

                const routeLabel =
                  task.routedBy === 'central-brain'
                    ? 'Central Brain'
                    : task.routedBy === 'automation'
                      ? 'Automation'
                      : task.routedBy === 'manager-auto'
                        ? 'Manager Routed'
                        : 'Direct';

                return (
                  <div key={task.id} className="px-5 py-4 space-y-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white leading-snug">
                        {task.title}
                      </div>
                      <div className="text-xs text-[#94A3B8] mt-1 flex flex-wrap items-center gap-1.5">
                        <span>{agent.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{task.priority}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`capitalize font-medium ${statusColor}`}>
                          {isRunning ? 'Running' : task.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#64748B] font-mono tabular-nums">
                        {routeLabel} · {task.executionCount} runs
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {(isRunning ||
                          task.status === 'pending' ||
                          task.status === 'running') && (
                          <button
                            type="button"
                            onClick={() => cancelTask(task.id)}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#1A0E16] border border-[#DC2626]/40 text-xs font-medium text-[#FCA5A5] inline-flex items-center gap-1"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Cancel</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleTaskManualComplete(task.id)}
                          className="min-h-[36px] px-2.5 rounded-lg bg-nova-bg hover:bg-nova-elevated border border-nova-border text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>
                            {task.status === 'completed' ? 'Reopen' : 'Done'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={isRunning}
                          onClick={() => void executeTask(task.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-60 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>{isRunning ? 'Running...' : 'Run Now'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {workspace.tasks.length === 0 && (
                <div className="p-6 text-center space-y-2">
                  <p className="text-sm text-[#94A3B8]">No tasks queued yet.</p>
                  <button
                    type="button"
                    onClick={() => setActiveNav('tasks')}
                    className="text-xs font-medium text-nova-accent-text hover:underline"
                  >
                    Create your first task
                  </button>
                </div>
              )}
            </div>

            {/* Real Execution Snapshot Footer */}
            <div className="px-5 py-3.5 bg-nova-bg/70 border-t border-nova-border">
              {recentExecutions.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[#64748B]">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>No task runs dispatched yet in this session.</span>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span className="flex items-center gap-1.5 truncate">
                    {recentExecutions[0].status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] shrink-0" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 text-[#F87171] shrink-0" />
                    )}
                    <span className="truncate">
                      Last run: {recentExecutions[0].taskTitle}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-[#64748B] shrink-0 ml-2">
                    {recentExecutions[0].latencyMs} ms
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Recent Project History Panel */}
          <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
            <div className="px-5 py-4 border-b border-nova-border flex items-center justify-between gap-4">
              <h3 className="font-display text-base font-semibold text-white">
                Recent Project History
              </h3>
              <button
                type="button"
                onClick={() => setActiveNav('memory')}
                className="text-xs font-medium text-nova-accent-text hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Memory Archive</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="divide-y divide-nova-border">
              {workspace.projectHistory.length === 0 ? (
                <div className="p-5 text-xs text-[#64748B]">
                  Brain orchestrations and completed Automation workflows appear
                  here automatically.
                </div>
              ) : (
                workspace.projectHistory.slice(0, 3).map((entry) => (
                  <div key={entry.id} className="px-5 py-3.5 space-y-1">
                    <div className="text-xs flex items-center justify-between gap-2 text-[#94A3B8]">
                      <span
                        className={`capitalize font-medium ${
                          entry.outcome === 'completed'
                            ? 'text-[#4ADE80]'
                            : entry.outcome === 'cancelled'
                              ? 'text-[#FBBF24]'
                              : 'text-[#F87171]'
                        }`}
                      >
                        {entry.outcome}
                      </span>
                      <span className="font-mono tabular-nums text-[#64748B]">
                        {new Date(entry.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-white truncate">
                      {entry.title}
                    </div>
                    <p className="text-xs text-[#94A3B8] line-clamp-1">
                      {entry.summary}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
