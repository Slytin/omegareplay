'use client';

import React, { useState } from 'react';
import { MetaTraderTrade } from '@/types/trade';
import { calculateEquityCurve } from '@/lib/metrics';
import { TrendingUp, Award, ArrowDownRight } from 'lucide-react';

interface EquityCurveProps {
  trades: MetaTraderTrade[];
}

export const EquityCurve: React.FC<EquityCurveProps> = ({ trades }) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const points = calculateEquityCurve(trades);

  if (points.length === 0) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-6 text-center text-zinc-500">
        No trades to generate equity curve.
      </div>
    );
  }

  // Calculate chart boundaries
  const equities = points.map((p) => p.equity);
  const minEquity = Math.min(0, ...equities);
  const maxEquity = Math.max(100, ...equities);
  const range = maxEquity - minEquity || 1;

  const width = 800;
  const height = 240;
  const padding = 35;

  const getX = (index: number) => {
    if (points.length <= 1) return padding;
    return padding + (index / (points.length - 1)) * (width - padding * 2);
  };

  const getY = (val: number) => {
    return height - padding - ((val - minEquity) / range) * (height - padding * 2);
  };

  // Build SVG path
  const pathD = points.reduce((acc, point, index) => {
    const x = getX(index);
    const y = getY(point.equity);
    return index === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
  }, '');

  // Fill area under path
  const zeroY = getY(0);
  const lastX = getX(points.length - 1);
  const firstX = getX(0);
  const areaD = `${pathD} L ${lastX} ${zeroY} L ${firstX} ${zeroY} Z`;

  const finalEquity = points[points.length - 1].equity;
  const peakEquity = Math.max(...equities);

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 sm:p-5 shadow-xl flex flex-col justify-between">
      {/* Chart Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-2 border-b border-zinc-800/80 gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Cumulative Equity Curve</h3>
            <p className="text-[11px] text-zinc-400">Growth trajectory over {trades.length} trades</p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 text-left sm:text-right w-full sm:w-auto pt-1 sm:pt-0">
          <div>
            <div className="text-[10px] text-zinc-400 uppercase tracking-wider">Peak Balance</div>
            <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
              <Award className="h-3 w-3" />
              <span>+${peakEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-400 uppercase tracking-wider">Current P&L</div>
            <div
              className={`text-xs font-bold ${
                finalEquity >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {finalEquity >= 0 ? '+' : ''}
              ${finalEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-48 overflow-visible"
          onMouseLeave={() => setHoverIndex(null)}
        >
          <defs>
            <linearGradient id="equityGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Zero Line */}
          <line
            x1={padding}
            y1={zeroY}
            x2={width - padding}
            y2={zeroY}
            stroke="#3f3f46"
            strokeDasharray="4 4"
            strokeWidth="1"
          />

          {/* Area Fill */}
          <path d={areaD} fill="url(#equityGradient)" />

          {/* Equity Line */}
          <path
            d={pathD}
            fill="none"
            stroke={finalEquity >= 0 ? '#10B981' : '#F43F5E'}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points / Interaction */}
          {points.map((p, idx) => {
            const x = getX(idx);
            const y = getY(p.equity);
            const isHovered = hoverIndex === idx;

            return (
              <g key={idx}>
                {isHovered && (
                  <line
                    x1={x}
                    y1={padding}
                    x2={x}
                    y2={height - padding}
                    stroke="#71717a"
                    strokeDasharray="2 2"
                    strokeWidth="1"
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? 5 : 2.5}
                  className={`transition-all ${
                    isHovered
                      ? 'fill-white stroke-emerald-500 stroke-2'
                      : 'fill-emerald-400/80 hover:fill-white'
                  }`}
                  onMouseEnter={() => setHoverIndex(idx)}
                />
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Overlay */}
        {hoverIndex !== null && points[hoverIndex] && (
          <div
            className="absolute top-2 left-1/2 -translate-x-1/2 bg-zinc-950/90 border border-zinc-700 px-3 py-1.5 rounded-lg shadow-2xl backdrop-blur text-xs flex items-center gap-3 pointer-events-none"
          >
            <div>
              <span className="text-zinc-500">Date: </span>
              <span className="text-zinc-300 font-medium">
                {points[hoverIndex].date} {points[hoverIndex].time}
              </span>
            </div>
            <div>
              <span className="text-zinc-500">Trade: </span>
              <span
                className={`font-bold ${
                  points[hoverIndex].netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {points[hoverIndex].netProfit >= 0 ? '+' : ''}$
                {points[hoverIndex].netProfit.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-zinc-500">Equity: </span>
              <span className="text-white font-bold">
                ${points[hoverIndex].equity.toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
