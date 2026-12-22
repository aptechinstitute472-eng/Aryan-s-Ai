'use client';

import React, {useMemo} from 'react';
import {RefreshCw} from 'lucide-react';
import {INTEGRATION_BLUEPRINTS} from '@/lib/nova/agents';
import type {AgentId} from '@/lib/nova/types';
import {AgentIcon} from './AgentIcon';
import {AgentStatusBadge} from './AgentStatusBadge';
import {useNovaWorkspace} from './NovaWorkspaceContext';

interface AgentMetricsRow {
  agentId: AgentId;
  chatTurns: number;
  taskRuns: number;
  totalDispatches: number;
  avgLatencyMs: number | null;
  errorCount: number;
  lastActive: string | null;
}

export function MonitoringView() {
  const {
    workspace,
    allAgents,
    serverHealth,
    healthLoading,
    refreshHealth,
    agentStatuses,
    clearAgentError,
  } = useNovaWorkspace();

  const metricsByAgent = useMemo(() => {
    const map = {} as Record<string, AgentMetricsRow>;

    for (const agent of allAgents) {
      map[agent.id] = {
        agentId: agent.id,
        chatTurns: 0,
        taskRuns: 0,
        totalDispatches: 0,
        avgLatencyMs: null,
        errorCount: 0,
        lastActive: null,
      };
    }

    const latencies: Record<string, number[]> = {};
    for (const agent of allAgents) {
      latencies[agent.id] = [];
    }

    for (const thread of workspace.conversations) {
      for (const msg of thread.messages) {
        if (msg.role !== 'assistant') continue;
        const row = map[msg.agentId];
        if (!row) continue;
        row.chatTurns += 1;
        row.totalDispatches += 1;
        if (msg.status === 'error') row.errorCount += 1;
        if (typeof msg.latencyMs === 'number' && msg.latencyMs > 0) {
          latencies[msg.agentId].push(msg.latencyMs);
        }
        if (!row.lastActive || msg.timestamp > row.lastActive) {
          row.lastActive = msg.timestamp;
        }
      }
    }

    for (const exec of workspace.executions) {
      const row = map[exec.agentId];
      if (!row) continue;
      row.taskRuns += 1;
      row.totalDispatches += 1;
      if (exec.status === 'failed') row.errorCount += 1;
      if (exec.latencyMs > 0) {
        latencies[exec.agentId].push(exec.latencyMs);
      }
      if (!row.lastActive || exec.completedAt > row.lastActive) {
        row.lastActive = exec.completedAt;
      }
    }

    for (const agent of allAgents) {
      const vals = latencies[agent.id] ?? [];
      if (vals.length > 0) {
        map[agent.id].avgLatencyMs = Math.round(
          vals.reduce((sum, v) => sum + v, 0) / vals.length,
        );
      }
    }

    return map;
  }, [allAgents, workspace.conversations, workspace.executions]);

  const totals = useMemo(() => {
    const rows = Object.values(metricsByAgent);
    const totalDispatches = rows.reduce((s, r) => s + r.totalDispatches, 0);
    const totalErrors = rows.reduce((s, r) => s + r.errorCount, 0);
    const validLatencies = rows
      .map((r) => r.avgLatencyMs)
      .filter((v): v is number => v !== null);
    const avgLatency =
      validLatencies.length > 0
        ? Math.round(
            validLatencies.reduce((s, v) => s + v, 0) / validLatencies.length,
          )
        : null;

    const activeAgents = Object.values(agentStatuses).filter(
      (s) => s.status === 'Active',
    ).length;
    const errorAgents = Object.values(agentStatuses).filter(
      (s) => s.status === 'Error',
    ).length;

    return {totalDispatches, totalErrors, avgLatency, activeAgents, errorAgents};
  }, [metricsByAgent, agentStatuses]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Agent Monitoring &amp; System Architecture
          </h2>
          <p className="text-sm text-[#94A3B8] mt-1">
            Live Active / Idle / Error status, real execution telemetry, and
            clear identification of free resources vs API-configured features.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshHealth()}
          disabled={healthLoading}
          className="min-h-[42px] px-4 rounded-xl bg-nova-surface hover:bg-nova-elevated border border-nova-border text-xs font-medium text-white inline-flex items-center gap-2 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`}
          />
          <span>Check Server Health</span>
        </button>
      </div>

      {/* Real Telemetry Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl bg-nova-surface border border-nova-border p-4 sm:p-5">
          <div className="text-xs text-[#94A3B8]">Free-Tier Gateway</div>
          <div className="mt-2 font-display text-lg sm:text-xl font-semibold text-white">
            {serverHealth?.configured ? 'Configured' : 'API Key Needed'}
          </div>
          <div className="mt-1 text-xs text-[#64748B] font-mono">
            {serverHealth?.model ?? 'gemini-helium'}
          </div>
        </div>

        <div className="rounded-xl bg-nova-surface border border-nova-border p-4 sm:p-5">
          <div className="text-xs text-[#94A3B8]">Live Agent States</div>
          <div className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
            {totals.activeAgents} Active
          </div>
          <div className="mt-1 text-xs text-[#64748B] tabular-nums">
            {Math.max(0, allAgents.length - totals.activeAgents - totals.errorAgents)}{' '}
            Idle · {totals.errorAgents} Error
          </div>
        </div>

        <div className="rounded-xl bg-nova-surface border border-nova-border p-4 sm:p-5">
          <div className="text-xs text-[#94A3B8]">Mean Response Latency</div>
          <div className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
            {totals.avgLatency !== null ? `${totals.avgLatency} ms` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            {totals.totalDispatches} total dispatches
          </div>
        </div>

        <div className="rounded-xl bg-nova-surface border border-nova-border p-4 sm:p-5">
          <div className="text-xs text-[#94A3B8]">Recorded Failures</div>
          <div className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
            {totals.totalErrors}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Zero paid APIs used
          </div>
        </div>
      </section>

      {/* Free-Model Fallback Chain Status */}
      {serverHealth?.modelHealth && serverHealth.modelHealth.length > 0 && (
        <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
          <div className="px-5 py-4 border-b border-nova-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Free-Model Fallback Chain
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Automatic retry with exponential backoff across free-tier models
                only. Paid models are blocked.
              </p>
            </div>
            <span className="text-xs font-mono text-[#4ADE80] whitespace-nowrap">
              {serverHealth.paidModelsBlocked !== false
                ? 'Free-Tier Only Enforced'
                : 'Custom Chain'}
            </span>
          </div>

          <div className="divide-y divide-nova-border">
            {serverHealth.modelHealth.map((entry, idx) => {
              const statusLabel =
                entry.status === 'healthy'
                  ? 'Healthy'
                  : entry.status === 'overloaded'
                    ? 'Overloaded (503)'
                    : entry.status === 'rate_limited'
                      ? 'Rate Limited (429)'
                      : entry.status === 'unavailable'
                        ? 'Unavailable (404)'
                        : entry.status === 'error'
                          ? 'Error'
                          : 'Standby';
              const statusClass =
                entry.status === 'healthy'
                  ? 'text-[#4ADE80]'
                  : entry.status === 'overloaded' ||
                      entry.status === 'rate_limited'
                    ? 'text-[#FBBF24]'
                    : entry.status === 'unavailable' ||
                        entry.status === 'error'
                      ? 'text-[#F87171]'
                      : 'text-[#94A3B8]';

              return (
                <div
                  key={entry.model}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-mono text-xs text-[#64748B]">
                        #{idx + 1}
                      </span>
                      <span className="font-mono font-medium text-white">
                        {entry.model}
                      </span>
                      <span className={`text-xs font-medium ${statusClass}`}>
                        {statusLabel}
                      </span>
                    </div>
                    {entry.lastError && (
                      <p className="text-xs text-[#FCA5A5] mt-1 leading-relaxed">
                        {entry.lastError}
                      </p>
                    )}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#94A3B8] flex flex-wrap items-center gap-3 shrink-0">
                    <span>
                      {entry.lastLatencyMs !== undefined
                        ? `${entry.lastLatencyMs} ms`
                        : '—'}
                    </span>
                    {entry.cooldownUntil && (
                      <span className="text-[#FBBF24]">
                        Cooldown until{' '}
                        {new Date(entry.cooldownUntil).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Free-Model Fallback Chain Status */}
      {serverHealth?.modelHealth && serverHealth.modelHealth.length > 0 && (
        <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
          <div className="px-5 py-4 border-b border-nova-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Free-Model Fallback Chain
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Automatic retry with exponential backoff across free-tier models
                only. Paid models are blocked.
              </p>
            </div>
            <span className="text-xs font-mono text-[#4ADE80] whitespace-nowrap">
              {serverHealth.paidModelsBlocked !== false
                ? 'Free-Tier Only Enforced'
                : 'Custom Chain'}
            </span>
          </div>

          <div className="divide-y divide-nova-border">
            {serverHealth.modelHealth.map((entry, idx) => {
              const statusLabel =
                entry.status === 'healthy'
                  ? 'Healthy'
                  : entry.status === 'overloaded'
                    ? 'Overloaded (503)'
                    : entry.status === 'rate_limited'
                      ? 'Rate Limited (429)'
                      : entry.status === 'unavailable'
                        ? 'Unavailable (404)'
                        : entry.status === 'error'
                          ? 'Error'
                          : 'Standby';
              const statusClass =
                entry.status === 'healthy'
                  ? 'text-[#4ADE80]'
                  : entry.status === 'overloaded' ||
                      entry.status === 'rate_limited'
                    ? 'text-[#FBBF24]'
                    : entry.status === 'unavailable' ||
                        entry.status === 'error'
                      ? 'text-[#F87171]'
                      : 'text-[#94A3B8]';

              return (
                <div
                  key={entry.model}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-mono text-xs text-[#64748B]">
                        #{idx + 1}
                      </span>
                      <span className="font-mono font-medium text-white">
                        {entry.model}
                      </span>
                      <span className={`text-xs font-medium ${statusClass}`}>
                        {statusLabel}
                      </span>
                    </div>
                    {entry.lastError && (
                      <p className="text-xs text-[#FCA5A5] mt-1 leading-relaxed">
                        {entry.lastError}
                      </p>
                    )}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#94A3B8] flex flex-wrap items-center gap-3 shrink-0">
                    <span>
                      {entry.lastLatencyMs !== undefined
                        ? `${entry.lastLatencyMs} ms`
                        : '—'}
                    </span>
                    {entry.cooldownUntil && (
                      <span className="text-[#FBBF24]">
                        Cooldown until{' '}
                        {new Date(entry.cooldownUntil).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Per-Agent Monitoring Table */}
      <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
        <div className="px-5 py-4 border-b border-nova-border">
          <h3 className="font-display text-base font-semibold text-white">
            Per-Agent Telemetry Ledger
          </h3>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Real status indicators (Active, Idle, Error) derived directly from
            live execution and recorded outcomes.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-nova-border text-xs font-medium text-[#64748B]">
                <th className="py-3 px-5">Agent Module</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Depth</th>
                <th className="py-3 px-4 text-right">Dispatches</th>
                <th className="py-3 px-4 text-right">Avg Latency</th>
                <th className="py-3 px-5 text-right">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nova-border text-sm">
              {allAgents.map((agent) => {
                const cfg = workspace.agentConfigs[agent.id] ?? {
                  id: agent.id,
                  enabled: true,
                  thinkingLevel: agent.defaultThinkingLevel,
                  customDirective: agent.defaultDirective,
                };
                const m = metricsByAgent[agent.id] ?? {
                  agentId: agent.id,
                  chatTurns: 0,
                  taskRuns: 0,
                  totalDispatches: 0,
                  avgLatencyMs: null,
                  errorCount: 0,
                  lastActive: null,
                };
                const runtime = agentStatuses[agent.id] ?? {
                  agentId: agent.id,
                  status: 'Idle' as const,
                  reason: 'Ready',
                };

                return (
                  <tr
                    key={agent.id}
                    className="hover:bg-nova-elevated/40 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <AgentIcon
                          icon={agent.icon}
                          accent={agent.accent}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-white whitespace-nowrap">
                            {agent.name}
                          </div>
                          <div className="text-xs text-[#64748B] whitespace-nowrap">
                            {agent.specialty}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <AgentStatusBadge
                          status={runtime.status}
                          paused={!cfg.enabled}
                        />
                        {runtime.status === 'Error' && (
                          <button
                            type="button"
                            onClick={() => clearAgentError(agent.id)}
                            className="text-[11px] text-[#94A3B8] hover:text-white underline"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#94A3B8] capitalize whitespace-nowrap">
                      {cfg.thinkingLevel}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-white">
                      {m.totalDispatches}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#94A3B8]">
                      {m.avgLatencyMs !== null ? `${m.avgLatencyMs} ms` : '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-xs text-[#64748B] whitespace-nowrap">
                      {m.lastActive
                        ? new Date(m.lastActive).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Never'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Architecture & Free vs API-Required Readiness */}
      <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
        <div className="px-5 py-4 border-b border-nova-border">
          <h3 className="font-display text-base font-semibold text-white">
            Free Resources &amp; API Configuration Readiness
          </h3>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Transparent breakdown of built-in free capabilities vs features
            requiring server API configuration.
          </p>
        </div>

        <div className="divide-y divide-nova-border">
          {INTEGRATION_BLUEPRINTS.map((bp) => (
            <div
              key={bp.id}
              className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="text-xs font-medium flex flex-wrap items-center gap-2">
                  <span className="text-nova-accent-text">
                    {bp.layer} · {bp.status}
                  </span>
                  <span aria-hidden="true" className="text-[#64748B]">
                    ·
                  </span>
                  <span
                    className={
                      bp.requiresApiConfig ? 'text-[#FBBF24]' : 'text-[#4ADE80]'
                    }
                  >
                    {bp.requiresApiConfig
                      ? 'Requires API Configuration'
                      : 'Runs Free Locally'}
                  </span>
                </div>
                <div className="text-sm font-medium text-white">{bp.title}</div>
                <p className="text-xs text-[#94A3B8]">{bp.notes}</p>
              </div>
              <div className="text-xs text-[#94A3B8] lg:text-right space-y-0.5 shrink-0">
                <div>
                  <span className="text-[#64748B]">Current: </span>
                  <span className="text-[#CBD5E1]">{bp.activeImplementation}</span>
                </div>
                <div>
                  <span className="text-[#64748B]">Next: </span>
                  <span>{bp.futureTarget}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
