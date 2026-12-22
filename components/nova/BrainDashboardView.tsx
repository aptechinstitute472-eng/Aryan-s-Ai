'use client';

import React, {useEffect, useMemo, useState} from 'react';
import Markdown from 'react-markdown';
import {
  AlertCircle,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Loader2,
  MessageSquareShare,
  Play,
  RotateCcw,
  ShieldAlert,
  Square,
  Trash2,
} from 'lucide-react';
import {AgentIcon} from './AgentIcon';
import {useNovaWorkspace} from './NovaWorkspaceContext';

const BRAIN_STARTERS = [
  {
    label: 'Full-Stack Security Audit',
    objective:
      'Research Next.js API security best practices, design an authentication and secret-isolation audit checklist for Aryans.AgenTs, and write a concise security SOP for Aryan.AgenTs.',
  },
  {
    label: 'Mobile Dashboard Architecture',
    objective:
      'Design a responsive Android mobile UX specification for multi-agent task monitoring, then create a phased implementation roadmap and TypeScript interface blueprint.',
  },
  {
    label: 'Automation Pipeline Spec',
    objective:
      'Analyze failure modes in webhook task queues, design an idempotent retry automation workflow, and write clear operational runbook documentation.',
  },
];

export function BrainDashboardView() {
  const {
    workspace,
    serverHealth,
    allAgents,
    getAgentDef,
    isBrainPlanning,
    isBrainRunning,
    activeBrainRunId,
    planWithCentralBrain,
    executeBrainRun,
    reassignBrainStepAgent,
    cancelBrainRun,
    deleteBrainRun,
    updateAgentConfig,
    setActiveNav,
  } = useNovaWorkspace();

  const [objective, setObjective] = useState(() => {
    if (typeof window === 'undefined') return '';
    return window.sessionStorage.getItem('nova_brain_prefill') ?? '';
  });
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [copiedFinalId, setCopiedFinalId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('nova_brain_prefill');
    }
  }, []);

  const approvedMemoryCount = useMemo(
    () => workspace.memories.filter((m) => m.approved).length,
    [workspace.memories],
  );
  const pendingMemoryCount = useMemo(
    () => workspace.memories.filter((m) => !m.approved).length,
    [workspace.memories],
  );
  const completedTasksCount = useMemo(
    () => workspace.tasks.filter((t) => t.status === 'completed').length,
    [workspace.tasks],
  );
  const pendingTasksCount = useMemo(
    () =>
      workspace.tasks.filter(
        (t) => t.status === 'pending' || t.status === 'running',
      ).length,
    [workspace.tasks],
  );

  const selectedRun = useMemo(
    () =>
      workspace.brainRuns.find((r) => r.id === selectedRunId) ??
      workspace.brainRuns[0] ??
      null,
    [workspace.brainRuns, selectedRunId],
  );

  const hasRecoverableSteps = useMemo(() => {
    if (!selectedRun) return false;
    const hasCompleted = selectedRun.steps.some((s) => s.status === 'completed');
    const hasIncomplete = selectedRun.steps.some(
      (s) => s.status !== 'completed',
    );
    return (
      (selectedRun.status === 'failed' || selectedRun.status === 'cancelled') &&
      hasCompleted &&
      hasIncomplete
    );
  }, [selectedRun]);

  const handlePlan = async (autoExecute: boolean) => {
    const trimmed = objective.trim();
    if (!trimmed || isBrainPlanning || isBrainRunning) return;
    setPlanError(null);
    try {
      const created = await planWithCentralBrain(trimmed);
      setSelectedRunId(created.id);
      setObjective('');
      if (autoExecute) {
        await executeBrainRun(created.id);
      }
    } catch (err) {
      setPlanError(
        err instanceof Error
          ? err.message
          : 'Failed to plan objective with Aryans.AgenTs Central Brain.',
      );
    }
  };

  const handleCopyFinal = async (runId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFinalId(runId);
      setTimeout(() => setCopiedFinalId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Aryans.AgenTs Central Brain
          </h2>
          <p className="text-sm text-[#94A3B8] mt-1">
            Deconstructs complex instructions into coordinated specialist steps,
            tracks structured agent-to-agent communication, supports step recovery,
            and consolidates final results via Manager Agent.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveNav('memory')}
          className="min-h-[42px] px-4 rounded-xl bg-nova-surface hover:bg-nova-elevated border border-nova-border text-xs font-medium text-white inline-flex items-center gap-2 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Database className="h-4 w-4 text-nova-accent-text" />
          <span>Memory Center ({approvedMemoryCount} active)</span>
        </button>
      </div>

      {/* API Configuration Notice when unconfigured */}
      {serverHealth && !serverHealth.configured && (
        <section className="rounded-xl bg-nova-elevated border border-[#D97706]/40 px-4 py-3.5 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-[#FBBF24] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
            <span className="font-medium text-white">
              API Configuration Notice:
            </span>{' '}
            Task category detection and multi-step planning currently run free
            on local deterministic decomposer rules. Executing agent steps and
            Manager consolidation require free-tier{' '}
            <span className="font-mono text-xs">GEMINI_API_KEY</span> in{' '}
            <span className="font-mono text-xs">Settings &gt; Secrets</span>.
          </div>
        </section>
      )}

      {/* Central Brain Objective Input Card */}
      <section className="rounded-2xl bg-nova-surface border border-nova-border p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span className="font-medium text-white flex items-center gap-2">
            <Brain className="h-4 w-4 text-nova-accent-text" />
            <span>Orchestration Planner</span>
          </span>
          <span className="tabular-nums">
            Context: {approvedMemoryCount} approved memories ·{' '}
            {completedTasksCount} completed / {pendingTasksCount} pending tasks
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handlePlan(true);
          }}
          className="space-y-3"
        >
          <textarea
            rows={3}
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="Describe a multi-step goal or complex instruction for Aryans.AgenTs Central Brain to analyze, break down, and coordinate across specialist units..."
            className="w-full p-4 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {BRAIN_STARTERS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setObjective(s.objective)}
                  className="min-h-[34px] px-3 rounded-lg bg-nova-bg hover:bg-nova-elevated border border-nova-border text-xs text-[#CBD5E1] transition-colors whitespace-nowrap"
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!objective.trim() || isBrainPlanning || isBrainRunning}
                onClick={() => void handlePlan(false)}
                className="min-h-[44px] px-4 rounded-xl bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                {isBrainPlanning ? (
                  <Loader2 className="h-4 w-4 animate-spin text-nova-accent-text" />
                ) : (
                  <Brain className="h-4 w-4 text-nova-accent-text" />
                )}
                <span>{isBrainPlanning ? 'Planning...' : 'Plan Steps Only'}</span>
              </button>

              <button
                type="submit"
                disabled={!objective.trim() || isBrainPlanning || isBrainRunning}
                className="min-h-[44px] px-5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                {isBrainRunning || isBrainPlanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                <span>Plan &amp; Coordinate</span>
              </button>
            </div>
          </div>
        </form>

        {planError && (
          <div className="rounded-xl bg-[#1A0E16] border border-[#DC2626]/40 px-4 py-3 flex items-start gap-2.5 text-xs text-[#FCA5A5]">
            <AlertCircle className="h-4 w-4 text-[#F87171] shrink-0 mt-0.5" />
            <span>{planError}</span>
          </div>
        )}

        {pendingMemoryCount > 0 && (
          <div className="rounded-xl bg-nova-bg border border-nova-border px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#CBD5E1]">
            <span>
              Central Brain proposed {pendingMemoryCount} project memor
              {pendingMemoryCount === 1 ? 'y' : 'ies'} awaiting your approval.
            </span>
            <button
              type="button"
              onClick={() => setActiveNav('memory')}
              className="text-nova-accent-text hover:underline whitespace-nowrap shrink-0 font-medium"
            >
              Review in Memory Center
            </button>
          </div>
        )}
      </section>

      {/* Orchestration Workspace */}
      {workspace.brainRuns.length === 0 ? (
        <section className="rounded-2xl bg-nova-surface border border-nova-border p-8 text-center space-y-2">
          <Brain className="h-7 w-7 text-nova-accent-text mx-auto" />
          <div className="text-base font-medium text-white">
            No Brain orchestration runs yet
          </div>
          <p className="text-xs sm:text-sm text-[#94A3B8] max-w-lg mx-auto leading-relaxed">
            Enter an objective above or pick a starter prompt to see how NOVA
            Central Brain identifies categories, breaks down steps, coordinates
            agents, and delivers a consolidated final answer.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Run History List */}
          <aside className="lg:col-span-4 rounded-2xl bg-nova-surface border border-nova-border overflow-hidden self-start">
            <div className="px-4 py-3.5 border-b border-nova-border flex items-center justify-between">
              <span className="font-display text-sm font-semibold text-white">
                Orchestration Runs ({workspace.brainRuns.length})
              </span>
            </div>
            <div className="divide-y divide-nova-border max-h-[520px] overflow-y-auto">
              {workspace.brainRuns.map((run) => {
                const isSelected = selectedRun?.id === run.id;
                const statusColor =
                  run.status === 'completed'
                    ? 'text-[#4ADE80]'
                    : run.status === 'failed'
                      ? 'text-[#F87171]'
                      : run.status === 'cancelled'
                        ? 'text-[#FBBF24]'
                        : 'text-nova-accent-text';

                return (
                  <div
                    key={run.id}
                    className={`p-4 flex items-start justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-nova-elevated' : 'hover:bg-nova-elevated/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedRunId(run.id)}
                      className="flex-1 text-left min-w-0 space-y-1"
                    >
                      <div className="text-sm font-medium text-white line-clamp-2">
                        {run.objective}
                      </div>
                      <div className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-1.5">
                        <span className={`capitalize font-medium ${statusColor}`}>
                          {run.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {run.steps.length} steps
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(run.startedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label="Delete orchestration run"
                      onClick={() => deleteBrainRun(run.id)}
                      className="min-h-[36px] min-w-[36px] rounded-lg text-[#64748B] hover:text-[#F87171] flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right: Active Selected Run Detail */}
          {selectedRun && (
            <section className="lg:col-span-8 space-y-5">
              {/* Understanding & Controls Card */}
              <div className="rounded-2xl bg-nova-surface border border-nova-border p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-2">
                      <span className="text-nova-accent-text font-medium">
                        {selectedRun.planMode === 'gemini-brain'
                          ? 'Gemini Central Brain'
                          : 'Free Deterministic Decomposer'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedRun.categories.join(' · ')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-medium text-white">
                        {selectedRun.status}
                      </span>
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-white">
                      {selectedRun.objective}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isBrainRunning && activeBrainRunId === selectedRun.id ? (
                      <button
                        type="button"
                        onClick={() => cancelBrainRun(selectedRun.id)}
                        className="min-h-[40px] px-4 rounded-xl bg-[#1A0E16] hover:bg-[#2A1420] border border-[#DC2626]/40 text-xs font-medium text-[#FCA5A5] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Square className="h-3.5 w-3.5" />
                        <span>Cancel Run</span>
                      </button>
                    ) : (
                      <>
                        {hasRecoverableSteps && (
                          <button
                            type="button"
                            disabled={isBrainRunning}
                            onClick={() =>
                              void executeBrainRun(selectedRun.id, {
                                resumeFromFailed: true,
                              })
                            }
                            className="min-h-[40px] px-4 rounded-xl bg-nova-secondary hover:opacity-90 disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Resume Failed Step</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBrainRunning}
                          onClick={() => void executeBrainRun(selectedRun.id)}
                          className="min-h-[40px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>
                            {selectedRun.status === 'planned'
                              ? 'Execute Plan'
                              : 'Re-Run All'}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-nova-bg border border-nova-border p-4 space-y-2 text-xs sm:text-sm">
                  <div className="text-[#E2E8F0] leading-relaxed">
                    <span className="font-medium text-white">Understanding: </span>
                    {selectedRun.understanding}
                  </div>
                  <div className="text-[#94A3B8] leading-relaxed">
                    <span className="font-medium text-[#CBD5E1]">
                      Coordination:{' '}
                    </span>
                    {selectedRun.coordinationStrategy}
                  </div>
                </div>

                {selectedRun.errorMessage && (
                  <div className="rounded-xl bg-[#1A0E16] border border-[#DC2626]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm text-[#FCA5A5]">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="h-4 w-4 text-[#F87171] shrink-0 mt-0.5" />
                      <span>{selectedRun.errorMessage}</span>
                    </div>
                    {!isBrainRunning && (
                      <button
                        type="button"
                        onClick={() =>
                          void executeBrainRun(selectedRun.id, {
                            resumeFromFailed: true,
                          })
                        }
                        className="text-xs font-medium text-white bg-nova-accent hover:bg-nova-accent-hover px-3 py-1.5 rounded-lg whitespace-nowrap self-start sm:self-auto"
                      >
                        Retry Incomplete Steps
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Coordinated Step Breakdown */}
              <div className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
                <div className="px-5 py-4 border-b border-nova-border flex items-center justify-between">
                  <div>
                    <h4 className="font-display text-sm sm:text-base font-semibold text-white">
                      Decomposed Execution Steps ({selectedRun.steps.length})
                    </h4>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Reassign agents on pending or failed steps anytime before
                      resuming execution
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-nova-border">
                  {selectedRun.steps.map((step) => {
                    const agent = getAgentDef(step.agentId);
                    const agentCfg = workspace.agentConfigs[step.agentId];
                    const isAgentPaused = agentCfg && !agentCfg.enabled;
                    const canReassign =
                      !isBrainRunning &&
                      step.status !== 'completed' &&
                      step.status !== 'running';

                    const statusColor =
                      step.status === 'completed'
                        ? 'text-[#4ADE80]'
                        : step.status === 'running'
                          ? 'text-nova-accent-text'
                          : step.status === 'failed'
                            ? 'text-[#F87171]'
                            : step.status === 'cancelled'
                              ? 'text-[#FBBF24]'
                              : 'text-[#94A3B8]';

                    return (
                      <div key={step.id} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <AgentIcon
                              icon={agent.icon}
                              accent={agent.accent}
                              size="sm"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="text-sm font-medium text-white">
                                {step.stepNumber}. {step.title}
                              </div>
                              <div className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-2">
                                {canReassign ? (
                                  <select
                                    aria-label={`Assign agent for step ${step.stepNumber}`}
                                    value={step.agentId}
                                    onChange={(e) =>
                                      reassignBrainStepAgent(
                                        selectedRun.id,
                                        step.id,
                                        e.target.value,
                                      )
                                    }
                                    className="min-h-[30px] px-2 rounded-lg bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                                  >
                                    {allAgents.map((a) => (
                                      <option key={a.id} value={a.id}>
                                        {a.name}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className="text-[#CBD5E1]">
                                    {agent.name}
                                  </span>
                                )}
                                <span aria-hidden="true">·</span>
                                <span>{step.category}</span>
                                {step.dependsOnStep && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>After Step {step.dependsOnStep}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 text-xs font-medium shrink-0">
                            {step.status === 'running' && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-nova-accent-text" />
                            )}
                            {step.status === 'completed' && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#4ADE80]" />
                            )}
                            {step.status === 'failed' && (
                              <AlertCircle className="h-3.5 w-3.5 text-[#F87171]" />
                            )}
                            <span className={`capitalize ${statusColor}`}>
                              {step.status}
                            </span>
                            {typeof step.latencyMs === 'number' && (
                              <span className="font-mono tabular-nums text-[#64748B]">
                                · {step.latencyMs} ms
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-[#94A3B8] leading-relaxed">
                          {step.instructions}
                        </p>

                        {step.errorMessage && (
                          <div className="rounded-xl bg-[#1A0E16] border border-[#DC2626]/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#FCA5A5]">
                            <span>{step.errorMessage}</span>
                            {isAgentPaused && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateAgentConfig(step.agentId, {
                                    enabled: true,
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-nova-accent text-white font-medium whitespace-nowrap"
                              >
                                Enable {agent.shortName}
                              </button>
                            )}
                          </div>
                        )}

                        {step.output && (
                          <div className="rounded-xl bg-nova-bg border border-nova-border p-4 prose prose-invert prose-sm max-w-none prose-pre:bg-nova-surface prose-pre:border prose-pre:border-nova-border">
                            <Markdown>{step.output}</Markdown>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Structured Agent-to-Agent Communication Log */}
              <div className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
                <div className="px-5 py-4 border-b border-nova-border flex items-center gap-2.5">
                  <MessageSquareShare className="h-4 w-4 text-nova-secondary-text" />
                  <div>
                    <h4 className="font-display text-sm sm:text-base font-semibold text-white">
                      Structured Agent Communication Log (
                      {selectedRun.communications.length})
                    </h4>
                    <p className="text-xs text-[#94A3B8]">
                      Delegation, specialist handoffs, and results returned to
                      Manager Agent
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-nova-border max-h-80 overflow-y-auto">
                  {selectedRun.communications.map((comm) => {
                    const fromAgent = getAgentDef(comm.fromAgentId);
                    const toAgent = getAgentDef(comm.toAgentId);
                    return (
                      <div key={comm.id} className="px-5 py-3.5 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 font-medium text-white">
                            <span>{fromAgent.shortName}</span>
                            <ArrowRight className="h-3 w-3 text-[#64748B]" />
                            <span>{toAgent.shortName}</span>
                            <span aria-hidden="true" className="text-[#64748B]">
                              ·
                            </span>
                            <span className="capitalize text-nova-secondary-text">
                              {comm.messageType}
                            </span>
                          </div>
                          <span className="font-mono tabular-nums text-[#64748B]">
                            {new Date(comm.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                        </div>
                        <div className="text-xs text-[#CBD5E1]">
                          {comm.summary}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Consolidated Final Response */}
              {selectedRun.status === 'consolidating' && (
                <div className="rounded-2xl bg-nova-surface border border-nova-accent/40 p-5 flex items-center gap-3 text-sm text-[#E2E8F0]">
                  <Loader2 className="h-4 w-4 animate-spin text-nova-accent-text shrink-0" />
                  <span>
                    Manager Agent is synthesizing all specialist reports into a
                    consolidated final response...
                  </span>
                </div>
              )}

              {selectedRun.consolidatedOutput && (
                <div className="rounded-2xl bg-nova-surface border border-nova-accent/40 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-nova-border">
                    <div>
                      <h4 className="font-display text-base font-semibold text-white">
                        Consolidated Final Response
                      </h4>
                      <p className="text-xs text-[#94A3B8]">
                        Synthesized by Manager Agent
                        {selectedRun.totalLatencyMs
                          ? ` · ${selectedRun.totalLatencyMs} ms total`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyFinal(
                          selectedRun.id,
                          selectedRun.consolidatedOutput!,
                        )
                      }
                      className="min-h-[38px] px-3 rounded-lg bg-nova-bg hover:bg-nova-elevated border border-nova-border text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedFinalId === selectedRun.id ? (
                        <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedFinalId === selectedRun.id ? 'Copied' : 'Copy'}
                      </span>
                    </button>
                  </div>

                  <div className="prose prose-invert prose-sm max-w-none prose-pre:bg-nova-bg prose-pre:border prose-pre:border-nova-border">
                    <Markdown>{selectedRun.consolidatedOutput}</Markdown>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
