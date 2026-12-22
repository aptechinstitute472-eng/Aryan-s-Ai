'use client';

import React, {useMemo, useState} from 'react';
import Markdown from 'react-markdown';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  GitBranch,
  Layers,
  Loader2,
  MessageSquareCode,
  Play,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  buildFinalMissionReport,
  computeExecutionWaves,
  type MissionExecutionRun,
  type MissionSubtask,
} from '@/lib/nova/engine';
import {AgentIcon} from './AgentIcon';
import {useNovaWorkspace} from './NovaWorkspaceContext';

type MissionTab = 'dag' | 'comms' | 'verify' | 'report';

const SAMPLE_MISSIONS = [
  {
    label: 'Parallel Audit & Docs',
    objective:
      'Research modern edge API rate limiting patterns, build a TypeScript token-bucket middleware specification, perform a security threat review, and document deployment runbooks in parallel where possible.',
  },
  {
    label: 'Approval Gate Demo',
    objective:
      'Audit our backend API auth configuration, prepare migration scripts, and deploy to production with zero downtime.',
  },
  {
    label: 'UI + Content Launch',
    objective:
      'Design a mobile-first telemetry dashboard spec and write launch release notes for Aryans.AgenTs v0.1.0.',
  },
];

function formatDuration(ms?: number): string {
  if (ms === undefined || ms <= 0) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function statusColorClass(status: string): string {
  switch (status) {
    case 'completed':
    case 'passed':
      return 'text-[#4ADE80] border-[#4ADE80]/30 bg-[#4ADE80]/10';
    case 'running':
    case 'verifying':
    case 'replanning':
      return 'text-nova-accent-text border-nova-accent/40 bg-nova-accent/10';
    case 'awaiting_approval':
    case 'partial':
    case 'needs_replan':
      return 'text-[#FBBF24] border-[#FBBF24]/30 bg-[#FBBF24]/10';
    case 'failed':
    case 'blocked':
    case 'cancelled':
      return 'text-[#F87171] border-[#F87171]/30 bg-[#F87171]/10';
    default:
      return 'text-[#94A3B8] border-nova-border bg-nova-bg';
  }
}

export function MissionControlView() {
  const {
    missions,
    activeMissionId,
    isMissionRunning,
    serverHealth,
    activeAgentIds,
    getAgentDef,
    launchAutonomousMission,
    approveMissionSubtask,
    rejectMissionSubtask,
    cancelMission,
    deleteMission,
    refreshHealth,
  } = useNovaWorkspace();

  const [objective, setObjective] = useState('');
  const [concurrencyLimit, setConcurrencyLimit] = useState<number>(2);
  const [maxCallsBudget, setMaxCallsBudget] = useState<number>(16);
  const [enforceApprovalGates, setEnforceApprovalGates] = useState(true);
  const [enableVerification, setEnableVerification] = useState(true);
  const [enableAutoReplan, setEnableAutoReplan] = useState(true);
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(
    null,
  );
  const [activeTab, setActiveTab] = useState<MissionTab>('dag');
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  const currentMission: MissionExecutionRun | null = useMemo(() => {
    if (missions.length === 0) return null;
    if (selectedMissionId) {
      const found = missions.find((m) => m.executionId === selectedMissionId);
      if (found) return found;
    }
    if (activeMissionId) {
      const running = missions.find((m) => m.executionId === activeMissionId);
      if (running) return running;
    }
    return missions[0] ?? null;
  }, [missions, selectedMissionId, activeMissionId]);

  const executionWaves = useMemo(() => {
    if (!currentMission) return [];
    return computeExecutionWaves(currentMission.subtasks);
  }, [currentMission]);

  const reportMarkdown = useMemo(() => {
    if (!currentMission) return '';
    if (currentMission.finalReport?.markdownReport) {
      return currentMission.finalReport.markdownReport;
    }
    if (
      currentMission.status === 'completed' ||
      currentMission.status === 'partial' ||
      currentMission.status === 'failed'
    ) {
      return buildFinalMissionReport({
        executionId: currentMission.executionId,
        correlationId: currentMission.correlationId,
        objective: currentMission.objective,
        status: currentMission.status,
        startedAt: currentMission.startedAt,
        completedAt:
          currentMission.completedAt ?? new Date().toISOString(),
        subtasks: currentMission.subtasks,
        registry: [],
        conflicts: currentMission.conflicts,
        verificationReport: currentMission.verificationReport,
        resourceUsage: currentMission.resourceUsage,
        replanCount: currentMission.replanCount,
        deliverables: currentMission.consolidatedOutput ?? '',
      }).markdownReport;
    }
    return '';
  }, [currentMission]);

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = objective.trim();
    if (!clean || isMissionRunning) return;
    setLaunchError(null);
    setActiveTab('dag');
    try {
      const result = await launchAutonomousMission({
        objective: clean,
        concurrencyLimit,
        enforceApprovalGates,
        enableVerification,
        enableAutoReplan,
        maxCallsBudget,
      });
      setSelectedMissionId(result.executionId);
      void refreshHealth();
    } catch (err) {
      setLaunchError(
        err instanceof Error
          ? err.message
          : 'Failed to start autonomous mission.',
      );
    }
  };

  const handleCopyMarkdown = async () => {
    if (!reportMarkdown) return;
    try {
      await navigator.clipboard.writeText(reportMarkdown);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // Clipboard blocked in some restricted iframes
    }
  };

  const handleDownloadMarkdown = () => {
    if (!reportMarkdown || !currentMission) return;
    const blob = new Blob([reportMarkdown], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nova-mission-${currentMission.executionId}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const renderSubtaskCard = (subtask: MissionSubtask) => {
    const agent = getAgentDef(subtask.agentId);
    const isAwaitingApproval = subtask.status === 'awaiting_approval';

    return (
      <div
        key={subtask.id}
        className="rounded-xl bg-nova-bg border border-nova-border p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <AgentIcon icon={agent.icon} accent={agent.accent} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A3B8]">
                <span className="font-mono text-white font-semibold tabular-nums">
                  Step #{subtask.stepNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-nova-accent-text font-medium">
                  {agent.name}
                </span>
                {subtask.usedFallbackAgent && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#FBBF24]">Fallback Unit</span>
                  </>
                )}
              </div>
              <h4 className="text-sm font-semibold text-white mt-0.5 break-words">
                {subtask.title}
              </h4>
            </div>
          </div>

          <span
            className={`px-2 py-0.5 rounded-md border text-[11px] font-mono uppercase whitespace-nowrap ${statusColorClass(
              subtask.status,
            )}`}
          >
            {subtask.status.replace('_', ' ')}
          </span>
        </div>

        <p className="text-xs text-[#94A3B8] leading-relaxed">
          {subtask.objective}
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#64748B] tabular-nums">
          <span>
            Depends:{' '}
            {subtask.dependsOn.length > 0
              ? subtask.dependsOn.map((d) => `#${d}`).join(', ')
              : 'Independent (Parallel Ready)'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Retries: {subtask.retryCount}/{subtask.maxRetries}</span>
          {subtask.latencyMs !== undefined && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatDuration(subtask.latencyMs)}</span>
            </>
          )}
          {subtask.modelUsed && (
            <>
              <span aria-hidden="true">·</span>
              <span>{subtask.modelUsed}</span>
            </>
          )}
        </div>

        {isAwaitingApproval && currentMission && (
          <div className="rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3 space-y-2.5">
            <div className="flex items-start gap-2 text-xs text-[#FDE68A]">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#FBBF24]" />
              <div>
                <div className="font-semibold text-white">
                  Approval Gate Triggered
                </div>
                <p className="mt-0.5">
                  {subtask.sensitiveReason ??
                    'Sensitive action requires your explicit approval before execution.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isMissionRunning}
                onClick={() =>
                  void approveMissionSubtask(
                    currentMission.executionId,
                    subtask.id,
                  )
                }
                className="min-h-[44px] px-3.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Approve & Resume</span>
              </button>
              <button
                type="button"
                disabled={isMissionRunning}
                onClick={() =>
                  rejectMissionSubtask(currentMission.executionId, subtask.id)
                }
                className="min-h-[44px] px-3.5 rounded-lg bg-nova-elevated hover:bg-[#DC2626]/20 border border-[#F87171]/40 text-[#FCA5A5] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Reject Action</span>
              </button>
            </div>
          </div>
        )}

        {subtask.errorMessage && !isAwaitingApproval && (
          <div className="rounded-lg border border-[#F87171]/30 bg-[#F87171]/10 px-3 py-2 text-xs text-[#FCA5A5]">
            {subtask.errorMessage}
          </div>
        )}

        {subtask.output && (
          <div className="rounded-lg bg-nova-surface border border-nova-border p-3 text-xs text-[#E2E8F0] max-h-44 overflow-y-auto whitespace-pre-wrap leading-relaxed">
            {subtask.output}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Mission Control Launcher */}
      <section className="rounded-2xl robotic-chassis p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-nova-accent-text">
              <Radar className="h-4 w-4" />
              <span>AUTONOMOUS MULTI-AGENT ENGINE · 20 MODULES</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
              Mission Control & Collaboration
            </h2>
            <p className="text-xs sm:text-sm text-[#94A3B8] max-w-2xl">
              Launch multi-agent missions with automatic DAG planning, bounded
              parallel execution, cross-agent handoffs, conflict detection,
              approval gates, and verified deliverables.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8] shrink-0">
            <span
              className={`h-2 w-2 rounded-full ${
                serverHealth?.configured ? 'bg-[#4ADE80]' : 'bg-[#FBBF24]'
              }`}
            />
            <span>
              {serverHealth?.configured
                ? `Live AI (${serverHealth.model})`
                : 'GEMINI_API_KEY Missing'}
            </span>
          </div>
        </div>

        {!serverHealth?.configured && (
          <div className="rounded-xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-4 py-3 text-xs text-[#FDE68A] flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#FBBF24]" />
            <span>
              Live agent execution requires <code className="font-mono">GEMINI_API_KEY</code> on the
              server. Planning and verification schemas will fall back to local
              deterministic logic, while live model step calls will report an explicit error rather than fabricating results.
            </span>
          </div>
        )}

        <form onSubmit={handleLaunch} className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="mission-objective-input"
              className="text-xs font-medium text-[#CBD5E1] block"
            >
              Mission Objective
            </label>
            <textarea
              id="mission-objective-input"
              rows={3}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Describe a complex multi-domain objective (e.g., Research, Architect Code, Security Audit, Documentation)..."
              className="w-full px-3.5 py-3 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
            />
            <div className="flex flex-wrap gap-2">
              {SAMPLE_MISSIONS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setObjective(sample.objective)}
                  className="min-h-[36px] px-3 rounded-lg bg-nova-bg hover:bg-nova-elevated border border-nova-border text-xs text-[#CBD5E1] transition-colors whitespace-nowrap"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="rounded-xl bg-nova-bg border border-nova-border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-[#94A3B8]">Concurrency</span>
              <select
                value={concurrencyLimit}
                onChange={(e) => setConcurrencyLimit(Number(e.target.value))}
                className="bg-nova-elevated border border-nova-border rounded-lg px-2.5 py-1.5 text-white font-mono"
              >
                <option value={1}>1 (Serial)</option>
                <option value={2}>2 Parallel</option>
                <option value={3}>3 Parallel</option>
              </select>
            </label>

            <label className="rounded-xl bg-nova-bg border border-nova-border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-[#94A3B8]">Call Budget</span>
              <select
                value={maxCallsBudget}
                onChange={(e) => setMaxCallsBudget(Number(e.target.value))}
                className="bg-nova-elevated border border-nova-border rounded-lg px-2.5 py-1.5 text-white font-mono"
              >
                <option value={8}>8 calls</option>
                <option value={16}>16 calls</option>
                <option value={24}>24 calls</option>
              </select>
            </label>

            <label className="rounded-xl bg-nova-bg border border-nova-border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs cursor-pointer min-h-[44px]">
              <span className="text-[#CBD5E1]">Approval Gates</span>
              <input
                type="checkbox"
                checked={enforceApprovalGates}
                onChange={(e) => setEnforceApprovalGates(e.target.checked)}
                className="h-4 w-4 accent-nova-accent"
              />
            </label>

            <label className="rounded-xl bg-nova-bg border border-nova-border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs cursor-pointer min-h-[44px]">
              <span className="text-[#CBD5E1]">Verify & Replan</span>
              <input
                type="checkbox"
                checked={enableVerification}
                onChange={(e) => {
                  setEnableVerification(e.target.checked);
                  setEnableAutoReplan(e.target.checked);
                }}
                className="h-4 w-4 accent-nova-accent"
              />
            </label>
          </div>

          {launchError && (
            <div className="rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
              {launchError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={!objective.trim() || isMissionRunning}
              className="min-h-[44px] px-5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              {isMissionRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              <span>
                {isMissionRunning
                  ? 'Mission Executing...'
                  : 'Launch Autonomous Mission'}
              </span>
            </button>

            {isMissionRunning && activeMissionId && (
              <button
                type="button"
                onClick={() => cancelMission(activeMissionId)}
                className="min-h-[44px] px-4 rounded-xl bg-nova-elevated hover:bg-[#DC2626]/20 border border-[#F87171]/40 text-[#FCA5A5] text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Square className="h-4 w-4" />
                <span>Cancel Mission</span>
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Active / Saved Mission Inspector */}
      {missions.length === 0 ? (
        <section className="rounded-2xl robotic-panel p-8 text-center space-y-2">
          <div className="text-sm font-medium text-white">
            No autonomous missions recorded yet
          </div>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Enter a multi-domain objective above to visualize live parallel
            execution waves, agent handoffs, verification checks, and Mission
            Reports.
          </p>
        </section>
      ) : (
        currentMission && (
          <div className="space-y-5">
            {/* Mission History Picker & Telemetry Strip */}
            <section className="rounded-2xl robotic-panel p-4 sm:p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <label
                    htmlFor="mission-history-select"
                    className="sr-only"
                  >
                    Select Mission Run
                  </label>
                  <select
                    id="mission-history-select"
                    value={currentMission.executionId}
                    onChange={(e) => setSelectedMissionId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                  >
                    {missions.map((m) => (
                      <option key={m.executionId} value={m.executionId}>
                        [{m.status.toUpperCase()}] {m.objective.slice(0, 70)} (
                        {m.executionId})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-xs font-mono uppercase whitespace-nowrap ${statusColorClass(
                      currentMission.status,
                    )}`}
                  >
                    {currentMission.status.replace('_', ' ')}
                  </span>
                  <button
                    type="button"
                    aria-label="Delete selected mission"
                    onClick={() => {
                      deleteMission(currentMission.executionId);
                      setSelectedMissionId(null);
                    }}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-nova-bg hover:bg-[#DC2626]/20 border border-nova-border text-[#94A3B8] hover:text-[#FCA5A5] flex items-center justify-center"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Clean unboxed telemetry strip */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#94A3B8] tabular-nums border-t border-nova-border pt-3">
                <span className="font-mono text-white">
                  ID: {currentMission.executionId}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">
                  Plan: {currentMission.planMode}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Calls:{' '}
                  <strong className="text-white font-mono">
                    {currentMission.resourceUsage.totalCalls}/
                    {currentMission.resourceUsage.maxCallsBudget}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Tokens Est:{' '}
                  <strong className="text-white font-mono">
                    {currentMission.resourceUsage.estimatedTokens}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Replans:{' '}
                  <strong className="text-white font-mono">
                    {currentMission.replanCount}
                  </strong>
                </span>
                {activeAgentIds.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#4ADE80] font-mono">
                      Active Units:{' '}
                      {activeAgentIds.map((id) => getAgentDef(id).shortName).join(', ')}
                    </span>
                  </>
                )}
              </div>

              {/* Sub-Navigation Tabs */}
              <div className="flex flex-wrap gap-2 pt-1">
                {(
                  [
                    {
                      id: 'dag',
                      label: `Dependency DAG (${currentMission.subtasks.length})`,
                      icon: GitBranch,
                    },
                    {
                      id: 'comms',
                      label: `Comms & Timeline (${currentMission.communications.length})`,
                      icon: MessageSquareCode,
                    },
                    {
                      id: 'verify',
                      label: `Compare & Verify (${currentMission.conflicts.length})`,
                      icon: ShieldCheck,
                    },
                    {
                      id: 'report',
                      label: 'Final Mission Report',
                      icon: FileText,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-nova-accent text-white border-nova-accent'
                          : 'bg-nova-bg text-[#94A3B8] border-nova-border hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Tab 1: Dependency DAG & Parallel Waves */}
            {activeTab === 'dag' && (
              <section className="space-y-4">
                {executionWaves.map((waveSubtasks, waveIdx) => (
                  <div
                    key={waveIdx}
                    className="rounded-2xl robotic-panel p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-mono text-nova-secondary-text">
                        <Layers className="h-4 w-4" />
                        <span>
                          EXECUTION WAVE #{waveIdx + 1} ·{' '}
                          {waveSubtasks.length > 1
                            ? `PARALLEL COHORT (${waveSubtasks.length} TASKS)`
                            : 'SEQUENTIAL STEP'}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#64748B] font-mono">
                        Concurrency cap: {currentMission.concurrencyLimit}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                      {waveSubtasks.map((st) => renderSubtaskCard(st))}
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Tab 2: Agent Communication Logs & Chronological Timeline */}
            {activeTab === 'comms' && (
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Communication Envelopes */}
                <div className="rounded-2xl robotic-panel p-4 sm:p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-white">
                    Agent-to-Agent Communication Protocol
                  </h3>
                  {currentMission.communications.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No inter-agent messages recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                      {currentMission.communications.map((msg) => (
                        <div
                          key={msg.id}
                          className="rounded-xl bg-nova-bg border border-nova-border p-3 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                            <span className="text-nova-accent-text">
                              {msg.fromAgentId} → {msg.toAgentId}
                            </span>
                            <span className="text-[#64748B]">
                              {msg.messageType} · hop {msg.hopCount}/
                              {msg.maxHops}
                            </span>
                          </div>
                          <div className="text-xs text-white font-medium">
                            {msg.summary}
                          </div>
                          {msg.payload && (
                            <div className="text-[11px] text-[#94A3B8] line-clamp-3 whitespace-pre-wrap">
                              {msg.payload}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Execution Timeline */}
                <div className="rounded-2xl robotic-panel p-4 sm:p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-white">
                    Execution Timeline & Recovery Events
                  </h3>
                  {currentMission.timeline.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      Timeline events will stream here during execution.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                      {currentMission.timeline.map((evt) => (
                        <div
                          key={evt.id}
                          className="rounded-xl bg-nova-bg border border-nova-border p-3 flex items-start gap-2.5"
                        >
                          <Clock className="h-3.5 w-3.5 text-nova-secondary-text shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#64748B]">
                              <span className="text-nova-secondary-text">
                                {evt.type}
                              </span>
                              <span>
                                {new Date(evt.timestamp).toLocaleTimeString()}
                              </span>
                            </div>
                            <div className="text-xs text-[#E2E8F0]">
                              {evt.message}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Tab 3: Result Comparison, Conflicts & Verification */}
            {activeTab === 'verify' && (
              <section className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Verification Score & Rubric */}
                  <div className="rounded-2xl robotic-panel p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
                        <span>Output Verification Rubric</span>
                      </h3>
                      {currentMission.verificationReport && (
                        <span
                          className={`px-2 py-0.5 rounded-md border text-xs font-mono tabular-nums ${statusColorClass(
                            currentMission.verificationReport.status,
                          )}`}
                        >
                          Score: {currentMission.verificationReport.score}/100
                        </span>
                      )}
                    </div>

                    {currentMission.verificationReport ? (
                      <div className="space-y-3 text-xs">
                        <p className="text-[#CBD5E1] leading-relaxed">
                          {currentMission.verificationReport.summary}
                        </p>
                        {currentMission.verificationReport.criteriaChecks
                          .length > 0 && (
                          <div className="space-y-1.5">
                            <div className="font-mono text-nova-secondary-text uppercase text-[11px]">
                              Verification Criteria
                            </div>
                            <div className="space-y-1.5">
                              {currentMission.verificationReport.criteriaChecks.map(
                                (item, idx) => (
                                  <div
                                    key={idx}
                                    className="rounded-lg bg-nova-bg border border-nova-border p-2.5 space-y-0.5"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-medium text-white">
                                        {item.criterion}
                                      </span>
                                      <span
                                        className={`font-mono text-[11px] ${
                                          item.passed
                                            ? 'text-[#4ADE80]'
                                            : 'text-[#FBBF24]'
                                        }`}
                                      >
                                        {item.passed ? 'PASS' : 'FLAG'}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-[#94A3B8]">
                                      {item.evidence}
                                    </div>
                                  </div>
                                ),
                              )}
                            </div>
                          </div>
                        )}
                        {currentMission.verificationReport.gaps.length > 0 && (
                          <div className="space-y-1">
                            <div className="font-mono text-[#FBBF24] uppercase text-[11px]">
                              Detected Gaps
                            </div>
                            <ul className="space-y-1 text-[#FDE68A] list-disc pl-4">
                              {currentMission.verificationReport.gaps.map(
                                (gap, idx) => (
                                  <li key={idx}>{gap}</li>
                                ),
                              )}
                            </ul>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[#64748B]">
                        Verification runs automatically once subtasks conclude.
                      </p>
                    )}
                  </div>

                  {/* Conflict Detection */}
                  <div className="rounded-2xl robotic-panel p-4 sm:p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <RefreshCw className="h-4 w-4 text-nova-accent-text" />
                      <span>Cross-Agent Conflict Detection</span>
                    </h3>

                    {currentMission.conflicts.length === 0 ? (
                      <div className="rounded-xl bg-nova-bg border border-nova-border p-4 text-xs text-[#94A3B8]">
                        No contradictory claims detected across collaborating
                        agent deliverables.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {currentMission.conflicts.map((conflict) => (
                          <div
                            key={conflict.id}
                            className="rounded-xl bg-nova-bg border border-[#FBBF24]/30 p-3 space-y-1.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                              <span className="text-[#FBBF24] uppercase">
                                {conflict.severity} conflict · {conflict.topic}
                              </span>
                              <span className="text-[#94A3B8]">
                                {conflict.agentsInvolved.join(' vs ')} · Steps{' '}
                                {conflict.subtaskNumbers.map((n) => `#${n}`).join(', ')}
                              </span>
                            </div>
                            <p className="text-white leading-relaxed">
                              {conflict.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Side-by-Side Result Comparison */}
                <div className="rounded-2xl robotic-panel p-4 sm:p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-white">
                    Side-by-Side Subtask Output Comparison
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {currentMission.subtasks
                      .filter((s) => Boolean(s.output))
                      .map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-xl bg-nova-bg border border-nova-border p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-white">
                              Step #{sub.stepNumber}: {sub.title}
                            </span>
                            <span className="font-mono text-nova-accent-text">
                              {getAgentDef(sub.agentId).shortName}
                            </span>
                          </div>
                          <div className="text-xs text-[#CBD5E1] max-h-60 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                            {sub.output}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </section>
            )}

            {/* Tab 4: Final Mission Report */}
            {activeTab === 'report' && (
              <section className="rounded-2xl robotic-panel p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nova-border pb-4">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      Final Mission Report
                    </h3>
                    <p className="text-xs text-[#94A3B8]">
                      Structured deliverable, agent contribution log, and
                      resource consumption ledger.
                    </p>
                  </div>
                  {reportMarkdown && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyMarkdown()}
                        className="min-h-[40px] px-3.5 rounded-xl bg-nova-bg hover:bg-nova-elevated border border-nova-border text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>
                          {copiedReport ? 'Copied' : 'Copy Markdown'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadMarkdown}
                        className="min-h-[40px] px-3.5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Export .md</span>
                      </button>
                    </div>
                  )}
                </div>

                {reportMarkdown ? (
                  <div className="markdown-body prose prose-invert max-w-none text-sm text-[#E2E8F0]">
                    <Markdown>{reportMarkdown}</Markdown>
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    Mission report is generated automatically upon completion or
                    termination.
                  </p>
                )}
              </section>
            )}
          </div>
        )
      )}
    </div>
  );
}
