'use client';

import React, {useMemo, useState} from 'react';
import {
  ChevronDown,
  ChevronUp,
  ListPlus,
  Loader2,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AgentAccent,
  AgentIconKey,
  AgentId,
  AgentRuntimeStatus,
  TaskPriority,
  ThinkingLevel,
} from '@/lib/nova/types';
import {AgentIcon} from './AgentIcon';
import {AgentStatusBadge} from './AgentStatusBadge';
import {useNovaWorkspace} from './NovaWorkspaceContext';

type AgentFilter = 'all' | 'Active' | 'Idle' | 'Error' | 'paused' | 'custom';

const ICON_OPTIONS: Array<{value: AgentIconKey; label: string}> = [
  {value: 'search', label: 'Research / Search'},
  {value: 'code', label: 'Developer / Code'},
  {value: 'palette', label: 'Designer / Palette'},
  {value: 'bar-chart', label: 'Analyst / Chart'},
  {value: 'pen-tool', label: 'Writer / Pen'},
  {value: 'calendar', label: 'Planner / Calendar'},
  {value: 'workflow', label: 'Automation / Workflow'},
  {value: 'shield', label: 'Security / Shield'},
  {value: 'book-open', label: 'Knowledge / Book'},
  {value: 'layers', label: 'Manager / Layers'},
];

