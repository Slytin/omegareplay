'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  createChart,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  IChartApi,
  UTCTimestamp,
} from 'lightweight-charts';
import { MetaTraderTrade } from '@/types/trade';
import { TradeExecutionPrimitive } from '@/utils/tradeExecutionPrimitive';
import { mapToDerivSymbol } from '@/utils/derivFeed';
import { Demo2ThemeTokens } from './Demo2ReplayStudio';
import {
  X,
  Check,
  ArrowLeft,
  ArrowRight,
  Plus,
  Camera,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface CandleData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

interface Demo2TradeModalProps {
  theme: Demo2ThemeTokens;
  trade: MetaTraderTrade | null;
  onClose: () => void;
  onSave: (updated: MetaTraderTrade) => void;
  onPrevTrade?: () => void;
  onNextTrade?: () => void;
  tradeIndex?: number;
  totalTrades?: number;
  customSetups?: string[];
  availableStrategies?: string[];
  onAddCustomSetup?: (setupName: string) => void;
  onRemoveCustomSetup?: (setupName: string) => void;
  onNavigateToStrategy?: () => void;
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

const MONO: React.CSSProperties = {
  fontFamily: 'var(--font-plex-mono), ui-monospace, monospace',
  fontVariantNumeric: 'tabular-nums',
};

export const Demo2TradeModal: React.FC<Demo2TradeModalProps> = ({
  theme: t,
  trade,
  onClose,
  onSave,
  onPrevTrade,
  onNextTrade,
  tradeIndex,
  totalTrades,
  customSetups = [],
  availableStrategies,
  onAddCustomSetup,
  onRemoveCustomSetup,
  onNavigateToStrategy,
}) => {
  const [setup, setSetup] = useState(trade?.setup || '');
  const [newSetupInput, setNewSetupInput] = useState('');
  const [mistakes, setMistakes] = useState<string[]>(trade?.mistakes || []);
  const [followedRules, setFollowedRules] = useState(trade?.followedRules ?? true);
  const [notes, setNotes] = useState(trade?.notes || '');
  const [autoSaveStatus, setAutoSaveStatus] = useState<string | null>(null);

  // Chart state
  const [timeframe, setTimeframe] = useState<string>('M30');
  const [loadingChart, setLoadingChart] = useState<boolean>(true);
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [candlesKey, setCandlesKey] = useState<string>('');
  const [candleSource, setCandleSource] = useState<'deriv' | 'mt5' | 'synthetic'>('deriv');
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<IChartApi | null>(null);
  const noteDebounceRef = useRef<NodeJS.Timeout | null>(null);

  const allSetups =
    availableStrategies && availableStrategies.length > 0
      ? Array.from(new Set([...availableStrategies, ...(setup ? [setup] : [])]))
      : Array.from(new Set([...COMMON_SETUPS, ...customSetups]));

  useEffect(() => {
    if (!trade) return;
    setSetup(trade.setup || '');
    setNewSetupInput('');
    setMistakes(trade.mistakes || []);
    setFollowedRules(trade.followedRules);
    setNotes(trade.notes || '');
    setAutoSaveStatus(null);
    setSnapshotUrl(null);
  }, [trade?.id]);

  const triggerSave = useCallback(
    (patch: Partial<MetaTraderTrade>) => {
      if (!trade) return;
      const updated: MetaTraderTrade = {
        ...trade,
        ...patch,
      };
      onSave(updated);
      setAutoSaveStatus('Saved');
      setTimeout(() => setAutoSaveStatus(null), 1600);
    },
    [trade, onSave]
  );

  // Fetch trade candles
  const fetchCandles = useCallback(
    async (tf: string) => {
      if (!trade) return;
      const targetKey = `${trade.id}_${tf}`;
      setLoadingChart(true);
      try {
        const url = new URL('/api/mt5/candles', window.location.origin);
        url.searchParams.set('symbol', trade.symbol);
        url.searchParams.set('timeframe', tf);
        url.searchParams.set('openTime', trade.openTime);
        url.searchParams.set('closeTime', trade.closeTime);
        url.searchParams.set('openPrice', trade.openPrice.toString());
        url.searchParams.set('closePrice', trade.closePrice.toString());
        url.searchParams.set('type', trade.type);

        const res = await fetch(url.toString());
        if (res.ok) {
          const json = await res.json();
          if (json.candles && json.candles.length > 0) {
            setCandles(json.candles);
            setCandlesKey(targetKey);
            if (json.source === 'deriv' || json.source === 'mt5' || json.source === 'synthetic') {
              setCandleSource(json.source);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load trade candles:', err);
      } finally {
        setLoadingChart(false);
      }
    },
    [
      trade?.id,
      trade?.symbol,
      trade?.openTime,
      trade?.closeTime,
      trade?.openPrice,
      trade?.closePrice,
      trade?.type,
    ]
  );

  useEffect(() => {
    if (trade) {
      fetchCandles(timeframe);
    }
  }, [fetchCandles, timeframe, trade]);

  // Build & theme-sync Lightweight Chart
  useEffect(() => {
    const expectedKey = trade ? `${trade.id}_${timeframe}` : '';
    if (!trade || !chartContainerRef.current || candles.length === 0 || candlesKey !== expectedKey) {
      return;
    }

    if (chartInstanceRef.current) {
      chartInstanceRef.current.remove();
      chartInstanceRef.current = null;
    }

    const container = chartContainerRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const symUpper = trade.symbol.toUpperCase();
    const isJpy = symUpper.includes('JPY');
    const isStandardFx =
      !isJpy &&
      trade.openPrice > 0 &&
      trade.openPrice < 20 &&
      !symUpper.includes('XAU') &&
      !symUpper.includes('GOLD') &&
      !symUpper.includes('BTC');
    const pricePrecision = isStandardFx ? 5 : isJpy ? 3 : 2;
    const minMove = isStandardFx ? 0.00001 : isJpy ? 0.001 : 0.01;

    const chart = createChart(container, {
      width,
      height,
      layout: {
        background: { type: ColorType.Solid, color: t.bg },
        textColor: t.muted,
        fontFamily: 'var(--font-plex-mono), monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: t.grid },
        horzLines: { color: t.grid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: t.muted,
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: t.accent,
        },
        horzLine: {
          color: t.muted,
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: t.accent,
        },
      },
      rightPriceScale: {
        borderColor: t.border,
        scaleMargins: {
          top: 0.16,
          bottom: 0.16,
        },
      },
      timeScale: {
        borderColor: t.border,
        timeVisible: true,
        secondsVisible: false,
      },
    });

    chartInstanceRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: t.bull,
      downColor: t.bear,
      borderVisible: false,
      wickUpColor: t.bull,
      wickDownColor: t.bear,
      priceFormat: {
        type: 'price',
        precision: pricePrecision,
        minMove,
      },
    });

    const chartData = candles
      .map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
      .sort((a, b) => a.time - b.time);

    const openTs = Math.floor(new Date(trade.openTime).getTime() / 1000);
    const closeTs = Math.floor(new Date(trade.closeTime).getTime() / 1000);

    const findContainingCandleIndex = (ts: number): number => {
      let matchedIdx = 0;
      for (let i = 0; i < chartData.length; i++) {
        if (chartData[i].time <= ts) {
          matchedIdx = i;
        } else {
          break;
        }
      }
      return matchedIdx;
    };

    const openIdx = findContainingCandleIndex(openTs);
    const closeIdx = Math.max(openIdx, findContainingCandleIndex(closeTs));

    // Guarantee containing candles encompass exact entry & exit prices (handles Ask/Bid spread)
    if (chartData[openIdx]) {
      chartData[openIdx] = {
        ...chartData[openIdx],
        high: Math.max(chartData[openIdx].high, trade.openPrice),
        low: Math.min(chartData[openIdx].low, trade.openPrice),
      };
    }
    if (chartData[closeIdx]) {
      chartData[closeIdx] = {
        ...chartData[closeIdx],
        high: Math.max(chartData[closeIdx].high, trade.closePrice),
        low: Math.min(chartData[closeIdx].low, trade.closePrice),
      };
    }

    candleSeries.setData(chartData);

    // SL & TP Lines
    if (trade.stopLoss && trade.stopLoss > 0) {
      candleSeries.createPriceLine({
        price: trade.stopLoss,
        color: t.bear,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `SL ${trade.stopLoss}`,
      });
    }

    if (trade.takeProfit && trade.takeProfit > 0) {
      candleSeries.createPriceLine({
        price: trade.takeProfit,
        color: t.bull,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `TP ${trade.takeProfit}`,
      });
    }

    // Entry & Exit Lines
    candleSeries.createPriceLine({
      price: trade.openPrice,
      color: '#3B82F6',
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      axisLabelVisible: true,
      title: `ENTRY ${trade.openPrice}`,
    });

    const isProfit = trade.netProfit >= 0;
    const exitColor = isProfit ? t.bull : t.bear;

    candleSeries.createPriceLine({
      price: trade.closePrice,
      color: exitColor,
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      axisLabelVisible: true,
      title: `EXIT ${trade.closePrice}`,
    });

    const closestOpenTime = chartData[openIdx]?.time;
    const closestCloseTime = chartData[closeIdx]?.time;

    // Attach precision Entry -> Exit Position Arrow Primitive directly to candleSeries
    if (closestOpenTime && closestCloseTime) {
      const executionPrimitive = new TradeExecutionPrimitive({
        openIdx,
        closeIdx,
        openTime: closestOpenTime,
        closeTime: closestCloseTime,
        openPrice: trade.openPrice,
        closePrice: trade.closePrice,
        tradeType: trade.type,
        lots: trade.lots,
        netProfit: trade.netProfit,
        entryColor: '#3B82F6',
        exitColor,
        bgColor: t.bg,
        panelColor: t.panel,
        textColor: t.text,
      });
      candleSeries.attachPrimitive(executionPrimitive);
    }

    if (chartData.length > 35) {
      chart.timeScale().setVisibleLogicalRange({
        from: Math.max(0, openIdx - 18),
        to: Math.min(chartData.length - 1, closeIdx + 12),
      });
    } else {
      chart.timeScale().fitContent();
    }

    const handleResize = () => {
      if (chartContainerRef.current && chartInstanceRef.current) {
        chartInstanceRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
          height: chartContainerRef.current.clientHeight,
        });
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartInstanceRef.current) {
        chartInstanceRef.current.remove();
        chartInstanceRef.current = null;
      }
    };
  }, [
    candles,
    candlesKey,
    timeframe,
    t,
    trade?.id,
    trade?.symbol,
    trade?.openTime,
    trade?.closeTime,
    trade?.openPrice,
    trade?.closePrice,
    trade?.stopLoss,
    trade?.takeProfit,
    trade?.type,
    trade?.lots,
    trade?.netProfit,
  ]);

  // Keyboard shortcuts (Esc to close, Left/Right arrow to cycle trades)
  useEffect(() => {
    if (!trade) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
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
  }, [trade, onClose, onPrevTrade, onNextTrade]);

  if (!trade) return null;

  const isProfit = trade.netProfit >= 0;

  // Duration calculation
  const openTimeMs = new Date(trade.openTime).getTime();
  const closeTimeMs = new Date(trade.closeTime).getTime();
  const diffMs = Math.max(0, closeTimeMs - openTimeMs);
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const durationStr =
    diffHours > 0
      ? `${diffHours}h ${diffMins % 60}m`
      : `${diffMins}m ${Math.floor((diffMs % 60000) / 1000)}s`;

  const handleSelectSetup = (s: string) => {
    const nextSetup = setup === s ? '' : s;
    setSetup(nextSetup);
    triggerSave({ setup: nextSetup || undefined });
  };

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

  const handleSetRuleAdherence = (passed: boolean) => {
    setFollowedRules(passed);
    const nextMistakes = passed ? [] : mistakes;
    setMistakes(nextMistakes);
    triggerSave({ followedRules: passed, mistakes: nextMistakes });
  };

  const handleToggleMistake = (m: string) => {
    const exists = mistakes.includes(m);
    const next = exists ? mistakes.filter((x) => x !== m) : [...mistakes, m];
    setMistakes(next);
    setFollowedRules(false);
    triggerSave({ followedRules: false, mistakes: next });
  };

  const handleNoteChange = (text: string) => {
    setNotes(text);
    if (noteDebounceRef.current) clearTimeout(noteDebounceRef.current);
    noteDebounceRef.current = setTimeout(() => {
      triggerSave({ notes: text.trim() || undefined });
    }, 500);
  };

  const handleCaptureSnapshot = () => {
    if (!chartInstanceRef.current) return;
    try {
      const canvas = chartInstanceRef.current.takeScreenshot();
      const dataUrl = canvas.toDataURL('image/png');
      setSnapshotUrl(dataUrl);
    } catch (e) {
      console.error(e);
    }
  };

  const handleZoom = (factor: number) => {
    if (!chartInstanceRef.current) return;
    const range = chartInstanceRef.current.timeScale().getVisibleLogicalRange();
    if (range) {
      const span = range.to - range.from;
      chartInstanceRef.current.timeScale().setVisibleLogicalRange({
        from: range.from + span * factor,
        to: range.to - span * factor,
      });
    }
  };

  return (
    <div
      className="flex-1 flex flex-col min-h-0 overflow-hidden select-none"
      style={{
        backgroundColor: t.bg,
        color: t.text,
      }}
    >
      {/* ================================================================= */}
      {/* TOP HEADER BAR: BACK BUTTON, INSTRUMENT, PREV/NEXT CYCLER & P&L   */}
      {/* ================================================================= */}
      <div
        className="min-h-12 py-2 px-4 border-b flex items-center justify-between gap-3 shrink-0"
        style={{ backgroundColor: t.panel, borderColor: t.border }}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="px-2.5 py-1 rounded-xs text-xs font-medium flex items-center gap-1.5 cursor-pointer transition"
            style={{
              backgroundColor: t.bg,
              color: t.text,
              border: `1px solid ${t.border}`,
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <span style={{ color: t.border }}>|</span>

          <span className="text-base font-medium" style={MONO}>
            {trade.symbol}
          </span>

          <span
            className="px-2 py-0.5 rounded-xs text-xs font-medium text-white"
            style={{
              ...MONO,
              backgroundColor: trade.type === 'BUY' ? t.bull : t.bear,
            }}
          >
            {trade.type} {trade.lots.toFixed(2)}L
          </span>

          <span className="text-xs" style={{ ...MONO, color: t.muted }}>
            Ticket #{trade.ticket}
          </span>

          {(onPrevTrade || onNextTrade) && (
            <div
              className="flex items-center rounded-xs overflow-hidden ml-2 text-xs"
              style={{ ...MONO, border: `1px solid ${t.border}` }}
            >
              <button
                onClick={onPrevTrade}
                disabled={!onPrevTrade}
                title="Previous trade (←)"
                className="p-1.5 disabled:opacity-30 cursor-pointer"
                style={{ backgroundColor: t.bg, color: t.text }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              {tradeIndex !== undefined && totalTrades !== undefined && (
                <span
                  className="px-2.5 py-0.5 border-x"
                  style={{
                    backgroundColor: t.panel,
                    borderColor: t.border,
                    color: t.muted,
                  }}
                >
                  {tradeIndex + 1} / {totalTrades}
                </span>
              )}
              <button
                onClick={onNextTrade}
                disabled={!onNextTrade}
                title="Next trade (→)"
                className="p-1.5 disabled:opacity-30 cursor-pointer"
                style={{ backgroundColor: t.bg, color: t.text }}
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right" style={MONO}>
            <div
              className="text-base font-medium"
              style={{ color: isProfit ? t.bull : t.bear }}
            >
              {isProfit ? '+' : '-'}${Math.abs(trade.netProfit).toFixed(2)}
            </div>
            <div className="text-xs" style={{ color: t.muted }}>
              {trade.pips >= 0 ? `+${trade.pips}` : trade.pips} pips
            </div>
          </div>
        </div>
      </div>

        {/* ================================================================= */}
        {/* SECOND STRIP: 5-COLUMN FLUSH EXECUTION METADATA RIBBON            */}
        {/* ================================================================= */}
        <div
          className="grid grid-cols-2 sm:grid-cols-5 border-b text-xs shrink-0"
          style={{ backgroundColor: t.panel, borderColor: t.border }}
        >
          <div className="px-3.5 py-2 border-r" style={{ borderColor: t.border }}>
            <div style={{ color: t.muted }}>Entry → Exit price</div>
            <div className="mt-0.5 font-medium" style={MONO}>
              {trade.openPrice} → {trade.closePrice}
            </div>
          </div>

          <div className="px-3.5 py-2 border-r" style={{ borderColor: t.border }}>
            <div style={{ color: t.muted }}>Stop loss / Take profit</div>
            <div className="mt-0.5 font-medium" style={MONO}>
              SL: {trade.stopLoss ?? '—'} · TP: {trade.takeProfit ?? '—'}
            </div>
          </div>

          <div className="px-3.5 py-2 border-r" style={{ borderColor: t.border }}>
            <div style={{ color: t.muted }}>Commission &amp; swap</div>
            <div className="mt-0.5 font-medium" style={MONO}>
              Comm: ${trade.commission.toFixed(2)} · Swap: ${trade.swap.toFixed(2)}
            </div>
          </div>

          <div className="px-3.5 py-2 border-r" style={{ borderColor: t.border }}>
            <div style={{ color: t.muted }}>Hold duration &amp; session</div>
            <div className="mt-0.5 font-medium" style={MONO}>
              {durationStr} · {trade.session}
            </div>
          </div>

          <div className="px-3.5 py-2">
            <div style={{ color: t.muted }}>Closed timestamp (UTC)</div>
            <div className="mt-0.5 font-medium" style={MONO}>
              {trade.closeTime.slice(0, 16).replace('T', ' ')}
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* MAIN SPLIT BODY: LEFT = JOURNAL LEDGER, RIGHT = EXECUTION CHART   */}
        {/* ================================================================= */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT: JOURNALING & PLAYBOOK TAGGING */}
          <div
            className="lg:col-span-5 border-b lg:border-b-0 lg:border-r flex flex-col justify-between overflow-y-auto p-4 gap-4"
            style={{ backgroundColor: t.bg, borderColor: t.border }}
          >
            <div className="flex-1 flex flex-col min-h-0 gap-4 text-xs">
              {/* Header */}
              <div
                className="pb-2 border-b flex items-center justify-between shrink-0"
                style={{ borderColor: t.border }}
              >
                <span className="font-medium text-sm">Trade review &amp; journal</span>
                <span style={{ ...MONO, color: autoSaveStatus ? t.bull : t.muted }}>
                  {autoSaveStatus ? '● Saved' : 'Auto-saves'}
                </span>
              </div>

              {/* 1. Trade Notes (Focal Point — Stretches to Fill) */}
              <div className="flex-1 flex flex-col min-h-[200px] gap-1.5">
                <span className="block shrink-0" style={{ color: t.muted }}>
                  1. Trade notes
                </span>
                <textarea
                  value={notes}
                  onChange={(e) => handleNoteChange(e.target.value)}
                  placeholder="Document entry confirmation, market structure context, and execution lessons..."
                  className="w-full flex-1 p-3 rounded-xs text-xs resize-none focus:outline-none overflow-y-auto"
                  style={{
                    backgroundColor: t.panel,
                    color: t.text,
                    border: `1px solid ${t.border}`,
                  }}
                />
              </div>

              {/* 2. Strategy (Clean Dropdown) */}
              <div className="space-y-1.5 shrink-0">
                <span className="block" style={{ color: t.muted }}>
                  2. Strategy
                </span>
                <select
                  value={setup || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__NEW_STRATEGY__') {
                      if (onNavigateToStrategy) {
                        onNavigateToStrategy();
                      }
                      return;
                    }
                    setSetup(val);
                    triggerSave({ setup: val || undefined });
                  }}
                  className="w-full px-3 py-2 rounded-xs text-xs focus:outline-none cursor-pointer"
                  style={{
                    backgroundColor: t.panel,
                    color: setup ? t.text : t.muted,
                    border: `1px solid ${t.border}`,
                  }}
                >
                  <option value="">Unassigned</option>
                  {allSetups.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  <option value="__NEW_STRATEGY__">+ New Strategy...</option>
                </select>
              </div>

              {/* 3. Plan */}
              <div className="space-y-2 shrink-0">
                <span className="block" style={{ color: t.muted }}>
                  3. Plan
                </span>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetRuleAdherence(true)}
                    className="py-2 px-3 rounded-xs text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor:
                        followedRules && mistakes.length === 0 ? t.bull : t.panel,
                      color:
                        followedRules && mistakes.length === 0 ? '#FFFFFF' : t.text,
                      border: `1px solid ${
                        followedRules && mistakes.length === 0 ? t.bull : t.border
                      }`,
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Plan Followed</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSetRuleAdherence(false)}
                    className="py-2 px-3 rounded-xs text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor:
                        !followedRules || mistakes.length > 0 ? t.bear : t.panel,
                      color:
                        !followedRules || mistakes.length > 0 ? '#FFFFFF' : t.text,
                      border: `1px solid ${
                        !followedRules || mistakes.length > 0 ? t.bear : t.border
                      }`,
                    }}
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Not Followed</span>
                  </button>
                </div>

                {(!followedRules || mistakes.length > 0) && (
                  <div className="pt-1 space-y-1.5">
                    <span className="block" style={{ color: t.muted }}>
                      Mistake tags:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_MISTAKES.map((m) => {
                        const active = mistakes.includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => handleToggleMistake(m)}
                            className="px-2.5 py-1 rounded-xs text-xs flex items-center gap-1 cursor-pointer"
                            style={{
                              backgroundColor: active ? t.bear : t.panel,
                              color: active ? '#FFFFFF' : t.text,
                              border: `1px solid ${active ? t.bear : t.border}`,
                            }}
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
            </div>

            <div
              className="pt-2.5 border-t flex items-center justify-between text-xs shrink-0"
              style={{ borderColor: t.border, color: t.muted }}
            >
              <span style={MONO}>Ticket #{trade.ticket}</span>
              <span>← / → arrow keys to cycle trades</span>
            </div>
          </div>

          {/* RIGHT: THEME-SYNCED EXECUTION CHART */}
          <div
            className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden"
            style={{ backgroundColor: t.bg }}
          >
            {/* Chart Toolbar */}
            <div
              className="min-h-10 py-1.5 px-3.5 border-b flex items-center justify-between gap-2 text-xs shrink-0"
              style={{ backgroundColor: t.panel, borderColor: t.border }}
            >
              <div className="flex items-center gap-2" style={MONO}>
                <span className="font-medium">{trade.symbol}</span>
                <span
                  className="px-1.5 py-0.5 rounded-xs text-[10px]"
                  style={{
                    backgroundColor: t.bg,
                    border: `1px solid ${t.border}`,
                    color: candleSource === 'deriv' ? t.bull : t.muted,
                  }}
                >
                  {candleSource === 'deriv'
                    ? `● Deriv · ${mapToDerivSymbol(trade.symbol)}`
                    : candleSource === 'mt5'
                    ? '● MT5 Local'
                    : '○ Simulated'}
                </span>
                <span style={{ color: t.muted }}>·</span>
                <div className="flex items-center gap-0.5">
                  {['M5', 'M15', 'M30', 'H1', 'H4'].map((tf) => {
                    const active = timeframe === tf;
                    return (
                      <button
                        key={tf}
                        onClick={() => setTimeframe(tf)}
                        className="px-2 py-0.5 rounded-xs text-xs cursor-pointer"
                        style={{
                          backgroundColor: active ? t.accent : 'transparent',
                          color: active ? t.accentText : t.muted,
                        }}
                      >
                        {tf}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-1.5" style={MONO}>
                <button
                  onClick={() => handleZoom(0.15)}
                  title="Zoom in"
                  className="p-1 rounded-xs cursor-pointer"
                  style={{
                    backgroundColor: t.bg,
                    color: t.text,
                    border: `1px solid ${t.border}`,
                  }}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleZoom(-0.15)}
                  title="Zoom out"
                  className="p-1 rounded-xs cursor-pointer"
                  style={{
                    backgroundColor: t.bg,
                    color: t.text,
                    border: `1px solid ${t.border}`,
                  }}
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => chartInstanceRef.current?.timeScale().fitContent()}
                  className="px-2 py-0.5 rounded-xs text-xs cursor-pointer"
                  style={{
                    backgroundColor: t.bg,
                    color: t.text,
                    border: `1px solid ${t.border}`,
                  }}
                >
                  Fit
                </button>
                <button
                  onClick={handleCaptureSnapshot}
                  className="px-2.5 py-0.5 rounded-xs text-xs flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: t.bg,
                    color: snapshotUrl ? t.bull : t.text,
                    border: `1px solid ${snapshotUrl ? t.bull : t.border}`,
                  }}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{snapshotUrl ? 'Captured' : 'Snapshot'}</span>
                </button>
                {snapshotUrl && (
                  <a
                    href={snapshotUrl}
                    download={`${trade.symbol}_${timeframe}_${trade.ticket}.png`}
                    className="px-2 py-0.5 rounded-xs text-xs underline"
                    style={{ color: t.accent }}
                  >
                    Save PNG
                  </a>
                )}
              </div>
            </div>

            {/* Chart Viewport */}
            <div className="flex-1 relative min-h-[380px]">
              {loadingChart && (
                <div
                  className="absolute inset-0 z-10 flex items-center justify-center text-xs"
                  style={{ backgroundColor: t.bg, color: t.muted, ...MONO }}
                >
                  Loading {trade.symbol} ({timeframe}) execution framing...
                </div>
              )}
              <div ref={chartContainerRef} className="w-full h-full" />
            </div>
          </div>
        </div>
      </div>
  );
};
