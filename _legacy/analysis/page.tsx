'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { StandaloneAnalysisChart } from '@/components/Charts/StandaloneAnalysisChart';
import {
  TrendingUp,
  Search,
  BookOpen,
  Calendar,
  Layers,
  Sparkles,
  ChevronRight,
  ShieldAlert,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Compass
} from 'lucide-react';

const WATCHLIST = [
  { symbol: 'XAUUSD', name: 'Gold', category: 'Metals' },
  { symbol: 'NDX100', name: 'Nasdaq 100', category: 'Indices' },
  { symbol: 'US30', name: 'Dow Jones', category: 'Indices' },
  { symbol: 'EURUSD', name: 'Euro / USD', category: 'Forex' },
  { symbol: 'GBPUSD', name: 'Cable', category: 'Forex' },
  { symbol: 'GBPJPY', name: 'Geppy', category: 'Forex' },
  { symbol: 'BTCUSD', name: 'Bitcoin', category: 'Crypto' },
];

export default function AnalysisPage() {
  const [activeSymbol, setActiveSymbol] = useState<string>('XAUUSD');
  const [activeTimeframe, setActiveTimeframe] = useState<string>('M30');
  const [customSearch, setCustomSearch] = useState<string>('');
  const [isPlanOpen, setIsPlanOpen] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setIsPlanOpen(true);
    }
  }, []);

  // Pre-market plan state for active symbol
  const [dailyBias, setDailyBias] = useState<'Bullish' | 'Bearish' | 'Neutral'>('Bullish');
  const [keyLevel, setKeyLevel] = useState<string>('');
  const [sessionNotes, setSessionNotes] = useState<string>('');
  const [savedPlanNotice, setSavedPlanNotice] = useState<boolean>(false);

  // Storage key for symbol plan
  const planStorageKey = `premarket_plan_${activeSymbol}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(planStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setDailyBias(parsed.bias || 'Bullish');
        setKeyLevel(parsed.keyLevel || '');
        setSessionNotes(parsed.notes || '');
        return;
      }
    } catch (e) {
      console.error('Failed to load plan', e);
    }
    // Default empty plan
    setDailyBias('Bullish');
    setKeyLevel('');
    setSessionNotes('');
  }, [planStorageKey]);

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const plan = {
        symbol: activeSymbol,
        bias: dailyBias,
        keyLevel,
        notes: sessionNotes,
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem(planStorageKey, JSON.stringify(plan));
      setSavedPlanNotice(true);
      setTimeout(() => setSavedPlanNotice(false), 2000);
    } catch (err) {
      console.error('Failed to save plan', err);
    }
  };

  const handleCustomSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customSearch.trim()) {
      setActiveSymbol(customSearch.trim().toUpperCase());
      setCustomSearch('');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      {/* Top Navigation Bar */}
      <header className="border-b border-zinc-800 bg-zinc-950/85 backdrop-blur sticky top-0 z-30 px-3 sm:px-6 py-2 sm:py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand & Mode Switcher */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 group"
            >
              <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 shadow-lg shadow-emerald-500/20 shrink-0">
                <div className="h-full w-full bg-zinc-950 rounded-[10px] flex items-center justify-center">
                  <TrendingUp className="h-4 w-4 text-emerald-400 group-hover:scale-110 transition" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm sm:text-lg font-bold tracking-tight text-white truncate">TradingJournal</h1>
                  <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 font-medium shrink-0">
                    Analysis Studio
                  </span>
                </div>
              </div>
            </Link>

            {/* Primary View Switcher (Desktop/Tablet) */}
            <div className="hidden sm:inline-flex rounded-xl bg-zinc-900 p-1 border border-zinc-800 text-xs ml-2 sm:ml-4">
              <Link
                href="/"
                className="px-3 py-1.5 rounded-lg font-medium text-zinc-400 hover:text-white transition flex items-center gap-1.5"
              >
                <span>📊 Journal</span>
              </Link>
              <span className="px-3 py-1.5 rounded-lg font-bold bg-emerald-600 text-white shadow-sm flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                <span>Market Analysis</span>
              </span>
            </div>
          </div>

          {/* Quick Return to Journal */}
          <div className="flex items-center gap-1.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to Journal Log</span>
              <span className="sm:hidden font-medium">Journal</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-2 sm:px-6 py-2.5 sm:py-5 space-y-3 sm:space-y-4">
        {/* Watchlist Chips & Search Strip */}
        <div className="flex items-center justify-between gap-2 p-1.5 sm:p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl">
          {/* Watchlist Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 px-0.5 no-scrollbar flex-1 min-w-0">
            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mr-1 hidden lg:inline">
              Watchlist:
            </span>
            {WATCHLIST.map((item) => (
              <button
                key={item.symbol}
                onClick={() => setActiveSymbol(item.symbol)}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border shrink-0 ${
                  activeSymbol === item.symbol
                    ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                    : 'bg-zinc-950/70 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-white'
                }`}
              >
                {item.symbol}
              </button>
            ))}
          </div>

          {/* Custom Symbol Search */}
          <form onSubmit={handleCustomSearchSubmit} className="relative w-28 sm:w-60 shrink-0">
            <Search className="w-3 h-3 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search..."
              value={customSearch}
              onChange={(e) => setCustomSearch(e.target.value)}
              className="w-full pl-7 sm:pl-9 pr-2 py-1 sm:py-1.5 text-xs bg-zinc-950 border border-zinc-800 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 uppercase font-mono"
            />
          </form>
        </div>

        {/* Main Grid: Standalone Chart + Collapsible Pre-Market Plan Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Main Chart Column (12 cols or 8/9 cols depending on side panel) */}
          <div className={isPlanOpen ? 'lg:col-span-8 xl:col-span-9 flex flex-col gap-3' : 'lg:col-span-12 flex flex-col gap-3'}>
            <StandaloneAnalysisChart
              symbol={activeSymbol}
              timeframe={activeTimeframe}
              onTimeframeChange={setActiveTimeframe}
            />
          </div>

          {/* Pre-Market Bias & Game Plan Sidebar */}
          {isPlanOpen ? (
            <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-3">
              <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4 shadow-xl flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-emerald-400" />
                    <h3 className="font-bold text-sm text-white">{activeSymbol} Game Plan</h3>
                  </div>
                  <button
                    onClick={() => setIsPlanOpen(false)}
                    className="text-xs text-zinc-500 hover:text-zinc-300"
                    title="Collapse plan panel"
                  >
                    Hide
                  </button>
                </div>

                <form onSubmit={handleSavePlan} className="flex flex-col gap-3 text-xs">
                  {/* Directional Bias */}
                  <div>
                    <label className="block font-medium text-zinc-300 mb-1.5">Daily / Session Bias</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['Bullish', 'Neutral', 'Bearish'] as const).map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setDailyBias(b)}
                          className={`py-1.5 rounded-lg font-semibold border transition text-center ${
                            dailyBias === b
                              ? b === 'Bullish'
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-xs'
                                : b === 'Bearish'
                                ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 shadow-xs'
                                : 'bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-xs'
                              : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Key Level / Invalidation */}
                  <div>
                    <label className="block font-medium text-zinc-300 mb-1">Key Invalidation / POI Level</label>
                    <input
                      type="text"
                      placeholder="e.g. 2642.50 (Asian High)"
                      value={keyLevel}
                      onChange={(e) => setKeyLevel(e.target.value)}
                      className="w-full px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Pre-Market Notes */}
                  <div>
                    <label className="block font-medium text-zinc-300 mb-1">Pre-Market Thesis & Confluence</label>
                    <textarea
                      rows={6}
                      placeholder="• What is the higher timeframe narrative?&#10;• What liquidity is market targeting?&#10;• Where is invalidation?"
                      value={sessionNotes}
                      onChange={(e) => setSessionNotes(e.target.value)}
                      className="w-full p-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500 resize-none font-sans"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg transition shadow-md flex items-center justify-center gap-1.5"
                  >
                    {savedPlanNotice ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                        <span>Plan Saved!</span>
                      </>
                    ) : (
                      <span>Save Pre-Market Plan</span>
                    )}
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-12 flex justify-end">
              <button
                onClick={() => setIsPlanOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800"
              >
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                <span>Show {activeSymbol} Game Plan Panel</span>
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
