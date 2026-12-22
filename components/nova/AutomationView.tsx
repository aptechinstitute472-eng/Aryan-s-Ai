'use client';

import React, {useMemo, useState} from 'react';
import Markdown from 'react-markdown';
import {
  AlertCircle,
  CheckCircle2,
  ListPlus,
  Loader2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Square,
  Trash2,
  Workflow,
  X,
  XCircle,
} from 'lucide-react';
import type {AgentId, TaskPriority, WorkflowStepSpec} from '@/lib/nova/types';
import {AgentIcon} from './AgentIcon';
import {useNovaWorkspace} from './NovaWorkspaceContext';

type AutomationTab = 'templates' | 'workflows' | 'runs';

export function AutomationView() {
  const {
    workspace,
    serverHealth,
    allAgents,
    getAgentDef,
    isWorkflowRunning,
    activeWorkflowRunId,
    isRouting,
    createTaskTemplate,
    updateTaskTemplate,
    deleteTaskTemplate,
    runTaskTemplate,
    createWorkflow,
    updateWorkflow,
    deleteWorkflow,
    executeWorkflow,
    cancelWorkflowRun,
    deleteWorkflowRun,
    setActiveNav,
  } = useNovaWorkspace();

  const [tab, setTab] = useState<AutomationTab>('workflows');

  // Template create / edit state
  const [showTplForm, setShowTplForm] = useState(false);
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState('Operations');
  const [tplDesc, setTplDesc] = useState('');
  const [tplAutoRoute, setTplAutoRoute] = useState(false);
  const [tplAgentId, setTplAgentId] = useState<AgentId>('developer');
  const [tplPriority, setTplPriority] = useState<TaskPriority>('normal');
  const [tplInstructions, setTplInstructions] = useState('');
  const [tplContextMap, setTplContextMap] = useState<Record<string, string>>({});
  const [runningTplId, setRunningTplId] = useState<string | null>(null);
  const [tplFeedback, setTplFeedback] = useState<string | null>(null);

  // Workflow create / edit state
  const [showWfForm, setShowWfForm] = useState(false);
  const [editingWfId, setEditingWfId] = useState<string | null>(null);
  const [wfName, setWfName] = useState('');
  const [wfCategory, setWfCategory] = useState('Engineering');
  const [wfDesc, setWfDesc] = useState('');
  const [wfStepsDraft, setWfStepsDraft] = useState<
    Array<{title: string; agentId: AgentId; instructions: string}>
  >([
    {
      title: 'Initial Analysis',
      agentId: 'research',
      instructions: 'Analyze the goal "{{input}}" and produce key findings.',
    },
    {
      title: 'Actionable Implementation Plan',
      agentId: 'planner',
      instructions:
        'Turn the findings for "{{input}}" into a clear checklist of steps.',
    },
  ]);

  // Workflow execution state
  const [wfInputMap, setWfInputMap] = useState<Record<string, string>>({});
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [wfError, setWfError] = useState<string | null>(null);

  const selectedRun = useMemo(
    () =>
      workspace.workflowRuns.find((r) => r.id === selectedRunId) ??
      workspace.workflowRuns[0] ??
      null,
    [workspace.workflowRuns, selectedRunId],
  );

  const resetTplForm = () => {
    setEditingTplId(null);
    setTplName('');
    setTplCategory('Operations');
    setTplDesc('');
    setTplAutoRoute(false);
    setTplAgentId('developer');
    setTplPriority('normal');
    setTplInstructions('');
    setShowTplForm(false);
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !tplInstructions.trim()) return;
    if (editingTplId) {
      updateTaskTemplate(editingTplId, {
        name: tplName.trim(),
        category: tplCategory.trim() || 'Operations',
        description: tplDesc.trim(),
        agentId: tplAgentId,
        autoRoute: tplAutoRoute,
        priority: tplPriority,
        instructions: tplInstructions.trim(),
      });
    } else {
      createTaskTemplate({
        name: tplName,
        category: tplCategory,
        description: tplDesc,
        agentId: tplAgentId,
        autoRoute: tplAutoRoute,
        priority: tplPriority,
        instructions: tplInstructions,
      });
    }
    resetTplForm();
  };

  const handleEditTemplate = (id: string) => {
    const tpl = workspace.taskTemplates.find((t) => t.id === id);
    if (!tpl) return;
    setEditingTplId(id);
    setTplName(tpl.name);
    setTplCategory(tpl.category);
    setTplDesc(tpl.description);
    setTplAutoRoute(tpl.autoRoute);
    setTplAgentId(tpl.agentId);
    setTplPriority(tpl.priority);
    setTplInstructions(tpl.instructions);
    setShowTplForm(true);
    setTab('templates');
  };

  const handleRunTemplate = async (
    tplId: string,
    runImmediately: boolean,
  ) => {
    if (runningTplId || isRouting) return;
    setRunningTplId(tplId);
    setTplFeedback(null);
    try {
      const task = await runTaskTemplate(
        tplId,
        tplContextMap[tplId] || '',
        runImmediately,
      );
      const agent = getAgentDef(task.agentId);
      setTplFeedback(
        runImmediately
          ? `Template executed as task "${task.title}" via ${agent.name} (${task.status}).`
          : `Template queued as task "${task.title}" for ${agent.name}.`,
      );
    } catch (err) {
      setTplFeedback(
        err instanceof Error ? err.message : 'Unable to launch template.',
      );
    } finally {
      setRunningTplId(null);
    }
  };

  const resetWfForm = () => {
    setEditingWfId(null);
    setWfName('');
    setWfCategory('Engineering');
    setWfDesc('');
    setWfStepsDraft([
      {
        title: 'Initial Analysis',
        agentId: 'research',
        instructions: 'Analyze the goal "{{input}}" and produce key findings.',
      },
      {
        title: 'Actionable Implementation Plan',
        agentId: 'planner',
        instructions:
          'Turn the findings for "{{input}}" into a clear checklist of steps.',
      },
    ]);
    setShowWfForm(false);
  };

  const handleSaveWorkflow = (e: React.FormEvent) => {
    e.preventDefault();
    const validSteps = wfStepsDraft.filter(
      (s) => s.title.trim() && s.instructions.trim(),
    );
    if (!wfName.trim() || validSteps.length === 0) return;

    if (editingWfId) {
      const mappedSteps: WorkflowStepSpec[] = validSteps.map((s, idx) => ({
        id: `wfstep_${idx + 1}_${Date.now().toString(36)}`,
        stepNumber: idx + 1,
        title: s.title.trim(),
        agentId: s.agentId,
        instructions: s.instructions.trim(),
      }));
      updateWorkflow(editingWfId, {
        name: wfName.trim(),
        category: wfCategory.trim() || 'Custom Workflow',
        description: wfDesc.trim(),
        steps: mappedSteps,
      });
    } else {
      createWorkflow({
        name: wfName,
        category: wfCategory,
        description: wfDesc,
        steps: validSteps,
      });
    }
    resetWfForm();
  };

  const handleEditWorkflow = (id: string) => {
    const wf = workspace.workflows.find((w) => w.id === id);
    if (!wf) return;
    setEditingWfId(id);
    setWfName(wf.name);
    setWfCategory(wf.category);
    setWfDesc(wf.description);
    setWfStepsDraft(
      wf.steps.map((s) => ({
        title: s.title,
        agentId: s.agentId,
        instructions: s.instructions,
      })),
    );
    setShowWfForm(true);
    setTab('workflows');
  };

  const handleRunWorkflow = async (workflowId: string, resumeRunId?: string) => {
    if (isWorkflowRunning) return;
    setWfError(null);
    setTab('runs');
    try {
      const run = await executeWorkflow(
        workflowId,
        wfInputMap[workflowId] ?? '',
        resumeRunId,
      );
      if (run) setSelectedRunId(run.id);
    } catch (err) {
      setWfError(
        err instanceof Error ? err.message : 'Workflow execution failed.',
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Automation Center
          </h2>
          <p className="text-sm text-[#94A3B8] mt-1">
            Reusable task templates, sequential multi-agent workflows with{' '}
            <span className="font-mono text-xs text-[#CBD5E1]">
              {'{{input}}'}
            </span>{' '}
            variables, live cancellation, and timestamped execution logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              resetTplForm();
              setShowTplForm((v) => !v);
              setTab('templates');
            }}
            className="min-h-[42px] px-3.5 rounded-xl bg-nova-surface hover:bg-nova-elevated border border-nova-border text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Template</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetWfForm();
              setShowWfForm((v) => !v);
              setTab('workflows');
            }}
            className="min-h-[42px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Workflow className="h-3.5 w-3.5" />
            <span>New Workflow</span>
          </button>
        </div>
      </div>

      {/* Honest Execution Scope Disclosure */}
      {serverHealth && !serverHealth.configured ? (
        <section className="rounded-xl bg-nova-elevated border border-[#D97706]/40 px-4 py-3.5 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-[#FBBF24] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
            <span className="font-medium text-white">
              API Configuration Notice:
            </span>{' '}
            Templates and workflows can be created, edited, and queued locally for
            free. Executing live workflow steps calls{' '}
            <span className="font-mono text-xs">/api/nova/chat</span> and requires{' '}
            <span className="font-mono text-xs">GEMINI_API_KEY</span> in{' '}
            <span className="font-mono text-xs">Settings &gt; Secrets</span>.
          </div>
        </section>
      ) : (
        <section className="rounded-xl bg-nova-surface border border-nova-border px-4 py-3 text-xs text-[#94A3B8]">
          On-demand interactive runner: workflows execute sequentially across your
          browser and Next.js server routes when triggered. External background cron
          schedulers are not active.
        </section>
      )}

      {/* Segmented Navigation Tabs */}
      <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-nova-surface border border-nova-border gap-1">
        <button
          type="button"
          onClick={() => setTab('workflows')}
          className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'workflows'
              ? 'bg-nova-accent text-white'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          Multi-Step Workflows ({workspace.workflows.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('templates')}
          className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'templates'
              ? 'bg-nova-secondary text-white'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          Task Templates ({workspace.taskTemplates.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('runs')}
          className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'runs'
              ? 'bg-nova-elevated text-white'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          Execution Logs ({workspace.workflowRuns.length})
        </button>
      </div>

      {/* ---------------- TAB 1: MULTI-STEP WORKFLOWS ---------------- */}
      {tab === 'workflows' && (
        <div className="space-y-5">
          {showWfForm && (
            <form
              onSubmit={handleSaveWorkflow}
              className="rounded-2xl bg-nova-surface border border-nova-accent/40 p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-base font-semibold text-white">
                  {editingWfId
                    ? 'Edit Automation Workflow'
                    : 'Create Multi-Step Workflow'}
                </h3>
                <button
                  type="button"
                  onClick={resetWfForm}
                  aria-label="Close workflow builder"
                  className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#94A3B8]">
                    Workflow Name
                  </label>
                  <input
                    type="text"
                    required
                    value={wfName}
                    onChange={(e) => setWfName(e.target.value)}
                    placeholder="e.g., Feature Release Verification"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#94A3B8]">
                    Category
                  </label>
                  <input
                    type="text"
                    value={wfCategory}
                    onChange={(e) => setWfCategory(e.target.value)}
                    placeholder="e.g., Engineering, Security, Content"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#94A3B8]">
                  Description
                </label>
                <input
                  type="text"
                  value={wfDesc}
                  onChange={(e) => setWfDesc(e.target.value)}
                  placeholder="Describe what this workflow automates and expects as input..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-white">
                    Sequential Steps ({wfStepsDraft.length}) · Use{' '}
                    <span className="font-mono text-nova-accent-text">
                      {'{{input}}'}
                    </span>{' '}
                    to inject run input
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setWfStepsDraft((prev) => [
                        ...prev,
                        {
                          title: `Step ${prev.length + 1}`,
                          agentId: 'manager',
                          instructions: 'Review prior output for "{{input}}".',
                        },
                      ])
                    }
                    className="min-h-[34px] px-3 rounded-lg bg-nova-bg border border-nova-border text-xs font-medium text-nova-accent-text hover:bg-nova-elevated inline-flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Step</span>
                  </button>
                </div>

                {wfStepsDraft.map((step, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-nova-bg border border-nova-border p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <input
                        type="text"
                        required
                        value={step.title}
                        onChange={(e) =>
                          setWfStepsDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx ? {...item, title: e.target.value} : item,
                            ),
                          )
                        }
                        placeholder={`Step ${idx + 1} title`}
                        className="flex-1 min-h-[40px] px-3 rounded-lg bg-nova-surface border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                      />
                      <select
                        value={step.agentId}
                        onChange={(e) =>
                          setWfStepsDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {...item, agentId: e.target.value as AgentId}
                                : item,
                            ),
                          )
                        }
                        className="min-h-[40px] px-3 rounded-lg bg-nova-surface border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                      >
                        {allAgents.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      {wfStepsDraft.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setWfStepsDraft((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          aria-label={`Remove step ${idx + 1}`}
                          className="min-h-[40px] min-w-[40px] rounded-lg border border-nova-border text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      required
                      value={step.instructions}
                      onChange={(e) =>
                        setWfStepsDraft((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {...item, instructions: e.target.value}
                              : item,
                          ),
                        )
                      }
                      placeholder="Step instructions..."
                      className="w-full p-3 rounded-lg bg-nova-surface border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={resetWfForm}
                  className="min-h-[42px] px-4 rounded-xl bg-nova-bg border border-nova-border text-xs font-medium text-[#94A3B8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white"
                >
                  {editingWfId ? 'Save Workflow' : 'Create Workflow'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {workspace.workflows.map((wf) => (
              <article
                key={wf.id}
                className="rounded-2xl bg-nova-surface border border-nova-border p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-nova-accent-text font-medium">
                        {wf.category} · {wf.steps.length} sequential steps
                      </div>
                      <h3 className="font-display text-base font-semibold text-white">
                        {wf.name}
                      </h3>
                      <p className="text-xs text-[#94A3B8] leading-relaxed">
                        {wf.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit ${wf.name}`}
                        onClick={() => handleEditWorkflow(wf.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${wf.name}`}
                        onClick={() => deleteWorkflow(wf.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Pipeline Step Chain */}
                  <div className="rounded-xl bg-nova-bg border border-nova-border divide-y divide-nova-border">
                    {wf.steps.map((s) => {
                      const agent = getAgentDef(s.agentId);
                      return (
                        <div
                          key={s.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AgentIcon
                              icon={agent.icon}
                              accent={agent.accent}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-white font-medium truncate">
                                {s.stepNumber}. {s.title}
                              </div>
                              <div className="text-[#64748B] truncate">
                                {agent.name}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Target Context Input + Trigger */}
                <div className="pt-3 border-t border-nova-border space-y-2.5">
                  <input
                    type="text"
                    value={wfInputMap[wf.id] ?? ''}
                    onChange={(e) =>
                      setWfInputMap((prev) => ({
                        ...prev,
                        [wf.id]: e.target.value,
                      }))
                    }
                    placeholder="Enter target feature, file, URL, or goal for {{input}}..."
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] text-[#64748B]">
                      Each step passes prior context forward
                    </span>
                    <button
                      type="button"
                      disabled={isWorkflowRunning}
                      onClick={() => void handleRunWorkflow(wf.id)}
                      className="min-h-[42px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {isWorkflowRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      <span>Run Workflow</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ---------------- TAB 2: TASK TEMPLATES ---------------- */}
      {tab === 'templates' && (
        <div className="space-y-5">
          {tplFeedback && (
            <div className="rounded-xl bg-nova-surface border border-nova-border px-4 py-3 text-xs text-[#E2E8F0] flex items-center justify-between gap-3">
              <span>{tplFeedback}</span>
              <button
                type="button"
                onClick={() => setActiveNav('tasks')}
                className="text-nova-accent-text hover:underline whitespace-nowrap shrink-0 font-medium"
              >
                Open Task History
              </button>
            </div>
          )}

          {showTplForm && (
            <form
              onSubmit={handleSaveTemplate}
              className="rounded-2xl bg-nova-surface border border-nova-accent/40 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-white">
                  {editingTplId
                    ? 'Edit Task Template'
                    : 'Create Reusable Task Template'}
                </h3>
                <button
                  type="button"
                  onClick={resetTplForm}
                  aria-label="Close template form"
                  className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4 space-y-1.5">
                  <label className="block text-xs font-medium text-[#94A3B8]">
                    Template Name
                  </label>
                  <input
                    type="text"
                    required
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="e.g., API Rate-Limit Check"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                  />
                </div>
                <div className="md:col-span-3 space-y-1.5">
                  <label className="block text-xs font-medium text-[#94A3B8]">
                    Category
                  </label>
                  <input
                    type="text"
                    value={tplCategory}
                    onChange={(e) => setTplCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                  />
                </div>
                <div className="md:col-span-3 space-y-1.5">
                  <label className="block text-xs font-medium text-[#94A3B8]">
                    Agent Assignment
                  </label>
                  <select
                    value={tplAutoRoute ? 'auto' : tplAgentId}
                    onChange={(e) => {
                      if (e.target.value === 'auto') {
                        setTplAutoRoute(true);
                      } else {
                        setTplAutoRoute(false);
                        setTplAgentId(e.target.value as AgentId);
                      }
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                  >
                    <option value="auto">Manager Auto-Route</option>
                    {allAgents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <label className="block text-xs font-medium text-[#94A3B8]">
                    Priority
                  </label>
                  <select
                    value={tplPriority}
                    onChange={(e) =>
                      setTplPriority(e.target.value as TaskPriority)
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#94A3B8]">
                  Description
                </label>
                <input
                  type="text"
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  placeholder="Short summary of when to use this template..."
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#94A3B8]">
                  Template Prompt Instructions
                </label>
                <textarea
                  required
                  rows={3}
                  value={tplInstructions}
                  onChange={(e) => setTplInstructions(e.target.value)}
                  placeholder="Reusable instruction payload..."
                  className="w-full p-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                />
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={resetTplForm}
                  className="min-h-[42px] px-4 rounded-xl bg-nova-bg border border-nova-border text-xs font-medium text-[#94A3B8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white"
                >
                  {editingTplId ? 'Save Template' : 'Create Template'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workspace.taskTemplates.map((tpl) => {
              const agent = getAgentDef(tpl.agentId);
              const busy = runningTplId === tpl.id;
              return (
                <article
                  key={tpl.id}
                  className="rounded-2xl bg-nova-surface border border-nova-border p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <AgentIcon
                          icon={agent.icon}
                          accent={agent.accent}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-semibold text-white truncate">
                            {tpl.name}
                          </h3>
                          <div className="text-xs text-[#94A3B8] mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-nova-accent-text">
                              {tpl.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {tpl.autoRoute ? 'Manager Auto-Route' : agent.name}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{tpl.priority}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit ${tpl.name}`}
                          onClick={() => handleEditTemplate(tpl.id)}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${tpl.name}`}
                          onClick={() => deleteTaskTemplate(tpl.id)}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {tpl.description && (
                      <p className="text-xs text-[#CBD5E1]">{tpl.description}</p>
                    )}

                    <div className="rounded-xl bg-nova-bg border border-nova-border p-3 text-xs text-[#94A3B8] leading-relaxed">
                      {tpl.instructions}
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-nova-border">
                    <input
                      type="text"
                      value={tplContextMap[tpl.id] ?? ''}
                      onChange={(e) =>
                        setTplContextMap((prev) => ({
                          ...prev,
                          [tpl.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional target scope or context for this run..."
                      className="w-full min-h-[40px] px-3 rounded-xl bg-nova-bg border border-nova-border text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={Boolean(runningTplId) || isRouting}
                        onClick={() => void handleRunTemplate(tpl.id, false)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-nova-bg hover:bg-nova-elevated border border-nova-border disabled:opacity-40 text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <ListPlus className="h-3.5 w-3.5" />
                        <span>Queue Task</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(runningTplId) || isRouting}
                        onClick={() => void handleRunTemplate(tpl.id, true)}
                        className="min-h-[40px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        <span>Run Now</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- TAB 3: EXECUTION LOGS & TRACKING ---------------- */}
      {tab === 'runs' && (
        <div className="space-y-4">
          {wfError && (
            <div className="rounded-xl bg-[#1A0E16] border border-[#DC2626]/40 px-4 py-3 text-xs text-[#FCA5A5]">
              {wfError}
            </div>
          )}

          {workspace.workflowRuns.length === 0 ? (
            <section className="rounded-2xl bg-nova-surface border border-nova-border p-8 text-center space-y-2">
              <Workflow className="h-7 w-7 text-nova-accent-text mx-auto" />
              <div className="text-base font-medium text-white">
                No workflow runs recorded yet
              </div>
              <p className="text-xs sm:text-sm text-[#94A3B8] max-w-md mx-auto">
                Run any multi-step workflow to monitor real-time step progression,
                outputs, cancellation, and timestamped execution logs.
              </p>
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Workflow Run History List */}
              <aside className="lg:col-span-4 rounded-2xl bg-nova-surface border border-nova-border overflow-hidden self-start divide-y divide-nova-border">
                {workspace.workflowRuns.map((run) => {
                  const isSel = selectedRun?.id === run.id;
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
                      className={`p-4 flex items-start justify-between gap-2 ${
                        isSel ? 'bg-nova-elevated' : 'hover:bg-nova-elevated/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedRunId(run.id)}
                        className="flex-1 text-left min-w-0 space-y-1"
                      >
                        <div className="text-sm font-medium text-white truncate">
                          {run.workflowName}
                        </div>
                        <div className="text-xs text-[#94A3B8] truncate">
                          {run.inputContext}
                        </div>
                        <div className="text-[11px] flex items-center gap-2 text-[#64748B]">
                          <span className={`capitalize font-medium ${statusColor}`}>
                            {run.status}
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
                        aria-label="Delete workflow run"
                        onClick={() => deleteWorkflowRun(run.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg text-[#64748B] hover:text-[#F87171] flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </aside>

              {/* Right: Selected Workflow Run Tracking & Logs */}
              {selectedRun && (
                <section className="lg:col-span-8 space-y-5">
                  <div className="rounded-2xl bg-nova-surface border border-nova-border p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-2">
                          <span className="capitalize font-medium text-white">
                            {selectedRun.status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{selectedRun.steps.length} steps</span>
                          {typeof selectedRun.totalLatencyMs === 'number' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {selectedRun.totalLatencyMs} ms
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-semibold text-white">
                          {selectedRun.workflowName}
                        </h3>
                        <p className="text-xs text-[#94A3B8]">
                          Input context: {selectedRun.inputContext}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isWorkflowRunning &&
                        activeWorkflowRunId === selectedRun.id ? (
                          <button
                            type="button"
                            onClick={() => cancelWorkflowRun(selectedRun.id)}
                            className="min-h-[40px] px-4 rounded-xl bg-[#1A0E16] hover:bg-[#2A1420] border border-[#DC2626]/40 text-xs font-medium text-[#FCA5A5] inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Square className="h-3.5 w-3.5" />
                            <span>Cancel Workflow</span>
                          </button>
                        ) : (
                          (selectedRun.status === 'failed' ||
                            selectedRun.status === 'cancelled') && (
                            <button
                              type="button"
                              disabled={isWorkflowRunning}
                              onClick={() =>
                                void handleRunWorkflow(
                                  selectedRun.workflowId,
                                  selectedRun.id,
                                )
                              }
                              className="min-h-[40px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Resume Run</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {selectedRun.errorMessage && (
                      <div className="rounded-xl bg-[#1A0E16] border border-[#DC2626]/40 px-4 py-3 text-xs text-[#FCA5A5]">
                        {selectedRun.errorMessage}
                      </div>
                    )}

                    {/* Step Progress Cards */}
                    <div className="divide-y divide-nova-border rounded-xl bg-nova-bg border border-nova-border">
                      {selectedRun.steps.map((step) => {
                        const agent = getAgentDef(step.agentId);
                        return (
                          <div key={step.stepId} className="p-4 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <AgentIcon
                                  icon={agent.icon}
                                  accent={agent.accent}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="text-sm font-medium text-white">
                                    {step.stepNumber}. {step.title}
                                  </div>
                                  <div className="text-xs text-[#64748B]">
                                    {agent.name}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 text-xs font-medium shrink-0">
                                {step.status === 'running' && (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-nova-accent-text" />
                                )}
                                {step.status === 'completed' && (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#4ADE80]" />
                                )}
                                {step.status === 'failed' && (
                                  <AlertCircle className="h-3.5 w-3.5 text-[#F87171]" />
                                )}
                                {step.status === 'cancelled' && (
                                  <XCircle className="h-3.5 w-3.5 text-[#FBBF24]" />
                                )}
                                <span className="capitalize text-[#CBD5E1]">
                                  {step.status}
                                </span>
                                {typeof step.latencyMs === 'number' && (
                                  <span className="font-mono tabular-nums text-[#64748B]">
                                    · {step.latencyMs} ms
                                  </span>
                                )}
                              </div>
                            </div>

                            {step.errorMessage && (
                              <div className="text-xs text-[#FCA5A5]">
                                {step.errorMessage}
                              </div>
                            )}

                            {step.output && (
                              <div className="rounded-lg bg-nova-surface border border-nova-border p-3.5 prose prose-invert prose-sm max-w-none prose-pre:bg-nova-bg prose-pre:border prose-pre:border-nova-border">
                                <Markdown>{step.output}</Markdown>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Timestamped Execution Logs */}
                  <div className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-nova-border">
                      <h4 className="font-display text-sm font-semibold text-white">
                        Execution Event Log ({selectedRun.logs.length})
                      </h4>
                    </div>
                    <div className="divide-y divide-nova-border max-h-72 overflow-y-auto font-mono text-xs">
                      {selectedRun.logs.map((log) => (
                        <div
                          key={log.id}
                          className="px-5 py-2.5 flex items-start gap-3"
                        >
                          <span className="text-[#64748B] tabular-nums shrink-0">
                            {new Date(log.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                          <span
                            className={`uppercase font-medium shrink-0 ${
                              log.level === 'success'
                                ? 'text-[#4ADE80]'
                                : log.level === 'error'
                                  ? 'text-[#F87171]'
                                  : log.level === 'warning'
                                    ? 'text-[#FBBF24]'
                                    : 'text-nova-accent-text'
                            }`}
                          >
                            {log.level}
                          </span>
                          <span className="text-[#CBD5E1] break-words">
                            {log.message}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
