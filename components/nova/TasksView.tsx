'use client';

import React, {useMemo, useState} from 'react';
import Markdown from 'react-markdown';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  GitBranch,
  Loader2,
  Play,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AgentId,
  ExecutionRecord,
  TaskPriority,
  TaskStatus,
} from '@/lib/nova/types';
import {AgentIcon} from './AgentIcon';
import {useNovaWorkspace} from './NovaWorkspaceContext';

type TaskTab = 'queue' | 'executions';

export function TasksView() {
  const {
    workspace,
    allAgents,
    getAgentDef,
    isRouting,
    createTask,
    submitTaskViaManager,
    deleteTask,
    cancelTask,
    toggleTaskManualComplete,
    executeTask,
    runningTaskIds,
    clearExecutionHistory,
    refreshHealth,
  } = useNovaWorkspace();

  const [tab, setTab] = useState<TaskTab>('queue');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [search, setSearch] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [autoRouteAssign, setAutoRouteAssign] = useState(true);
  const [agentId, setAgentId] = useState<AgentId>('developer');
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [creatingTask, setCreatingTask] = useState(false);

  // Selected execution output modal/panel
  const [selectedExecutionId, setSelectedExecutionId] = useState<string | null>(
    null,
  );
  const [actionNotice, setActionNotice] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const latestExecByTaskId = useMemo(() => {
    const map = new Map<string, ExecutionRecord>();
    for (const rec of workspace.executions) {
      if (!map.has(rec.taskId)) {
        map.set(rec.taskId, rec);
      }
    }
    return map;
  }, [workspace.executions]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        task.instructions.toLowerCase().includes(q) ||
        getAgentDef(task.agentId).name.toLowerCase().includes(q)
      );
    });
  }, [workspace.tasks, statusFilter, search, getAgentDef]);

  const filteredExecutions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.executions.filter((rec) => {
      if (!q) return true;
      return (
        rec.taskTitle.toLowerCase().includes(q) ||
        rec.output.toLowerCase().includes(q) ||
        getAgentDef(rec.agentId).name.toLowerCase().includes(q)
      );
    });
  }, [workspace.executions, search, getAgentDef]);

  const selectedExecution = useMemo(
    () =>
      workspace.executions.find((e) => e.id === selectedExecutionId) ??
      workspace.executions[0] ??
      null,
    [workspace.executions, selectedExecutionId],
  );

  const handleCreateTask = async (
    e: React.FormEvent,
    runImmediately = false,
  ) => {
    e.preventDefault();
    if (!instructions.trim() || creatingTask || isRouting) return;
    if (!autoRouteAssign && !title.trim()) return;

    setCreatingTask(true);
    setActionNotice(null);
    try {
      let runRecord: ExecutionRecord | undefined;
      if (autoRouteAssign) {
        const promptPayload = title.trim()
          ? `${title.trim()}\n\n${instructions.trim()}`
          : instructions.trim();
        const res = await submitTaskViaManager({
          prompt: promptPayload,
          autoRoute: true,
          priority,
          runImmediately,
        });
        runRecord = res.execution;
      } else {
        const created = createTask({
          title,
          instructions,
          agentId,
          priority,
          routedBy: 'direct',
        });
        if (runImmediately) {
          runRecord = await executeTask(created.id);
        }
      }

      if (runImmediately && runRecord) {
        setSelectedExecutionId(runRecord.id);
        setActionNotice(
          runRecord.status === 'completed'
            ? {
                tone: 'success',
                text: `Completed "${runRecord.taskTitle}" using ${runRecord.modelUsed} (${runRecord.latencyMs} ms).`,
              }
            : runRecord.status === 'cancelled'
              ? {
                  tone: 'info',
                  text: `Cancelled "${runRecord.taskTitle}".`,
                }
              : {
                  tone: 'error',
                  text:
                    runRecord.errorMessage ||
                    `Task "${runRecord.taskTitle}" failed.`,
                },
        );
        void refreshHealth();
      } else if (!runImmediately) {
        setActionNotice({
          tone: 'info',
          text: 'Task added to queue. Click Run Task to execute.',
        });
      }

      setTitle('');
      setInstructions('');
      setPriority('normal');
      setShowCreateForm(false);
      setTab(runImmediately ? 'executions' : 'queue');
    } finally {
      setCreatingTask(false);
    }
  };

  const handleRunTask = async (taskId: string, taskTitle: string) => {
    setActionNotice({
      tone: 'info',
      text: `Executing "${taskTitle}" on server...`,
    });
    const rec = await executeTask(taskId);
    if (!rec) return;
    setSelectedExecutionId(rec.id);
    if (rec.status === 'completed') {
      setActionNotice({
        tone: 'success',
        text: `Completed "${taskTitle}" via ${rec.modelUsed} (${rec.latencyMs} ms).`,
      });
    } else if (rec.status === 'cancelled') {
      setActionNotice({
        tone: 'info',
        text: `Cancelled "${taskTitle}".`,
      });
    } else {
      setActionNotice({
        tone: 'error',
        text: rec.errorMessage || `Execution failed for "${taskTitle}".`,
      });
    }
    void refreshHealth();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Task Management &amp; Execution History
          </h2>
          <p className="text-sm text-[#94A3B8] mt-1">
            Create tasks, assign or auto-route to specialized agents, cancel
            active or pending tasks, and inspect verified run logs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          {showCreateForm ? (
            <>
              <X className="h-4 w-4" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>New Task</span>
            </>
          )}
        </button>
      </div>

      {actionNotice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            actionNotice.tone === 'error'
              ? 'bg-[#1A0E16] border-[#DC2626]/40 text-[#FCA5A5]'
              : actionNotice.tone === 'success'
                ? 'bg-nova-surface border-[#16A34A]/40 text-[#BBF7D0]'
                : 'bg-nova-surface border-nova-border text-[#E2E8F0]'
          }`}
        >
          <span>{actionNotice.text}</span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setActionNotice(null)}
            className="text-[#94A3B8] hover:text-white shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {actionNotice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            actionNotice.tone === 'error'
              ? 'bg-[#1A0E16] border-[#DC2626]/40 text-[#FCA5A5]'
              : actionNotice.tone === 'success'
                ? 'bg-nova-surface border-[#16A34A]/40 text-[#BBF7D0]'
                : 'bg-nova-surface border-nova-border text-[#E2E8F0]'
          }`}
        >
          <span>{actionNotice.text}</span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setActionNotice(null)}
            className="text-[#94A3B8] hover:text-white shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Create Task Form */}
      {showCreateForm && (
        <form
          onSubmit={(e) => void handleCreateTask(e, false)}
          className="rounded-2xl bg-nova-surface border border-nova-accent/40 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-display text-base font-semibold text-white">
              Submit Agent Task
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={autoRouteAssign}
              onClick={() => setAutoRouteAssign((v) => !v)}
              className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                autoRouteAssign
                  ? 'bg-nova-accent/15 border-nova-accent/40 text-nova-accent-soft'
                  : 'bg-nova-bg border-nova-border text-[#94A3B8]'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>
                {autoRouteAssign
                  ? 'Manager Auto-Route On'
                  : 'Manual Agent Assignment'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6 space-y-1.5">
              <label
                htmlFor="task-title"
                className="block text-xs font-medium text-[#94A3B8]"
              >
                Task Title{' '}
                {autoRouteAssign ? '(Optional — Manager can infer)' : ''}
              </label>
              <input
                id="task-title"
                type="text"
                required={!autoRouteAssign}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Audit authentication middleware routes"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label
                htmlFor="task-agent"
                className="block text-xs font-medium text-[#94A3B8]"
              >
                Assigned Agent
              </label>
              {autoRouteAssign ? (
                <div className="min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-xs text-nova-accent-text flex items-center">
                  Classified by Manager
                </div>
              ) : (
                <select
                  id="task-agent"
                  value={agentId}
                  onChange={(e) => setAgentId(e.target.value as AgentId)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
                >
                  {allAgents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label
                htmlFor="task-priority"
                className="block text-xs font-medium text-[#94A3B8]"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              >
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="task-instructions"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Instructions / Prompt Payload
            </label>
            <textarea
              id="task-instructions"
              required
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Describe the exact deliverable, constraints, and expected output format..."
              className="w-full p-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[42px] px-4 rounded-xl bg-nova-bg border border-nova-border text-xs font-medium text-[#94A3B8] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingTask || isRouting}
              className="min-h-[42px] px-4 rounded-xl bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border text-xs font-medium text-white"
            >
              {autoRouteAssign ? 'Classify & Queue' : 'Add to Queue'}
            </button>
            <button
              type="button"
              disabled={creatingTask || isRouting}
              onClick={(e) => void handleCreateTask(e, true)}
              className="min-h-[42px] px-5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-50 text-xs font-medium text-white inline-flex items-center gap-1.5"
            >
              {creatingTask ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>{autoRouteAssign ? 'Route & Run Now' : 'Create & Run'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Segmented View Switch & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-nova-surface border border-nova-border self-start">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'queue'
                ? 'bg-nova-accent text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Task Queue ({workspace.tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('executions')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'executions'
                ? 'bg-nova-secondary text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Execution History ({workspace.executions.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 flex-1 md:max-w-lg">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks or outputs..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-nova-surface border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
            />
          </div>

          {tab === 'queue' && (
            <select
              aria-label="Filter by task status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | TaskStatus)
              }
              className="min-h-[42px] px-3.5 rounded-xl bg-nova-surface border border-nova-border text-xs font-medium text-white focus:outline-none focus:border-nova-accent"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          )}
        </div>
      </div>

      {/* Queue View */}
      {tab === 'queue' && (
        <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
          {filteredTasks.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-[#94A3B8]">
                No tasks match your current filter.
              </p>
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="min-h-[40px] px-4 rounded-xl bg-nova-accent text-xs font-medium text-white"
              >
                Create First Task
              </button>
            </div>
          ) : (
            <div className="divide-y divide-nova-border">
              {filteredTasks.map((task) => {
                const agent = getAgentDef(task.agentId);
                const isRunning = runningTaskIds.includes(task.id);
                const statusLabel = isRunning
                  ? 'Running'
                  : task.status.charAt(0).toUpperCase() + task.status.slice(1);
                const statusColor = isRunning
                  ? 'text-nova-accent-text'
                  : task.status === 'completed'
                    ? 'text-[#4ADE80]'
                    : task.status === 'failed'
                      ? 'text-[#F87171]'
                      : task.status === 'cancelled'
                        ? 'text-[#FBBF24]'
                        : 'text-[#94A3B8]';

                const routeSourceLabel =
                  task.routedBy === 'central-brain'
                    ? 'Central Brain'
                    : task.routedBy === 'automation'
                      ? 'Automation Workflow'
                      : task.routedBy === 'manager-auto'
                        ? 'Manager Routed'
                        : 'Direct Assignment';

                const canCancel =
                  isRunning ||
                  task.status === 'pending' ||
                  task.status === 'running';
                const latestExec = latestExecByTaskId.get(task.id);

                return (
                  <div
                    key={task.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-nova-elevated/40 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <AgentIcon icon={agent.icon} accent={agent.accent} />
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm sm:text-base font-medium text-white">
                          {task.title}
                        </div>
                        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed line-clamp-2">
                          {task.instructions}
                        </p>
                        {task.routingRationale && (
                          <p className="text-xs text-nova-secondary-text">
                            {task.routingRationale}
                          </p>
                        )}
                        {!isRunning &&
                          task.status === 'failed' &&
                          latestExec?.errorMessage && (
                            <p className="text-xs text-[#FCA5A5] leading-relaxed">
                              Last error: {latestExec.errorMessage}
                            </p>
                          )}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] pt-0.5">
                          <span className="text-[#CBD5E1]">{agent.name}</span>
                          <span aria-hidden="true">·</span>
                          <span>{routeSourceLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">
                            {task.priority} priority
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${statusColor}`}>
                            {statusLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {task.executionCount} runs
                          </span>
                          {latestExec && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedExecutionId(latestExec.id);
                                  setTab('executions');
                                }}
                                className="text-nova-accent-text hover:underline"
                              >
                                View Log
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => void handleRunTask(task.id, task.title)}
                        className="min-h-[40px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-50 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        {isRunning ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        <span>{isRunning ? 'Executing...' : 'Run Task'}</span>
                      </button>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => {
                            cancelTask(task.id);
                            setActionNotice({
                              tone: 'info',
                              text: `Cancelled "${task.title}".`,
                            });
                          }}
                          className="min-h-[40px] px-3 rounded-xl bg-[#1A0E16] hover:bg-[#2A1420] border border-[#DC2626]/40 text-xs font-medium text-[#FCA5A5] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const markingDone = task.status !== 'completed';
                          toggleTaskManualComplete(task.id);
                          setActionNotice({
                            tone: markingDone ? 'success' : 'info',
                            text: markingDone
                              ? `Marked "${task.title}" as completed.`
                              : `Reopened "${task.title}" to pending.`,
                          });
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-nova-bg hover:bg-nova-elevated border border-nova-border text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>
                          {task.status === 'completed' ? 'Reopen' : 'Mark Done'}
                        </span>
                      </button>

                      <button
                        type="button"
                        aria-label={`Delete ${task.title}`}
                        onClick={() => deleteTask(task.id)}
                        className="min-h-[40px] min-w-[40px] rounded-xl bg-nova-bg hover:bg-[#1F121B] border border-nova-border text-[#94A3B8] hover:text-[#F87171] inline-flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Execution History View */}
      {tab === 'executions' && (
        <div className="space-y-4">
          {workspace.executions.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={clearExecutionHistory}
                className="min-h-[36px] px-3 rounded-lg border border-nova-border text-xs text-[#94A3B8] hover:text-white"
              >
                Clear Execution Log
              </button>
            </div>
          )}

          {filteredExecutions.length === 0 ? (
            <div className="rounded-2xl bg-nova-surface border border-nova-border p-8 text-center space-y-3">
              <Clock className="h-6 w-6 text-[#64748B] mx-auto" />
              <div className="text-sm font-medium text-white">
                No execution records yet
              </div>
              <p className="text-xs text-[#94A3B8] max-w-md mx-auto leading-relaxed">
                Dispatch any task from Central Brain, Command Center, Chat,
                or Task Queue. Real server responses, cancellations, and latency
                will be logged here.
              </p>
              <button
                type="button"
                onClick={() => setTab('queue')}
                className="min-h-[40px] px-4 rounded-xl bg-nova-accent text-xs font-medium text-white"
              >
                Go to Task Queue
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Execution List */}
              <div className="lg:col-span-5 rounded-2xl bg-nova-surface border border-nova-border divide-y divide-nova-border overflow-hidden self-start">
                {filteredExecutions.map((rec) => {
                  const agent = getAgentDef(rec.agentId);
                  const active = selectedExecution?.id === rec.id;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedExecutionId(rec.id)}
                      className={`w-full p-4 text-left transition-colors space-y-1.5 ${
                        active ? 'bg-nova-elevated' : 'hover:bg-nova-elevated/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-white truncate">
                          {rec.taskTitle}
                        </span>
                        {rec.status === 'completed' ? (
                          <CheckCircle2 className="h-4 w-4 text-[#4ADE80] shrink-0" />
                        ) : rec.status === 'cancelled' ? (
                          <XCircle className="h-4 w-4 text-[#FBBF24] shrink-0" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-[#F87171] shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-[#94A3B8] flex items-center gap-2">
                        <span>{agent.shortName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {rec.latencyMs} ms
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{rec.status}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Execution Detail Output */}
              {selectedExecution && (
                <div className="lg:col-span-7 rounded-2xl bg-nova-surface border border-nova-border p-5 space-y-4">
                  <div className="pb-3.5 border-b border-nova-border space-y-1">
                    <div className="text-base font-semibold text-white">
                      {selectedExecution.taskTitle}
                    </div>
                    <div className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-2">
                      <span>{getAgentDef(selectedExecution.agentId).name}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {selectedExecution.routedBy === 'central-brain'
                          ? 'Central Brain'
                          : selectedExecution.routedBy === 'automation'
                            ? 'Automation'
                            : selectedExecution.routedBy === 'manager-auto'
                              ? 'Manager Routed'
                              : 'Direct'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">
                        {selectedExecution.modelUsed}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {selectedExecution.latencyMs} ms
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">
                        {selectedExecution.status}
                      </span>
                    </div>
                    {selectedExecution.routingRationale && (
                      <div className="text-xs text-nova-secondary-text pt-1">
                        {selectedExecution.routingRationale}
                      </div>
                    )}
                  </div>

                  {selectedExecution.status !== 'completed' ? (
                    <div
                      className={`p-4 rounded-xl border text-sm ${
                        selectedExecution.status === 'cancelled'
                          ? 'bg-nova-bg border-[#D97706]/40 text-[#FDE68A]'
                          : 'bg-[#1A0E16] border-[#DC2626]/40 text-[#FCA5A5]'
                      }`}
                    >
                      {selectedExecution.errorMessage ||
                        (selectedExecution.status === 'cancelled'
                          ? 'Task execution cancelled.'
                          : 'Execution failed.')}
                    </div>
                  ) : (
                    <div className="prose prose-invert prose-sm max-w-none prose-pre:bg-nova-bg prose-pre:border prose-pre:border-nova-border">
                      <Markdown>{selectedExecution.output}</Markdown>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
