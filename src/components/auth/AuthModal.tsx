/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { PasswordStrengthIndicator } from './PasswordStrengthIndicator';
import { Avatar } from '../ui/Avatar';
import { BojLogo } from '../ui/BojLogo';
import {
  LogIn,
  UserPlus,
  X,
  Eye,
  EyeOff,
  Mail,
  Phone,
  Lock,
  User,
  AlertCircle,
  Check
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'signup';
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 32 : -32,
    opacity: 0
  }),
  center: {
    x: 0,
    opacity: 1
  },
  exit: (direction: number) => ({
    x: direction < 0 ? 32 : -32,
    opacity: 0
  })
};

function looksLikePhone(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && /^[\d+\s()-]+$/.test(trimmed);
}

function isValidPhoneClient(value: string): boolean {
  const cleaned = value.trim().replace(/[\s\-().]/g, '');
  return /^\+?\d{7,15}$/.test(cleaned);
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login'
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [signupMethod, setSignupMethod] = useState<'email' | 'mobile'>('email');
  const [direction, setDirection] = useState<number>(initialMode === 'signup' ? 1 : -1);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [metCount, setMetCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const { login, signup, demoLogin } = useAuth();

  const handleModeChange = (newMode: 'login' | 'signup') => {
    if (newMode === mode) return;
    setDirection(newMode === 'signup' ? 1 : -1);
    setMode(newMode);
    setError(null);
  };

  if (!isOpen) return null;

  const triggerSuccessAndClose = () => {
    setLoading(false);
    setIsSuccess(true);
    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'login') {
      if (!identifier.trim()) {
        setError('Please enter your email or mobile number.');
        return;
      }
      if (looksLikePhone(identifier) && !isValidPhoneClient(identifier)) {
        setError('Please enter a valid mobile number (7–15 digits).');
        return;
      }
    }

    if (mode === 'signup') {
      if (signupMethod === 'mobile' && !isValidPhoneClient(phone)) {
        setError('Please enter a valid mobile number (7–15 digits).');
        return;
      }
      if (signupMethod === 'email' && phone.trim() && !isValidPhoneClient(phone)) {
        setError('Please enter a valid mobile number (7–15 digits) or leave it blank.');
        return;
      }
      if (metCount < 3) {
        setError('Please choose a stronger password matching at least 3 security rules.');
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === 'login') {
        await login(identifier.trim(), password);
      } else {
        await signup({
          name: name.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          password
        });
      }
      triggerSuccessAndClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please check credentials.');
      setLoading(false);
    }
  };

  const handleDemoClick = async (role: 'alex' | 'sara') => {
    setError(null);
    setLoading(true);
    try {
      await demoLogin(role);
      triggerSuccessAndClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Demo access failed');
      setLoading(false);
    }
  };

  const loginIsPhone = looksLikePhone(identifier);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 overflow-y-auto"
      >
        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0, y: 12 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden relative my-auto"
        >
          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 transition z-10"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Architectural Studio Header */}
          <div className="p-6 pb-5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5 mb-2">
              <BojLogo size="sm" />
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                BOJ Board AI
              </span>
            </div>
            <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
              {mode === 'login'
                ? 'Sign in with your email or mobile number to sync your whiteboards.'
                : 'Create your workspace account using email or mobile number.'}
            </p>

            {/* Mode Segmented Tab Toggle */}
            <div className="mt-4 p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center gap-1 relative">
              <button
                type="button"
                onClick={() => handleModeChange('login')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 relative z-10 ${
                  mode === 'login'
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {mode === 'login' && (
                  <motion.div
                    layoutId="tabPill"
                    className="absolute inset-0 bg-white dark:bg-slate-800 rounded-lg shadow-xs"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <LogIn className="w-3.5 h-3.5" /> Sign In
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleModeChange('signup')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 relative z-10 ${
                  mode === 'signup'
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {mode === 'signup' && (
                  <motion.div
                    layoutId="tabPill"
                    className="absolute inset-0 bg-white dark:bg-slate-800 rounded-lg shadow-xs"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5" /> Register
                </span>
              </button>
            </div>
          </div>

          {/* Modal Form Content */}
          <div className="p-6 relative min-h-[320px] overflow-hidden">
            <AnimatePresence mode="wait" custom={direction}>
              {isSuccess ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="py-12 flex flex-col items-center justify-center text-center space-y-3"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: [0, 1.15, 1] }}
                    transition={{ duration: 0.45, ease: 'backOut' }}
                    className="w-14 h-14 rounded-full bg-emerald-500/10 border-2 border-emerald-500 text-emerald-600 dark:text-emerald-400 flex items-center justify-center"
                  >
                    <Check className="w-7 h-7 stroke-[2.5]" />
                  </motion.div>
                  <div>
                    <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      You&apos;re signed in
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Opening your studio workspace…
                    </p>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={mode}
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2, ease: 'easeInOut' }}
                >
                  {error && (
                    <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/80 rounded-xl text-red-700 dark:text-red-300 text-xs font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    {mode === 'signup' && (
                      <>
                        {/* Email vs Mobile Toggle */}
                        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
                          <button
                            type="button"
                            onClick={() => {
                              setSignupMethod('email');
                              setError(null);
                            }}
                            className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                              signupMethod === 'email'
                                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                          >
                            <Mail className="w-3.5 h-3.5" /> With Email
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSignupMethod('mobile');
                              setError(null);
                            }}
                            className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                              signupMethod === 'mobile'
                                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                          >
                            <Phone className="w-3.5 h-3.5" /> With Mobile
                          </button>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Full Name
                          </label>
                          <div className="relative">
                            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                              type="text"
                              required
                              placeholder="e.g. Alex Rivera"
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              className="w-full h-10 pl-10 pr-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white transition"
                            />
                          </div>
                        </div>

                        {signupMethod === 'mobile' ? (
                          <>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Mobile Number
                              </label>
                              <div className="relative">
                                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                  type="tel"
                                  required
                                  autoComplete="tel"
                                  placeholder="+91 98765 43210"
                                  value={phone}
                                  onChange={(e) => setPhone(e.target.value)}
                                  className="w-full h-10 pl-10 pr-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white transition"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                                Email Address <span className="font-normal">(optional)</span>
                              </label>
                              <div className="relative">
                                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                  type="email"
                                  autoComplete="email"
                                  placeholder="alex@example.com"
                                  value={email}
                                  onChange={(e) => setEmail(e.target.value)}
                                  className="w-full h-10 pl-10 pr-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white transition"
                                />
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Email Address
                              </label>
                              <div className="relative">
                                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                  type="email"
                                  required
                                  autoComplete="email"
                                  placeholder="alex@nexusboard.ai"
                                  value={email}
                                  onChange={(e) => setEmail(e.target.value)}
                                  className="w-full h-10 pl-10 pr-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white transition"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                                Mobile Number <span className="font-normal">(optional)</span>
                              </label>
                              <div className="relative">
                                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                  type="tel"
                                  autoComplete="tel"
                                  placeholder="+91 98765 43210"
                                  value={phone}
                                  onChange={(e) => setPhone(e.target.value)}
                                  className="w-full h-10 pl-10 pr-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white transition"
                                />
                              </div>
                            </div>
                          </>
                        )}
                      </>
                    )}

                    {mode === 'login' && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Email or Mobile Number
                        </label>
                        <div className="relative">
                          {loginIsPhone ? (
                            <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-500" />
                          ) : (
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          )}
                          <input
                            type="text"
                            required
                            autoComplete="username"
                            placeholder="alex@nexusboard.ai or +91 98765 43210"
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            className="w-full h-10 pl-10 pr-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white transition"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full h-10 pl-10 pr-10 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      {mode === 'signup' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mt-2 overflow-hidden"
                        >
                          <PasswordStrengthIndicator
                            password={password}
                            onChangeScore={(count) => setMetCount(count)}
                            showChecklist={true}
                          />
                        </motion.div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading || (mode === 'signup' && metCount < 3)}
                      className="w-full h-11 mt-1 px-4 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold rounded-xl transition shadow-sm shadow-indigo-600/20 flex items-center justify-center gap-2 text-xs disabled:opacity-50"
                    >
                      {loading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : mode === 'login' ? (
                        <>
                          <LogIn className="w-4 h-4" /> Continue to Whiteboard
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4" /> Create Free Account
                        </>
                      )}
                    </button>
                  </form>

                  {/* Quick Demo Divider */}
                  <div className="relative my-5">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                    </div>
                    <div className="relative flex justify-center text-[10px] uppercase tracking-wider font-bold">
                      <span className="bg-white dark:bg-slate-900 px-3 text-slate-400">
                        Instant Demo Profiles
                      </span>
                    </div>
                  </div>

                  {/* Demo Account Cards */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => handleDemoClick('alex')}
                      type="button"
                      disabled={loading}
                      className="p-2.5 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 rounded-xl transition text-left flex items-center gap-2.5"
                    >
                      <Avatar name="Alex Rivera" size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                          Alex Rivera
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          +91 98765 43210
                        </div>
                      </div>
                    </button>

                    <button
                      onClick={() => handleDemoClick('sara')}
                      type="button"
                      disabled={loading}
                      className="p-2.5 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 rounded-xl transition text-left flex items-center gap-2.5"
                    >
                      <Avatar name="Sara Chen" size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                          Sara Chen
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          +91 98111 22233
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Switch Mode Link */}
                  <div className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
                    {mode === 'login' ? (
                      <>
                        Don&apos;t have an account?{' '}
                        <button
                          type="button"
                          onClick={() => handleModeChange('signup')}
                          className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                        >
                          Create one now
                        </button>
                      </>
                    ) : (
                      <>
                        Already registered?{' '}
                        <button
                          type="button"
                          onClick={() => handleModeChange('login')}
                          className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                        >
                          Sign in here
                        </button>
                      </>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
