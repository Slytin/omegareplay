import { TradingSession } from './trade';

export interface PlaybookStrategy {
  id: string;
  name: string;
  description: string;
  targetRR: number;
  preferredSession: TradingSession | 'All';
  preferredSymbols: string[];
  rules: string[];
  color: string;
  createdAt: string;
}

export interface PlaybookPerformance {
  playbookId: string;
  name: string;
  color: string;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  netProfit: number;
  profitFactor: number;
  averageRR: number;
}