export function AgentsView() {
  const {
    workspace,
    allAgents,
    agentStatuses,
    runningTaskIds,
    clearAgentError,
    updateAgentConfig,
    updateAgentProfile,
    createCustomAgent,
    deleteCustomAgent,
    resetAgentConfigs,
    openChatWithAgent,
    submitTaskViaManager,
    setActiveNav,
  } = useNovaWorkspace();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<AgentFilter>('all');
  const [expandedId, setExpandedId] = useState<AgentId | null>(null);

  // Create custom agent form state
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSpecialty, setNewSpecialty] = useState('');
  const [newResponsibility, setNewResponsibility] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newAccent, setNewAccent] = useState<AgentAccent>('blue');
  const [newIcon, setNewIcon] = useState<AgentIconKey>('workflow');
  const [newThinking, setNewThinking] = useState<ThinkingLevel>('medium');
  const [newDirective, setNewDirective] = useState('');
  const [newSignals, setNewSignals] = useState('');
  const [newContract, setNewContract] = useState('');

  // Inline Edit profile state
  const [editingAgentId, setEditingAgentId] = useState<AgentId | null>(null);
  const [editName, setEditName] = useState('');
  const [editSpecialty, setEditSpecialty] = useState('');
  const [editResponsibility, setEditResponsibility] = useState('');
  const [editDescription, setEditDescription] = useState('');

  // Quick Task Assignment drawer per agent
  const [assignAgentId, setAssignAgentId] = useState<AgentId | null>(null);
  const [assignTitle, setAssignTitle] = useState('');
  const [assignInstructions, setAssignInstructions] = useState('');
  const [assignPriority, setAssignPriority] = useState<TaskPriority>('normal');
  const [assignBusy, setAssignBusy] = useState(false);
  const [assignFeedback, setAssignFeedback] = useState<string | null>(null);

  const statusCounts = useMemo(() => {
    const counts: Record<AgentRuntimeStatus, number> = {
      Active: 0,
      Idle: 0,
      Error: 0,
    };
    for (const s of Object.values(agentStatuses)) {
      counts[s.status] += 1;
    }
    return counts;
  }, [agentStatuses]);

  const taskStatsByAgent = useMemo(() => {
    const map: Record<
      string,
      {pending: number; running: number; completed: number; activeTitle?: string}
    > = {};
    for (const a of allAgents) {
      map[a.id] = {pending: 0, running: 0, completed: 0};
    }
    for (const t of workspace.tasks) {
      if (!map[t.agentId]) {
        map[t.agentId] = {pending: 0, running: 0, completed: 0};
      }
      const isRun = runningTaskIds.includes(t.id) || t.status === 'running';
      if (isRun) {
        map[t.agentId].running += 1;
        map[t.agentId].activeTitle = t.title;
      } else if (t.status === 'pending') {
        map[t.agentId].pending += 1;
      } else if (t.status === 'completed') {
        map[t.agentId].completed += 1;
      }
    }
    return map;
  }, [allAgents, workspace.tasks, runningTaskIds]);

  const filteredAgents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allAgents.filter((agent) => {
      const cfg = workspace.agentConfigs[agent.id];
      const runtime = agentStatuses[agent.id] ?? {
        agentId: agent.id,
        status: 'Idle' as const,
        reason: 'Ready',
      };
      const enabled = cfg?.enabled ?? true;

      if (filter === 'paused' && enabled) return false;
      if (filter === 'custom' && !agent.isCustom) return false;
      if (
        (filter === 'Active' || filter === 'Idle' || filter === 'Error') &&
        runtime.status !== filter
      ) {
        return false;
      }

      if (!q) return true;
      return (
        agent.name.toLowerCase().includes(q) ||
        agent.specialty.toLowerCase().includes(q) ||
        agent.responsibility.toLowerCase().includes(q) ||
        agent.description.toLowerCase().includes(q)
      );
    });
  }, [allAgents, query, filter, workspace.agentConfigs, agentStatuses]);

  const handleCreateCustomAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newResponsibility.trim() || !newDirective.trim()) {
      return;
    }
    createCustomAgent({
      name: newName,
      specialty: newSpecialty || 'Custom Specialist',
      responsibility: newResponsibility,
      description: newDescription || newResponsibility,
      accent: newAccent,
      icon: newIcon,
      defaultThinkingLevel: newThinking,
      defaultDirective: newDirective,
      routingSignals: newSignals
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      outputContract:
        newContract || 'Structured, concise output aligned with directive.',
    });
    setNewName('');
    setNewSpecialty('');
    setNewResponsibility('');
    setNewDescription('');
    setNewDirective('');
    setNewSignals('');
    setNewContract('');
    setShowCreate(false);
  };

  const handleStartEdit = (agentId: AgentId) => {
    const agent = allAgents.find((a) => a.id === agentId);
    if (!agent) return;
    setEditingAgentId(agentId);
    setEditName(agent.name);
    setEditSpecialty(agent.specialty);
    setEditResponsibility(agent.responsibility);
    setEditDescription(agent.description);
  };

  const handleSaveEdit = (agentId: AgentId) => {
    if (!editName.trim()) return;
    updateAgentProfile(agentId, {
      name: editName,
      specialty: editSpecialty,
      responsibility: editResponsibility,
      description: editDescription,
    });
    setEditingAgentId(null);
  };

  const handleAssignTask = async (
    targetId: AgentId,
    runImmediately: boolean,
  ) => {
    if (!assignInstructions.trim() || assignBusy) return;
    setAssignBusy(true);
    setAssignFeedback(null);
    try {
      const {task, execution} = await submitTaskViaManager({
        title: assignTitle.trim() || undefined,
        prompt: assignInstructions.trim(),
        agentId: targetId,
        autoRoute: false,
        priority: assignPriority,
        routedBy: 'direct',
        runImmediately,
      });
      setAssignTitle('');
      setAssignInstructions('');
      setAssignAgentId(null);
      if (runImmediately && execution?.status === 'failed') {
        setAssignFeedback(
          `Task "${task.title}" failed: ${execution.errorMessage || 'Model unavailable.'}`,
        );
      } else if (runImmediately && execution?.status === 'completed') {
        setAssignFeedback(
          `Completed "${task.title}" via ${execution.modelUsed} (${execution.latencyMs} ms).`,
        );
      } else {
        setAssignFeedback(
          `Assigned "${task.title}" (${task.status}) under Manager Agent supervision.`,
        );
      }
    } finally {
      setAssignBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Robotic Agent Directory ({allAgents.length} Units)
          </h2>
          <p className="text-sm text-[#94A3B8] mt-1">
            Launch 1-click signature missions, customize system directives,
            create or toggle modules, and monitor live Active / Idle / Error
            telemetry under Manager Agent supervision.{' '}
            <span className="font-mono tabular-nums text-[#CBD5E1]">
              {statusCounts.Active} Active · {statusCounts.Idle} Idle ·{' '}
              {statusCounts.Error} Error
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={resetAgentConfigs}
            className="min-h-[42px] px-3.5 rounded-xl bg-nova-surface hover:bg-nova-elevated border border-nova-border text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="min-h-[42px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {showCreate ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Close Builder</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                <span>Create Agent</span>
              </>
            )}
          </button>
        </div>
      </div>

      {assignFeedback && (
        <div className="rounded-xl bg-nova-surface border border-nova-border px-4 py-3 text-xs text-[#E2E8F0] flex items-center justify-between gap-3">
          <span>{assignFeedback}</span>
          <button
            type="button"
            onClick={() => setActiveNav('tasks')}
            className="text-nova-accent-text hover:underline whitespace-nowrap shrink-0 font-medium"
          >
            Open Task Queue
          </button>
        </div>
      )}

      {/* Create Custom Agent Builder */}
      {showCreate && (
        <form
          onSubmit={handleCreateCustomAgent}
          className="rounded-2xl bg-nova-surface border border-nova-accent/40 p-5 space-y-4"
        >
          <div className="font-display text-base font-semibold text-white">
            Create Custom Specialist Agent
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Agent Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., QA Testing Agent"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              />
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Specialty
              </label>
              <input
                type="text"
                required
                value={newSpecialty}
                onChange={(e) => setNewSpecialty(e.target.value)}
                placeholder="e.g., End-to-End & Regression Testing"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Icon
              </label>
              <select
                value={newIcon}
                onChange={(e) => setNewIcon(e.target.value as AgentIconKey)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
              >
                {ICON_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Accent
              </label>
              <select
                value={newAccent}
                onChange={(e) => setNewAccent(e.target.value as AgentAccent)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
              >
                <option value="blue">Primary Accent</option>
                <option value="violet">Secondary Accent</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Primary Responsibility
              </label>
              <input
                type="text"
                required
                value={newResponsibility}
                onChange={(e) => setNewResponsibility(e.target.value)}
                placeholder="Write test matrices, edge-case checks, and API assertions."
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              />
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Auto-Route Keywords (comma separated)
              </label>
              <input
                type="text"
                value={newSignals}
                onChange={(e) => setNewSignals(e.target.value)}
                placeholder="test, jest, playwright, regression"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Default Depth
              </label>
              <select
                value={newThinking}
                onChange={(e) =>
                  setNewThinking(e.target.value as ThinkingLevel)
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">
              System Directive Prompt
            </label>
            <textarea
              required
              rows={3}
              value={newDirective}
              onChange={(e) => setNewDirective(e.target.value)}
              placeholder="You are Aryans.AgenTs's QA Testing Unit. Produce thorough test plans, edge cases, and executable validation steps..."
              className="w-full p-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Optional extended description..."
              className="min-h-[42px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
            />
            <input
              type="text"
              value={newContract}
              onChange={(e) => setNewContract(e.target.value)}
              placeholder="Expected output contract (e.g., Test plan + assertions)..."
              className="min-h-[42px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
            />
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="min-h-[42px] px-4 rounded-xl bg-nova-bg border border-nova-border text-xs font-medium text-[#94A3B8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white"
            >
              Create Specialist Agent
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter modules by name, specialty, or responsibility..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-nova-surface border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
          />
        </div>

        <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-nova-surface border border-nova-border self-start gap-1">
          {(
            [
              {id: 'all', label: 'All'},
              {id: 'Active', label: 'Active'},
              {id: 'Idle', label: 'Idle'},
              {id: 'Error', label: 'Error'},
              {id: 'paused', label: 'Paused'},
              {id: 'custom', label: 'Custom'},
            ] as Array<{id: AgentFilter; label: string}>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-nova-accent text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Agent Cards Grid */}
      {filteredAgents.length === 0 ? (
        <div className="rounded-2xl bg-nova-surface border border-nova-border p-8 text-center space-y-2">
          <p className="text-sm text-[#94A3B8]">
            No agent modules match your current filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
            className="text-xs font-medium text-nova-accent-text hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAgents.map((agent) => {
            const cfg = workspace.agentConfigs[agent.id] ?? {
              id: agent.id,
              enabled: true,
              thinkingLevel: agent.defaultThinkingLevel,
              customDirective: agent.defaultDirective,
            };
            const runtime = agentStatuses[agent.id] ?? {
              agentId: agent.id,
              status: 'Idle' as const,
              reason: 'Ready',
            };
            const taskStats = taskStatsByAgent[agent.id] ?? {
              pending: 0,
              running: 0,
              completed: 0,
            };
            const isExpanded = expandedId === agent.id;
            const isEditing = editingAgentId === agent.id;
            const isAssigning = assignAgentId === agent.id;

            return (
              <article
                key={agent.id}
                className="rounded-2xl robotic-panel p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <AgentIcon
                        icon={agent.icon}
                        accent={agent.accent}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {agent.unitCode && (
                            <span className="text-[11px] font-mono tabular-nums text-nova-accent-text">
                              {agent.unitCode}
                            </span>
                          )}
                          <h3 className="font-display text-base font-semibold text-white truncate">
                            {agent.name}
                          </h3>
                          <AgentStatusBadge
                            status={runtime.status}
                            paused={!cfg.enabled}
                          />
                          {agent.isCustom && (
                            <span className="text-[11px] font-mono text-nova-secondary-text">
                              Custom
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#94A3B8] mt-0.5">
                          {agent.specialty}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit ${agent.name}`}
                        onClick={() =>
                          isEditing
                            ? setEditingAgentId(null)
                            : handleStartEdit(agent.id)
                        }
                        className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {agent.isCustom && (
                        <button
                          type="button"
                          aria-label={`Delete custom agent ${agent.name}`}
                          onClick={() => deleteCustomAgent(agent.id)}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        role="switch"
                        aria-checked={cfg.enabled}
                        aria-label={`Toggle ${agent.name}`}
                        onClick={() =>
                          updateAgentConfig(agent.id, {enabled: !cfg.enabled})
                        }
                        className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                          cfg.enabled
                            ? 'bg-nova-accent/15 border-nova-accent/40 text-nova-accent-soft'
                            : 'bg-nova-bg border-nova-border text-[#64748B]'
                        }`}
                      >
                        {cfg.enabled ? 'Enabled' : 'Paused'}
                      </button>
                    </div>
                  </div>

                  {/* Inline Profile Editor */}
                  {isEditing ? (
                    <div className="rounded-xl bg-nova-bg border border-nova-accent/40 p-3.5 space-y-2.5">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Agent Name"
                        className="w-full min-h-[38px] px-3 rounded-lg bg-nova-surface border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                      />
                      <input
                        type="text"
                        value={editSpecialty}
                        onChange={(e) => setEditSpecialty(e.target.value)}
                        placeholder="Specialty"
                        className="w-full min-h-[38px] px-3 rounded-lg bg-nova-surface border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                      />
                      <input
                        type="text"
                        value={editResponsibility}
                        onChange={(e) => setEditResponsibility(e.target.value)}
                        placeholder="Primary Responsibility"
                        className="w-full min-h-[38px] px-3 rounded-lg bg-nova-surface border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                      />
                      <textarea
                        rows={2}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder="Description"
                        className="w-full p-2.5 rounded-lg bg-nova-surface border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingAgentId(null)}
                          className="min-h-[34px] px-3 rounded-lg border border-nova-border text-xs text-[#94A3B8]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(agent.id)}
                          className="min-h-[34px] px-3.5 rounded-lg bg-nova-accent text-xs font-medium text-white"
                        >
                          Save Profile
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <div className="text-xs font-medium text-white">
                          {agent.tagline ?? agent.responsibility}
                        </div>
                        <p className="text-xs text-[#94A3B8] leading-relaxed">
                          {agent.description}
                        </p>
                        {agent.capabilities.length > 0 && (
                          <div className="text-[11px] text-[#64748B]">
                            {agent.capabilities.join(' · ')}
                          </div>
                        )}
                      </div>

                      {/* 1-Click Magic Missions inside each unit card */}
                      {agent.magicPresets && agent.magicPresets.length > 0 && (
                        <div className="rounded-xl bg-nova-bg/80 border border-nova-border p-3 space-y-2">
                          <div className="text-[11px] font-mono uppercase tracking-wider text-nova-accent-text">
                            1-Click Magic Missions
                          </div>
                          <div className="divide-y divide-nova-border">
                            {agent.magicPresets.map((preset) => (
                              <div
                                key={preset.id}
                                className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-white truncate">
                                    {preset.label}
                                  </div>
                                  <div className="text-[11px] text-[#64748B] truncate">
                                    {preset.summary}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={!cfg.enabled}
                                    onClick={() =>
                                      openChatWithAgent(agent.id, preset.prompt)
                                    }
                                    className="min-h-[32px] px-2.5 rounded-md bg-nova-elevated hover:bg-nova-accent disabled:opacity-40 border border-nova-border text-[11px] font-medium text-white transition-colors whitespace-nowrap"
                                  >
                                    Chat
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!cfg.enabled || assignBusy}
                                    onClick={() => {
                                      setAssignBusy(true);
                                      setAssignFeedback(null);
                                      void submitTaskViaManager({
                                        title: preset.label,
                                        prompt: preset.prompt,
                                        agentId: agent.id,
                                        autoRoute: false,
                                        priority: preset.priority ?? 'normal',
                                        routedBy: 'direct',
                                        runImmediately: true,
                                      })
                                        .then(({task, execution}) => {
                                          if (
                                            execution?.status === 'completed'
                                          ) {
                                            setAssignFeedback(
                                              `Completed "${task.title}" via ${execution.modelUsed} (${execution.latencyMs} ms).`,
                                            );
                                          } else {
                                            setAssignFeedback(
                                              `Mission "${task.title}" failed: ${execution?.errorMessage || 'Model unavailable.'}`,
                                            );
                                          }
                                        })
                                        .finally(() => setAssignBusy(false));
                                    }}
                                    className="min-h-[32px] px-2.5 rounded-md bg-nova-surface hover:bg-nova-elevated disabled:opacity-40 border border-nova-border text-[11px] font-medium text-nova-accent-text transition-colors whitespace-nowrap"
                                  >
                                    Run
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Live Agent Task Progress & Supervision Info */}
                      <div className="text-xs text-[#94A3B8] space-y-1 pt-0.5">
                        <div className="tabular-nums">
                          <span className="text-[#64748B]">Task Progress: </span>
                          <span className="text-white">
                            {taskStats.running} running
                          </span>{' '}
                          · {taskStats.pending} pending ·{' '}
                          {taskStats.completed} completed
                          {taskStats.activeTitle
                            ? ` (Active: ${taskStats.activeTitle})`
                            : ''}
                        </div>
                        <div>
                          <span className="text-[#64748B]">Output contract: </span>
                          {agent.outputContract}
                        </div>
                        <div>
                          <span className="text-[#64748B]">Supervision: </span>
                          {agent.id === 'manager'
                            ? 'Supervises, classifies, and consolidates multi-agent tasks'
                            : 'Supervised by Manager Agent · '}
                          {agent.freeTierCapability}
                        </div>
                      </div>
                    </>
                  )}

                  {runtime.status === 'Error' && runtime.lastError && (
                    <div className="rounded-xl bg-[#1A0E16] border border-[#DC2626]/40 px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs text-[#FCA5A5]">
                      <span className="leading-relaxed">{runtime.lastError}</span>
                      <button
                        type="button"
                        onClick={() => clearAgentError(agent.id)}
                        className="text-[#F87171] hover:underline whitespace-nowrap shrink-0 font-medium"
                      >
                        Clear Error
                      </button>
                    </div>
                  )}
                </div>

                {/* Controls Row */}
                <div className="pt-3.5 border-t border-nova-border flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`thinking-${agent.id}`}
                      className="text-xs text-[#64748B]"
                    >
                      Depth
                    </label>
                    <select
                      id={`thinking-${agent.id}`}
                      value={cfg.thinkingLevel}
                      onChange={(e) =>
                        updateAgentConfig(agent.id, {
                          thinkingLevel: e.target.value as ThinkingLevel,
                        })
                      }
                      className="min-h-[36px] px-2.5 rounded-lg bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setAssignAgentId(isAssigning ? null : agent.id)
                      }
                      className="min-h-[38px] px-3 rounded-lg bg-nova-bg hover:bg-nova-elevated border border-nova-border text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <ListPlus className="h-3.5 w-3.5" />
                      <span>Assign Task</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : agent.id)
                      }
                      className="min-h-[38px] px-3 rounded-lg bg-nova-bg hover:bg-nova-elevated border border-nova-border text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <span>Directive</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={!cfg.enabled}
                      onClick={() => openChatWithAgent(agent.id)}
                      className="min-h-[38px] px-3.5 rounded-lg bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Chat</span>
                    </button>
                  </div>
                </div>

                {/* Inline Direct Task Assignment Panel */}
                {isAssigning && (
                  <div className="pt-3 border-t border-nova-border space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-medium text-white">
                      <span>Assign Task to {agent.name}</span>
                      <select
                        value={assignPriority}
                        onChange={(e) =>
                          setAssignPriority(e.target.value as TaskPriority)
                        }
                        className="min-h-[32px] px-2 rounded-lg bg-nova-bg border border-nova-border text-xs text-white"
                      >
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={assignTitle}
                      onChange={(e) => setAssignTitle(e.target.value)}
                      placeholder="Short task title (optional)"
                      className="w-full min-h-[38px] px-3 rounded-lg bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                    />
                    <textarea
                      rows={2}
                      value={assignInstructions}
                      onChange={(e) => setAssignInstructions(e.target.value)}
                      placeholder={`Instructions for ${agent.shortName}...`}
                      className="w-full p-3 rounded-lg bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={!assignInstructions.trim() || assignBusy}
                        onClick={() => void handleAssignTask(agent.id, false)}
                        className="min-h-[36px] px-3 rounded-lg bg-nova-bg border border-nova-border text-xs text-[#CBD5E1] disabled:opacity-40"
                      >
                        Queue Task
                      </button>
                      <button
                        type="button"
                        disabled={!assignInstructions.trim() || assignBusy}
                        onClick={() => void handleAssignTask(agent.id, true)}
                        className="min-h-[36px] px-3.5 rounded-lg bg-nova-accent text-xs font-medium text-white inline-flex items-center gap-1.5 disabled:opacity-40"
                      >
                        {assignBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        <span>Assign &amp; Run</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Expandable Custom System Directive Editor */}
                {isExpanded && (
                  <div className="pt-3 border-t border-nova-border space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={`directive-${agent.id}`}
                        className="text-xs font-medium text-[#94A3B8]"
                      >
                        System Directive
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          updateAgentConfig(agent.id, {
                            customDirective: agent.defaultDirective,
                          })
                        }
                        className="text-[11px] text-nova-accent-text hover:underline"
                      >
                        Restore default
                      </button>
                    </div>
                    <textarea
                      id={`directive-${agent.id}`}
                      rows={3}
                      value={cfg.customDirective}
                      onChange={(e) =>
                        updateAgentConfig(agent.id, {
                          customDirective: e.target.value,
                        })
                      }
                      className="w-full p-3 rounded-xl bg-nova-bg border border-nova-border text-xs text-[#E2E8F0] leading-relaxed focus:outline-none focus:border-nova-accent"
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
