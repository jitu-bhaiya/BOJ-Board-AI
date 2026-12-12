/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Board, UserPresence, Role, WorkshopTimerState } from '../../types/index';
import { useTheme } from '../../context/ThemeContext';
import {
  ArrowLeft,
  Share2,
  Download,
  Sparkles,
  Edit2,
  Check,
  Layers,
  Wand2,
  MessageSquare,
  Timer,
  Play,
  Pause,
  RotateCcw,
  ClipboardList,
  Sun,
  Moon
} from 'lucide-react';

interface TopNavbarProps {
  board: Board;
  userRole?: Role;
  presenceList: UserPresence[];
  openCommentsCount: number;
  isCommentsOpen: boolean;
  onToggleComments: () => void;
  timer: WorkshopTimerState;
  onTimerAction: (action: 'toggle' | 'reset' | 'set', durationSeconds?: number) => void;
  onBack: () => void;
  onUpdateTitle: (title: string) => void;
  onOpenShare: () => void;
  onOpenExport: () => void;
  onOpenAI: (initialTab?: 'brainstorm' | 'flowchart' | 'chart' | 'edit' | 'summary' | 'meeting') => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  board,
  userRole,
  presenceList,
  openCommentsCount,
  isCommentsOpen,
  onToggleComments,
  timer,
  onTimerAction,
  onBack,
  onUpdateTitle,
  onOpenShare,
  onOpenExport,
  onOpenAI
}) => {
  const { theme, toggleTheme } = useTheme();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleText, setTitleText] = useState(board.title);
  const [isTimerMenuOpen, setIsTimerMenuOpen] = useState(false);

  useEffect(() => {
    setTitleText(board.title);
  }, [board.title]);

  const mins = Math.floor(timer.remainingSeconds / 60);
  const secs = timer.remainingSeconds % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const roleLabel =
    userRole === 'OWNER' ? 'Owner' : userRole === 'EDITOR' ? 'Editor' : userRole === 'VIEWER' ? 'Viewer' : 'Owner';

  const handleTitleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (titleText.trim() && titleText !== board.title) {
      onUpdateTitle(titleText.trim());
    }
    setIsEditingTitle(false);
  };

  return (
    <header className="fixed top-2.5 left-2.5 right-2.5 sm:top-4 sm:left-4 sm:right-4 z-40 flex items-center justify-between gap-2 sm:gap-3 pointer-events-none">
      {/* Left Island: Back + Title + Unboxed Role */}
      <div className="flex items-center gap-1 sm:gap-2 bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-1 sm:p-1.5 sm:pr-3 shadow-lg shadow-slate-900/5 dark:shadow-black/30 pointer-events-auto min-w-0">
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition flex items-center justify-center shrink-0"
          title="Back to Dashboard"
          aria-label="Back to Dashboard"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />

        {isEditingTitle ? (
          <form onSubmit={handleTitleSubmit} className="flex items-center gap-1 pl-1">
            <input
              type="text"
              autoFocus
              value={titleText}
              onChange={(e) => setTitleText(e.target.value)}
              onBlur={handleTitleSubmit}
              className="w-28 sm:w-44 px-2 py-1 bg-slate-100 dark:bg-slate-800 border border-indigo-500 rounded-lg text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
            />
            <button
              type="submit"
              className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950 rounded-lg"
              aria-label="Save board title"
            >
              <Check className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setIsEditingTitle(true)}
            className="flex items-center gap-1.5 px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl group transition min-w-0 text-left"
            title="Click to rename board"
          >
            <span className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white tracking-tight max-w-[96px] sm:max-w-[180px] md:max-w-[240px] truncate">
              {board.title}
            </span>
            <Edit2 className="w-3 h-3 text-slate-400 group-hover:text-indigo-500 transition-colors shrink-0" />
          </button>
        )}

        <span className="hidden md:inline text-[11px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
          · {roleLabel}
        </span>
      </div>

      {/* Center Island: Studio AI Dock (Desktop/Laptop) */}
      <nav
        aria-label="AI Studio Tools"
        className="hidden lg:flex items-center gap-1 bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-1.5 shadow-lg shadow-slate-900/5 dark:shadow-black/30 pointer-events-auto"
      >
        <button
          type="button"
          onClick={() => onOpenAI('brainstorm')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/50 hover:text-amber-700 dark:hover:text-amber-300 font-semibold text-xs rounded-xl transition whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Brainstorm
        </button>

        <button
          type="button"
          onClick={() => onOpenAI('flowchart')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-700 dark:hover:text-indigo-300 font-semibold text-xs rounded-xl transition whitespace-nowrap"
        >
          <Wand2 className="w-3.5 h-3.5 text-indigo-500" /> Flowchart
        </button>

        <button
          type="button"
          onClick={() => onOpenAI('meeting')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-300 font-semibold text-xs rounded-xl transition whitespace-nowrap"
        >
          <ClipboardList className="w-3.5 h-3.5 text-emerald-500" /> Meeting → Board
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

        <button
          type="button"
          onClick={() => onOpenAI('summary')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-xs rounded-xl transition whitespace-nowrap"
        >
          <Layers className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Insights
        </button>
      </nav>

      {/* Right Island: Mobile AI, Timer, Comments, Presence, Theme, Share, Export */}
      <div className="flex items-center gap-1 sm:gap-1.5 bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-1 sm:p-1.5 shadow-lg shadow-slate-900/5 dark:shadow-black/30 pointer-events-auto relative shrink-0">
        {/* Mobile/Tablet AI Toolkit Trigger */}
        <button
          type="button"
          onClick={() => onOpenAI('brainstorm')}
          className="lg:hidden flex items-center gap-1 px-2.5 h-9 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 font-semibold text-xs rounded-xl transition"
          title="AI Toolkit"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">AI</span>
        </button>

        {/* Synced Workshop Timer */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsTimerMenuOpen((o) => !o)}
            className={`flex items-center gap-1.5 px-2.5 h-9 rounded-xl text-xs font-semibold transition ${
              timer.running
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/40'
                : timer.remainingSeconds === 0
                ? 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-400/40'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Synced Workshop Timer"
          >
            <Timer className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums hidden sm:inline">{formattedTime}</span>
          </button>

          {isTimerMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3 space-y-2.5 z-50">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Workshop Timer
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {formattedTime}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onTimerAction('toggle')}
                  className="flex-1 h-8 px-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition"
                >
                  {timer.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {timer.running ? 'Pause' : 'Start'}
                </button>
                <button
                  type="button"
                  onClick={() => onTimerAction('reset')}
                  className="w-8 h-8 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl flex items-center justify-center transition"
                  title="Reset Timer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                {[1, 3, 5, 10].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onTimerAction('set', m * 60)}
                    className="py-1 font-mono text-[11px] font-semibold bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 hover:text-indigo-600 rounded-lg transition text-slate-600 dark:text-slate-300"
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Comments Drawer Toggle */}
        <button
          type="button"
          onClick={onToggleComments}
          className={`flex items-center gap-1.5 px-2.5 h-9 rounded-xl text-xs font-semibold transition ${
            isCommentsOpen
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="Review Comments"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span className="font-mono tabular-nums">{openCommentsCount}</span>
        </button>

        {/* Presence Avatars */}
        {presenceList.length > 0 && (
          <div className="hidden md:flex items-center -space-x-1.5 px-1">
            {presenceList.slice(0, 4).map((p) => (
              <div
                key={p.userId}
                className="relative w-7 h-7 rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center text-[10px] font-bold text-white shadow-xs"
                style={{ backgroundColor: p.color || '#6366f1' }}
                title={p.userName}
              >
                {p.userName.slice(0, 1).toUpperCase()}
              </div>
            ))}
            {presenceList.length > 4 && (
              <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-800 border-2 border-white dark:border-slate-900 flex items-center justify-center text-[10px] font-bold text-slate-600 dark:text-slate-300">
                +{presenceList.length - 4}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="hidden sm:flex w-9 h-9 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl items-center justify-center transition"
          title={theme === 'dark' ? 'Switch to light canvas' : 'Switch to dark canvas'}
          aria-label="Toggle canvas theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          className="flex items-center gap-1.5 px-3 h-9 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-xs transition"
          title="Share Whiteboard"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Share</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="w-9 h-9 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl flex items-center justify-center transition"
          title="Export PDF / PNG / SVG"
          aria-label="Export whiteboard"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
