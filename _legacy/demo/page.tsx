'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { MetaTraderTrade } from '@/types/trade';
import { SAMPLE_TRADES } from '@/data/sampleTrades';
import { calculateAccountMetrics } from '@/lib/metrics';
import { CleanSidebar, DemoNavTab } from '@/components/CleanSidebar';
import { CleanTradeModal } from '@/components/CleanTradeModal';
import { StandaloneAnalysisChart } from '@/components/Charts/StandaloneAnalysisChart';
import BarReplayStudio, { ClosedReplayTrade } from '@/components/Charts/BarReplayStudio';
import { EquityCurve } from '@/components/EquityCurve';
import { PnLCalendar } from '@/components/PnLCalendar';
import { SyncModal } from '@/components/SyncModal';
import {
  Menu,
  TrendingUp,
  RefreshCw,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Clock,
  Sparkles,
  MoreHorizontal,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Layers,
  Compass,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Calendar as CalendarIcon,
  X,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  FlaskConical,
  GraduationCap,
  Send,
  Check,
  Radio,
  Sliders,
  Award,
  DollarSign,
  Activity,
  Scale,
  Edit2,
  User,
  Building
} from 'lucide-react';

export interface SyncedAccountInfo {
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

const LOCAL_STORAGE_KEY = 'trading_journal_trades_v1';
const LOCAL_STORAGE_ACC = 'trading_journal_account_v1';
const LOCAL_STORAGE_ACC_SIZE = 'trading_journal_account_size_v1';
const LOCAL_STORAGE_SYNCED_INFO = 'trading_journal_synced_acc_info_v1';
const LOCAL_STORAGE_CUSTOM_SETUPS = 'trading_journal_custom_setups_v1';
const LOCAL_STORAGE_PLAYBOOK_META = 'trading_journal_playbook_meta_v1';

const DEFAULT_STRATEGIES = [
  'ICT Silver Bullet',
  'Order Block & FVG',
  'Liquidity Sweep & MSS',
  'Break & Retest',
  'Trend Continuation',
  'Asian H/L Sweep',
];

export interface PlaybookMeta {
  edge: string;
  targetRR: string;
  rules?: string;
}

export type SortField =
  | 'closeTime'
  | 'symbol'
  | 'type'
  | 'lots'
  | 'closePrice'
  | 'pips'
  | 'netProfit'
  | 'session'
  | 'setup'
  | 'followedRules';

export type SortDirection = 'asc' | 'desc';

export default function CleanDemoPage() {
  const [activeTab, setActiveTab] = useState<DemoNavTab>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [trades, setTrades] = useState<MetaTraderTrade[]>([]);
  const [accountName, setAccountName] = useState<string>('Live MT5 #8492015');
  const [accountSize, setAccountSize] = useState<number>(10000);
  const [syncedAccountInfo, setSyncedAccountInfo] = useState<SyncedAccountInfo | null>(null);
  const [isEditingSize, setIsEditingSize] = useState<boolean>(false);
  const [customSizeInput, setCustomSizeInput] = useState<string>('');
  const [isLoaded, setIsLoaded] = useState(false);

  // Filters & Calendar
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'WIN' | 'LOSS'>('ALL');

  // Sorting
  const [sortField, setSortField] = useState<SortField>('closeTime');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Modals & Menus
  const [activeTradeModal, setActiveTradeModal] = useState<MetaTraderTrade | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [syncModalTab, setSyncModalTab] = useState<'mt5' | 'upload' | 'demo'>('mt5');
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  // Analysis Studio state in demo
  const [chartSymbol, setChartSymbol] = useState<string>('XAUUSD');
  const [chartTimeframe, setChartTimeframe] = useState<string>('M30');

  // Custom Strategies / Playbook state
  const [customSetups, setCustomSetups] = useState<string[]>([]);
  const [playbookMeta, setPlaybookMeta] = useState<Record<string, PlaybookMeta>>({
    'ICT Silver Bullet': { edge: 'Institutional Model', targetRR: '2.4R', rules: 'Wait for 10:00–11:00 AM NY liquidity sweep + M5 FVG displacement.' },
    'Order Block & FVG': { edge: 'Premium / Discount', targetRR: '2.1R', rules: 'Enter at 50% equilibrium of HTF Order Block aligned with FVG.' },
    'Liquidity Sweep & MSS': { edge: 'High Probability', targetRR: '2.8R', rules: 'Session H/L sweep followed by energetic Market Structure Shift.' },
    'Break & Retest': { edge: 'Structure Continuation', targetRR: '2.0R', rules: 'Clean break of key horizontal level + retest rejection candle.' },
    'Trend Continuation': { edge: 'Momentum Flow', targetRR: '2.2R', rules: 'HTF directional bias aligned with LTF pullback continuation.' },
    'Asian H/L Sweep': { edge: 'London Open', targetRR: '1.9R', rules: 'Sweep of Asian range extreme during London Killzone.' },
  });
  const [isCreatingStrategy, setIsCreatingStrategy] = useState<boolean>(false);
  const [newStrategyName, setNewStrategyName] = useState<string>('');
  const [newStrategyEdge, setNewStrategyEdge] = useState<string>('Custom Edge');
  const [newStrategyRR, setNewStrategyRR] = useState<string>('2.0R');
  const [newStrategyRules, setNewStrategyRules] = useState<string>('');

  const handleAddCustomSetup = useCallback((setupName: string, meta?: PlaybookMeta) => {
    const trimmed = setupName.trim();
    if (!trimmed) return;
    setCustomSetups((prev) => {
      if (prev.includes(trimmed) || DEFAULT_STRATEGIES.includes(trimmed)) return prev;
      const next = [...prev, trimmed];
      try {
        localStorage.setItem(LOCAL_STORAGE_CUSTOM_SETUPS, JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    if (meta) {
      setPlaybookMeta((prev) => {
        const nextMeta = { ...prev, [trimmed]: meta };
        try {
          localStorage.setItem(LOCAL_STORAGE_PLAYBOOK_META, JSON.stringify(nextMeta));
        } catch (e) {}
        return nextMeta;
      });
    }
  }, []);

  const handleRemoveCustomSetup = useCallback((setupName: string) => {
    setCustomSetups((prev) => {
      const next = prev.filter((s) => s !== setupName);
      try {
        localStorage.setItem(LOCAL_STORAGE_CUSTOM_SETUPS, JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  }, []);

  const allAvailableStrategies = Array.from(new Set([...DEFAULT_STRATEGIES, ...customSetups]));

  // Mentorship signal simulation state
  const [signalSymbol, setSignalSymbol] = useState<string>('XAUUSD');
  const [signalType, setSignalType] = useState<'BUY' | 'SELL'>('BUY');
  const [signalEntry, setSignalEntry] = useState<string>('2685.50');
  const [signalSL, setSignalSL] = useState<string>('2678.00');
  const [signalTP, setSignalTP] = useState<string>('2705.00');
  const [signalRisk, setSignalRisk] = useState<string>('1.0%');
  const [signalBroadcastNotice, setSignalBroadcastNotice] = useState<boolean>(false);

  // Load real trades from existing app storage & initialize URL state
  useEffect(() => {
    let initialTrades = SAMPLE_TRADES;
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      const savedAcc = localStorage.getItem(LOCAL_STORAGE_ACC);
      const savedSize = localStorage.getItem(LOCAL_STORAGE_ACC_SIZE);
      const savedSyncedInfo = localStorage.getItem(LOCAL_STORAGE_SYNCED_INFO);
      const savedCustomSetups = localStorage.getItem(LOCAL_STORAGE_CUSTOM_SETUPS);
      const savedPlaybookMeta = localStorage.getItem(LOCAL_STORAGE_PLAYBOOK_META);

      if (savedCustomSetups) {
        try {
          const parsedSetups = JSON.parse(savedCustomSetups);
          if (Array.isArray(parsedSetups)) setCustomSetups(parsedSetups);
        } catch (e) {}
      }

      if (savedPlaybookMeta) {
        try {
          const parsedMeta = JSON.parse(savedPlaybookMeta);
          if (parsedMeta && typeof parsedMeta === 'object') {
            setPlaybookMeta((prev) => ({ ...prev, ...parsedMeta }));
          }
        } catch (e) {}
      }

      if (savedSyncedInfo) {
        try {
          const parsedInfo = JSON.parse(savedSyncedInfo);
          setSyncedAccountInfo(parsedInfo);
        } catch (e) {}
      }

      if (savedSize) {
        const parsedSize = parseFloat(savedSize);
        if (!isNaN(parsedSize) && parsedSize > 0) {
          setAccountSize(parsedSize);
        }
      } else {
        setAccountSize(10000);
      }

      if (savedAcc) {
        setAccountName(savedAcc);
      } else {
        setAccountName('Live MT5 #8492015');
      }

      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          initialTrades = parsed;
          setTrades(parsed);
          setIsLoaded(true);
        } else {
          setTrades(SAMPLE_TRADES);
          setIsLoaded(true);
        }
      } else {
        setTrades(SAMPLE_TRADES);
        setIsLoaded(true);
      }
    } catch (e) {
      console.error('Failed to load trades', e);
      setTrades(SAMPLE_TRADES);
      setIsLoaded(true);
    }

    // Initialize state from URL query parameters
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as DemoNavTab | null;
      const validTabs: DemoNavTab[] = [
        'dashboard',
        'calendar',
        'trades',
        'analysis',
        'accounts',
        'backtesting',
        'mentorship',
      ];
      const initialTab = tabParam && validTabs.includes(tabParam) ? tabParam : 'dashboard';
      if (initialTab !== 'dashboard') {
        setActiveTab(initialTab);
      }

      const dateParam = params.get('date');
      if (dateParam) {
        setSelectedDate(dateParam);
      }

      const tradeParam = params.get('trade');
      if (tradeParam) {
        const found = initialTrades.find((t) => t.id === tradeParam);
        if (found) setActiveTradeModal(found);
      }

      // Establish root history state
      if (!window.history.state || !window.history.state.tab) {
        window.history.replaceState(
          { tab: initialTab, date: dateParam, tradeId: tradeParam, isAppRoot: initialTab === 'dashboard' },
          '',
          window.location.href
        );
      }
    }
  }, []);

  const metrics = calculateAccountMetrics(trades);
  const isNetPositive = metrics.netProfit >= 0;

  // Account Capital & Margin Math
  // Prioritize real balance and equity reported by MT5 broker
  const currentBalance = syncedAccountInfo?.balance ?? (accountSize + metrics.netProfit);
  const currentEquity = syncedAccountInfo?.equity ?? (accountSize + metrics.netProfit);
  const equityGrowthPct = accountSize > 0 ? (metrics.netProfit / accountSize) * 100 : 0;

  // Used & Free Margin calculations (uses live MT5 margin when connected)
  const typicalLots = trades.length > 0 ? trades[0].lots : 0.5;
  const usedMargin =
    syncedAccountInfo?.margin && syncedAccountInfo.margin > 0
      ? syncedAccountInfo.margin
      : Math.min(accountSize * 0.15, Math.max(120, typicalLots * 950));

  const freeMargin =
    syncedAccountInfo?.margin_free && syncedAccountInfo.margin_free > 0
      ? syncedAccountInfo.margin_free
      : Math.max(0, currentEquity - usedMargin);

  const usedMarginPct = currentEquity > 0 ? (usedMargin / currentEquity) * 100 : 0;
  const freeMarginPct = Math.max(0, 100 - usedMarginPct);

  const marginLevel =
    syncedAccountInfo?.margin_level && syncedAccountInfo.margin_level > 0
      ? syncedAccountInfo.margin_level
      : (usedMargin > 0 ? (currentEquity / usedMargin) * 100 : 9999);

  // Peak High Watermark & Peak Drawdown (Standard personal broker & institutional metrics)
  let runningEquity = accountSize;
  let peakEquity = accountSize;
  const sortedTradesAsc = [...trades].sort(
    (a, b) => new Date(a.closeTime).getTime() - new Date(b.closeTime).getTime()
  );
  for (const trade of sortedTradesAsc) {
    runningEquity += trade.netProfit;
    if (runningEquity > peakEquity) {
      peakEquity = runningEquity;
    }
  }
  const peakDrawdownDollar = Math.max(0, peakEquity - currentEquity);
  const peakDrawdownPct = peakEquity > 0 ? (peakDrawdownDollar / peakEquity) * 100 : 0;

  const handleUpdateAccountSize = (size: number) => {
    setAccountSize(size);
    setIsEditingSize(false);
    try {
      localStorage.setItem(LOCAL_STORAGE_ACC_SIZE, size.toString());
    } catch (e) {
      console.error(e);
    }
  };

  const handleCustomSizeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(customSizeInput.replace(/[^0-9.]/g, ''));
    if (!isNaN(val) && val > 0) {
      handleUpdateAccountSize(val);
      setCustomSizeInput('');
    } else {
      setIsEditingSize(false);
    }
  };

  // Filter trades
  const filteredTrades = trades.filter((t) => {
    if (selectedDate) {
      const tradeDate = t.closeTime.slice(0, 10);
      if (tradeDate !== selectedDate) return false;
    }
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const match =
        t.symbol.toLowerCase().includes(q) ||
        t.ticket.toLowerCase().includes(q) ||
        t.setup?.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (directionFilter !== 'ALL' && t.type !== directionFilter) return false;
    if (outcomeFilter === 'WIN' && t.netProfit <= 0) return false;
    if (outcomeFilter === 'LOSS' && t.netProfit >= 0) return false;
    return true;
  });

  // Sort trades
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      if (field === 'symbol' || field === 'session' || field === 'setup') {
        setSortDirection('asc');
      } else {
        setSortDirection('desc');
      }
    }
  };

  const sortedTrades = [...filteredTrades].sort((a, b) => {
    let aVal: any = a[sortField];
    let bVal: any = b[sortField];

    if (sortField === 'closeTime') {
      aVal = new Date(a.closeTime).getTime();
      bVal = new Date(b.closeTime).getTime();
    } else if (sortField === 'setup') {
      aVal = a.setup || '';
      bVal = b.setup || '';
    } else if (sortField === 'session') {
      aVal = a.session || '';
      bVal = b.session || '';
    } else if (sortField === 'followedRules') {
      aVal = a.followedRules ? 1 : 0;
      bVal = b.followedRules ? 1 : 0;
    }

    if (aVal === undefined || aVal === null) aVal = '';
    if (bVal === undefined || bVal === null) bVal = '';

    if (typeof aVal === 'string') {
      const res = aVal.localeCompare(bVal);
      return sortDirection === 'asc' ? res : -res;
    }

    if (sortDirection === 'asc') {
      return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
    } else {
      return aVal < bVal ? 1 : aVal > bVal ? -1 : 0;
    }
  });

  const handleImportTrades = (
    newTrades: MetaTraderTrade[],
    accLabel: string,
    syncedSize?: number,
    accInfo?: SyncedAccountInfo
  ) => {
    setTrades(newTrades);
    setAccountName(accLabel);

    // Compute or set accurate starting account size / deposit
    let targetSize = syncedSize;
    if (!targetSize || targetSize <= 0) {
      if (accInfo?.balance && accInfo.balance > 0) {
        const netProfit = newTrades.reduce((sum, t) => sum + (t.netProfit || 0), 0);
        targetSize = Math.max(10, Math.round((accInfo.balance - netProfit) * 100) / 100);
      }
    }

    if (targetSize && targetSize > 0) {
      setAccountSize(targetSize);
      try {
        localStorage.setItem(LOCAL_STORAGE_ACC_SIZE, targetSize.toString());
      } catch (e) {}
    }

    if (accInfo) {
      setSyncedAccountInfo(accInfo);
      try {
        localStorage.setItem(LOCAL_STORAGE_SYNCED_INFO, JSON.stringify(accInfo));
      } catch (e) {}
    }

    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newTrades));
      localStorage.setItem(LOCAL_STORAGE_ACC, accLabel);
    } catch (e) {
      console.error('Failed to save imported trades to localStorage:', e);
    }
  };

  const handleBroadcastSignal = (e: React.FormEvent) => {
    e.preventDefault();
    setSignalBroadcastNotice(true);
    setTimeout(() => setSignalBroadcastNotice(false), 3000);
  };

  // Instant 1-click inline journaling helpers
  const handleQuickToggleRules = (tradeId: string) => {
    setTrades((prev) => {
      const next = prev.map((t) =>
        t.id === tradeId ? { ...t, followedRules: !t.followedRules } : t
      );
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  const handleQuickTagSetup = (tradeId: string, setupName: string) => {
    setTrades((prev) => {
      const next = prev.map((t) =>
        t.id === tradeId ? { ...t, setup: setupName } : t
      );
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  // Synchronized Navigation with Browser History
  const navigateToTab = useCallback(
    (newTab: DemoNavTab, options: { replace?: boolean } = {}) => {
      setActiveTab(newTab);
      setIsMobileMenuOpen(false);

      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (newTab === 'dashboard') {
          url.searchParams.delete('tab');
        } else {
          url.searchParams.set('tab', newTab);
        }
        url.searchParams.delete('trade');

        const state = { tab: newTab };
        if (options.replace) {
          window.history.replaceState(state, '', url.pathname + url.search);
        } else {
          window.history.pushState(state, '', url.pathname + url.search);
        }
      }
    },
    []
  );

  const handleSelectCalendarDate = useCallback(
    (date: string | null) => {
      setSelectedDate(date);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (date) {
          url.searchParams.set('date', date);
          window.history.pushState({ tab: activeTab, date }, '', url.pathname + url.search);
        } else {
          url.searchParams.delete('date');
          window.history.pushState({ tab: activeTab }, '', url.pathname + url.search);
        }
      }
    },
    [activeTab]
  );

  const openTradeModal = useCallback(
    (trade: MetaTraderTrade) => {
      setActiveTradeModal(trade);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('trade', trade.id);
        window.history.pushState(
          { tab: activeTab, date: selectedDate, tradeId: trade.id },
          '',
          url.pathname + url.search
        );
      }
    },
    [activeTab, selectedDate]
  );

  const closeTradeModal = useCallback(() => {
    setActiveTradeModal(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('trade')) {
        url.searchParams.delete('trade');
        if (window.history.state?.tradeId) {
          window.history.back();
        } else {
          window.history.replaceState({ tab: activeTab, date: selectedDate }, '', url.pathname + url.search);
        }
      }
    }
  }, [activeTab, selectedDate]);

  const cycleTradeModal = useCallback(
    (trade: MetaTraderTrade) => {
      setActiveTradeModal(trade);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('trade', trade.id);
        window.history.replaceState(
          { tab: activeTab, date: selectedDate, tradeId: trade.id },
          '',
          url.pathname + url.search
        );
      }
    },
    [activeTab, selectedDate]
  );

  const handleGoBack = useCallback(() => {
    if (activeTradeModal) {
      closeTradeModal();
      return;
    }
    if (isSyncModalOpen) {
      setIsSyncModalOpen(false);
      return;
    }
    if (selectedDate) {
      handleSelectCalendarDate(null);
      return;
    }
    if (
      typeof window !== 'undefined' &&
      window.history.length > 1 &&
      window.history.state?.tab &&
      !window.history.state.isAppRoot
    ) {
      window.history.back();
    } else {
      navigateToTab('dashboard');
    }
  }, [
    activeTradeModal,
    isSyncModalOpen,
    selectedDate,
    closeTradeModal,
    handleSelectCalendarDate,
    navigateToTab,
  ]);

  // Popstate listener to handle browser back / forward buttons
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as DemoNavTab | null;
      const stateTab = event.state?.tab as DemoNavTab | null;
      const targetTab = stateTab || tabParam || 'dashboard';

      const validTabs: DemoNavTab[] = [
        'dashboard',
        'calendar',
        'trades',
        'analysis',
        'accounts',
        'backtesting',
        'mentorship',
      ];

      if (validTabs.includes(targetTab)) {
        setActiveTab(targetTab);
      } else {
        setActiveTab('dashboard');
      }

      // Sync calendar date filter
      const dateParam = params.get('date') || event.state?.date || null;
      setSelectedDate(dateParam);

      // Check if modal should be closed or opened
      const tradeId = params.get('trade') || event.state?.tradeId;
      if (tradeId) {
        const found = trades.find((t) => t.id === tradeId);
        if (found) setActiveTradeModal(found);
      } else {
        setActiveTradeModal(null);
      }

      setIsMobileMenuOpen(false);
      setIsSyncModalOpen(false);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [trades]);

  // Active trade indexing for fast ← / → cycling
  const activeTradeIndex = activeTradeModal
    ? sortedTrades.findIndex((t) => t.id === activeTradeModal.id)
    : -1;

  const handlePrevTrade =
    activeTradeIndex > 0
      ? () => cycleTradeModal(sortedTrades[activeTradeIndex - 1])
      : undefined;

  const handleNextTrade =
    activeTradeIndex >= 0 && activeTradeIndex < sortedTrades.length - 1
      ? () => cycleTradeModal(sortedTrades[activeTradeIndex + 1])
      : undefined;

  const renderSortIndicator = (field: SortField) => {
    const isActive = sortField === field;
    return (
      <span className="inline-flex items-center ml-1">
        {isActive ? (
          sortDirection === 'asc' ? (
            <ChevronUp className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 text-zinc-600 group-hover:text-zinc-400 transition" />
        )}
      </span>
    );
  };

  const pageTitles: Record<DemoNavTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Trading Dashboard',
      subtitle: 'Real-time performance metrics, account health, and equity curve'
    },
    calendar: {
      title: 'P&L Calendar & Heatmap',
      subtitle: 'Daily net return matrix, win rates, and weekly totals'
    },
    trades: {
      title: 'Trade Journal & Execution Log',
      subtitle: 'Complete verified history of MT5 executions and setups'
    },
    analyses: {
      title: 'Chart Studio & Market Structure',
      subtitle: 'Interactive multi-timeframe TradingView charts and trade replays'
    },
    accounts: {
      title: 'Connected Trading Accounts',
      subtitle: 'MetaTrader 5 broker daemon, funded evaluation, and credentials'
    },
    backtesting: {
      title: 'Strategy Backtesting & Playbook',
      subtitle: 'Statistical edge verification, setup testing, and R:R simulation'
    },
    mentorship: {
      title: 'Mentorship & Remote Signal Terminal',
      subtitle: 'Broadcast verified execution signals with instant auto-mirroring to student accounts'
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#09090b] text-zinc-100 flex flex-col font-sans selection:bg-emerald-500/20 selection:text-emerald-300">
      {/* Main App Shell (Left Sidebar + Content) */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Pinned Stationary Left Sidebar Menu */}
        <CleanSidebar
          activeTab={activeTab}
          onSelectTab={navigateToTab}
          isOpenMobile={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          tradeCount={trades.length}
          accountName={accountName}
          onOpenSyncModal={() => {
            setSyncModalTab('mt5');
            setIsSyncModalOpen(true);
          }}
        />

        {/* Right Content Area (Independently Scrollable) */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto bg-[#09090b]">
          {/* Compact Top Header Bar */}
          <header className="h-11 px-3 sm:px-4 border-b border-white/[0.07] bg-[#0b0d11]/90 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between gap-3 shrink-0">
            {/* Left: Mobile Menu Trigger + Back Button + Title */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                className="p-1 text-zinc-400 hover:text-white rounded border border-white/[0.08] lg:hidden"
                title="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              {activeTab !== 'dashboard' && (
                <button
                  onClick={handleGoBack}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition shrink-0 group cursor-pointer"
                  title="Go back"
                >
                  <ArrowLeft className="w-3 h-3 text-emerald-400 group-hover:-translate-x-0.5 transition-transform" />
                  <span>Back</span>
                </button>
              )}

              <div className="flex items-baseline gap-2.5 truncate">
                <h1 className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
                  {pageTitles[activeTab].title}
                </h1>
                <span className="text-[11px] text-zinc-500 hidden md:inline truncate">
                  {pageTitles[activeTab].subtitle}
                </span>
              </div>
            </div>

            {/* Right: Account Indicator, Sync, & Overflow Menu */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] text-[11px] text-zinc-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="font-mono text-zinc-300 truncate max-w-[140px]">{accountName}</span>
                <span className="text-zinc-600">•</span>
                <span className="font-mono text-emerald-400 font-semibold">
                  ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </span>
              </div>

              <button
                onClick={() => {
                  setSyncModalTab('mt5');
                  setIsSyncModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 rounded-md transition cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span className="hidden sm:inline">Sync MT5</span>
              </button>

              {/* Overflow Utilities Menu */}
              <div className="relative">
                <button
                  onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                  className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] border border-white/[0.08] transition cursor-pointer"
                  title="Utilities"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>

                {isMoreMenuOpen && (
                  <div
                    onMouseLeave={() => setIsMoreMenuOpen(false)}
                    className="absolute right-0 mt-1.5 w-44 rounded-lg bg-zinc-900/95 border border-white/[0.1] shadow-2xl py-1 text-xs backdrop-blur-lg z-50"
                  >
                    <button
                      onClick={() => {
                        setSyncModalTab('upload');
                        setIsSyncModalOpen(true);
                        setIsMoreMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-zinc-300 hover:text-white hover:bg-white/[0.06] flex items-center gap-2"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-400" />
                      <span>Import Statement</span>
                    </button>
                    <button
                      onClick={() => {
                        setTrades(SAMPLE_TRADES);
                        setIsMoreMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-zinc-300 hover:text-white hover:bg-white/[0.06] flex items-center gap-2"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>Reset Sample Data</span>
                    </button>
                    <div className="border-t border-white/[0.06] my-1" />
                    <Link
                      href="/"
                      className="w-full text-left px-3 py-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center gap-2"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Switch to Classic Layout</span>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Content Area Body */}
          <main className="flex-1 px-3 sm:px-4 py-2.5 space-y-3">
            {/* ================================================================= */}
            {/* TAB 1: DASHBOARD */}
            {/* ================================================================= */}
            {activeTab === 'dashboard' && (
              <div className="space-y-3 animate-in fade-in duration-150">
                {/* Account Capital, Size & Margin Health Command Strip */}
                <div className="rounded-xl border border-white/[0.08] bg-[#0c0e13] p-3.5 relative overflow-hidden">
                  {/* Header: Identity, Live Tag & Quick Capital Selector */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-white/[0.06] relative z-10">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                        <Wallet className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-bold text-white tracking-tight">{accountName}</h2>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            Live MT5
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-400 font-mono flex items-center gap-1.5">
                          <span>{syncedAccountInfo?.company || 'Live Broker'}</span>
                          <span>•</span>
                          <span>Leverage {syncedAccountInfo?.leverage ? `1:${syncedAccountInfo.leverage}` : '1:100'}</span>
                          <span>•</span>
                          <span>Currency: {syncedAccountInfo?.currency || 'USD'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Capital / Deposit Presets */}
                    <div className="flex items-center gap-1 bg-white/[0.03] p-0.5 rounded-lg border border-white/[0.06] text-xs">
                      <span className="text-[10px] uppercase font-sans text-zinc-500 font-semibold px-1.5">
                        Deposit:
                      </span>
                      {[5000, 10000, 25000, 50000, 100000].map((size) => (
                        <button
                          key={size}
                          onClick={() => handleUpdateAccountSize(size)}
                          className={`px-2 py-0.5 rounded text-[11px] font-mono font-medium transition cursor-pointer ${
                            accountSize === size
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold'
                              : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          ${size >= 1000 ? `${size / 1000}k` : size}
                        </button>
                      ))}

                      {isEditingSize ? (
                        <form onSubmit={handleCustomSizeSubmit} className="flex items-center gap-1">
                          <input
                            type="text"
                            placeholder="e.g. 10000"
                            value={customSizeInput}
                            onChange={(e) => setCustomSizeInput(e.target.value)}
                            autoFocus
                            className="w-20 px-2 py-0.5 bg-black/50 border border-emerald-500/40 rounded text-xs text-white font-mono focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="p-1 rounded bg-emerald-500 text-black hover:bg-emerald-400 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsEditingSize(false)}
                            className="p-1 rounded text-zinc-400 hover:text-white cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </form>
                      ) : (
                        <button
                          onClick={() => {
                            setCustomSizeInput(accountSize.toString());
                            setIsEditingSize(true);
                          }}
                          className="px-2 py-0.5 text-zinc-400 hover:text-white hover:bg-white/[0.04] rounded text-[11px] font-mono flex items-center gap-1 transition cursor-pointer"
                          title="Enter custom balance / deposit"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Custom</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 5 Primary Financial & Margin Metrics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-3 relative z-10 font-mono">
                    {/* 1. Initial Deposit / Starting Balance */}
                    <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                      <div className="flex items-center justify-between text-zinc-400 text-[10px] font-sans">
                        <span>Initial Deposit</span>
                        <span className="text-zinc-500">Starting</span>
                      </div>
                      <div className="text-base font-bold text-white mt-0.5">
                        ${accountSize.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                    </div>

                    {/* 2. Live Equity */}
                    <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                      <div className="flex items-center justify-between text-zinc-400 text-[10px] font-sans">
                        <span>Current Equity</span>
                        <span className={`font-semibold ${isNetPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isNetPositive ? '+' : ''}{equityGrowthPct.toFixed(2)}%
                        </span>
                      </div>
                      <div className={`text-base font-bold mt-0.5 ${isNetPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                        ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                    </div>

                    {/* 3. Free Margin */}
                    <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                      <div className="flex items-center justify-between text-zinc-400 text-[10px] font-sans">
                        <span>Free Margin</span>
                        <span className="text-emerald-400 font-semibold">{freeMarginPct.toFixed(1)}%</span>
                      </div>
                      <div className="text-base font-bold text-zinc-100 mt-0.5">
                        ${freeMargin.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                    </div>

                    {/* 4. Used Margin */}
                    <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                      <div className="flex items-center justify-between text-zinc-400 text-[10px] font-sans">
                        <span>Used Margin</span>
                        <span className="text-zinc-500 font-mono">1:100</span>
                      </div>
                      <div className="text-base font-bold text-zinc-200 mt-0.5">
                        ${usedMargin.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                    </div>

                    {/* 5. Margin Level */}
                    <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05] col-span-2 sm:col-span-1">
                      <div className="flex items-center justify-between text-zinc-400 text-[10px] font-sans">
                        <span>Margin Level</span>
                        <span className="px-1 py-0.2 rounded bg-emerald-500/15 text-emerald-400 font-semibold">
                          Healthy
                        </span>
                      </div>
                      <div className="text-base font-bold text-emerald-400 mt-0.5">
                        {marginLevel > 9999 ? '∞' : `${marginLevel.toLocaleString('en-US', { maximumFractionDigits: 0 })}%`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4 Primary KPI Tiles */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    <div className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Net Realized P&L</div>
                    <div className={`text-lg font-bold font-mono tracking-tight mt-0.5 ${isNetPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isNetPositive ? '+' : ''}${metrics.netProfit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5 font-mono">
                      +${metrics.grossProfit.toFixed(0)} win / -${metrics.grossLoss.toFixed(0)} loss
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    <div className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Win Rate</div>
                    <div className="text-lg font-bold font-mono tracking-tight text-white mt-0.5">
                      {metrics.winRate}%
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {metrics.winningTrades} wins • {metrics.losingTrades} losses
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    <div className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Profit Factor</div>
                    <div className="text-lg font-bold font-mono tracking-tight text-white mt-0.5">
                      {metrics.profitFactor > 900 ? '∞' : metrics.profitFactor.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {metrics.profitFactor >= 1.5 ? <span className="text-emerald-400 font-medium">Institutional Grade</span> : 'Target > 1.5'}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    <div className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Avg Expectancy</div>
                    <div className={`text-lg font-bold font-mono tracking-tight mt-0.5 ${metrics.expectancy >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {metrics.expectancy >= 0 ? '+' : ''}${metrics.expectancy.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5 font-mono">
                      per trade ({trades.length} total)
                    </div>
                  </div>
                </div>

                {/* Primary Performance Row: Equity Curve + Account Specifications */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <div className="lg:col-span-8 rounded-xl border border-white/[0.07] bg-white/[0.01] p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Cumulative Equity Growth</h3>
                      </div>
                      <span className="text-[10px] text-zinc-500">Auto-calculated</span>
                    </div>
                    <EquityCurve trades={trades} />
                  </div>

                  <div className="lg:col-span-4 rounded-xl border border-white/[0.07] bg-white/[0.01] p-3.5 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Account Specifications</h3>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
                          Live Broker
                        </span>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.04]">
                          <span className="text-zinc-400">Initial Deposit</span>
                          <span className="font-mono text-white font-bold">${accountSize.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.04]">
                          <span className="text-zinc-400">Live Equity</span>
                          <span className={`font-mono font-bold ${isNetPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                            ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.04]">
                          <span className="text-zinc-400">Free Margin</span>
                          <span className="font-mono text-zinc-200 font-semibold">${freeMargin.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.04]">
                          <span className="text-zinc-400">Used Margin</span>
                          <span className="font-mono text-zinc-300">${usedMargin.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.04]">
                          <span className="text-zinc-400">Margin Level</span>
                          <span className="text-emerald-400 font-semibold font-mono">
                            {marginLevel > 9999 ? '∞' : `${marginLevel.toLocaleString('en-US', { maximumFractionDigits: 0 })}%`} (Safe)
                          </span>
                        </div>
                        <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.04]">
                          <span className="text-zinc-400">Leverage</span>
                          <span className="font-mono text-zinc-200">1:100 Raw Spread</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">Connected Broker</span>
                          <span className="text-zinc-300 font-medium">
                            {syncedAccountInfo?.company || 'MetaTrader 5 Server'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => navigateToTab('trades')}
                      className="w-full py-1.5 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-white text-xs font-semibold transition border border-white/[0.08] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Open Complete Trades Journal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Recent Trades Preview */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Recent Executions</h3>
                    <button
                      onClick={() => navigateToTab('trades')}
                      className="text-xs text-emerald-400 hover:text-emerald-300 transition flex items-center gap-1 font-medium"
                    >
                      <span>View All ({trades.length})</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="rounded-xl border border-white/[0.07] overflow-hidden bg-white/[0.01]">
                    <div className="divide-y divide-white/[0.05]">
                      {trades.slice(0, 5).map((t) => {
                        const isProfit = t.netProfit >= 0;
                        return (
                          <div
                            key={t.id}
                            onClick={() => openTradeModal(t)}
                            className="p-3.5 sm:px-5 flex items-center justify-between hover:bg-white/[0.02] cursor-pointer transition gap-3 text-xs"
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-bold text-white text-sm font-sans">{t.symbol}</span>
                              <span
                                className={`px-2 py-0.5 rounded font-mono font-bold text-[11px] ${
                                  t.type === 'BUY'
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                }`}
                              >
                                {t.type} {t.lots.toFixed(2)}L
                              </span>
                              <span className="text-zinc-500 text-[11px] font-mono hidden md:inline">
                                #{t.ticket}
                              </span>
                            </div>

                            <div className="flex items-center gap-4">
                              <div className="text-right">
                                <div className={`font-bold font-mono text-sm ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                                  {isProfit ? '+' : ''}${t.netProfit.toFixed(2)}
                                </div>
                                <div className="text-[10px] text-zinc-500 font-mono">
                                  {t.pips >= 0 ? `+${t.pips}` : t.pips} pips
                                </div>
                              </div>
                              <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 2: CALENDAR */}
            {/* ================================================================= */}
            {activeTab === 'calendar' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <PnLCalendar
                  trades={trades}
                  selectedDate={selectedDate}
                  onSelectDate={handleSelectCalendarDate}
                />

                {selectedDate && (
                  <div className="space-y-3 rounded-2xl border border-emerald-500/20 bg-emerald-950/10 p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CalendarIcon className="w-4 h-4 text-emerald-400" />
                        <h3 className="text-sm font-bold text-white">
                          Trades Executed on {selectedDate}
                        </h3>
                      </div>
                      <button
                        onClick={() => handleSelectCalendarDate(null)}
                        className="text-xs text-zinc-400 hover:text-white px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] transition"
                      >
                        Clear Day Filter
                      </button>
                    </div>

                    <div className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.06] overflow-hidden bg-zinc-950">
                      {filteredTrades.map((t) => (
                        <div
                          key={t.id}
                          onClick={() => openTradeModal(t)}
                          className="p-3.5 flex items-center justify-between hover:bg-white/[0.03] cursor-pointer transition text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold text-white font-sans">{t.symbol}</span>
                            <span className="font-mono text-zinc-400">
                              {t.openPrice} → {t.closePrice}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span
                              className={`font-mono font-bold ${
                                t.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {t.netProfit >= 0 ? '+' : ''}${t.netProfit.toFixed(2)}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 3: TRADES */}
            {/* ================================================================= */}
            {activeTab === 'trades' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                {/* Search & Filter Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1 max-w-md">
                    <div className="relative flex-1">
                      <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Filter by symbol, ticket, or setup..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 text-xs bg-white/[0.03] border border-white/[0.08] rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-white/30 font-sans transition"
                      />
                    </div>
                    {selectedDate && (
                      <button
                        onClick={() => handleSelectCalendarDate(null)}
                        title="Clear date filter"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition whitespace-nowrap shrink-0"
                      >
                        <span>{selectedDate}</span>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Direction Filter */}
                    <div className="inline-flex rounded-lg bg-white/[0.03] p-0.5 border border-white/[0.08] text-xs">
                      {(['ALL', 'BUY', 'SELL'] as const).map((dir) => (
                        <button
                          key={dir}
                          onClick={() => setDirectionFilter(dir)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                            directionFilter === dir
                              ? 'bg-white/[0.12] text-white font-semibold'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {dir}
                        </button>
                      ))}
                    </div>

                    {/* Outcome Filter */}
                    <div className="inline-flex rounded-lg bg-white/[0.03] p-0.5 border border-white/[0.08] text-xs">
                      {(['ALL', 'WIN', 'LOSS'] as const).map((out) => (
                        <button
                          key={out}
                          onClick={() => setOutcomeFilter(out)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                            outcomeFilter === out
                              ? 'bg-white/[0.12] text-white font-semibold'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {out === 'ALL' ? 'All' : out === 'WIN' ? 'Winners' : 'Losses'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Minimalist Financial Table */}
                <div className="rounded-xl border border-white/[0.07] overflow-hidden bg-white/[0.01]">
                  {/* Mobile Card View (< 640px) */}
                  <div className="sm:hidden">
                    {/* Mobile Sort Bar */}
                    <div className="px-3.5 py-2.5 bg-white/[0.02] border-b border-white/[0.06] flex items-center justify-between text-xs">
                      <span className="text-[11px] text-zinc-400 font-medium">Sort by:</span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'closeTime', label: 'Date' },
                            { id: 'symbol', label: 'Symbol' },
                            { id: 'netProfit', label: 'P&L' },
                            { id: 'pips', label: 'Pips' },
                          ] as const
                        ).map((item) => {
                          const isActive = sortField === item.id;
                          return (
                            <button
                              key={item.id}
                              onClick={() => handleSort(item.id)}
                              className={`px-2 py-1 rounded text-[10px] font-mono flex items-center gap-1 transition ${
                                isActive
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold'
                                  : 'text-zinc-400 hover:text-white bg-white/[0.02] border border-white/[0.05]'
                              }`}
                            >
                              <span>{item.label}</span>
                              {isActive && (
                                sortDirection === 'asc' ? (
                                  <ChevronUp className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <ChevronDown className="w-3 h-3 text-emerald-400" />
                                )
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="divide-y divide-white/[0.05]">
                      {sortedTrades.length === 0 ? (
                        <div className="p-8 text-center text-xs text-zinc-500">No trades match your search.</div>
                      ) : (
                        sortedTrades.map((t) => {
                          const isProfit = t.netProfit >= 0;
                          return (
                            <div
                              key={t.id}
                              onClick={() => openTradeModal(t)}
                              className="p-4 space-y-2 hover:bg-white/[0.02] cursor-pointer transition"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-white text-sm">{t.symbol}</span>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                                      t.type === 'BUY'
                                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                    }`}
                                  >
                                    {t.type} {t.lots.toFixed(2)}L
                                  </span>
                                </div>
                                <span
                                  className={`text-sm font-bold font-mono ${
                                    isProfit ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {isProfit ? '+' : ''}${t.netProfit.toFixed(2)}
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
                                <div>
                                  {t.openPrice} → {t.closePrice}
                                </div>
                                <div>{t.pips >= 0 ? `+${t.pips}` : t.pips} pips</div>
                              </div>

                              {/* Mobile 1-Click Fast Tagging Strip */}
                              <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.04] text-[11px]" onClick={(e) => e.stopPropagation()}>
                                <div>
                                  {t.setup ? (
                                    <span className="text-[10px] font-mono text-zinc-300 px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">
                                      {t.setup}
                                    </span>
                                  ) : (
                                    <button
                                      onClick={() => handleQuickTagSetup(t.id, 'ICT Silver Bullet')}
                                      className="text-[10px] px-2 py-0.5 rounded border border-dashed border-white/[0.12] text-zinc-400 hover:text-white transition"
                                    >
                                      + Tag Silver Bullet
                                    </button>
                                  )}
                                </div>

                                <button
                                  onClick={() => handleQuickToggleRules(t.id)}
                                  className={`text-[10px] px-2 py-0.5 rounded font-semibold transition flex items-center gap-1 ${
                                    t.followedRules
                                      ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/25'
                                      : 'text-rose-400 bg-rose-500/10 border border-rose-500/25'
                                  }`}
                                >
                                  {t.followedRules ? <CheckCircle2 className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
                                  <span>{t.followedRules ? 'Followed Plan' : 'Rule Mistake'}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Desktop Full Table (>= 640px) */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-white/[0.02] border-b border-white/[0.06] text-[11px] text-zinc-400 uppercase tracking-wider font-sans select-none">
                        <tr>
                          <th
                            onClick={() => handleSort('closeTime')}
                            className={`py-2.5 px-4 font-semibold cursor-pointer transition group ${
                              sortField === 'closeTime' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Date / Time"
                          >
                            <div className="flex items-center">
                              <span>Date / Time</span>
                              {renderSortIndicator('closeTime')}
                            </div>
                          </th>
                          <th
                            onClick={() => handleSort('symbol')}
                            className={`py-2.5 px-3 font-semibold cursor-pointer transition group ${
                              sortField === 'symbol' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Symbol (A-Z / Z-A)"
                          >
                            <div className="flex items-center">
                              <span>Symbol</span>
                              {renderSortIndicator('symbol')}
                            </div>
                          </th>
                          <th
                            onClick={() => handleSort('type')}
                            className={`py-2.5 px-3 font-semibold cursor-pointer transition group ${
                              sortField === 'type' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Order Type (BUY / SELL)"
                          >
                            <div className="flex items-center">
                              <span>Type</span>
                              {renderSortIndicator('type')}
                            </div>
                          </th>
                          <th
                            onClick={() => handleSort('lots')}
                            className={`py-2.5 px-3 font-semibold cursor-pointer transition group ${
                              sortField === 'lots' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Position Size (Lots)"
                          >
                            <div className="flex items-center">
                              <span>Lots</span>
                              {renderSortIndicator('lots')}
                            </div>
                          </th>
                          <th
                            onClick={() => handleSort('closePrice')}
                            className={`py-2.5 px-3 font-semibold cursor-pointer transition group ${
                              sortField === 'closePrice' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Execution Price"
                          >
                            <div className="flex items-center">
                              <span>Execution</span>
                              {renderSortIndicator('closePrice')}
                            </div>
                          </th>
                          <th
                            onClick={() => handleSort('pips')}
                            className={`py-2.5 px-3 font-semibold cursor-pointer transition group ${
                              sortField === 'pips' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Pips"
                          >
                            <div className="flex items-center">
                              <span>Pips</span>
                              {renderSortIndicator('pips')}
                            </div>
                          </th>
                          <th
                            onClick={() => handleSort('netProfit')}
                            className={`py-2.5 px-3 font-semibold cursor-pointer transition group ${
                              sortField === 'netProfit' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Net P&L (Profit & Loss)"
                          >
                            <div className="flex items-center">
                              <span>Net P&L</span>
                              {renderSortIndicator('netProfit')}
                            </div>
                          </th>
                          <th
                            onClick={() => handleSort('session')}
                            className={`py-2.5 px-3 font-semibold cursor-pointer transition group ${
                              sortField === 'session' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Trading Session"
                          >
                            <div className="flex items-center">
                              <span>Session</span>
                              {renderSortIndicator('session')}
                            </div>
                          </th>
                          <th
                            onClick={() => handleSort('setup')}
                            className={`py-2.5 px-3 font-semibold cursor-pointer transition group ${
                              sortField === 'setup' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Trading Setup"
                          >
                            <div className="flex items-center">
                              <span>Setup</span>
                              {renderSortIndicator('setup')}
                            </div>
                          </th>
                          <th
                            onClick={() => handleSort('followedRules')}
                            className={`py-2.5 px-3 font-semibold cursor-pointer transition group ${
                              sortField === 'followedRules' ? 'text-emerald-400 font-bold bg-white/[0.02]' : 'hover:text-white'
                            }`}
                            title="Sort by Plan Adherence"
                          >
                            <div className="flex items-center">
                              <span>Rules</span>
                              {renderSortIndicator('followedRules')}
                            </div>
                          </th>
                          <th className="py-2.5 px-4 text-right font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.04]">
                        {sortedTrades.length === 0 ? (
                          <tr>
                            <td colSpan={11} className="py-12 text-center text-zinc-500 text-xs font-sans">
                              No trades found matching current filter criteria.
                            </td>
                          </tr>
                        ) : (
                          sortedTrades.map((t) => {
                            const isProfit = t.netProfit >= 0;
                            return (
                              <tr
                                key={t.id}
                                onClick={() => openTradeModal(t)}
                                className="hover:bg-white/[0.03] cursor-pointer transition group"
                              >
                                <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                                  {t.closeTime.slice(0, 16).replace('T', ' ')}
                                </td>

                                <td className="py-3 px-3 font-bold text-white font-sans">{t.symbol}</td>

                                <td className="py-3 px-3">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      t.type === 'BUY'
                                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                    }`}
                                  >
                                    {t.type}
                                  </span>
                                </td>

                                <td className="py-3 px-3 text-zinc-300">{t.lots.toFixed(2)}</td>

                                <td className="py-3 px-3 text-zinc-400">
                                  <span>{t.openPrice}</span>
                                  <span className="text-zinc-600 mx-1">→</span>
                                  <span className="text-zinc-200">{t.closePrice}</span>
                                </td>

                                <td
                                  className={`py-3 px-3 font-semibold ${
                                    t.pips >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {t.pips >= 0 ? `+${t.pips}` : t.pips}
                                </td>

                                <td
                                  className={`py-3 px-3 font-bold text-sm ${
                                    isProfit ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {isProfit ? '+' : ''}${t.netProfit.toFixed(2)}
                                </td>

                                <td className="py-3 px-3 text-zinc-400 font-sans text-[11px]">{t.session}</td>

                                {/* Fast Inline Setup Tagging (Dropdown with Default + Custom Strategies) */}
                                <td className="py-3 px-3 text-zinc-400 font-sans text-[11px]" onClick={(e) => e.stopPropagation()}>
                                  <select
                                    value={t.setup || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (val === '__ADD_CUSTOM__') {
                                        const custom = window.prompt('Enter new custom strategy name:');
                                        if (custom && custom.trim()) {
                                          handleAddCustomSetup(custom.trim());
                                          handleQuickTagSetup(t.id, custom.trim());
                                        }
                                      } else {
                                        handleQuickTagSetup(t.id, val);
                                      }
                                    }}
                                    className={`text-[11px] px-2 py-1 rounded-md border transition cursor-pointer focus:outline-none ${
                                      t.setup
                                        ? 'bg-white/[0.05] border-white/[0.12] text-zinc-200 font-medium'
                                        : 'bg-white/[0.02] border-white/[0.06] text-zinc-500 hover:text-zinc-300'
                                    }`}
                                  >
                                    <option value="" className="bg-zinc-900 text-zinc-400">
                                      + Select Setup...
                                    </option>
                                    {allAvailableStrategies.map((strat) => (
                                      <option key={strat} value={strat} className="bg-zinc-900 text-white">
                                        {strat}
                                      </option>
                                    ))}
                                    {t.setup && !allAvailableStrategies.includes(t.setup) && (
                                      <option value={t.setup} className="bg-zinc-900 text-white">
                                        {t.setup}
                                      </option>
                                    )}
                                    <option value="__ADD_CUSTOM__" className="bg-zinc-900 text-emerald-400 font-semibold">
                                      + Define Custom Strategy...
                                    </option>
                                  </select>
                                </td>

                                {/* Fast 1-Click Plan Adherence Toggle */}
                                <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    onClick={() => handleQuickToggleRules(t.id)}
                                    title="1-click plan adherence toggle"
                                    className={`px-2 py-0.5 rounded text-[10px] font-sans font-semibold transition inline-flex items-center gap-1 ${
                                      t.followedRules
                                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20'
                                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/25 hover:bg-rose-500/20'
                                    }`}
                                  >
                                    {t.followedRules ? (
                                      <>
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Plan</span>
                                      </>
                                    ) : (
                                      <>
                                        <ShieldAlert className="w-3 h-3" />
                                        <span>Mistake</span>
                                      </>
                                    )}
                                  </button>
                                </td>

                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openTradeModal(t);
                                    }}
                                    className="text-zinc-400 hover:text-white p-1 rounded hover:bg-white/[0.06] transition"
                                  >
                                    <ArrowRight className="w-3.5 h-3.5" />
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
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 4: ANALYSES */}
            {/* ================================================================= */}
            {activeTab === 'analyses' && (
              <div className="space-y-2.5 animate-in fade-in duration-150">
                {/* Watchlist Strip */}
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    <span className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider mr-1 hidden sm:inline">
                      Watchlist:
                    </span>
                    {['XAUUSD', 'NDX100', 'US30', 'EURUSD', 'GBPUSD', 'BTCUSD'].map((s) => (
                      <button
                        key={s}
                        onClick={() => setChartSymbol(s)}
                        className={`px-2.5 py-0.5 rounded text-xs font-mono font-semibold whitespace-nowrap transition cursor-pointer ${
                          chartSymbol === s
                            ? 'bg-white text-zinc-950'
                            : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <div className="text-[11px] text-zinc-400 hidden sm:block">
                    Live MT5 Feed • TradingView v5 Engine
                  </div>
                </div>

                {/* Embedded Standalone Chart */}
                <div className="rounded-xl border border-white/[0.08] overflow-hidden bg-[#131722]">
                  <StandaloneAnalysisChart
                    symbol={chartSymbol}
                    timeframe={chartTimeframe}
                    onTimeframeChange={setChartTimeframe}
                  />
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 5: ACCOUNTS */}
            {/* ================================================================= */}
            {activeTab === 'accounts' && (
              <div className="space-y-3 animate-in fade-in duration-150">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  {/* Primary Connected Account Card */}
                  <div className="lg:col-span-2 p-4 rounded-xl border border-white/[0.08] bg-white/[0.02] space-y-3.5">
                    <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
                          <Wallet className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white">{accountName}</h3>
                          <div className="text-[11px] text-zinc-400 font-mono">
                            Broker: {syncedAccountInfo?.company || 'MetaTrader 5 Live'} • Starting Deposit: ${accountSize.toLocaleString('en-US')}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Connected
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
                      <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                        <span className="text-zinc-500 text-[10px] uppercase font-sans block">Balance</span>
                        <span className="text-white font-bold text-sm mt-0.5 block">
                          ${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                        <span className="text-zinc-500 text-[10px] uppercase font-sans block">Equity</span>
                        <span className={`font-bold text-sm mt-0.5 block ${isNetPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                          ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                        <span className="text-zinc-500 text-[10px] uppercase font-sans block">Free Margin</span>
                        <span className="text-zinc-100 font-bold text-sm mt-0.5 block">
                          ${freeMargin.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                        <span className="text-zinc-500 text-[10px] uppercase font-sans block">Margin Level</span>
                        <span className="text-emerald-400 font-bold text-sm mt-0.5 block">
                          {marginLevel > 9999 ? '∞' : `${marginLevel.toLocaleString('en-US', { maximumFractionDigits: 0 })}%`}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => {
                          setSyncModalTab('mt5');
                          setIsSyncModalOpen(true);
                        }}
                        className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Force Sync Position History</span>
                      </button>

                      <button
                        onClick={() => {
                          setSyncModalTab('upload');
                          setIsSyncModalOpen(true);
                        }}
                        className="px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] text-white text-xs font-medium rounded-lg border border-white/[0.08] transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Import MT5 Statement</span>
                      </button>
                    </div>
                  </div>

                  {/* Local Daemon Heartbeat Card */}
                  <div className="p-4 rounded-xl border border-white/[0.08] bg-white/[0.02] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Sync Engine Health</span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.04]">
                        <span className="text-zinc-400">Daemon Host</span>
                        <span className="font-mono text-zinc-200">http://localhost:8000</span>
                      </div>
                      <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.04]">
                        <span className="text-zinc-400">Daemon Status</span>
                        <span className="text-emerald-400 font-semibold font-mono">Running</span>
                      </div>
                      <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.04]">
                        <span className="text-zinc-400">Server Type</span>
                        <span className="font-mono text-zinc-200">
                          {syncedAccountInfo?.company ? `${syncedAccountInfo.company} MT5` : 'Standard MT5'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400">Timezone</span>
                        <span className="font-mono text-zinc-200">GMT+2 / GMT+3</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB: REPLAY & BACKTESTING ENGINE + PLAYBOOK STRATEGIES            */}
            {/* ================================================================= */}
            {activeTab === 'backtesting' && (
              <div className="space-y-3 animate-in fade-in duration-150">
                {/* Bar-by-Bar Chart Replay Studio */}
                <BarReplayStudio
                  strategies={allAvailableStrategies}
                  initialSymbol={chartSymbol}
                  initialTimeframe="M15"
                  onLogToJournal={(simTrade: ClosedReplayTrade) => {
                    const newJournalTrade: MetaTraderTrade = {
                      id: simTrade.id,
                      ticket: Math.floor(90000000 + Math.random() * 9000000),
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
                      profit: simTrade.netProfit,
                      netProfit: simTrade.netProfit,
                      pips: Number(
                        Math.abs(simTrade.closePrice - simTrade.entryPrice).toFixed(2)
                      ),
                      rr: simTrade.rMultiple,
                      session: 'New York',
                      setup: simTrade.setup,
                      followedRules: true,
                      notes: `[Replay Backtest • ${simTrade.timeframe}] Exit: ${simTrade.exitReason} (${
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

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                      Playbook Strategies
                    </h3>
                    <span className="text-[11px] text-zinc-500">
                      Synced with Replay Studio & Trade Logger
                    </span>
                  </div>
                  <button
                    onClick={() => setIsCreatingStrategy((prev) => !prev)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-[11px] transition cursor-pointer"
                  >
                    {isCreatingStrategy ? 'Cancel' : '+ New Strategy'}
                  </button>
                </div>

                {/* Custom Strategy Builder Form */}
                {isCreatingStrategy && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newStrategyName.trim()) return;
                      handleAddCustomSetup(newStrategyName.trim(), {
                        edge: newStrategyEdge.trim() || 'Custom Model',
                        targetRR: newStrategyRR.trim() || '2.0R',
                        rules: newStrategyRules.trim() || undefined,
                      });
                      setNewStrategyName('');
                      setNewStrategyEdge('Custom Edge');
                      setNewStrategyRR('2.0R');
                      setNewStrategyRules('');
                      setIsCreatingStrategy(false);
                    }}
                    className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.04] space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-zinc-400 font-semibold uppercase mb-1">
                          Strategy Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={newStrategyName}
                          onChange={(e) => setNewStrategyName(e.target.value)}
                          placeholder="e.g. London Judas Swing"
                          className="w-full text-xs px-2.5 py-1.5 rounded bg-zinc-950 border border-white/[0.1] text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-zinc-400 font-semibold uppercase mb-1">
                          Edge / Model
                        </label>
                        <input
                          type="text"
                          value={newStrategyEdge}
                          onChange={(e) => setNewStrategyEdge(e.target.value)}
                          placeholder="e.g. Killzone Reversal"
                          className="w-full text-xs px-2.5 py-1.5 rounded bg-zinc-950 border border-white/[0.1] text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-zinc-400 font-semibold uppercase mb-1">
                          Target R:R
                        </label>
                        <input
                          type="text"
                          value={newStrategyRR}
                          onChange={(e) => setNewStrategyRR(e.target.value)}
                          placeholder="e.g. 2.5R"
                          className="w-full text-xs px-2.5 py-1.5 rounded bg-zinc-950 border border-white/[0.1] text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 font-mono"
                        />
                      </div>

                      <div className="flex items-end gap-1.5">
                        <input
                          type="text"
                          value={newStrategyRules}
                          onChange={(e) => setNewStrategyRules(e.target.value)}
                          placeholder="Rules (optional)"
                          className="flex-1 text-xs px-2.5 py-1.5 rounded bg-zinc-950 border border-white/[0.1] text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs transition shrink-0 cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {allAvailableStrategies.map((title) => {
                    const taggedTrades = trades.filter(
                      (t) => (t.setup || '').toLowerCase() === title.toLowerCase()
                    );
                    const totalTagged = taggedTrades.length;
                    const wins = taggedTrades.filter((t) => t.netProfit > 0).length;
                    const winRateStr =
                      totalTagged > 0 ? `${Math.round((wins / totalTagged) * 100)}%` : '—';
                    const grossWin = taggedTrades
                      .filter((t) => t.netProfit > 0)
                      .reduce((s, t) => s + t.netProfit, 0);
                    const grossLoss = Math.abs(
                      taggedTrades
                        .filter((t) => t.netProfit < 0)
                        .reduce((s, t) => s + t.netProfit, 0)
                    );
                    const pfStr =
                      totalTagged === 0
                        ? '—'
                        : grossLoss > 0
                        ? (grossWin / grossLoss).toFixed(2)
                        : grossWin > 0
                        ? '∞'
                        : '0.00';
                    const netPnl = taggedTrades.reduce((s, t) => s + t.netProfit, 0);
                    const meta = playbookMeta[title] || {
                      edge: customSetups.includes(title) ? 'Custom Strategy' : 'Core Playbook',
                      targetRR: '2.0R',
                    };
                    const isCustom = !DEFAULT_STRATEGIES.includes(title);

                    return (
                      <div key={title} className="p-3 rounded-xl border border-white/[0.07] bg-white/[0.015] space-y-2.5 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white text-xs">{title}</span>
                            <div className="flex items-center gap-1">
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                {meta.edge}
                              </span>
                              {isCustom && (
                                <button
                                  onClick={() => handleRemoveCustomSetup(title)}
                                  title="Delete custom strategy"
                                  className="p-0.5 rounded text-zinc-500 hover:text-rose-400 hover:bg-white/[0.04] transition cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          {meta.rules && (
                            <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
                              {meta.rules}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-4 gap-1.5 text-center font-mono">
                          <div className="p-1.5 rounded bg-white/[0.02]">
                            <div className="text-[9px] text-zinc-500 font-sans">Win Rate</div>
                            <div className="font-bold text-white text-[11px]">{winRateStr}</div>
                          </div>
                          <div className="p-1.5 rounded bg-white/[0.02]">
                            <div className="text-[9px] text-zinc-500 font-sans">Logged</div>
                            <div className="font-bold text-zinc-300 text-[11px]">{totalTagged}</div>
                          </div>
                          <div className="p-1.5 rounded bg-white/[0.02]">
                            <div className="text-[9px] text-zinc-500 font-sans">Target</div>
                            <div className="font-bold text-emerald-400 text-[11px]">{meta.targetRR}</div>
                          </div>
                          <div className="p-1.5 rounded bg-white/[0.02]">
                            <div className="text-[9px] text-zinc-500 font-sans">Net P&L</div>
                            <div className={`font-bold text-[11px] ${netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {totalTagged > 0 ? `${netPnl >= 0 ? '+' : ''}$${netPnl.toFixed(0)}` : pfStr}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 8: MENTORSHIP (Signals & Remote Orders) */}
            {/* ================================================================= */}
            {activeTab === 'mentorship' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                {/* Mentor Dispatch Console */}
                <div className="p-6 rounded-2xl border border-white/[0.08] bg-white/[0.02] space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2.5">
                      <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
                      <div>
                        <h3 className="text-sm font-bold text-white">Mentor Signal Dispatch & Remote Order Execution</h3>
                        <p className="text-xs text-zinc-400">
                          Directly broadcast signals to mirrored student MT5 terminals
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-mono">
                      14 Students Connected
                    </span>
                  </div>

                  <form onSubmit={handleBroadcastSignal} className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                    <div>
                      <label className="block text-[11px] text-zinc-400 uppercase font-bold mb-1">Symbol</label>
                      <input
                        type="text"
                        value={signalSymbol}
                        onChange={(e) => setSignalSymbol(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-white font-mono focus:outline-none focus:border-white/30"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-400 uppercase font-bold mb-1">Direction</label>
                      <div className="inline-flex w-full rounded-lg bg-white/[0.03] p-0.5 border border-white/[0.08] text-xs">
                        <button
                          type="button"
                          onClick={() => setSignalType('BUY')}
                          className={`flex-1 py-1 rounded-md font-bold font-mono transition ${
                            signalType === 'BUY'
                              ? 'bg-emerald-500 text-zinc-950 shadow-xs'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          BUY
                        </button>
                        <button
                          type="button"
                          onClick={() => setSignalType('SELL')}
                          className={`flex-1 py-1 rounded-md font-bold font-mono transition ${
                            signalType === 'SELL'
                              ? 'bg-rose-500 text-white shadow-xs'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          SELL
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-400 uppercase font-bold mb-1">Entry Price</label>
                      <input
                        type="text"
                        value={signalEntry}
                        onChange={(e) => setSignalEntry(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-white font-mono focus:outline-none focus:border-white/30"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-400 uppercase font-bold mb-1">Stop Loss</label>
                      <input
                        type="text"
                        value={signalSL}
                        onChange={(e) => setSignalSL(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-rose-400 font-mono focus:outline-none focus:border-white/30"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-400 uppercase font-bold mb-1">Take Profit</label>
                      <input
                        type="text"
                        value={signalTP}
                        onChange={(e) => setSignalTP(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-emerald-400 font-mono focus:outline-none focus:border-white/30"
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs transition shadow-xs flex items-center justify-center gap-1.5"
                      >
                        {signalBroadcastNotice ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Broadcasted!</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>Broadcast</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Connected Students Fleet */}
                <div className="rounded-2xl border border-white/[0.08] overflow-hidden bg-white/[0.02]">
                  <div className="p-4 border-b border-white/[0.06] flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                      Mirrored Student Terminals
                    </h4>
                    <span className="text-[11px] text-zinc-500">Auto-copy active</span>
                  </div>

                  <div className="divide-y divide-white/[0.04] text-xs font-mono">
                    {[
                      { id: 'STU-9201', name: 'Alex M.', acc: 'MT5 #8492019', status: 'Mirrored', ping: '18ms', copied: 19 },
                      { id: 'STU-4412', name: 'David K.', acc: 'MT5 #1920381', status: 'Mirrored', ping: '24ms', copied: 19 },
                      { id: 'STU-1882', name: 'Sarah L.', acc: 'MT5 #5920129', status: 'Mirrored', ping: '14ms', copied: 18 },
                      { id: 'STU-3091', name: 'Marcus T.', acc: 'MT5 #7391024', status: 'Mirrored', ping: '31ms', copied: 19 },
                    ].map((s) => (
                      <div key={s.id} className="p-3.5 flex items-center justify-between hover:bg-white/[0.02]">
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-white font-sans">{s.name}</span>
                          <span className="text-zinc-500">{s.acc}</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-zinc-400">{s.copied} trades synced</span>
                          <span className="text-zinc-500 text-[11px]">{s.ping}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            {s.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Reusable Clean Workstation Modal */}
      <CleanTradeModal
        trade={activeTradeModal}
        onClose={closeTradeModal}
        onSave={(updated) => {
          setTrades((prev) => {
            const next = prev.map((t) => (t.id === updated.id ? updated : t));
            try {
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
            } catch (e) {
              console.error('Failed to save to localStorage:', e);
            }
            return next;
          });
          setActiveTradeModal(updated);
        }}
        onPrevTrade={handlePrevTrade}
        onNextTrade={handleNextTrade}
        tradeIndex={activeTradeIndex >= 0 ? activeTradeIndex : undefined}
        totalTrades={sortedTrades.length}
        customSetups={customSetups}
        onAddCustomSetup={(name) => handleAddCustomSetup(name)}
        onRemoveCustomSetup={handleRemoveCustomSetup}
      />

      {/* Sync Modal */}
      <SyncModal
        isOpen={isSyncModalOpen}
        initialTab={syncModalTab}
        onClose={() => setIsSyncModalOpen(false)}
        onImportTrades={handleImportTrades}
      />
    </div>
  );
}
