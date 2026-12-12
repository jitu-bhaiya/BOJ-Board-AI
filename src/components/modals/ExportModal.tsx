/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Download,
  FileCode,
  FileText,
  Image as ImageIcon,
  X,
  AlertCircle
} from 'lucide-react';
import { BoardElement } from '../../types/index';
import { useTheme } from '../../context/ThemeContext';
import {
  computeBoardBounds,
  ExportBackground,
  ExportScale,
  ExportScope
} from '../../utils/exportBoard';

export interface ExportRequestParams {
  scale: ExportScale;
  background: ExportBackground;
  scope: ExportScope;
}

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  boardTitle: string;
  elements: BoardElement[];
  onExportPDF: (params: ExportRequestParams) => Promise<void>;
  onExportPNG: (params: ExportRequestParams) => Promise<void>;
  onExportSVG: (params: ExportRequestParams) => Promise<void>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  boardTitle,
  elements,
  onExportPDF,
  onExportPNG,
  onExportSVG
}) => {
  const { theme } = useTheme();
  const [scale, setScale] = useState<ExportScale>(2);
  const [scope, setScope] = useState<ExportScope>('board');
  const [background, setBackground] = useState<ExportBackground>(theme === 'dark' ? 'dark' : 'light');
  const [busyFormat, setBusyFormat] = useState<'pdf' | 'png' | 'svg' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const estimatedDims = useMemo(() => {
    const b = computeBoardBounds(elements);
    const maxDim = Math.max(b.width, b.height);
    const effectiveScale = Math.min(scale, 6000 / Math.max(maxDim, 1));
    return {
      width: Math.round(b.width * effectiveScale),
      height: Math.round(b.height * effectiveScale)
    };
  }, [elements, scale]);

  if (!isOpen) return null;

  const runExport = async (
    format: 'pdf' | 'png' | 'svg',
    handler: (params: ExportRequestParams) => Promise<void>
  ) => {
    setBusyFormat(format);
    setErrorMsg(null);
    try {
      await handler({ scale, background, scope });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed. Please try again.');
    } finally {
      setBusyFormat(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Export Board
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                {boardTitle || 'Whiteboard'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busyFormat !== null}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition disabled:opacity-40"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Export Configuration */}
        <div className="space-y-3.5 mb-5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
          {/* Resolution Scale */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Resolution
              </div>
              {scope === 'board' && (
                <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                  ~{estimatedDims.width} × {estimatedDims.height} px
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
              {([1, 2, 3] as ExportScale[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScale(s)}
                  className={`px-2.5 py-1 rounded-md font-mono text-xs font-semibold transition ${
                    scale === s
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          {/* Export Area Scope */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Capture Area
            </span>
            <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'board', label: 'Full Board' },
                  { id: 'viewport', label: 'Current View' }
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScope(item.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                    scope === item.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Background Style */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Background
            </span>
            <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'light', label: 'Light' },
                  { id: 'dark', label: 'Dark' },
                  { id: 'transparent', label: 'Clear' }
                ] as const
              ).map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setBackground(bg.id)}
                  className={`px-2 py-1 rounded-md text-xs font-semibold transition ${
                    background === bg.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {bg.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Format Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busyFormat !== null}
            onClick={() => runExport('pdf', onExportPDF)}
            className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/40 text-left transition flex items-center gap-3.5 group disabled:opacity-60"
          >
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              {busyFormat === 'pdf' ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <FileText className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-slate-900 dark:text-white text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                Export as PDF Document
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Print-ready high-DPI PDF with board title &amp; framing
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={busyFormat !== null}
            onClick={() => runExport('png', onExportPNG)}
            className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/40 text-left transition flex items-center gap-3.5 group disabled:opacity-60"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              {busyFormat === 'png' ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <ImageIcon className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-slate-900 dark:text-white text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                Export as {scale === 3 ? 'Ultra HD' : scale === 2 ? 'High-Res' : 'Standard'} PNG ({scale}x)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Crisp raster image for decks, docs, and sharing
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={busyFormat !== null}
            onClick={() => runExport('svg', onExportSVG)}
            className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/40 text-left transition flex items-center gap-3.5 group disabled:opacity-60"
          >
            <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              {busyFormat === 'svg' ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <FileCode className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-slate-900 dark:text-white text-sm group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                Export as Scalable SVG
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Lossless vector file editable in Figma or Illustrator
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
