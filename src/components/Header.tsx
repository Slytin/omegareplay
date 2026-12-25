'use client';

import React from 'react';
import Link from 'next/link';
import { 
  TrendingUp, 
  Upload, 
  RefreshCw, 
  Sparkles, 
  Trash2, 
  ShieldCheck, 
  Layers,
  Compass
} from 'lucide-react';

interface HeaderProps {
  tradeCount: number;
  accountNumber?: string;
  onOpenSyncModal: (initialTab?: 'mt5' | 'upload' | 'demo') => void;
  onOpenPlaybooks: () => void;
  onResetSampleData: () => void;
  onClearTrades: () => void;
  activeView?: 'journal' | 'analysis';
}

export const Header: React.FC<HeaderProps> = ({
  tradeCount,
  accountNumber = '5029182 (Demo / MT5)',
  onOpenSyncModal,
  onOpenPlaybooks,
  onResetSampleData,
  onClearTrades,
  activeView = 'journal'
}) => {
  return (
    <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur sticky top-0 z-30 px-3 sm:px-6 py-2.5 sm:py-4">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        {/* Brand & Account Info */}
        <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
          <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 shadow-lg shadow-emerald-500/20 shrink-0">
            <div className="h-full w-full bg-zinc-950 rounded-[10px] flex items-center justify-center">
              <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-400" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <h1 className="text-base sm:text-xl font-bold tracking-tight text-white truncate">TradingJournal</h1>
              <span className="text-[10px] sm:text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                MT4 / MT5
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-zinc-400 mt-0.5 truncate">
              <ShieldCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-zinc-500 shrink-0" />
              <span className="truncate">Acc: <strong className="text-zinc-200">{accountNumber}</strong></span>
              <span>•</span>
              <span className="shrink-0">{tradeCount} trades</span>
            </div>
          </div>

          {/* Primary View Switcher (Desktop / Tablet) */}
          <div className="hidden sm:inline-flex rounded-xl bg-zinc-900 p-1 border border-zinc-800 text-xs ml-3">
            <Link
              href="/"
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
                activeView === 'journal'
                  ? 'bg-emerald-600 text-white font-bold shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>📊 Journal</span>
            </Link>
            <Link
              href="/analysis"
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
                activeView === 'analysis'
                  ? 'bg-emerald-600 text-white font-bold shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Chart Analysis</span>
            </Link>
          </div>
        </div>

        {/* Action Controls (Horizontally scrollable on small screens) */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 sm:pb-0 w-full md:w-auto -mx-1 px-1">
          {/* Mobile Chart Analysis Link */}
          <Link
            href="/analysis"
            className="sm:hidden flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg transition shrink-0 whitespace-nowrap shadow-xs"
          >
            <Compass className="h-3.5 w-3.5 text-emerald-400" />
            <span>Analysis</span>
          </Link>

          {/* Strategy Manager */}
          <button
            onClick={onOpenPlaybooks}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-purple-300 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 rounded-lg transition shrink-0 whitespace-nowrap shadow-xs"
          >
            <Layers className="h-3.5 w-3.5 text-purple-400" />
            <span>Strategies</span>
          </button>

          {/* Direct MT5 Login Sync */}
          <button
            onClick={() => onOpenSyncModal('mt5')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition shadow-md shadow-emerald-500/20 shrink-0 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sync MT5</span>
          </button>

          {/* Import Statement */}
          <button
            onClick={() => onOpenSyncModal('upload')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition shrink-0 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-blue-400" />
            <span>Import</span>
          </button>

          {/* Load Sample Data */}
          <button
            onClick={onResetSampleData}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition shrink-0 whitespace-nowrap"
            title="Load 30 days of realistic sample trades"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>Sample</span>
          </button>

          {/* Clear */}
          {tradeCount > 0 && (
            <button
              onClick={onClearTrades}
              className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition shrink-0"
              title="Clear all trade data"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
