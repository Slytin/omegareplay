'use client';

import React from 'react';
import { AccountMetrics } from '@/types/trade';
import { 
  DollarSign, 
  Target, 
  Percent, 
  BarChart3, 
  Flame, 
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';

interface MetricCardsProps {
  metrics: AccountMetrics;
}

export const MetricCards: React.FC<MetricCardsProps> = ({ metrics }) => {
  const isNetPositive = metrics.netProfit >= 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {/* 1. Net P&L */}
      <div className="p-3 sm:p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 transition flex flex-col justify-between">
        <div className="flex items-center justify-between text-zinc-400 text-xs">
          <span className="font-medium">Net P&L</span>
          <div className={`p-1.5 rounded-lg ${isNetPositive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
            <DollarSign className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="mt-2">
          <div className={`text-base sm:text-xl font-bold tracking-tight truncate ${isNetPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
            {isNetPositive ? '+' : ''}${metrics.netProfit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] sm:text-[11px] text-zinc-400 mt-1 flex items-center gap-1">
            <span className="text-emerald-500 font-medium">+${metrics.grossProfit.toFixed(0)}</span>
            <span>/</span>
            <span className="text-rose-500 font-medium">-${metrics.grossLoss.toFixed(0)}</span>
          </div>
        </div>
      </div>

      {/* 2. Win Rate */}
      <div className="p-3 sm:p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 transition flex flex-col justify-between">
        <div className="flex items-center justify-between text-zinc-400 text-xs">
          <span className="font-medium">Win Rate</span>
          <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
            <Percent className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-base sm:text-xl font-bold tracking-tight text-white">
            {metrics.winRate}%
          </div>
          <div className="text-[10px] sm:text-[11px] text-zinc-400 mt-1 truncate">
            <span className="text-emerald-400 font-medium">{metrics.winningTrades}W</span>
            {' - '}
            <span className="text-rose-400 font-medium">{metrics.losingTrades}L</span>
            {metrics.breakEvenTrades > 0 && <span> ({metrics.breakEvenTrades} BE)</span>}
          </div>
        </div>
      </div>

      {/* 3. Profit Factor */}
      <div className="p-3 sm:p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 transition flex flex-col justify-between">
        <div className="flex items-center justify-between text-zinc-400 text-xs">
          <span className="font-medium">Profit Factor</span>
          <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
            <Target className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-base sm:text-xl font-bold tracking-tight text-white">
            {metrics.profitFactor > 900 ? '∞' : metrics.profitFactor.toFixed(2)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-zinc-400 mt-1 truncate">
            {metrics.profitFactor >= 1.5 ? (
              <span className="text-emerald-400">Healthy (&gt;1.5)</span>
            ) : metrics.profitFactor >= 1.0 ? (
              <span className="text-amber-400">Moderate</span>
            ) : (
              <span className="text-rose-400">Unprofitable</span>
            )}
          </div>
        </div>
      </div>

      {/* 4. Expectancy */}
      <div className="p-3 sm:p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 transition flex flex-col justify-between">
        <div className="flex items-center justify-between text-zinc-400 text-xs">
          <span className="font-medium">Expectancy</span>
          <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
            <BarChart3 className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="mt-2">
          <div className={`text-base sm:text-xl font-bold tracking-tight truncate ${metrics.expectancy >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {metrics.expectancy >= 0 ? '+' : ''}${metrics.expectancy.toFixed(2)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-zinc-400 mt-1 truncate">
            <span>Per trade avg</span>
          </div>
        </div>
      </div>

      {/* 5. Total Pips */}
      <div className="p-3 sm:p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 transition flex flex-col justify-between">
        <div className="flex items-center justify-between text-zinc-400 text-xs">
          <span className="font-medium">Total Pips</span>
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
            <Flame className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="mt-2">
          <div className={`text-base sm:text-xl font-bold tracking-tight truncate ${metrics.totalPips >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {metrics.totalPips >= 0 ? '+' : ''}{metrics.totalPips.toFixed(1)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-zinc-400 mt-1 truncate">
            <span>Across all pairs</span>
          </div>
        </div>
      </div>

      {/* 6. Cost of Mistakes */}
      <div className="p-3 sm:p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-rose-900/40 transition flex flex-col justify-between">
        <div className="flex items-center justify-between text-zinc-400 text-xs">
          <span className="font-medium text-rose-300">Cost of Mistakes</span>
          <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400">
            <AlertTriangle className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="mt-2">
          <div className="text-base sm:text-xl font-bold tracking-tight text-rose-400 truncate">
            {metrics.mistakeCost > 0 ? `-$${metrics.mistakeCost.toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '$0.00'}
          </div>
          <div className="text-[10px] sm:text-[11px] text-zinc-400 mt-1 truncate">
            <span>Lost to rule breaks</span>
          </div>
        </div>
      </div>
    </div>
  );
};
