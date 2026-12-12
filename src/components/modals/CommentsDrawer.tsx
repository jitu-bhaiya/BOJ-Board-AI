/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { BoardComment } from '../../types/index';
import { Avatar } from '../ui/Avatar';
import { MessageSquare, CheckCircle2, RotateCcw, Send, Trash2, X, MapPin } from 'lucide-react';

interface CommentsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  comments: BoardComment[];
  activeCommentId: string | null;
  onSelectComment: (comment: BoardComment) => void;
  onToggleResolved: (commentId: string, resolved: boolean) => Promise<void>;
  onAddReply: (commentId: string, text: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  canComment: boolean;
}

export const CommentsDrawer: React.FC<CommentsDrawerProps> = ({
  isOpen,
  onClose,
  comments,
  activeCommentId,
  onSelectComment,
  onToggleResolved,
  onAddReply,
  onDeleteComment,
  canComment
}) => {
  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const filtered = comments.filter((c) => {
    if (filter === 'open') return !c.resolved;
    if (filter === 'resolved') return c.resolved;
    return true;
  });

  const handleReplySubmit = async (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    const text = (replyDrafts[commentId] || '').trim();
    if (!text) return;
    setSubmittingId(commentId);
    try {
      await onAddReply(commentId, text);
      setReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <aside className="fixed top-16 sm:top-20 left-2.5 right-2.5 sm:left-auto sm:right-4 bottom-20 sm:bottom-24 z-40 sm:w-96 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 rounded-2xl shadow-2xl flex flex-col overflow-hidden pointer-events-auto">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Review Comments
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Use Pin Comment (M) to drop on canvas
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
          aria-label="Close comments"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 bg-slate-50/70 dark:bg-slate-950/50">
        {(['open', 'resolved', 'all'] as const).map((tab) => {
          const count =
            tab === 'open'
              ? comments.filter((c) => !c.resolved).length
              : tab === 'resolved'
              ? comments.filter((c) => c.resolved).length
              : comments.length;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition flex items-center gap-1 ${
                filter === tab
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              <span>{tab}</span>
              <span className="font-mono tabular-nums opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Comments List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-xs leading-relaxed">
            No {filter === 'all' ? '' : filter} comments yet.
            <br />
            Select the Pin Comment tool (M) and click anywhere on the canvas.
          </div>
        ) : (
          filtered.map((comment) => {
            const isActive = activeCommentId === comment.id;
            return (
              <div
                key={comment.id}
                onClick={() => onSelectComment(comment)}
                className={`p-3.5 rounded-xl border transition cursor-pointer ${
                  isActive
                    ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar name={comment.authorName} src={comment.authorAvatar} size="xs" />
                    <div className="truncate">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {comment.authorName}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 flex items-center gap-1 tabular-nums">
                        <MapPin className="w-2.5 h-2.5" />
                        {Math.round(comment.x)}, {Math.round(comment.y)}
                      </div>
                    </div>
                  </div>

                  {canComment && (
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onToggleResolved(comment.id, !comment.resolved)}
                        className={`p-1 rounded-lg transition ${
                          comment.resolved
                            ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                            : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                        }`}
                        title={comment.resolved ? 'Reopen Thread' : 'Mark Resolved'}
                      >
                        {comment.resolved ? <RotateCcw className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteComment(comment.id)}
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                        title="Delete Thread"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed mb-2">
                  {comment.text}
                </p>

                {comment.replies.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
                    {comment.replies.map((rep) => (
                      <div key={rep.id} className="pl-2.5 border-l border-indigo-400/70">
                        <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {rep.authorName}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">{rep.text}</p>
                      </div>
                    ))}
                  </div>
                )}

                {canComment && (
                  <form
                    onSubmit={(e) => handleReplySubmit(e, comment.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2.5 flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      placeholder="Reply…"
                      value={replyDrafts[comment.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [comment.id]: e.target.value }))
                      }
                      className="flex-1 h-8 px-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={submittingId === comment.id}
                      className="w-8 h-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center justify-center transition disabled:opacity-50"
                      title="Send Reply"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
