'use client';

import React, {useEffect, useRef, useState} from 'react';
import Markdown from 'react-markdown';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  Copy,
  GitBranch,
  History,
  Loader2,
  Play,
  Plus,
  Send,
  Square,
  X,
} from 'lucide-react';
import type {AgentId} from '@/lib/nova/types';
import {AgentIcon} from './AgentIcon';
import {AgentStatusBadge} from './AgentStatusBadge';
import {useNovaWorkspace} from './NovaWorkspaceContext';

const STARTER_PROMPTS: Array<{
  label: string;
  agentId: AgentId;
  autoRoute?: boolean;
  prompt: string;
}> = [
  {
    label: 'Auto-Route Task',
    agentId: 'manager',
    autoRoute: true,
    prompt:
      'Audit our Next.js API authentication boundaries and recommend concrete secret isolation rules.',
  },
  {
    label: 'Architecture Review',
    agentId: 'developer',
    prompt:
      'Design a clean repository pattern in TypeScript so Aryans.AgenTs can switch from localStorage to PostgreSQL without touching React components.',
  },
  {
    label: 'Mobile UX Checklist',
    agentId: 'designer',
    prompt:
      'Provide a concise Android mobile-first ergonomics checklist for an AI operating system dashboard.',
  },
  {
    label: 'Multi-Agent Plan',
    agentId: 'manager',
    prompt:
      'Help me scope a weekly personal productivity workflow delegating tasks across Research, Planner, and Writer agents.',
  },
];

