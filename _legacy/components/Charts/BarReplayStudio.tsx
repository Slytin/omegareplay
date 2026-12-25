'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  createChart,
  ColorType,
  CrosshairMode,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  createSeriesMarkers,
  IChartApi,
  ISeriesApi,
  IPriceLine,
  Time,
} from 'lightweight-charts';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Scissors,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  XCircle,
  Trash2,
  PlusCircle,
} from 'lucide-react';

interface CandleData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ReplayPosition {
  id: string;
  symbol: string;
  timeframe: string;
  type: 'BUY' | 'SELL';
  lots: number;
  entryPrice: number;
  entryTime: number;
  entryIndex: number;
  slPrice: number;
  tpPrice: number;
  setup: string;
}

export interface ClosedReplayTrade {
  id: string;
  symbol: string;
  timeframe: string;
  type: 'BUY' | 'SELL';
  lots: number;
  entryPrice: number;
  closePrice: number;
  slPrice: number;
  tpPrice: number;
  entryTime: string;
  closeTime: string;
  entryBarTime: number;
  closeBarTime: number;
  netProfit: number;
  rMultiple: number;
  exitReason: 'TP' | 'SL' | 'MANUAL' | 'BE';
  setup: string;
}

interface BarReplayStudioProps {
  strategies: string[];
  initialSymbol?: string;
  initialTimeframe?: string;
  onLogToJournal?: (trade: ClosedReplayTrade) => void;
}

const SYMBOLS = ['XAUUSD', 'NDX100', 'US30', 'EURUSD', 'GBPUSD', 'BTCUSD'];
const TIMEFRAMES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'];
const SPEEDS: { label: string; ms: number }[] = [
  { label: '0.5x', ms: 1200 },
  { label: '1x', ms: 650 },
  { label: '2x', ms: 320 },
  { label: '5x', ms: 140 },
  { label: '10x', ms: 65 },
];

const REPLAY_STORAGE_KEY = 'trading_journal_replay_trades_v1';

function getSymbolConfig(symbol: string) {
  const s = symbol.toUpperCase();
  if (s.includes('XAU') || s.includes('GOLD')) {
    return { decimals: 2, defaultSlDist: 6.0, defaultTpDist: 15.0, contractMultiplier: 100 };
  }
  if (s.includes('NDX') || s.includes('100') || s.includes('NAS')) {
    return { decimals: 2, defaultSlDist: 35.0, defaultTpDist: 90.0, contractMultiplier: 10 };
  }
  if (s.includes('30') || s.includes('DOW')) {
    return { decimals: 2, defaultSlDist: 60.0, defaultTpDist: 150.0, contractMultiplier: 10 };
  }
  if (s.includes('BTC')) {
    return { decimals: 2, defaultSlDist: 350.0, defaultTpDist: 900.0, contractMultiplier: 1 };
  }
  if (s.includes('JPY')) {
    return { decimals: 3, defaultSlDist: 0.25, defaultTpDist: 0.6, contractMultiplier: 1000 };
  }
  return { decimals: 5, defaultSlDist: 0.0020, defaultTpDist: 0.0050, contractMultiplier: 100000 };
}

function calcProfitUsd(
  symbol: string,
  type: 'BUY' | 'SELL',
  entryPrice: number,
  exitPrice: number,
  lots: number
): number {
  const { contractMultiplier } = getSymbolConfig(symbol);
  const diff = type === 'BUY' ? exitPrice - entryPrice : entryPrice - exitPrice;
  return Number((diff * contractMultiplier * lots).toFixed(2));
}

function calcRMultiple(
  type: 'BUY' | 'SELL',
  entryPrice: number,
  exitPrice: number,
  slPrice: number
): number {
  const risk = Math.abs(entryPrice - slPrice);
  if (risk <= 1e-8) return 0;
  const reward = type === 'BUY' ? exitPrice - entryPrice : entryPrice - exitPrice;
  return Number((reward / risk).toFixed(2));
}

