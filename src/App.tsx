/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Dashboard } from './components/dashboard/Dashboard';
import { InfiniteCanvas } from './components/canvas/InfiniteCanvas';
import { AuthModal } from './components/auth/AuthModal';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { BojLogo } from './components/ui/BojLogo';

function MainApp() {
  const { loading } = useAuth();
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center text-slate-900 dark:text-white font-sans transition-colors">
        <BojLogo size="lg" className="mb-4" />
        <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400 font-medium text-sm">
          <div className="w-4 h-4 border-2 border-indigo-600 dark:border-indigo-400 border-t-transparent rounded-full animate-spin" />
          <span>Loading BOJ Studio…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors">
      {activeBoardId ? (
        <InfiniteCanvas
          boardId={activeBoardId}
          onBackToDashboard={() => setActiveBoardId(null)}
        />
      ) : (
        <Dashboard
          onSelectBoard={(id) => setActiveBoardId(id)}
          onOpenAuth={() => setIsAuthOpen(true)}
        />
      )}

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
      />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
