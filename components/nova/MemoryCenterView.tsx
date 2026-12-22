'use client';

import React, {useMemo, useState} from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  HardDrive,
  History,
  Hourglass,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {MemoryCategory} from '@/lib/nova/types';
import {useNovaWorkspace} from './NovaWorkspaceContext';

type MemoryTab =
  | 'memories'
  | 'temporary'
  | 'conversation_search'
  | 'project_history'
  | 'task_snapshot';
type MemoryFilter = 'all' | 'approved' | 'pending_approval' | MemoryCategory;

const CATEGORY_LABELS: Record<MemoryCategory, string> = {
  preference: 'User Preference',
  project_context: 'Project Context',
  decision: 'Decision Record',
  constraint: 'System Constraint',
};

export function MemoryCenterView() {
  const {
    workspace,
    getAgentDef,
    temporaryNotes,
    addTemporaryNote,
    deleteTemporaryNote,
    clearTemporaryNotes,
    promoteTemporaryNoteToMemory,
    addMemory,
    updateMemory,
    deleteMemory,
    deleteProjectHistoryEntry,
    clearProjectHistory,
    selectThread,
    setActiveNav,
  } = useNovaWorkspace();

  const [tab, setTab] = useState<MemoryTab>('memories');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<MemoryFilter>('all');

  // Create persistent memory form
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<MemoryCategory>('preference');
  const [newContent, setNewContent] = useState('');

  // Temporary session note form
  const [tempTitle, setTempTitle] = useState('');
  const [tempContent, setTempContent] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] =
    useState<MemoryCategory>('preference');
  const [editContent, setEditContent] = useState('');

  const approvedCount = useMemo(
    () => workspace.memories.filter((m) => m.approved).length,
    [workspace.memories],
  );
  const completedTasks = useMemo(
    () => workspace.tasks.filter((t) => t.status === 'completed'),
    [workspace.tasks],
  );
  const pendingTasks = useMemo(
    () =>
      workspace.tasks.filter(
        (t) => t.status === 'pending' || t.status === 'running',
      ),
    [workspace.tasks],
  );

  const filteredMemories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.memories.filter((m) => {
      if (filter === 'approved' && !m.approved) return false;
      if (filter === 'pending_approval' && m.approved) return false;
      if (
        (filter === 'preference' ||
          filter === 'project_context' ||
          filter === 'decision' ||
          filter === 'constraint') &&
        m.category !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        CATEGORY_LABELS[m.category].toLowerCase().includes(q)
      );
    });
  }, [workspace.memories, search, filter]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.conversations.filter((thread) => {
      if (!q) return true;
      return (
        thread.title.toLowerCase().includes(q) ||
        getAgentDef(thread.agentId).name.toLowerCase().includes(q) ||
        thread.messages.some((m) => m.content.toLowerCase().includes(q))
      );
    });
  }, [workspace.conversations, search, getAgentDef]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.projectHistory.filter((h) => {
      if (!q) return true;
      return (
        h.title.toLowerCase().includes(q) ||
        h.summary.toLowerCase().includes(q) ||
        h.categories.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [workspace.projectHistory, search]);

  const handleCreateMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    addMemory({
      title: newTitle,
      content: newContent,
      category: newCategory,
      approved: true,
    });
    setNewTitle('');
    setNewContent('');
    setNewCategory('preference');
    setShowCreate(false);
  };

  const handleCreateTempNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempContent.trim()) return;
    addTemporaryNote(tempTitle || 'Session Scratchpad', tempContent);
    setTempTitle('');
    setTempContent('');
  };

  const handleStartEdit = (id: string) => {
    const mem = workspace.memories.find((m) => m.id === id);
    if (!mem) return;
    setEditingId(id);
    setEditTitle(mem.title);
    setEditCategory(mem.category);
    setEditContent(mem.content);
  };

  const handleSaveEdit = (id: string) => {
    if (!editTitle.trim() || !editContent.trim()) return;
    updateMemory(id, {
      title: editTitle.trim(),
      category: editCategory,
      content: editContent.trim(),
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Memory &amp; Archive System
          </h2>
          <p className="text-sm text-[#94A3B8] mt-1">
            Strict separation between ephemeral session scratchpad context and
            persistent user-approved memories, plus searchable conversation archives.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreate((v) => !v);
            setTab('memories');
          }}
          className="min-h-[44px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          {showCreate ? (
            <>
              <X className="h-4 w-4" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>Add Persistent Memory</span>
            </>
          )}
        </button>
      </div>

      {/* Explicit Persistent vs Temporary Boundary Strip */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-xl bg-nova-surface border border-nova-border p-4 flex items-start gap-3">
          <HardDrive className="h-4 w-4 text-nova-accent-text shrink-0 mt-0.5" />
          <div className="text-xs text-[#94A3B8] leading-relaxed">
            <span className="font-medium text-white">
              Persistent Storage (Browser localStorage):
            </span>{' '}
            {approvedCount} approved memories, {workspace.projectHistory.length}{' '}
            project milestones, and {workspace.conversations.length} conversations
            remain saved across reloads on this device.
          </div>
        </div>
        <div className="rounded-xl bg-nova-surface border border-nova-border p-4 flex items-start gap-3">
          <Hourglass className="h-4 w-4 text-nova-secondary-text shrink-0 mt-0.5" />
          <div className="text-xs text-[#94A3B8] leading-relaxed">
            <span className="font-medium text-white">
              Temporary Session Memory (In-Memory Only):
            </span>{' '}
            {temporaryNotes.length} active scratchpad note(s). Used in this tab
            session only and automatically discarded when you close or reload.
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl bg-nova-surface border border-nova-border p-4">
          <div className="text-xs text-[#94A3B8]">Approved Memories</div>
          <div className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
            {approvedCount}
          </div>
          <div className="mt-0.5 text-xs text-[#64748B]">
            Injected into Brain &amp; Chat
          </div>
        </div>
        <div className="rounded-xl bg-nova-surface border border-nova-border p-4">
          <div className="text-xs text-[#94A3B8]">Temporary Notes</div>
          <div className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
            {temporaryNotes.length}
          </div>
          <div className="mt-0.5 text-xs text-[#64748B]">
            Cleared on page reload
          </div>
        </div>
        <div className="rounded-xl bg-nova-surface border border-nova-border p-4">
          <div className="text-xs text-[#94A3B8]">Saved Conversations</div>
          <div className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
            {workspace.conversations.length}
          </div>
          <div className="mt-0.5 text-xs text-[#64748B]">
            Full-text searchable
          </div>
        </div>
        <div className="rounded-xl bg-nova-surface border border-nova-border p-4">
          <div className="text-xs text-[#94A3B8]">Remembered Tasks</div>
          <div className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
            {completedTasks.length} / {pendingTasks.length}
          </div>
          <div className="mt-0.5 text-xs text-[#64748B]">
            Completed · Pending
          </div>
        </div>
      </section>

      {/* Create Memory Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateMemory}
          className="rounded-2xl bg-nova-surface border border-nova-accent/40 p-5 space-y-4"
        >
          <div className="font-display text-base font-semibold text-white">
            Save Approved Persistent Memory
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-7 space-y-1.5">
              <label
                htmlFor="mem-title"
                className="block text-xs font-medium text-[#94A3B8]"
              >
                Memory Title
              </label>
              <input
                id="mem-title"
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Prefer PostgreSQL + Drizzle for Phase 2"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
              />
            </div>

            <div className="md:col-span-5 space-y-1.5">
              <label
                htmlFor="mem-category"
                className="block text-xs font-medium text-[#94A3B8]"
              >
                Category
              </label>
              <select
                id="mem-category"
                value={newCategory}
                onChange={(e) =>
                  setNewCategory(e.target.value as MemoryCategory)
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              >
                <option value="preference">User Preference</option>
                <option value="project_context">Project Context</option>
                <option value="decision">Decision Record</option>
                <option value="constraint">System Constraint</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="mem-content"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Details / Guidance
            </label>
            <textarea
              id="mem-content"
              required
              rows={3}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Write the exact preference, architectural decision, or rule NOVA should remember..."
              className="w-full p-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5">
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
              Save &amp; Approve
            </button>
          </div>
        </form>
      )}

      {/* Navigation Tabs + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-nova-surface border border-nova-border self-start gap-1">
          <button
            type="button"
            onClick={() => setTab('memories')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'memories'
                ? 'bg-nova-accent text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Persistent ({workspace.memories.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('temporary')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'temporary'
                ? 'bg-nova-secondary text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Temporary ({temporaryNotes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('conversation_search')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'conversation_search'
                ? 'bg-nova-elevated text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Conversations ({workspace.conversations.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('project_history')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'project_history'
                ? 'bg-nova-elevated text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Project History ({workspace.projectHistory.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('task_snapshot')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'task_snapshot'
                ? 'bg-nova-elevated text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Task Memory ({workspace.tasks.length})
          </button>
        </div>

        {(tab === 'memories' ||
          tab === 'project_history' ||
          tab === 'conversation_search') && (
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1 lg:max-w-lg">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search memories, project history, or chats..."
                className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-nova-surface border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
              />
            </div>

            {tab === 'memories' && (
              <select
                aria-label="Filter memories"
                value={filter}
                onChange={(e) => setFilter(e.target.value as MemoryFilter)}
                className="min-h-[42px] px-3.5 rounded-xl bg-nova-surface border border-nova-border text-xs font-medium text-white focus:outline-none focus:border-nova-accent"
              >
                <option value="all">All Memories</option>
                <option value="approved">Approved Only</option>
                <option value="pending_approval">Pending Approval</option>
                <option value="preference">User Preferences</option>
                <option value="project_context">Project Context</option>
                <option value="decision">Decisions</option>
                <option value="constraint">Constraints</option>
              </select>
            )}
          </div>
        )}
      </div>

      {/* Tab 1: Saved Persistent Memories */}
      {tab === 'memories' && (
        <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
          {filteredMemories.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-[#94A3B8]">
                No saved memories match your filter.
              </p>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="min-h-[40px] px-4 rounded-xl bg-nova-accent text-xs font-medium text-white"
              >
                Add First Memory
              </button>
            </div>
          ) : (
            <div className="divide-y divide-nova-border">
              {filteredMemories.map((mem) => {
                const isEditing = editingId === mem.id;
                return (
                  <div key={mem.id} className="p-5 space-y-3">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="min-h-[42px] px-3 rounded-xl bg-nova-bg border border-nova-accent text-sm text-white focus:outline-none"
                          />
                          <select
                            value={editCategory}
                            onChange={(e) =>
                              setEditCategory(e.target.value as MemoryCategory)
                            }
                            className="min-h-[42px] px-3 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none"
                          >
                            <option value="preference">User Preference</option>
                            <option value="project_context">
                              Project Context
                            </option>
                            <option value="decision">Decision Record</option>
                            <option value="constraint">System Constraint</option>
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full p-3 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[38px] px-3 rounded-lg bg-nova-bg border border-nova-border text-xs text-[#94A3B8]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(mem.id)}
                            className="min-h-[38px] px-4 rounded-lg bg-nova-accent text-xs font-medium text-white"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                            <span className="font-medium text-nova-accent-text">
                              {CATEGORY_LABELS[mem.category]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                mem.approved
                                  ? 'text-[#4ADE80] font-medium'
                                  : 'text-[#FBBF24] font-medium'
                              }
                            >
                              {mem.approved
                                ? 'User-Approved'
                                : 'Pending Approval'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {mem.source === 'brain_suggested'
                                ? 'Proposed by Brain'
                                : 'Created by User'}
                            </span>
                          </div>
                          <div className="text-sm sm:text-base font-medium text-white">
                            {mem.title}
                          </div>
                          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                            {mem.content}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateMemory(mem.id, {approved: !mem.approved})
                            }
                            className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                              mem.approved
                                ? 'bg-nova-bg border-nova-border text-[#94A3B8] hover:text-white'
                                : 'bg-nova-accent hover:bg-nova-accent-hover border-nova-accent text-white'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>
                              {mem.approved ? 'Unapprove' : 'Approve'}
                            </span>
                          </button>

                          <button
                            type="button"
                            aria-label={`Edit ${mem.title}`}
                            onClick={() => handleStartEdit(mem.id)}
                            className="min-h-[38px] min-w-[38px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center transition-colors"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            aria-label={`Delete ${mem.title}`}
                            onClick={() => deleteMemory(mem.id)}
                            className="min-h-[38px] min-w-[38px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Ephemeral Temporary Session Notes */}
      {tab === 'temporary' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateTempNote}
            className="rounded-2xl bg-nova-surface border border-nova-border p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-medium text-white">
                Temporary Session Scratchpad (Not Saved to Disk)
              </div>
              {temporaryNotes.length > 0 && (
                <button
                  type="button"
                  onClick={clearTemporaryNotes}
                  className="text-xs text-[#94A3B8] hover:text-white"
                >
                  Clear All Session Notes
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={tempTitle}
                onChange={(e) => setTempTitle(e.target.value)}
                placeholder="Note label (e.g., Debug constraint)"
                className="min-h-[42px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              />
              <input
                type="text"
                required
                value={tempContent}
                onChange={(e) => setTempContent(e.target.value)}
                placeholder="Temporary context active only until tab closes..."
                className="sm:col-span-2 min-h-[42px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-nova-secondary hover:opacity-90 text-xs font-medium text-white"
              >
                Add Session Note
              </button>
            </div>
          </form>

          <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
            {temporaryNotes.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#94A3B8]">
                No temporary session notes yet. Anything added here stays active
                for Chat, Brain, and Workflows during this session only and disappears
                on reload.
              </div>
            ) : (
              <div className="divide-y divide-nova-border">
                {temporaryNotes.map((note) => (
                  <div
                    key={note.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-nova-secondary-text font-medium">
                        Session-Only · Expires on reload
                      </div>
                      <div className="text-sm font-medium text-white">
                        {note.title}
                      </div>
                      <p className="text-xs text-[#CBD5E1]">{note.content}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          promoteTemporaryNoteToMemory(
                            note.id,
                            'project_context',
                          )
                        }
                        className="min-h-[36px] px-3 rounded-lg bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        <span>Promote to Persistent</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Delete temporary note"
                        onClick={() => deleteTemporaryNote(note.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 3: Searchable Conversation Archive */}
      {tab === 'conversation_search' && (
        <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <History className="h-6 w-6 text-[#64748B] mx-auto" />
              <div className="text-sm font-medium text-white">
                No matching conversations found
              </div>
              <p className="text-xs text-[#94A3B8]">
                Try a different keyword or start a session in Agent Chat.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-nova-border">
              {filteredConversations.map((thread) => {
                const agent = getAgentDef(thread.agentId);
                const lastMsg = thread.messages[thread.messages.length - 1];
                return (
                  <div
                    key={thread.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs text-[#94A3B8]">
                        {agent.name} · {thread.messages.length} messages ·{' '}
                        <span className="font-mono tabular-nums">
                          {new Date(thread.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-white truncate">
                        {thread.title}
                      </div>
                      {lastMsg && (
                        <p className="text-xs text-[#CBD5E1] line-clamp-2">
                          {lastMsg.content}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        selectThread(thread.id);
                        setActiveNav('chat');
                      }}
                      className="min-h-[38px] px-3.5 rounded-lg bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white whitespace-nowrap self-start sm:self-auto"
                    >
                      Open in Chat
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 4: Project History */}
      {tab === 'project_history' && (
        <div className="space-y-4">
          {workspace.projectHistory.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={clearProjectHistory}
                className="min-h-[36px] px-3 rounded-lg border border-nova-border text-xs text-[#94A3B8] hover:text-white"
              >
                Clear Project History
              </button>
            </div>
          )}

          <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
            {filteredHistory.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Clock className="h-6 w-6 text-[#64748B] mx-auto" />
                <div className="text-sm font-medium text-white">
                  No project history entries yet
                </div>
                <p className="text-xs text-[#94A3B8] max-w-md mx-auto leading-relaxed">
                  Executed Central Brain orchestrations and Automation
                  workflows are automatically recorded here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-nova-border">
                {filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-2">
                        <span
                          className={`capitalize font-medium ${
                            item.outcome === 'completed'
                              ? 'text-[#4ADE80]'
                              : item.outcome === 'cancelled'
                                ? 'text-[#FBBF24]'
                                : 'text-[#F87171]'
                          }`}
                        >
                          {item.outcome}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.categories.join(', ')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="text-sm sm:text-base font-medium text-white">
                        {item.title}
                      </div>
                      <p className="text-xs text-[#94A3B8] leading-relaxed">
                        {item.summary}
                      </p>
                      <div className="text-xs text-[#64748B]">
                        Agents:{' '}
                        {item.agentsInvolved
                          .map((id) => getAgentDef(id).shortName)
                          .join(' · ')}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label="Delete project history entry"
                      onClick={() => deleteProjectHistoryEntry(item.id)}
                      className="min-h-[38px] min-w-[38px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 5: Remembered Completed & Pending Tasks */}
      {tab === 'task_snapshot' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
            <div className="px-5 py-4 border-b border-nova-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Remembered Completed Tasks ({completedTasks.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('tasks')}
                className="text-xs text-nova-accent-text hover:underline"
              >
                Open Task History
              </button>
            </div>
            <div className="divide-y divide-nova-border">
              {completedTasks.length === 0 ? (
                <div className="p-6 text-xs text-[#64748B]">
                  No completed tasks recorded yet.
                </div>
              ) : (
                completedTasks.map((t) => (
                  <div key={t.id} className="px-5 py-3.5 space-y-1">
                    <div className="text-sm font-medium text-white">
                      {t.title}
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      {getAgentDef(t.agentId).name} · {t.executionCount} run(s)
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-nova-surface border border-nova-border overflow-hidden">
            <div className="px-5 py-4 border-b border-nova-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#FBBF24]" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Remembered Pending &amp; Active Tasks ({pendingTasks.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('tasks')}
                className="text-xs text-nova-accent-text hover:underline"
              >
                Manage Queue
              </button>
            </div>
            <div className="divide-y divide-nova-border">
              {pendingTasks.length === 0 ? (
                <div className="p-6 text-xs text-[#64748B]">
                  No pending tasks in queue.
                </div>
              ) : (
                pendingTasks.map((t) => (
                  <div key={t.id} className="px-5 py-3.5 space-y-1">
                    <div className="text-sm font-medium text-white">
                      {t.title}
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      {getAgentDef(t.agentId).name} · {t.priority} priority ·{' '}
                      <span className="capitalize">{t.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
