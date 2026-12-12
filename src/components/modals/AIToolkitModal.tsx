/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BoardElement, AIResult } from '../../types/index';
import { api } from '../../services/api';
import {
  Sparkles,
  Wand2,
  BarChart3,
  Layers,
  Edit3,
  X,
  Check,
  Lightbulb,
  GitPullRequest,
  ClipboardList,
  AlertCircle
} from 'lucide-react';

interface AIToolkitModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'brainstorm' | 'flowchart' | 'chart' | 'edit' | 'summary' | 'meeting';
  selectedElements: BoardElement[];
  boardElements: BoardElement[];
  onApplyBrainstorm: (notes: { text: string; color?: string; category?: string }[]) => void;
  onApplyFlowchart: (nodes: any[], edges: any[]) => void;
  onApplyChart: (config: any) => void;
  onApplyEditSelection: (newText: string) => void;
  onApplyMeetingPlan?: (plan: NonNullable<AIResult['meetingPlan']>) => void;
}

export const AIToolkitModal: React.FC<AIToolkitModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'brainstorm',
  selectedElements,
  boardElements,
  onApplyBrainstorm,
  onApplyFlowchart,
  onApplyChart,
  onApplyEditSelection,
  onApplyMeetingPlan
}) => {
  const [activeTab, setActiveTab] = useState<'brainstorm' | 'flowchart' | 'chart' | 'edit' | 'summary' | 'meeting'>(initialTab);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AIResult | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setResult(null);
      setErrorMsg(null);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const selectedText = selectedElements
    .map((e) => e.text)
    .filter(Boolean)
    .join('\n');

  const handleGenerate = async () => {
    setLoading(true);
    setResult(null);
    setErrorMsg(null);

    try {
      if (activeTab === 'brainstorm') {
        const res = await api.aiBrainstorm(prompt || 'Q4 Product Roadmap & Feature Backlog');
        setResult(res);
      } else if (activeTab === 'flowchart') {
        const res = await api.aiFlowchart(prompt || 'User Authentication and Authorization Flow');
        setResult(res);
      } else if (activeTab === 'chart') {
        const res = await api.aiChart(prompt || 'Quarterly Active Users and Revenue Growth');
        setResult(res);
      } else if (activeTab === 'edit') {
        const res = await api.aiEditSelection(selectedText || 'Sample text to refine', prompt || 'Make concise and professional');
        setResult(res);
      } else if (activeTab === 'summary') {
        const res = await api.aiSummary(boardElements);
        setResult(res);
      } else if (activeTab === 'meeting') {
        const res = await api.aiMeetingPlan(
          prompt ||
            'Standup: Alex will ship comment threads by Tuesday (high). Sara will test workshop timer sync with clients (high). Decision: keep guest boards read-only until auth check passes. Open question: do we need PDF export in v2?'
        );
        setResult(res);
      }
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : 'AI generation failed. Please sign in and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!result) return;

    if (activeTab === 'brainstorm' && result.stickyNotes) {
      onApplyBrainstorm(result.stickyNotes);
    } else if (activeTab === 'flowchart' && result.nodes) {
      onApplyFlowchart(result.nodes, result.edges || []);
    } else if (activeTab === 'chart' && result.chartConfig) {
      onApplyChart(result.chartConfig);
    } else if (activeTab === 'edit' && result.editedContent) {
      onApplyEditSelection(result.editedContent);
    } else if (activeTab === 'meeting' && result.meetingPlan && onApplyMeetingPlan) {
      onApplyMeetingPlan(result.meetingPlan);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Architectural Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                AI Canvas Studio
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mindmaps, flowcharts, meeting action plans & chart diagrams
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
            aria-label="Close AI Studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pt-2 gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: 'brainstorm', label: 'Brainstorm', icon: Lightbulb },
            { id: 'flowchart', label: 'Flowchart', icon: GitPullRequest },
            { id: 'meeting', label: 'Meeting → Board', icon: ClipboardList },
            { id: 'chart', label: 'Chart', icon: BarChart3 },
            { id: 'edit', label: 'Edit Selection', icon: Edit3 },
            { id: 'summary', label: 'Board Insights', icon: Layers }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setResult(null);
                  setErrorMsg(null);
                }}
                className={`px-3 py-2 text-xs font-semibold rounded-t-lg transition flex items-center gap-1.5 whitespace-nowrap border-b-2 ${
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400 border-indigo-600 dark:border-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20'
                    : 'text-slate-500 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {activeTab !== 'summary' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {activeTab === 'brainstorm'
                  ? 'Brainstorm Prompt'
                  : activeTab === 'flowchart'
                  ? 'Process or Diagram Sequence'
                  : activeTab === 'meeting'
                  ? 'Paste Meeting Transcript, Standup Notes, or PRD'
                  : activeTab === 'chart'
                  ? 'Metrics & Data Description'
                  : 'Editing Instruction'}
              </label>
              <textarea
                rows={activeTab === 'meeting' ? 5 : 3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  activeTab === 'brainstorm'
                    ? 'e.g. Brainstorm ideas for an AI-powered SaaS product launch...'
                    : activeTab === 'flowchart'
                    ? 'e.g. User Signup -> Email Verification -> Workspace Creation -> Billing'
                    : activeTab === 'meeting'
                    ? 'Paste raw meeting notes or action items here — extracts Decisions, Prioritized Tasks (with @owners), and Open Questions onto your canvas...'
                    : activeTab === 'chart'
                    ? 'e.g. Bar chart comparing Q1, Q2, Q3, Q4 revenue growth'
                    : 'e.g. Make text more persuasive and add bullet points'
                }
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white resize-none"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                {activeTab === 'summary'
                  ? 'Generate Board Summary'
                  : activeTab === 'meeting'
                  ? 'Extract Action Plan to Board'
                  : 'Generate Preview'}
              </>
            )}
          </button>

          {/* Render Result Preview */}
          {result && (
            <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Generated Preview
              </h4>

              {result.stickyNotes && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {result.stickyNotes.map((note, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border text-xs font-medium text-slate-900"
                      style={{ backgroundColor: note.color || '#fef9c3', borderColor: 'rgba(0,0,0,0.08)' }}
                    >
                      <span className="block text-[10px] text-slate-600 font-bold uppercase mb-1">
                        {note.category}
                      </span>
                      {note.text}
                    </div>
                  ))}
                </div>
              )}

              {result.nodes && (
                <div className="space-y-2 text-xs">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {result.nodes.length} Flowchart Nodes Created:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.nodes.map((n) => (
                      <span
                        key={n.id}
                        className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 rounded-lg font-medium"
                      >
                        {n.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {result.chartConfig && (
                <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="font-display font-bold text-slate-900 dark:text-white text-sm mb-2">
                    {result.chartConfig.title}
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {result.chartConfig.data.map((d, i) => (
                      <div key={i} className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>{d.label}</span>
                        <span className="font-mono font-bold tabular-nums">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.editedContent && (
                <p className="text-sm text-slate-800 dark:text-slate-200 italic leading-relaxed">
                  &ldquo;{result.editedContent}&rdquo;
                </p>
              )}

              {result.summary && (
                <div className="space-y-3 text-xs">
                  <div>
                    <h5 className="font-bold text-slate-900 dark:text-white mb-1">Key Ideas</h5>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                      {result.summary.keyIdeas.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h5 className="font-bold text-slate-900 dark:text-white mb-1">Decisions</h5>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                      {result.summary.decisions.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {result.meetingPlan && (
                <div className="space-y-3 text-xs">
                  <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    {result.meetingPlan.title}
                  </div>
                  <div>
                    <h5 className="font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Action Items ({result.meetingPlan.actionItems.length})
                    </h5>
                    <div className="space-y-1.5">
                      {result.meetingPlan.actionItems.map((item, i) => (
                        <div
                          key={i}
                          className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                        >
                          <span className="text-slate-800 dark:text-slate-200 font-medium">{item.task}</span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono shrink-0">
                            {item.owner ? `@${item.owner}` : ''}
                            {item.owner && item.priority ? ' · ' : ''}
                            {item.priority ? item.priority.toUpperCase() : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  {result.meetingPlan.decisions.length > 0 && (
                    <div>
                      <h5 className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Decisions</h5>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                        {result.meetingPlan.decisions.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {result && activeTab !== 'summary' && (
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-end gap-2">
            <button
              type="button"
              onClick={handleApply}
              className="h-10 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-sm transition flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" /> Apply to Whiteboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
