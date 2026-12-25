export type TradeType = 'BUY' | 'SELL';

export type TradingSession = 'Asian' | 'London' | 'New York' | 'Overlap';

export interface MetaTraderTrade {
  id: string;                  // Unique identifier (or MT Ticket)
  ticket: string;              // MT Ticket ID
  accountNumber?: string;      // MetaTrader Account number
  symbol: string;              // e.g. "EURUSD", "XAUUSD", "US30", "GBPJPY"
  type: TradeType;
  lots: number;                // e.g. 0.5, 1.0, 2.5
  openTime: string;            // ISO timestamp
  closeTime: string;           // ISO timestamp
  openPrice: number;
  closePrice: number;
  stopLoss?: number;
  takeProfit?: number;
  commission: number;          // Broker fee
  swap: number;                // Overnight rollover fee
  grossProfit: number;
  netProfit: number;           // grossProfit + commission + swap
  pips: number;                // Pip movement gained/lost
  session: TradingSession;     // Auto-detected session
  
  // Journaling & Behavioral Fields
  setup?: string;              // e.g. "ICT Silver Bullet", "Order Block", "Break & Retest"
  mistakes: string[];          // e.g. ["FOMO", "Revenge Trading", "Moved Stop Loss"]
  notes?: string;              // Trader reflections / trade notes
  followedRules: boolean;      // Did trader adhere to risk & rules?
  rating?: number;             // 1-5 star trade execution rating

  // Visual Media & Screenshots
  screenshotUrls?: string[];   // Trader uploaded screenshots or pasted images
  autoChartScreenshot?: string; // Automatically captured 30-minute TradingView chart snapshot
}

export interface DayPnLSummary {
  date: string;                // YYYY-MM-DD
  dayOfWeek: number;           // 0-6 (Sun-Sat)
  netProfit: number;
  grossProfit: number;
  tradeCount: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  trades: MetaTraderTrade[];
}

export interface WeekPnLSummary {
  weekNumber: number;
  netProfit: number;
  tradeCount: number;
  winRate: number;
}

export interface AccountMetrics {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakEvenTrades: number;
  winRate: number;             // Percentage 0-100
  grossProfit: number;
  grossLoss: number;
  netProfit: number;
  profitFactor: number;        // grossProfit / |grossLoss|
  expectancy: number;          // Average expected return per trade
  averageWin: number;
  averageLoss: number;
  winLossRatio: number;        // avgWin / |avgLoss|
  totalPips: number;
  maxDrawdown: number;         // Maximum peak-to-trough in currency
  maxDrawdownPercent: number;
  totalCommissions: number;
  totalSwap: number;
  mistakeCost: number;         // Total dollar loss from trades tagged with mistakes
}

export interface SessionStats {
  session: TradingSession;
  trades: number;
  winRate: number;
  netProfit: number;
}

export interface SymbolStats {
  symbol: string;
  trades: number;
  winRate: number;
  netProfit: number;
  lots: number;
  pips: number;
}

export interface SetupStats {
  setup: string;
  trades: number;
  winRate: number;
  netProfit: number;
}

export interface MistakeStats {
  mistake: string;
  count: number;
  totalLoss: number;
}
