'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { MetaTraderTrade } from '@/types/trade';
import { TradeCandleChart } from './Charts/TradeCandleChart';
import {
  X,
  Check,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Zap,
  Plus
} from 'lucide-react';

interface CleanTradeModalProps {
  trade: MetaTraderTrade | null;
  onClose: () => void;
  onSave: (updated: MetaTraderTrade) => void;
  onPrevTrade?: () => void;
  onNextTrade?: () => void;
  tradeIndex?: number;
  totalTrades?: number;
  customSetups?: string[];
  onAddCustomSetup?: (setupName: string) => void;
  onRemoveCustomSetup?: (setupName: string) => void;
}

const COMMON_SETUPS = [
  'ICT Silver Bullet',
  'Order Block & FVG',
  'Liquidity Sweep & MSS',
  'Break & Retest',
  'Trend Continuation',
  'Asian H/L Sweep',
];

const QUICK_MISTAKES = [
  'FOMO',
  'Chased Entry',
  'Moved Stop Loss',
  'Overleveraged',
  'Early Exit',
  'Traded News',
];

export const CleanTradeModal: React.FC<CleanTradeModalProps> = ({
  trade,
  onClose,
  onSave,
  onPrevTrade,
  onNextTrade,
  tradeIndex,
  totalTrades,
  customSetups = [],
  onAddCustomSetup,
  onRemoveCustomSetup,
}) => {
  if (!trade) return null;

  const [setup, setSetup] = useState(trade.setup || '');
  const [newSetupInput, setNewSetupInput] = useState('');
  const [mistakes, setMistakes] = useState<string[]>(trade.mistakes || []);
  const [followedRules, setFollowedRules] = useState(trade.followedRules);
  const [notes, setNotes] = useState(trade.notes || '');
  const [autoSaveStatus, setAutoSaveStatus] = useState<string | null>(null);

  const allSetups = Array.from(new Set([...COMMON_SETUPS, ...customSetups]));

  // Sync state if trade changes
  useEffect(() => {
    setSetup(trade.setup || '');
    setNewSetupInput('');
    setMistakes(trade.mistakes || []);
    setFollowedRules(trade.followedRules);
    setNotes(trade.notes || '');
    setAutoSaveStatus(null);
  }, [trade.id]);

  // Immediate save helper with visual feedback
  const triggerSave = useCallback(
    (patch: Partial<MetaTraderTrade>) => {
      const updated: MetaTraderTrade = {
        ...trade,
        ...patch,
      };
      onSave(updated);
      setAutoSaveStatus('Saved');
      setTimeout(() => setAutoSaveStatus(null), 1800);
    },
    [trade, onSave]
  );

  // Silent background save for automatic chart snapshot (prevents re-render loop)
  const handleScreenshotCaptured = useCallback(
    (dataUrl: string) => {
      if (trade.autoChartScreenshot === dataUrl) return;
      onSave({
        ...trade,
        autoChartScreenshot: dataUrl,
      });
    },
    [trade, onSave]
  );

  // Quick setup picker
  const handleSelectSetup = (s: string) => {
    const nextSetup = setup === s ? '' : s;
    setSetup(nextSetup);
    triggerSave({ setup: nextSetup || undefined });
  };

  // Add & permanently save a custom strategy setup
  const handleAddAndSelectCustomSetup = () => {
    const trimmed = newSetupInput.trim();
    if (!trimmed) return;
    if (onAddCustomSetup) {
      onAddCustomSetup(trimmed);
    }
    setSetup(trimmed);
    setNewSetupInput('');
    triggerSave({ setup: trimmed });
  };

  // Rule verdict toggle
  const handleSetRuleAdherence = (passed: boolean) => {
    setFollowedRules(passed);
    const nextMistakes = passed ? [] : mistakes;
    setMistakes(nextMistakes);
    triggerSave({ followedRules: passed, mistakes: nextMistakes });
  };

  // Quick mistake tag toggle
  const handleToggleMistake = (m: string) => {
    const exists = mistakes.includes(m);
    const next = exists ? mistakes.filter((x) => x !== m) : [...mistakes, m];
    setMistakes(next);
    setFollowedRules(false);
    triggerSave({ followedRules: false, mistakes: next });
  };

  // Debounced note save
  const noteDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const handleNoteChange = (text: string) => {
    setNotes(text);
    if (noteDebounceRef.current) clearTimeout(noteDebounceRef.current);
    noteDebounceRef.current = setTimeout(() => {
      triggerSave({ notes: text.trim() || undefined });
    }, 600);
  };

  // Keyboard navigation (Esc to close, Left/Right arrow to cycle trades when not typing)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowLeft' && onPrevTrade) {
        e.preventDefault();
        onPrevTrade();
      }
      if (e.key === 'ArrowRight' && onNextTrade) {
        e.preventDefault();
        onNextTrade();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onPrevTrade, onNextTrade]);

  const isProfit = trade.netProfit >= 0;

  // Duration
  const openTime = new Date(trade.openTime).getTime();
  const closeTime = new Date(trade.closeTime).getTime();
  const diffMs = Math.max(0, closeTime - openTime);
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const durationStr =
    diffHours > 0
      ? `${diffHours}h ${diffMins % 60}m`
      : `${diffMins}m ${Math.floor((diffMs % 60000) / 1000)}s`;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden animate-in fade-in duration-150">
      <div className="bg-[#0c0d10] border border-white/[0.08] rounded-2xl w-full max-w-[1440px] h-[94vh] flex flex-col shadow-2xl overflow-hidden font-sans">
        {/* ========================================================================= */}
        {/* TOP BAR: TRADE IDENTIFIER & EXECUTION SUMMARY */}
        {/* ========================================================================= */}
        <div className="border-b border-white/[0.07] bg-white/[0.02] p-4 sm:px-6 sm:py-3.5 shrink-0">
          <div className="flex items-center justify-between gap-3">
            {/* Left: Identity, Quick Nav & P&L */}
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xl sm:text-2xl font-bold tracking-tight text-white font-sans">
                {trade.symbol}
              </span>

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold font-mono ${
                  trade.type === 'BUY'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                }`}
              >
                {trade.type === 'BUY' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                {trade.type} {trade.lots.toFixed(2)}L
              </span>

              <span className="text-xs text-zinc-500 font-mono">#{trade.ticket}</span>

              {/* Trade Cycler (Prev / Next buttons) */}
              {(onPrevTrade || onNextTrade) && (
                <div className="flex items-center gap-1 ml-2 bg-white/[0.03] border border-white/[0.08] p-0.5 rounded-lg text-xs">
                  <button
                    onClick={onPrevTrade}
                    disabled={!onPrevTrade}
                    title="Previous trade (Left Arrow)"
                    className="p-1 rounded text-zinc-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  {tradeIndex !== undefined && totalTrades !== undefined && (
                    <span className="px-1 text-[11px] font-mono text-zinc-400">
                      {tradeIndex + 1} / {totalTrades}
                    </span>
                  )}
                  <button
                    onClick={onNextTrade}
                    disabled={!onNextTrade}
                    title="Next trade (Right Arrow)"
                    className="p-1 rounded text-zinc-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Right: Net P&L & Close */}
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div
                  className={`text-xl sm:text-2xl font-bold font-mono tracking-tight ${
                    isProfit ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {isProfit ? '+' : ''}${trade.netProfit.toFixed(2)}
                </div>
                <div className="text-[10px] text-zinc-500 font-mono">
                  {trade.pips >= 0 ? `+${trade.pips}` : trade.pips} pips
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
                title="Close (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Secondary Execution Details Strip */}
          <div className="mt-2.5 pt-2.5 border-t border-white/[0.04] grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono text-zinc-400">
            <div>
              <span className="text-[10px] uppercase text-zinc-500 block font-sans">Execution</span>
              <span className="text-zinc-200">{trade.openPrice}</span>
              <span className="text-zinc-600 mx-1">→</span>
              <span className="text-white font-semibold">{trade.closePrice}</span>
              {(trade.stopLoss || trade.takeProfit) && (
                <span className="text-[10px] text-zinc-500 block mt-0.5">
                  SL: {trade.stopLoss ?? '—'} • TP: {trade.takeProfit ?? '—'}
                </span>
              )}
            </div>

            <div>
              <span className="text-[10px] uppercase text-zinc-500 block font-sans">Fees & Carry</span>
              <span className="text-zinc-300 block">Comm: ${trade.commission.toFixed(2)}</span>
              <span className="text-zinc-400 text-[10px]">Swap: ${trade.swap.toFixed(2)}</span>
            </div>

            <div>
              <span className="text-[10px] uppercase text-zinc-500 block font-sans">Timing</span>
              <span className="text-zinc-300 block">{durationStr}</span>
              <span className="text-zinc-400 text-[10px]">Session: {trade.session}</span>
            </div>

            <div>
              <span className="text-[10px] uppercase text-zinc-500 block font-sans">Closed</span>
              <span className="text-zinc-300 block">{trade.closeTime.slice(0, 16).replace('T', ' ')}</span>
              <span className="text-zinc-500 text-[10px]">UTC Time</span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SPLIT BODY: LEFT = STREAMLINED RAPID JOURNAL, RIGHT = 30M EXECUTION CHART */}
        {/* ========================================================================= */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07] overflow-hidden">
          {/* ----------------------------------------------------------------------- */}
          {/* LEFT: ZERO-FRICTION JOURNALING (Fast 3-step logger, auto-saved) */}
          {/* ----------------------------------------------------------------------- */}
          <div className="lg:col-span-5 p-4 sm:p-6 flex flex-col justify-between overflow-y-auto bg-[#0c0d10] space-y-5">
            <div className="space-y-4">
              {/* Header with live auto-save badge */}
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-white">
                    Quick Journal Log
                  </span>
                </div>

                <div className="text-[11px] font-mono flex items-center gap-1.5 text-zinc-400">
                  {autoSaveStatus ? (
                    <span className="text-emerald-400 flex items-center gap-1 animate-in fade-in">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Auto-saved!
                    </span>
                  ) : (
                    <span className="text-zinc-500 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80" />
                      Auto-saves instantly
                    </span>
                  )}
                </div>
              </div>

              {/* STEP 1: PLAYBOOK SETUP (1-Click + Custom Strategy Creator) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-medium text-zinc-300">
                    1. Strategy Setup <span className="text-zinc-500 font-normal">(1-Click or Define Custom)</span>
                  </label>
                  {setup && (
                    <span className="text-[10px] font-mono text-emerald-400">
                      Active: {setup}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {allSetups.map((s) => {
                    const isSelected = setup === s;
                    const isCustom = !COMMON_SETUPS.includes(s);
                    return (
                      <div key={s} className="inline-flex items-center group">
                        <button
                          type="button"
                          onClick={() => handleSelectSetup(s)}
                          className={`text-xs px-3 py-1.5 transition border text-left flex items-center gap-1 ${
                            isCustom && onRemoveCustomSetup ? 'rounded-l-lg border-r-0' : 'rounded-lg'
                          } ${
                            isSelected
                              ? 'bg-white text-zinc-950 font-bold border-white shadow-xs'
                              : 'bg-white/[0.03] text-zinc-400 border-white/[0.07] hover:border-white/[0.2] hover:text-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 shrink-0" />}
                          <span>{s}</span>
                        </button>
                        {isCustom && onRemoveCustomSetup && (
                          <button
                            type="button"
                            onClick={() => {
                              onRemoveCustomSetup(s);
                              if (setup === s) {
                                setSetup('');
                                triggerSave({ setup: undefined });
                              }
                            }}
                            title={`Remove custom strategy "${s}"`}
                            className={`px-1.5 py-1.5 rounded-r-lg border text-xs transition ${
                              isSelected
                                ? 'bg-zinc-200 text-zinc-700 hover:text-rose-600 border-white'
                                : 'bg-white/[0.03] text-zinc-500 hover:text-rose-400 border-white/[0.07] hover:border-white/[0.2]'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add & Persist Custom Strategy Input */}
                <div className="mt-2.5 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newSetupInput}
                    onChange={(e) => setNewSetupInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddAndSelectCustomSetup();
                      }
                    }}
                    placeholder="Define new custom strategy (e.g. London Judas Swing)..."
                    className="flex-1 text-xs px-3 py-1.5 rounded-lg bg-white/[0.02] border border-white/[0.08] text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/60 font-sans"
                  />
                  <button
                    type="button"
                    onClick={handleAddAndSelectCustomSetup}
                    disabled={!newSetupInput.trim()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 disabled:pointer-events-none text-emerald-400 border border-emerald-500/30 text-xs font-semibold transition flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Save Strategy</span>
                  </button>
                </div>
              </div>

              {/* STEP 2: PLAN ADHERENCE & MISTAKE (1-Click) */}
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-zinc-300">
                  2. Plan & Rules Execution <span className="text-zinc-500 font-normal">(1-Click)</span>
                </label>

                {/* Big Two-Choice Toggle */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetRuleAdherence(true)}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      followedRules && mistakes.length === 0
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-xs'
                        : 'bg-white/[0.02] text-zinc-400 border-white/[0.06] hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Followed Plan (Clean)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSetRuleAdherence(false)}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      !followedRules || mistakes.length > 0
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 shadow-xs'
                        : 'bg-white/[0.02] text-zinc-400 border-white/[0.06] hover:text-white'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                    <span>Broke Rule / Mistake</span>
                  </button>
                </div>

                {/* If mistake is toggled, reveal quick 1-click mistake tags */}
                {(!followedRules || mistakes.length > 0) && (
                  <div className="pt-1.5 animate-in fade-in duration-150">
                    <span className="text-[11px] text-zinc-400 block mb-1.5">Select mistake tag(s):</span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_MISTAKES.map((m) => {
                        const active = mistakes.includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => handleToggleMistake(m)}
                            className={`text-[11px] px-2.5 py-1 rounded-md border transition flex items-center gap-1 ${
                              active
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-semibold'
                                : 'bg-white/[0.02] text-zinc-400 border-white/[0.06] hover:border-white/[0.15] hover:text-white'
                            }`}
                          >
                            {active && <Check className="w-3 h-3" />}
                            <span>{m}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 3: RAPID BULLET NOTE (Auto-saved) */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  3. Quick Key Takeaway <span className="text-zinc-500 font-normal">(Auto-saved)</span>
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => handleNoteChange(e.target.value)}
                  placeholder="What triggered entry? What is the main lesson from this execution?"
                  className="w-full text-xs p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white placeholder-zinc-600 focus:outline-none focus:border-white/30 resize-none font-sans"
                />
              </div>
            </div>

            {/* Quick Status Footer */}
            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
              <span className="flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Changes auto-saved to ticket #{trade.ticket}
              </span>
              <span>Use ← / → keys to review trades</span>
            </div>
          </div>

          {/* ----------------------------------------------------------------------- */}
          {/* RIGHT: THE 30M EXECUTION CHART */}
          {/* ----------------------------------------------------------------------- */}
          <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col bg-[#09090b] overflow-hidden">
            <div className="flex items-center justify-between mb-2 shrink-0">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                  30M Execution Framing
                </h4>
              </div>
              <span className="text-[11px] text-zinc-500">Entry & Exit Markers Placed</span>
            </div>

            {/* Chart Canvas */}
            <div className="flex-1 min-h-[380px] rounded-xl border border-white/[0.07] overflow-hidden bg-[#131722] flex flex-col">
              <TradeCandleChart
                trade={trade}
                className="w-full h-full flex-1"
                onScreenshotCaptured={handleScreenshotCaptured}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
