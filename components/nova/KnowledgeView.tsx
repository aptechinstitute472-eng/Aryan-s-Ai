'use client';

import React, {useMemo, useRef, useState} from 'react';
import Markdown from 'react-markdown';
import {
  BookOpen,
  Brain,
  Check,
  Copy,
  Download,
  FileText,
  FolderUp,
  MessageSquare,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {KnowledgeCategory} from '@/lib/nova/types';
import {useNovaWorkspace} from './NovaWorkspaceContext';

type KnowledgeTab = 'notes' | 'files';

const CATEGORY_LABELS: Record<KnowledgeCategory, string> = {
  architecture: 'Architecture',
  sop: 'SOP / Runbook',
  api_reference: 'API Reference',
  research_brief: 'Research Brief',
  project_note: 'Project Note',
};

const MAX_FILE_BYTES = 512 * 1024; // 512 KB safe text file cap

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function KnowledgeView() {
  const {
    workspace,
    createKnowledgeNote,
    updateKnowledgeNote,
    deleteKnowledgeNote,
    addKnowledgeFile,
    deleteKnowledgeFile,
    openChatWithAgent,
    openBrainWithObjective,
  } = useNovaWorkspace();

  const [tab, setTab] = useState<KnowledgeTab>('notes');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | KnowledgeCategory
  >('all');

  // Note creation / editing
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCategory, setNoteCategory] =
    useState<KnowledgeCategory>('architecture');
  const [noteTags, setNoteTags] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [notePinned, setNotePinned] = useState(false);

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadCategory, setUploadCategory] =
    useState<KnowledgeCategory>('project_note');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...workspace.knowledgeNotes]
      .filter((n) => {
        if (categoryFilter !== 'all' && n.category !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });
  }, [workspace.knowledgeNotes, search, categoryFilter]);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.knowledgeFiles.filter((f) => {
      if (categoryFilter !== 'all' && f.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) || f.content.toLowerCase().includes(q)
      );
    });
  }, [workspace.knowledgeFiles, search, categoryFilter]);

  const activeNote = useMemo(
    () =>
      filteredNotes.find((n) => n.id === selectedNoteId) ??
      filteredNotes[0] ??
      null,
    [filteredNotes, selectedNoteId],
  );

  const activeFile = useMemo(
    () =>
      filteredFiles.find((f) => f.id === selectedFileId) ??
      filteredFiles[0] ??
      null,
    [filteredFiles, selectedFileId],
  );

  const resetNoteForm = () => {
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteCategory('architecture');
    setNoteTags('');
    setNoteContent('');
    setNotePinned(false);
    setShowNoteForm(false);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    const parsedTags = noteTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (editingNoteId) {
      updateKnowledgeNote(editingNoteId, {
        title: noteTitle.trim(),
        category: noteCategory,
        tags: parsedTags,
        content: noteContent.trim(),
        pinned: notePinned,
      });
      setSelectedNoteId(editingNoteId);
    } else {
      const created = createKnowledgeNote({
        title: noteTitle,
        category: noteCategory,
        tags: parsedTags,
        content: noteContent,
        pinned: notePinned,
      });
      setSelectedNoteId(created.id);
    }
    resetNoteForm();
  };

  const handleEditNote = (id: string) => {
    const note = workspace.knowledgeNotes.find((n) => n.id === id);
    if (!note) return;
    setEditingNoteId(id);
    setNoteTitle(note.title);
    setNoteCategory(note.category);
    setNoteTags(note.tags.join(', '));
    setNoteContent(note.content);
    setNotePinned(note.pinned);
    setShowNoteForm(true);
    setTab('notes');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setFileError(
        `File "${file.name}" is ${formatBytes(file.size)}. Maximum text file size for browser storage is ${formatBytes(MAX_FILE_BYTES)}.`,
      );
      return;
    }

    try {
      const content = await file.text();
      if (content.includes('\u0000')) {
        setFileError(
          `Binary file "${file.name}" cannot be indexed as text. Upload .md, .txt, .json, .ts, .csv, or code files.`,
        );
        return;
      }
      const created = addKnowledgeFile({
        name: file.name,
        mimeType: file.type || 'text/plain',
        sizeBytes: file.size,
        category: uploadCategory,
        content,
      });
      setSelectedFileId(created.id);
      setTab('files');
    } catch {
      setFileError(`Unable to read "${file.name}".`);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = (filename: string, content: string) => {
    const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Knowledge Center
          </h2>
          <p className="text-sm text-[#94A3B8] mt-1">
            Organize project documentation, SOPs, and local reference files.
            Search across notes or dispatch any doc straight to Knowledge Agent or
            Central Brain.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.markdown,.json,.ts,.tsx,.js,.jsx,.css,.csv,.yml,.yaml,.sql,.log"
            onChange={(e) => void handleFileUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-3.5 rounded-xl bg-nova-surface hover:bg-nova-elevated border border-nova-border text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <FolderUp className="h-3.5 w-3.5" />
            <span>Upload File</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetNoteForm();
              setShowNoteForm((v) => !v);
              setTab('notes');
            }}
            className="min-h-[42px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {/* Note Form */}
      {showNoteForm && (
        <form
          onSubmit={handleSaveNote}
          className="rounded-2xl bg-nova-surface border border-nova-accent/40 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">
              {editingNoteId
                ? 'Edit Documentation Note'
                : 'Create Project Note'}
            </h3>
            <button
              type="button"
              onClick={resetNoteForm}
              aria-label="Close note form"
              className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Note Title
              </label>
              <input
                type="text"
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="e.g., Auth Middleware Architecture"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Category
              </label>
              <select
                value={noteCategory}
                onChange={(e) =>
                  setNoteCategory(e.target.value as KnowledgeCategory)
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={noteTags}
                onChange={(e) => setNoteTags(e.target.value)}
                placeholder="nextjs, security, postgres"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white focus:outline-none focus:border-nova-accent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">
              Markdown Content
            </label>
            <textarea
              required
              rows={6}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="# Heading&#10;&#10;Document your architecture decisions, runbooks, or specs..."
              className="w-full p-3.5 rounded-xl bg-nova-bg border border-nova-border text-sm text-white font-mono leading-relaxed focus:outline-none focus:border-nova-accent"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={notePinned}
                onChange={(e) => setNotePinned(e.target.checked)}
                className="h-4 w-4 rounded accent-nova-accent"
              />
              <span>Pin to top of Knowledge Center</span>
            </label>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={resetNoteForm}
                className="min-h-[42px] px-4 rounded-xl bg-nova-bg border border-nova-border text-xs font-medium text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white"
              >
                {editingNoteId ? 'Save Changes' : 'Save Note'}
              </button>
            </div>
          </div>
        </form>
      )}

      {fileError && (
        <div className="rounded-xl bg-[#1A0E16] border border-[#DC2626]/40 px-4 py-3 text-xs text-[#FCA5A5]">
          {fileError}
        </div>
      )}

      {/* Tabs + Search + Category Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-nova-surface border border-nova-border self-start gap-1">
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'notes'
                ? 'bg-nova-accent text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Notes &amp; Docs ({workspace.knowledgeNotes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('files')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'files'
                ? 'bg-nova-secondary text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Uploaded Files ({workspace.knowledgeFiles.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 flex-1 lg:max-w-xl">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, tags, or uploaded file contents..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-nova-surface border border-nova-border text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-nova-accent"
            />
          </div>

          <select
            aria-label="Filter knowledge by category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | KnowledgeCategory)
            }
            className="min-h-[42px] px-3.5 rounded-xl bg-nova-surface border border-nova-border text-xs font-medium text-white focus:outline-none focus:border-nova-accent"
          >
            <option value="all">All Categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ---------------- TAB 1: NOTES & DOCUMENTATION ---------------- */}
      {tab === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <aside className="lg:col-span-4 rounded-2xl bg-nova-surface border border-nova-border overflow-hidden self-start divide-y divide-nova-border">
            {filteredNotes.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <BookOpen className="h-6 w-6 text-[#64748B] mx-auto" />
                <p className="text-xs text-[#94A3B8]">
                  No notes match your search filter.
                </p>
              </div>
            ) : (
              filteredNotes.map((note) => {
                const isSel = activeNote?.id === note.id;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => setSelectedNoteId(note.id)}
                    className={`w-full p-4 text-left transition-colors space-y-1 ${
                      isSel ? 'bg-nova-elevated' : 'hover:bg-nova-elevated/40'
                    }`}
                  >
                    <div className="text-xs text-nova-accent-text flex items-center gap-1.5">
                      <span>{CATEGORY_LABELS[note.category]}</span>
                      {note.pinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-nova-secondary-text">
                            Pinned
                          </span>
                        </>
                      )}
                    </div>
                    <div className="text-sm font-medium text-white truncate">
                      {note.title}
                    </div>
                    {note.tags.length > 0 && (
                      <div className="text-[11px] text-[#64748B] truncate">
                        {note.tags.join(' · ')}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </aside>

          <section className="lg:col-span-8">
            {activeNote ? (
              <div className="rounded-2xl bg-nova-surface border border-nova-border p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-nova-border">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-2">
                      <span className="text-nova-accent-text font-medium">
                        {CATEGORY_LABELS[activeNote.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Updated{' '}
                        {new Date(activeNote.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {activeNote.title}
                    </h3>
                    {activeNote.tags.length > 0 && (
                      <div className="text-xs text-[#64748B]">
                        Tags: {activeNote.tags.join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                      onClick={() =>
                        updateKnowledgeNote(activeNote.id, {
                          pinned: !activeNote.pinned,
                        })
                      }
                      className={`min-h-[36px] min-w-[36px] rounded-lg border flex items-center justify-center ${
                        activeNote.pinned
                          ? 'bg-nova-secondary/20 border-nova-secondary/40 text-nova-secondary-text'
                          : 'bg-nova-bg border-nova-border text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Edit note"
                      onClick={() => handleEditNote(activeNote.id)}
                      className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Download note as markdown"
                      onClick={() =>
                        handleDownload(
                          `${activeNote.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'note'}.md`,
                          activeNote.content,
                        )
                      }
                      className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-white flex items-center justify-center"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete note"
                      onClick={() => deleteKnowledgeNote(activeNote.id)}
                      className="min-h-[36px] min-w-[36px] rounded-lg bg-nova-bg border border-nova-border text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="prose prose-invert prose-sm max-w-none prose-headings:font-display prose-pre:bg-nova-bg prose-pre:border prose-pre:border-nova-border">
                  <Markdown>{activeNote.content}</Markdown>
                </div>

                <div className="pt-4 border-t border-nova-border flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(activeNote.id, activeNote.content)
                    }
                    className="min-h-[38px] px-3 rounded-lg bg-nova-bg border border-nova-border text-xs font-medium text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5"
                  >
                    {copiedId === activeNote.id ? (
                      <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedId === activeNote.id ? 'Copied' : 'Copy Text'}
                    </span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openChatWithAgent(
                          'knowledge',
                          `Use this Knowledge Base document ("${activeNote.title}") to summarize actionable takeaways and open questions:\n\n${activeNote.content}`,
                        )
                      }
                      className="min-h-[38px] px-3.5 rounded-lg bg-nova-elevated hover:bg-nova-elevated-hover border border-nova-border text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-nova-accent-text" />
                      <span>Ask Knowledge Agent</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openBrainWithObjective(
                          `Plan next implementation steps based on Knowledge Base doc "${activeNote.title}":\n\n${activeNote.content.slice(0, 1200)}`,
                        )
                      }
                      className="min-h-[38px] px-3.5 rounded-lg bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Brain className="h-3.5 w-3.5" />
                      <span>Send to Central Brain</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-nova-surface border border-nova-border p-8 text-center text-sm text-[#94A3B8]">
                Select or create a project note to view formatted documentation.
              </div>
            )}
          </section>
        </div>
      )}

      {/* ---------------- TAB 2: LOCAL FILE MANAGEMENT ---------------- */}
      {tab === 'files' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-nova-surface border border-nova-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#94A3B8]">
              Upload text, Markdown, JSON, TypeScript, CSS, CSV, or YAML files (max{' '}
              {formatBytes(MAX_FILE_BYTES)} per file, stored locally in your
              browser).
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label="Category for uploaded file"
                value={uploadCategory}
                onChange={(e) =>
                  setUploadCategory(e.target.value as KnowledgeCategory)
                }
                className="min-h-[40px] px-3 rounded-xl bg-nova-bg border border-nova-border text-xs text-white focus:outline-none focus:border-nova-accent"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-4 rounded-xl bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <FolderUp className="h-3.5 w-3.5" />
                <span>Choose File</span>
              </button>
            </div>
          </div>

          {filteredFiles.length === 0 ? (
            <section className="rounded-2xl bg-nova-surface border border-nova-border p-8 text-center space-y-2">
              <FileText className="h-7 w-7 text-[#64748B] mx-auto" />
              <div className="text-sm font-medium text-white">
                No uploaded files in Knowledge Center
              </div>
              <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
                Upload local project specs, configs, or logs to inspect contents,
                search text, or send straight to an AI agent.
              </p>
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <aside className="lg:col-span-4 rounded-2xl bg-nova-surface border border-nova-border overflow-hidden self-start divide-y divide-nova-border">
                {filteredFiles.map((file) => {
                  const isSel = activeFile?.id === file.id;
                  return (
                    <div
                      key={file.id}
                      className={`p-4 flex items-center justify-between gap-2 ${
                        isSel ? 'bg-nova-elevated' : 'hover:bg-nova-elevated/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedFileId(file.id)}
                        className="flex-1 text-left min-w-0 space-y-1"
                      >
                        <div className="text-sm font-medium text-white truncate">
                          {file.name}
                        </div>
                        <div className="text-xs text-[#64748B] flex items-center gap-2 font-mono tabular-nums">
                          <span>{formatBytes(file.sizeBytes)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{CATEGORY_LABELS[file.category]}</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`Delete ${file.name}`}
                        onClick={() => deleteKnowledgeFile(file.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg text-[#64748B] hover:text-[#F87171] flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </aside>

              {activeFile && (
                <section className="lg:col-span-8 rounded-2xl bg-nova-surface border border-nova-border p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-nova-border">
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-white truncate">
                        {activeFile.name}
                      </h3>
                      <div className="text-xs text-[#94A3B8] font-mono tabular-nums">
                        {formatBytes(activeFile.sizeBytes)} ·{' '}
                        {CATEGORY_LABELS[activeFile.category]} · Uploaded{' '}
                        {new Date(activeFile.uploadedAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleDownload(activeFile.name, activeFile.content)
                        }
                        className="min-h-[36px] px-3 rounded-lg bg-nova-bg border border-nova-border text-xs text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openChatWithAgent(
                            'developer',
                            `Analyze this uploaded file (${activeFile.name}):\n\n\`\`\`\n${activeFile.content.slice(0, 6000)}\n\`\`\``,
                          )
                        }
                        className="min-h-[36px] px-3 rounded-lg bg-nova-accent hover:bg-nova-accent-hover text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Analyze in Chat</span>
                      </button>
                    </div>
                  </div>

                  <pre className="rounded-xl bg-nova-bg border border-nova-border p-4 text-xs font-mono text-[#E2E8F0] overflow-x-auto max-h-[480px] leading-relaxed whitespace-pre-wrap break-words">
                    {activeFile.content}
                  </pre>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
