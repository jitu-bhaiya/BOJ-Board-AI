/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, XCircle } from 'lucide-react';

export interface Requirement {
  id: string;
  label: string;
  regex: RegExp;
}

export const DEFAULT_PASSWORD_REQUIREMENTS: Requirement[] = [
  { id: 'length', label: '8+ characters', regex: /^.{8,}$/ },
  { id: 'uppercase', label: '1 uppercase letter (A-Z)', regex: /[A-Z]/ },
  { id: 'lowercase', label: '1 lowercase letter (a-z)', regex: /[a-z]/ },
  { id: 'number', label: '1 digit / number (0-9)', regex: /[0-9]/ },
  { id: 'special', label: '1 special character (!@#$...)', regex: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/ }
];

interface PasswordStrengthIndicatorProps {
  password?: string;
  requirements?: Requirement[];
  onChangeScore?: (metCount: number) => void;
  showChecklist?: boolean;
}

export const PasswordStrengthIndicator: React.FC<PasswordStrengthIndicatorProps> = ({
  password = '',
  requirements = DEFAULT_PASSWORD_REQUIREMENTS,
  onChangeScore,
  showChecklist = true
}) => {
  const onChangeScoreRef = useRef(onChangeScore);
  onChangeScoreRef.current = onChangeScore;

  // Evaluate each rule against password
  const criteriaStatus = useMemo(() => {
    return requirements.map((req) => ({
      ...req,
      met: req.regex.test(password)
    }));
  }, [password, requirements]);

  const metCount = useMemo(() => {
    return criteriaStatus.filter((c) => c.met).length;
  }, [criteriaStatus]);

  useEffect(() => {
    onChangeScoreRef.current?.(metCount);
  }, [metCount]);

  // Determine score label, progress percentage, and color theme
  const strengthInfo = useMemo(() => {
    if (!password) return { label: 'Empty', color: 'bg-slate-200 dark:bg-slate-700', text: 'text-slate-400', percentage: 0 };
    if (metCount <= 1) return { label: 'Weak', color: 'bg-red-500', text: 'text-red-500', percentage: 20 };
    if (metCount === 2) return { label: 'Fair', color: 'bg-amber-500', text: 'text-amber-500', percentage: 40 };
    if (metCount === 3) return { label: 'Good', color: 'bg-yellow-500', text: 'text-yellow-500', percentage: 60 };
    if (metCount === 4) return { label: 'Strong', color: 'bg-emerald-500', text: 'text-emerald-500', percentage: 80 };
    return { label: 'Very Strong', color: 'bg-indigo-600', text: 'text-indigo-600 dark:text-indigo-400', percentage: 100 };
  }, [metCount, password]);

  return (
    <div className="space-y-2.5">
      {/* Strength Header */}
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
          Password Strength
        </span>
        {password && (
          <span className={`text-[11px] font-extrabold ${strengthInfo.text}`}>
            {strengthInfo.label}
          </span>
        )}
      </div>

      {/* Progress Bar Container */}
      <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${strengthInfo.color}`}
          initial={{ width: 0 }}
          animate={{ width: `${strengthInfo.percentage}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      {/* Criteria Checklist Pills */}
      {showChecklist && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
          {criteriaStatus.map((c) => (
            <div
              key={c.id}
              className={`flex items-center gap-1.5 text-[10px] font-semibold transition-colors ${
                c.met
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {c.met ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
              ) : (
                <XCircle className="w-3.5 h-3.5 text-slate-300 dark:text-slate-700 flex-shrink-0" />
              )}
              <span>{c.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
