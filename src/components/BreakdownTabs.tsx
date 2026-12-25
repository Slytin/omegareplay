'use client';

import React, { useState } from 'react';
import { MetaTraderTrade } from '@/types/trade';
import { 
  calculateSessionStats, 
  calculateSymbolStats, 
  calculateSetupStats, 
  calculateMistakeStats 
} from '@/lib/metrics';
import { Clock, Layers, BookOpen, AlertOctagon, TrendingUp, TrendingDown } from 'lucide-react';

interface BreakdownTabsProps {
  trades: MetaTraderTrade[];
}

export const BreakdownTabs: React.FC<BreakdownTabsProps> = ({ trades }) => {
  const [activeTab, setActiveTab] = useState<'session' | 'symbol' | 'setup' | 'mistakes'>('session');

  const sessionStats = calculateSessionStats(trades);
  const symbolStats = calculateSymbolStats(trades);
  const setupStats = calculateSetupStats(trades);
  const mistakeStats = calculateMistakeStats(trades);

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 sm:p-5 shadow-xl">
      {/* Tab Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-zinc-800/80 pb-3 mb-4 gap-2">
        <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 overflow-x-auto w-full sm:w-auto -mx-0.5 px-0.5">
          <button
            onClick={() => setActiveTab('session')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 whitespace-nowrap ${
              activeTab === 'session'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <Clock className="h-3.5 w-3.5 text-blue-400" />
            <span>Sessions</span>
          </button>

          <button
            onClick={() => setActiveTab('symbol')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 whitespace-nowrap ${
              activeTab === 'symbol'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-emerald-400" />
            <span>Symbols</span>
          </button>

          <button
            onClick={() => setActiveTab('setup')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 whitespace-nowrap ${
              activeTab === 'setup'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-purple-400" />
            <span>Setups</span>
          </button>

          <button
            onClick={() => setActiveTab('mistakes')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 whitespace-nowrap ${
              activeTab === 'mistakes'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <AlertOctagon className="h-3.5 w-3.5 text-rose-400" />
            <span>Mistakes</span>
          </button>
        </div>

        <div className="text-xs text-zinc-400 hidden sm:block">
          Aggregated behavioral and asset metrics
        </div>
      </div>

      {/* Tab 1: Sessions */}
      {activeTab === 'session' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {sessionStats.map((s) => (
            <div
              key={s.session}
              className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80 hover:border-zinc-700 transition"
            >
              <div className="flex items-center justify-between text-xs font-bold text-zinc-300">
                <span>{s.session}</span>
                <span className="text-[11px] text-zinc-500 font-normal">
                  {s.trades} trd{s.trades !== 1 ? 's' : ''}
                </span>
              </div>
              <div
                className={`text-base font-bold mt-2 ${
                  s.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {s.netProfit >= 0 ? '+' : ''}${s.netProfit.toFixed(0)}
              </div>
              <div className="text-xs text-zinc-400 mt-1 flex items-center justify-between">
                <span>Win Rate:</span>
                <span className="font-semibold text-zinc-200">{s.winRate}%</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Symbols */}
      {activeTab === 'symbol' && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-zinc-400 border-b border-zinc-800">
                <th className="pb-2 font-medium">SYMBOL</th>
                <th className="pb-2 font-medium">TRADES</th>
                <th className="pb-2 font-medium">TOTAL LOTS</th>
                <th className="pb-2 font-medium">PIPS</th>
                <th className="pb-2 font-medium">WIN RATE</th>
                <th className="pb-2 font-medium text-right">NET P&L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {symbolStats.map((sym) => (
                <tr key={sym.symbol} className="hover:bg-zinc-950/40">
                  <td className="py-2.5 font-bold text-white flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {sym.symbol}
                  </td>
                  <td className="py-2.5 text-zinc-300">{sym.trades}</td>
                  <td className="py-2.5 text-zinc-400">{sym.lots} lots</td>
                  <td className="py-2.5 text-zinc-300 font-medium">
                    {sym.pips >= 0 ? `+${sym.pips}` : sym.pips}
                  </td>
                  <td className="py-2.5 text-zinc-300">
                    <div className="flex items-center gap-2">
                      <div className="w-12 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400"
                          style={{ width: `${sym.winRate}%` }}
                        />
                      </div>
                      <span>{sym.winRate}%</span>
                    </div>
                  </td>
                  <td
                    className={`py-2.5 text-right font-bold ${
                      sym.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {sym.netProfit >= 0 ? '+' : ''}${sym.netProfit.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Setups */}
      {activeTab === 'setup' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {setupStats.map((st) => (
            <div
              key={st.setup}
              className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80 hover:border-zinc-700 transition"
            >
              <div className="text-xs font-bold text-zinc-200 truncate">{st.setup}</div>
              <div
                className={`text-base font-bold mt-2 ${
                  st.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {st.netProfit >= 0 ? '+' : ''}${st.netProfit.toFixed(0)}
              </div>
              <div className="text-xs text-zinc-400 mt-1 flex items-center justify-between">
                <span>{st.trades} trade{st.trades !== 1 ? 's' : ''}</span>
                <span className="font-semibold text-emerald-400">{st.winRate}% Win</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Mistakes */}
      {activeTab === 'mistakes' && (
        <div>
          {mistakeStats.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-500">
              No mistakes logged! Great discipline.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {mistakeStats.map((m) => (
                <div
                  key={m.mistake}
                  className="p-3.5 rounded-xl bg-rose-950/20 border border-rose-900/40 hover:border-rose-700/60 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-300">{m.mistake}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-semibold">
                      {m.count}x occurred
                    </span>
                  </div>
                  <div className="text-lg font-bold text-rose-400 mt-2">
                    -${m.totalLoss.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    Direct capital drained
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
