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
  ISeriesMarkersPluginApi,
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
  Trash2,
  Plus,
  X,
  Save,
  FolderOpen,
  Calendar,
  BarChart3,
  TrendingUp,
  List,
  Check,
  CheckCircle2,
  Clock,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ExternalLink,
  Square,
  Bookmark,
  Award,
  Layers,
  Search,
  Zap,
  Minimize2,
  Maximize2,
  MousePointer,
  Minus,
  Type,
  Palette,
  Eraser,
  LogOut,
  Radio,
} from 'lucide-react';
import {
  REPLAY_INSTRUMENTS,
  mapToDerivSymbol,
  subscribeDerivCandles,
  DerivStreamStatus,
} from '@/utils/derivFeed';

export interface Demo2ThemeTokens {
  id: 'slate' | 'carbon' | 'daylight';
  name: string;
  bg: string;
  panel: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  bull: string;
  bear: string;
  grid: string;
}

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
  slPrice: number; // 0 means no SL set
  tpPrice: number; // 0 means no TP set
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

export interface BacktestSession {
  id: string;
  name: string;
  symbol: string;
  timeframe: string;
  initialDeposit: number;
  currentEquity: number;
  fromTime: string; // ISO date-time or YYYY-MM-DD
  toTime: string;   // ISO date-time or YYYY-MM-DD
  fromEpoch: number;
  toEpoch: number;
  currentClockSec: number;
  status: 'active' | 'paused' | 'completed';
  trades: ClosedReplayTrade[];
  activePosition: ReplayPosition | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface Demo2ReplayStudioProps {
  theme: Demo2ThemeTokens;
  strategies: string[];
  initialSymbol?: string;
  initialTimeframe?: string;
  onLogToJournal?: (trade: ClosedReplayTrade) => void;
}

type ReplayStudioTab = 'chart' | 'stats' | 'calendar' | 'trades' | 'sessions';

const TIMEFRAMES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'];
const TF_SECONDS: Record<string, number> = {
  M1: 60,
  M5: 300,
  M15: 900,
  M30: 1800,
  H1: 3600,
  H4: 14400,
  D1: 86400,
};

const SPEEDS: { label: string; ms: number }[] = [
  { label: '0.5x', ms: 1200 },
  { label: '1x', ms: 650 },
  { label: '2x', ms: 320 },
  { label: '5x', ms: 140 },
  { label: '10x', ms: 65 },
];

const SESSIONS_STORAGE_KEY = 'trading_journal_backtest_sessions_v2';
const ACTIVE_SESSION_ID_KEY = 'trading_journal_active_session_id_v2';

const MONO_STYLE: React.CSSProperties = {
  fontFamily: 'var(--font-plex-mono), ui-monospace, monospace',
  fontVariantNumeric: 'tabular-nums',
};

function getSymbolConfig(symbol: string) {
  const s = symbol.toUpperCase();
  if (s.includes('XAU') || s.includes('GOLD')) {
    return { decimals: 2, defaultSlDist: 6.0, defaultTpDist: 15.0, contractMultiplier: 100 };
  }
  if (s.includes('V75') || s.includes('R_75') || s.includes('1HZ75V')) {
    return { decimals: 2, defaultSlDist: 250.0, defaultTpDist: 600.0, contractMultiplier: 1 };
  }
  if (s.includes('V100') || s.includes('R_100') || s.includes('1HZ100V')) {
    return { decimals: 2, defaultSlDist: 45.0, defaultTpDist: 110.0, contractMultiplier: 10 };
  }
  if (s.includes('BOOM') || s.includes('CRASH')) {
    return { decimals: 2, defaultSlDist: 18.0, defaultTpDist: 45.0, contractMultiplier: 10 };
  }
  if (s.includes('STEP') || s.includes('STPRNG')) {
    return { decimals: 1, defaultSlDist: 2.0, defaultTpDist: 5.0, contractMultiplier: 100 };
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
  if (!slPrice || slPrice <= 0) return 0;
  const risk = Math.abs(entryPrice - slPrice);
  if (risk <= 1e-8) return 0;
  const reward = type === 'BUY' ? exitPrice - entryPrice : entryPrice - exitPrice;
  return Number((reward / risk).toFixed(2));
}

export type DrawingTool = 'cursor' | 'hline' | 'box' | 'trendline' | 'text';

export interface ChartDrawing {
  id: string;
  type: 'hline' | 'box' | 'trendline' | 'text';
  color: string;
  fillOpacity?: number;
  price1: number;
  price2?: number;
  time1: number;
  time2?: number;
  label?: string;
}

const DRAWING_COLOR_PRESETS = [
  { label: 'Blue', value: '#2962FF' },
  { label: 'Green', value: '#089981' },
  { label: 'Red', value: '#F23645' },
  { label: 'Yellow', value: '#F6C344' },
  { label: 'Purple', value: '#9C27B0' },
  { label: 'Cyan', value: '#00BCD4' },
  { label: 'White', value: '#FFFFFF' },
];

export default function Demo2ReplayStudio({
  theme,
  strategies,
  initialSymbol = 'XAUUSD',
  initialTimeframe = 'M15',
  onLogToJournal,
}: Demo2ReplayStudioProps) {
  // Active Sub-View (Chart Replay / Account Stats / P&L Calendar / Trades Ledger / Sessions Manager)
  const [activeStudioTab, setActiveStudioTab] = useState<ReplayStudioTab>('chart');

  // Sessions collection & active session
  const [sessions, setSessions] = useState<BacktestSession[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Entering backtest page starts in Sandbox practice mode by default (no active session forced)
  const [activeSessionId, setActiveSessionId] = useState<string>('');

  const activeSession = useMemo(() => {
    if (!activeSessionId) return null;
    return sessions.find((s) => s.id === activeSessionId) || null;
  }, [sessions, activeSessionId]);

  // Replay environment state synced to active session
  const [symbol, setSymbol] = useState<string>(activeSession?.symbol || initialSymbol);
  const [timeframe, setTimeframe] = useState<string>(activeSession?.timeframe || initialTimeframe);

  // Sync URL-provided initialSymbol / initialTimeframe when in Sandbox mode
  useEffect(() => {
    if (!activeSessionId && initialSymbol) {
      setSymbol(initialSymbol);
    }
  }, [initialSymbol, activeSessionId]);

  useEffect(() => {
    if (!activeSessionId && initialTimeframe) {
      setTimeframe(initialTimeframe);
    }
  }, [initialTimeframe, activeSessionId]);
  const [allCandles, setAllCandles] = useState<CandleData[]>([]);
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [dataSource, setDataSource] = useState<string>('deriv');

  // Playback & Live WebSocket Stream state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(650);
  const [isCutMode, setIsCutMode] = useState<boolean>(false);
  const [isLiveMode, setIsLiveMode] = useState<boolean>(false);
  const [liveStatus, setLiveStatus] = useState<DerivStreamStatus>('disconnected');
  const [liveBar, setLiveBar] = useState<CandleData | null>(null);
  const [liveTickCount, setLiveTickCount] = useState<number>(0);
  const isLiveModeRef = useRef<boolean>(false);
  isLiveModeRef.current = isLiveMode;
  const skipNextFetchRef = useRef<boolean>(false);

  // MT5-Style Order Ticket State (Direct Price Levels for SL and TP)
  const [lots, setLots] = useState<string>('1.00');
  const [selectedSetup, setSelectedSetup] = useState<string>(strategies[0] || 'ICT Silver Bullet');
  const [slPriceInput, setSlPriceInput] = useState<string>('');
  const [tpPriceInput, setTpPriceInput] = useState<string>('');

  // Active & closed simulated trades
  const [activePosition, setActivePosition] = useState<ReplayPosition | null>(
    activeSession?.activePosition || null
  );
  const [closedTrades, setClosedTrades] = useState<ClosedReplayTrade[]>(
    activeSession?.trades || []
  );
  const [lastExitBanner, setLastExitBanner] = useState<ClosedReplayTrade | null>(null);
  const [pushedIds, setPushedIds] = useState<Record<string, boolean>>({});
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  // Dragging state for manual SL / TP line manipulation on chart
  const [draggingLine, setDraggingLine] = useState<'SL' | 'TP' | null>(null);
  const [hoveringLine, setHoveringLine] = useState<'SL' | 'TP' | 'ENTRY' | null>(null);
  const [lineCoordinates, setLineCoordinates] = useState<{
    entryY: number | null;
    slY: number | null;
    tpY: number | null;
  }>({ entryY: null, slY: null, tpY: null });

  // Modals
  const [isNewSessionModalOpen, setIsNewSessionModalOpen] = useState<boolean>(false);
  const [isEndSessionModalOpen, setIsEndSessionModalOpen] = useState<boolean>(false);

  // Floating On-Chart Widgets (MT5 Quick Trade & TradingView Replay Dock)
  const [isQuickTradeOpen, setIsQuickTradeOpen] = useState<boolean>(true);
  const [isQuickTradeMinimized, setIsQuickTradeMinimized] = useState<boolean>(false);
  const [isReplayDockOpen, setIsReplayDockOpen] = useState<boolean>(true);

  // TradingView Drawing Tools State
  const [activeTool, setActiveTool] = useState<DrawingTool>('cursor');
  const [activeDrawingColor, setActiveDrawingColor] = useState<string>('#2962FF');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [activeDrawingDraft, setActiveDrawingDraft] = useState<{
    type: 'box' | 'trendline';
    price1: number;
    time1: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number; price: number; time: number } | null>(null);
  const [projectedDrawings, setProjectedDrawings] = useState<any[]>([]);
  const [isColorPickerOpen, setIsColorPickerOpen] = useState<boolean>(false);

  // New Session Modal Form
  const [newSessName, setNewSessName] = useState<string>('Gold 2025 Q1 ICT Session');
  const [newSessSymbol, setNewSessSymbol] = useState<string>('XAUUSD');
  const [newSessTf, setNewSessTf] = useState<string>('M15');
  const [newSessDeposit, setNewSessDeposit] = useState<number>(10000);
  const [newSessFrom, setNewSessFrom] = useState<string>('2026-11-25');
  const [newSessTo, setNewSessTo] = useState<string>('2026-12-25');
  const [newSessNotes, setNewSessNotes] = useState<string>('');

  // Populate current client dates after hydration so Next.js static prerendering stays deterministic
  useEffect(() => {
    const dFrom = new Date(Date.now() - 30 * 86400000);
    setNewSessFrom(dFrom.toISOString().slice(0, 10));
    setNewSessTo(new Date().toISOString().slice(0, 10));
  }, []);

  // Calendar sub-view state
  const [calendarMonthOffset, setCalendarMonthOffset] = useState<number>(0);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);

  // Multi-timeframe consistency refs:
  const simClockSecRef = useRef<number>(activeSession?.currentClockSec || 0);
  const simPriceRef = useRef<number>(0);
  const prevSymbolRef = useRef<string>(symbol);
  const tfBarBankRef = useRef<Map<number, { time: number; interval: number; open: number; high: number; low: number; close: number; volume: number }>>(
    new Map()
  );

  // Chart refs for zero-flicker in-place updates
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const execLineSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);

  const allCandlesRef = useRef<CandleData[]>([]);
  allCandlesRef.current = allCandles;
  const isCutModeRef = useRef<boolean>(false);
  isCutModeRef.current = isCutMode;
  const activePositionRef = useRef<ReplayPosition | null>(null);
  activePositionRef.current = activePosition;
  const themeRef = useRef<Demo2ThemeTokens>(theme);
  themeRef.current = theme;

  const symbolCfg = useMemo(() => getSymbolConfig(symbol), [symbol]);

  const activeSessionIdRef = useRef<string>(activeSessionId);
  activeSessionIdRef.current = activeSessionId;

  // Persist sessions to localStorage
  const persistSessions = useCallback(
    (updatedSessions: BacktestSession[], updatedActiveId?: string) => {
      try {
        localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(updatedSessions));
        if (updatedActiveId) {
          localStorage.setItem(ACTIVE_SESSION_ID_KEY, updatedActiveId);
        }
      } catch {
        // ignore
      }
    },
    []
  );

  // Sync current active session state into sessions array
  const syncCurrentSession = useCallback(
    (patch?: Partial<BacktestSession>) => {
      const curId = activeSessionIdRef.current;
      setSessions((prev) => {
        const target = prev.find((s) => s.id === curId) || prev[0];
        if (!target) return prev;
        const netTrades = closedTrades.reduce((s, t) => s + t.netProfit, 0);
        const equity = target.initialDeposit + netTrades;

        const next = prev.map((s) => {
          if (s.id === target.id) {
            return {
              ...s,
              symbol,
              timeframe,
              currentEquity: equity,
              currentClockSec: simClockSecRef.current,
              trades: closedTrades,
              activePosition,
              updatedAt: new Date().toISOString(),
              ...patch,
            };
          }
          return s;
        });
        persistSessions(next);
        return next;
      });
    },
    [symbol, timeframe, closedTrades, activePosition, persistSessions]
  );

  // Save Session explicitly
  const handleSaveSession = () => {
    syncCurrentSession();
    setSaveBanner('Backtest session saved');
    setTimeout(() => setSaveBanner(null), 2200);
  };

  // Pause Backtest Session
  const handlePauseSession = () => {
    setIsPlaying(false);
    syncCurrentSession({ status: 'paused' });
    setSaveBanner('Session paused & progress saved');
    setTimeout(() => setSaveBanner(null), 2200);
  };

  // Resume / Load Backtest Session
  const handleLoadAndResumeSession = (targetSession: BacktestSession) => {
    setIsPlaying(false);
    setActiveSessionId(targetSession.id);
    setSymbol(targetSession.symbol);
    setTimeframe(targetSession.timeframe);
    setActivePosition(targetSession.activePosition);
    setClosedTrades(targetSession.trades);
    setLastExitBanner(null);

    // Set clock
    simClockSecRef.current = targetSession.currentClockSec || targetSession.fromEpoch || 0;
    simPriceRef.current = 0;
    tfBarBankRef.current.clear();

    // Mark as active
    const nextSessions = sessions.map((s) =>
      s.id === targetSession.id
        ? { ...s, status: 'active' as const, updatedAt: new Date().toISOString() }
        : s
    );
    setSessions(nextSessions);
    persistSessions(nextSessions, targetSession.id);

    setActiveStudioTab('chart');
    setSaveBanner(`Loaded "${targetSession.name}"`);
    setTimeout(() => setSaveBanner(null), 2500);
  };

