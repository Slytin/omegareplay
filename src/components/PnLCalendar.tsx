'use client';

import React, { useState } from 'react';
import { MetaTraderTrade, DayPnLSummary } from '@/types/trade';
import { calculateDaySummaries } from '@/lib/metrics';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Filter, X } from 'lucide-react';

interface PnLCalendarProps {
  trades: MetaTraderTrade[];
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}

export const PnLCalendar: React.FC<PnLCalendarProps> = ({
  trades,
  selectedDate,
  onSelectDate,
}) => {
  // Initialize year and month from trades or fixed fallback
  const [currentYear, setCurrentYear] = useState<number>(() => {
    if (trades.length > 0) {
      return new Date(trades[0].closeTime).getFullYear();
    }
    return 2026;
  });

  const [currentMonth, setCurrentMonth] = useState<number>(() => {
    if (trades.length > 0) {
      return new Date(trades[0].closeTime).getMonth();
    }
    return 9; // October (0-indexed)
  });

  React.useEffect(() => {
    if (trades.length > 0) {
      const d = new Date(trades[0].closeTime);
      setCurrentYear(d.getFullYear());
      setCurrentMonth(d.getMonth());
    }
  }, [trades]);

  // Calculate day summaries for current view
  const daySummaries = calculateDaySummaries(trades, currentYear, currentMonth);

  // Month navigation
  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Calendar grid construction (Monday through Sunday)
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
  const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);
  const totalDays = lastDayOfMonth.getDate();

  // Convert Sunday (0) to 6, Monday (1) to 0
  let startingDayOfWeek = firstDayOfMonth.getDay() - 1;
  if (startingDayOfWeek === -1) startingDayOfWeek = 6;

  // Build weeks
  const weeks: Array<Array<{ day: number | null; dateStr: string | null; summary?: DayPnLSummary }>> = [];
  let currentWeek: Array<{ day: number | null; dateStr: string | null; summary?: DayPnLSummary }> = [];

  // Leading empty days
  for (let i = 0; i < startingDayOfWeek; i++) {
    currentWeek.push({ day: null, dateStr: null });
  }

  // Days of current month
  for (let d = 1; d <= totalDays; d++) {
    const monthStr = String(currentMonth + 1).padStart(2, '0');
    const dayStr = String(d).padStart(2, '0');
    const dateKey = `${currentYear}-${monthStr}-${dayStr}`;
    const summary = daySummaries.get(dateKey);

    currentWeek.push({ day: d, dateStr: dateKey, summary });

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  // Trailing empty days
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push({ day: null, dateStr: null });
    }
    weeks.push(currentWeek);
  }

  // Calculate Month Totals
  let monthNetProfit = 0;
  let monthTrades = 0;
  let monthWins = 0;

  daySummaries.forEach((d) => {
    monthNetProfit += d.netProfit;
    monthTrades += d.tradeCount;
    monthWins += d.winningTrades;
  });

  const monthWinRate = monthTrades > 0 ? Math.round((monthWins / monthTrades) * 100) : 0;

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 sm:p-5 shadow-xl">
      {/* Calendar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 sm:pb-4 mb-3 sm:mb-4 border-b border-zinc-800/80 gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="p-2 rounded-xl bg-zinc-800/80 text-zinc-300 shrink-0">
            <CalendarIcon className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-white">
                {monthNames[currentMonth]} {currentYear}
              </h2>
              {selectedDate && (
                <button
                  onClick={() => onSelectDate(null)}
                  className="flex items-center gap-1 text-[11px] sm:text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition"
                >
                  <Filter className="h-3 w-3" />
                  <span>Filtered: {selectedDate}</span>
                  <X className="h-3 w-3 ml-0.5" />
                </button>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-zinc-400">Daily P&L Heatmap & Weekly Totals</p>
          </div>
        </div>

        {/* Month Stats & Controls */}
        <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-800/50">
          <div className="text-left sm:text-right">
            <div className="text-[10px] sm:text-xs text-zinc-400 uppercase sm:normal-case">Month Net P&L</div>
            <div
              className={`text-sm sm:text-base font-bold ${
                monthNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {monthNetProfit >= 0 ? '+' : ''}
              ${monthNetProfit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-500">
              {monthTrades} trades • {monthWinRate}% Win
            </div>
          </div>

          <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 shrink-0">
            <button
              onClick={prevMonth}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              title="Previous Month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={nextMonth}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              title="Next Month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile scroll hint */}
      <div className="flex items-center justify-between text-[11px] text-zinc-500 sm:hidden pb-1 px-0.5">
        <span>Heatmap Grid</span>
        <span>Swipe horizontally to view →</span>
      </div>

      {/* Calendar Scroll Wrapper for Mobile */}
      <div className="overflow-x-auto -mx-1 sm:mx-0 px-1 sm:px-0 pb-1">
        <div className="min-w-[600px] sm:min-w-0">
          {/* Weekday Labels + Weekly Column */}
          <div className="grid grid-cols-8 gap-1.5 text-center text-xs font-semibold text-zinc-400 pb-2">
            <div>MON</div>
            <div>TUE</div>
            <div>WED</div>
            <div>THU</div>
            <div>FRI</div>
            <div className="text-zinc-600">SAT</div>
            <div className="text-zinc-600">SUN</div>
            <div className="text-emerald-400/90 font-bold">TOTAL</div>
          </div>

          {/* Calendar Rows */}
          <div className="space-y-1.5">
            {weeks.map((week, wIndex) => {
              // Calculate weekly total
              let weekProfit = 0;
              let weekTrades = 0;
              let weekWins = 0;

              week.forEach((cell) => {
                if (cell.summary) {
                  weekProfit += cell.summary.netProfit;
                  weekTrades += cell.summary.tradeCount;
                  weekWins += cell.summary.winningTrades;
                }
              });

              const weekWinRate = weekTrades > 0 ? Math.round((weekWins / weekTrades) * 100) : 0;

              return (
                <div key={wIndex} className="grid grid-cols-8 gap-1.5">
                  {/* Mon-Sun Day Cells */}
                  {week.map((cell, cIndex) => {
                    if (!cell.day || !cell.dateStr) {
                      return (
                        <div
                          key={cIndex}
                          className="min-h-[72px] sm:min-h-[86px] rounded-xl bg-zinc-950/30 border border-zinc-900/40 p-2 opacity-30"
                        />
                      );
                    }

                    const summary = cell.summary;
                    const hasTrades = summary && summary.tradeCount > 0;
                    const isProfit = summary && summary.netProfit > 0;
                    const isLoss = summary && summary.netProfit < 0;
                    const isSelected = selectedDate === cell.dateStr;

                    // Color classes
                    let bgClass = 'bg-zinc-950/60 border-zinc-800/60 text-zinc-400 hover:border-zinc-700';
                    if (hasTrades) {
                      if (isProfit) {
                        bgClass =
                          'bg-emerald-950/30 border-emerald-800/40 hover:border-emerald-500/80 shadow-sm shadow-emerald-950/20';
                      } else if (isLoss) {
                        bgClass =
                          'bg-rose-950/30 border-rose-800/40 hover:border-rose-500/80 shadow-sm shadow-rose-950/20';
                      } else {
                        bgClass = 'bg-zinc-900/80 border-zinc-700/80 hover:border-zinc-600';
                      }
                    }

                    if (isSelected) {
                      bgClass += ' ring-2 ring-emerald-400 border-transparent';
                    }

                    return (
                      <button
                        key={cIndex}
                        onClick={() => {
                          if (hasTrades) {
                            onSelectDate(isSelected ? null : cell.dateStr);
                          }
                        }}
                        className={`min-h-[72px] sm:min-h-[86px] rounded-xl border p-2 flex flex-col justify-between text-left transition-all ${bgClass} ${
                          hasTrades ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
                        }`}
                      >
                        {/* Day Number */}
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className={hasTrades ? 'text-zinc-200' : 'text-zinc-600'}>
                            {cell.day}
                          </span>
                          {hasTrades && (
                            <span className="text-[10px] px-1 rounded bg-zinc-800 text-zinc-300">
                              {summary.tradeCount} trd{summary.tradeCount > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>

                        {/* Trade Performance */}
                        {hasTrades ? (
                          <div className="mt-1">
                            <div
                              className={`text-xs sm:text-sm font-bold tracking-tight ${
                                isProfit ? 'text-emerald-400' : isLoss ? 'text-rose-400' : 'text-zinc-300'
                              }`}
                            >
                              {isProfit ? '+' : ''}${summary.netProfit.toFixed(0)}
                            </div>
                            <div className="text-[10px] text-zinc-400 mt-0.5">
                              {summary.winRate}% Win
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-zinc-700 select-none">-</div>
                        )}
                      </button>
                    );
                  })}

                  {/* Weekly Summary Column */}
                  <div
                    className={`min-h-[72px] sm:min-h-[86px] rounded-xl border p-2 flex flex-col justify-between text-left ${
                      weekTrades > 0
                        ? weekProfit >= 0
                          ? 'bg-emerald-950/20 border-emerald-800/30 text-emerald-400'
                          : 'bg-rose-950/20 border-rose-800/30 text-rose-400'
                        : 'bg-zinc-950/40 border-zinc-900/60 text-zinc-600'
                    }`}
                  >
                    <div className="text-[10px] uppercase font-semibold text-zinc-400">Week Total</div>
                    {weekTrades > 0 ? (
                      <div>
                        <div className="text-xs sm:text-sm font-bold tracking-tight">
                          {weekProfit >= 0 ? '+' : ''}${weekProfit.toFixed(0)}
                        </div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">
                          {weekTrades} trds • {weekWinRate}%
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-zinc-700">-</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