export default function BarReplayStudio({
  strategies,
  initialSymbol = 'XAUUSD',
  initialTimeframe = 'M15',
  onLogToJournal,
}: BarReplayStudioProps) {
  const [symbol, setSymbol] = useState<string>(initialSymbol);
  const [timeframe, setTimeframe] = useState<string>(initialTimeframe);
  const [allCandles, setAllCandles] = useState<CandleData[]>([]);
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [dataSource, setDataSource] = useState<string>('mt5');

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(650);
  const [isCutMode, setIsCutMode] = useState<boolean>(false);

  // Order ticket state
  const [lots, setLots] = useState<string>('1.00');
  const [selectedSetup, setSelectedSetup] = useState<string>(strategies[0] || 'ICT Silver Bullet');
  const [slDistanceInput, setSlDistanceInput] = useState<string>('6.0');
  const [tpDistanceInput, setTpDistanceInput] = useState<string>('15.0');

  // Active & closed simulated trades
  const [activePosition, setActivePosition] = useState<ReplayPosition | null>(null);
  const [closedTrades, setClosedTrades] = useState<ClosedReplayTrade[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(REPLAY_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [lastExitBanner, setLastExitBanner] = useState<ClosedReplayTrade | null>(null);
  const [pushedIds, setPushedIds] = useState<Record<string, boolean>>({});
  const [showLogDrawer, setShowLogDrawer] = useState<boolean>(false);

  // Chart refs for zero-flicker in-place updates
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const execLineSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const markersPluginRef = useRef<ReturnType<typeof createSeriesMarkers> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);

  // Keep refs of state needed inside chart click listener & interval
  const allCandlesRef = useRef<CandleData[]>([]);
  allCandlesRef.current = allCandles;
  const isCutModeRef = useRef<boolean>(false);
  isCutModeRef.current = isCutMode;
  const activePositionRef = useRef<ReplayPosition | null>(null);
  activePositionRef.current = activePosition;

  // Sync default SL/TP distances when symbol changes
  useEffect(() => {
    const cfg = getSymbolConfig(symbol);
    setSlDistanceInput(String(cfg.defaultSlDist));
    setTpDistanceInput(String(cfg.defaultTpDist));
  }, [symbol]);

  // Persist closed replay trades
  useEffect(() => {
    try {
      localStorage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(closedTrades));
    } catch {
      // ignore storage errors
    }
  }, [closedTrades]);

  // Fetch historical candles for Replay
  const fetchReplayCandles = useCallback(async () => {
    setLoading(true);
    setIsPlaying(false);
    setActivePosition(null);
    setLastExitBanner(null);

    try {
      const params = new URLSearchParams({
        symbol,
        timeframe,
        count: '500',
      });
      const res = await fetch(`/api/mt5/candles?${params.toString()}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.candles) && data.candles.length > 20) {
        const sorted: CandleData[] = [...data.candles].sort((a, b) => a.time - b.time);
        setAllCandles(sorted);
        setDataSource(data.source || 'mt5');
        const initialIdx = Math.max(30, Math.floor(sorted.length * 0.65));
        setReplayIndex(initialIdx);
      }
    } catch (err) {
      console.error('Failed to load replay candles:', err);
    } finally {
      setLoading(false);
    }
  }, [symbol, timeframe]);

  useEffect(() => {
    fetchReplayCandles();
  }, [fetchReplayCandles]);

  // Current visible bar
  const currentBar: CandleData | null = useMemo(() => {
    if (!allCandles.length) return null;
    const idx = Math.min(Math.max(0, replayIndex), allCandles.length - 1);
    return allCandles[idx] || null;
  }, [allCandles, replayIndex]);

  // Helper to close active position
  const closePositionAt = useCallback(
    (
      pos: ReplayPosition,
      exitPrice: number,
      exitBarTime: number,
      reason: 'TP' | 'SL' | 'MANUAL' | 'BE'
    ) => {
      const netProfit = calcProfitUsd(pos.symbol, pos.type, pos.entryPrice, exitPrice, pos.lots);
      const rMultiple =
        reason === 'BE'
          ? 0
          : calcRMultiple(pos.type, pos.entryPrice, exitPrice, pos.slPrice);

      const closed: ClosedReplayTrade = {
        id: `SIM-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        symbol: pos.symbol,
        timeframe: pos.timeframe,
        type: pos.type,
        lots: pos.lots,
        entryPrice: pos.entryPrice,
        closePrice: exitPrice,
        slPrice: pos.slPrice,
        tpPrice: pos.tpPrice,
        entryTime: new Date(pos.entryTime * 1000).toISOString(),
        closeTime: new Date(exitBarTime * 1000).toISOString(),
        entryBarTime: pos.entryTime,
        closeBarTime: exitBarTime,
        netProfit,
        rMultiple,
        exitReason: reason,
        setup: pos.setup,
      };

      setActivePosition(null);
      setClosedTrades((prev) => [closed, ...prev]);
      setLastExitBanner(closed);
    },
    []
  );

  // Step forward 1 bar and evaluate SL/TP hits on the newly revealed bar
  const stepForwardOneBar = useCallback(() => {
    setReplayIndex((prevIdx) => {
      const candles = allCandlesRef.current;
      if (!candles.length) return prevIdx;
      if (prevIdx >= candles.length - 1) {
        setIsPlaying(false);
        return prevIdx;
      }

      const nextIdx = prevIdx + 1;
      const nextBar = candles[nextIdx];
      const pos = activePositionRef.current;

      if (pos && nextBar) {
        if (pos.type === 'BUY') {
          if (nextBar.low <= pos.slPrice) {
            const isBe = Math.abs(pos.slPrice - pos.entryPrice) < 1e-6;
            setTimeout(() => closePositionAt(pos, pos.slPrice, nextBar.time, isBe ? 'BE' : 'SL'), 0);
          } else if (nextBar.high >= pos.tpPrice) {
            setTimeout(() => closePositionAt(pos, pos.tpPrice, nextBar.time, 'TP'), 0);
          }
        } else {
          if (nextBar.high >= pos.slPrice) {
            const isBe = Math.abs(pos.slPrice - pos.entryPrice) < 1e-6;
            setTimeout(() => closePositionAt(pos, pos.slPrice, nextBar.time, isBe ? 'BE' : 'SL'), 0);
          } else if (nextBar.low <= pos.tpPrice) {
            setTimeout(() => closePositionAt(pos, pos.tpPrice, nextBar.time, 'TP'), 0);
          }
        }
      }

      return nextIdx;
    });
  }, [closePositionAt]);

  // Step backward 1 bar
  const stepBackwardOneBar = useCallback(() => {
    setIsPlaying(false);
    setReplayIndex((prev) => Math.max(10, prev - 1));
  }, []);

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      stepForwardOneBar();
    }, speedMs);
    return () => clearInterval(timer);
  }, [isPlaying, speedMs, stepForwardOneBar]);

  // Keyboard shortcuts (Space = Play/Pause, Right = Step Forward, Left = Step Back)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        stepForwardOneBar();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        stepBackwardOneBar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stepForwardOneBar, stepBackwardOneBar]);

  // 1) Initialize Lightweight Chart ONCE per dataset/symbol
  useEffect(() => {
    if (!chartContainerRef.current || allCandles.length === 0) return;

    const { decimals } = getSymbolConfig(symbol);

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#090b10' },
        textColor: '#8b949e',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.025)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.025)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: 'rgba(16, 185, 129, 0.45)',
          width: 1,
          style: 2,
          labelBackgroundColor: '#10b981',
        },
        horzLine: {
          color: 'rgba(16, 185, 129, 0.45)',
          width: 1,
          style: 2,
          labelBackgroundColor: '#10b981',
        },
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.07)',
        autoScale: true,
        scaleMargins: {
          top: 0.06,
          bottom: 0.14,
        },
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.07)',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 4,
        barSpacing: 10,
      },
      width: chartContainerRef.current.clientWidth,
      height: chartContainerRef.current.clientHeight || 560,
    });

    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
      priceFormat: {
        type: 'price',
        precision: decimals,
        minMove: Number((1 / Math.pow(10, decimals)).toFixed(decimals)),
      },
    });
    candleSeriesRef.current = candleSeries;

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.86, bottom: 0 },
    });
    volumeSeriesRef.current = volumeSeries;

    const execLineSeries = chart.addSeries(LineSeries, {
      color: 'rgba(250, 204, 21, 0.85)',
      lineWidth: 2,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    execLineSeriesRef.current = execLineSeries;

    markersPluginRef.current = createSeriesMarkers(candleSeries, []);

    // Handle "Cut / Jump to Bar" click on chart
    chart.subscribeClick((param) => {
      if (!isCutModeRef.current || !param.time) return;
      const clickedTs = param.time as number;
      const candles = allCandlesRef.current;
      let foundIdx = -1;
      for (let i = 0; i < candles.length; i++) {
        if (candles[i].time <= clickedTs) {
          foundIdx = i;
        } else {
          break;
        }
      }
      if (foundIdx >= 10) {
        setIsPlaying(false);
        setReplayIndex(foundIdx);
        setIsCutMode(false);
      }
    });

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
          height: chartContainerRef.current.clientHeight || 560,
        });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      execLineSeriesRef.current = null;
      markersPluginRef.current = null;
      priceLinesRef.current = [];
    };
  }, [allCandles, symbol]);

  // 2) Update visible bars in-place whenever replayIndex changes (Zero Flicker!)
  useEffect(() => {
    if (!candleSeriesRef.current || !volumeSeriesRef.current || allCandles.length === 0) return;

    const clampedIdx = Math.min(Math.max(0, replayIndex), allCandles.length - 1);
    const visibleSlice = allCandles.slice(0, clampedIdx + 1);

    candleSeriesRef.current.setData(
      visibleSlice.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    volumeSeriesRef.current.setData(
      visibleSlice.map((c) => ({
        time: c.time as Time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
      }))
    );
  }, [allCandles, replayIndex]);

  // 3) Render active position price lines (ENTRY / SL / TP) and closed trade markers
  useEffect(() => {
    const candleSeries = candleSeriesRef.current;
    if (!candleSeries) return;

    priceLinesRef.current.forEach((line) => {
      try {
        candleSeries.removePriceLine(line);
      } catch {
        // ignore
      }
    });
    priceLinesRef.current = [];

    const { decimals } = getSymbolConfig(symbol);

    if (activePosition && activePosition.symbol === symbol) {
      const entryLine = candleSeries.createPriceLine({
        price: activePosition.entryPrice,
        color: '#3b82f6',
        lineWidth: 2,
        lineStyle: 0,
        axisLabelVisible: true,
        title: `${activePosition.type} ${activePosition.lots.toFixed(2)}L @ ${activePosition.entryPrice.toFixed(decimals)}`,
      });
      const slLine = candleSeries.createPriceLine({
        price: activePosition.slPrice,
        color: '#ef4444',
        lineWidth: 2,
        lineStyle: 2,
        axisLabelVisible: true,
        title: `SL @ ${activePosition.slPrice.toFixed(decimals)}`,
      });
      const tpLine = candleSeries.createPriceLine({
        price: activePosition.tpPrice,
        color: '#10b981',
        lineWidth: 2,
        lineStyle: 2,
        axisLabelVisible: true,
        title: `TP @ ${activePosition.tpPrice.toFixed(decimals)}`,
      });
      priceLinesRef.current.push(entryLine, slLine, tpLine);
    }

    if (markersPluginRef.current && allCandles.length > 0) {
      const currentCutTime = allCandles[Math.min(replayIndex, allCandles.length - 1)]?.time || 0;
      const markers: Array<{
        time: Time;
        position: 'aboveBar' | 'belowBar' | 'inBar';
        color: string;
        shape: 'arrowUp' | 'arrowDown' | 'circle' | 'square';
        text: string;
      }> = [];

      if (activePosition && activePosition.symbol === symbol && activePosition.entryTime <= currentCutTime) {
        markers.push({
          time: activePosition.entryTime as Time,
          position: activePosition.type === 'BUY' ? 'belowBar' : 'aboveBar',
          color: activePosition.type === 'BUY' ? '#10b981' : '#ef4444',
          shape: activePosition.type === 'BUY' ? 'arrowUp' : 'arrowDown',
          text: `OPEN ${activePosition.type}`,
        });
      }

      closedTrades
        .filter((t) => t.symbol === symbol && t.timeframe === timeframe)
        .forEach((t) => {
          if (t.entryBarTime <= currentCutTime) {
            markers.push({
              time: t.entryBarTime as Time,
              position: t.type === 'BUY' ? 'belowBar' : 'aboveBar',
              color: t.type === 'BUY' ? '#10b981' : '#ef4444',
              shape: t.type === 'BUY' ? 'arrowUp' : 'arrowDown',
              text: `${t.type}`,
            });
          }
          if (t.closeBarTime <= currentCutTime) {
            markers.push({
              time: t.closeBarTime as Time,
              position: t.netProfit >= 0 ? 'aboveBar' : 'belowBar',
              color: t.netProfit >= 0 ? '#10b981' : '#ef4444',
              shape: 'circle',
              text: `${t.exitReason} (${t.rMultiple >= 0 ? '+' : ''}${t.rMultiple}R)`,
            });
          }
        });

      markers.sort((a, b) => (a.time as number) - (b.time as number));
      markersPluginRef.current.setMarkers(markers);
    }
  }, [activePosition, closedTrades, symbol, timeframe, allCandles, replayIndex]);

  // Place simulated Market Order at current bar's close
  const handlePlaceOrder = (type: 'BUY' | 'SELL') => {
    if (!currentBar) return;
    const parsedLots = Math.max(0.01, parseFloat(lots) || 1.0);
    const cfg = getSymbolConfig(symbol);
    const slDist = Math.max(1 / Math.pow(10, cfg.decimals), parseFloat(slDistanceInput) || cfg.defaultSlDist);
    const tpDist = Math.max(1 / Math.pow(10, cfg.decimals), parseFloat(tpDistanceInput) || cfg.defaultTpDist);

    const entry = currentBar.close;
    const sl =
      type === 'BUY'
        ? Number((entry - slDist).toFixed(cfg.decimals))
        : Number((entry + slDist).toFixed(cfg.decimals));
    const tp =
      type === 'BUY'
        ? Number((entry + tpDist).toFixed(cfg.decimals))
        : Number((entry - tpDist).toFixed(cfg.decimals));

    setLastExitBanner(null);
    setActivePosition({
      id: `POS-${Date.now()}`,
      symbol,
      timeframe,
      type,
      lots: parsedLots,
      entryPrice: entry,
      entryTime: currentBar.time,
      entryIndex: replayIndex,
      slPrice: sl,
      tpPrice: tp,
      setup: selectedSetup || strategies[0] || 'Custom Edge',
    });
  };

  const handleMoveToBreakeven = () => {
    if (!activePosition) return;
    setActivePosition({
      ...activePosition,
      slPrice: activePosition.entryPrice,
    });
  };

  // Live floating P&L on active position
  const floatingStats = useMemo(() => {
    if (!activePosition || !currentBar) return null;
    const pnl = calcProfitUsd(
      activePosition.symbol,
      activePosition.type,
      activePosition.entryPrice,
      currentBar.close,
      activePosition.lots
    );
    const rMult = calcRMultiple(
      activePosition.type,
      activePosition.entryPrice,
      currentBar.close,
      activePosition.slPrice
    );
    return { pnl, rMult };
  }, [activePosition, currentBar]);

  // Replay Session Summary Metrics
  const sessionMetrics = useMemo(() => {
    const total = closedTrades.length;
    const wins = closedTrades.filter((t) => t.netProfit > 0).length;
    const losses = closedTrades.filter((t) => t.netProfit < 0).length;
    const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
    const netUsd = closedTrades.reduce((s, t) => s + t.netProfit, 0);
    const netR = closedTrades.reduce((s, t) => s + t.rMultiple, 0);
    const grossWin = closedTrades
      .filter((t) => t.netProfit > 0)
      .reduce((s, t) => s + t.netProfit, 0);
    const grossLoss = Math.abs(
      closedTrades.filter((t) => t.netProfit < 0).reduce((s, t) => s + t.netProfit, 0)
    );
    const pf =
      grossLoss > 0
        ? (grossWin / grossLoss).toFixed(2)
        : grossWin > 0
        ? '∞'
        : '0.00';

    return { total, wins, losses, winRate, netUsd, netR, pf };
  }, [closedTrades]);

  const symbolCfg = getSymbolConfig(symbol);

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#090b10] overflow-hidden flex flex-col">
      {/* ===================================================================== */}
      {/* ROW 1: COMPACT INSTRUMENT + REPLAY TRANSPORT + SCRUBBER               */}
      {/* ===================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 border-b border-white/[0.07] bg-[#0d1017]">
        {/* Left: Symbol + Timeframe */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center bg-black/60 p-0.5 rounded-md border border-white/[0.07]">
            {SYMBOLS.map((s) => (
              <button
                key={s}
                onClick={() => setSymbol(s)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition cursor-pointer ${
                  symbol === s
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-black/60 p-0.5 rounded-md border border-white/[0.07]">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold transition cursor-pointer ${
                  timeframe === tf
                    ? 'bg-emerald-500 text-zinc-950 font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        {/* Center: Scrubber Slider + Bar Index */}
        <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-md mx-2 font-mono text-[11px]">
          <span className="text-emerald-400 font-bold whitespace-nowrap">
            {Math.min(replayIndex + 1, allCandles.length)}/{allCandles.length}
          </span>
          <input
            type="range"
            min={10}
            max={Math.max(10, allCandles.length - 1)}
            value={replayIndex}
            onChange={(e) => {
              setIsPlaying(false);
              setReplayIndex(Number(e.target.value));
            }}
            className="w-full accent-emerald-500 cursor-pointer h-1 bg-zinc-800 rounded"
          />
          <span className="text-zinc-400 whitespace-nowrap hidden sm:inline">
            {currentBar
              ? new Date(currentBar.time * 1000).toISOString().replace('T', ' ').slice(5, 16)
              : '—'}
          </span>
        </div>

        {/* Right: Cut + Transport + Speed */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setIsPlaying(false);
              setIsCutMode((prev) => !prev);
            }}
            title="Click any candle on the chart to cut future bars from that point"
            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 border transition cursor-pointer ${
              isCutMode
                ? 'bg-amber-500 text-zinc-950 border-amber-400 animate-pulse'
                : 'bg-white/[0.03] hover:bg-white/[0.07] text-zinc-300 border-white/[0.08]'
            }`}
          >
            <Scissors className="w-3 h-3" />
            <span>{isCutMode ? 'Click Bar...' : 'Cut'}</span>
          </button>

          <div className="flex items-center bg-black/60 p-0.5 rounded-md border border-white/[0.07]">
            <button
              onClick={() => {
                setIsPlaying(false);
                setReplayIndex(Math.min(40, Math.max(10, Math.floor(allCandles.length * 0.2))));
              }}
              title="Rewind"
              className="p-1 rounded text-zinc-400 hover:text-white transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              onClick={stepBackwardOneBar}
              title="Step Back (←)"
              className="p-1 rounded text-zinc-300 hover:text-white transition cursor-pointer"
            >
              <SkipBack className="w-3 h-3" />
            </button>
            <button
              onClick={() => setIsPlaying((p) => !p)}
              title="Play / Pause (Space)"
              className={`px-2.5 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                isPlaying
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
              }`}
            >
              {isPlaying ? <Pause className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                stepForwardOneBar();
              }}
              title="Step Forward 1 Bar (→)"
              className="px-2 py-0.5 rounded text-[11px] font-semibold text-zinc-200 hover:text-white flex items-center gap-0.5 transition cursor-pointer"
            >
              <span>+1</span>
              <SkipForward className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center bg-black/60 p-0.5 rounded-md border border-white/[0.07]">
            {SPEEDS.map((sp) => (
              <button
                key={sp.label}
                onClick={() => setSpeedMs(sp.ms)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition cursor-pointer ${
                  speedMs === sp.ms
                    ? 'bg-white/[0.15] text-white font-bold'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* ROW 2: ULTRA-COMPACT ORDER TICKET + INLINE SESSION STATS              */}
      {/* ===================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 border-b border-white/[0.07] bg-[#0b0d13] text-[11px]">
        {/* Left: Order Parameters + Buy/Sell */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSetup}
            onChange={(e) => setSelectedSetup(e.target.value)}
            className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.1] text-white focus:outline-none focus:border-emerald-500"
          >
            {strategies.map((s) => (
              <option key={s} value={s} className="bg-zinc-900 text-white">
                {s}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            <span className="text-[10px] text-zinc-500 uppercase font-semibold">Lots</span>
            <input
              type="number"
              step="0.1"
              min="0.01"
              value={lots}
              onChange={(e) => setLots(e.target.value)}
              className="w-13 text-[11px] px-1.5 py-0.5 rounded bg-zinc-900 border border-white/[0.1] text-white font-mono text-center focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] text-rose-400/80 uppercase font-semibold">SL</span>
            <input
              type="number"
              step="any"
              value={slDistanceInput}
              onChange={(e) => setSlDistanceInput(e.target.value)}
              className="w-14 text-[11px] px-1.5 py-0.5 rounded bg-zinc-900 border border-rose-500/30 text-rose-300 font-mono text-center focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] text-emerald-400/80 uppercase font-semibold">TP</span>
            <input
              type="number"
              step="any"
              value={tpDistanceInput}
              onChange={(e) => setTpDistanceInput(e.target.value)}
              className="w-14 text-[11px] px-1.5 py-0.5 rounded bg-zinc-900 border border-emerald-500/30 text-emerald-300 font-mono text-center focus:outline-none"
            />
          </div>

          {[
            { label: '1:2R', mult: 2 },
            { label: '1:3R', mult: 3 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                const slVal = parseFloat(slDistanceInput) || symbolCfg.defaultSlDist;
                setTpDistanceInput(
                  Number((slVal * preset.mult).toFixed(symbolCfg.decimals)).toString()
                );
              }}
              className="px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-mono text-zinc-300 border border-white/[0.06] cursor-pointer"
            >
              {preset.label}
            </button>
          ))}

          <div className="h-3.5 w-px bg-white/[0.08] mx-0.5" />

          {!activePosition ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handlePlaceOrder('BUY')}
                disabled={!currentBar}
                className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
              >
                <TrendingUp className="w-3 h-3" />
                <span>Buy {currentBar ? currentBar.close.toFixed(symbolCfg.decimals) : ''}</span>
              </button>
              <button
                onClick={() => handlePlaceOrder('SELL')}
                disabled={!currentBar}
                className="px-2.5 py-1 rounded bg-rose-500 hover:bg-rose-400 text-white font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
              >
                <TrendingDown className="w-3 h-3" />
                <span>Sell {currentBar ? currentBar.close.toFixed(symbolCfg.decimals) : ''}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 bg-white/[0.03] px-2 py-0.5 rounded border border-white/[0.1]">
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                  activePosition.type === 'BUY'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-rose-500/20 text-rose-400'
                }`}
              >
                {activePosition.type} {activePosition.lots.toFixed(2)}L
              </span>
              {floatingStats && (
                <span
                  className={`font-mono text-[11px] font-bold ${
                    floatingStats.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {floatingStats.pnl >= 0 ? '+' : ''}${floatingStats.pnl.toFixed(2)} (
                  {floatingStats.rMult >= 0 ? '+' : ''}
                  {floatingStats.rMult}R)
                </span>
              )}
              <button
                onClick={handleMoveToBreakeven}
                className="px-1.5 py-0.5 rounded bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-[10px] font-semibold cursor-pointer"
              >
                SL→BE
              </button>
              <button
                onClick={() => {
                  if (currentBar) {
                    closePositionAt(activePosition, currentBar.close, currentBar.time, 'MANUAL');
                  }
                }}
                className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[10px] font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          )}
        </div>

        {/* Right: Compact Inline Session Scorecard Pills */}
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <div className="flex items-center gap-2 px-2 py-0.5 rounded bg-white/[0.02] border border-white/[0.06]">
            <span className="text-zinc-500 font-sans text-[10px]">Trades:</span>
            <span className="text-white font-bold">
              {sessionMetrics.total} ({sessionMetrics.wins}W/{sessionMetrics.losses}L)
            </span>
            <span className="text-zinc-600">|</span>
            <span className="text-zinc-500 font-sans text-[10px]">WR:</span>
            <span className="text-emerald-400 font-bold">
              {sessionMetrics.total > 0 ? `${sessionMetrics.winRate}%` : '—'}
            </span>
            <span className="text-zinc-600">|</span>
            <span className="text-zinc-500 font-sans text-[10px]">Net:</span>
            <span
              className={`font-bold ${
                sessionMetrics.netR >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {sessionMetrics.netR >= 0 ? '+' : ''}
              {sessionMetrics.netR.toFixed(1)}R ({sessionMetrics.netUsd >= 0 ? '+' : ''}$
              {sessionMetrics.netUsd.toFixed(0)})
            </span>
          </div>

          {closedTrades.length > 0 && (
            <button
              onClick={() => setShowLogDrawer((p) => !p)}
              className="px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 text-[10px] font-sans font-semibold border border-white/[0.08] cursor-pointer"
            >
              {showLogDrawer ? 'Hide Log' : `Log (${closedTrades.length})`}
            </button>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* FULL-HEIGHT CHART CANVAS                                              */}
      {/* ===================================================================== */}
      <div className="relative w-full h-[calc(100vh-215px)] min-h-[520px] bg-[#090b10]">
        {loading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#090b10]/90">
            <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mb-1.5" />
            <span className="text-[11px] text-zinc-400 font-mono">
              Loading {symbol} ({timeframe})...
            </span>
          </div>
        )}

        {isCutMode && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-amber-500 text-zinc-950 font-bold text-[11px] shadow-lg flex items-center gap-1.5 pointer-events-none">
            <Scissors className="w-3 h-3" />
            <span>Click any bar on the chart to cut future candles</span>
          </div>
        )}

        {lastExitBanner && (
          <div
            className={`absolute top-2.5 right-14 z-20 px-3 py-1.5 rounded-lg border backdrop-blur-md text-[11px] font-mono flex items-center gap-2 shadow-xl ${
              lastExitBanner.netProfit >= 0
                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-950/90 border-rose-500/40 text-rose-300'
            }`}
          >
            {lastExitBanner.netProfit >= 0 ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            )}
            <span>
              <b>{lastExitBanner.exitReason}</b> • {lastExitBanner.type} ({lastExitBanner.rMultiple >= 0 ? '+' : ''}
              {lastExitBanner.rMultiple}R / {lastExitBanner.netProfit >= 0 ? '+' : ''}$
              {lastExitBanner.netProfit.toFixed(2)})
            </span>
            <button
              onClick={() => setLastExitBanner(null)}
              className="ml-1 text-zinc-400 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        {currentBar && (
          <div className="absolute top-2 left-2.5 z-10 pointer-events-none flex items-center gap-2.5 px-2.5 py-1 rounded bg-zinc-950/80 border border-white/[0.06] text-[11px] font-mono">
            <span className="font-bold text-white">
              {symbol} · {timeframe}
            </span>
            <span className="text-zinc-400">
              O <b className="text-zinc-200">{currentBar.open.toFixed(symbolCfg.decimals)}</b>
            </span>
            <span className="text-zinc-400">
              H <b className="text-emerald-400">{currentBar.high.toFixed(symbolCfg.decimals)}</b>
            </span>
            <span className="text-zinc-400">
              L <b className="text-rose-400">{currentBar.low.toFixed(symbolCfg.decimals)}</b>
            </span>
            <span className="text-zinc-400">
              C <b className="text-white">{currentBar.close.toFixed(symbolCfg.decimals)}</b>
            </span>
            <span className="text-[10px] text-zinc-500">
              {dataSource === 'mt5' ? 'MT5' : 'Sim'}
            </span>
          </div>
        )}

        <div
          ref={chartContainerRef}
          className={`w-full h-full ${isCutMode ? 'cursor-crosshair' : ''}`}
        />
      </div>

      {/* ===================================================================== */}
      {/* COLLAPSIBLE REPLAY TRADE LOG DRAWER                                   */}
      {/* ===================================================================== */}
      {showLogDrawer && closedTrades.length > 0 && (
        <div className="border-t border-white/[0.07] bg-[#0b0d13]">
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/[0.05] text-[11px]">
            <span className="font-bold text-zinc-300">
              Executed Replay Trades ({closedTrades.length})
            </span>
            <button
              onClick={() => setClosedTrades([])}
              className="text-zinc-500 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>
          <div className="max-h-36 overflow-y-auto divide-y divide-white/[0.04] text-[11px] font-mono">
            {closedTrades.map((t) => {
              const isPushed = Boolean(pushedIds[t.id]);
              return (
                <div
                  key={t.id}
                  className="px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                        t.type === 'BUY'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {t.type}
                    </span>
                    <span className="font-bold text-white">{t.symbol}</span>
                    <span className="text-zinc-500">{t.timeframe}</span>
                    <span className="px-1.5 py-0.2 rounded bg-white/[0.04] text-zinc-300 text-[10px] font-sans">
                      {t.setup}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-zinc-400">
                      {t.entryPrice} → {t.closePrice} ({t.exitReason})
                    </span>
                    <span className={t.rMultiple >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                      {t.rMultiple >= 0 ? '+' : ''}
                      {t.rMultiple}R
                    </span>
                    <span className={t.netProfit >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                      {t.netProfit >= 0 ? '+' : ''}${t.netProfit.toFixed(2)}
                    </span>
                    {onLogToJournal && (
                      <button
                        disabled={isPushed}
                        onClick={() => {
                          onLogToJournal(t);
                          setPushedIds((prev) => ({ ...prev, [t.id]: true }));
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-sans font-semibold flex items-center gap-1 ${
                          isPushed
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-white/[0.06] hover:bg-emerald-500 hover:text-zinc-950 text-zinc-200 cursor-pointer'
                        }`}
                      >
                        <PlusCircle className="w-3 h-3" />
                        <span>{isPushed ? 'Saved' : 'Log'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
