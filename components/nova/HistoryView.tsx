'use client';

import React, {useMemo, useState} from 'react';
import {
  Download,
  MessageSquare,
  Pencil,
  Pin,
  Search,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import type {AgentId} from '@/lib/nova/types';
import {AgentIcon} from './AgentIcon';
import {useNovaWorkspace} from './NovaWorkspaceContext';

export function HistoryView() {
  const {
    workspace,
    allAgents,
    getAgentDef,
    selectThread,
    setActiveNav,
    deleteThread,
    togglePinThread,
    renameThread,
    startNewThread,
  } = useNovaWorkspace();

  const [query, setQuery] = useState('');
  const [agentFilter, setAgentFilter] = useState<'all' | AgentId>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const sortedThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...workspace.conversations]
      .filter((t) => {
        if (agentFilter !== 'all' && t.agentId !== agentFilter) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.messages.some((m) => m.content.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [workspace.conversations, query, agentFilter]);

  const handleOpenThread = (threadId: string) => {
    selectThread(threadId);
    setActiveNav('chat');
  };

  const handleExportMarkdown = (threadId: string) => {
    const thread = workspace.conversations.find((c) => c.id === threadId);
    if (!thread) return;
    const md = [
      `# ${thread.title}`,
      `Agent: ${getAgentDef(thread.agentId).name}`,
      `Updated: ${new Date(thread.updatedAt).toLocaleString()}`,
      '',
      ...thread.messages.map(
        (m) =>
          `## ${m.role === 'user' ? workspace.settings.displayName : getAgentDef(m.agentId).name}\n\n${m.content}\n`,
      ),
    ].join('\n');

    const blob = new Blob([md], {type: 'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${thread.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nova-session'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Conversation History
          </h2>
          <p className="text-sm text-[#94A3B8] mt-1">
            Resume previous NOVA sessions, pin key threads, or export transcripts
            as Markdown.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            startNewThread(workspace.settings.defaultAgentId);
            setActiveNav('chat');
          }}
          className="min-h-[42px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <MessageSquare className="h-4 w-4" />
          <span>New Conversation</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles and message content..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-nova-surface border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
          />
        </div>

        <select
          aria-label="Filter conversations by agent"
          value={agentFilter}
          onChange={(e) => setAgentFilter(e.target.value as 'all' | AgentId)}
          className="min-h-[44px] px-3.5 rounded-xl bg-nova-surface border border-nova-border text-xs font-medium text-white focus:outline-none focus:border-nova-accent"
        >
          <option value="all">All Agents</option>
          {allAgents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* Conversation List */}
      <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
        {sortedThreads.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-[#94A3B8]">
              {workspace.conversations.length === 0
                ? 'No conversation history recorded yet.'
                : 'No conversations match your search criteria.'}
            </p>
            <button
              type="button"
              onClick={() => {
                startNewThread(workspace.settings.defaultAgentId);
                setActiveNav('chat');
              }}
              className="min-h-[40px] px-4 rounded-xl bg-nova-accent text-xs font-medium text-white"
            >
              Start a Chat Session
            </button>
          </div>
        ) : (
          <div className="divide-y divide-nova-border">
            {sortedThreads.map((thread) => {
              const agent = getAgentDef(thread.agentId);
              const lastMsg = thread.messages[thread.messages.length - 1];
              const isEditing = editingId === thread.id;

              return (
                <div
                  key={thread.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-nova-elevated/40 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <AgentIcon icon={agent.icon} accent={agent.accent} />
                    <div className="min-w-0 flex-1 space-y-1">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            className="flex-1 min-h-[36px] px-3 rounded-lg bg-nova-bg border border-nova-accent text-sm text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label="Save title"
                            onClick={() => {
                              renameThread(thread.id, draftTitle);
                              setEditingId(null);
                            }}
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-accent text-white flex items-center justify-center"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel rename"
                            onClick={() => setEditingId(null)}
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] flex items-center justify-center"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenThread(thread.id)}
                          className="text-left text-sm sm:text-base font-medium text-white hover:text-nova-accent-text transition-colors truncate block max-w-full"
                        >
                          {thread.pinned ? 'Pinned · ' : ''}
                          {thread.title}
                        </button>
                      )}

                      {lastMsg && (
                        <p className="text-xs text-[#94A3B8] line-clamp-1">
                          {lastMsg.content}
                        </p>
                      )}

                      <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
                        <span>{agent.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {thread.messages.length} messages
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(thread.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenThread(thread.id)}
                      className="min-h-[38px] px-3.5 rounded-lg bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white transition-colors whitespace-nowrap"
                    >
                      Resume
                    </button>

                    <button
                      type="button"
                      aria-label={thread.pinned ? 'Unpin session' : 'Pin session'}
                      onClick={() => togglePinThread(thread.id)}
                      className={`min-h-[38px] min-w-[38px] rounded-lg border flex items-center justify-center transition-colors ${
                        thread.pinned
                          ? 'bg-nova-secondary/20 border-nova-secondary/40 text-nova-secondary-text'
                          : 'bg-nova-bg border-nova-border text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <Pin className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      aria-label="Rename session"
                      onClick={() => {
                        setEditingId(thread.id);
                        setDraftTitle(thread.title);
                      }}
                      className="min-h-[38px] min-w-[38px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      aria-label="Export session markdown"
                      onClick={() => handleExportMarkdown(thread.id)}
                      className="min-h-[38px] min-w-[38px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center transition-colors"
                    >
                      <Download className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      aria-label="Delete session"
                      onClick={() => deleteThread(thread.id)}
                      className="min-h-[38px] min-w-[38px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center transition-colors"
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
    </div>
  );
}
