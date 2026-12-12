/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Board } from '../../types/index';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { Avatar } from '../ui/Avatar';
import { BojLogo } from '../ui/BojLogo';
import {
  Plus,
  Search,
  Copy,
  Trash2,
  Edit2,
  ArrowRight,
  LogOut,
  FolderPlus,
  Layers,
  BarChart3,
  GitPullRequest,
  Sparkles,
  Sun,
  Moon,
  X
} from 'lucide-react';

interface DashboardProps {
  onSelectBoard: (boardId: string) => void;
  onOpenAuth: () => void;
}

type BoardFilter = 'all' | 'owned' | 'shared';

function formatRelativeDate(iso?: string): string {
  if (!iso) return 'Recently';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const Dashboard: React.FC<DashboardProps> = ({ onSelectBoard, onOpenAuth }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [boards, setBoards] = useState<Board[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<BoardFilter>('all');
  const [loading, setLoading] = useState(true);
  const [creatingTemplate, setCreatingTemplate] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [editingBoard, setEditingBoard] = useState<Board | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchBoards = async () => {
    try {
      setLoading(true);
      const data = await api.getBoards();
      setBoards(data);
    } catch (e) {
      console.error('Failed to load boards:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchBoards();
    } else {
      setBoards([]);
      setLoading(false);
    }
  }, [user]);

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setErrorMsg(null);
    try {
      const created = await api.createBoard(newTitle.trim(), newDesc.trim());
      setIsCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      onSelectBoard(created.id);
    } catch {
      setErrorMsg('Failed to create board. Please try again.');
    }
  };

  const handleDuplicate = async (e: React.MouseEvent, board: Board) => {
    e.stopPropagation();
    setErrorMsg(null);
    try {
      await api.duplicateBoard(board.id, `Copy of ${board.title}`);
      await fetchBoards();
    } catch {
      setErrorMsg('Failed to duplicate board.');
    }
  };

  const handleDelete = async (e: React.MouseEvent, boardId: string) => {
    e.stopPropagation();
    if (confirmDeleteId !== boardId) {
      setConfirmDeleteId(boardId);
      return;
    }
    setErrorMsg(null);
    try {
      await api.deleteBoard(boardId);
      setConfirmDeleteId(null);
      await fetchBoards();
    } catch {
      setErrorMsg('Failed to delete board.');
    }
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBoard || !editTitle.trim()) return;
    setErrorMsg(null);
    try {
      await api.updateBoard(editingBoard.id, { title: editTitle.trim() });
      setEditingBoard(null);
      await fetchBoards();
    } catch {
      setErrorMsg('Failed to rename board.');
    }
  };

  const createTemplateBoard = async (templateType: 'architecture' | 'brainstorm' | 'flowchart' | 'chart') => {
    if (!user) {
      onOpenAuth();
      return;
    }

    setCreatingTemplate(templateType);
    setErrorMsg(null);

    const templates = {
      architecture: {
        title: 'Cloud SaaS System Architecture',
        desc: 'React SPA, Express API Gateway, Microservices, and AI Flow',
        prompt: 'System architecture diagram with Frontend, Express API Gateway, Auth Middleware, Database, and Gemini Engine'
      },
      brainstorm: {
        title: 'Q4 Product Roadmap & AI Features',
        desc: 'Feature ideation, UX refinements, and engineering backlog',
        prompt: 'Brainstorm core product features for an AI whiteboard app including real-time sync, smart flowcharts, and AI text styling'
      },
      flowchart: {
        title: 'User Onboarding & Checkout Flow',
        desc: 'Step-by-step user acquisition & payment sequence',
        prompt: 'User registration, email verification, team workspace invitation, and payment checkout flow'
      },
      chart: {
        title: 'Q3 & Q4 Growth Performance Metrics',
        desc: 'Active users, canvas rendering latency, and team conversion rates',
        prompt: 'Monthly active user growth trends for Q3 and Q4'
      }
    };

    const tmpl = templates[templateType];
    try {
      const newBoard = await api.createBoard(tmpl.title, tmpl.desc);

      if (templateType === 'brainstorm') {
        const aiRes = await api.aiBrainstorm(tmpl.prompt);
        if (aiRes.stickyNotes) {
          const els = aiRes.stickyNotes.map((note, idx) => ({
            id: `el_${crypto.randomUUID()}`,
            boardId: newBoard.id,
            type: 'sticky' as const,
            x: 100 + (idx % 3) * 230,
            y: 120 + Math.floor(idx / 3) * 200,
            width: 210,
            height: 180,
            rotation: (Math.random() - 0.5) * 4,
            stroke: '#fde047',
            fill: note.color || '#fef9c3',
            strokeWidth: 1,
            opacity: 1,
            text: `[${note.category || 'Idea'}]\n${note.text}`,
            fontSize: 14,
            stickyColor: note.color || '#fef9c3',
            zIndex: idx + 1,
            createdBy: user.id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }));
          await api.saveElements(newBoard.id, els);
        }
      } else if (templateType === 'flowchart' || templateType === 'architecture') {
        const aiRes = await api.aiFlowchart(tmpl.prompt);
        if (aiRes.nodes) {
          const els = aiRes.nodes.map((node, idx) => ({
            id: `el_${crypto.randomUUID()}`,
            boardId: newBoard.id,
            type: node.type === 'decision' ? ('diamond' as const) : ('rectangle' as const),
            x: node.x || 100 + idx * 220,
            y: node.y || 160,
            width: node.type === 'decision' ? 160 : 200,
            height: node.type === 'decision' ? 120 : 100,
            rotation: 0,
            stroke: '#6366f1',
            fill: '#e0e7ff',
            strokeWidth: 2,
            opacity: 1,
            text: node.label,
            fontSize: 14,
            zIndex: idx + 1,
            createdBy: user.id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }));
          await api.saveElements(newBoard.id, els);
        }
      } else if (templateType === 'chart') {
        const aiRes = await api.aiChart(tmpl.prompt);
        if (aiRes.chartConfig) {
          const chartEl = {
            id: `el_${crypto.randomUUID()}`,
            boardId: newBoard.id,
            type: 'chart' as const,
            x: 120,
            y: 120,
            width: 460,
            height: 300,
            rotation: 0,
            stroke: '#3b82f6',
            fill: '#ffffff',
            strokeWidth: 2,
            opacity: 1,
            chartConfig: aiRes.chartConfig,
            zIndex: 1,
            createdBy: user.id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          await api.saveElements(newBoard.id, [chartEl]);
        }
      }

      onSelectBoard(newBoard.id);
    } catch {
      setErrorMsg('Failed to generate template board. Please try again.');
    } finally {
      setCreatingTemplate(null);
    }
  };

  const filteredBoards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return boards.filter((b) => {
      const isOwned = b.ownerId === user?.id || b.myRole === 'OWNER';
      if (filter === 'owned' && !isOwned) return false;
      if (filter === 'shared' && isOwned) return false;
      if (!query) return true;
      return (
        b.title.toLowerCase().includes(query) ||
        (b.description && b.description.toLowerCase().includes(query))
      );
    });
  }, [boards, searchQuery, filter, user?.id]);

  const blueprintTemplates = [
    {
      id: 'architecture' as const,
      label: 'Architecture Blueprint',
      desc: 'System layers, gateways & service flows',
      icon: Layers,
      accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200/70 dark:border-indigo-800/60'
    },
    {
      id: 'brainstorm' as const,
      label: 'Product Ideation',
      desc: 'Color-coded sticky note sprint clusters',
      icon: Sparkles,
      accent: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border-amber-200/70 dark:border-amber-800/60'
    },
    {
      id: 'flowchart' as const,
      label: 'User Journey Flow',
      desc: 'Step-by-step onboarding & decision paths',
      icon: GitPullRequest,
      accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/70 dark:border-emerald-800/60'
    },
    {
      id: 'chart' as const,
      label: 'Performance Metrics',
      desc: 'Interactive bar & pie data visualizations',
      icon: BarChart3,
      accent: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60 border-sky-200/70 dark:border-sky-800/60'
    }
  ];

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <BojLogo size="md" />
          <span className="font-display font-bold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white truncate">
            BOJ Board AI
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 sm:gap-2 pl-1">
              <div className="flex items-center gap-2 pr-1">
                <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                <span className="hidden sm:inline text-xs font-semibold text-slate-800 dark:text-slate-200 max-w-[140px] truncate">
                  {user.name}
                </span>
              </div>
              <button
                type="button"
                onClick={logout}
                className="w-10 h-10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-10 px-4 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-xs rounded-xl transition-colors shadow-sm shadow-indigo-600/20 flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex-1 flex flex-col gap-8">
        {/* Architectural Studio Hero + Blueprints */}
        <section className="relative bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm overflow-hidden">
          {/* Subtle architectural dot pattern in top-right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-45 dark:opacity-25 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_75%)]"
            style={{
              backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)',
              backgroundSize: '20px 20px',
              color: theme === 'dark' ? '#475569' : '#cbd5e1'
            }}
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400 mb-2">
                Infinite Canvas Studio
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15] [text-wrap:balance] mb-3">
                Think visually, map systems, and collaborate live.
              </h1>
              <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed max-w-xl">
                Sketch flowcharts, cluster sticky notes, run workshop timers, and turn meeting notes into structured boards across desktop, tablet, and mobile.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => (user ? setIsCreateOpen(true) : onOpenAuth())}
                className="h-11 px-5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm shadow-indigo-600/20 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Plus className="w-4 h-4" />
                <span>New Blank Board</span>
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="h-11 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors"
                >
                  Sign In with Email or Phone
                </button>
              )}
            </div>
          </div>

          {/* Quick-Start Blueprints Strip */}
          <div className="relative z-10 mt-7 pt-6 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Start from an AI-seeded blueprint
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {blueprintTemplates.map((tmpl) => {
                const Icon = tmpl.icon;
                const isBusy = creatingTemplate === tmpl.id;
                return (
                  <button
                    key={tmpl.id}
                    type="button"
                    onClick={() => createTemplateBoard(tmpl.id)}
                    disabled={creatingTemplate !== null}
                    className="group p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-950/60 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 text-left transition-all duration-150 disabled:opacity-50 flex items-start gap-3"
                  >
                    <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${tmpl.accent}`}>
                      {isBusy ? (
                        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Icon className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-xs text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {tmpl.label}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                        {tmpl.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Inline Error Banner */}
        {errorMsg && (
          <div className="px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center justify-between gap-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="p-1 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Collection Controls: Filter + Search + Count */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
              {(
                [
                  { id: 'all', label: 'All Boards' },
                  { id: 'owned', label: 'Owned by me' },
                  { id: 'shared', label: 'Shared' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    filter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <div className="relative flex-1 md:w-72">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search whiteboards…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-10 pl-10 pr-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white placeholder:text-slate-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
                {filteredBoards.length} {filteredBoards.length === 1 ? 'board' : 'boards'}
              </span>
            </div>
          </div>

          {/* Board Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between animate-pulse"
                >
                  <div className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800" />
                  <div className="space-y-2">
                    <div className="h-4 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredBoards.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900 flex items-center justify-center mx-auto mb-4">
                <FolderPlus className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-1">
                {!user
                  ? 'Sign in to access your boards'
                  : searchQuery || filter !== 'all'
                  ? 'No matching boards'
                  : 'Create your first whiteboard'}
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto mb-6">
                {!user
                  ? 'Sign in with your email or mobile number to save canvases, collaborate in real time, and use AI tools.'
                  : searchQuery || filter !== 'all'
                  ? 'Try clearing your search or switching board filters.'
                  : 'Launch a blank infinite canvas or pick an AI blueprint above to start right away.'}
              </p>
              <button
                type="button"
                onClick={() => (user ? setIsCreateOpen(true) : onOpenAuth())}
                className="h-10 px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-sm transition inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>{user ? 'New Blank Board' : 'Sign In'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredBoards.map((board, index) => {
                const roleLabel =
                  board.myRole === 'OWNER' || board.ownerId === user?.id
                    ? 'Owner'
                    : board.myRole === 'EDITOR'
                    ? 'Editor'
                    : 'Viewer';
                const memberCount = board.memberCount || 1;
                const updatedLabel = formatRelativeDate(board.updatedAt || board.createdAt);

                return (
                  <div
                    key={board.id}
                    onClick={() => onSelectBoard(board.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectBoard(board.id);
                      }
                    }}
                    className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/80 dark:hover:border-indigo-500/70 rounded-2xl overflow-hidden shadow-xs hover:shadow-lg hover:shadow-slate-900/5 dark:hover:shadow-black/30 transition-all duration-150 cursor-pointer flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    {/* Subtle Architectural Canvas Thumbnail Strip */}
                    <div className="relative h-24 bg-slate-50 dark:bg-slate-950/80 border-b border-slate-100 dark:border-slate-800 overflow-hidden">
                      <div
                        className="absolute inset-0 opacity-60 dark:opacity-35"
                        style={{
                          backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)',
                          backgroundSize: '16px 16px',
                          color: theme === 'dark' ? '#334155' : '#cbd5e1'
                        }}
                      />
                      {/* Mini visual canvas wireframes (varied by card index) */}
                      <div className="relative h-full w-full p-4 flex items-center gap-2.5 opacity-80 group-hover:opacity-100 transition-opacity">
                        {index % 3 === 0 ? (
                          <>
                            <div className="w-14 h-11 rounded-md bg-amber-100 dark:bg-amber-900/50 border border-amber-300/80 dark:border-amber-700/60 shadow-2xs -rotate-2" />
                            <div className="w-16 h-10 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-300/80 dark:border-indigo-700/60 shadow-2xs rotate-1" />
                            <div className="w-12 h-11 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300/70 dark:border-emerald-700/60 shadow-2xs" />
                          </>
                        ) : index % 3 === 1 ? (
                          <>
                            <div className="w-14 h-8 rounded-md bg-white dark:bg-slate-800 border border-indigo-400/70 shadow-2xs" />
                            <div className="w-5 h-0.5 bg-slate-300 dark:bg-slate-700" />
                            <div className="w-9 h-9 rotate-45 rounded-xs bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-400/70 shadow-2xs" />
                            <div className="w-5 h-0.5 bg-slate-300 dark:bg-slate-700" />
                            <div className="w-14 h-8 rounded-md bg-white dark:bg-slate-800 border border-emerald-400/70 shadow-2xs" />
                          </>
                        ) : (
                          <div className="flex items-end gap-1.5 h-12 px-2 py-1.5 rounded-md bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700">
                            <div className="w-2.5 h-4 rounded-t-xs bg-indigo-300 dark:bg-indigo-700" />
                            <div className="w-2.5 h-7 rounded-t-xs bg-indigo-500" />
                            <div className="w-2.5 h-5 rounded-t-xs bg-sky-400" />
                            <div className="w-2.5 h-9 rounded-t-xs bg-indigo-600" />
                          </div>
                        )}
                      </div>

                      {/* Quick Actions (visible on touch, reveal on desktop hover) */}
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 rounded-lg p-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity shadow-xs">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingBoard(board);
                            setEditTitle(board.title);
                          }}
                          className="w-7 h-7 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition flex items-center justify-center"
                          title="Rename"
                          aria-label="Rename board"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDuplicate(e, board)}
                          className="w-7 h-7 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition flex items-center justify-center"
                          title="Duplicate"
                          aria-label="Duplicate board"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {board.ownerId === user?.id && (
                          <button
                            type="button"
                            onClick={(e) => handleDelete(e, board.id)}
                            onBlur={() => setConfirmDeleteId(null)}
                            className={`h-7 rounded-md transition text-[11px] font-semibold flex items-center gap-1 ${
                              confirmDeleteId === board.id
                                ? 'px-2 bg-red-600 text-white'
                                : 'w-7 justify-center text-slate-500 dark:text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60'
                            }`}
                            title={confirmDeleteId === board.id ? 'Click again to confirm delete' : 'Delete'}
                            aria-label="Delete board"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {confirmDeleteId === board.id && <span>Confirm</span>}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-1 mb-1">
                          {board.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[32px] leading-relaxed">
                          {board.description || 'Infinite collaborative canvas ready for notes and diagrams.'}
                        </p>
                      </div>

                      {/* Zero-pill unboxed metadata footer */}
                      <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{roleLabel}</span>
                          {' · '}
                          <span className="tabular-nums">{memberCount}</span> {memberCount === 1 ? 'member' : 'members'}
                          {' · '}
                          {updatedLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold shrink-0 group-hover:translate-x-0.5 transition-transform">
                          Open
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Create Board Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Create New Whiteboard
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateBoard} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Board Title
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Q4 System Architecture & Roadmap"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full h-10 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Description <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Short overview of what this board covers..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="h-10 px-4 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-sm transition flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Create Board
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Board Modal */}
      {editingBoard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Rename Whiteboard
              </h3>
              <button
                type="button"
                onClick={() => setEditingBoard(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRename} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Board Title
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-10 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBoard(null)}
                  className="h-10 px-4 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-sm transition"
                >
                  Save Title
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