  // Start New Session (From -> To)
  const handleStartNewSession = () => {
    const fromEpoch = Math.floor(new Date(`${newSessFrom}T00:00:00Z`).getTime() / 1000);
    const toEpoch = Math.floor(new Date(`${newSessTo}T23:59:59Z`).getTime() / 1000);

    const newSess: BacktestSession = {
      id: `SESS-${Date.now()}`,
      name: newSessName.trim() || `${newSessSymbol} ${newSessTf} Session`,
      symbol: newSessSymbol,
      timeframe: newSessTf,
      initialDeposit: Math.max(100, Number(newSessDeposit) || 10000),
      currentEquity: Math.max(100, Number(newSessDeposit) || 10000),
      fromTime: newSessFrom,
      toTime: newSessTo,
      fromEpoch,
      toEpoch,
      currentClockSec: fromEpoch,
      status: 'active',
      trades: [],
      activePosition: null,
      notes: newSessNotes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const nextSessions = [newSess, ...sessions];
    setSessions(nextSessions);
    setActiveSessionId(newSess.id);
    persistSessions(nextSessions, newSess.id);

    // Set chart state
    setSymbol(newSessSymbol);
    setTimeframe(newSessTf);
    setActivePosition(null);
    setClosedTrades([]);
    setLastExitBanner(null);
    simClockSecRef.current = fromEpoch;
    simPriceRef.current = 0;
    tfBarBankRef.current.clear();

    setIsNewSessionModalOpen(false);
    setActiveStudioTab('chart');
    setSaveBanner(`Started session "${newSess.name}"`);
    setTimeout(() => setSaveBanner(null), 2500);
  };

  // End Backtest Session
  const handleEndSession = () => {
    if (!activeSession) return;
    setIsPlaying(false);

    // If an active trade is open, close it at current market price
    if (activePosition && currentBar) {
      closePositionAt(activePosition, currentBar.close, currentBar.time, 'MANUAL');
    }

    const netTrades = closedTrades.reduce((s, t) => s + t.netProfit, 0);
    const finalEq = activeSession.initialDeposit + netTrades;

    const nextSessions = sessions.map((s) => {
      if (s.id === activeSession.id) {
        return {
          ...s,
          status: 'completed' as const,
          currentEquity: finalEq,
          trades: closedTrades,
          activePosition: null,
          updatedAt: new Date().toISOString(),
        };
      }
      return s;
    });

    setSessions(nextSessions);
    persistSessions(nextSessions);
    setIsEndSessionModalOpen(true);
  };

  // Exit session back to free practice Sandbox mode
  const handleExitToSandbox = () => {
    if (activeSession) {
      syncCurrentSession();
    }
    setActiveSessionId('');
    try {
      localStorage.removeItem(ACTIVE_SESSION_ID_KEY);
    } catch {
      // ignore
    }
    setActiveStudioTab('chart');
    setSaveBanner('Entered free Sandbox practice mode');
    setTimeout(() => setSaveBanner(null), 2200);
  };

  // Cross-timeframe drawing persistence per symbol
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(`trading_journal_demo2_drawings_${symbol}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setDrawings(parsed);
          setSelectedDrawingId(null);
          return;
        }
      }
    } catch {
      // ignore
    }
    setDrawings([]);
    setSelectedDrawingId(null);
  }, [symbol]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(`trading_journal_demo2_drawings_${symbol}`, JSON.stringify(drawings));
    } catch {
      // ignore
    }
  }, [drawings, symbol]);

  // Coordinate projections for TradingView drawings overlay
  const getTimeFromLogical = useCallback(
    (logical: number): number => {
      if (allCandles.length === 0) return Math.floor(Date.now() / 1000);
      const idx = Math.round(logical);
      if (idx >= 0 && idx < allCandles.length) {
        return allCandles[idx].time;
      }
      if (idx < 0) {
        const barDuration = allCandles.length > 1 ? allCandles[1].time - allCandles[0].time : 900;
        return allCandles[0].time + idx * barDuration;
      }
      const lastIndex = allCandles.length - 1;
      const barDuration = allCandles.length > 1 ? allCandles[lastIndex].time - allCandles[lastIndex - 1].time : 900;
      return allCandles[lastIndex].time + (idx - lastIndex) * barDuration;
    },
    [allCandles]
  );

  const getLogicalFromTime = useCallback(
    (time: number): number => {
      if (!chartRef.current || allCandles.length === 0) return 0;
      const ts = chartRef.current.timeScale();
      const lastIndex = allCandles.length - 1;
      if (time < allCandles[0].time) {
        const barDuration = allCandles.length > 1 ? allCandles[1].time - allCandles[0].time : 900;
        return Math.round((time - allCandles[0].time) / barDuration);
      }
      if (time > allCandles[lastIndex].time) {
        const barDuration = allCandles.length > 1 ? allCandles[lastIndex].time - allCandles[lastIndex - 1].time : 900;
        return lastIndex + Math.round((time - allCandles[lastIndex].time) / barDuration);
      }
      const index = ts.timeToIndex(time as any, true);
      if (index !== null) return index;
      let low = 0,
        high = lastIndex;
      while (low <= high) {
        const mid = (low + high) >> 1;
        if (allCandles[mid].time === time) return mid;
        if (allCandles[mid].time < time) low = mid + 1;
        else high = mid - 1;
      }
      return Math.max(0, Math.min(lastIndex, low));
    },
    [allCandles]
  );

  const getXFromTime = useCallback(
    (time: number): number | null => {
      if (!chartRef.current || allCandles.length === 0) return null;
      const ts = chartRef.current.timeScale();
      const logical = getLogicalFromTime(time);
      return ts.logicalToCoordinate(logical as any);
    },
    [allCandles, getLogicalFromTime]
  );

  const updateOverlay = useCallback(() => {
    if (!chartRef.current || !candleSeriesRef.current || !chartContainerRef.current) return;
    const cs = candleSeriesRef.current;
    const width = chartContainerRef.current.clientWidth || 800;
    const height = chartContainerRef.current.clientHeight || 550;

    const projected = drawings.map((d) => {
      const y1 = cs.priceToCoordinate(d.price1);
      const y2 = d.price2 !== undefined ? cs.priceToCoordinate(d.price2) : null;
      const x1 = getXFromTime(d.time1);
      const x2 = d.time2 !== undefined ? getXFromTime(d.time2) : null;

      return {
        ...d,
        x1,
        y1,
        x2,
        y2,
        chartWidth: width,
        chartHeight: height,
      };
    });

    setProjectedDrawings(projected);
  }, [drawings, getXFromTime]);

  const updateOverlayRef = useRef(updateOverlay);
  updateOverlayRef.current = updateOverlay;

  // Keep projected drawings in sync with chart changes
  useEffect(() => {
    updateOverlay();
  }, [drawings, replayIndex, allCandles.length, updateOverlay]);

  // SVG Mouse handlers for drawing
  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!chartContainerRef.current || !candleSeriesRef.current || !chartRef.current) return;
    const rect = chartContainerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const cs = candleSeriesRef.current;
    const ts = chartRef.current.timeScale();
    const price = cs.coordinateToPrice(y);
    const logical = ts.coordinateToLogical(x);

    if (price === null || logical === null) return;
    const time = getTimeFromLogical(logical);

    setMousePos({ x, y, price, time });
  };

  const handleSvgMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (activeTool === 'cursor') return;
    if (e.button !== 0) return;
    if (!chartContainerRef.current || !candleSeriesRef.current || !chartRef.current) return;

    const rect = chartContainerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const cs = candleSeriesRef.current;
    const ts = chartRef.current.timeScale();
    const price = cs.coordinateToPrice(y);
    const logical = ts.coordinateToLogical(x);

    if (price === null || logical === null) return;
    const time = getTimeFromLogical(logical);

    if (activeTool === 'hline') {
      const roundedPrice = Number(price.toFixed(symbolCfg.decimals));
      const newD: ChartDrawing = {
        id: `hline-${Date.now()}`,
        type: 'hline',
        color: activeDrawingColor,
        price1: roundedPrice,
        time1: time,
        label: `Key Level: ${roundedPrice}`,
      };
      setDrawings((prev) => [...prev, newD]);
      setSelectedDrawingId(newD.id);
      setActiveTool('cursor');
    } else if (activeTool === 'box' || activeTool === 'trendline') {
      if (!activeDrawingDraft) {
        setActiveDrawingDraft({
          type: activeTool,
          price1: Number(price.toFixed(symbolCfg.decimals)),
          time1: time,
          x1: x,
          y1: y,
        });
      } else {
        const newD: ChartDrawing = {
          id: `${activeDrawingDraft.type}-${Date.now()}`,
          type: activeDrawingDraft.type,
          color: activeDrawingColor,
          price1: activeDrawingDraft.price1,
          time1: activeDrawingDraft.time1,
          price2: Number(price.toFixed(symbolCfg.decimals)),
          time2: time,
          fillOpacity: 0.15,
        };
        setDrawings((prev) => [...prev, newD]);
        setSelectedDrawingId(newD.id);
        setActiveDrawingDraft(null);
        setActiveTool('cursor');
      }
    } else if (activeTool === 'text') {
      const note = prompt('Enter on-chart annotation:', 'Key Level / Setup Zone');
      if (note) {
        const newD: ChartDrawing = {
          id: `text-${Date.now()}`,
          type: 'text',
          color: activeDrawingColor,
          price1: Number(price.toFixed(symbolCfg.decimals)),
          time1: time,
          label: note,
        };
        setDrawings((prev) => [...prev, newD]);
        setSelectedDrawingId(newD.id);
      }
      setActiveTool('cursor');
    }
  };

  // Keyboard shortcut for Escape (cancel drafting/tool) and Delete (delete selected drawing)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeDrawingDraft) {
          setActiveDrawingDraft(null);
          return;
        }
        if (activeTool !== 'cursor') {
          setActiveTool('cursor');
          return;
        }
        if (selectedDrawingId) {
          setSelectedDrawingId(null);
          return;
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
          return;
        }
        if (selectedDrawingId) {
          setDrawings((prev) => prev.filter((d) => d.id !== selectedDrawingId));
          setSelectedDrawingId(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDrawingDraft, activeTool, selectedDrawingId]);

  // Keep SL / TP input boxes synced when activePosition changes or is dragged
  useEffect(() => {
    if (activePosition) {
      setSlPriceInput(
        activePosition.slPrice > 0 ? activePosition.slPrice.toFixed(symbolCfg.decimals) : ''
      );
      setTpPriceInput(
        activePosition.tpPrice > 0 ? activePosition.tpPrice.toFixed(symbolCfg.decimals) : ''
      );
    }
  }, [activePosition?.id, activePosition?.slPrice, activePosition?.tpPrice, symbolCfg.decimals]);

  // Reset simulation clock & active trade ONLY when `symbol` changes
  useEffect(() => {
    if (prevSymbolRef.current !== symbol) {
      prevSymbolRef.current = symbol;
      simClockSecRef.current = 0;
      simPriceRef.current = 0;
      tfBarBankRef.current.clear();
      setActivePosition(null);
      setLastExitBanner(null);
      setSlPriceInput('');
      setTpPriceInput('');
    }
  }, [symbol]);

  const fetchReplayCandles = useCallback(async () => {
    setLoading(true);
    setIsPlaying(false);

    const tfSec = TF_SECONDS[timeframe] || 900;
    const anchorClock = simClockSecRef.current;
    const sessionToEpoch = activeSession?.toEpoch || 0;

    try {
      const params = new URLSearchParams({
        symbol,
        timeframe,
        count: '600',
      });
      if (anchorClock > 0) {
        params.set('anchorTime', String(anchorClock));
      }
      if (sessionToEpoch > 0) {
        params.set('toTime', String(sessionToEpoch));
      }

      const res = await fetch(`/api/mt5/candles?${params.toString()}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.candles) && data.candles.length > 10) {
        const sorted: CandleData[] = [...data.candles].sort((a, b) => a.time - b.time);

        // Record bars into multi-timeframe bank
        for (const bar of sorted) {
          const existing = tfBarBankRef.current.get(bar.time);
          if (!existing || tfSec <= existing.interval) {
            tfBarBankRef.current.set(bar.time, {
              ...bar,
              interval: tfSec,
            });
          }
        }

        setAllCandles(sorted);
        setDataSource(data.source || 'deriv');

        if (anchorClock > 0) {
          let targetIdx = -1;
          for (let i = 0; i < sorted.length; i++) {
            if (sorted[i].time <= anchorClock) {
              targetIdx = i;
            } else {
              break;
            }
          }
          if (targetIdx < 0) {
            targetIdx = 0;
            const fallbackBar = sorted[0];
            if (fallbackBar) {
              simClockSecRef.current = fallbackBar.time + tfSec;
              simPriceRef.current = fallbackBar.close;
            }
          }
          setReplayIndex(targetIdx);
        } else {
          const initialIdx = Math.max(25, Math.floor(sorted.length * 0.65));
          const initialBar = sorted[initialIdx];
          if (initialBar) {
            simClockSecRef.current = initialBar.time + tfSec;
            simPriceRef.current = initialBar.close;
          }
          setReplayIndex(initialIdx);
        }
      }
    } catch (err) {
      console.error('Failed to load replay candles:', err);
    } finally {
      setLoading(false);
    }
  }, [symbol, timeframe, activeSession?.toEpoch]);

  useEffect(() => {
    if (isLiveMode) return;
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    fetchReplayCandles();
  }, [fetchReplayCandles, isLiveMode]);

  // Compute visible candles up to replayIndex
  const visibleCandles: CandleData[] = useMemo(() => {
    if (!allCandles.length) return [];
    const tfSec = TF_SECONDS[timeframe] || 900;
    const clampedIdx = Math.min(Math.max(0, replayIndex), allCandles.length - 1);
    const slice = allCandles.slice(0, clampedIdx + 1).map((c) => ({ ...c }));
    const lastBar = slice[slice.length - 1];
    const simClock = simClockSecRef.current;

    if (lastBar && simClock > lastBar.time && simClock < lastBar.time + tfSec) {
      const subBars: { time: number; open: number; high: number; low: number; close: number; volume: number }[] = [];
      tfBarBankRef.current.forEach((b) => {
        if (b.interval < tfSec && b.time >= lastBar.time && b.time + b.interval <= simClock) {
          subBars.push(b);
        }
      });

      if (subBars.length > 0) {
        subBars.sort((a, b) => a.time - b.time);
        const open = subBars[0].open;
        const close = simPriceRef.current > 0 ? simPriceRef.current : subBars[subBars.length - 1].close;
        let high = Math.max(open, close);
        let low = Math.min(open, close);
        let vol = 0;
        for (const sb of subBars) {
          if (sb.high > high) high = sb.high;
          if (sb.low < low) low = sb.low;
          vol += sb.volume;
        }
        lastBar.open = open;
        lastBar.high = high;
        lastBar.low = low;
        lastBar.close = close;
        lastBar.volume = vol || lastBar.volume;
      } else if (simPriceRef.current > 0) {
        lastBar.close = simPriceRef.current;
        lastBar.high = Math.max(lastBar.open, lastBar.close);
        lastBar.low = Math.min(lastBar.open, lastBar.close);
      }
    }

    return slice;
  }, [allCandles, replayIndex, timeframe]);

  const currentBar: CandleData | null = useMemo(() => {
    if (isLiveMode && liveBar) return liveBar;
    if (!visibleCandles.length) return null;
    return visibleCandles[visibleCandles.length - 1] || null;
  }, [isLiveMode, liveBar, visibleCandles]);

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
      setSlPriceInput('');
      setTpPriceInput('');
      setClosedTrades((prev) => [closed, ...prev]);
      setLastExitBanner(closed);
    },
    []
  );

  const stepForwardOneBar = useCallback(() => {
    const tfSec = TF_SECONDS[timeframe] || 900;
    setReplayIndex((prevIdx) => {
      const candles = allCandlesRef.current;
      if (!candles.length) return prevIdx;

      const curBar = candles[prevIdx];
      if (curBar && simClockSecRef.current < curBar.time + tfSec) {
        simClockSecRef.current = curBar.time + tfSec;
        simPriceRef.current = curBar.close;
        const pos = activePositionRef.current;
        if (pos) {
          if (pos.type === 'BUY') {
            if (pos.slPrice > 0 && curBar.low <= pos.slPrice) {
              const isBe = Math.abs(pos.slPrice - pos.entryPrice) <= 1 / Math.pow(10, symbolCfg.decimals);
              setTimeout(() => closePositionAt(pos, pos.slPrice, curBar.time, isBe ? 'BE' : 'SL'), 0);
            } else if (pos.tpPrice > 0 && curBar.high >= pos.tpPrice) {
              setTimeout(() => closePositionAt(pos, pos.tpPrice, curBar.time, 'TP'), 0);
            }
          } else {
            if (pos.slPrice > 0 && curBar.high >= pos.slPrice) {
              const isBe = Math.abs(pos.slPrice - pos.entryPrice) <= 1 / Math.pow(10, symbolCfg.decimals);
              setTimeout(() => closePositionAt(pos, pos.slPrice, curBar.time, isBe ? 'BE' : 'SL'), 0);
            } else if (pos.tpPrice > 0 && curBar.low <= pos.tpPrice) {
              setTimeout(() => closePositionAt(pos, pos.tpPrice, curBar.time, 'TP'), 0);
            }
          }
        }
        return prevIdx;
      }

      if (prevIdx >= candles.length - 1) {
        setIsPlaying(false);
        return prevIdx;
      }

      const nextIdx = prevIdx + 1;
      const nextBar = candles[nextIdx];
      if (nextBar) {
        simClockSecRef.current = nextBar.time + tfSec;
        simPriceRef.current = nextBar.close;
      }

      const pos = activePositionRef.current;
      if (pos && nextBar) {
        if (pos.type === 'BUY') {
          if (pos.slPrice > 0 && nextBar.low <= pos.slPrice) {
            const isBe = Math.abs(pos.slPrice - pos.entryPrice) <= 1 / Math.pow(10, symbolCfg.decimals);
            setTimeout(() => closePositionAt(pos, pos.slPrice, nextBar.time, isBe ? 'BE' : 'SL'), 0);
          } else if (pos.tpPrice > 0 && nextBar.high >= pos.tpPrice) {
            setTimeout(() => closePositionAt(pos, pos.tpPrice, nextBar.time, 'TP'), 0);
          }
        } else {
          if (pos.slPrice > 0 && nextBar.high >= pos.slPrice) {
            const isBe = Math.abs(pos.slPrice - pos.entryPrice) <= 1 / Math.pow(10, symbolCfg.decimals);
            setTimeout(() => closePositionAt(pos, pos.slPrice, nextBar.time, isBe ? 'BE' : 'SL'), 0);
          } else if (pos.tpPrice > 0 && nextBar.low <= pos.tpPrice) {
            setTimeout(() => closePositionAt(pos, pos.tpPrice, nextBar.time, 'TP'), 0);
          }
        }
      }

      return nextIdx;
    });
  }, [closePositionAt, timeframe, symbolCfg.decimals]);

  const stepBackwardOneBar = useCallback(() => {
    const tfSec = TF_SECONDS[timeframe] || 900;
    setIsPlaying(false);
    if (isLiveModeRef.current) {
      skipNextFetchRef.current = true;
      const snapshot = [...allCandlesRef.current];
      setAllCandles(snapshot);
      setLiveBar(null);
      setIsLiveMode(false);
      setLiveStatus('disconnected');
    }
    setReplayIndex((prev) => {
      const next = Math.max(10, prev - 1);
      const bar = allCandlesRef.current[next];
      if (bar) {
        simClockSecRef.current = bar.time + tfSec;
        simPriceRef.current = bar.close;
      }
      return next;
    });
  }, [timeframe]);

  // Direct Browser -> Deriv Live WebSocket Stream (`subscribe: 1`)
  useEffect(() => {
    if (!isLiveMode) {
      setLiveStatus('disconnected');
      setLiveBar(null);
      return;
    }

    setIsPlaying(false);
    setLoading(true);
    setLiveTickCount(0);
    const tfSec = TF_SECONDS[timeframe] || 900;

    const unsubscribe = subscribeDerivCandles({
      symbol,
      timeframe,
      count: 600,
      onStatusChange: (st) => {
        setLiveStatus(st);
      },
      onHistory: (candles) => {
        setLoading(false);
        setDataSource('deriv-live');
        for (const bar of candles) {
          const existing = tfBarBankRef.current.get(bar.time);
          if (!existing || tfSec <= existing.interval) {
            tfBarBankRef.current.set(bar.time, { ...bar, interval: tfSec });
          }
        }
        const lastIdx = Math.max(0, candles.length - 1);
        const last = candles[lastIdx] || null;
        if (last) {
          simClockSecRef.current = last.time + tfSec;
          simPriceRef.current = last.close;
        }
        allCandlesRef.current = candles;
        setAllCandles(candles);
        setReplayIndex(lastIdx);
        setLiveBar(last);
      },
      onTick: (tick) => {
        simClockSecRef.current = tick.time + tfSec;
        simPriceRef.current = tick.close;
        tfBarBankRef.current.set(tick.time, { ...tick, interval: tfSec });

        // Update allCandlesRef in place; only trigger full array state update when a new candle opens
        const arr = allCandlesRef.current;
        if (arr.length > 0) {
          const lastIdx = arr.length - 1;
          if (arr[lastIdx].time === tick.time) {
            arr[lastIdx] = tick;
          } else if (tick.time > arr[lastIdx].time) {
            const nextArr = [...arr, tick];
            allCandlesRef.current = nextArr;
            setAllCandles(nextArr);
            setReplayIndex(nextArr.length - 1);
          }
        }

        // Fast-path 60fps in-place Lightweight Charts update
        if (candleSeriesRef.current && volumeSeriesRef.current) {
          candleSeriesRef.current.update({
            time: tick.time as Time,
            open: tick.open,
            high: tick.high,
            low: tick.low,
            close: tick.close,
          });
          const t = themeRef.current;
          volumeSeriesRef.current.update({
            time: tick.time as Time,
            value: tick.volume,
            color:
              tick.close >= tick.open
                ? t.id === 'daylight'
                  ? 'rgba(21, 128, 61, 0.16)'
                  : 'rgba(8, 153, 129, 0.16)'
                : t.id === 'daylight'
                ? 'rgba(185, 28, 28, 0.16)'
                : 'rgba(242, 54, 69, 0.16)',
          });
        }

        setLiveBar(tick);
        setLiveTickCount((c) => c + 1);

        // Evaluate live SL / TP triggers on active simulated position
        const pos = activePositionRef.current;
        if (pos && pos.symbol === symbol) {
          if (pos.type === 'BUY') {
            if (pos.slPrice > 0 && tick.low <= pos.slPrice) {
              const isBe =
                Math.abs(pos.slPrice - pos.entryPrice) <= 1 / Math.pow(10, symbolCfg.decimals);
              closePositionAt(pos, pos.slPrice, tick.time, isBe ? 'BE' : 'SL');
            } else if (pos.tpPrice > 0 && tick.high >= pos.tpPrice) {
              closePositionAt(pos, pos.tpPrice, tick.time, 'TP');
            }
          } else {
            if (pos.slPrice > 0 && tick.high >= pos.slPrice) {
              const isBe =
                Math.abs(pos.slPrice - pos.entryPrice) <= 1 / Math.pow(10, symbolCfg.decimals);
              closePositionAt(pos, pos.slPrice, tick.time, isBe ? 'BE' : 'SL');
            } else if (pos.tpPrice > 0 && tick.low <= pos.tpPrice) {
              closePositionAt(pos, pos.tpPrice, tick.time, 'TP');
            }
          }
        }
      },
    });

    return () => {
      unsubscribe();
    };
  }, [isLiveMode, symbol, timeframe, symbolCfg.decimals, closePositionAt]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      stepForwardOneBar();
    }, speedMs);
    return () => clearInterval(timer);
  }, [isPlaying, speedMs, stepForwardOneBar]);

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

  // Recompute Y pixel coordinates for Entry / SL / TP lines
  const syncLineCoordinates = useCallback(() => {
    const cs = candleSeriesRef.current;
    if (!cs) {
      setLineCoordinates({ entryY: null, slY: null, tpY: null });
      return;
    }

    const pos = activePositionRef.current;
    if (pos && pos.symbol === symbol) {
      const entryY = cs.priceToCoordinate(pos.entryPrice);
      const slY = pos.slPrice > 0 ? cs.priceToCoordinate(pos.slPrice) : null;
      const tpY = pos.tpPrice > 0 ? cs.priceToCoordinate(pos.tpPrice) : null;
      setLineCoordinates({
        entryY: entryY ?? null,
        slY: slY ?? null,
        tpY: tpY ?? null,
      });
    } else {
      const draftSl = parseFloat(slPriceInput);
      const draftTp = parseFloat(tpPriceInput);
      setLineCoordinates({
        entryY: null,
        slY: !isNaN(draftSl) && draftSl > 0 ? cs.priceToCoordinate(draftSl) ?? null : null,
        tpY: !isNaN(draftTp) && draftTp > 0 ? cs.priceToCoordinate(draftTp) ?? null : null,
      });
    }
  }, [symbol, slPriceInput, tpPriceInput]);

  const hasCandles = allCandles.length > 0;

  // Initialize Lightweight Chart ONCE per dataset/symbol
  useEffect(() => {
    if (!chartContainerRef.current || !hasCandles || activeStudioTab !== 'chart') return;

    const { decimals } = getSymbolConfig(symbol);
    const t = themeRef.current;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: t.bg },
        textColor: t.muted,
        fontSize: 11,
        fontFamily: 'var(--font-plex-mono), monospace',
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
          style: 2,
          labelBackgroundColor: t.accent,
        },
        horzLine: {
          color: t.muted,
          width: 1,
          style: 2,
          labelBackgroundColor: t.accent,
        },
      },
      rightPriceScale: {
        borderColor: t.border,
        autoScale: true,
        scaleMargins: {
          top: 0.08,
          bottom: 0.14,
        },
      },
      timeScale: {
        borderColor: t.border,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        barSpacing: 9,
      },
      width: chartContainerRef.current.clientWidth,
      height: chartContainerRef.current.clientHeight || 560,
    });

    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: t.bull,
      downColor: t.bear,
      borderVisible: false,
      wickUpColor: t.bull,
      wickDownColor: t.bear,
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
      color: t.accent,
      lineWidth: 2,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    execLineSeriesRef.current = execLineSeries;

    markersPluginRef.current = createSeriesMarkers(candleSeries, []);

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
        const tfSec = TF_SECONDS[timeframe] || 900;
        const bar = candles[foundIdx];
        if (bar) {
          simClockSecRef.current = bar.time + tfSec;
          simPriceRef.current = bar.close;
        }
        if (isLiveModeRef.current) {
          skipNextFetchRef.current = true;
          setAllCandles([...candles]);
          setLiveBar(null);
          setIsLiveMode(false);
          setLiveStatus('disconnected');
        }
        setIsPlaying(false);
        setReplayIndex(foundIdx);
        setIsCutMode(false);
      }
    });

    chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      syncLineCoordinates();
      updateOverlayRef.current();
    });
    chart.timeScale().subscribeVisibleTimeRangeChange(() => {
      updateOverlayRef.current();
    });

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
          height: chartContainerRef.current.clientHeight || 560,
        });
        syncLineCoordinates();
        updateOverlayRef.current();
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
  }, [hasCandles, symbol, activeStudioTab]);

  // Dynamically apply theme colors
  useEffect(() => {
    if (!chartRef.current || !candleSeriesRef.current) return;
    chartRef.current.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: theme.bg },
        textColor: theme.muted,
      },
      grid: {
        vertLines: { color: theme.grid },
        horzLines: { color: theme.grid },
      },
      rightPriceScale: {
        borderColor: theme.border,
      },
      timeScale: {
        borderColor: theme.border,
      },
    });
    candleSeriesRef.current.applyOptions({
      upColor: theme.bull,
      downColor: theme.bear,
      wickUpColor: theme.bull,
      wickDownColor: theme.bear,
    });
  }, [theme]);

  // Update visible bars in-place whenever visibleCandles changes
  useEffect(() => {
    if (!candleSeriesRef.current || !volumeSeriesRef.current || visibleCandles.length === 0 || activeStudioTab !== 'chart') return;

    candleSeriesRef.current.setData(
      visibleCandles.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    volumeSeriesRef.current.setData(
      visibleCandles.map((c) => ({
        time: c.time as Time,
        value: c.volume,
        color:
          c.close >= c.open
            ? theme.id === 'daylight'
              ? 'rgba(21, 128, 61, 0.16)'
              : 'rgba(8, 153, 129, 0.16)'
            : theme.id === 'daylight'
            ? 'rgba(185, 28, 28, 0.16)'
            : 'rgba(242, 54, 69, 0.16)',
      }))
    );

    syncLineCoordinates();
  }, [visibleCandles, theme, syncLineCoordinates, activeStudioTab]);

  // Render price lines and execution markers
  useEffect(() => {
    const candleSeries = candleSeriesRef.current;
    if (!candleSeries || activeStudioTab !== 'chart') return;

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
        color: '#2962FF',
        lineWidth: 2,
        lineStyle: 0,
        axisLabelVisible: true,
        title: `${activePosition.type} ${activePosition.lots.toFixed(2)}L @ ${activePosition.entryPrice.toFixed(decimals)}`,
      });
      priceLinesRef.current.push(entryLine);

      if (activePosition.slPrice > 0) {
        const slPnl = calcProfitUsd(
          activePosition.symbol,
          activePosition.type,
          activePosition.entryPrice,
          activePosition.slPrice,
          activePosition.lots
        );
        const slLine = candleSeries.createPriceLine({
          price: activePosition.slPrice,
          color: theme.bear,
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: `↕ SL ${activePosition.slPrice.toFixed(decimals)} (${slPnl >= 0 ? '+' : '-'}$${Math.abs(slPnl).toFixed(2)})`,
        });
        priceLinesRef.current.push(slLine);
      }

      if (activePosition.tpPrice > 0) {
        const tpPnl = calcProfitUsd(
          activePosition.symbol,
          activePosition.type,
          activePosition.entryPrice,
          activePosition.tpPrice,
          activePosition.lots
        );
        const tpR = calcRMultiple(
          activePosition.type,
          activePosition.entryPrice,
          activePosition.tpPrice,
          activePosition.slPrice
        );
        const tpLine = candleSeries.createPriceLine({
          price: activePosition.tpPrice,
          color: theme.bull,
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: `↕ TP ${activePosition.tpPrice.toFixed(decimals)} (+$${Math.abs(tpPnl).toFixed(2)}${tpR > 0 ? ` · ${tpR}R` : ''})`,
        });
        priceLinesRef.current.push(tpLine);
      }
    } else {
      const draftSl = parseFloat(slPriceInput);
      const draftTp = parseFloat(tpPriceInput);
      if (!isNaN(draftSl) && draftSl > 0) {
        const slLine = candleSeries.createPriceLine({
          price: draftSl,
          color: theme.bear,
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: `↕ Draft SL ${draftSl.toFixed(decimals)}`,
        });
        priceLinesRef.current.push(slLine);
      }
      if (!isNaN(draftTp) && draftTp > 0) {
        const tpLine = candleSeries.createPriceLine({
          price: draftTp,
          color: theme.bull,
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: `↕ Draft TP ${draftTp.toFixed(decimals)}`,
        });
        priceLinesRef.current.push(tpLine);
      }
    }

    if (markersPluginRef.current && visibleCandles.length > 0) {
      const currentCutTime = visibleCandles[visibleCandles.length - 1]?.time || 0;
      const tfSec = TF_SECONDS[timeframe] || 900;
      const snapToTfBar = (ts: number) => Math.floor(ts / tfSec) * tfSec;

      const markers: Array<{
        time: Time;
        position: 'aboveBar' | 'belowBar' | 'inBar';
        color: string;
        shape: 'arrowUp' | 'arrowDown' | 'circle' | 'square';
        text: string;
      }> = [];

      if (activePosition && activePosition.symbol === symbol) {
        const entryBarTs = snapToTfBar(activePosition.entryTime);
        if (entryBarTs <= currentCutTime) {
          markers.push({
            time: entryBarTs as Time,
            position: activePosition.type === 'BUY' ? 'belowBar' : 'aboveBar',
            color: activePosition.type === 'BUY' ? theme.bull : theme.bear,
            shape: activePosition.type === 'BUY' ? 'arrowUp' : 'arrowDown',
            text: `${activePosition.type}`,
          });
        }
      }

      closedTrades
        .filter((t) => t.symbol === symbol)
        .forEach((t) => {
          const entryBarTs = snapToTfBar(t.entryBarTime);
          const closeBarTs = snapToTfBar(t.closeBarTime);
          if (entryBarTs <= currentCutTime) {
            markers.push({
              time: entryBarTs as Time,
              position: t.type === 'BUY' ? 'belowBar' : 'aboveBar',
              color: t.type === 'BUY' ? theme.bull : theme.bear,
              shape: t.type === 'BUY' ? 'arrowUp' : 'arrowDown',
              text: `${t.type}`,
            });
          }
          if (closeBarTs <= currentCutTime) {
            markers.push({
              time: closeBarTs as Time,
              position: t.netProfit >= 0 ? 'aboveBar' : 'belowBar',
              color: t.netProfit >= 0 ? theme.bull : theme.bear,
              shape: 'circle',
              text: `${t.exitReason} (${t.rMultiple >= 0 ? '+' : ''}${t.rMultiple}R)`,
            });
          }
        });

      markers.sort((a, b) => (a.time as number) - (b.time as number));
      markersPluginRef.current.setMarkers(markers);
    }

    syncLineCoordinates();
  }, [
    activePosition,
    slPriceInput,
    tpPriceInput,
    closedTrades,
    symbol,
    timeframe,
    visibleCandles,
    theme,
    syncLineCoordinates,
    activeStudioTab,
  ]);

  // Interactive MT5-Style Mouse Dragging of SL / TP / Entry Lines on Chart
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container || activeStudioTab !== 'chart') return;

    const HIT_THRESHOLD_PX = 9;

    const getMouseY = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      return e.clientY - rect.top;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const cs = candleSeriesRef.current;
      if (!cs) return;

      const y = getMouseY(e);

      if (draggingLine) {
        const rawPrice = cs.coordinateToPrice(y);
        if (rawPrice === null) return;
        const rounded = Number(rawPrice.toFixed(symbolCfg.decimals));
        if (rounded <= 0) return;

        const pos = activePositionRef.current;
        if (pos && pos.symbol === symbol) {
          if (draggingLine === 'SL') {
            setActivePosition((prev) => (prev ? { ...prev, slPrice: rounded } : prev));
            setSlPriceInput(rounded.toFixed(symbolCfg.decimals));
          } else if (draggingLine === 'TP') {
            setActivePosition((prev) => (prev ? { ...prev, tpPrice: rounded } : prev));
            setTpPriceInput(rounded.toFixed(symbolCfg.decimals));
          }
        } else {
          if (draggingLine === 'SL') {
            setSlPriceInput(rounded.toFixed(symbolCfg.decimals));
          } else if (draggingLine === 'TP') {
            setTpPriceInput(rounded.toFixed(symbolCfg.decimals));
          }
        }
        return;
      }

      // Hover hit-testing when not dragging
      const pos = activePositionRef.current;
      if (pos && pos.symbol === symbol) {
        const slY = pos.slPrice > 0 ? cs.priceToCoordinate(pos.slPrice) : null;
        const tpY = pos.tpPrice > 0 ? cs.priceToCoordinate(pos.tpPrice) : null;
        const entryY = cs.priceToCoordinate(pos.entryPrice);

        if (slY !== null && Math.abs(y - slY) <= HIT_THRESHOLD_PX) {
          setHoveringLine('SL');
          return;
        }
        if (tpY !== null && Math.abs(y - tpY) <= HIT_THRESHOLD_PX) {
          setHoveringLine('TP');
          return;
        }
        if (entryY !== null && Math.abs(y - entryY) <= HIT_THRESHOLD_PX) {
          setHoveringLine('ENTRY');
          return;
        }
      } else {
        const draftSl = parseFloat(slPriceInput);
        const draftTp = parseFloat(tpPriceInput);
        const slY = !isNaN(draftSl) && draftSl > 0 ? cs.priceToCoordinate(draftSl) : null;
        const tpY = !isNaN(draftTp) && draftTp > 0 ? cs.priceToCoordinate(draftTp) : null;
        if (slY !== null && Math.abs(y - slY) <= HIT_THRESHOLD_PX) {
          setHoveringLine('SL');
          return;
        }
        if (tpY !== null && Math.abs(y - tpY) <= HIT_THRESHOLD_PX) {
          setHoveringLine('TP');
          return;
        }
      }

      setHoveringLine(null);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || isCutModeRef.current) return;
      const cs = candleSeriesRef.current;
      if (!cs) return;

      const y = getMouseY(e);
      const pos = activePositionRef.current;

      if (pos && pos.symbol === symbol) {
        const slY = pos.slPrice > 0 ? cs.priceToCoordinate(pos.slPrice) : null;
        const tpY = pos.tpPrice > 0 ? cs.priceToCoordinate(pos.tpPrice) : null;
        const entryY = cs.priceToCoordinate(pos.entryPrice);

        if (slY !== null && Math.abs(y - slY) <= HIT_THRESHOLD_PX) {
          e.preventDefault();
          chartRef.current?.applyOptions({ handleScroll: false, handleScale: false });
          setDraggingLine('SL');
          return;
        }
        if (tpY !== null && Math.abs(y - tpY) <= HIT_THRESHOLD_PX) {
          e.preventDefault();
          chartRef.current?.applyOptions({ handleScroll: false, handleScale: false });
          setDraggingLine('TP');
          return;
        }
        if (entryY !== null && Math.abs(y - entryY) <= HIT_THRESHOLD_PX) {
          e.preventDefault();
          chartRef.current?.applyOptions({ handleScroll: false, handleScale: false });
          if (pos.slPrice <= 0) {
            setDraggingLine('SL');
          } else {
            setDraggingLine('TP');
          }
          return;
        }
      } else {
        const draftSl = parseFloat(slPriceInput);
        const draftTp = parseFloat(tpPriceInput);
        const slY = !isNaN(draftSl) && draftSl > 0 ? cs.priceToCoordinate(draftSl) : null;
        const tpY = !isNaN(draftTp) && draftTp > 0 ? cs.priceToCoordinate(draftTp) : null;

        if (slY !== null && Math.abs(y - slY) <= HIT_THRESHOLD_PX) {
          e.preventDefault();
          chartRef.current?.applyOptions({ handleScroll: false, handleScale: false });
          setDraggingLine('SL');
          return;
        }
        if (tpY !== null && Math.abs(y - tpY) <= HIT_THRESHOLD_PX) {
          e.preventDefault();
          chartRef.current?.applyOptions({ handleScroll: false, handleScale: false });
          setDraggingLine('TP');
          return;
        }
      }
    };

    const handleMouseUp = () => {
      if (draggingLine) {
        setDraggingLine(null);
        chartRef.current?.applyOptions({ handleScroll: true, handleScale: true });
      }
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingLine, symbol, symbolCfg.decimals, slPriceInput, tpPriceInput, activeStudioTab]);

  const handleSlInputChange = (val: string) => {
    setSlPriceInput(val);
    if (activePosition) {
      const parsed = parseFloat(val);
      setActivePosition({
        ...activePosition,
        slPrice: !isNaN(parsed) && parsed > 0 ? Number(parsed.toFixed(symbolCfg.decimals)) : 0,
      });
    }
  };

  const handleTpInputChange = (val: string) => {
    setTpPriceInput(val);
    if (activePosition) {
      const parsed = parseFloat(val);
      setActivePosition({
        ...activePosition,
        tpPrice: !isNaN(parsed) && parsed > 0 ? Number(parsed.toFixed(symbolCfg.decimals)) : 0,
      });
    }
  };

  const handleAutoPopulateSlTp = (side?: 'BUY' | 'SELL') => {
    const refPrice = activePosition ? activePosition.entryPrice : currentBar?.close;
    if (!refPrice) return;
    const targetSide = side || activePosition?.type || 'BUY';
    const sl =
      targetSide === 'BUY'
        ? Number((refPrice - symbolCfg.defaultSlDist).toFixed(symbolCfg.decimals))
        : Number((refPrice + symbolCfg.defaultSlDist).toFixed(symbolCfg.decimals));
    const tp =
      targetSide === 'BUY'
        ? Number((refPrice + symbolCfg.defaultTpDist).toFixed(symbolCfg.decimals))
        : Number((refPrice - symbolCfg.defaultTpDist).toFixed(symbolCfg.decimals));

    setSlPriceInput(sl.toFixed(symbolCfg.decimals));
    setTpPriceInput(tp.toFixed(symbolCfg.decimals));

    if (activePosition) {
      setActivePosition({
        ...activePosition,
        slPrice: sl,
        tpPrice: tp,
      });
    }
  };

  const handlePlaceOrder = (type: 'BUY' | 'SELL') => {
    if (!currentBar) return;
    const parsedLots = Math.max(0.01, parseFloat(lots) || 1.0);
    const entry = currentBar.close;

    const typedSl = parseFloat(slPriceInput);
    const typedTp = parseFloat(tpPriceInput);

    const validTypedSl =
      !isNaN(typedSl) &&
      typedSl > 0 &&
      ((type === 'BUY' && typedSl < entry) || (type === 'SELL' && typedSl > entry));
    const validTypedTp =
      !isNaN(typedTp) &&
      typedTp > 0 &&
      ((type === 'BUY' && typedTp > entry) || (type === 'SELL' && typedTp < entry));

    const sl = validTypedSl
      ? Number(typedSl.toFixed(symbolCfg.decimals))
      : type === 'BUY'
      ? Number((entry - symbolCfg.defaultSlDist).toFixed(symbolCfg.decimals))
      : Number((entry + symbolCfg.defaultSlDist).toFixed(symbolCfg.decimals));

    const tp = validTypedTp
      ? Number(typedTp.toFixed(symbolCfg.decimals))
      : type === 'BUY'
      ? Number((entry + symbolCfg.defaultTpDist).toFixed(symbolCfg.decimals))
      : Number((entry - symbolCfg.defaultTpDist).toFixed(symbolCfg.decimals));

    setLastExitBanner(null);
    setSlPriceInput(sl.toFixed(symbolCfg.decimals));
    setTpPriceInput(tp.toFixed(symbolCfg.decimals));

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
    setSlPriceInput(activePosition.entryPrice.toFixed(symbolCfg.decimals));
  };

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

  // Account Metrics like a normal account
  const accountMetrics = useMemo(() => {
    const deposit = activeSession?.initialDeposit || 10000;
    const totalTrades = closedTrades.length;
    const wins = closedTrades.filter((t) => t.netProfit > 0);
    const losses = closedTrades.filter((t) => t.netProfit < 0);
    const winCount = wins.length;
    const lossCount = losses.length;
    const winRate = totalTrades > 0 ? ((winCount / totalTrades) * 100).toFixed(1) : '0.0';

    const netRealized = closedTrades.reduce((sum, t) => sum + t.netProfit, 0);
    const currentEquity = deposit + netRealized + (floatingStats?.pnl || 0);
    const returnPct = ((currentEquity - deposit) / deposit) * 100;

    const grossProfit = wins.reduce((s, t) => s + t.netProfit, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.netProfit, 0));
    const profitFactor = grossLoss > 0 ? (grossProfit / grossLoss).toFixed(2) : grossProfit > 0 ? '∞' : '0.00';

    const avgWin = winCount > 0 ? grossProfit / winCount : 0;
    const avgLoss = lossCount > 0 ? grossLoss / lossCount : 0;
    const winPctNum = parseFloat(winRate) / 100;
    const lossPctNum = 1 - winPctNum;
    const expectancy = winPctNum * avgWin - lossPctNum * avgLoss;

    // Max Drawdown calculation along cumulative equity points
    let peak = deposit;
    let maxDdUsd = 0;
    let maxDdPip = 0;
    let runEq = deposit;
    for (let i = closedTrades.length - 1; i >= 0; i--) {
      runEq += closedTrades[i].netProfit;
      if (runEq > peak) peak = runEq;
      const dd = peak - runEq;
      if (dd > maxDdUsd) {
        maxDdUsd = dd;
        maxDdPip = (dd / peak) * 100;
      }
    }

    return {
      deposit,
      currentEquity,
      netRealized,
      returnPct,
      winRate,
      winCount,
      lossCount,
      totalTrades,
      profitFactor,
      grossProfit,
      grossLoss,
      avgWin,
      avgLoss,
      expectancy,
      maxDdUsd,
      maxDdPip,
    };
  }, [activeSession?.initialDeposit, closedTrades, floatingStats?.pnl]);

  // Equity Curve Points for the session
  const equityPoints = useMemo(() => {
    const deposit = activeSession?.initialDeposit || 10000;
    const sortedChrono = [...closedTrades].reverse(); // from earliest to latest
    const pts = [{ index: 0, time: 'Start', equity: deposit, pnl: 0, trade: null as ClosedReplayTrade | null }];

    let eq = deposit;
    sortedChrono.forEach((tr, i) => {
      eq += tr.netProfit;
      pts.push({
        index: i + 1,
        time: tr.closeTime.slice(0, 16).replace('T', ' '),
        equity: Number(eq.toFixed(2)),
        pnl: tr.netProfit,
        trade: tr,
      });
    });
    return pts;
  }, [activeSession?.initialDeposit, closedTrades]);

  // Calendar Data Matrix (Daily Return Matrix & Weekly Totals for Session)
  const calendarData = useMemo(() => {
    // Determine the base reference month
    // Priority: replay clock month, or latest trade month, or session/client date
    let refDate = new Date(`${newSessTo || '2026-12-25'}T00:00:00Z`);
    if (simClockSecRef.current > 0) {
      refDate = new Date(simClockSecRef.current * 1000);
    } else if (closedTrades.length > 0) {
      refDate = new Date(closedTrades[0].closeTime);
    } else if (activeSession?.fromTime) {
      refDate = new Date(`${activeSession.fromTime}T00:00:00Z`);
    }

    const targetDate = new Date(refDate.getFullYear(), refDate.getMonth() + calendarMonthOffset, 1);
    const year = targetDate.getFullYear();
    const month = targetDate.getMonth();
    const monthLabel = targetDate.toLocaleString('default', { month: 'long', year: 'numeric' });
    const shortMonth = targetDate.toLocaleString('default', { month: 'short' });

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayIdx = new Date(year, month, 1).getDay();

    const mStr = String(month + 1).padStart(2, '0');

    // Group session trades by date (YYYY-MM-DD)
    const dayMap: Record<string, { pnl: number; count: number; wins: number; trades: ClosedReplayTrade[] }> = {};
    closedTrades.forEach((tr) => {
      const dateStr = tr.closeTime.slice(0, 10);
      if (!dayMap[dateStr]) {
        dayMap[dateStr] = { pnl: 0, count: 0, wins: 0, trades: [] };
      }
      dayMap[dateStr].pnl += tr.netProfit;
      dayMap[dateStr].count += 1;
      if (tr.netProfit > 0) dayMap[dateStr].wins += 1;
      dayMap[dateStr].trades.push(tr);
    });

    type CalendarDayCell = {
      dateStr: string | null;
      dayNum: number | null;
      pnl: number;
      count: number;
      wins: number;
      trades: ClosedReplayTrade[];
    };

    const cells: CalendarDayCell[] = [];

    // Leading empty slots
    for (let i = 0; i < firstDayIdx; i++) {
      cells.push({ dateStr: null, dayNum: null, pnl: 0, count: 0, wins: 0, trades: [] });
    }

    let monthPnl = 0;
    let monthCount = 0;
    let greenDays = 0;
    let redDays = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dStr = String(d).padStart(2, '0');
      const dateStr = `${year}-${mStr}-${dStr}`;
      const info = dayMap[dateStr] || { pnl: 0, count: 0, wins: 0, trades: [] };
      const roundedPnl = Number(info.pnl.toFixed(2));
      if (info.count > 0) {
        monthPnl += roundedPnl;
        monthCount += info.count;
        if (roundedPnl >= 0) greenDays += 1;
        else redDays += 1;
      }
      cells.push({
        dateStr,
        dayNum: d,
        pnl: roundedPnl,
        count: info.count,
        wins: info.wins,
        trades: info.trades,
      });
    }

    // Trailing empty slots to complete 7-day grid
    while (cells.length % 7 !== 0) {
      cells.push({ dateStr: null, dayNum: null, pnl: 0, count: 0, wins: 0, trades: [] });
    }

    const weeks: Array<{
      weekId: string;
      weekNum: number;
      rangeLabel: string;
      days: CalendarDayCell[];
      pnl: number;
      count: number;
      wins: number;
      trades: ClosedReplayTrade[];
    }> = [];

    for (let i = 0; i < cells.length; i += 7) {
      const slice = cells.slice(i, i + 7);
      const validDays = slice.filter((c) => c.dayNum !== null);
      const firstD = validDays[0]?.dayNum ?? 1;
      const lastD = validDays[validDays.length - 1]?.dayNum ?? firstD;
      const weekNum = Math.floor(i / 7) + 1;
      const weekId = `${year}-${mStr}-W${weekNum}`;
      const rangeLabel = `${shortMonth} ${firstD} – ${shortMonth} ${lastD}`;
      const wPnl = Number(slice.reduce((s, c) => s + c.pnl, 0).toFixed(2));
      const wCount = slice.reduce((s, c) => s + c.count, 0);
      const wWins = slice.reduce((s, c) => s + c.wins, 0);
      const wTrades = slice.flatMap((c) => c.trades);

      weeks.push({
        weekId,
        weekNum,
        rangeLabel,
        days: slice,
        pnl: wPnl,
        count: wCount,
        wins: wWins,
        trades: wTrades,
      });
    }

    return {
      monthLabel,
      cells,
      weeks,
      monthPnl: Number(monthPnl.toFixed(2)),
      monthCount,
      greenDays,
      redDays,
    };
  }, [closedTrades, calendarMonthOffset, activeSession?.fromTime]);

  const selectedDateTrades = useMemo(() => {
    if (!selectedCalendarDate) return [];
    return closedTrades.filter((t) => t.closeTime.slice(0, 10) === selectedCalendarDate);
  }, [closedTrades, selectedCalendarDate]);

  // Real-time floating P&L and R-multiple for active position
  const floatingPnl = useMemo(() => {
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
    return {
      pnl,
      rMult,
      isPositive: pnl >= 0,
    };
  }, [activePosition, currentBar]);

  return (
    <div
      className="flex-1 flex flex-col min-h-0 overflow-hidden"
      style={{ backgroundColor: theme.bg, color: theme.text }}
    >
      {/* =================================================================== */}
      {/* UNIFIED SINGLE COMPACT TOP BAR: SANDBOX VS ACTIVE SESSION MODES    */}
      {/* =================================================================== */}
      <div
        className="h-10 px-3 border-b flex items-center justify-between gap-3 text-xs shrink-0 select-none overflow-hidden"
        style={{ backgroundColor: theme.panel, borderColor: theme.border }}
      >
        {/* Left: Mode Badge & Navigation Tabs */}
        <div className="flex items-center gap-2.5 shrink-0">
          {!activeSession ? (
            /* SANDBOX PRACTICE MODE BADGE */
            <div className="flex items-center gap-1.5">
              <span
                className="px-2.5 py-0.5 rounded-xs text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
                style={{
                  ...MONO_STYLE,
                  backgroundColor: 'rgba(59, 130, 246, 0.15)',
                  color: '#60A5FA',
                  border: '1px solid rgba(59, 130, 246, 0.4)',
                }}
                title="Free Sandbox Practice Mode: test trades, cuts & setups freely without an active session"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                <span>SANDBOX MODE</span>
              </span>
            </div>
          ) : (
            /* ACTIVE FORMAL SESSION BADGE */
            <div className="flex items-center gap-2">
              <span
                className="px-2 py-0.5 rounded-xs text-[11px] font-medium uppercase tracking-wider"
                style={{
                  ...MONO_STYLE,
                  backgroundColor:
                    activeSession.status === 'active'
                      ? 'rgba(34, 197, 94, 0.15)'
                      : activeSession.status === 'paused'
                      ? 'rgba(245, 158, 11, 0.15)'
                      : 'rgba(59, 130, 246, 0.15)',
                  color:
                    activeSession.status === 'active'
                      ? theme.bull
                      : activeSession.status === 'paused'
                      ? '#F59E0B'
                      : '#3B82F6',
                  border: `1px solid ${
                    activeSession.status === 'active'
                      ? theme.bull
                      : activeSession.status === 'paused'
                      ? '#F59E0B'
                      : '#3B82F6'
                  }`,
                }}
              >
                ● {activeSession.status}
              </span>
              <span className="font-medium truncate max-w-[130px] lg:max-w-[200px]" title={activeSession.name}>
                {activeSession.name}
              </span>
            </div>
          )}

          <span style={{ color: theme.border }}>|</span>

          {/* Sub-View Navigation Tabs */}
          <div className="flex items-center rounded-xs overflow-hidden" style={{ border: `1px solid ${theme.border}` }}>
            {(!activeSession
              ? [
                  { id: 'chart' as const, label: 'Chart', Icon: BarChart3 },
                  { id: 'sessions' as const, label: `Saved Sessions (${sessions.length})`, Icon: FolderOpen },
                ]
              : [
                  { id: 'chart' as const, label: 'Chart', Icon: BarChart3 },
                  { id: 'stats' as const, label: 'Account & Equity', Icon: TrendingUp },
                  { id: 'calendar' as const, label: 'Calendar', Icon: Calendar },
                  { id: 'trades' as const, label: `Trades (${closedTrades.length})`, Icon: List },
                  { id: 'sessions' as const, label: `Sessions (${sessions.length})`, Icon: FolderOpen },
                ]
            ).map(({ id, label, Icon }) => {
              const active = activeStudioTab === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveStudioTab(id)}
                  className="px-2 py-1 text-xs flex items-center gap-1 transition cursor-pointer"
                  style={{
                    backgroundColor: active ? theme.accent : theme.bg,
                    color: active ? theme.accentText : theme.muted,
                    fontWeight: active ? 500 : 400,
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: When on 'chart' tab, Symbol & Timeframes & On-Chart Toggles */}
        {activeStudioTab === 'chart' && (
          <div className="flex items-center gap-2 shrink-0" style={MONO_STYLE}>
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="px-2 py-0.5 rounded-xs text-xs font-medium focus:outline-none cursor-pointer"
              style={{
                backgroundColor: theme.bg,
                color: theme.text,
                border: `1px solid ${theme.border}`,
              }}
              title="Select CFD or Deriv Synthetic Instrument"
            >
              <optgroup label="CFDs">
                {REPLAY_INSTRUMENTS.filter((i) => i.category === 'CFD').map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Deriv Synthetics">
                {REPLAY_INSTRUMENTS.filter((i) => i.category === 'Synthetic').map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            </select>

            <div className="flex items-center gap-0.5">
              {TIMEFRAMES.map((tf) => {
                const active = timeframe === tf;
                return (
                  <button
                    key={tf}
                    onClick={() => setTimeframe(tf)}
                    className="px-1.5 py-0.5 rounded-xs text-xs font-medium transition cursor-pointer"
                    style={{
                      backgroundColor: active ? theme.accent : 'transparent',
                      color: active ? theme.accentText : theme.muted,
                    }}
                  >
                    {tf}
                  </button>
                );
              })}
            </div>

            <span style={{ color: theme.border }}>|</span>

            {/* Live Deriv WebSocket Stream Toggle */}
            <button
              onClick={() => {
                setIsPlaying(false);
                setIsCutMode(false);
                setIsLiveMode((prev) => !prev);
              }}
              className="px-2 py-0.5 rounded-xs text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
              style={{
                backgroundColor: isLiveMode
                  ? liveStatus === 'market_closed'
                    ? 'rgba(245, 158, 11, 0.16)'
                    : 'rgba(16, 185, 129, 0.18)'
                  : theme.bg,
                color: isLiveMode
                  ? liveStatus === 'market_closed'
                    ? '#F59E0B'
                    : theme.bull
                  : theme.muted,
                border: `1px solid ${
                  isLiveMode
                    ? liveStatus === 'market_closed'
                      ? '#F59E0B'
                      : theme.bull
                    : theme.border
                }`,
              }}
              title="Toggle real-time Deriv WebSocket tick/candle stream (subscribe: 1)"
            >
              <Radio
                className={`w-3 h-3 ${
                  isLiveMode && liveStatus === 'live' ? 'animate-pulse' : ''
                }`}
              />
              <span>
                {isLiveMode
                  ? liveStatus === 'connecting' || liveStatus === 'reconnecting'
                    ? 'Connecting...'
                    : liveStatus === 'market_closed'
                    ? 'Mkt Closed'
                    : 'LIVE WS'
                  : 'Live Stream'}
              </span>
            </button>

            {/* Quick-Trade & Replay Dock Visibility Toggles */}
            <button
              onClick={() => {
                setIsQuickTradeOpen((p) => !p);
                if (!isQuickTradeOpen) setIsQuickTradeMinimized(false);
              }}
              className="px-2 py-0.5 rounded-xs text-xs font-medium flex items-center gap-1 transition cursor-pointer"
              style={{
                backgroundColor: isQuickTradeOpen ? 'rgba(245, 158, 11, 0.15)' : theme.bg,
                color: isQuickTradeOpen ? '#F59E0B' : theme.muted,
                border: `1px solid ${isQuickTradeOpen ? '#F59E0B' : theme.border}`,
              }}
              title="Toggle MT5 One-Click Quick Trade Panel on Chart"
            >
              <Zap className="w-3 h-3 text-amber-400" />
              <span className="hidden lg:inline">Quick Trade</span>
            </button>

            <button
              onClick={() => setIsReplayDockOpen((p) => !p)}
              className="px-2 py-0.5 rounded-xs text-xs font-medium flex items-center gap-1 transition cursor-pointer"
              style={{
                backgroundColor: isReplayDockOpen ? 'rgba(59, 130, 246, 0.15)' : theme.bg,
                color: isReplayDockOpen ? '#3B82F6' : theme.muted,
                border: `1px solid ${isReplayDockOpen ? '#3B82F6' : theme.border}`,
              }}
              title="Toggle TradingView Replay Dock on Chart"
            >
              <Play className="w-3 h-3 text-blue-400 fill-current" />
              <span className="hidden lg:inline">Replay Dock</span>
            </button>
          </div>
        )}

        {/* Right: Mode Actions */}
        <div className="flex items-center gap-1.5 shrink-0" style={MONO_STYLE}>
          {saveBanner && (
            <span
              className="px-2 py-0.5 rounded-xs text-[11px] animate-fade-in flex items-center gap-1"
              style={{ backgroundColor: theme.bull, color: '#FFFFFF' }}
            >
              <Check className="w-3 h-3" />
              <span>{saveBanner}</span>
            </span>
          )}

          {!activeSession ? (
            /* SANDBOX PRACTICE MODE: PROMINENT START SESSION BUTTON */
            <button
              onClick={() => setIsNewSessionModalOpen(true)}
              className="px-3 py-1 rounded-xs text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm transition hover:opacity-95 active:scale-98"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
              title="Start a structured backtest session with tracked balance, trades & metrics"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Start Backtest Session</span>
            </button>
          ) : (
            /* ACTIVE SESSION MODE: SESSION CONTROLS + EXIT TO SANDBOX */
            <>
              <button
                onClick={() => setIsNewSessionModalOpen(true)}
                className="px-2 py-0.5 rounded-xs text-xs font-medium flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: theme.bg,
                  color: theme.text,
                  border: `1px solid ${theme.border}`,
                }}
                title="Start a new backtest session"
              >
                <Plus className="w-3 h-3" />
                <span className="hidden xl:inline">New</span>
              </button>

              <button
                onClick={handlePauseSession}
                className="px-2 py-0.5 rounded-xs text-xs font-medium flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: theme.bg,
                  color: activeSession?.status === 'paused' ? '#F59E0B' : theme.text,
                  border: `1px solid ${theme.border}`,
                }}
                title="Pause backtest replay"
              >
                <Pause className="w-3 h-3" />
                <span className="hidden lg:inline">Pause</span>
              </button>

              <button
                onClick={handleSaveSession}
                className="px-2 py-0.5 rounded-xs text-xs font-medium flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: theme.bg,
                  color: theme.text,
                  border: `1px solid ${theme.border}`,
                }}
                title="Save current backtest session state"
              >
                <Save className="w-3 h-3" />
                <span className="hidden lg:inline">Save</span>
              </button>

              <button
                onClick={handleEndSession}
                className="px-2.5 py-0.5 rounded-xs text-xs font-medium flex items-center gap-1 text-white cursor-pointer"
                style={{ backgroundColor: theme.bear }}
                title="End session and calculate final account performance"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>End</span>
              </button>

              <button
                onClick={handleExitToSandbox}
                className="px-2 py-0.5 rounded-xs text-xs font-medium flex items-center gap-1 cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: theme.bg,
                  color: theme.muted,
                  border: `1px solid ${theme.border}`,
                }}
                title="Exit session back to free Sandbox practice mode"
              >
                <LogOut className="w-3 h-3" />
                <span className="hidden xl:inline">Sandbox</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* VIEW 1: REPLAY CHART VIEWPORT & FLOATING OVERLAYS                   */}
      {/* =================================================================== */}
      {activeStudioTab === 'chart' && (
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          {/* =============================================================== */}
          {/* TRADINGVIEW LEFT DRAWING TOOLBAR RAIL (40px)                    */}
          {/* =============================================================== */}
          <div
            className="w-10 border-r flex flex-col items-center py-2 gap-1 shrink-0 select-none z-20"
            style={{ backgroundColor: theme.panel, borderColor: theme.border }}
          >
            {/* Tool: Cursor */}
            <button
              onClick={() => {
                setActiveTool('cursor');
                setActiveDrawingDraft(null);
              }}
              className="p-2 rounded-xs transition cursor-pointer relative group"
              style={{
                backgroundColor: activeTool === 'cursor' ? theme.accent : 'transparent',
                color: activeTool === 'cursor' ? theme.accentText : theme.muted,
              }}
              title="Pointer / Selection (V) — Pan/Zoom chart, select drawings, drag SL/TP lines"
            >
              <MousePointer className="w-4 h-4" />
            </button>

            {/* Tool: Horizontal Line / Key Level */}
            <button
              onClick={() => {
                setActiveTool('hline');
                setActiveDrawingDraft(null);
              }}
              className="p-2 rounded-xs transition cursor-pointer relative group"
              style={{
                backgroundColor: activeTool === 'hline' ? theme.accent : 'transparent',
                color: activeTool === 'hline' ? theme.accentText : theme.muted,
              }}
              title="Horizontal Key Level (H) — Click anywhere on chart to drop support/resistance line"
            >
              <Minus className="w-4 h-4" />
            </button>

            {/* Tool: Trendline */}
            <button
              onClick={() => {
                setActiveTool('trendline');
                setActiveDrawingDraft(null);
              }}
              className="p-2 rounded-xs transition cursor-pointer relative group"
              style={{
                backgroundColor: activeTool === 'trendline' ? theme.accent : 'transparent',
                color: activeTool === 'trendline' ? theme.accentText : theme.muted,
              }}
              title="Trendline (T) — Click point 1 then point 2 to draw trendline"
            >
              <TrendingUp className="w-4 h-4" />
            </button>

            {/* Tool: Box / FVG / Order Block */}
            <button
              onClick={() => {
                setActiveTool('box');
                setActiveDrawingDraft(null);
              }}
              className="p-2 rounded-xs transition cursor-pointer relative group"
              style={{
                backgroundColor: activeTool === 'box' ? theme.accent : 'transparent',
                color: activeTool === 'box' ? theme.accentText : theme.muted,
              }}
              title="Order Block / FVG Box (B) — Click corner 1 then corner 2 to highlight zone"
            >
              <Square className="w-4 h-4" />
            </button>

            {/* Tool: Text Annotation */}
            <button
              onClick={() => {
                setActiveTool('text');
                setActiveDrawingDraft(null);
              }}
              className="p-2 rounded-xs transition cursor-pointer relative group"
              style={{
                backgroundColor: activeTool === 'text' ? theme.accent : 'transparent',
                color: activeTool === 'text' ? theme.accentText : theme.muted,
              }}
              title="Text Annotation — Click on chart to drop note / label"
            >
              <Type className="w-4 h-4" />
            </button>

            <div className="w-5 h-[1px] my-1" style={{ backgroundColor: theme.border }} />

            {/* Color Swatch Picker */}
            <div className="relative">
              <button
                onClick={() => setIsColorPickerOpen((p) => !p)}
                className="w-5 h-5 rounded-full border shadow-sm cursor-pointer transition hover:scale-110"
                style={{
                  backgroundColor: activeDrawingColor,
                  borderColor: '#FFFFFF',
                }}
                title="Active Drawing Color"
              />
              {isColorPickerOpen && (
                <div
                  className="absolute left-9 top-0 z-50 p-2 rounded-xs shadow-2xl border flex flex-col gap-1.5 backdrop-blur-md"
                  style={{ backgroundColor: theme.panel, borderColor: theme.border }}
                >
                  <span className="text-[10px] font-semibold" style={{ color: theme.muted }}>
                    DRAW COLOR
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {DRAWING_COLOR_PRESETS.map((c) => (
                      <button
                        key={c.value}
                        title={c.label}
                        onClick={() => {
                          setActiveDrawingColor(c.value);
                          setIsColorPickerOpen(false);
                          if (selectedDrawingId) {
                            setDrawings((prev) =>
                              prev.map((d) => (d.id === selectedDrawingId ? { ...d, color: c.value } : d))
                            );
                          }
                        }}
                        className="w-5 h-5 rounded-full border cursor-pointer hover:scale-110 transition"
                        style={{
                          backgroundColor: c.value,
                          borderColor: activeDrawingColor === c.value ? '#FFFFFF' : 'transparent',
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="w-5 h-[1px] my-1" style={{ backgroundColor: theme.border }} />

            {/* Delete Selected Drawing */}
            <button
              onClick={() => {
                if (selectedDrawingId) {
                  setDrawings((prev) => prev.filter((d) => d.id !== selectedDrawingId));
                  setSelectedDrawingId(null);
                }
              }}
              disabled={!selectedDrawingId}
              className="p-2 rounded-xs transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              style={{
                color: selectedDrawingId ? theme.bear : theme.muted,
              }}
              title={selectedDrawingId ? 'Delete Selected Drawing (Del / Backspace)' : 'Select a drawing to delete'}
            >
              <Trash2 className="w-4 h-4" />
            </button>

            {/* Clear All Drawings */}
            <button
              onClick={() => {
                if (drawings.length > 0 && confirm('Clear all chart drawings for this symbol?')) {
                  setDrawings([]);
                  setSelectedDrawingId(null);
                }
              }}
              disabled={drawings.length === 0}
              className="p-2 rounded-xs transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:text-white"
              style={{ color: theme.muted }}
              title="Clear All Drawings"
            >
              <Eraser className="w-4 h-4" />
            </button>

            {/* Drawing Count Pill */}
            {drawings.length > 0 && (
              <span
                className="mt-auto mb-1 text-[10px] font-mono px-1 py-0.5 rounded-xs"
                style={{ backgroundColor: theme.bg, color: theme.muted }}
                title={`${drawings.length} drawing(s) on chart`}
              >
                {drawings.length}
              </span>
            )}
          </div>

          {/* CHART CANVAS VIEWPORT */}
          <div className="flex-1 relative min-h-0 select-none overflow-hidden" style={{ backgroundColor: theme.bg }}>
            {activeTool !== 'cursor' && (
              <div
                className="absolute top-3 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1 rounded-full text-xs font-medium shadow-lg flex items-center gap-2 animate-fade-in"
                style={{ backgroundColor: theme.accent, color: theme.accentText, ...MONO_STYLE }}
              >
                <span>
                  {activeTool === 'hline' && 'Click anywhere on chart to place Key Level line'}
                  {activeTool === 'trendline' && (!activeDrawingDraft ? 'Click 1st point for Trendline' : 'Click 2nd point to finish Trendline')}
                  {activeTool === 'box' && (!activeDrawingDraft ? 'Click 1st corner for Box / FVG' : 'Click opposite corner to complete Box')}
                  {activeTool === 'text' && 'Click where you want to place text note'}
                </span>
                <button
                  onClick={() => {
                    setActiveTool('cursor');
                    setActiveDrawingDraft(null);
                  }}
                  className="px-1.5 py-0.2 rounded-full text-[11px] bg-black/20 hover:bg-black/40 cursor-pointer"
                >
                  ESC
                </button>
              </div>
            )}
            {loading && (
              <div
                className="absolute inset-0 z-20 flex items-center justify-center text-xs"
                style={{ backgroundColor: theme.bg, color: theme.muted, ...MONO_STYLE }}
              >
                Loading {symbol} · {timeframe}...
              </div>
            )}

            {isCutMode && (
              <div
                className="absolute top-3 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1 rounded-full text-xs font-medium shadow-lg animate-pulse"
                style={{ backgroundColor: '#F59E0B', color: '#000000', ...MONO_STYLE }}
              >
                Click any candle on the chart to cut future price action
              </div>
            )}

            {lastExitBanner && (
              <div
                className="absolute top-3 right-4 z-40 px-3 py-1.5 rounded-xs text-xs flex items-center gap-2 shadow-lg"
                style={{
                  ...MONO_STYLE,
                  backgroundColor: theme.panel,
                  border: `1px solid ${lastExitBanner.netProfit >= 0 ? theme.bull : theme.bear}`,
                  color: theme.text,
                }}
              >
                <span
                  className="font-bold"
                  style={{ color: lastExitBanner.netProfit >= 0 ? theme.bull : theme.bear }}
                >
                  {lastExitBanner.exitReason} HIT
                </span>
                <span>
                  {lastExitBanner.type} {lastExitBanner.symbol} ·{' '}
                  {lastExitBanner.rMultiple >= 0 ? '+' : ''}
                  {lastExitBanner.rMultiple}R ({lastExitBanner.netProfit >= 0 ? '+' : '-'}$
                  {Math.abs(lastExitBanner.netProfit).toFixed(2)})
                </span>
                <button
                  onClick={() => setLastExitBanner(null)}
                  className="cursor-pointer ml-1 text-neutral-400 hover:text-white"
                >
                  ✕
                </button>
              </div>
            )}

            {/* OHLC Bar Header in Top-Right */}
            {currentBar && !lastExitBanner && (
              <div
                className="absolute top-3 right-4 z-20 pointer-events-none flex items-center gap-3 text-xs px-3 py-1.5 rounded-sm backdrop-blur-md border shadow-md"
                style={{
                  ...MONO_STYLE,
                  backgroundColor: 'rgba(19, 23, 34, 0.75)',
                  borderColor: isLiveMode && liveStatus === 'live' ? theme.bull : theme.border,
                }}
              >
                {isLiveMode && (
                  <span
                    className="px-1.5 py-0.2 rounded-xs text-[10px] font-semibold flex items-center gap-1"
                    style={{
                      backgroundColor:
                        liveStatus === 'market_closed'
                          ? 'rgba(245, 158, 11, 0.18)'
                          : 'rgba(16, 185, 129, 0.18)',
                      color: liveStatus === 'market_closed' ? '#F59E0B' : theme.bull,
                    }}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        liveStatus === 'live'
                          ? 'bg-emerald-400 animate-pulse'
                          : 'bg-amber-400'
                      }`}
                    />
                    <span>
                      {liveStatus === 'live'
                        ? `LIVE · ${liveTickCount}t`
                        : liveStatus === 'market_closed'
                        ? 'CLOSED'
                        : 'WS...'}
                    </span>
                  </span>
                )}
                <span className="font-semibold" style={{ color: theme.text }}>
                  {symbol} · {timeframe}
                </span>
                <span style={{ color: theme.muted }}>
                  O <span style={{ color: theme.text }}>{currentBar.open.toFixed(symbolCfg.decimals)}</span>
                </span>
                <span style={{ color: theme.muted }}>
                  H <span style={{ color: theme.bull }}>{currentBar.high.toFixed(symbolCfg.decimals)}</span>
                </span>
                <span style={{ color: theme.muted }}>
                  L <span style={{ color: theme.bear }}>{currentBar.low.toFixed(symbolCfg.decimals)}</span>
                </span>
                <span style={{ color: theme.muted }}>
                  C <span style={{ color: theme.text }}>{currentBar.close.toFixed(symbolCfg.decimals)}</span>
                </span>
              </div>
            )}

            {/* MT5-Style On-Chart Drag Handle Pills for SL and TP */}
            {lineCoordinates.slY !== null && lineCoordinates.slY > 12 && (
              <div
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  chartRef.current?.applyOptions({ handleScroll: false, handleScale: false });
                  setDraggingLine('SL');
                }}
                className="absolute left-3 z-20 px-2 py-0.5 rounded-xs text-[11px] font-medium flex items-center gap-1.5 shadow-xs"
                style={{
                  ...MONO_STYLE,
                  top: `${lineCoordinates.slY - 11}px`,
                  backgroundColor: theme.panel,
                  border: `1px solid ${theme.bear}`,
                  color: theme.bear,
                  cursor: 'ns-resize',
                }}
                title="Drag up/down to move Stop Loss"
              >
                <span>↕ SL {slPriceInput}</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSlInputChange('');
                  }}
                  className="hover:opacity-80 cursor-pointer"
                  title="Remove SL"
                >
                  ✕
                </button>
              </div>
            )}

            {lineCoordinates.tpY !== null && lineCoordinates.tpY > 12 && (
              <div
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  chartRef.current?.applyOptions({ handleScroll: false, handleScale: false });
                  setDraggingLine('TP');
                }}
                className="absolute left-3 z-20 px-2 py-0.5 rounded-xs text-[11px] font-medium flex items-center gap-1.5 shadow-xs"
                style={{
                  ...MONO_STYLE,
                  top: `${lineCoordinates.tpY - 11}px`,
                  backgroundColor: theme.panel,
                  border: `1px solid ${theme.bull}`,
                  color: theme.bull,
                  cursor: 'ns-resize',
                }}
                title="Drag up/down to move Take Profit"
              >
                <span>↕ TP {tpPriceInput}</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTpInputChange('');
                  }}
                  className="hover:opacity-80 cursor-pointer"
                  title="Remove TP"
                >
                  ✕
                </button>
              </div>
            )}

            {/* =============================================================== */}
            {/* 1. FLOATING MT5 ONE-CLICK QUICK-TRADE BOX (TOP-LEFT OF CHART)   */}
            {/* =============================================================== */}
            {isQuickTradeOpen && (
              <div className="absolute top-3 left-3 z-30 select-none">
                {isQuickTradeMinimized ? (
                  <div
                    onClick={() => setIsQuickTradeMinimized(false)}
                    className="px-3 py-1.5 rounded-xs shadow-xl cursor-pointer flex items-center gap-2 border transition hover:opacity-90 backdrop-blur-md"
                    style={{
                      ...MONO_STYLE,
                      backgroundColor: theme.panel,
                      borderColor: theme.border,
                    }}
                    title="Click to expand MT5 One-Click Trading"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span className="font-semibold text-xs text-white">MT5 TRADE</span>
                    <span className="text-[11px]" style={{ color: theme.muted }}>{lots}L</span>
                    {floatingPnl && (
                      <span
                        className="text-[11px] font-bold"
                        style={{ color: floatingPnl.isPositive ? theme.bull : theme.bear }}
                      >
                        {floatingPnl.isPositive ? '+' : ''}${floatingPnl.pnl.toFixed(2)}
                      </span>
                    )}
                    <ChevronDown className="w-3.5 h-3.5" style={{ color: theme.muted }} />
                  </div>
                ) : (
                  <div
                    className="w-80 p-3 rounded-md shadow-2xl backdrop-blur-md border transition animate-in fade-in"
                    style={{
                      ...MONO_STYLE,
                      backgroundColor: 'rgba(30, 34, 45, 0.94)',
                      borderColor: theme.border,
                    }}
                  >
                    {/* Header: Title + Minimize + Close */}
                    <div className="flex items-center justify-between pb-2 mb-2 border-b text-xs" style={{ borderColor: theme.border }}>
                      <div className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        <span className="font-semibold text-[11px] tracking-wider uppercase text-white">ONE-CLICK TRADING</span>
                      </div>
                      <div className="flex items-center gap-1" style={{ color: theme.muted }}>
                        <button
                          onClick={() => setIsQuickTradeMinimized(true)}
                          className="p-1 hover:text-white cursor-pointer"
                          title="Minimize panel"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setIsQuickTradeOpen(false)}
                          className="p-1 hover:text-white cursor-pointer"
                          title="Hide panel (can reopen from top bar)"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Live Active Position Status (if trade open) */}
                    {activePosition && (
                      <div
                        className="mb-2.5 p-2 rounded-xs border text-xs space-y-1.5"
                        style={{
                          backgroundColor: theme.bg,
                          borderColor: floatingPnl && floatingPnl.isPositive ? theme.bull : theme.bear,
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold"
                            style={{
                              backgroundColor: activePosition.type === 'BUY' ? theme.bull : theme.bear,
                              color: '#FFFFFF',
                            }}
                          >
                            {activePosition.type} {activePosition.lots}L
                          </span>
                          <span style={{ color: theme.muted }}>@ {activePosition.entryPrice.toFixed(symbolCfg.decimals)}</span>
                          {floatingPnl && (
                            <span
                              className="font-bold text-xs"
                              style={{ color: floatingPnl.isPositive ? theme.bull : theme.bear }}
                            >
                              {floatingPnl.isPositive ? '+' : ''}${floatingPnl.pnl.toFixed(2)} ({floatingPnl.rMult >= 0 ? '+' : ''}{floatingPnl.rMult}R)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <button
                            onClick={handleMoveToBreakeven}
                            className="flex-1 py-1 rounded-xs text-[11px] font-medium border text-center cursor-pointer hover:opacity-80 transition"
                            style={{ backgroundColor: theme.panel, borderColor: theme.border, color: theme.text }}
                            title="Move Stop Loss to Entry Price (Break-Even)"
                          >
                            Move to BE
                          </button>
                          <button
                            onClick={() => {
                              if (currentBar) {
                                closePositionAt(activePosition, currentBar.close, currentBar.time, 'MANUAL');
                              }
                            }}
                            className="flex-1 py-1 rounded-xs text-[11px] font-bold text-white text-center cursor-pointer hover:opacity-90 transition"
                            style={{ backgroundColor: theme.bear }}
                            title="Close position immediately at market price"
                          >
                            Close Position
                          </button>
                        </div>
                      </div>
                    )}

                    {/* MetaTrader 5 Dual-Action Trade Buttons + Comfortable Lots Box */}
                    <div className="flex items-stretch gap-1.5 mb-2">
                      {/* Compact Red SELL Button */}
                      <button
                        onClick={() => handlePlaceOrder('SELL')}
                        disabled={!currentBar}
                        className="flex-1 py-1.5 px-2 rounded-xs text-center font-bold text-white cursor-pointer active:scale-98 transition flex flex-col items-center justify-center shadow-xs hover:opacity-90 disabled:opacity-50 min-w-0"
                        style={{ backgroundColor: theme.bear }}
                        title="Execute Sell Market Order"
                      >
                        <span className="text-[10px] uppercase tracking-wider font-semibold">SELL</span>
                        <span className="text-[11px] font-mono font-medium truncate">
                          {currentBar ? currentBar.close.toFixed(symbolCfg.decimals) : '—'}
                        </span>
                      </button>

                      {/* Unsquished Comfortable Lots Spinbox (Middle) */}
                      <div
                        className="shrink-0 flex items-stretch border rounded-xs overflow-hidden"
                        style={{ borderColor: theme.border, backgroundColor: theme.bg }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const cur = parseFloat(lots) || 0.1;
                            const next = Math.max(0.01, Number((cur - 0.1).toFixed(2)));
                            setLots(next.toString());
                            if (activePosition) setActivePosition({ ...activePosition, lots: next });
                          }}
                          className="px-2 flex items-center justify-center text-xs font-bold hover:bg-neutral-700/40 cursor-pointer select-none transition border-r"
                          style={{ borderColor: theme.border, color: theme.muted }}
                          title="Decrease Lot Size (-0.1)"
                        >
                          −
                        </button>
                        <div className="flex flex-col justify-center px-1">
                          <span
                            className="text-[9px] uppercase tracking-widest text-center leading-tight font-medium"
                            style={{ color: theme.muted }}
                          >
                            LOTS
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={lots}
                            onChange={(e) => {
                              setLots(e.target.value);
                              if (activePosition) {
                                const parsed = parseFloat(e.target.value);
                                if (!isNaN(parsed) && parsed >= 0.01) {
                                  setActivePosition({ ...activePosition, lots: parsed });
                                }
                              }
                            }}
                            className="w-14 text-center text-xs font-bold font-mono focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            style={{
                              backgroundColor: 'transparent',
                              color: theme.text,
                            }}
                            title="Lot Size"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const cur = parseFloat(lots) || 0.1;
                            const next = Math.max(0.01, Number((cur + 0.1).toFixed(2)));
                            setLots(next.toString());
                            if (activePosition) setActivePosition({ ...activePosition, lots: next });
                          }}
                          className="px-2 flex items-center justify-center text-xs font-bold hover:bg-neutral-700/40 cursor-pointer select-none transition border-l"
                          style={{ borderColor: theme.border, color: theme.muted }}
                          title="Increase Lot Size (+0.1)"
                        >
                          +
                        </button>
                      </div>

                      {/* Compact Blue BUY Button */}
                      <button
                        onClick={() => handlePlaceOrder('BUY')}
                        disabled={!currentBar}
                        className="flex-1 py-1.5 px-2 rounded-xs text-center font-bold text-white cursor-pointer active:scale-98 transition flex flex-col items-center justify-center shadow-xs hover:opacity-90 disabled:opacity-50 min-w-0"
                        style={{ backgroundColor: theme.bull }}
                        title="Execute Buy Market Order"
                      >
                        <span className="text-[10px] uppercase tracking-wider font-semibold">BUY</span>
                        <span className="text-[11px] font-mono font-medium truncate">
                          {currentBar ? currentBar.close.toFixed(symbolCfg.decimals) : '—'}
                        </span>
                      </button>
                    </div>

                    {/* SL & TP Risk Protection Inputs */}
                    <div className="grid grid-cols-2 gap-2 mb-2 text-xs">
                      <div>
                        <div className="flex items-center justify-between mb-0.5">
                          <span style={{ color: theme.bear, fontWeight: 600 }}>SL</span>
                          {slPriceInput && (
                            <button
                              onClick={() => handleSlInputChange('')}
                              className="text-[10px] hover:text-white"
                              style={{ color: theme.muted }}
                            >
                              ✕ clear
                            </button>
                          )}
                        </div>
                        <input
                          type="number"
                          step={Number((1 / Math.pow(10, symbolCfg.decimals)).toFixed(symbolCfg.decimals))}
                          placeholder="Drag or type"
                          value={slPriceInput}
                          onChange={(e) => handleSlInputChange(e.target.value)}
                          className="w-full text-xs px-2 py-1 rounded-xs focus:outline-none font-mono"
                          style={{
                            backgroundColor: theme.bg,
                            color: theme.bear,
                            border: `1px solid ${theme.border}`,
                          }}
                          title="Stop Loss Price — type an exact price or drag the SL line on chart"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-0.5">
                          <span style={{ color: theme.bull, fontWeight: 600 }}>TP</span>
                          {tpPriceInput && (
                            <button
                              onClick={() => handleTpInputChange('')}
                              className="text-[10px] hover:text-white"
                              style={{ color: theme.muted }}
                            >
                              ✕ clear
                            </button>
                          )}
                        </div>
                        <input
                          type="number"
                          step={Number((1 / Math.pow(10, symbolCfg.decimals)).toFixed(symbolCfg.decimals))}
                          placeholder="Drag or type"
                          value={tpPriceInput}
                          onChange={(e) => handleTpInputChange(e.target.value)}
                          className="w-full text-xs px-2 py-1 rounded-xs focus:outline-none font-mono"
                          style={{
                            backgroundColor: theme.bg,
                            color: theme.bull,
                            border: `1px solid ${theme.border}`,
                          }}
                          title="Take Profit Price — type an exact price or drag the TP line on chart"
                        />
                      </div>
                    </div>

                    {/* Auto SL/TP & Setup Selector */}
                    <div className="flex items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => handleAutoPopulateSlTp()}
                        className="px-2 py-1 rounded-xs text-[11px] font-medium border cursor-pointer hover:bg-neutral-700/50 shrink-0"
                        style={{
                          backgroundColor: theme.bg,
                          color: theme.muted,
                          borderColor: theme.border,
                        }}
                        title="Auto-calculate standard SL & TP prices based on current candle"
                      >
                        Auto SL/TP
                      </button>

                      <select
                        value={selectedSetup}
                        onChange={(e) => setSelectedSetup(e.target.value)}
                        className="flex-1 text-xs px-2 py-1 rounded-xs focus:outline-none truncate"
                        style={{
                          backgroundColor: theme.bg,
                          color: theme.text,
                          border: `1px solid ${theme.border}`,
                        }}
                        title="Tag trade strategy checklist"
                      >
                        {strategies.map((s) => (
                          <option key={s} value={s} style={{ backgroundColor: theme.bg, color: theme.text }}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="text-[10px] text-center pt-2" style={{ color: theme.muted }}>
                      ↕ Drag dashed SL / TP lines directly on chart
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* =============================================================== */}
            {/* 2. FLOATING TRADINGVIEW REPLAY DOCK (BOTTOM-CENTER OF CHART)    */}
            {/* =============================================================== */}
            {isReplayDockOpen && (
              <div
                className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-full shadow-2xl backdrop-blur-md border flex items-center gap-2 select-none text-xs"
                style={{
                  ...MONO_STYLE,
                  backgroundColor: 'rgba(30, 34, 45, 0.95)',
                  borderColor: theme.border,
                }}
              >
                {/* Cut Mode Button */}
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    setIsCutMode((prev) => !prev);
                  }}
                  className="px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1 cursor-pointer transition"
                  style={{
                    backgroundColor: isCutMode ? '#F59E0B' : theme.bg,
                    color: isCutMode ? '#000000' : theme.text,
                    border: `1px solid ${isCutMode ? '#F59E0B' : theme.border}`,
                  }}
                  title="Cut Price Action: click any candle on the chart to jump replay to that moment"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>{isCutMode ? 'Click Bar' : 'Cut'}</span>
                </button>

                {/* Reset Start */}
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    if (isLiveModeRef.current) {
                      skipNextFetchRef.current = true;
                      setAllCandles([...allCandlesRef.current]);
                      setLiveBar(null);
                      setIsLiveMode(false);
                      setLiveStatus('disconnected');
                    }
                    const candles = allCandlesRef.current;
                    const resetIdx = Math.min(40, Math.max(10, Math.floor(candles.length * 0.2)));
                    const bar = candles[resetIdx];
                    const tfSec = TF_SECONDS[timeframe] || 900;
                    if (bar) {
                      simClockSecRef.current = bar.time + tfSec;
                      simPriceRef.current = bar.close;
                    }
                    setReplayIndex(resetIdx);
                  }}
                  title="Reset replay to beginning"
                  className="p-1.5 rounded-full hover:opacity-80 cursor-pointer border"
                  style={{
                    backgroundColor: theme.bg,
                    color: theme.muted,
                    borderColor: theme.border,
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                {/* Step Back 1 Bar */}
                <button
                  onClick={stepBackwardOneBar}
                  title="Step Back 1 Bar (← Left Arrow)"
                  className="p-1.5 rounded-full hover:opacity-80 cursor-pointer border"
                  style={{
                    backgroundColor: theme.bg,
                    color: theme.text,
                    borderColor: theme.border,
                  }}
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>

                {/* Play / Pause (Primary Action Pill) */}
                <button
                  onClick={() => setIsPlaying((p) => !p)}
                  title="Play / Pause Replay (Spacebar)"
                  className="px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md transition active:scale-95"
                  style={{
                    backgroundColor: isPlaying ? '#F59E0B' : theme.accent,
                    color: isPlaying ? '#000000' : theme.accentText,
                  }}
                >
                  {isPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                {/* Step Forward 1 Bar */}
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    stepForwardOneBar();
                  }}
                  title="Step Forward 1 Bar (→ Right Arrow)"
                  className="px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1 cursor-pointer border hover:opacity-80"
                  style={{
                    backgroundColor: theme.bg,
                    color: theme.text,
                    borderColor: theme.border,
                  }}
                >
                  <span>+1</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </button>

                {/* Speed Selector / Go Live Switch */}
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setIsCutMode(false);
                    setIsLiveMode((prev) => !prev);
                  }}
                  className="px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer border transition"
                  style={{
                    backgroundColor: isLiveMode ? 'rgba(16, 185, 129, 0.18)' : theme.bg,
                    color: isLiveMode ? theme.bull : theme.text,
                    borderColor: isLiveMode ? theme.bull : theme.border,
                  }}
                  title={isLiveMode ? 'Exit Live Stream back to Bar Replay' : 'Connect Live Deriv WebSocket Stream'}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isLiveMode && liveStatus === 'live'
                        ? 'bg-emerald-400 animate-pulse'
                        : 'bg-neutral-500'
                    }`}
                  />
                  <span>{isLiveMode ? 'LIVE' : 'Go Live'}</span>
                </button>

                {/* Speed Selector */}
                <select
                  value={speedMs}
                  onChange={(e) => setSpeedMs(Number(e.target.value))}
                  className="px-2 py-1 rounded-full text-xs focus:outline-none cursor-pointer border"
                  style={{
                    backgroundColor: theme.bg,
                    color: theme.text,
                    borderColor: theme.border,
                  }}
                  title="Replay Speed"
                >
                  {SPEEDS.map((sp) => (
                    <option key={sp.label} value={sp.ms}>
                      {sp.label}
                    </option>
                  ))}
                </select>

                <span style={{ color: theme.border }}>|</span>

                {/* Replay Timestamp Clock */}
                <span style={{ color: theme.muted }} className="text-[11px] whitespace-nowrap flex items-center gap-1">
                  <Clock className="w-3 h-3 opacity-70" />
                  <span>
                    {simClockSecRef.current > 0
                      ? new Date(simClockSecRef.current * 1000).toISOString().replace('T', ' ').slice(5, 16) + ' UTC'
                      : currentBar
                      ? new Date(currentBar.time * 1000).toISOString().replace('T', ' ').slice(5, 16) + ' UTC'
                      : '—'}
                  </span>
                </span>

                {/* Close / Hide Dock */}
                <button
                  onClick={() => setIsReplayDockOpen(false)}
                  className="p-1 rounded-full hover:text-white cursor-pointer ml-1"
                  style={{ color: theme.muted }}
                  title="Hide Replay Dock (toggle back on from top header)"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* =============================================================== */}
            {/* TRADINGVIEW SVG INTERACTIVE DRAWING OVERLAY                     */}
            {/* =============================================================== */}
            <svg
              className="absolute inset-0 w-full h-full z-15"
              style={{
                pointerEvents: activeTool === 'cursor' ? 'none' : 'auto',
                cursor: activeTool === 'cursor' ? 'default' : 'crosshair',
              }}
              onMouseMove={handleSvgMouseMove}
              onMouseDown={handleSvgMouseDown}
            >
              {/* Render Existing Projected Drawings */}
              {projectedDrawings.map((d) => {
                const isSelected = selectedDrawingId === d.id;

                if (d.type === 'hline' && d.y1 !== null) {
                  return (
                    <g
                      key={d.id}
                      style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDrawingId(d.id);
                      }}
                    >
                      {/* Invisible wider hit line for effortless clicking */}
                      <line
                        x1={0}
                        y1={d.y1}
                        x2={d.chartWidth || 2000}
                        y2={d.y1}
                        stroke="transparent"
                        strokeWidth={14}
                      />
                      <line
                        x1={0}
                        y1={d.y1}
                        x2={d.chartWidth || 2000}
                        y2={d.y1}
                        stroke={d.color}
                        strokeWidth={isSelected ? 2.5 : 1.5}
                        strokeDasharray={isSelected ? '6 3' : '4 4'}
                      />
                      <rect
                        x={8}
                        y={d.y1 - 16}
                        width={Math.max(65, (d.label || '').length * 7 + 12)}
                        height={16}
                        fill={theme.panel}
                        stroke={d.color}
                        strokeWidth={1}
                        rx={2}
                      />
                      <text
                        x={12}
                        y={d.y1 - 4}
                        fill={d.color}
                        fontSize={10}
                        fontFamily="monospace"
                        fontWeight="600"
                      >
                        {d.label || `Level: ${d.price1}`}
                      </text>
                    </g>
                  );
                }

                if (
                  d.type === 'trendline' &&
                  d.x1 !== null &&
                  d.y1 !== null &&
                  d.x2 !== null &&
                  d.y2 !== null
                ) {
                  return (
                    <g
                      key={d.id}
                      style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDrawingId(d.id);
                      }}
                    >
                      <line
                        x1={d.x1}
                        y1={d.y1}
                        x2={d.x2}
                        y2={d.y2}
                        stroke="transparent"
                        strokeWidth={14}
                      />
                      <line
                        x1={d.x1}
                        y1={d.y1}
                        x2={d.x2}
                        y2={d.y2}
                        stroke={d.color}
                        strokeWidth={isSelected ? 3 : 1.75}
                      />
                      <circle cx={d.x1} cy={d.y1} r={isSelected ? 4.5 : 3} fill={d.color} stroke={theme.bg} strokeWidth={1} />
                      <circle cx={d.x2} cy={d.y2} r={isSelected ? 4.5 : 3} fill={d.color} stroke={theme.bg} strokeWidth={1} />
                    </g>
                  );
                }

                if (
                  d.type === 'box' &&
                  d.x1 !== null &&
                  d.y1 !== null &&
                  d.x2 !== null &&
                  d.y2 !== null
                ) {
                  const left = Math.min(d.x1, d.x2);
                  const top = Math.min(d.y1, d.y2);
                  const width = Math.max(2, Math.abs(d.x2 - d.x1));
                  const height = Math.max(2, Math.abs(d.y2 - d.y1));

                  return (
                    <g
                      key={d.id}
                      style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDrawingId(d.id);
                      }}
                    >
                      <rect
                        x={left}
                        y={top}
                        width={width}
                        height={height}
                        fill={d.color}
                        fillOpacity={isSelected ? 0.35 : 0.18}
                        stroke={d.color}
                        strokeWidth={isSelected ? 2 : 1}
                        strokeDasharray={isSelected ? '4 2' : undefined}
                      />
                      <text
                        x={left + 4}
                        y={top + 13}
                        fill={d.color}
                        fontSize={10}
                        fontFamily="monospace"
                        fontWeight="600"
                        opacity={0.9}
                      >
                        Zone ({Math.abs(d.price1 - (d.price2 || d.price1)).toFixed(symbolCfg.decimals)})
                      </text>
                    </g>
                  );
                }

                if (d.type === 'text' && d.x1 !== null && d.y1 !== null) {
                  return (
                    <g
                      key={d.id}
                      style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDrawingId(d.id);
                      }}
                    >
                      <text
                        x={d.x1}
                        y={d.y1}
                        fill={d.color}
                        fontSize={12}
                        fontFamily="monospace"
                        fontWeight="bold"
                        filter="drop-shadow(0px 1px 3px rgba(0,0,0,0.9))"
                      >
                        {d.label}
                      </text>
                    </g>
                  );
                }

                return null;
              })}

              {/* Live Drafting Preview when actively drawing */}
              {activeDrawingDraft && mousePos && (
                <>
                  {activeDrawingDraft.type === 'trendline' && (
                    <line
                      x1={activeDrawingDraft.x1}
                      y1={activeDrawingDraft.y1}
                      x2={mousePos.x}
                      y2={mousePos.y}
                      stroke={activeDrawingColor}
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                    />
                  )}
                  {activeDrawingDraft.type === 'box' && (
                    <rect
                      x={Math.min(activeDrawingDraft.x1, mousePos.x)}
                      y={Math.min(activeDrawingDraft.y1, mousePos.y)}
                      width={Math.abs(mousePos.x - activeDrawingDraft.x1)}
                      height={Math.abs(mousePos.y - activeDrawingDraft.y1)}
                      fill={activeDrawingColor}
                      fillOpacity={0.2}
                      stroke={activeDrawingColor}
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                    />
                  )}
                </>
              )}
            </svg>

            {/* LIGHTWEIGHT CHART CONTAINER */}
            <div
              ref={chartContainerRef}
              className="w-full h-full overflow-hidden"
              style={{
                cursor:
                  activeTool !== 'cursor'
                    ? 'crosshair'
                    : draggingLine || hoveringLine
                    ? 'ns-resize'
                    : isCutMode
                    ? 'crosshair'
                    : 'default',
              }}
            />
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 2: ACCOUNT STATISTICS & CUMULATIVE EQUITY CURVE                */}
      {/* =================================================================== */}
      {activeStudioTab === 'stats' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto" style={{ backgroundColor: theme.bg }}>
          {/* Flush 6-Cell KPI Ribbon */}
          <div
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border-b text-xs shrink-0"
            style={{ backgroundColor: theme.panel, borderColor: theme.border }}
          >
            <div className="p-3.5 border-r" style={{ borderColor: theme.border }}>
              <div style={{ color: theme.muted }}>Initial deposit</div>
              <div className="text-base font-medium mt-1" style={MONO_STYLE}>
                ${accountMetrics.deposit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
            </div>

            <div className="p-3.5 border-r" style={{ borderColor: theme.border }}>
              <div style={{ color: theme.muted }}>Current equity</div>
              <div
                className="text-base font-medium mt-1"
                style={{
                  ...MONO_STYLE,
                  color: accountMetrics.currentEquity >= accountMetrics.deposit ? theme.bull : theme.bear,
                }}
              >
                ${accountMetrics.currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
            </div>

            <div className="p-3.5 border-r" style={{ borderColor: theme.border }}>
              <div style={{ color: theme.muted }}>Net realized return</div>
              <div
                className="text-base font-medium mt-1"
                style={{
                  ...MONO_STYLE,
                  color: accountMetrics.netRealized >= 0 ? theme.bull : theme.bear,
                }}
              >
                {accountMetrics.netRealized >= 0 ? '+' : '-'}$
                {Math.abs(accountMetrics.netRealized).toLocaleString('en-US', { minimumFractionDigits: 2 })}{' '}
                <span className="text-xs font-normal">
                  ({accountMetrics.returnPct >= 0 ? '+' : ''}
                  {accountMetrics.returnPct.toFixed(1)}%)
                </span>
              </div>
            </div>

            <div className="p-3.5 border-r" style={{ borderColor: theme.border }}>
              <div style={{ color: theme.muted }}>Win rate</div>
              <div className="text-base font-medium mt-1" style={MONO_STYLE}>
                {accountMetrics.winRate}%{' '}
                <span className="text-xs font-normal" style={{ color: theme.muted }}>
                  ({accountMetrics.winCount}W / {accountMetrics.lossCount}L)
                </span>
              </div>
            </div>

            <div className="p-3.5 border-r" style={{ borderColor: theme.border }}>
              <div style={{ color: theme.muted }}>Profit factor</div>
              <div className="text-base font-medium mt-1" style={MONO_STYLE}>
                {accountMetrics.profitFactor}
              </div>
            </div>

            <div className="p-3.5">
              <div style={{ color: theme.muted }}>Max drawdown</div>
              <div className="text-base font-medium mt-1" style={{ ...MONO_STYLE, color: theme.bear }}>
                -{accountMetrics.maxDdPip.toFixed(1)}% (${accountMetrics.maxDdUsd.toFixed(2)})
              </div>
            </div>
          </div>

          {/* Split Pane: Left = Equity Curve, Right = Account Specs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 border-b shrink-0" style={{ borderColor: theme.border }}>
            {/* Equity Curve Pane */}
            <div
              className="lg:col-span-8 p-4 border-b lg:border-b-0 lg:border-r flex flex-col justify-between"
              style={{ borderColor: theme.border, backgroundColor: theme.bg }}
            >
              <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                <span className="font-medium">Cumulative account equity curve</span>
                <span style={{ color: theme.muted, ...MONO_STYLE }}>
                  Baseline: ${accountMetrics.deposit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>

              {/* Equity Curve SVG */}
              <div className="h-60 w-full relative">
                {(() => {
                  const vals = equityPoints.map((p) => p.equity);
                  const rawMin = Math.min(accountMetrics.deposit, ...vals);
                  const rawMax = Math.max(accountMetrics.deposit, ...vals);
                  const pad = Math.max(50, (rawMax - rawMin) * 0.15);
                  const minEq = rawMin - pad;
                  const maxEq = rawMax + pad;
                  const span = Math.max(1, maxEq - minEq);
                  const W = 800;
                  const H = 230;
                  const padX = 14;

                  const getX = (idx: number) =>
                    equityPoints.length > 1
                      ? padX + (idx / (equityPoints.length - 1)) * (W - padX * 2)
                      : W / 2;
                  const getY = (val: number) => H - ((val - minEq) / span) * (H - 32) - 16;
                  const baseY = getY(accountMetrics.deposit);

                  const ptsStr = equityPoints.map((p, i) => `${getX(i)},${getY(p.equity)}`).join(' ');
                  const lastY = getY(equityPoints[equityPoints.length - 1]?.equity || accountMetrics.deposit);

                  return (
                    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible">
                      <line
                        x1={0}
                        y1={baseY}
                        x2={W}
                        y2={baseY}
                        stroke={theme.muted}
                        strokeDasharray="4 4"
                        strokeWidth="1"
                      />
                      <polyline
                        points={ptsStr}
                        fill="none"
                        stroke={accountMetrics.netRealized >= 0 ? theme.bull : theme.bear}
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {equityPoints.map((p, i) => (
                        <circle
                          key={i}
                          cx={getX(i)}
                          cy={getY(p.equity)}
                          r={3.5}
                          fill={p.equity >= accountMetrics.deposit ? theme.bull : theme.bear}
                          stroke={theme.bg}
                          strokeWidth="1.5"
                        >
                          <title>{`Trade #${p.index}: $${p.equity} (${p.time})`}</title>
                        </circle>
                      ))}
                    </svg>
                  );
                })()}
              </div>
            </div>

            {/* Account Specifications */}
            <div
              className="lg:col-span-4 flex flex-col justify-between text-xs"
              style={{ backgroundColor: theme.panel }}
            >
              <div
                className="px-3.5 py-2.5 border-b font-medium flex items-center justify-between"
                style={{ borderColor: theme.border }}
              >
                <span>Account specifications</span>
                <span style={{ color: theme.bull, ...MONO_STYLE }}>Normal Backtest Account</span>
              </div>

              <div className="divide-y flex-1" style={{ borderColor: theme.border }}>
                {[
                  { k: 'Session name', v: activeSession?.name || 'Backtest' },
                  { k: 'Instrument', v: `${symbol} (${timeframe})` },
                  { k: 'Starting deposit', v: `$${accountMetrics.deposit.toLocaleString('en-US', { minimumFractionDigits: 2 })}` },
                  { k: 'Current equity', v: `$${accountMetrics.currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}` },
                  { k: 'Gross profit', v: `+$${accountMetrics.grossProfit.toFixed(2)}` },
                  { k: 'Gross loss', v: `-$${accountMetrics.grossLoss.toFixed(2)}` },
                  { k: 'Expectancy / trade', v: `${accountMetrics.expectancy >= 0 ? '+' : '-'}$${Math.abs(accountMetrics.expectancy).toFixed(2)}` },
                  { k: 'Average win', v: `+$${accountMetrics.avgWin.toFixed(2)}` },
                  { k: 'Average loss', v: `-$${accountMetrics.avgLoss.toFixed(2)}` },
                  { k: 'Account leverage', v: '1:100' },
                ].map((row) => (
                  <div
                    key={row.k}
                    className="px-3.5 py-2 flex items-center justify-between border-b"
                    style={{ borderColor: theme.border }}
                  >
                    <span style={{ color: theme.muted }}>{row.k}</span>
                    <span style={MONO_STYLE}>{row.v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 3: SESSION DAILY P&L CALENDAR MATRIX                           */}
      {/* =================================================================== */}
      {activeStudioTab === 'calendar' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden" style={{ backgroundColor: theme.bg }}>
          {/* Top Month Navigation Bar */}
          <div
            className="h-10 px-3.5 border-b flex items-center justify-between gap-3 text-xs shrink-0"
            style={{ backgroundColor: theme.panel, borderColor: theme.border }}
          >
            <div className="flex items-center gap-3">
              <span className="font-medium text-sm">{calendarData.monthLabel}</span>
              <div className="flex items-center gap-2.5" style={MONO_STYLE}>
                <span>
                  Net:{' '}
                  <strong style={{ color: calendarData.monthPnl >= 0 ? theme.bull : theme.bear }}>
                    {calendarData.monthPnl >= 0 ? '+' : '-'}${Math.abs(calendarData.monthPnl).toFixed(2)}
                  </strong>
                </span>
                <span style={{ color: theme.muted }}>·</span>
                <span style={{ color: theme.muted }}>{calendarData.monthCount} trades</span>
                <span style={{ color: theme.muted }}>·</span>
                <span>
                  <strong style={{ color: theme.bull }}>{calendarData.greenDays}W</strong> /{' '}
                  <strong style={{ color: theme.bear }}>{calendarData.redDays}L</strong>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1" style={MONO_STYLE}>
              <button
                onClick={() => {
                  setCalendarMonthOffset((m) => m - 1);
                  setSelectedCalendarDate(null);
                }}
                className="p-1 rounded-xs cursor-pointer"
                style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  setCalendarMonthOffset(0);
                  setSelectedCalendarDate(null);
                }}
                className="px-2 py-0.5 rounded-xs text-xs cursor-pointer"
                style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
              >
                Replay Month
              </button>
              <button
                onClick={() => {
                  setCalendarMonthOffset((m) => m + 1);
                  setSelectedCalendarDate(null);
                }}
                className="p-1 rounded-xs cursor-pointer"
                style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 8-Column Calendar Header */}
          <div
            className="grid grid-cols-8 border-b text-xs shrink-0"
            style={{ backgroundColor: theme.panel, borderColor: theme.border, color: theme.muted }}
          >
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Weekly Total'].map((d, i) => (
              <div
                key={d}
                className={`py-1.5 px-2.5 border-r last:border-r-0 ${i === 7 ? 'font-medium' : ''}`}
                style={{
                  borderColor: theme.border,
                  color: i === 7 ? theme.text : theme.muted,
                }}
              >
                {d}
              </div>
            ))}
          </div>

          {/* 8-Column Calendar Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
            {calendarData.weeks.map((week) => (
              <div key={week.weekId} className="grid grid-cols-8 flex-1 min-h-[70px]">
                {week.days.map((cell, idx) => {
                  const isSelected = cell.dateStr && selectedCalendarDate === cell.dateStr;
                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        if (cell.dateStr && cell.count > 0) {
                          setSelectedCalendarDate(isSelected ? null : cell.dateStr);
                        }
                      }}
                      className={`p-2 border-b border-r flex flex-col justify-between text-xs transition ${
                        cell.count > 0 ? 'cursor-pointer hover:opacity-90' : ''
                      }`}
                      style={{
                        borderColor: theme.border,
                        backgroundColor:
                          cell.count > 0
                            ? cell.pnl >= 0
                              ? theme.id === 'daylight'
                                ? 'rgba(21, 128, 61, 0.12)'
                                : 'rgba(8, 153, 129, 0.18)'
                              : theme.id === 'daylight'
                              ? 'rgba(185, 28, 28, 0.12)'
                              : 'rgba(242, 54, 69, 0.18)'
                            : isSelected
                            ? theme.panel
                            : theme.bg,
                        outline: isSelected ? `2px solid ${theme.accent}` : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span style={{ color: cell.dayNum ? theme.text : 'transparent' }}>
                          {cell.dayNum || '—'}
                        </span>
                        {cell.count > 0 && (
                          <span style={{ color: theme.muted, ...MONO_STYLE }}>
                            {cell.count} trd{cell.count !== 1 ? 's' : ''}
                          </span>
                        )}
                      </div>

                      {cell.count > 0 && (
                        <div
                          className="font-medium text-xs mt-1"
                          style={{
                            ...MONO_STYLE,
                            color: cell.pnl >= 0 ? theme.bull : theme.bear,
                          }}
                        >
                          {cell.pnl >= 0 ? '+' : '-'}${Math.abs(cell.pnl).toFixed(2)}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Weekly Total Column */}
                <div
                  className="p-2 border-b flex flex-col justify-between text-xs"
                  style={{
                    borderColor: theme.border,
                    backgroundColor: theme.panel,
                  }}
                >
                  <span style={{ color: theme.muted }}>{week.rangeLabel}</span>
                  <div
                    className="font-medium text-xs mt-1"
                    style={{
                      ...MONO_STYLE,
                      color: week.pnl >= 0 ? theme.bull : theme.bear,
                    }}
                  >
                    {week.pnl >= 0 ? '+' : '-'}${Math.abs(week.pnl).toFixed(2)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Selected Date Trades Drawer */}
          {selectedCalendarDate && selectedDateTrades.length > 0 && (
            <div
              className="h-44 border-t flex flex-col shrink-0"
              style={{ backgroundColor: theme.panel, borderColor: theme.border }}
            >
              <div
                className="px-3.5 py-1.5 border-b flex items-center justify-between text-xs"
                style={{ borderColor: theme.border }}
              >
                <span className="font-medium">
                  Executions on {selectedCalendarDate} ({selectedDateTrades.length} trades)
                </span>
                <button
                  onClick={() => setSelectedCalendarDate(null)}
                  className="cursor-pointer"
                  style={{ color: theme.muted }}
                >
                  ✕ Close
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b" style={{ borderColor: theme.border, color: theme.muted }}>
                      <th className="py-1 px-3">Close time</th>
                      <th className="py-1 px-3">Side</th>
                      <th className="py-1 px-3">Lots</th>
                      <th className="py-1 px-3">Entry → Exit</th>
                      <th className="py-1 px-3">Setup</th>
                      <th className="py-1 px-3 text-right">R-Mult</th>
                      <th className="py-1 px-3 text-right">Net P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody style={MONO_STYLE}>
                    {selectedDateTrades.map((t) => (
                      <tr key={t.id} className="border-b" style={{ borderColor: theme.border }}>
                        <td className="py-1 px-3" style={{ color: theme.muted }}>{t.closeTime.slice(11, 19)} UTC</td>
                        <td className="py-1 px-3 font-medium" style={{ color: t.type === 'BUY' ? theme.bull : theme.bear }}>
                          {t.type}
                        </td>
                        <td className="py-1 px-3">{t.lots.toFixed(2)}</td>
                        <td className="py-1 px-3" style={{ color: theme.muted }}>{t.entryPrice} → {t.closePrice}</td>
                        <td className="py-1 px-3">{t.setup}</td>
                        <td className="py-1 px-3 text-right font-medium" style={{ color: t.netProfit >= 0 ? theme.bull : theme.bear }}>
                          {t.rMultiple >= 0 ? '+' : ''}{t.rMultiple}R
                        </td>
                        <td className="py-1 px-3 text-right font-medium" style={{ color: t.netProfit >= 0 ? theme.bull : theme.bear }}>
                          {t.netProfit >= 0 ? '+' : '-'}${Math.abs(t.netProfit).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 4: SESSION TRADES SPREADSHEET LEDGER                           */}
      {/* =================================================================== */}
      {activeStudioTab === 'trades' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden" style={{ backgroundColor: theme.bg }}>
          <div
            className="h-10 px-3.5 border-b flex items-center justify-between text-xs shrink-0"
            style={{ backgroundColor: theme.panel, borderColor: theme.border }}
          >
            <div className="flex items-center gap-3">
              <span className="font-medium">Session execution ledger ({closedTrades.length} trades)</span>
              <span style={{ color: theme.muted, ...MONO_STYLE }}>
                Net: ${accountMetrics.netRealized.toFixed(2)} ({accountMetrics.returnPct >= 0 ? '+' : ''}
                {accountMetrics.returnPct.toFixed(1)}%)
              </span>
            </div>

            {closedTrades.length > 0 && onLogToJournal && (
              <button
                onClick={() => {
                  closedTrades.forEach((t) => onLogToJournal(t));
                  setSaveBanner('All session trades logged to main journal');
                  setTimeout(() => setSaveBanner(null), 2500);
                }}
                className="px-2.5 py-1 rounded-xs flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: theme.bg,
                  color: theme.bull,
                  border: `1px solid ${theme.bull}`,
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Push All to Journal Ledger</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto">
            {closedTrades.length === 0 ? (
              <div className="p-8 text-center text-xs" style={{ color: theme.muted }}>
                No trades taken yet in this backtest session. Go to Replay Chart to place BUY/SELL orders.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b" style={{ backgroundColor: theme.panel, borderColor: theme.border, color: theme.muted }}>
                    <th className="py-2 px-3 font-normal">Close time</th>
                    <th className="py-2 px-3 font-normal">Instrument</th>
                    <th className="py-2 px-3 font-normal">Side</th>
                    <th className="py-2 px-3 font-normal">Lots</th>
                    <th className="py-2 px-3 font-normal">Entry → Exit</th>
                    <th className="py-2 px-3 font-normal">SL / TP</th>
                    <th className="py-2 px-3 font-normal">Strategy</th>
                    <th className="py-2 px-3 font-normal text-right">R-Mult</th>
                    <th className="py-2 px-3 font-normal text-right">Net P&amp;L</th>
                    <th className="py-2 px-3 font-normal text-right">Action</th>
                  </tr>
                </thead>
                <tbody style={MONO_STYLE}>
                  {closedTrades.map((t) => {
                    const isPushed = Boolean(pushedIds[t.id]);
                    const isWin = t.netProfit >= 0;
                    return (
                      <tr key={t.id} className="border-b hover:opacity-95" style={{ borderColor: theme.border }}>
                        <td className="py-2 px-3" style={{ color: theme.muted }}>
                          {t.closeTime.slice(0, 16).replace('T', ' ')}
                        </td>
                        <td className="py-2 px-3 font-medium">{t.symbol}</td>
                        <td className="py-2 px-3 font-medium" style={{ color: t.type === 'BUY' ? theme.bull : theme.bear }}>
                          {t.type}
                        </td>
                        <td className="py-2 px-3">{t.lots.toFixed(2)}</td>
                        <td className="py-2 px-3" style={{ color: theme.muted }}>
                          {t.entryPrice} → {t.closePrice} ({t.exitReason})
                        </td>
                        <td className="py-2 px-3" style={{ color: theme.muted }}>
                          {t.slPrice > 0 ? t.slPrice : '—'} / {t.tpPrice > 0 ? t.tpPrice : '—'}
                        </td>
                        <td className="py-2 px-3" style={{ fontFamily: 'var(--font-plex-sans), sans-serif' }}>
                          {t.setup}
                        </td>
                        <td className="py-2 px-3 text-right font-medium" style={{ color: isWin ? theme.bull : theme.bear }}>
                          {t.rMultiple >= 0 ? '+' : ''}{t.rMultiple}R
                        </td>
                        <td className="py-2 px-3 text-right font-medium" style={{ color: isWin ? theme.bull : theme.bear }}>
                          {isWin ? '+' : '-'}${Math.abs(t.netProfit).toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {onLogToJournal && (
                            <button
                              disabled={isPushed}
                              onClick={() => {
                                onLogToJournal(t);
                                setPushedIds((p) => ({ ...p, [t.id]: true }));
                              }}
                              className="px-2 py-0.5 rounded-xs text-xs inline-flex items-center gap-1 cursor-pointer"
                              style={{
                                fontFamily: 'var(--font-plex-sans), sans-serif',
                                backgroundColor: isPushed ? 'transparent' : theme.bg,
                                color: isPushed ? theme.bull : theme.text,
                                border: `1px solid ${isPushed ? theme.bull : theme.border}`,
                              }}
                            >
                              <Plus className="w-3 h-3" />
                              <span>{isPushed ? 'Logged' : 'Push'}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 5: SAVED SESSIONS LIBRARY / MANAGER                            */}
      {/* =================================================================== */}
      {activeStudioTab === 'sessions' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto p-4" style={{ backgroundColor: theme.bg }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-medium">Saved Backtest Sessions</h2>
              <p className="text-xs" style={{ color: theme.muted }}>
                Load and resume paused sessions, inspect previous performance, or create a new test.
              </p>
            </div>
            <button
              onClick={() => setIsNewSessionModalOpen(true)}
              className="px-3 py-1.5 rounded-xs text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: theme.accent, color: theme.accentText }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Start New Session</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sessions.map((sess) => {
              const isActive = sess.id === activeSession?.id;
              const net = (sess.trades || []).reduce((s, t) => s + t.netProfit, 0);
              const eq = sess.initialDeposit + net;
              const retPct = ((eq - sess.initialDeposit) / sess.initialDeposit) * 100;
              const wins = (sess.trades || []).filter((t) => t.netProfit > 0).length;
              const total = (sess.trades || []).length;
              const wr = total > 0 ? ((wins / total) * 100).toFixed(0) : '0';

              return (
                <div
                  key={sess.id}
                  className="p-3.5 rounded-xs border flex flex-col justify-between transition"
                  style={{
                    backgroundColor: theme.panel,
                    borderColor: isActive ? theme.accent : theme.border,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className="px-1.5 py-0.5 rounded-xs text-[10px] font-medium uppercase tracking-wider"
                        style={{
                          ...MONO_STYLE,
                          backgroundColor:
                            sess.status === 'active'
                              ? 'rgba(34, 197, 94, 0.15)'
                              : sess.status === 'paused'
                              ? 'rgba(245, 158, 11, 0.15)'
                              : 'rgba(59, 130, 246, 0.15)',
                          color:
                            sess.status === 'active'
                              ? theme.bull
                              : sess.status === 'paused'
                              ? '#F59E0B'
                              : '#3B82F6',
                        }}
                      >
                        {sess.status}
                      </span>
                      <span style={{ color: theme.muted, ...MONO_STYLE, fontSize: '11px' }}>
                        {sess.symbol} · {sess.timeframe}
                      </span>
                    </div>

                    <h3 className="font-medium text-xs mb-1 truncate" title={sess.name}>
                      {sess.name}
                    </h3>
                    <div className="text-xs mb-3" style={{ color: theme.muted }}>
                      {sess.fromTime} → {sess.toTime}
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-2 border-y text-xs mb-3" style={{ borderColor: theme.border }}>
                      <div>
                        <div style={{ color: theme.muted }}>Balance</div>
                        <div className="font-medium mt-0.5" style={MONO_STYLE}>
                          ${sess.initialDeposit.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div style={{ color: theme.muted }}>Equity</div>
                        <div className="font-medium mt-0.5" style={{ ...MONO_STYLE, color: net >= 0 ? theme.bull : theme.bear }}>
                          ${eq.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div style={{ color: theme.muted }}>Return</div>
                        <div className="font-medium mt-0.5" style={{ ...MONO_STYLE, color: retPct >= 0 ? theme.bull : theme.bear }}>
                          {retPct >= 0 ? '+' : ''}{retPct.toFixed(1)}%
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs mb-3" style={{ color: theme.muted }}>
                      <span>{total} trade{total !== 1 ? 's' : ''} ({wr}% win)</span>
                      <span>Updated {new Date(sess.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      onClick={() => handleLoadAndResumeSession(sess)}
                      className="flex-1 py-1 px-2 rounded-xs text-xs font-medium cursor-pointer flex items-center justify-center gap-1"
                      style={{
                        backgroundColor: isActive ? theme.accent : theme.bg,
                        color: isActive ? theme.accentText : theme.text,
                        border: `1px solid ${theme.border}`,
                      }}
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{isActive ? 'Continue Replay' : 'Load & Resume'}</span>
                    </button>

                    {sessions.length > 1 && (
                      <button
                        onClick={() => {
                          const next = sessions.filter((s) => s.id !== sess.id);
                          setSessions(next);
                          persistSessions(next);
                          if (sess.id === activeSession?.id && next[0]) {
                            handleLoadAndResumeSession(next[0]);
                          }
                        }}
                        className="p-1 rounded-xs cursor-pointer hover:opacity-80"
                        style={{ color: theme.muted, border: `1px solid ${theme.border}` }}
                        title="Delete session"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 1: START NEW BACKTEST SESSION (FROM -> TO)                    */}
      {/* =================================================================== */}
      {isNewSessionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div
            className="w-full max-w-md rounded-xs border p-5 shadow-2xl space-y-4"
            style={{ backgroundColor: theme.panel, borderColor: theme.border, color: theme.text }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: theme.border }}>
              <div>
                <h3 className="font-medium text-sm">Start New Backtest Session</h3>
                <p className="text-xs mt-0.5" style={{ color: theme.muted }}>
                  Define starting capital, replay instrument, and date window.
                </p>
              </div>
              <button
                onClick={() => setIsNewSessionModalOpen(false)}
                className="cursor-pointer"
                style={{ color: theme.muted }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block mb-1" style={{ color: theme.muted }}>Session Name</label>
                <input
                  type="text"
                  value={newSessName}
                  onChange={(e) => setNewSessName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xs focus:outline-none"
                  style={{ backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block mb-1" style={{ color: theme.muted }}>Instrument</label>
                  <select
                    value={newSessSymbol}
                    onChange={(e) => setNewSessSymbol(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-xs focus:outline-none cursor-pointer"
                    style={{ backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
                  >
                    <optgroup label="CFDs">
                      {REPLAY_INSTRUMENTS.filter((i) => i.category === 'CFD').map((i) => (
                        <option key={i.id} value={i.id}>{i.label}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Deriv Synthetics">
                      {REPLAY_INSTRUMENTS.filter((i) => i.category === 'Synthetic').map((i) => (
                        <option key={i.id} value={i.id}>{i.label}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="block mb-1" style={{ color: theme.muted }}>Starting Timeframe</label>
                  <select
                    value={newSessTf}
                    onChange={(e) => setNewSessTf(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-xs focus:outline-none cursor-pointer"
                    style={{ backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
                  >
                    {TIMEFRAMES.map((tf) => (
                      <option key={tf} value={tf}>{tf}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block mb-1" style={{ color: theme.muted }}>Starting Account Deposit ($)</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="1000"
                    value={newSessDeposit}
                    onChange={(e) => setNewSessDeposit(Number(e.target.value))}
                    className="flex-1 px-2.5 py-1.5 rounded-xs focus:outline-none"
                    style={{ ...MONO_STYLE, backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
                  />
                  {[10000, 25000, 50000, 100000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setNewSessDeposit(amt)}
                      className="px-2 py-1.5 rounded-xs text-[11px] cursor-pointer"
                      style={{
                        ...MONO_STYLE,
                        backgroundColor: newSessDeposit === amt ? theme.accent : theme.bg,
                        color: newSessDeposit === amt ? theme.accentText : theme.muted,
                        border: `1px solid ${theme.border}`,
                      }}
                    >
                      ${amt / 1000}k
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block mb-1" style={{ color: theme.muted }}>Replay From Date</label>
                  <input
                    type="date"
                    value={newSessFrom}
                    onChange={(e) => setNewSessFrom(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xs focus:outline-none cursor-pointer"
                    style={{ ...MONO_STYLE, backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
                  />
                </div>
                <div>
                  <label className="block mb-1" style={{ color: theme.muted }}>Replay To Date</label>
                  <input
                    type="date"
                    value={newSessTo}
                    onChange={(e) => setNewSessTo(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xs focus:outline-none cursor-pointer"
                    style={{ ...MONO_STYLE, backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1" style={{ color: theme.muted }}>Hypothesis / Strategy Notes</label>
                <textarea
                  rows={2}
                  value={newSessNotes}
                  onChange={(e) => setNewSessNotes(e.target.value)}
                  placeholder="Testing London Silver Bullet entry rules on 15M with tight 1:2R..."
                  className="w-full px-2.5 py-1.5 rounded-xs focus:outline-none"
                  style={{ backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: theme.border }}>
              <button
                type="button"
                onClick={() => setIsNewSessionModalOpen(false)}
                className="px-3 py-1.5 rounded-xs text-xs cursor-pointer"
                style={{ backgroundColor: theme.bg, color: theme.muted, border: `1px solid ${theme.border}` }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartNewSession}
                className="px-4 py-1.5 rounded-xs text-xs font-medium cursor-pointer"
                style={{ backgroundColor: theme.accent, color: theme.accentText }}
              >
                Start Backtest Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: END BACKTEST SESSION SUMMARY & AUDIT                       */}
      {/* =================================================================== */}
      {isEndSessionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div
            className="w-full max-w-lg rounded-xs border p-5 shadow-2xl space-y-4"
            style={{ backgroundColor: theme.panel, borderColor: theme.border, color: theme.text }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: theme.border }}>
              <div>
                <h3 className="font-medium text-sm flex items-center gap-1.5">
                  <Award className="w-4 h-4" style={{ color: theme.bull }} />
                  <span>Backtest Session Completed</span>
                </h3>
                <p className="text-xs mt-0.5" style={{ color: theme.muted }}>
                  Final performance statistics for {activeSession?.name}.
                </p>
              </div>
              <button
                onClick={() => setIsEndSessionModalOpen(false)}
                className="cursor-pointer"
                style={{ color: theme.muted }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 py-3 border-y text-xs" style={{ borderColor: theme.border }}>
              <div>
                <div style={{ color: theme.muted }}>Starting capital</div>
                <div className="text-sm font-medium mt-0.5" style={MONO_STYLE}>
                  ${accountMetrics.deposit.toLocaleString()}
                </div>
              </div>
              <div>
                <div style={{ color: theme.muted }}>Final equity</div>
                <div
                  className="text-sm font-medium mt-0.5"
                  style={{ ...MONO_STYLE, color: accountMetrics.currentEquity >= accountMetrics.deposit ? theme.bull : theme.bear }}
                >
                  ${accountMetrics.currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <div style={{ color: theme.muted }}>Net return</div>
                <div
                  className="text-sm font-medium mt-0.5"
                  style={{ ...MONO_STYLE, color: accountMetrics.netRealized >= 0 ? theme.bull : theme.bear }}
                >
                  {accountMetrics.returnPct >= 0 ? '+' : ''}{accountMetrics.returnPct.toFixed(2)}%
                </div>
              </div>

              <div>
                <div style={{ color: theme.muted }}>Win rate</div>
                <div className="text-sm font-medium mt-0.5" style={MONO_STYLE}>
                  {accountMetrics.winRate}% ({accountMetrics.winCount}W/{accountMetrics.lossCount}L)
                </div>
              </div>
              <div>
                <div style={{ color: theme.muted }}>Profit factor</div>
                <div className="text-sm font-medium mt-0.5" style={MONO_STYLE}>
                  {accountMetrics.profitFactor}
                </div>
              </div>
              <div>
                <div style={{ color: theme.muted }}>Max drawdown</div>
                <div className="text-sm font-medium mt-0.5" style={{ ...MONO_STYLE, color: theme.bear }}>
                  -{accountMetrics.maxDdPip.toFixed(1)}%
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsEndSessionModalOpen(false);
                  setActiveStudioTab('stats');
                }}
                className="px-3 py-1.5 rounded-xs text-xs cursor-pointer flex items-center gap-1.5"
                style={{ backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>View Full Account Stats</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsEndSessionModalOpen(false);
                  setActiveStudioTab('calendar');
                }}
                className="px-3 py-1.5 rounded-xs text-xs cursor-pointer flex items-center gap-1.5"
                style={{ backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>View P&amp;L Calendar</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsEndSessionModalOpen(false);
                  setIsNewSessionModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-xs text-xs font-medium cursor-pointer"
                style={{ backgroundColor: theme.accent, color: theme.accentText }}
              >
                Start New Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
