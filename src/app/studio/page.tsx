'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { MetaTraderTrade } from '@/types/trade';
import { SAMPLE_TRADES } from '@/data/sampleTrades';
import {
  calculateAccountMetrics,
  calculateSessionStats,
  calculateSymbolStats,
  calculateSetupStats,
  calculateMistakeStats,
} from '@/lib/metrics';
import { Demo2TradeModal } from './Demo2TradeModal';
import { SyncModal } from '@/components/SyncModal';
import Demo2ReplayStudio, {
  Demo2ThemeTokens,
  ClosedReplayTrade,
} from './Demo2ReplayStudio';
import {
  RefreshCw,
  Search,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Check,
  Archive,
  RotateCcw,
  Upload,
  Clock,
  Layers,
  BookOpen,
  AlertOctagon,
  PanelLeft,
  PanelLeftClose,
  LayoutDashboard,
  Calendar as CalendarIcon,
  List,
  PlaySquare,
  Server,
} from 'lucide-react';

type Demo2Tab =
  | 'replay'
  | 'dashboard'
  | 'trades'
  | 'playbook'
  | 'calendar'
  | 'accounts';

type ThemeId = 'slate' | 'carbon' | 'daylight';
type FontScaleId = '12px' | '13.5px' | '15px' | '16.5px' | '18px';

const FONT_SCALES: { id: FontScaleId; label: string; desc: string }[] = [
  { id: '12px', label: '12px', desc: 'Compact' },
  { id: '13.5px', label: '13.5px', desc: 'Balanced' },
  { id: '15px', label: '15px', desc: 'Desktop' },
  { id: '16.5px', label: '16.5px', desc: 'Large' },
  { id: '18px', label: '18px', desc: 'XL' },
];

const THEMES: Record<ThemeId, Demo2ThemeTokens> = {
  slate: {
    id: 'slate',
    name: 'Slate',
    bg: '#131722',
    panel: '#1E222D',
    border: '#2A2E39',
    text: '#D1D4DC',
    muted: '#787B86',
    accent: '#2962FF',
    accentText: '#FFFFFF',
    bull: '#089981',
    bear: '#F23645',
    grid: 'rgba(42, 46, 57, 0.55)',
  },
  carbon: {
    id: 'carbon',
    name: 'Carbon',
    bg: '#0E0F11',
    panel: '#151619',
    border: '#23252A',
    text: '#ECECEE',
    muted: '#7D828A',
    accent: '#5E6AD2',
    accentText: '#FFFFFF',
    bull: '#10B981',
    bear: '#EF4444',
    grid: 'rgba(255, 255, 255, 0.04)',
  },
  daylight: {
    id: 'daylight',
    name: 'Daylight',
    bg: '#FFFFFF',
    panel: '#F6F8FA',
    border: '#E2E8F0',
    text: '#0F172A',
    muted: '#64748B',
    accent: '#0F172A',
    accentText: '#FFFFFF',
    bull: '#15803D',
    bear: '#B91C1C',
    grid: 'rgba(15, 23, 42, 0.06)',
  },
};

const LOCAL_STORAGE_KEY = 'trading_journal_trades_v1';
const LOCAL_STORAGE_ACC = 'trading_journal_account_v1';
const LOCAL_STORAGE_ACC_SIZE = 'trading_journal_account_size_v1';
const LOCAL_STORAGE_SYNCED_INFO = 'trading_journal_synced_acc_info_v1';
const LOCAL_STORAGE_CUSTOM_SETUPS = 'trading_journal_custom_setups_v1';
const LOCAL_STORAGE_ARCHIVED_STRATEGIES = 'trading_journal_archived_strategies_v1';
const LOCAL_STORAGE_PLAYBOOK_META = 'trading_journal_playbook_meta_v1';
const LOCAL_STORAGE_DEMO2_THEME = 'trading_journal_demo2_theme_v1';
const LOCAL_STORAGE_DEMO2_FONT_SCALE = 'trading_journal_demo2_font_scale_v2';
const LOCAL_STORAGE_DAILY_REFLECTIONS = 'trading_journal_daily_reflections_v1';
const LOCAL_STORAGE_WEEKLY_REFLECTIONS = 'trading_journal_weekly_reflections_v1';
const LOCAL_STORAGE_SIDEBAR_OPEN = 'trading_journal_demo2_sidebar_open_v1';

const DEFAULT_STRATEGIES = [
  'ICT Silver Bullet',
  'Order Block & FVG',
  'Liquidity Sweep & MSS',
  'Break & Retest',
  'Trend Continuation',
  'Asian H/L Sweep',
];

interface SyncedAccountInfo {
  balance?: number;
  equity?: number;
  initial_deposit?: number;
  margin?: number;
  margin_free?: number;
  margin_level?: number;
  leverage?: number;
  currency?: string;
  company?: string;
}

interface PlaybookMeta {
  edge?: string;
  targetRR?: string;
  rules?: string;
  checklist?: string[];
}

type SortField =
  | 'closeTime'
  | 'symbol'
  | 'type'
  | 'lots'
  | 'closePrice'
  | 'pips'
  | 'netProfit'
  | 'session'
  | 'setup';

const MONO: React.CSSProperties = {
  fontFamily: 'var(--font-plex-mono), ui-monospace, monospace',
  fontVariantNumeric: 'tabular-nums',
};

