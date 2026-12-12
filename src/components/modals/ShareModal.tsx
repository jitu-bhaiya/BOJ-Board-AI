/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BoardMember, Role } from '../../types/index';
import { api } from '../../services/api';
import { Avatar } from '../ui/Avatar';
import { Users, Copy, Check, X, UserPlus } from 'lucide-react';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
}

export const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose, boardId }) => {
  const [members, setMembers] = useState<BoardMember[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('EDITOR');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchMembers = async () => {
    try {
      const data = await api.getBoardMembers(boardId);
      setMembers(data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      fetchMembers();
    }
  }, [isOpen, boardId]);

  if (!isOpen) return null;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await api.inviteMember(boardId, email.trim(), role);
      setEmail('');
      await fetchMembers();
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : 'Error inviting member');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Share Whiteboard
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Collaborate in real time with teammates
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Invite Form */}
        <form onSubmit={handleInvite} className="space-y-2 mb-5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Invite by Email or Mobile
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              placeholder="sara@nexusboard.ai or +91 98111 22233"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 h-10 px-3.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
            />
            <div className="flex gap-2">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="h-10 px-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
              >
                <option value="EDITOR">Editor</option>
                <option value="VIEWER">Viewer</option>
              </select>
              <button
                type="submit"
                disabled={loading}
                className="h-10 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 disabled:opacity-50 shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" /> Invite
              </button>
            </div>
          </div>
        </form>

        {/* Copy Share Link */}
        <div className="p-2.5 pl-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 rounded-xl flex items-center justify-between gap-3 mb-5">
          <div className="truncate text-xs text-slate-500 dark:text-slate-400 font-mono">
            {window.location.href}
          </div>
          <button
            type="button"
            onClick={handleCopyLink}
            className="h-8 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-xs font-semibold text-indigo-600 dark:text-indigo-400 rounded-lg transition flex items-center gap-1.5 flex-shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
        </div>

        {/* Members List */}
        <div>
          <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
            Active Collaborators (<span className="tabular-nums">{members.length}</span>)
          </h4>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between p-2.5 bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={m.userName || m.userEmail || m.userPhone} src={m.userAvatar} size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {m.userName || m.userEmail || m.userPhone}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {m.userEmail || m.userPhone}
                    </div>
                  </div>
                </div>

                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 capitalize shrink-0 pl-2">
                  {m.role.toLowerCase()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