export function ChatView() {
  const {
    workspace,
    allAgents,
    getAgentDef,
    agentStatuses,
    activeThread,
    isStreaming,
    isRouting,
    selectThread,
    startNewThread,
    setThreadAgent,
    sendChatMessage,
    stopStreaming,
    createTask,
    submitTaskViaManager,
    setActiveNav,
  } = useNovaWorkspace();

  const [input, setInput] = useState('');
  const [draftAgent, setDraftAgent] = useState<AgentId>(
    workspace.settings.defaultAgentId,
  );
  const [autoRouteEnabled, setAutoRouteEnabled] = useState(true);
  const [threadsDrawerOpen, setThreadsDrawerOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedTaskMsgId, setSavedTaskMsgId] = useState<string | null>(null);
  const [taskFeedback, setTaskFeedback] = useState<string | null>(null);
  const [submittingTask, setSubmittingTask] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const selectedAgent: AgentId = activeThread?.agentId ?? draftAgent;

  const handleAgentChange = (nextAgent: AgentId) => {
    setDraftAgent(nextAgent);
    if (activeThread) {
      setThreadAgent(activeThread.id, nextAgent);
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [activeThread?.messages.length, isStreaming, isRouting]);

  const activeAgentDef = getAgentDef(selectedAgent);
  const activeAgentCfg = workspace.agentConfigs[selectedAgent];
  const activeAgentStatus = agentStatuses[selectedAgent] ?? {
    agentId: selectedAgent,
    status: 'Idle' as const,
    reason: 'Ready',
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming || isRouting) return;
    const prompt = input.trim();
    setInput('');
    setTaskFeedback(null);
    void sendChatMessage(prompt, selectedAgent, undefined, {
      autoRoute: autoRouteEnabled,
    });
  };

  const handleSubmitAsTask = async () => {
    const prompt = input.trim();
    if (!prompt || isStreaming || isRouting || submittingTask) return;
    setSubmittingTask(true);
    setTaskFeedback(null);
    try {
      const {task, execution, routing} = await submitTaskViaManager({
        prompt,
        agentId: autoRouteEnabled ? undefined : selectedAgent,
        autoRoute: autoRouteEnabled,
        runImmediately: true,
      });
      setInput('');
      const agentLabel = getAgentDef(task.agentId).name;
      const routeNote = routing ? ` (${routing.category})` : '';
      if (execution?.status === 'completed') {
        setTaskFeedback(
          `Completed via ${agentLabel}${routeNote} using ${execution.modelUsed} (${execution.latencyMs} ms).`,
        );
      } else if (execution?.status === 'cancelled') {
        setTaskFeedback(`Task routed to ${agentLabel}${routeNote} was cancelled.`);
      } else {
        setTaskFeedback(
          `Task failed on ${agentLabel}${routeNote}: ${execution?.errorMessage || 'Model unavailable.'}`,
        );
      }
    } catch (err) {
      setTaskFeedback(
        err instanceof Error ? err.message : 'Unable to submit task.',
      );
    } finally {
      setSubmittingTask(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isStreaming && !isRouting) {
        const prompt = input.trim();
        setInput('');
        setTaskFeedback(null);
        void sendChatMessage(prompt, selectedAgent, undefined, {
          autoRoute: autoRouteEnabled,
        });
      }
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSaveAsTask = (msgId: string, content: string, agentId: AgentId) => {
    const firstLine = content.split('\n')[0].replace(/^#+\s*/, '').trim();
    const title =
      firstLine.length > 64
        ? `${firstLine.slice(0, 64)}…`
        : firstLine || `Follow-up from ${getAgentDef(agentId).shortName}`;
    createTask({
      title,
      instructions: content,
      agentId,
      priority: 'normal',
    });
    setSavedTaskMsgId(msgId);
    setTimeout(() => setSavedTaskMsgId(null), 2000);
  };

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-5 min-h-[calc(100dvh-11rem)] lg:min-h-[calc(100dvh-9rem)]">
      {/* Desktop Thread List Column */}
      <aside className="hidden lg:flex lg:col-span-3 flex-col rounded-2xl bg-nova-surface border border-nova-border overflow-hidden max-h-[calc(100dvh-9rem)]">
        <div className="p-4 border-b border-nova-border flex items-center justify-between gap-2">
          <span className="font-display text-sm font-semibold text-white">
            Sessions
          </span>
          <button
            type="button"
            onClick={() => startNewThread(selectedAgent)}
            className="min-h-[34px] px-3 rounded-lg bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-nova-border">
          {workspace.conversations.length === 0 ? (
            <div className="p-5 text-xs text-[#64748B] leading-relaxed">
              No saved sessions yet. Send a message or submit a task to start.
            </div>
          ) : (
            workspace.conversations.map((thread) => {
              const isSelected = thread.id === activeThread?.id;
              const agent = getAgentDef(thread.agentId);
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => selectThread(thread.id)}
                  className={`w-full px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? 'bg-nova-elevated text-white'
                      : 'text-[#CBD5E1] hover:bg-nova-elevated/50'
                  }`}
                >
                  <div className="text-xs font-medium truncate">{thread.title}</div>
                  <div className="mt-1 text-[11px] text-[#64748B] flex items-center gap-1.5 truncate">
                    <span>{agent.shortName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{thread.messages.length} msgs</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-3 border-t border-nova-border">
          <button
            type="button"
            onClick={() => setActiveNav('history')}
            className="w-full min-h-[38px] rounded-lg hover:bg-nova-elevated text-xs text-[#94A3B8] hover:text-white flex items-center justify-center gap-1.5 transition-colors"
          >
            <History className="h-3.5 w-3.5" />
            <span>Open Full History</span>
          </button>
        </div>
      </aside>

      {/* Main Chat Pane */}
      <section className="lg:col-span-9 flex flex-col rounded-2xl bg-nova-surface border border-nova-border overflow-hidden flex-1 min-h-[70dvh] lg:max-h-[calc(100dvh-9rem)]">
        {/* Chat Toolbar */}
        <div className="px-4 sm:px-5 py-3 border-b border-nova-border flex flex-wrap items-center justify-between gap-3 bg-nova-surface">
          <div className="flex items-center gap-3 min-w-0">
            <AgentIcon
              icon={activeAgentDef.icon}
              accent={activeAgentDef.accent}
              size="sm"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <label htmlFor="chat-agent-router" className="sr-only">
                  Active Agent
                </label>
                <select
                  id="chat-agent-router"
                  value={selectedAgent}
                  onChange={(e) => handleAgentChange(e.target.value as AgentId)}
                  className="bg-transparent text-sm font-medium text-white focus:outline-none cursor-pointer pr-1"
                >
                  {allAgents.map((agent) => (
                    <option
                      key={agent.id}
                      value={agent.id}
                      className="bg-nova-surface text-white"
                    >
                      {agent.name} — {agent.specialty}
                    </option>
                  ))}
                </select>
                <AgentStatusBadge
                  status={activeAgentStatus.status}
                  paused={!activeAgentCfg?.enabled}
                  compact
                />
              </div>
              <div className="text-[11px] text-[#64748B]">
                {autoRouteEnabled
                  ? 'Manager Agent classifies and routes tasks automatically'
                  : `${activeAgentCfg?.thinkingLevel ?? 'medium'} reasoning · Direct specialist mode`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={autoRouteEnabled}
              onClick={() => setAutoRouteEnabled((v) => !v)}
              className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                autoRouteEnabled
                  ? 'bg-nova-accent/15 border-nova-accent/40 text-nova-accent-soft'
                  : 'bg-nova-bg border-nova-border text-[#94A3B8] hover:text-white'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>Manager Auto-Route</span>
            </button>

            <button
              type="button"
              onClick={() => setThreadsDrawerOpen(true)}
              className="lg:hidden min-h-[38px] px-3 rounded-lg bg-nova-elevated border border-nova-border text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5"
            >
              <History className="h-3.5 w-3.5" />
              <span>Sessions</span>
            </button>

            <button
              type="button"
              onClick={() => startNewThread(selectedAgent)}
              className="min-h-[38px] px-3 rounded-lg bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Chat</span>
            </button>
          </div>
        </div>

        {/* Messages Viewport */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {(!activeThread || activeThread.messages.length === 0) && (
            <div className="max-w-2xl mx-auto py-6 sm:py-10 space-y-6">
              <div className="space-y-2">
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                  {autoRouteEnabled
                    ? 'Aryans.AgenTs Central Chat'
                    : activeAgentDef.name}
                </h2>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  {autoRouteEnabled
                    ? 'Submit any question or task below. Manager Agent classifies the domain and routes execution to the right specialist module.'
                    : activeAgentDef.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      handleAgentChange(item.agentId);
                      void sendChatMessage(item.prompt, item.agentId, undefined, {
                        autoRoute: Boolean(item.autoRoute),
                      });
                    }}
                    className="p-4 rounded-xl bg-nova-bg hover:bg-nova-elevated border border-nova-border text-left transition-colors space-y-1.5 min-h-[44px]"
                  >
                    <div className="text-xs font-medium text-nova-accent-text">
                      {item.label} · {getAgentDef(item.agentId).shortName}
                    </div>
                    <div className="text-xs text-[#94A3B8] line-clamp-2 leading-relaxed">
                      {item.prompt}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isRouting && (
            <div className="rounded-xl bg-nova-bg border border-nova-accent/40 px-4 py-3 flex items-center gap-2.5 text-xs text-[#E2E8F0]">
              <Loader2 className="h-4 w-4 animate-spin text-nova-accent-text shrink-0" />
              <span>
                Manager Agent is classifying your request and selecting the
                appropriate specialist module...
              </span>
            </div>
          )}

          {activeThread?.messages.map((msg) => {
            const msgAgent = getAgentDef(msg.agentId);
            const isUser = msg.role === 'user';

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-full sm:max-w-[85%] rounded-2xl px-4 py-3.5 border ${
                    isUser
                      ? 'bg-nova-elevated border-nova-accent/40 text-white'
                      : msg.status === 'error'
                        ? 'bg-[#1A0E16] border-[#DC2626]/40 text-[#FCA5A5]'
                        : 'bg-nova-bg border-nova-border text-[#E2E8F0]'
                  }`}
                >
                  {/* Unboxed Header Metadata */}
                  <div className="flex items-center justify-between gap-4 mb-2 text-[11px] text-[#94A3B8]">
                    <span className="font-medium text-[#CBD5E1]">
                      {isUser ? workspace.settings.displayName : msgAgent.name}
                    </span>
                    <span className="font-mono tabular-nums text-[#64748B]">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {msg.latencyMs ? ` · ${msg.latencyMs} ms` : ''}
                    </span>
                  </div>

                  {/* Clean Manager Routing Trail for Routed Responses */}
                  {!isUser && msg.routedByManager && msg.routingSummary && (
                    <div className="mb-2.5 pb-2 border-b border-nova-border text-[11px] text-[#94A3B8]">
                      <span className="font-medium text-nova-secondary-text">
                        Manager Routed
                      </span>
                      {' · '}
                      <span>{msg.routingSummary}</span>
                    </div>
                  )}

                  {msg.status === 'error' ? (
                    <div className="flex items-start gap-2.5 text-sm leading-relaxed">
                      <AlertCircle className="h-4 w-4 text-[#F87171] shrink-0 mt-0.5" />
                      <span>{msg.errorMessage || msg.content}</span>
                    </div>
                  ) : isUser ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {msg.content}
                    </p>
                  ) : msg.content ? (
                    <div className="prose prose-invert prose-sm max-w-none prose-headings:font-display prose-pre:bg-nova-surface prose-pre:border prose-pre:border-nova-border prose-code:text-nova-accent-soft">
                      <Markdown>{msg.content}</Markdown>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                      <Loader2 className="h-4 w-4 animate-spin text-nova-accent-text" />
                      <span>Generating response via {msgAgent.shortName}...</span>
                    </div>
                  )}

                  {/* Message Actions for completed assistant messages */}
                  {!isUser && msg.status === 'complete' && msg.content && (
                    <div className="mt-3 pt-2.5 border-t border-nova-border flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[11px] font-mono text-[#64748B]">
                        {msg.modelUsed ?? 'gemini-helium'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.content)}
                          className="min-h-[34px] px-2.5 rounded-lg hover:bg-nova-elevated text-xs text-[#94A3B8] hover:text-white inline-flex items-center gap-1.5 transition-colors"
                        >
                          {copiedId === msg.id ? (
                            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveAsTask(msg.id, msg.content, msg.agentId)
                          }
                          className="min-h-[34px] px-2.5 rounded-lg hover:bg-nova-elevated text-xs text-[#94A3B8] hover:text-white inline-flex items-center gap-1.5 transition-colors"
                        >
                          {savedTaskMsgId === msg.id ? (
                            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                          ) : (
                            <BookmarkPlus className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {savedTaskMsgId === msg.id ? 'Saved Task' : 'Save as Task'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 border-t border-nova-border bg-nova-surface space-y-2.5"
        >
          {taskFeedback && (
            <div className="rounded-xl bg-nova-bg border border-nova-border px-3.5 py-2 text-xs text-[#E2E8F0] flex items-center justify-between gap-3">
              <span>{taskFeedback}</span>
              <button
                type="button"
                onClick={() => setActiveNav('tasks')}
                className="text-nova-accent-text hover:underline whitespace-nowrap shrink-0"
              >
                Open Tasks &amp; History
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                autoRouteEnabled
                  ? 'Submit a prompt or task for Manager Agent routing...'
                  : `Message ${activeAgentDef.name}...`
              }
              className="flex-1 min-h-[46px] max-h-36 px-4 py-3 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] resize-y focus:outline-none focus:border-nova-accent"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={stopStreaming}
                aria-label="Stop response"
                className="min-h-[46px] min-w-[46px] px-4 rounded-xl bg-nova-elevated hover:bg-nova-elevated-hover text-white text-sm font-medium inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
              >
                <Square className="h-4 w-4" />
                <span className="hidden sm:inline">Stop</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!input.trim() || isRouting || submittingTask}
                  onClick={() => void handleSubmitAsTask()}
                  title="Classify, queue in Task History, and execute"
                  className="min-h-[46px] px-3 sm:px-3.5 rounded-xl bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border disabled:opacity-40 text-xs sm:text-sm font-medium text-[#E2E8F0] inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors whitespace-nowrap"
                >
                  {submittingTask ? (
                    <Loader2 className="h-4 w-4 animate-spin text-nova-accent-text" />
                  ) : (
                    <Play className="h-3.5 w-3.5 text-nova-accent-text" />
                  )}
                  <span className="hidden sm:inline">Submit Task</span>
                </button>

                <button
                  type="submit"
                  disabled={!input.trim() || isRouting || submittingTask}
                  aria-label="Send message"
                  className="min-h-[46px] min-w-[46px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover disabled:opacity-40 text-white text-sm font-medium inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </>
            )}
          </div>
        </form>
      </section>

      {/* Mobile Sessions Drawer */}
      {threadsDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setThreadsDrawerOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div className="relative w-80 max-w-[85vw] bg-nova-surface border-r border-nova-border h-full flex flex-col">
            <div className="h-14 px-4 border-b border-nova-border flex items-center justify-between">
              <span className="font-display text-sm font-semibold text-white">
                Chat Sessions
              </span>
              <button
                type="button"
                onClick={() => setThreadsDrawerOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#94A3B8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-nova-border">
              {workspace.conversations.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    selectThread(thread.id);
                    setThreadsDrawerOpen(false);
                  }}
                  className={`w-full px-4 py-3.5 text-left ${
                    thread.id === activeThread?.id
                      ? 'bg-nova-elevated text-white'
                      : 'text-[#CBD5E1]'
                  }`}
                >
                  <div className="text-sm font-medium truncate">{thread.title}</div>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    {getAgentDef(thread.agentId).shortName} ·{' '}
                    {thread.messages.length} messages
                  </div>
                </button>
              ))}
              {workspace.conversations.length === 0 && (
                <div className="p-5 text-xs text-[#64748B]">
                  No sessions saved yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
