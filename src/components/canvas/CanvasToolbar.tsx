/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { ToolType } from '../../types/index';
import {
  MousePointer,
  Hand,
  Square,
  Circle as CircleIcon,
  Diamond as DiamondIcon,
  Triangle as TriangleIcon,
  Type,
  StickyNote,
  Minus,
  ArrowUpRight,
  Pencil,
  Eraser,
  Image as ImageIcon,
  BarChart3,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Sparkles,
  Trash2,
  Copy,
  Wand2,
  MessageSquarePlus,
  ThumbsUp,
  Palette,
  X,
  HelpCircle
} from 'lucide-react';

interface CanvasToolbarProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  strokeColor: string;
  onStrokeColorChange: (color: string) => void;
  fillColor: string;
  onFillColorChange: (color: string) => void;
  strokeWidth: number;
  onStrokeWidthChange: (width: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  selectedCount: number;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onVoteSelected?: () => void;
  onOpenAI: (tab: 'brainstorm' | 'flowchart' | 'chart' | 'edit' | 'summary' | 'meeting') => void;
  onTriggerImageUpload: () => void;
}

export const CanvasToolbar: React.FC<CanvasToolbarProps> = ({
  activeTool,
  onSelectTool,
  strokeColor,
  onStrokeColorChange,
  fillColor,
  onFillColorChange,
  strokeWidth,
  onStrokeWidthChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  selectedCount,
  onDeleteSelected,
  onDuplicateSelected,
  onVoteSelected,
  onOpenAI,
  onTriggerImageUpload
}) => {
  const [isMobileStyleOpen, setIsMobileStyleOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const modKey = useMemo(() => {
    if (typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.userAgent)) {
      return '⌘';
    }
    return 'Ctrl+';
  }, []);

  const tools = [
    { id: 'select' as ToolType, label: 'Select (V)', icon: MousePointer },
    { id: 'pan' as ToolType, label: 'Pan Hand (H)', icon: Hand },
    { id: 'rectangle' as ToolType, label: 'Rectangle (R)', icon: Square },
    { id: 'circle' as ToolType, label: 'Circle (C)', icon: CircleIcon },
    { id: 'diamond' as ToolType, label: 'Diamond (D)', icon: DiamondIcon },
    { id: 'triangle' as ToolType, label: 'Triangle (T)', icon: TriangleIcon },
    { id: 'sticky' as ToolType, label: 'Sticky Note (S)', icon: StickyNote },
    { id: 'text' as ToolType, label: 'Text (X)', icon: Type },
    { id: 'line' as ToolType, label: 'Line (L)', icon: Minus },
    { id: 'arrow' as ToolType, label: 'Arrow (A)', icon: ArrowUpRight },
    { id: 'draw' as ToolType, label: 'Freehand Draw (P)', icon: Pencil },
    { id: 'eraser' as ToolType, label: 'Eraser (E)', icon: Eraser },
    { id: 'comment' as ToolType, label: 'Pin Comment (M)', icon: MessageSquarePlus },
    { id: 'chart' as ToolType, label: 'Chart Diagram', icon: BarChart3 }
  ];

  const colors = [
    '#0f172a',
    '#3b82f6',
    '#10b981',
    '#f59e0b',
    '#ef4444',
    '#8b5cf6',
    '#ec4899',
    '#ffffff',
    '#fef9c3',
    '#dbeafe',
    '#dcfce7'
  ];

  const strokeWidths = [
    { value: 1, label: 'Thin', barHeight: 'h-[1.5px]' },
    { value: 2, label: 'Med', barHeight: 'h-[2.5px]' },
    { value: 4, label: 'Bold', barHeight: 'h-[4px]' }
  ];

  const stylePanelBody = (
    <div className="space-y-3">
      <div>
        <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
          Stroke
        </div>
        <div className="flex flex-wrap gap-1.5">
          {colors.slice(0, 8).map((c) => (
            <button
              key={`stroke-${c}`}
              type="button"
              onClick={() => onStrokeColorChange(c)}
              className={`w-6 h-6 md:w-5 md:h-5 rounded-full border transition-transform ${
                strokeColor === c
                  ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900 scale-110'
                  : 'border-slate-300 dark:border-slate-700 hover:scale-105'
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Stroke color ${c}`}
            />
          ))}
        </div>
      </div>

      <div>
        <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
          Fill
        </div>
        <div className="flex flex-wrap gap-1.5">
          {colors.map((c) => (
            <button
              key={`fill-${c}`}
              type="button"
              onClick={() => onFillColorChange(c)}
              className={`w-6 h-6 md:w-5 md:h-5 rounded-full border transition-transform ${
                fillColor === c
                  ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900 scale-110'
                  : 'border-slate-300 dark:border-slate-700 hover:scale-105'
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Fill color ${c}`}
            />
          ))}
        </div>
      </div>

      <div>
        <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
          Stroke Width
        </div>
        <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800/80 p-0.5 rounded-lg">
          {strokeWidths.map((sw) => {
            const active = strokeWidth === sw.value;
            return (
              <button
                key={sw.value}
                type="button"
                onClick={() => onStrokeWidthChange(sw.value)}
                title={`${sw.label} (${sw.value}px)`}
                className={`h-7 rounded-md flex items-center justify-center px-2 transition ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span className={`w-full rounded-full bg-current ${sw.barHeight}`} />
              </button>
            );
          })}
        </div>
      </div>

      {selectedCount > 0 && (
        <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-1">
          <button
            type="button"
            onClick={onDuplicateSelected}
            className="px-2 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition flex items-center gap-1"
            title={`Duplicate (${modKey}D)`}
          >
            <Copy className="w-3.5 h-3.5" /> Dup
          </button>
          {onVoteSelected && (
            <button
              type="button"
              onClick={onVoteSelected}
              className="px-2 py-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg transition flex items-center gap-1"
              title="Upvote Selected"
            >
              <ThumbsUp className="w-3.5 h-3.5" /> Vote
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenAI('edit')}
            className="px-2 py-1.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition flex items-center gap-1"
            title="AI Edit Selection"
          >
            <Wand2 className="w-3.5 h-3.5" /> Edit
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition"
            title="Delete"
            aria-label="Delete selected"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Primary Floating Tool Dock */}
      <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 bg-white/94 dark:bg-slate-900/94 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-1.5 shadow-xl shadow-slate-900/10 dark:shadow-black/40 pointer-events-auto max-w-[calc(100vw-1rem)] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-0.5 border-r border-slate-200 dark:border-slate-800 pr-1.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="w-9 h-9 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 rounded-xl transition hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0"
            title={`Undo (${modKey}Z)`}
            aria-label="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="w-9 h-9 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 rounded-xl transition hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0"
            title={`Redo (${modKey}Y)`}
            aria-label="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        {/* Drawing & Object Tools */}
        <div className="flex items-center gap-0.5 shrink-0">
          {tools.map((t) => {
            const Icon = t.icon;
            const isActive = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTool(t.id)}
                className={`w-9 h-9 rounded-xl transition flex items-center justify-center shrink-0 ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={t.label}
                aria-label={t.label}
                aria-pressed={isActive}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}

          <button
            type="button"
            onClick={onTriggerImageUpload}
            className="w-9 h-9 rounded-xl transition text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0"
            title="Upload Image"
            aria-label="Upload Image"
          >
            <ImageIcon className="w-4 h-4" />
          </button>
        </div>

        {/* AI Quick Trigger */}
        <div className="border-l border-slate-200 dark:border-slate-800 pl-1.5 flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onOpenAI('brainstorm')}
            className="w-9 h-9 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 text-indigo-600 dark:text-indigo-300 rounded-xl transition flex items-center justify-center shrink-0"
            title="AI Studio Assistant"
            aria-label="Open AI Assistant"
          >
            <Sparkles className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Desktop Left Style Inspector */}
      <aside
        aria-label="Element Style Inspector"
        className="hidden md:flex fixed top-20 left-4 z-30 flex-col bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-3 shadow-xl shadow-slate-900/5 dark:shadow-black/30 pointer-events-auto w-[212px]"
      >
        {stylePanelBody}
      </aside>

      {/* Mobile / Tablet Compact Style Trigger + Quick Selection Actions */}
      <div className="md:hidden fixed top-16 left-2.5 sm:left-4 z-30 flex flex-col items-start gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setIsMobileStyleOpen((o) => !o)}
            className="flex items-center gap-2 px-3 h-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg text-xs font-semibold text-slate-700 dark:text-slate-200"
            title="Colors & Stroke"
          >
            <Palette className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span
              className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600"
              style={{ backgroundColor: fillColor }}
            />
          </button>

          {selectedCount > 0 && (
            <div className="flex items-center gap-0.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-2xl p-1 shadow-lg">
              <button
                type="button"
                onClick={onDuplicateSelected}
                className="w-8 h-8 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
                title="Duplicate"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              {onVoteSelected && (
                <button
                  type="button"
                  onClick={onVoteSelected}
                  className="w-8 h-8 text-amber-600 dark:text-amber-400 rounded-xl hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center justify-center"
                  title="Upvote"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenAI('edit')}
                className="w-8 h-8 text-indigo-600 dark:text-indigo-400 rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center justify-center"
                title="AI Edit"
              >
                <Wand2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="w-8 h-8 text-red-600 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center"
                title="Delete"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {isMobileStyleOpen && (
          <div className="bg-white/96 dark:bg-slate-900/96 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-2xl pointer-events-auto w-[228px] relative">
            <button
              type="button"
              onClick={() => setIsMobileStyleOpen(false)}
              className="absolute top-2.5 right-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
              aria-label="Close style inspector"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            {stylePanelBody}
          </div>
        )}
      </div>

      {/* Bottom-Right Zoom & Shortcuts Controls */}
      <div className="fixed bottom-20 right-2.5 sm:bottom-20 sm:right-4 lg:bottom-5 lg:right-5 z-30 flex items-center gap-1.5 pointer-events-auto">
        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => setIsHelpOpen((o) => !o)}
            className={`w-10 h-10 bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 rounded-2xl shadow-lg flex items-center justify-center transition ${
              isHelpOpen
                ? 'text-indigo-600 dark:text-indigo-400 border-indigo-400'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Keyboard & Touch Shortcuts"
            aria-label="Keyboard and Touch Shortcuts"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {isHelpOpen && (
            <div className="absolute bottom-12 right-0 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3.5 text-xs space-y-2 z-50">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <span className="font-display font-bold text-slate-900 dark:text-white">
                  Shortcuts & Gestures
                </span>
                <button
                  type="button"
                  onClick={() => setIsHelpOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Undo / Redo</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">{modKey}Z / {modKey}Y</span>
                </div>
                <div className="flex justify-between">
                  <span>Duplicate</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">{modKey}D</span>
                </div>
                <div className="flex justify-between">
                  <span>Pan Canvas</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">Space + Drag</span>
                </div>
                <div className="flex justify-between">
                  <span>Edit Text</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">Double-click / tap</span>
                </div>
                <div className="flex justify-between">
                  <span>Touch Zoom</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">2-finger pinch</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5 bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-1 shadow-lg">
          <button
            type="button"
            onClick={onZoomOut}
            className="w-8 h-8 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl flex items-center justify-center transition"
            title={`Zoom Out (${modKey}-)`}
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onZoomReset}
            className="px-2 h-8 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition tabular-nums"
            title={`Reset Zoom (${modKey}0)`}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            className="w-8 h-8 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl flex items-center justify-center transition"
            title={`Zoom In (${modKey}+)`}
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
};