export default function Demo2Page() {
  const [themeId, setThemeId] = useState<ThemeId>('slate');
  const [fontScale, setFontScale] = useState<FontScaleId>('16.5px');
  const [activeTab, setActiveTab] = useState<Demo2Tab>('replay');
  const [initialReplaySymbol, setInitialReplaySymbol] = useState<string>('XAUUSD');
  const [initialReplayTf, setInitialReplayTf] = useState<string>('M15');
  const [trades, setTrades] = useState<MetaTraderTrade[]>([]);
  const [accountName, setAccountName] = useState<string>('Live MT5 #8492015');
  const [accountSize, setAccountSize] = useState<number>(10000);
  const [syncedAccountInfo, setSyncedAccountInfo] = useState<SyncedAccountInfo | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Custom strategies
  const [customSetups, setCustomSetups] = useState<string[]>([]);
  const [playbookMeta, setPlaybookMeta] = useState<Record<string, PlaybookMeta>>({
    'ICT Silver Bullet': {
      checklist: [
        'Trade taken inside 60-minute Silver Bullet window (10–11 AM NY / 3–4 AM London)',
        'Clear buy-side or sell-side liquidity pool swept before entry',
        'Market Structure Shift (MSS) with energetic displacement',
        'Limit entry on M5/M15 Fair Value Gap (FVG) retest',
      ],
    },
    'Order Block & FVG': {
      checklist: [
        'Higher timeframe (H4/H1) directional bias established',
        'Displacement candle created a clean Fair Value Gap (FVG)',
        'Entry at open or 50% equilibrium of the Order Block',
        'Stop loss placed safely behind invalidation swing',
      ],
    },
    'Liquidity Sweep & MSS': {
      checklist: [
        'Clean sweep of obvious session high/low or previous day extreme',
        'Immediate sharp rejection wick leaving trapped volume',
        'Break of swing structure (MSS) on lower timeframe (M5/M15)',
        'Target opposing session liquidity pool',
      ],
    },
    'Break & Retest': {
      checklist: [
        'Key H4/D1 support or resistance broken with strong candle body close',
        'Clean retest and rejection of broken structure level',
        'Confirmation candle before execution with minimum 1:2 R:R',
      ],
    },
    'Trend Continuation': {
      checklist: [
        'Trade aligned with H4/D1 institutional orderflow trend',
        'Pullback into discount (for buys) or premium (for sells) zone',
        'Lower timeframe structure shift confirming continuation',
      ],
    },
    'Asian H/L Sweep': {
      checklist: [
        'Asian session range high and low clearly marked prior to London open',
        'London open Judas swing sweeps Asian boundary',
        'Reversal confirmation back inside range targeting opposite boundary',
      ],
    },
  });

  // New strategy form (Name + Execution Rules Checklist)
  const [isCreatingStrategy, setIsCreatingStrategy] = useState(false);
  const [newStrategyName, setNewStrategyName] = useState('');
  const [newRuleDraft, setNewRuleDraft] = useState('');
  const [newStrategyChecklist, setNewStrategyChecklist] = useState<string[]>([
    'Higher timeframe directional bias aligned',
    'Key liquidity level swept before entry',
    'Invalidation / Stop Loss defined before execution',
  ]);
  const [inlineRuleDrafts, setInlineRuleDrafts] = useState<Record<string, string>>({});
  const [checkedStrategyRules, setCheckedStrategyRules] = useState<Record<string, boolean>>({});
  const [expandedStrategy, setExpandedStrategy] = useState<string | null>(null);
  const [archivedStrategies, setArchivedStrategies] = useState<string[]>([]);
  const [strategyViewFilter, setStrategyViewFilter] = useState<'active' | 'archived'>('active');

  // Ledger filters & sort
  const [ledgerBreakdownTab, setLedgerBreakdownTab] = useState<
    'session' | 'symbol' | 'setup' | 'mistakes'
  >('session');
  const [searchTerm, setSearchTerm] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'WIN' | 'LOSS'>('ALL');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('closeTime');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Modals
  const [activeTradeModal, setActiveTradeModal] = useState<MetaTraderTrade | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [syncModalTab, setSyncModalTab] = useState<'mt5' | 'upload'>('mt5');

  // Calendar month cursor & selected day/week cell + reflections
  const [calendarMonthOffset, setCalendarMonthOffset] = useState<number>(0);
  const [selectedCalendarTarget, setSelectedCalendarTarget] = useState<
    | { type: 'day'; dateStr: string }
    | { type: 'week'; weekId: string }
    | null
  >(null);
  const [dailyReflections, setDailyReflections] = useState<Record<string, string>>({});
  const [weeklyReflections, setWeeklyReflections] = useState<Record<string, string>>({});
  const [reflectionSaved, setReflectionSaved] = useState(false);
  const [isCalendarDrawerMinimized, setIsCalendarDrawerMinimized] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);

  const handleToggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LOCAL_STORAGE_SIDEBAR_OPEN, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Hovered point index on the Overview Equity Curve
  const [hoveredEqIndex, setHoveredEqIndex] = useState<number | null>(null);

  // Load persisted data & support URL query deep-links (?tab=replay&symbol=XAUUSD&tf=M15)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as Demo2Tab | null;
      if (
        tabParam &&
        ['replay', 'dashboard', 'trades', 'playbook', 'calendar', 'accounts'].includes(tabParam)
      ) {
        setActiveTab(tabParam);
      }
      const symParam = params.get('symbol');
      if (symParam) {
        setInitialReplaySymbol(symParam.toUpperCase());
      }
      const tfParam = params.get('tf');
      if (tfParam) {
        setInitialReplayTf(tfParam.toUpperCase());
      }

      const savedTheme = localStorage.getItem(LOCAL_STORAGE_DEMO2_THEME) as ThemeId | null;
      if (savedTheme && THEMES[savedTheme]) {
        setThemeId(savedTheme);
      }

      const savedFontScale = localStorage.getItem(
        LOCAL_STORAGE_DEMO2_FONT_SCALE
      ) as FontScaleId | null;
      if (savedFontScale && FONT_SCALES.some((f) => f.id === savedFontScale)) {
        setFontScale(savedFontScale);
      }

      const savedSidebar = localStorage.getItem(LOCAL_STORAGE_SIDEBAR_OPEN);
      if (savedSidebar !== null) {
        setIsSidebarOpen(savedSidebar === 'true');
      }

      const savedTrades = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (savedTrades) {
        const parsed = JSON.parse(savedTrades);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTrades(parsed);
        } else {
          setTrades(SAMPLE_TRADES);
        }
      } else {
        setTrades(SAMPLE_TRADES);
      }

      const savedAcc = localStorage.getItem(LOCAL_STORAGE_ACC);
      if (savedAcc) setAccountName(savedAcc);

      const savedSize = localStorage.getItem(LOCAL_STORAGE_ACC_SIZE);
      if (savedSize) {
        const num = parseFloat(savedSize);
        if (!isNaN(num) && num > 0) setAccountSize(num);
      }

      const savedInfo = localStorage.getItem(LOCAL_STORAGE_SYNCED_INFO);
      if (savedInfo) {
        setSyncedAccountInfo(JSON.parse(savedInfo));
      }

      const savedCustomSetups = localStorage.getItem(LOCAL_STORAGE_CUSTOM_SETUPS);
      if (savedCustomSetups) {
        const parsed = JSON.parse(savedCustomSetups);
        if (Array.isArray(parsed)) setCustomSetups(parsed);
      }

      const savedArchivedStrategies = localStorage.getItem(LOCAL_STORAGE_ARCHIVED_STRATEGIES);
      if (savedArchivedStrategies) {
        const parsed = JSON.parse(savedArchivedStrategies);
        if (Array.isArray(parsed)) setArchivedStrategies(parsed);
      }

      const savedMeta = localStorage.getItem(LOCAL_STORAGE_PLAYBOOK_META);
      if (savedMeta) {
        const parsed = JSON.parse(savedMeta);
        if (parsed && typeof parsed === 'object') {
          setPlaybookMeta((prev) => ({ ...prev, ...parsed }));
        }
      }

      const savedDailyRef = localStorage.getItem(LOCAL_STORAGE_DAILY_REFLECTIONS);
      if (savedDailyRef) {
        const parsed = JSON.parse(savedDailyRef);
        if (parsed && typeof parsed === 'object') {
          setDailyReflections(parsed);
        }
      }

      const savedWeeklyRef = localStorage.getItem(LOCAL_STORAGE_WEEKLY_REFLECTIONS);
      if (savedWeeklyRef) {
        const parsed = JSON.parse(savedWeeklyRef);
        if (parsed && typeof parsed === 'object') {
          setWeeklyReflections(parsed);
        }
      }
    } catch (e) {
      console.error(e);
      setTrades(SAMPLE_TRADES);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  const handleSetTheme = (next: ThemeId) => {
    setThemeId(next);
    try {
      localStorage.setItem(LOCAL_STORAGE_DEMO2_THEME, next);
    } catch {
      // ignore
    }
  };

  const handleSetFontScale = (next: FontScaleId) => {
    setFontScale(next);
    try {
      localStorage.setItem(LOCAL_STORAGE_DEMO2_FONT_SCALE, next);
    } catch {
      // ignore
    }
  };

  const handleUpdateDailyReflection = (dateStr: string, text: string) => {
    setDailyReflections((prev) => {
      const next = { ...prev, [dateStr]: text };
      try {
        localStorage.setItem(LOCAL_STORAGE_DAILY_REFLECTIONS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setReflectionSaved(true);
    setTimeout(() => setReflectionSaved(false), 1200);
  };

  const handleUpdateWeeklyReflection = (weekId: string, text: string) => {
    setWeeklyReflections((prev) => {
      const next = { ...prev, [weekId]: text };
      try {
        localStorage.setItem(LOCAL_STORAGE_WEEKLY_REFLECTIONS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setReflectionSaved(true);
    setTimeout(() => setReflectionSaved(false), 1200);
  };

  const t = THEMES[themeId];

  const allStrategiesCombined = useMemo(() => {
    const fromTrades = trades
      .map((tr) => tr.setup?.trim())
      .filter((s): s is string => Boolean(s));
    return Array.from(new Set([...DEFAULT_STRATEGIES, ...customSetups, ...fromTrades]));
  }, [customSetups, trades]);

  const allAvailableStrategies = useMemo(() => {
    return allStrategiesCombined.filter(
      (s) => !archivedStrategies.some((a) => a.toLowerCase() === s.toLowerCase())
    );
  }, [allStrategiesCombined, archivedStrategies]);

  const archivedStrategiesList = useMemo(() => {
    return allStrategiesCombined.filter((s) =>
      archivedStrategies.some((a) => a.toLowerCase() === s.toLowerCase())
    );
  }, [allStrategiesCombined, archivedStrategies]);

  const handleArchiveStrategy = useCallback((strategyName: string) => {
    setArchivedStrategies((prev) => {
      if (prev.some((s) => s.toLowerCase() === strategyName.toLowerCase())) return prev;
      const next = [...prev, strategyName];
      try {
        localStorage.setItem(LOCAL_STORAGE_ARCHIVED_STRATEGIES, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setExpandedStrategy((prev) => (prev === strategyName ? null : prev));
  }, []);

  const handleRestoreStrategy = useCallback((strategyName: string) => {
    setArchivedStrategies((prev) => {
      const next = prev.filter((s) => s.toLowerCase() !== strategyName.toLowerCase());
      try {
        localStorage.setItem(LOCAL_STORAGE_ARCHIVED_STRATEGIES, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const getStrategyChecklist = useCallback(
    (strategyName: string): string[] => {
      const meta = playbookMeta[strategyName];
      if (!meta) return [];
      if (Array.isArray(meta.checklist) && meta.checklist.length > 0) {
        return meta.checklist;
      }
      if (meta.rules && meta.rules.trim()) {
        return meta.rules
          .split(/\r?\n|;/)
          .map((r) => r.trim())
          .filter(Boolean);
      }
      return [];
    },
    [playbookMeta]
  );

  const handleAddRuleToStrategy = useCallback((strategyName: string, ruleText: string) => {
    const cleanedRule = ruleText.trim();
    if (!cleanedRule) return;
    setPlaybookMeta((prev) => {
      const existing = prev[strategyName] || {};
      const currentList =
        Array.isArray(existing.checklist) && existing.checklist.length > 0
          ? existing.checklist
          : existing.rules
          ? [existing.rules]
          : [];
      const next: Record<string, PlaybookMeta> = {
        ...prev,
        [strategyName]: {
          ...existing,
          checklist: [...currentList, cleanedRule],
        },
      };
      try {
        localStorage.setItem(LOCAL_STORAGE_PLAYBOOK_META, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleRemoveRuleFromStrategy = useCallback((strategyName: string, ruleIndex: number) => {
    setPlaybookMeta((prev) => {
      const existing = prev[strategyName] || {};
      const currentList =
        Array.isArray(existing.checklist) && existing.checklist.length > 0
          ? existing.checklist
          : existing.rules
          ? [existing.rules]
          : [];
      const next: Record<string, PlaybookMeta> = {
        ...prev,
        [strategyName]: {
          ...existing,
          checklist: currentList.filter((_, i) => i !== ruleIndex),
        },
      };
      try {
        localStorage.setItem(LOCAL_STORAGE_PLAYBOOK_META, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleAddCustomSetup = useCallback(
    (setupName: string, meta?: PlaybookMeta) => {
      const cleaned = setupName.trim();
      if (!cleaned) return;
      setCustomSetups((prev) => {
        if (prev.some((s) => s.toLowerCase() === cleaned.toLowerCase())) return prev;
        const next = [...prev, cleaned];
        try {
          localStorage.setItem(LOCAL_STORAGE_CUSTOM_SETUPS, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      if (meta) {
        setPlaybookMeta((prev) => {
          const next = { ...prev, [cleaned]: meta };
          try {
            localStorage.setItem(LOCAL_STORAGE_PLAYBOOK_META, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }
    },
    []
  );

  const handleRemoveCustomSetup = useCallback((setupName: string) => {
    setCustomSetups((prev) => {
      const next = prev.filter((s) => s !== setupName);
      try {
        localStorage.setItem(LOCAL_STORAGE_CUSTOM_SETUPS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleSaveTrade = useCallback((updated: MetaTraderTrade) => {
    setTrades((prev) => {
      const next = prev.map((tr) => (tr.id === updated.id ? updated : tr));
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setActiveTradeModal(updated);
  }, []);

  const handleQuickSetupUpdate = (tradeId: string, newSetup: string) => {
    if (newSetup === '__CREATE_NEW__') {
      setActiveTradeModal(null);
      setActiveTab('playbook');
      setIsCreatingStrategy(true);
      return;
    }
    setTrades((prev) => {
      const next = prev.map((tr) =>
        tr.id === tradeId ? { ...tr, setup: newSetup || undefined } : tr
      );
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSyncComplete = (
    newTrades: MetaTraderTrade[],
    accLabel: string,
    accInfo?: SyncedAccountInfo
  ) => {
    setTrades(newTrades);
    setAccountName(accLabel);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newTrades));
      localStorage.setItem(LOCAL_STORAGE_ACC, accLabel);
    } catch {
      // ignore
    }
    if (accInfo) {
      setSyncedAccountInfo(accInfo);
      try {
        localStorage.setItem(LOCAL_STORAGE_SYNCED_INFO, JSON.stringify(accInfo));
      } catch {
        // ignore
      }
      const totalPnl = newTrades.reduce((s, tr) => s + tr.netProfit, 0);
      let derivedSize = accountSize;
      if (accInfo.initial_deposit && accInfo.initial_deposit > 0) {
        derivedSize = accInfo.initial_deposit;
      } else if (accInfo.balance && accInfo.balance > 0) {
        const diff = accInfo.balance - totalPnl;
        derivedSize = diff > 0 ? Number(diff.toFixed(2)) : accInfo.balance;
      }
      if (derivedSize > 0) {
        setAccountSize(derivedSize);
        try {
          localStorage.setItem(LOCAL_STORAGE_ACC_SIZE, derivedSize.toString());
        } catch {
          // ignore
        }
      }
    }
  };

  // Account & performance calculations
  const metrics = useMemo(() => calculateAccountMetrics(trades), [trades]);
  const sessionStats = useMemo(() => calculateSessionStats(trades), [trades]);
  const symbolStats = useMemo(() => calculateSymbolStats(trades), [trades]);
  const setupStats = useMemo(() => calculateSetupStats(trades), [trades]);
  const mistakeStats = useMemo(() => calculateMistakeStats(trades), [trades]);
  const currentBalance =
    syncedAccountInfo?.balance && syncedAccountInfo.balance > 0
      ? syncedAccountInfo.balance
      : accountSize + metrics.netProfit;
  const currentEquity =
    syncedAccountInfo?.equity && syncedAccountInfo.equity > 0
      ? syncedAccountInfo.equity
      : currentBalance;
  const freeMargin =
    syncedAccountInfo?.margin_free && syncedAccountInfo.margin_free > 0
      ? syncedAccountInfo.margin_free
      : currentEquity;
  const usedMargin = syncedAccountInfo?.margin ?? 0;
  const isNetPositive = metrics.netProfit >= 0;

  // Filtered & sorted trades
  const filteredTrades = useMemo(() => {
    return trades.filter((tr) => {
      const closeDay = tr.closeTime.slice(0, 10);
      const openDay = tr.openTime.slice(0, 10);
      if (selectedDate && closeDay !== selectedDate && openDay !== selectedDate) {
        return false;
      }
      if (dateFrom && closeDay < dateFrom) {
        return false;
      }
      if (dateTo && closeDay > dateTo) {
        return false;
      }
      if (directionFilter !== 'ALL' && tr.type !== directionFilter) return false;
      if (outcomeFilter === 'WIN' && tr.netProfit <= 0) return false;
      if (outcomeFilter === 'LOSS' && tr.netProfit > 0) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const qClean = q.replace(/[^a-z0-9]/g, '');
        const symLower = (tr.symbol || '').toLowerCase();
        const symClean = symLower.replace(/[^a-z0-9]/g, '');
        const matchSymbol =
          symLower.includes(q) || (qClean.length > 0 && symClean.includes(qClean));
        const matchTicket = String(tr.ticket || '')
          .toLowerCase()
          .includes(q);
        const matchSetup = (tr.setup || '').toLowerCase().includes(q);
        const matchSession = (tr.session || '').toLowerCase().includes(q);
        if (!matchSymbol && !matchTicket && !matchSetup && !matchSession) {
          return false;
        }
      }
      return true;
    });
  }, [trades, selectedDate, dateFrom, dateTo, directionFilter, outcomeFilter, searchTerm]);

  const sortedTrades = useMemo(() => {
    const copy = [...filteredTrades];
    copy.sort((a, b) => {
      let comp = 0;
      switch (sortField) {
        case 'closeTime':
          comp = new Date(a.closeTime).getTime() - new Date(b.closeTime).getTime();
          break;
        case 'symbol':
          comp = a.symbol.localeCompare(b.symbol);
          break;
        case 'type':
          comp = a.type.localeCompare(b.type);
          break;
        case 'lots':
          comp = a.lots - b.lots;
          break;
        case 'closePrice':
          comp = a.closePrice - b.closePrice;
          break;
        case 'pips':
          comp = a.pips - b.pips;
          break;
        case 'netProfit':
          comp = a.netProfit - b.netProfit;
          break;
        case 'session':
          comp = (a.session || '').localeCompare(b.session || '');
          break;
        case 'setup':
          comp = (a.setup || '').localeCompare(b.setup || '');
          break;
      }
      return sortDirection === 'asc' ? comp : -comp;
    });
    return copy;
  }, [filteredTrades, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Cumulative equity curve SVG points for Dashboard
  const equityCurvePoints = useMemo(() => {
    const chronological = [...trades].sort(
      (a, b) => new Date(a.closeTime).getTime() - new Date(b.closeTime).getTime()
    );
    const pts: Array<{
      index: number;
      label: string;
      timestamp: string;
      eq: number;
      netFromStart: number;
      pctFromStart: number;
      trade: MetaTraderTrade | null;
    }> = [
      {
        index: 0,
        label: 'Start',
        timestamp: 'Starting Deposit Baseline',
        eq: accountSize,
        netFromStart: 0,
        pctFromStart: 0,
        trade: null,
      },
    ];
    let running = accountSize;
    chronological.forEach((tr, i) => {
      running += tr.netProfit;
      const eq = Number(running.toFixed(2));
      const netFromStart = Number((eq - accountSize).toFixed(2));
      const pctFromStart =
        accountSize > 0 ? Number(((netFromStart / accountSize) * 100).toFixed(2)) : 0;
      pts.push({
        index: i + 1,
        label: tr.closeTime.slice(5, 10),
        timestamp: `${tr.closeTime.slice(0, 16).replace('T', ' ')} UTC`,
        eq,
        netFromStart,
        pctFromStart,
        trade: tr,
      });
    });
    return pts;
  }, [trades, accountSize]);

  // Calendar data for active month (with 7 day columns + 8th Weekly Total column)
  const calendarData = useMemo(() => {
    const baseDate =
      trades.length > 0
        ? new Date(trades[0].closeTime)
        : new Date(SAMPLE_TRADES[0]?.closeTime || '2026-10-01T00:00:00Z');
    const targetMonth = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth() + calendarMonthOffset,
      1
    );
    const year = targetMonth.getFullYear();
    const month = targetMonth.getMonth();
    const mStr = String(month + 1).padStart(2, '0');
    const monthLabel = targetMonth.toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
    });
    const shortMonth = targetMonth.toLocaleString('en-US', { month: 'short' });

    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const dayMap: Record<
      string,
      { pnl: number; count: number; wins: number; trades: MetaTraderTrade[] }
    > = {};
    trades.forEach((tr) => {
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
      trades: MetaTraderTrade[];
    };

    const cells: CalendarDayCell[] = [];

    for (let i = 0; i < firstDayIdx; i++) {
      cells.push({
        dateStr: null,
        dayNum: null,
        pnl: 0,
        count: 0,
        wins: 0,
        trades: [],
      });
    }

    let monthPnl = 0;
    let monthCount = 0;
    let monthWins = 0;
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
        monthWins += info.wins;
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

    while (cells.length % 7 !== 0) {
      cells.push({
        dateStr: null,
        dayNum: null,
        pnl: 0,
        count: 0,
        wins: 0,
        trades: [],
      });
    }

    const weeks: Array<{
      weekId: string;
      weekNum: number;
      rangeLabel: string;
      days: CalendarDayCell[];
      pnl: number;
      count: number;
      wins: number;
      tradingDays: number;
      trades: MetaTraderTrade[];
    }> = [];

    for (let i = 0; i < cells.length; i += 7) {
      const slice = cells.slice(i, i + 7);
      const validDays = slice.filter((c) => c.dayNum !== null);
      const firstD = validDays[0]?.dayNum ?? 1;
      const lastD = validDays[validDays.length - 1]?.dayNum ?? firstD;
      const weekNum = Math.floor(i / 7) + 1;
      const weekId = `${year}-${mStr}-W${weekNum}`;
      const rangeLabel = `${shortMonth} ${firstD} – ${shortMonth} ${lastD}`;
      const wPnl = Number(
        slice.reduce((sum, c) => sum + c.pnl, 0).toFixed(2)
      );
      const wCount = slice.reduce((sum, c) => sum + c.count, 0);
      const wWins = slice.reduce((sum, c) => sum + c.wins, 0);
      const tradingDays = slice.filter((c) => c.count > 0).length;
      const wTrades = slice.flatMap((c) => c.trades);
      weeks.push({
        weekId,
        weekNum,
        rangeLabel,
        days: slice,
        pnl: wPnl,
        count: wCount,
        wins: wWins,
        tradingDays,
        trades: wTrades,
      });
    }

    return {
      monthLabel,
      shortMonth,
      cells,
      weeks,
      monthPnl: Number(monthPnl.toFixed(2)),
      monthCount,
      monthWins,
      greenDays,
      redDays,
    };
  }, [trades, calendarMonthOffset]);

  if (!isLoaded) return null;

  const navItems: { id: Demo2Tab; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
    { id: 'trades', label: 'Trade Ledger', icon: List, count: trades.length },
    { id: 'replay', label: 'Backtest Replay', icon: PlaySquare },
    { id: 'playbook', label: 'Strategies', icon: BookOpen, count: allAvailableStrategies.length },
    { id: 'accounts', label: 'MT5 Daemon', icon: Server },
  ];

  const tabTitles: Record<Demo2Tab, string> = {
    dashboard: 'Account Overview & Performance Ledger',
    calendar: 'Daily Return Matrix',
    trades: 'Verified Execution Ledger',
    replay: 'Backtest Replay & Execution Studio',
    playbook: 'Strategies & Execution Checklists',
    accounts: 'MT5 Terminal Connection & Capital',
  };

  return (
    <div
      data-demo2-scale={fontScale}
      className="h-screen w-screen overflow-hidden flex select-none"
      style={{ backgroundColor: t.bg, color: t.text }}
    >
      {/* Dynamic Desktop Font Size Scale Rules for /studio */}
      <style>{`
        [data-demo2-scale="12px"] .text-xs { font-size: 12px !important; line-height: 1.45 !important; }
        [data-demo2-scale="12px"] .text-sm { font-size: 13.5px !important; line-height: 1.45 !important; }
        [data-demo2-scale="12px"] .text-base { font-size: 16px !important; line-height: 1.35 !important; }
        [data-demo2-scale="12px"] .text-lg { font-size: 18px !important; line-height: 1.3 !important; }

        [data-demo2-scale="13.5px"] .text-xs { font-size: 13.5px !important; line-height: 1.45 !important; }
        [data-demo2-scale="13.5px"] .text-sm { font-size: 15px !important; line-height: 1.45 !important; }
        [data-demo2-scale="13.5px"] .text-base { font-size: 17.5px !important; line-height: 1.35 !important; }
        [data-demo2-scale="13.5px"] .text-lg { font-size: 20px !important; line-height: 1.3 !important; }

        [data-demo2-scale="15px"] .text-xs { font-size: 15px !important; line-height: 1.45 !important; }
        [data-demo2-scale="15px"] .text-sm { font-size: 16.5px !important; line-height: 1.45 !important; }
        [data-demo2-scale="15px"] .text-base { font-size: 19px !important; line-height: 1.35 !important; }
        [data-demo2-scale="15px"] .text-lg { font-size: 22px !important; line-height: 1.3 !important; }

        [data-demo2-scale="16.5px"] .text-xs { font-size: 16.5px !important; line-height: 1.45 !important; }
        [data-demo2-scale="16.5px"] .text-sm { font-size: 18px !important; line-height: 1.45 !important; }
        [data-demo2-scale="16.5px"] .text-base { font-size: 21px !important; line-height: 1.35 !important; }
        [data-demo2-scale="16.5px"] .text-lg { font-size: 24px !important; line-height: 1.3 !important; }

        [data-demo2-scale="18px"] .text-xs { font-size: 18px !important; line-height: 1.45 !important; }
        [data-demo2-scale="18px"] .text-sm { font-size: 20px !important; line-height: 1.45 !important; }
        [data-demo2-scale="18px"] .text-base { font-size: 23px !important; line-height: 1.35 !important; }
        [data-demo2-scale="18px"] .text-lg { font-size: 27px !important; line-height: 1.3 !important; }

        /* Full suppression of browser scrollbar sliders */
        ::-webkit-scrollbar {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
        }
        * {
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
      `}</style>

      {/* =================================================================== */}
      {/* LEFT DOCKED NAVIGATION RAIL (COLLAPSIBLE: FULL w-56 vs ICON RAIL w-14) */}
      {/* =================================================================== */}
      <aside
        className={`h-full border-r flex flex-col justify-between shrink-0 transition-all duration-200 select-none ${
          isSidebarOpen ? 'w-56' : 'w-14'
        }`}
        style={{ backgroundColor: t.panel, borderColor: t.border }}
      >
        <div>
          {/* Terminal Brand Header */}
          {isSidebarOpen ? (
            <div
              className="min-h-11 py-2 px-3 border-b flex items-center justify-between text-sm"
              style={{ borderColor: t.border }}
            >
              <Link
                href="/"
                className="flex items-center gap-2 hover:opacity-90 transition"
                title="Back to OmegaReplay Home"
              >
                <span
                  className="w-5 h-5 rounded-xs flex items-center justify-center text-[11px] font-bold"
                  style={{
                    ...MONO,
                    backgroundColor: t.accent,
                    color: t.accentText,
                  }}
                >
                  Ω
                </span>
                <span className="font-semibold tracking-tight text-xs">OMEGAREPLAY</span>
              </Link>
              <button
                onClick={handleToggleSidebar}
                className="p-1 rounded-xs cursor-pointer hover:opacity-80 transition"
                style={{ color: t.muted }}
                title="Collapse sidebar to icon rail"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div
              className="min-h-11 py-2 px-1 border-b flex items-center justify-center text-sm"
              style={{ borderColor: t.border }}
            >
              <button
                onClick={handleToggleSidebar}
                className="p-1.5 rounded-xs cursor-pointer hover:opacity-80 transition"
                style={{ color: t.muted }}
                title="Expand sidebar"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Navigation Links */}
          <nav className={isSidebarOpen ? 'p-2 space-y-1 text-sm' : 'p-1.5 space-y-1.5 flex flex-col items-center'}>
            {navItems.map((item) => {
              const active = activeTab === item.id && !activeTradeModal;
              if (isSidebarOpen) {
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setActiveTradeModal(null);
                    }}
                    className="w-full px-3 py-2 rounded-xs flex items-center justify-between transition cursor-pointer text-xs"
                    style={{
                      backgroundColor: active ? t.accent : 'transparent',
                      color: active ? t.accentText : t.muted,
                      fontWeight: active ? 500 : 400,
                    }}
                    title={item.label}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <item.icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.count !== undefined && (
                      <span
                        className="text-[11px] px-1 py-0.2 rounded-xs"
                        style={{
                          ...MONO,
                          backgroundColor: active ? 'rgba(255,255,255,0.2)' : 'transparent',
                          color: active ? t.accentText : t.muted,
                        }}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              }

              // Collapsed Mini Icon Rail Button
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setActiveTradeModal(null);
                  }}
                  className="w-10 h-10 rounded-xs flex items-center justify-center transition cursor-pointer relative"
                  style={{
                    backgroundColor: active ? t.accent : 'transparent',
                    color: active ? t.accentText : t.muted,
                  }}
                  title={item.label + (item.count !== undefined ? ` (${item.count})` : '')}
                >
                  <item.icon className="w-4 h-4" />
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: active ? t.accentText : t.accent }}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Docked Account & Sync Rail */}
        {isSidebarOpen ? (
          <div className="w-full border-t text-xs" style={{ borderColor: t.border }}>
            <div className="p-3 border-b" style={{ borderColor: t.border }}>
              <div className="flex items-center justify-between" style={{ color: t.muted }}>
                <span>MT5 Live</span>
                <span style={{ color: t.bull, ...MONO }}>● Connected</span>
              </div>
              <div className="mt-1 truncate font-medium text-xs" style={MONO}>
                {accountName}
              </div>
              <div
                className="mt-0.5 font-medium text-xs"
                style={{ ...MONO, color: isNetPositive ? t.bull : t.bear }}
              >
                ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
            </div>

            <div className="p-2.5 space-y-1.5">
              <button
                onClick={() => {
                  setSyncModalTab('mt5');
                  setIsSyncModalOpen(true);
                }}
                className="w-full py-1.5 px-3 rounded-xs text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: t.accent,
                  color: t.accentText,
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync MT5</span>
              </button>

              <div className="flex items-center justify-between pt-1 px-1 text-[11px]" style={{ color: t.muted }}>
                <Link href="/demo" className="hover:underline">
                  /demo
                </Link>
                <span>·</span>
                <Link href="/" className="hover:underline">
                  Classic
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full border-t p-2 flex flex-col items-center gap-2" style={{ borderColor: t.border }}>
            <div
              className="w-2.5 h-2.5 rounded-full cursor-pointer animate-pulse"
              style={{ backgroundColor: t.bull }}
              title={`MT5 Live: ${accountName} ($${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })})`}
            />
            <button
              onClick={() => {
                setSyncModalTab('mt5');
                setIsSyncModalOpen(true);
              }}
              className="p-2 rounded-xs cursor-pointer hover:opacity-80 transition"
              style={{ color: t.muted }}
              title="Sync MT5 Live Data"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </aside>

      {/* =================================================================== */}
      {/* RIGHT WORKSPACE AREA                                                */}
      {/* =================================================================== */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Terminal Bar with Sidebar Toggle, Breadcrumb, Font & Theme */}
        <header
          className="h-10 px-3 border-b flex items-center justify-between gap-2.5 text-xs shrink-0 select-none overflow-hidden"
          style={{ backgroundColor: t.panel, borderColor: t.border }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={handleToggleSidebar}
              className="p-1 rounded-xs transition cursor-pointer flex items-center justify-center shrink-0"
              style={{
                backgroundColor: t.bg,
                color: isSidebarOpen ? t.text : t.muted,
                border: `1px solid ${t.border}`,
              }}
              title={isSidebarOpen ? 'Collapse sidebar' : 'Open sidebar'}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeft className="w-4 h-4" />}
            </button>

            {activeTradeModal ? (
              <>
                <button
                  onClick={() => setActiveTradeModal(null)}
                  className="hover:underline cursor-pointer truncate"
                  style={{ color: t.muted }}
                >
                  {tabTitles[activeTab]}
                </button>
                <span style={{ color: t.muted }}>/</span>
                <span className="font-medium truncate" style={MONO}>
                  Trade Inspection · {activeTradeModal.symbol} #{activeTradeModal.ticket}
                </span>
              </>
            ) : (
              <>
                <span className="font-medium truncate">{tabTitles[activeTab]}</span>
              </>
            )}
          </div>

          {/* Right: Compact Font Switcher + Surface Switcher + Import */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Desktop Font Scale Dropdown */}
            <div className="flex items-center gap-1" style={MONO}>
              <span className="hidden sm:inline" style={{ color: t.muted }}>Font:</span>
              <select
                value={fontScale}
                onChange={(e) => handleSetFontScale(e.target.value as FontScaleId)}
                className="px-2 py-0.5 rounded-xs text-xs focus:outline-none cursor-pointer"
                style={{
                  backgroundColor: t.bg,
                  color: t.text,
                  border: `1px solid ${t.border}`,
                }}
                title="Desktop font size scaling"
              >
                {FONT_SCALES.map((fs) => (
                  <option key={fs.id} value={fs.id}>
                    {fs.label} ({fs.desc})
                  </option>
                ))}
              </select>
            </div>

            <span style={{ color: t.border }}>|</span>

            {/* Surface Theme Switcher */}
            <div className="flex items-center rounded-xs overflow-hidden" style={{ border: `1px solid ${t.border}` }}>
              {(['slate', 'carbon', 'daylight'] as const).map((mode) => {
                const active = themeId === mode;
                return (
                  <button
                    key={mode}
                    onClick={() => handleSetTheme(mode)}
                    className="px-2 py-0.5 capitalize transition cursor-pointer text-xs"
                    style={{
                      backgroundColor: active ? t.accent : t.bg,
                      color: active ? t.accentText : t.muted,
                      fontWeight: active ? 500 : 400,
                    }}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => {
                setSyncModalTab('upload');
                setIsSyncModalOpen(true);
              }}
              className="px-2.5 py-0.5 rounded-xs flex items-center gap-1 cursor-pointer text-xs"
              style={{
                backgroundColor: t.bg,
                color: t.text,
                border: `1px solid ${t.border}`,
              }}
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import</span>
            </button>
          </div>
        </header>

        {/* ================================================================= */}
        {/* FULL-PAGE TRADE INSPECTION VIEW (WHEN A TRADE IS SELECTED)        */}
        {/* ================================================================= */}
        {activeTradeModal ? (
          <Demo2TradeModal
            trade={activeTradeModal}
            theme={t}
            onClose={() => setActiveTradeModal(null)}
            onSave={handleSaveTrade}
            customSetups={customSetups}
            availableStrategies={allAvailableStrategies}
            onAddCustomSetup={(name) => handleAddCustomSetup(name)}
            onRemoveCustomSetup={handleRemoveCustomSetup}
            tradeIndex={sortedTrades.findIndex((tr) => tr.id === activeTradeModal.id)}
            totalTrades={sortedTrades.length}
            onPrevTrade={() => {
              const idx = sortedTrades.findIndex((tr) => tr.id === activeTradeModal.id);
              if (idx > 0) setActiveTradeModal(sortedTrades[idx - 1]);
            }}
            onNextTrade={() => {
              const idx = sortedTrades.findIndex((tr) => tr.id === activeTradeModal.id);
              if (idx >= 0 && idx < sortedTrades.length - 1) {
                setActiveTradeModal(sortedTrades[idx + 1]);
              }
            }}
            onNavigateToStrategy={() => {
              setActiveTradeModal(null);
              setActiveTab('playbook');
              setIsCreatingStrategy(true);
            }}
          />
        ) : (
          <>
            {/* ================================================================= */}
            {/* VIEW 1: BAR-BY-BAR REPLAY STUDIO                                  */}
            {/* ================================================================= */}
            {activeTab === 'replay' && (
          <Demo2ReplayStudio
            theme={t}
            strategies={allAvailableStrategies}
            initialSymbol={initialReplaySymbol}
            initialTimeframe={initialReplayTf}
            onLogToJournal={(simTrade: ClosedReplayTrade) => {
              const newJournalTrade: MetaTraderTrade = {
                id: simTrade.id,
                ticket: String(Math.floor(90000000 + Math.random() * 9000000)),
                symbol: simTrade.symbol,
                type: simTrade.type,
                lots: simTrade.lots,
                openPrice: simTrade.entryPrice,
                closePrice: simTrade.closePrice,
                stopLoss: simTrade.slPrice,
                takeProfit: simTrade.tpPrice,
                openTime: simTrade.entryTime,
                closeTime: simTrade.closeTime,
                commission: 0,
                swap: 0,
                grossProfit: simTrade.netProfit,
                netProfit: simTrade.netProfit,
                pips: Number(
                  Math.abs(simTrade.closePrice - simTrade.entryPrice).toFixed(2)
                ),
                session: 'New York',
                setup: simTrade.setup,
                mistakes: [],
                followedRules: true,
                notes: `[Replay Backtest · ${simTrade.timeframe}] Exit: ${simTrade.exitReason} (${
                  simTrade.rMultiple >= 0 ? '+' : ''
                }${simTrade.rMultiple}R)`,
              };
              setTrades((prev) => {
                const updated = [newJournalTrade, ...prev];
                localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
                return updated;
              });
            }}
          />
        )}

        {/* ================================================================= */}
        {/* VIEW 2: OVERVIEW & PERFORMANCE LEDGER                             */}
        {/* ================================================================= */}
        {activeTab === 'dashboard' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
            {/* Flush 6-Cell Hairline KPI Ribbon */}
            <div
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border-b text-xs shrink-0"
              style={{ backgroundColor: t.panel, borderColor: t.border }}
            >
              <div className="p-3 border-r" style={{ borderColor: t.border }}>
                <div style={{ color: t.muted }}>Initial deposit</div>
                <div className="text-base font-medium mt-1" style={MONO}>
                  ${accountSize.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>

              <div className="p-3 border-r" style={{ borderColor: t.border }}>
                <div style={{ color: t.muted }}>Current equity</div>
                <div
                  className="text-base font-medium mt-1"
                  style={{ ...MONO, color: isNetPositive ? t.bull : t.bear }}
                >
                  ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>

              <div className="p-3 border-r" style={{ borderColor: t.border }}>
                <div style={{ color: t.muted }}>Net realized P&amp;L</div>
                <div
                  className="text-base font-medium mt-1"
                  style={{ ...MONO, color: isNetPositive ? t.bull : t.bear }}
                >
                  {isNetPositive ? '+' : '-'}$
                  {Math.abs(metrics.netProfit).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                  })}
                </div>
              </div>

              <div className="p-3 border-r" style={{ borderColor: t.border }}>
                <div style={{ color: t.muted }}>Win rate</div>
                <div className="text-base font-medium mt-1" style={MONO}>
                  {metrics.winRate}%{' '}
                  <span className="text-xs font-normal" style={{ color: t.muted }}>
                    ({metrics.winningTrades}W/{metrics.losingTrades}L)
                  </span>
                </div>
              </div>

              <div className="p-3 border-r" style={{ borderColor: t.border }}>
                <div style={{ color: t.muted }}>Profit factor</div>
                <div className="text-base font-medium mt-1" style={MONO}>
                  {metrics.profitFactor > 900 ? '∞' : metrics.profitFactor.toFixed(2)}
                </div>
              </div>

              <div className="p-3">
                <div style={{ color: t.muted }}>Expectancy / trade</div>
                <div
                  className="text-base font-medium mt-1"
                  style={{
                    ...MONO,
                    color: metrics.expectancy >= 0 ? t.bull : t.bear,
                  }}
                >
                  {metrics.expectancy >= 0 ? '+' : '-'}$
                  {Math.abs(metrics.expectancy).toFixed(2)}
                </div>
              </div>
            </div>

            {/* Split Pane: Left = Theme-Aware Equity Curve, Right = Account Specs */}
            <div
              className="grid grid-cols-1 lg:grid-cols-12 border-b shrink-0"
              style={{ borderColor: t.border }}
            >
              {/* Equity Curve Pane */}
              <div
                className="lg:col-span-8 p-4 border-b lg:border-b-0 lg:border-r flex flex-col justify-between"
                style={{ borderColor: t.border, backgroundColor: t.bg }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="font-medium">Cumulative equity curve</span>
                    <span style={{ color: t.muted, ...MONO }}>
                      Baseline: ${accountSize.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* Live Hover Readout or Default Summary */}
                  {hoveredEqIndex !== null && equityCurvePoints[hoveredEqIndex] ? (
                    (() => {
                      const hp = equityCurvePoints[hoveredEqIndex];
                      const isAbove = hp.netFromStart >= 0;
                      return (
                        <div className="flex flex-wrap items-center gap-3 text-xs" style={MONO}>
                          <span style={{ color: t.muted }}>{hp.timestamp}</span>
                          {hp.trade && (
                            <span>
                              <strong style={{ color: t.text }}>{hp.trade.symbol}</strong>{' '}
                              <span
                                style={{
                                  color: hp.trade.type === 'BUY' ? t.bull : t.bear,
                                }}
                              >
                                {hp.trade.type} {hp.trade.lots.toFixed(2)}L
                              </span>{' '}
                              <span
                                style={{
                                  color: hp.trade.netProfit >= 0 ? t.bull : t.bear,
                                }}
                              >
                                ({hp.trade.netProfit >= 0 ? '+' : '-'}$
                                {Math.abs(hp.trade.netProfit).toFixed(2)})
                              </span>
                            </span>
                          )}
                          <span>
                            Eq:{' '}
                            <strong style={{ color: isAbove ? t.bull : t.bear }}>
                              ${hp.eq.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </strong>{' '}
                            ({isAbove ? '+' : ''}
                            {hp.pctFromStart.toFixed(2)}%)
                          </span>
                        </div>
                      );
                    })()
                  ) : (
                    <span style={{ color: t.muted, ...MONO }}>
                      Hover curve to inspect trade-by-trade equity · {trades.length} executions
                    </span>
                  )}
                </div>

                <div className="h-56 w-full relative">
                  {(() => {
                    const vals = equityCurvePoints.map((p) => p.eq);
                    const rawMin = Math.min(accountSize, ...vals);
                    const rawMax = Math.max(accountSize, ...vals);
                    const pad = Math.max(50, (rawMax - rawMin) * 0.12);
                    const minEq = rawMin - pad;
                    const maxEq = rawMax + pad;
                    const span = Math.max(1, maxEq - minEq);
                    const W = 800;
                    const H = 220;
                    const padX = 12;

                    const getX = (idx: number) =>
                      equityCurvePoints.length > 1
                        ? padX +
                          (idx / (equityCurvePoints.length - 1)) * (W - padX * 2)
                        : W / 2;
                    const getY = (val: number) =>
                      H - ((val - minEq) / span) * (H - 28) - 14;

                    const baseY = getY(accountSize);

                    const lineD = equityCurvePoints
                      .map((pt, idx) => {
                        const x = getX(idx).toFixed(1);
                        const y = getY(pt.eq).toFixed(1);
                        return idx === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
                      })
                      .join(' ');

                    const firstX = getX(0).toFixed(1);
                    const lastX = getX(equityCurvePoints.length - 1).toFixed(1);
                    const areaD = `${lineD} L ${lastX} ${baseY.toFixed(1)} L ${firstX} ${baseY.toFixed(1)} Z`;

                    const hoveredPt =
                      hoveredEqIndex !== null ? equityCurvePoints[hoveredEqIndex] : null;
                    const hoveredX =
                      hoveredEqIndex !== null ? getX(hoveredEqIndex) : null;
                    const hoveredY =
                      hoveredPt !== null ? getY(hoveredPt.eq) : null;

                    return (
                      <>
                        <svg
                          viewBox={`0 0 ${W} ${H}`}
                          className="w-full h-full overflow-visible cursor-crosshair"
                          preserveAspectRatio="none"
                          onMouseMove={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const relX = ((e.clientX - rect.left) / rect.width) * W;
                            const ratio = Math.max(
                              0,
                              Math.min(1, (relX - padX) / (W - padX * 2))
                            );
                            const idx = Math.round(
                              ratio * (equityCurvePoints.length - 1)
                            );
                            setHoveredEqIndex(idx);
                          }}
                          onMouseLeave={() => setHoveredEqIndex(null)}
                          onClick={() => {
                            if (hoveredPt?.trade) {
                              setActiveTradeModal(hoveredPt.trade);
                            }
                          }}
                        >
                          <defs>
                            {/* Clip above baseline (Green profit zone) */}
                            <clipPath id="demo2-clip-above">
                              <rect x="0" y="0" width={W} height={Math.max(0, baseY)} />
                            </clipPath>
                            {/* Clip below baseline (Red drawdown zone) */}
                            <clipPath id="demo2-clip-below">
                              <rect
                                x="0"
                                y={baseY}
                                width={W}
                                height={Math.max(0, H - baseY)}
                              />
                            </clipPath>

                            <linearGradient id="demo2-grad-bull" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={t.bull} stopOpacity="0.32" />
                              <stop offset="100%" stopColor={t.bull} stopOpacity="0.04" />
                            </linearGradient>

                            <linearGradient id="demo2-grad-bear" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={t.bear} stopOpacity="0.04" />
                              <stop offset="100%" stopColor={t.bear} stopOpacity="0.32" />
                            </linearGradient>
                          </defs>

                          {/* Subtle horizontal grid lines */}
                          {[0.2, 0.5, 0.8].map((ratio, idx) => (
                            <line
                              key={idx}
                              x1={0}
                              y1={H * ratio}
                              x2={W}
                              y2={H * ratio}
                              stroke={t.border}
                              strokeDasharray="2 4"
                              strokeWidth="1"
                            />
                          ))}

                          {/* GREEN AREA & LINE (Above Horizontal Baseline) */}
                          <g clipPath="url(#demo2-clip-above)">
                            <path d={areaD} fill="url(#demo2-grad-bull)" />
                            <path
                              d={lineD}
                              fill="none"
                              stroke={t.bull}
                              strokeWidth="2.2"
                              strokeLinejoin="round"
                            />
                          </g>

                          {/* RED AREA & LINE (Below Horizontal Baseline) */}
                          <g clipPath="url(#demo2-clip-below)">
                            <path d={areaD} fill="url(#demo2-grad-bear)" />
                            <path
                              d={lineD}
                              fill="none"
                              stroke={t.bear}
                              strokeWidth="2.2"
                              strokeLinejoin="round"
                            />
                          </g>

                          {/* Horizontal Starting Balance Baseline */}
                          <line
                            x1={0}
                            y1={baseY}
                            x2={W}
                            y2={baseY}
                            stroke={t.muted}
                            strokeDasharray="5 4"
                            strokeWidth="1.2"
                          />

                          {/* Hover Crosshair & Active Point */}
                          {hoveredX !== null && hoveredY !== null && hoveredPt && (
                            <g>
                              <line
                                x1={hoveredX}
                                y1={0}
                                x2={hoveredX}
                                y2={H}
                                stroke={t.muted}
                                strokeDasharray="3 3"
                                strokeWidth="1"
                              />
                              <line
                                x1={0}
                                y1={hoveredY}
                                x2={W}
                                y2={hoveredY}
                                stroke={t.muted}
                                strokeDasharray="3 3"
                                strokeWidth="1"
                              />
                              <circle
                                cx={hoveredX}
                                cy={hoveredY}
                                r={4.5}
                                fill={hoveredPt.netFromStart >= 0 ? t.bull : t.bear}
                                stroke={t.bg}
                                strokeWidth="2"
                              />
                            </g>
                          )}
                        </svg>

                        {/* Floating Tooltip Card on Hover */}
                        {hoveredPt && hoveredX !== null && hoveredY !== null && (
                          <div
                            className="absolute z-20 pointer-events-none px-3 py-2 rounded-xs text-xs shadow-lg"
                            style={{
                              ...MONO,
                              left:
                                hoveredX > W * 0.62
                                  ? `calc(${(hoveredX / W) * 100}% - 230px)`
                                  : `calc(${(hoveredX / W) * 100}% + 12px)`,
                              top: Math.max(8, Math.min(125, (hoveredY / H) * 220 - 30)),
                              backgroundColor: t.panel,
                              border: `1px solid ${
                                hoveredPt.netFromStart >= 0 ? t.bull : t.bear
                              }`,
                              color: t.text,
                              minWidth: '215px',
                            }}
                          >
                            <div
                              className="flex items-center justify-between pb-1 mb-1 border-b"
                              style={{ borderColor: t.border }}
                            >
                              <span style={{ color: t.muted }}>
                                {hoveredPt.index === 0
                                  ? 'Baseline'
                                  : `Trade #${hoveredPt.index}`}
                              </span>
                              <span style={{ color: t.muted }}>
                                {hoveredPt.index === 0
                                  ? 'Start'
                                  : hoveredPt.timestamp.slice(0, 16)}
                              </span>
                            </div>

                            {hoveredPt.trade ? (
                              <div className="space-y-0.5">
                                <div className="flex items-center justify-between">
                                  <span>
                                    <strong>{hoveredPt.trade.symbol}</strong>{' '}
                                    <span
                                      style={{
                                        color:
                                          hoveredPt.trade.type === 'BUY'
                                            ? t.bull
                                            : t.bear,
                                      }}
                                    >
                                      {hoveredPt.trade.type} {hoveredPt.trade.lots.toFixed(2)}L
                                    </span>
                                  </span>
                                  <span
                                    className="font-medium"
                                    style={{
                                      color:
                                        hoveredPt.trade.netProfit >= 0
                                          ? t.bull
                                          : t.bear,
                                    }}
                                  >
                                    {hoveredPt.trade.netProfit >= 0 ? '+' : '-'}$
                                    {Math.abs(hoveredPt.trade.netProfit).toFixed(2)}
                                  </span>
                                </div>
                                <div
                                  className="flex items-center justify-between"
                                  style={{ color: t.muted }}
                                >
                                  <span
                                    style={{
                                      fontFamily: 'var(--font-plex-sans), sans-serif',
                                    }}
                                  >
                                    {hoveredPt.trade.setup || 'Unassigned setup'}
                                  </span>
                                  <span>
                                    {hoveredPt.trade.pips >= 0
                                      ? `+${hoveredPt.trade.pips}`
                                      : hoveredPt.trade.pips}{' '}
                                    pips
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div style={{ color: t.muted }}>Initial account deposit</div>
                            )}

                            <div
                              className="flex items-center justify-between pt-1 mt-1 border-t font-medium"
                              style={{ borderColor: t.border }}
                            >
                              <span style={{ color: t.muted }}>Equity</span>
                              <span
                                style={{
                                  color: hoveredPt.netFromStart >= 0 ? t.bull : t.bear,
                                }}
                              >
                                ${hoveredPt.eq.toLocaleString('en-US', {
                                  minimumFractionDigits: 2,
                                })}{' '}
                                ({hoveredPt.netFromStart >= 0 ? '+' : ''}
                                {hoveredPt.pctFromStart.toFixed(2)}%)
                              </span>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Account Specifications Ledger Pane */}
              <div
                className="lg:col-span-4 flex flex-col justify-between text-xs"
                style={{ backgroundColor: t.panel }}
              >
                <div
                  className="px-3.5 py-2 border-b font-medium flex items-center justify-between"
                  style={{ borderColor: t.border }}
                >
                  <span>Account specifications</span>
                  <span style={{ color: t.bull, ...MONO }}>Normal Account</span>
                </div>

                <div className="divide-y flex-1" style={{ borderColor: t.border }}>
                  {[
                    {
                      k: 'Broker / Server',
                      v: syncedAccountInfo?.company || 'MetaTrader 5 Live',
                    },
                    {
                      k: 'Starting deposit',
                      v: `$${accountSize.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                    },
                    {
                      k: 'Free margin',
                      v: `$${freeMargin.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                    },
                    {
                      k: 'Used margin',
                      v: `$${usedMargin.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                    },
                    {
                      k: 'Leverage',
                      v: syncedAccountInfo?.leverage
                        ? `1:${syncedAccountInfo.leverage}`
                        : '1:100',
                    },
                    {
                      k: 'Gross profit / loss',
                      v: `+$${metrics.grossProfit.toFixed(2)} / -$${metrics.grossLoss.toFixed(2)}`,
                    },
                  ].map((row) => (
                    <div
                      key={row.k}
                      className="px-3.5 py-2 flex items-center justify-between border-b"
                      style={{ borderColor: t.border }}
                    >
                      <span style={{ color: t.muted }}>{row.k}</span>
                      <span style={MONO}>{row.v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Recent Executions Table */}
            <div className="flex-1 flex flex-col min-h-0">
              <div
                className="px-3.5 py-2 border-b flex items-center justify-between text-xs"
                style={{ backgroundColor: t.panel, borderColor: t.border }}
              >
                <span className="font-medium">Recent executions</span>
                <button
                  onClick={() => setActiveTab('trades')}
                  className="cursor-pointer hover:underline"
                  style={{ color: t.accent }}
                >
                  Open full ledger ({trades.length}) →
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr
                      className="border-b"
                      style={{ backgroundColor: t.panel, borderColor: t.border, color: t.muted }}
                    >
                      <th className="py-1.5 px-3.5 font-normal">Close time (UTC)</th>
                      <th className="py-1.5 px-3.5 font-normal">Instrument</th>
                      <th className="py-1.5 px-3.5 font-normal">Side</th>
                      <th className="py-1.5 px-3.5 font-normal">Size</th>
                      <th className="py-1.5 px-3.5 font-normal">Entry → Exit</th>
                      <th className="py-1.5 px-3.5 font-normal">Strategy</th>
                      <th className="py-1.5 px-3.5 font-normal text-right">Pips</th>
                      <th className="py-1.5 px-3.5 font-normal text-right">Net P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody style={MONO}>
                    {trades.slice(0, 8).map((tr) => {
                      const win = tr.netProfit >= 0;
                      return (
                        <tr
                          key={tr.id}
                          onClick={() => setActiveTradeModal(tr)}
                          className="border-b cursor-pointer transition-colors"
                          style={{ borderColor: t.border }}
                        >
                          <td className="py-2 px-3.5" style={{ color: t.muted }}>
                            {tr.closeTime.slice(0, 16).replace('T', ' ')}
                          </td>
                          <td className="py-2 px-3.5 font-medium">{tr.symbol}</td>
                          <td
                            className="py-2 px-3.5 font-medium"
                            style={{ color: tr.type === 'BUY' ? t.bull : t.bear }}
                          >
                            {tr.type}
                          </td>
                          <td className="py-2 px-3.5">{tr.lots.toFixed(2)}</td>
                          <td className="py-2 px-3.5" style={{ color: t.muted }}>
                            {tr.openPrice} → {tr.closePrice}
                          </td>
                          <td
                            className="py-2 px-3.5"
                            style={{
                              fontFamily: 'var(--font-plex-sans), sans-serif',
                              color: tr.setup ? t.text : t.muted,
                            }}
                          >
                            {tr.setup || 'Unassigned'}
                          </td>
                          <td
                            className="py-2 px-3.5 text-right"
                            style={{ color: win ? t.bull : t.bear }}
                          >
                            {tr.pips >= 0 ? `+${tr.pips}` : tr.pips}
                          </td>
                          <td
                            className="py-2 px-3.5 text-right font-medium"
                            style={{ color: win ? t.bull : t.bear }}
                          >
                            {win ? '+' : '-'}${Math.abs(tr.netProfit).toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* VIEW 3: HIGH-DENSITY TRADE LEDGER                                 */}
        {/* ================================================================= */}
        {activeTab === 'trades' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Top Breakdown Section (Sessions | Symbols | Setups | Mistakes) */}
            <div
              className="border-b shrink-0"
              style={{ backgroundColor: t.panel, borderColor: t.border }}
            >
              {/* Breakdown Tab Navigation Strip */}
              <div
                className="min-h-10 py-1.5 px-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                style={{ borderColor: t.border }}
              >
                <div
                  className="flex items-center rounded-xs overflow-x-auto"
                  style={{
                    backgroundColor: t.bg,
                    border: `1px solid ${t.border}`,
                  }}
                >
                  {(
                    [
                      { id: 'session', label: 'Sessions', Icon: Clock },
                      { id: 'symbol', label: 'Symbols', Icon: Layers },
                      { id: 'setup', label: 'Strategy', Icon: BookOpen },
                      { id: 'mistakes', label: 'Mistakes', Icon: AlertOctagon },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = ledgerBreakdownTab === id;
                    return (
                      <button
                        key={id}
                        onClick={() => setLedgerBreakdownTab(id)}
                        className="flex items-center gap-1.5 px-3 py-1 text-xs transition shrink-0 whitespace-nowrap cursor-pointer border-r last:border-r-0"
                        style={{
                          backgroundColor: active ? t.accent : t.bg,
                          color: active ? t.accentText : t.muted,
                          borderColor: t.border,
                          fontWeight: active ? 500 : 400,
                        }}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="text-xs hidden sm:block" style={{ color: t.muted }}>
                  Aggregated behavioral and asset metrics
                </div>
              </div>

              {/* Breakdown Content Area */}
              <div style={{ backgroundColor: t.bg }}>
                {/* Tab 1: Sessions */}
                {ledgerBreakdownTab === 'session' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4">
                    {sessionStats.map((s, idx) => (
                      <div
                        key={s.session}
                        className={`p-3.5 border-r last:border-r-0 text-xs ${
                          idx < 2 ? 'border-b sm:border-b-0' : ''
                        }`}
                        style={{ borderColor: t.border }}
                      >
                        <div className="flex items-center justify-between font-medium">
                          <span>{s.session}</span>
                          <span
                            className="font-normal"
                            style={{ ...MONO, color: t.muted }}
                          >
                            {s.trades} trd{s.trades !== 1 ? 's' : ''}
                          </span>
                        </div>
                        <div
                          className="text-base font-medium mt-1.5"
                          style={{
                            ...MONO,
                            color: s.netProfit >= 0 ? t.bull : t.bear,
                          }}
                        >
                          {s.netProfit >= 0 ? '+' : '-'}$
                          {Math.abs(s.netProfit).toFixed(0)}
                        </div>
                        <div
                          className="mt-1 flex items-center justify-between"
                          style={{ color: t.muted }}
                        >
                          <span>Win Rate:</span>
                          <span
                            className="font-medium"
                            style={{ ...MONO, color: t.text }}
                          >
                            {s.winRate}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Tab 2: Symbols */}
                {ledgerBreakdownTab === 'symbol' && (
                  <div className="overflow-x-auto max-h-48 overflow-y-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr
                          className="border-b"
                          style={{
                            backgroundColor: t.panel,
                            borderColor: t.border,
                            color: t.muted,
                          }}
                        >
                          <th className="py-1.5 px-3.5 font-normal">Symbol</th>
                          <th className="py-1.5 px-3.5 font-normal">Trades</th>
                          <th className="py-1.5 px-3.5 font-normal">Total lots</th>
                          <th className="py-1.5 px-3.5 font-normal">Pips</th>
                          <th className="py-1.5 px-3.5 font-normal">Win rate</th>
                          <th className="py-1.5 px-3.5 font-normal text-right">
                            Net P&amp;L
                          </th>
                        </tr>
                      </thead>
                      <tbody style={MONO}>
                        {symbolStats.map((sym) => (
                          <tr
                            key={sym.symbol}
                            className="border-b last:border-b-0"
                            style={{ borderColor: t.border }}
                          >
                            <td className="py-2 px-3.5 font-medium">
                              {sym.symbol}
                            </td>
                            <td className="py-2 px-3.5">{sym.trades}</td>
                            <td
                              className="py-2 px-3.5"
                              style={{ color: t.muted }}
                            >
                              {sym.lots} lots
                            </td>
                            <td className="py-2 px-3.5">
                              {sym.pips >= 0 ? `+${sym.pips}` : sym.pips}
                            </td>
                            <td className="py-2 px-3.5">
                              <div className="flex items-center gap-2">
                                <div
                                  className="w-14 h-1.5 rounded-xs overflow-hidden"
                                  style={{ backgroundColor: t.panel }}
                                >
                                  <div
                                    className="h-full"
                                    style={{
                                      width: `${sym.winRate}%`,
                                      backgroundColor: t.bull,
                                    }}
                                  />
                                </div>
                                <span>{sym.winRate}%</span>
                              </div>
                            </td>
                            <td
                              className="py-2 px-3.5 text-right font-medium"
                              style={{
                                color: sym.netProfit >= 0 ? t.bull : t.bear,
                              }}
                            >
                              {sym.netProfit >= 0 ? '+' : '-'}$
                              {Math.abs(sym.netProfit).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Tab 3: Setups */}
                {ledgerBreakdownTab === 'setup' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4">
                    {setupStats.map((st) => (
                      <div
                        key={st.setup}
                        className="p-3.5 border-r border-b sm:border-b-0 last:border-r-0 text-xs"
                        style={{ borderColor: t.border }}
                      >
                        <div className="font-medium truncate">{st.setup}</div>
                        <div
                          className="text-base font-medium mt-1.5"
                          style={{
                            ...MONO,
                            color: st.netProfit >= 0 ? t.bull : t.bear,
                          }}
                        >
                          {st.netProfit >= 0 ? '+' : '-'}$
                          {Math.abs(st.netProfit).toFixed(0)}
                        </div>
                        <div
                          className="mt-1 flex items-center justify-between"
                          style={{ color: t.muted }}
                        >
                          <span style={MONO}>
                            {st.trades} trd{st.trades !== 1 ? 's' : ''}
                          </span>
                          <span
                            className="font-medium"
                            style={{ ...MONO, color: t.bull }}
                          >
                            {st.winRate}% Win
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Tab 4: Mistakes */}
                {ledgerBreakdownTab === 'mistakes' && (
                  <div>
                    {mistakeStats.length === 0 ? (
                      <div
                        className="py-5 text-center text-xs"
                        style={{ color: t.muted }}
                      >
                        No mistakes logged! Great discipline.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3">
                        {mistakeStats.map((m) => (
                          <div
                            key={m.mistake}
                            className="p-3.5 border-r border-b sm:border-b-0 last:border-r-0 text-xs"
                            style={{ borderColor: t.border }}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className="font-medium"
                                style={{ color: t.bear }}
                              >
                                {m.mistake}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded-xs text-xs"
                                style={{
                                  ...MONO,
                                  backgroundColor: t.panel,
                                  color: t.bear,
                                  border: `1px solid ${t.border}`,
                                }}
                              >
                                {m.count}x occurred
                              </span>
                            </div>
                            <div
                              className="text-base font-medium mt-1.5"
                              style={{ ...MONO, color: t.bear }}
                            >
                              -${m.totalLoss.toFixed(2)}
                            </div>
                            <div className="mt-0.5" style={{ color: t.muted }}>
                              Direct capital drained
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Filter Strip */}
            <div
              className="min-h-10 py-1.5 px-3 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
              style={{ backgroundColor: t.panel, borderColor: t.border }}
            >
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                {/* Case-insensitive Symbol / Ticket / Strategy Search */}
                <div className="relative flex-1 max-w-sm">
                  <Search
                    className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                    style={{ color: t.muted }}
                  />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search symbol (e.g. xauusd / EURUSD), ticket, or strategy..."
                    className="w-full pl-8 pr-7 py-1 rounded-xs text-xs focus:outline-none"
                    style={{
                      backgroundColor: t.bg,
                      color: t.text,
                      border: `1px solid ${t.border}`,
                    }}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      title="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                      style={{ color: t.muted }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Date Range Filter (From -> To) */}
                <div className="flex flex-wrap items-center gap-1.5" style={MONO}>
                  <span style={{ color: t.muted }}>From:</span>
                  <input
                    type="date"
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      if (selectedDate) setSelectedDate(null);
                    }}
                    className="px-2 py-0.5 rounded-xs text-xs focus:outline-none cursor-pointer"
                    style={{
                      backgroundColor: t.bg,
                      color: dateFrom ? t.text : t.muted,
                      border: `1px solid ${dateFrom ? t.accent : t.border}`,
                      colorScheme: t.id === 'daylight' ? 'light' : 'dark',
                    }}
                  />
                  <span style={{ color: t.muted }}>To:</span>
                  <input
                    type="date"
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      if (selectedDate) setSelectedDate(null);
                    }}
                    className="px-2 py-0.5 rounded-xs text-xs focus:outline-none cursor-pointer"
                    style={{
                      backgroundColor: t.bg,
                      color: dateTo ? t.text : t.muted,
                      border: `1px solid ${dateTo ? t.accent : t.border}`,
                      colorScheme: t.id === 'daylight' ? 'light' : 'dark',
                    }}
                  />
                  {(dateFrom || dateTo || selectedDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDateFrom('');
                        setDateTo('');
                        setSelectedDate(null);
                      }}
                      title="Clear date range filter"
                      className="px-2 py-0.5 rounded-xs text-xs flex items-center gap-1 cursor-pointer"
                      style={{
                        backgroundColor: t.bg,
                        color: t.text,
                        border: `1px solid ${t.border}`,
                      }}
                    >
                      <span>Clear</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2" style={MONO}>
                <div
                  className="flex items-center rounded-xs overflow-hidden"
                  style={{ border: `1px solid ${t.border}` }}
                >
                  {(['ALL', 'BUY', 'SELL'] as const).map((dir) => (
                    <button
                      key={dir}
                      onClick={() => setDirectionFilter(dir)}
                      className="px-2 py-0.5 text-xs cursor-pointer"
                      style={{
                        backgroundColor: directionFilter === dir ? t.accent : t.bg,
                        color: directionFilter === dir ? t.accentText : t.muted,
                      }}
                    >
                      {dir}
                    </button>
                  ))}
                </div>

                <div
                  className="flex items-center rounded-xs overflow-hidden"
                  style={{ border: `1px solid ${t.border}` }}
                >
                  {(['ALL', 'WIN', 'LOSS'] as const).map((out) => (
                    <button
                      key={out}
                      onClick={() => setOutcomeFilter(out)}
                      className="px-2 py-0.5 text-xs cursor-pointer"
                      style={{
                        backgroundColor: outcomeFilter === out ? t.accent : t.bg,
                        color: outcomeFilter === out ? t.accentText : t.muted,
                      }}
                    >
                      {out}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tabular Spreadsheet Ledger */}
            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10">
                  <tr
                    className="border-b"
                    style={{
                      backgroundColor: t.panel,
                      borderColor: t.border,
                      color: t.muted,
                    }}
                  >
                    {(
                      [
                        { id: 'closeTime', label: 'Close time (UTC)' },
                        { id: 'symbol', label: 'Instrument' },
                        { id: 'type', label: 'Side' },
                        { id: 'lots', label: 'Lots' },
                        { id: 'closePrice', label: 'Entry → Exit' },
                        { id: 'session', label: 'Session' },
                        { id: 'setup', label: 'Strategy' },
                        { id: 'pips', label: 'Pips', right: true },
                        { id: 'netProfit', label: 'Net P&L', right: true },
                      ] as const
                    ).map((col) => (
                      <th
                        key={col.id}
                        onClick={() => handleSort(col.id)}
                        className={`py-2 px-3.5 font-normal cursor-pointer select-none ${
                          'right' in col && col.right ? 'text-right' : ''
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <span>{col.label}</span>
                          {sortField === col.id &&
                            (sortDirection === 'asc' ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            ))}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody style={MONO}>
                  {sortedTrades.map((tr) => {
                    const win = tr.netProfit >= 0;
                    return (
                      <tr
                        key={tr.id}
                        onClick={() => setActiveTradeModal(tr)}
                        className="border-b cursor-pointer"
                        style={{ borderColor: t.border }}
                      >
                        <td className="py-2 px-3.5" style={{ color: t.muted }}>
                          {tr.closeTime.slice(0, 16).replace('T', ' ')}
                        </td>
                        <td className="py-2 px-3.5 font-medium">{tr.symbol}</td>
                        <td
                          className="py-2 px-3.5 font-medium"
                          style={{ color: tr.type === 'BUY' ? t.bull : t.bear }}
                        >
                          {tr.type}
                        </td>
                        <td className="py-2 px-3.5">{tr.lots.toFixed(2)}</td>
                        <td className="py-2 px-3.5" style={{ color: t.muted }}>
                          {tr.openPrice} → {tr.closePrice}
                        </td>
                        <td
                          className="py-2 px-3.5"
                          style={{
                            fontFamily: 'var(--font-plex-sans), sans-serif',
                            color: t.muted,
                          }}
                        >
                          {tr.session}
                        </td>
                        <td
                          className="py-2 px-3.5"
                          onClick={(e) => e.stopPropagation()}
                          style={{ fontFamily: 'var(--font-plex-sans), sans-serif' }}
                        >
                          <select
                            value={tr.setup || ''}
                            onChange={(e) => handleQuickSetupUpdate(tr.id, e.target.value)}
                            className="text-xs px-2 py-0.5 rounded-xs focus:outline-none"
                            style={{
                              backgroundColor: t.panel,
                              color: tr.setup ? t.text : t.muted,
                              border: `1px solid ${t.border}`,
                            }}
                          >
                            <option value="">Unassigned</option>
                            {allAvailableStrategies.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                            <option value="__CREATE_NEW__">+ Define Custom Strategy...</option>
                          </select>
                        </td>
                        <td
                          className="py-2 px-3.5 text-right"
                          style={{ color: win ? t.bull : t.bear }}
                        >
                          {tr.pips >= 0 ? `+${tr.pips}` : tr.pips}
                        </td>
                        <td
                          className="py-2 px-3.5 text-right font-medium"
                          style={{ color: win ? t.bull : t.bear }}
                        >
                          {win ? '+' : '-'}${Math.abs(tr.netProfit).toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* VIEW 4: STRATEGIES (NAME + EXECUTION RULES CHECKLIST)             */}
        {/* ================================================================= */}
        {activeTab === 'playbook' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
            {/* Top Bar: Active / Archived Filter + New Strategy Button */}
            <div
              className="min-h-10 py-1.5 px-3.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
              style={{ backgroundColor: t.panel, borderColor: t.border }}
            >
              <div className="flex items-center gap-2">
                <div
                  className="flex items-center rounded-xs overflow-hidden"
                  style={{ border: `1px solid ${t.border}` }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setStrategyViewFilter('active');
                      setExpandedStrategy(null);
                    }}
                    className="px-2.5 py-1 text-xs font-medium cursor-pointer transition"
                    style={{
                      backgroundColor: strategyViewFilter === 'active' ? t.accent : t.bg,
                      color: strategyViewFilter === 'active' ? t.accentText : t.muted,
                    }}
                  >
                    Active ({allAvailableStrategies.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStrategyViewFilter('archived');
                      setExpandedStrategy(null);
                    }}
                    className="px-2.5 py-1 text-xs font-medium cursor-pointer transition flex items-center gap-1"
                    style={{
                      backgroundColor: strategyViewFilter === 'archived' ? t.accent : t.bg,
                      color: strategyViewFilter === 'archived' ? t.accentText : t.muted,
                      borderLeft: `1px solid ${t.border}`,
                    }}
                  >
                    <Archive className="w-3 h-3" />
                    <span>Archived ({archivedStrategiesList.length})</span>
                  </button>
                </div>
                <span className="hidden sm:inline" style={{ color: t.muted }}>
                  Click any strategy to view or edit its execution rules checklist
                </span>
              </div>

              <button
                onClick={() => setIsCreatingStrategy((p) => !p)}
                className="px-2.5 py-1 rounded-xs text-xs font-medium flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: t.accent, color: t.accentText }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isCreatingStrategy ? 'Cancel' : 'New Strategy'}</span>
              </button>
            </div>

            {/* Create Strategy Panel: 1. Name + 2. Checklist of Execution Rules */}
            {isCreatingStrategy && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = newStrategyName.trim();
                  if (!name) return;
                  const finalChecklist = newRuleDraft.trim()
                    ? [...newStrategyChecklist, newRuleDraft.trim()]
                    : newStrategyChecklist;
                  handleAddCustomSetup(name, {
                    checklist: finalChecklist,
                  });
                  handleRestoreStrategy(name);
                  setStrategyViewFilter('active');
                  setNewStrategyName('');
                  setNewRuleDraft('');
                  setNewStrategyChecklist([
                    'Higher timeframe directional bias aligned',
                    'Key liquidity level swept before entry',
                    'Invalidation / Stop Loss defined before execution',
                  ]);
                  setIsCreatingStrategy(false);
                }}
                className="p-4 border-b text-xs"
                style={{ backgroundColor: t.panel, borderColor: t.border }}
              >
                <div className="max-w-2xl space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">Create New Strategy</span>
                    <button
                      type="button"
                      onClick={() => setIsCreatingStrategy(false)}
                      className="cursor-pointer"
                      style={{ color: t.muted }}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 1. Strategy Name */}
                  <div className="space-y-1">
                    <label className="block font-medium" style={{ color: t.muted }}>
                      1. Strategy Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newStrategyName}
                      onChange={(e) => setNewStrategyName(e.target.value)}
                      placeholder="e.g. London Open Judas Swing"
                      className="w-full px-3 py-2 rounded-xs focus:outline-none text-xs"
                      style={{
                        backgroundColor: t.bg,
                        color: t.text,
                        border: `1px solid ${t.border}`,
                      }}
                    />
                  </div>

                  {/* 2. Execution Rules Checklist */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-medium" style={{ color: t.muted }}>
                        2. Checklist of Execution Rules ({newStrategyChecklist.length})
                      </label>
                    </div>

                    {/* Add Rule Input */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newRuleDraft}
                        onChange={(e) => setNewRuleDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (newRuleDraft.trim()) {
                              setNewStrategyChecklist((prev) => [...prev, newRuleDraft.trim()]);
                              setNewRuleDraft('');
                            }
                          }
                        }}
                        placeholder="Add an execution rule to the checklist (press Enter)..."
                        className="flex-1 px-3 py-1.5 rounded-xs focus:outline-none text-xs"
                        style={{
                          backgroundColor: t.bg,
                          color: t.text,
                          border: `1px solid ${t.border}`,
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newRuleDraft.trim()) {
                            setNewStrategyChecklist((prev) => [...prev, newRuleDraft.trim()]);
                            setNewRuleDraft('');
                          }
                        }}
                        className="px-3 py-1.5 rounded-xs font-medium flex items-center gap-1 cursor-pointer shrink-0"
                        style={{
                          backgroundColor: t.bg,
                          color: t.text,
                          border: `1px solid ${t.border}`,
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Rule</span>
                      </button>
                    </div>

                    {/* Checklist Items */}
                    <div className="space-y-1.5 pt-0.5">
                      {newStrategyChecklist.length === 0 ? (
                        <div
                          className="px-3 py-2 rounded-xs italic"
                          style={{
                            backgroundColor: t.bg,
                            color: t.muted,
                            border: `1px dashed ${t.border}`,
                          }}
                        >
                          No execution rules added yet. Add rules above to build your checklist.
                        </div>
                      ) : (
                        newStrategyChecklist.map((rule, idx) => (
                          <div
                            key={idx}
                            className="px-3 py-1.5 rounded-xs flex items-center justify-between gap-2"
                            style={{
                              backgroundColor: t.bg,
                              border: `1px solid ${t.border}`,
                            }}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-4 h-4 rounded-xs flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: t.panel,
                                  border: `1px solid ${t.bull}`,
                                  color: t.bull,
                                }}
                              >
                                <Check className="w-3 h-3" />
                              </span>
                              <span className="truncate">{rule}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setNewStrategyChecklist((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              className="cursor-pointer shrink-0"
                              style={{ color: t.muted }}
                              title="Remove rule"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Submit */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsCreatingStrategy(false)}
                      className="px-3 py-1.5 rounded-xs cursor-pointer"
                      style={{
                        backgroundColor: t.bg,
                        color: t.muted,
                        border: `1px solid ${t.border}`,
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-xs font-medium cursor-pointer"
                      style={{ backgroundColor: t.accent, color: t.accentText }}
                    >
                      Save Strategy
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Clean Accordion List: Only shows Execution Rules Checklist when a strategy is clicked */}
            <div className="divide-y text-xs" style={{ borderColor: t.border }}>
              {(strategyViewFilter === 'active'
                ? allAvailableStrategies
                : archivedStrategiesList
              ).length === 0 ? (
                <div className="p-8 text-center" style={{ color: t.muted }}>
                  {strategyViewFilter === 'active'
                    ? 'No active strategies. Click "+ New Strategy" or restore an archived strategy.'
                    : 'No archived strategies.'}
                </div>
              ) : (
                (strategyViewFilter === 'active'
                  ? allAvailableStrategies
                  : archivedStrategiesList
                ).map((title) => {
                  const tagged = trades.filter(
                    (tr) => (tr.setup || '').toLowerCase() === title.toLowerCase()
                  );
                  const count = tagged.length;
                  const wins = tagged.filter((tr) => tr.netProfit > 0).length;
                  const wr = count > 0 ? `${Math.round((wins / count) * 100)}%` : '—';
                  const net = tagged.reduce((s, tr) => s + tr.netProfit, 0);
                  const checklist = getStrategyChecklist(title);
                  const isCustom = !DEFAULT_STRATEGIES.includes(title);
                  const isArchived = strategyViewFilter === 'archived';
                  const isExpanded = expandedStrategy === title;
                  const draftVal = inlineRuleDrafts[title] || '';

                  return (
                    <div
                      key={title}
                      className="border-b"
                      style={{
                        backgroundColor: isExpanded ? t.panel : t.bg,
                        borderColor: t.border,
                      }}
                    >
                      {/* Compact Strategy Row (Click to Expand / Collapse) */}
                      <div
                        onClick={() =>
                          setExpandedStrategy((prev) => (prev === title ? null : title))
                        }
                        className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 shrink-0" style={{ color: t.accent }} />
                          ) : (
                            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: t.muted }} />
                          )}
                          <span
                            className="font-medium text-sm truncate"
                            style={{ color: isArchived ? t.muted : t.text }}
                          >
                            {title}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded-xs shrink-0"
                            style={{
                              ...MONO,
                              backgroundColor: t.panel,
                              color: t.muted,
                              border: `1px solid ${t.border}`,
                              fontSize: '11px',
                            }}
                          >
                            {checklist.length} {checklist.length === 1 ? 'rule' : 'rules'}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 shrink-0" style={MONO}>
                          <span style={{ color: t.muted }}>
                            {count} {count === 1 ? 'trade' : 'trades'}
                          </span>
                          <span style={{ color: t.muted }}>WR: {wr}</span>
                          <span
                            className="font-medium min-w-[64px] text-right"
                            style={{
                              color: count === 0 ? t.muted : net >= 0 ? t.bull : t.bear,
                            }}
                          >
                            {count === 0
                              ? '$0.00'
                              : `${net >= 0 ? '+' : '-'}$${Math.abs(net).toFixed(2)}`}
                          </span>

                          {/* Archive / Restore Button */}
                          {isArchived ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRestoreStrategy(title);
                              }}
                              className="px-2 py-1 rounded-xs flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor: t.panel,
                                color: t.text,
                                border: `1px solid ${t.border}`,
                                fontFamily: 'var(--font-plex-sans), sans-serif',
                              }}
                              title="Restore strategy to Active"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Restore</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleArchiveStrategy(title);
                              }}
                              className="px-2 py-1 rounded-xs flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor: t.panel,
                                color: t.muted,
                                border: `1px solid ${t.border}`,
                                fontFamily: 'var(--font-plex-sans), sans-serif',
                              }}
                              title="Archive strategy"
                            >
                              <Archive className="w-3 h-3" />
                              <span>Archive</span>
                            </button>
                          )}

                          {isCustom && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (expandedStrategy === title) setExpandedStrategy(null);
                                handleRemoveCustomSetup(title);
                              }}
                              className="cursor-pointer p-1"
                              style={{ color: t.muted }}
                              title="Delete custom strategy"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Expanded Details: Execution Rules Checklist (only shown when clicked) */}
                      {isExpanded && (
                        <div
                          className="px-9 pb-4 pt-1 space-y-2.5 border-t"
                          style={{ backgroundColor: t.panel, borderColor: t.border }}
                        >
                          <div
                            className="pt-2 text-xs font-medium flex items-center justify-between"
                            style={{ color: t.muted }}
                          >
                            <span>Execution Rules Checklist</span>
                          </div>

                          <div className="space-y-1.5 max-w-2xl">
                            {checklist.length === 0 ? (
                              <div
                                className="px-3 py-2 rounded-xs italic"
                                style={{
                                  backgroundColor: t.bg,
                                  color: t.muted,
                                  border: `1px dashed ${t.border}`,
                                }}
                              >
                                No execution rules yet. Add your first rule below.
                              </div>
                            ) : (
                              checklist.map((rule, rIdx) => {
                                const checkKey = `${title}__${rIdx}`;
                                const isChecked = checkedStrategyRules[checkKey] ?? true;
                                return (
                                  <div
                                    key={rIdx}
                                    className="px-3 py-2 rounded-xs flex items-start justify-between gap-2.5"
                                    style={{
                                      backgroundColor: t.bg,
                                      border: `1px solid ${t.border}`,
                                    }}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setCheckedStrategyRules((prev) => ({
                                          ...prev,
                                          [checkKey]: !isChecked,
                                        }))
                                      }
                                      className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                                    >
                                      <span
                                        className="w-4 h-4 mt-0.5 rounded-xs flex items-center justify-center shrink-0 transition"
                                        style={{
                                          backgroundColor: isChecked ? t.bull : t.panel,
                                          border: `1px solid ${isChecked ? t.bull : t.border}`,
                                          color: '#FFFFFF',
                                        }}
                                      >
                                        {isChecked && <Check className="w-3 h-3" />}
                                      </span>
                                      <span
                                        style={{
                                          color: isChecked ? t.text : t.muted,
                                        }}
                                      >
                                        {rule}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveRuleFromStrategy(title, rIdx)}
                                      className="cursor-pointer shrink-0 mt-0.5 opacity-60 hover:opacity-100"
                                      style={{ color: t.muted }}
                                      title="Remove rule from checklist"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                );
                              })
                            )}

                            {/* Inline Add Rule Input */}
                            <div className="flex items-center gap-2 pt-1">
                              <input
                                type="text"
                                value={draftVal}
                                onChange={(e) =>
                                  setInlineRuleDrafts((prev) => ({
                                    ...prev,
                                    [title]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    if (draftVal.trim()) {
                                      handleAddRuleToStrategy(title, draftVal.trim());
                                      setInlineRuleDrafts((prev) => ({ ...prev, [title]: '' }));
                                    }
                                  }
                                }}
                                placeholder="+ Add execution rule to checklist..."
                                className="flex-1 px-3 py-1.5 rounded-xs focus:outline-none text-xs"
                                style={{
                                  backgroundColor: t.bg,
                                  color: t.text,
                                  border: `1px solid ${t.border}`,
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (draftVal.trim()) {
                                    handleAddRuleToStrategy(title, draftVal.trim());
                                    setInlineRuleDrafts((prev) => ({ ...prev, [title]: '' }));
                                  }
                                }}
                                className="px-3 py-1.5 rounded-xs font-medium cursor-pointer shrink-0"
                                style={{
                                  backgroundColor: t.bg,
                                  color: t.text,
                                  border: `1px solid ${t.border}`,
                                }}
                              >
                                Add Rule
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* VIEW 5: DAILY P&L CALENDAR MATRIX + WEEKLY TOTALS & REFLECTIONS   */}
        {/* ================================================================= */}
        {activeTab === 'calendar' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* TOP 2/3 SPACE (OR FULL SPACE WHEN DRAWER MINIMIZED): CALENDAR MATRIX */}
            <div
              className={`${
                isCalendarDrawerMinimized ? 'flex-1' : 'flex-[2] basis-2/3'
              } min-h-0 flex flex-col overflow-hidden`}
            >
              {/* Top Calendar Control & Monthly Summary Bar */}
              <div
                className="min-h-10 py-1.5 px-3.5 border-b flex flex-wrap items-center justify-between gap-3 text-xs shrink-0"
                style={{ backgroundColor: t.panel, borderColor: t.border }}
              >
                <div className="flex flex-wrap items-center gap-4">
                  <span className="font-medium text-sm">{calendarData.monthLabel}</span>
                  <div className="flex items-center gap-3" style={MONO}>
                    <span>
                      Net:{' '}
                      <strong
                        style={{
                          color: calendarData.monthPnl >= 0 ? t.bull : t.bear,
                        }}
                      >
                        {calendarData.monthPnl >= 0 ? '+' : '-'}$
                        {Math.abs(calendarData.monthPnl).toFixed(2)}
                      </strong>
                    </span>
                    <span style={{ color: t.muted }}>·</span>
                    <span style={{ color: t.muted }}>
                      {calendarData.monthCount} trades
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1" style={MONO}>
                  <button
                    onClick={() => {
                      setCalendarMonthOffset((m) => m - 1);
                      setSelectedCalendarTarget(null);
                    }}
                    className="p-1 rounded-xs cursor-pointer"
                    style={{ backgroundColor: t.bg, border: `1px solid ${t.border}` }}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setCalendarMonthOffset(0);
                      setSelectedCalendarTarget(null);
                    }}
                    className="px-2 py-0.5 rounded-xs text-xs cursor-pointer"
                    style={{ backgroundColor: t.bg, border: `1px solid ${t.border}` }}
                  >
                    Current
                  </button>
                  <button
                    onClick={() => {
                      setCalendarMonthOffset((m) => m + 1);
                      setSelectedCalendarTarget(null);
                    }}
                    className="p-1 rounded-xs cursor-pointer"
                    style={{ backgroundColor: t.bg, border: `1px solid ${t.border}` }}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 8-Column Flush Hairline Calendar Header (Sun..Sat + Weekly Total) */}
              <div
                className="grid grid-cols-8 border-b text-xs shrink-0"
                style={{ backgroundColor: t.panel, borderColor: t.border, color: t.muted }}
              >
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Weekly Total'].map(
                  (d, i) => (
                    <div
                      key={d}
                      className={`py-1.5 px-2.5 border-r last:border-r-0 ${
                        i === 7 ? 'font-medium' : ''
                      }`}
                      style={{
                        borderColor: t.border,
                        color: i === 7 ? t.text : t.muted,
                      }}
                    >
                      {d}
                    </div>
                  )
                )}
              </div>

              {/* 8-Column Calendar Rows (Stretched to fill the 2/3 Calendar space) */}
              <div className="flex-1 min-h-0 flex flex-col">
                {calendarData.weeks.map((week) => {
                  const isWeekSelected =
                    selectedCalendarTarget?.type === 'week' &&
                    selectedCalendarTarget.weekId === week.weekId;
                  const hasWeekReflection = Boolean(
                    weeklyReflections[week.weekId]?.trim()
                  );

                  const getHueBg = (
                    hasTrades: boolean,
                    pnl: number,
                    selected: boolean,
                    isEmptySlot = false
                  ) => {
                    if (isEmptySlot) return t.panel;
                    if (!hasTrades) return selected ? t.panel : t.bg;
                    if (pnl >= 0) {
                      if (t.id === 'daylight') {
                        return selected
                          ? 'rgba(21, 128, 61, 0.20)'
                          : 'rgba(21, 128, 61, 0.10)';
                      }
                      return selected
                        ? 'rgba(8, 153, 129, 0.26)'
                        : 'rgba(8, 153, 129, 0.13)';
                    } else {
                      if (t.id === 'daylight') {
                        return selected
                          ? 'rgba(185, 28, 28, 0.20)'
                          : 'rgba(185, 28, 28, 0.10)';
                      }
                      return selected
                        ? 'rgba(242, 54, 69, 0.26)'
                        : 'rgba(242, 54, 69, 0.13)';
                    }
                  };

                  return (
                    <div
                      key={week.weekId}
                      className="grid grid-cols-8 flex-1 min-h-0"
                    >
                    {/* 7 Day Cells */}
                    {week.days.map((cell, idx) => {
                      const isDaySelected =
                        cell.dateStr !== null &&
                        selectedCalendarTarget?.type === 'day' &&
                        selectedCalendarTarget.dateStr === cell.dateStr;
                      const hasDayReflection = Boolean(
                        cell.dateStr && dailyReflections[cell.dateStr]?.trim()
                      );

                      return (
                        <div
                          key={idx}
                          onClick={() => {
                            if (cell.dateStr) {
                              if (isDaySelected) {
                                setSelectedCalendarTarget(null);
                                setIsCalendarDrawerMinimized(true);
                              } else {
                                setSelectedCalendarTarget({
                                  type: 'day',
                                  dateStr: cell.dateStr,
                                });
                                setIsCalendarDrawerMinimized(false);
                              }
                            }
                          }}
                          className={`p-2 border-b border-r flex flex-col justify-between text-xs transition ${
                            cell.dateStr ? 'cursor-pointer' : ''
                          }`}
                          style={{
                            borderColor: t.border,
                            backgroundColor: getHueBg(
                              cell.count > 0,
                              cell.pnl,
                              isDaySelected,
                              cell.dayNum === null
                            ),
                            boxShadow: isDaySelected
                              ? `inset 0 0 0 2px ${
                                  cell.count > 0
                                    ? cell.pnl >= 0
                                      ? t.bull
                                      : t.bear
                                    : t.accent
                                }`
                              : undefined,
                          }}
                        >
                          <div
                            className="flex items-center justify-between gap-1"
                            style={MONO}
                          >
                            <span
                              style={{
                                color: isDaySelected ? t.text : t.muted,
                                fontWeight: isDaySelected ? 600 : 400,
                              }}
                            >
                              {cell.dayNum ?? ''}
                            </span>
                            <div className="flex items-center gap-1">
                              {hasDayReflection && (
                                <span
                                  className="px-1 rounded-xs"
                                  style={{
                                    backgroundColor: t.accent,
                                    color: t.accentText,
                                    fontSize: '10px',
                                  }}
                                  title="End of day reflection saved"
                                >
                                  Note
                                </span>
                              )}
                              {cell.count > 0 && (
                                <span style={{ color: t.muted }}>
                                  {cell.count} trd
                                </span>
                              )}
                            </div>
                          </div>

                          {cell.count > 0 && (
                            <div
                              style={MONO}
                              className="flex-1 flex items-center justify-center text-center"
                            >
                              <div
                                className="font-medium text-base"
                                style={{
                                  color: cell.pnl >= 0 ? t.bull : t.bear,
                                }}
                              >
                                {cell.pnl >= 0 ? '+' : '-'}$
                                {Math.abs(cell.pnl).toFixed(0)}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* 8th Column: Weekly Total Cell */}
                    <div
                      onClick={() => {
                        if (isWeekSelected) {
                          setSelectedCalendarTarget(null);
                          setIsCalendarDrawerMinimized(true);
                        } else {
                          setSelectedCalendarTarget({
                            type: 'week',
                            weekId: week.weekId,
                          });
                          setIsCalendarDrawerMinimized(false);
                        }
                      }}
                      className="p-2 border-b flex flex-col justify-between text-xs cursor-pointer transition"
                      style={{
                        borderColor: t.border,
                        backgroundColor: getHueBg(
                          week.count > 0,
                          week.pnl,
                          isWeekSelected,
                          false
                        ),
                        boxShadow: isWeekSelected
                          ? `inset 0 0 0 2px ${
                              week.count > 0
                                ? week.pnl >= 0
                                  ? t.bull
                                  : t.bear
                                : t.accent
                            }`
                          : undefined,
                      }}
                    >
                      <div
                        className="flex items-center justify-end gap-1"
                        style={MONO}
                      >
                        {hasWeekReflection && (
                          <span
                            className="px-1 rounded-xs"
                            style={{
                              backgroundColor: t.accent,
                              color: t.accentText,
                              fontSize: '10px',
                            }}
                            title="End of week reflection saved"
                          >
                            Note
                          </span>
                        )}
                        {week.count > 0 && (
                          <span style={{ color: t.muted }}>
                            {week.count} trd
                          </span>
                        )}
                      </div>

                      <div
                        style={MONO}
                        className="flex-1 flex items-center justify-center text-center"
                      >
                        {week.count > 0 ? (
                          <div
                            className="font-medium text-base"
                            style={{ color: week.pnl >= 0 ? t.bull : t.bear }}
                          >
                            {week.pnl >= 0 ? '+' : '-'}$
                            {Math.abs(week.pnl).toFixed(2)}
                          </div>
                        ) : (
                          <div style={{ color: t.muted }}>$0.00</div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>

            {/* =============================================================== */}
            {/* BOTTOM 1/3 SPACE: SELECTED DAY OR WEEK TRADES + REFLECTION      */}
            {/* =============================================================== */}
            {(() => {
              // Default to the most recent trading day in this month if nothing clicked yet
              const activeDayCell =
                selectedCalendarTarget?.type === 'day'
                  ? calendarData.cells.find(
                      (c) => c.dateStr === selectedCalendarTarget.dateStr
                    ) || null
                  : null;

              const activeWeekCell =
                selectedCalendarTarget?.type === 'week'
                  ? calendarData.weeks.find(
                      (w) => w.weekId === selectedCalendarTarget.weekId
                    ) || null
                  : null;

              // If neither is explicitly clicked, pick the latest trading day in the month so the panel is immediately visible
              const fallbackDayCell =
                !activeDayCell && !activeWeekCell
                  ? [...calendarData.cells]
                      .reverse()
                      .find((c) => c.dateStr && c.count > 0) || null
                  : null;

              const resolvedDay = activeDayCell || fallbackDayCell;
              const isWeeklyMode = Boolean(activeWeekCell);

              if (!resolvedDay && !activeWeekCell) return null;

              const titleLabel = isWeeklyMode
                ? `Week ${activeWeekCell!.weekNum} Summary (${activeWeekCell!.rangeLabel})`
                : `Daily Summary · ${resolvedDay!.dateStr}`;

              const reflectionTitle = isWeeklyMode
                ? `End of Week Reflection — Week ${activeWeekCell!.weekNum} (${activeWeekCell!.rangeLabel})`
                : `End of Day Reflection — ${resolvedDay!.dateStr}`;

              const targetTrades = isWeeklyMode
                ? activeWeekCell!.trades
                : resolvedDay!.trades;

              const targetPnl = isWeeklyMode
                ? activeWeekCell!.pnl
                : resolvedDay!.pnl;

              const targetCount = isWeeklyMode
                ? activeWeekCell!.count
                : resolvedDay!.count;

              const targetWins = isWeeklyMode
                ? activeWeekCell!.wins
                : resolvedDay!.wins;

              const reflectionValue = isWeeklyMode
                ? weeklyReflections[activeWeekCell!.weekId] || ''
                : dailyReflections[resolvedDay!.dateStr!] || '';

              return (
                <div
                  className={`${
                    isCalendarDrawerMinimized
                      ? 'shrink-0'
                      : 'flex-[1] basis-1/3 min-h-0'
                  } flex flex-col border-t overflow-hidden`}
                  style={{ backgroundColor: t.bg, borderColor: t.border }}
                >
                  {/* Panel Header Bar with Minimize / Maximize (1/3) Toggle */}
                  <div
                    className="min-h-10 py-1.5 px-3.5 border-b flex flex-wrap items-center justify-between gap-3 text-xs shrink-0"
                    style={{ backgroundColor: t.panel, borderColor: t.border }}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className="px-2 py-0.5 rounded-xs font-medium"
                        style={{
                          backgroundColor: isWeeklyMode ? t.accent : t.bg,
                          color: isWeeklyMode ? t.accentText : t.text,
                          border: `1px solid ${t.border}`,
                        }}
                      >
                        {isWeeklyMode ? 'WEEKLY REVIEW' : 'DAILY REVIEW'}
                      </span>
                      <span className="font-medium text-sm" style={MONO}>
                        {titleLabel}
                      </span>
                      <span style={{ color: t.border }}>|</span>
                      <span style={MONO}>
                        Net P&amp;L:{' '}
                        <strong
                          style={{
                            color:
                              targetCount === 0
                                ? t.muted
                                : targetPnl >= 0
                                ? t.bull
                                : t.bear,
                          }}
                        >
                          {targetPnl >= 0 ? '+' : '-'}$
                          {Math.abs(targetPnl).toFixed(2)}
                        </strong>
                      </span>
                      <span style={{ ...MONO, color: t.muted }}>
                        {targetCount} trades
                      </span>
                    </div>

                    <div className="flex items-center gap-3" style={MONO}>
                      <span
                        style={{
                          color: reflectionSaved ? t.bull : t.muted,
                        }}
                      >
                        {reflectionSaved ? '● Reflection Saved' : 'Auto-saves'}
                      </span>

                      <button
                        type="button"
                        onClick={() => setIsCalendarDrawerMinimized((prev) => !prev)}
                        className="px-2.5 py-1 rounded-xs text-xs font-medium flex items-center gap-1.5 cursor-pointer transition"
                        style={{
                          backgroundColor: t.bg,
                          color: t.text,
                          border: `1px solid ${t.border}`,
                        }}
                        title={
                          isCalendarDrawerMinimized
                            ? 'Maximize panel'
                            : 'Minimize panel'
                        }
                      >
                        {isCalendarDrawerMinimized ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>Maximize</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>Minimize</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Two-Column Split: Left = Independent Scrollable Trades List (Symbol, Side, P&L), Right = Reflection Textbox */}
                  {!isCalendarDrawerMinimized && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
                    {/* Left: Independent Scrollable Trades List (Symbol, Side, P&L) */}
                    <div
                      className="lg:col-span-6 border-b lg:border-b-0 lg:border-r h-full overflow-y-auto"
                      style={{ borderColor: t.border }}
                    >
                      {targetTrades.length === 0 ? (
                        <div
                          className="p-5 text-xs"
                          style={{ color: t.muted, ...MONO }}
                        >
                          No trades executed during this period.
                        </div>
                      ) : (
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="sticky top-0 z-10">
                            <tr
                              className="border-b"
                              style={{
                                backgroundColor: t.panel,
                                borderColor: t.border,
                                color: t.muted,
                              }}
                            >
                              <th className="py-1.5 px-3.5 font-normal">Symbol</th>
                              <th className="py-1.5 px-3.5 font-normal">Side</th>
                              <th className="py-1.5 px-3.5 font-normal text-right">
                                P&amp;L
                              </th>
                            </tr>
                          </thead>
                          <tbody style={MONO}>
                            {targetTrades.map((tr) => {
                              const win = tr.netProfit >= 0;
                              return (
                                <tr
                                  key={tr.id}
                                  onClick={() => setActiveTradeModal(tr)}
                                  className="border-b cursor-pointer transition"
                                  style={{ borderColor: t.border }}
                                  title="Click to open Trade Inspection page"
                                >
                                  <td className="py-2 px-3.5 font-medium">
                                    {tr.symbol}
                                  </td>
                                  <td
                                    className="py-2 px-3.5 font-medium"
                                    style={{
                                      color: tr.type === 'BUY' ? t.bull : t.bear,
                                    }}
                                  >
                                    {tr.type}
                                  </td>
                                  <td
                                    className="py-2 px-3.5 text-right font-medium"
                                    style={{ color: win ? t.bull : t.bear }}
                                  >
                                    {win ? '+' : '-'}$
                                    {Math.abs(tr.netProfit).toFixed(2)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>

                    {/* Right: End of Day / End of Week Reflection Textbox */}
                    <div className="lg:col-span-6 p-3.5 flex flex-col h-full min-h-0 overflow-hidden gap-2 text-xs">
                      <div className="flex items-center justify-between shrink-0">
                        <span className="font-medium text-sm">
                          {reflectionTitle}
                        </span>
                      </div>

                      <textarea
                        value={reflectionValue}
                        onChange={(e) => {
                          if (isWeeklyMode) {
                            handleUpdateWeeklyReflection(
                              activeWeekCell!.weekId,
                              e.target.value
                            );
                          } else if (resolvedDay?.dateStr) {
                            handleUpdateDailyReflection(
                              resolvedDay.dateStr,
                              e.target.value
                            );
                          }
                        }}
                        placeholder={
                          isWeeklyMode
                            ? 'Write your end of week reflection: key lessons, recurring setups, emotional discipline, and focus for next week...'
                            : 'Write your end of day reflection: session bias, execution quality, rule adherence, and key takeaways...'
                        }
                        className="w-full flex-1 min-h-0 p-3 rounded-xs text-xs resize-none focus:outline-none overflow-y-auto"
                        style={{
                          backgroundColor: t.panel,
                          color: t.text,
                          border: `1px solid ${t.border}`,
                        }}
                      />
                    </div>
                  </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* ================================================================= */}
        {/* VIEW 6: MT5 DAEMON & ACCOUNT CONNECTION                           */}
        {/* ================================================================= */}
        {activeTab === 'accounts' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
            <div
              className="grid grid-cols-1 lg:grid-cols-2 border-b"
              style={{ borderColor: t.border }}
            >
              <div
                className="p-4 border-b lg:border-b-0 lg:border-r space-y-3 text-xs"
                style={{ borderColor: t.border }}
              >
                <div className="font-medium">Connected MetaTrader 5 terminal</div>
                <div className="divide-y border" style={{ borderColor: t.border }}>
                  {[
                    { k: 'Account identifier', v: accountName },
                    {
                      k: 'Broker company',
                      v: syncedAccountInfo?.company || 'MetaTrader 5 Live Server',
                    },
                    {
                      k: 'Starting deposit',
                      v: `$${accountSize.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                    },
                    {
                      k: 'Live balance',
                      v: `$${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                    },
                    {
                      k: 'Live equity',
                      v: `$${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                    },
                    { k: 'Local bridge endpoint', v: 'http://127.0.0.1:8000' },
                  ].map((r) => (
                    <div
                      key={r.k}
                      className="px-3 py-2 flex items-center justify-between"
                      style={{ borderColor: t.border }}
                    >
                      <span style={{ color: t.muted }}>{r.k}</span>
                      <span style={MONO}>{r.v}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => {
                      setSyncModalTab('mt5');
                      setIsSyncModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xs text-xs font-medium cursor-pointer"
                    style={{ backgroundColor: t.accent, color: t.accentText }}
                  >
                    Force Sync MT5 Deals
                  </button>
                  <button
                    onClick={() => {
                      setSyncModalTab('upload');
                      setIsSyncModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xs text-xs cursor-pointer"
                    style={{
                      backgroundColor: t.panel,
                      color: t.text,
                      border: `1px solid ${t.border}`,
                    }}
                  >
                    Import MT5 Statement
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-3 text-xs">
                <div className="font-medium">Starting capital override</div>
                <p style={{ color: t.muted }}>
                  Select or enter your starting deposit so cumulative return percentages and
                  equity curves match your exact account baseline.
                </p>
                <div className="flex flex-wrap items-center gap-1.5" style={MONO}>
                  {[5000, 10000, 25000, 50000, 100000].map((sz) => (
                    <button
                      key={sz}
                      onClick={() => {
                        setAccountSize(sz);
                        localStorage.setItem(LOCAL_STORAGE_ACC_SIZE, String(sz));
                      }}
                      className="px-2.5 py-1 rounded-xs text-xs cursor-pointer"
                      style={{
                        backgroundColor: accountSize === sz ? t.accent : t.panel,
                        color: accountSize === sz ? t.accentText : t.text,
                        border: `1px solid ${t.border}`,
                      }}
                    >
                      ${sz.toLocaleString('en-US')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {/* MT5 Sync Modal */}
      <SyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        initialTab={syncModalTab}
        onImportTrades={(newTrades, accLabel, _accSize, accInfo) =>
          handleSyncComplete(newTrades, accLabel, accInfo)
        }
      />
    </div>
  );
}
