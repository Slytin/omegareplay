'use client';

import React, { useState } from 'react';
import { MetaTraderTrade, TradeType } from '@/types/trade';
import { 
  Search, 
  Filter, 
  ArrowRight, 
  CheckCircle2, 
  AlertTriangle, 
  FileEdit,
  Clock,
  ExternalLink
} from 'lucide-react';

interface TradeTableProps {
  trades: MetaTraderTrade[];
  onSelectTrade: (trade: MetaTraderTrade) => void;
  selectedDate: string | null;
  onClearDateFilter: () => void;
}

export const TradeTable: React.FC<TradeTableProps> = ({
  trades,
  onSelectTrade,
  selectedDate,
  onClearDateFilter,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'WIN' | 'LOSS'>('ALL');

  // Filter trades
  const filteredTrades = trades.filter((t) => {
    // Date filter
    if (selectedDate && !t.closeTime.startsWith(selectedDate)) {
      return false;
    }
    // Search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchSymbol = t.symbol.toLowerCase().includes(term);
      const matchTicket = t.ticket.toLowerCase().includes(term);
      const matchSetup = t.setup?.toLowerCase().includes(term);
      const matchMistake = t.mistakes?.some((m) => m.toLowerCase().includes(term));
      if (!matchSymbol && !matchTicket && !matchSetup && !matchMistake) return false;
    }
    // Direction
    if (directionFilter !== 'ALL' && t.type !== directionFilter) {
      return false;
    }
    // Outcome
    if (outcomeFilter === 'WIN' && t.netProfit <= 0) return false;
    if (outcomeFilter === 'LOSS' && t.netProfit >= 0) return false;

    return true;
  });

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl shadow-xl overflow-hidden">
      {/* Table Toolbar */}
      <div className="p-3 sm:p-4 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 bg-zinc-950/40">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 w-full">
          <div className="relative flex-1 w-full sm:max-w-sm">
            <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search ticker, ticket, setup, or mistake..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-zinc-950 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {selectedDate && (
            <button
              onClick={onClearDateFilter}
              className="text-xs px-2.5 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition whitespace-nowrap self-start"
            >
              Day: {selectedDate} ✕
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
          {/* Direction Filter */}
          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value as any)}
            className="flex-1 sm:flex-initial text-xs px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-300 focus:outline-none focus:border-zinc-700"
          >
            <option value="ALL">All Directions</option>
            <option value="BUY">BUY Only</option>
            <option value="SELL">SELL Only</option>
          </select>

          {/* Outcome Filter */}
          <select
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value as any)}
            className="flex-1 sm:flex-initial text-xs px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-300 focus:outline-none focus:border-zinc-700"
          >
            <option value="ALL">All Outcomes</option>
            <option value="WIN">Winners Only</option>
            <option value="LOSS">Losses Only</option>
          </select>
        </div>
      </div>

      {/* Mobile Trade Cards (< 640px) */}
      <div className="sm:hidden divide-y divide-zinc-800/60">
        {filteredTrades.length === 0 ? (
          <div className="py-10 text-center text-zinc-500 text-xs">
            No trades found matching your filters.
          </div>
        ) : (
          filteredTrades.map((t) => {
            const isProfit = t.netProfit >= 0;
            return (
              <div
                key={t.id}
                onClick={() => onSelectTrade(t)}
                className="p-3 hover:bg-zinc-800/30 active:bg-zinc-800/50 cursor-pointer transition space-y-2"
              >
                {/* Row 1: Symbol, Direction, Lots & Net P&L */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-white tracking-wide">{t.symbol}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        t.type === 'BUY'
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                      }`}
                    >
                      {t.type}
                    </span>
                    <span className="text-[11px] text-zinc-400 font-mono">{t.lots.toFixed(2)} lots</span>
                  </div>
                  <div className={`text-sm font-bold font-mono ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {isProfit ? '+' : ''}${t.netProfit.toFixed(2)}
                  </div>
                </div>

                {/* Row 2: Execution (Open -> Close), Pips, Session */}
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <div className="flex items-center gap-1 font-mono">
                    <span>{t.openPrice}</span>
                    <ArrowRight className="h-3 w-3 text-zinc-600" />
                    <span className="font-medium text-zinc-200">{t.closePrice}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`font-semibold ${t.pips >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {t.pips >= 0 ? `+${t.pips}` : t.pips} pips
                    </span>
                    <span>•</span>
                    <span className="text-zinc-400">{t.session}</span>
                  </div>
                </div>

                {/* Row 3: Ticket, Date, Setup, Screenshot */}
                <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <span>#{t.ticket}</span>
                    <span>•</span>
                    <span>{t.closeTime.slice(0, 10)} {t.closeTime.slice(11, 16)} UTC</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {t.autoChartScreenshot && (
                      <span className="text-[10px] px-1 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono" title="Chart Snapshot">
                        📸
                      </span>
                    )}
                    {t.setup && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-medium truncate max-w-[120px]">
                        {t.setup}
                      </span>
                    )}
                    {t.followedRules ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop/Tablet Trades Table (>= 640px) */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full min-w-[720px] text-xs text-left">
          <thead className="text-[11px] uppercase tracking-wider text-zinc-400 bg-zinc-950/70 border-b border-zinc-800">
            <tr>
              <th className="py-3 px-4 font-semibold">TICKET / DATE</th>
              <th className="py-3 px-3 font-semibold">SYMBOL</th>
              <th className="py-3 px-3 font-semibold">TYPE</th>
              <th className="py-3 px-3 font-semibold">LOTS</th>
              <th className="py-3 px-3 font-semibold">EXECUTION</th>
              <th className="py-3 px-3 font-semibold">PIPS</th>
              <th className="py-3 px-3 font-semibold">NET P&L</th>
              <th className="py-3 px-3 font-semibold">SESSION</th>
              <th className="py-3 px-3 font-semibold">SETUP / MISTAKES</th>
              <th className="py-3 px-3 font-semibold text-center">RULES</th>
              <th className="py-3 px-4 font-semibold text-right">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60">
            {filteredTrades.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-12 text-center text-zinc-500">
                  No trades found matching your filters.
                </td>
              </tr>
            ) : (
              filteredTrades.map((t) => {
                const isProfit = t.netProfit >= 0;
                const closeDate = new Date(t.closeTime);

                return (
                  <tr
                    key={t.id}
                    onClick={() => onSelectTrade(t)}
                    className="hover:bg-zinc-800/30 cursor-pointer transition"
                  >
                    {/* Ticket & Date */}
                    <td className="py-3 px-4">
                      <div className="font-semibold text-zinc-200">#{t.ticket}</div>
                      <div className="text-[10px] text-zinc-400">
                        {t.closeTime.slice(0, 10)} {t.closeTime.slice(11, 16)} UTC
                      </div>
                    </td>

                    {/* Symbol & 30m Chart Tag */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-white tracking-wide">{t.symbol}</span>
                        <span className="text-[9px] px-1 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5 text-emerald-400" />
                          30m
                        </span>
                        {t.autoChartScreenshot && (
                          <span className="text-[9px] px-1 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono" title="30m snapshot captured">
                            📸
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Type */}
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          t.type === 'BUY'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {t.type}
                      </span>
                    </td>

                    {/* Lots */}
                    <td className="py-3 px-3 text-zinc-300 font-medium">
                      {t.lots.toFixed(2)}
                    </td>

                    {/* Execution (Open -> Close) */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1 text-zinc-300">
                        <span>{t.openPrice}</span>
                        <ArrowRight className="h-3 w-3 text-zinc-600" />
                        <span className="font-semibold text-white">{t.closePrice}</span>
                      </div>
                    </td>

                    {/* Pips */}
                    <td
                      className={`py-3 px-3 font-semibold ${
                        t.pips >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {t.pips >= 0 ? `+${t.pips}` : t.pips}
                    </td>

                    {/* Net P&L */}
                    <td
                      className={`py-3 px-3 font-bold ${
                        isProfit ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isProfit ? '+' : ''}${t.netProfit.toFixed(2)}
                    </td>

                    {/* Session */}
                    <td className="py-3 px-3">
                      <span className="text-[11px] text-zinc-400">{t.session}</span>
                    </td>

                    {/* Setup / Mistakes */}
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1 max-w-xs">
                        {t.setup && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-medium">
                            {t.setup}
                          </span>
                        )}
                        {t.mistakes &&
                          t.mistakes.map((m) => (
                            <span
                              key={m}
                              className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-medium"
                            >
                              {m}
                            </span>
                          ))}
                        {!t.setup && (!t.mistakes || t.mistakes.length === 0) && (
                          <span className="text-[11px] text-zinc-600 italic">Unassigned</span>
                        )}
                      </div>
                    </td>

                    {/* Rules */}
                    <td className="py-3 px-3 text-center">
                      {t.followedRules ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 mx-auto" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-rose-400 mx-auto" />
                      )}
                    </td>

                    {/* Action */}
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTrade(t);
                        }}
                        className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                        title="Edit Journal & Notes"
                      >
                        <FileEdit className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
