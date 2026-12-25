import {
  MetaTraderTrade,
  AccountMetrics,
  DayPnLSummary,
  SessionStats,
  SymbolStats,
  SetupStats,
  MistakeStats,
} from '@/types/trade';

export function calculateAccountMetrics(trades: MetaTraderTrade[]): AccountMetrics {
  if (trades.length === 0) {
    return {
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      breakEvenTrades: 0,
      winRate: 0,
      grossProfit: 0,
      grossLoss: 0,
      netProfit: 0,
      profitFactor: 0,
      expectancy: 0,
      averageWin: 0,
      averageLoss: 0,
      winLossRatio: 0,
      totalPips: 0,
      maxDrawdown: 0,
      maxDrawdownPercent: 0,
      totalCommissions: 0,
      totalSwap: 0,
      mistakeCost: 0,
    };
  }

  let winningTrades = 0;
  let losingTrades = 0;
  let breakEvenTrades = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let netProfit = 0;
  let totalCommissions = 0;
  let totalSwap = 0;
  let totalPips = 0;
  let mistakeCost = 0;

  // For drawdown calculation
  const sortedTrades = [...trades].sort(
    (a, b) => new Date(a.closeTime).getTime() - new Date(b.closeTime).getTime()
  );

  let cumulativeNet = 0;
  let peak = 0;
  let maxDrawdown = 0;

  for (const trade of sortedTrades) {
    const net = trade.netProfit;
    netProfit += net;
    grossProfit += trade.grossProfit > 0 ? trade.grossProfit : 0;
    grossLoss += trade.grossProfit < 0 ? Math.abs(trade.grossProfit) : 0;
    totalCommissions += trade.commission;
    totalSwap += trade.swap;
    totalPips += trade.pips;

    if (net > 0.001) {
      winningTrades++;
    } else if (net < -0.001) {
      losingTrades++;
    } else {
      breakEvenTrades++;
    }

    // Mistake impact: count negative net P&L on trades marked with mistakes
    if (trade.mistakes && trade.mistakes.length > 0 && net < 0) {
      mistakeCost += Math.abs(net);
    }

    // Cumulative Drawdown calculation
    cumulativeNet += net;
    if (cumulativeNet > peak) {
      peak = cumulativeNet;
    }
    const currentDrawdown = peak - cumulativeNet;
    if (currentDrawdown > maxDrawdown) {
      maxDrawdown = currentDrawdown;
    }
  }

  const totalTrades = trades.length;
  const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 999 : 0;

  const winSum = sortedTrades.filter((t) => t.netProfit > 0).reduce((acc, t) => acc + t.netProfit, 0);
  const lossSum = sortedTrades.filter((t) => t.netProfit < 0).reduce((acc, t) => acc + Math.abs(t.netProfit), 0);

  const averageWin = winningTrades > 0 ? winSum / winningTrades : 0;
  const averageLoss = losingTrades > 0 ? lossSum / losingTrades : 0;
  const winLossRatio = averageLoss > 0 ? averageWin / averageLoss : averageWin > 0 ? 999 : 0;

  // Expectancy = (Win% * AvgWin) - (Loss% * AvgLoss)
  const winProb = winningTrades / totalTrades;
  const lossProb = losingTrades / totalTrades;
  const expectancy = winProb * averageWin - lossProb * averageLoss;

  const maxDrawdownPercent = peak > 0 ? (maxDrawdown / peak) * 100 : 0;

  return {
    totalTrades,
    winningTrades,
    losingTrades,
    breakEvenTrades,
    winRate: Math.round(winRate * 10) / 10,
    grossProfit: Math.round(grossProfit * 100) / 100,
    grossLoss: Math.round(grossLoss * 100) / 100,
    netProfit: Math.round(netProfit * 100) / 100,
    profitFactor: Math.round(profitFactor * 100) / 100,
    expectancy: Math.round(expectancy * 100) / 100,
    averageWin: Math.round(averageWin * 100) / 100,
    averageLoss: Math.round(averageLoss * 100) / 100,
    winLossRatio: Math.round(winLossRatio * 100) / 100,
    totalPips: Math.round(totalPips * 10) / 10,
    maxDrawdown: Math.round(maxDrawdown * 100) / 100,
    maxDrawdownPercent: Math.round(maxDrawdownPercent * 10) / 10,
    totalCommissions: Math.round(totalCommissions * 100) / 100,
    totalSwap: Math.round(totalSwap * 100) / 100,
    mistakeCost: Math.round(mistakeCost * 100) / 100,
  };
}

export function calculateDaySummaries(
  trades: MetaTraderTrade[],
  year: number,
  month: number
): Map<string, DayPnLSummary> {
  const map = new Map<string, DayPnLSummary>();

  // Filter trades for specified month/year
  for (const trade of trades) {
    const closeDate = new Date(trade.closeTime);
    if (closeDate.getFullYear() === year && closeDate.getMonth() === month) {
      const dateKey = trade.closeTime.slice(0, 10); // YYYY-MM-DD
      const dayOfWeek = closeDate.getDay();

      const existing = map.get(dateKey) || {
        date: dateKey,
        dayOfWeek,
        netProfit: 0,
        grossProfit: 0,
        tradeCount: 0,
        winningTrades: 0,
        losingTrades: 0,
        winRate: 0,
        trades: [],
      };

      existing.netProfit += trade.netProfit;
      existing.grossProfit += trade.grossProfit;
      existing.tradeCount += 1;
      if (trade.netProfit > 0) {
        existing.winningTrades += 1;
      } else if (trade.netProfit < 0) {
        existing.losingTrades += 1;
      }
      existing.trades.push(trade);
      existing.winRate =
        existing.tradeCount > 0
          ? Math.round((existing.winningTrades / existing.tradeCount) * 100)
          : 0;

      map.set(dateKey, existing);
    }
  }

  // Round values
  map.forEach((val) => {
    val.netProfit = Math.round(val.netProfit * 100) / 100;
    val.grossProfit = Math.round(val.grossProfit * 100) / 100;
  });

  return map;
}

export function calculateEquityCurve(
  trades: MetaTraderTrade[]
): { date: string; time: string; equity: number; netProfit: number }[] {
  const sorted = [...trades].sort(
    (a, b) => new Date(a.closeTime).getTime() - new Date(b.closeTime).getTime()
  );

  let currentEquity = 0;
  return sorted.map((t) => {
    currentEquity += t.netProfit;
    return {
      date: t.closeTime.slice(0, 10),
      time: t.closeTime.slice(11, 16),
      equity: Math.round(currentEquity * 100) / 100,
      netProfit: t.netProfit,
    };
  });
}

export function calculateSessionStats(trades: MetaTraderTrade[]): SessionStats[] {
  const sessions: Record<string, { trades: number; wins: number; netProfit: number }> = {
    London: { trades: 0, wins: 0, netProfit: 0 },
    'New York': { trades: 0, wins: 0, netProfit: 0 },
    Asian: { trades: 0, wins: 0, netProfit: 0 },
    Overlap: { trades: 0, wins: 0, netProfit: 0 },
  };

  for (const t of trades) {
    const s = sessions[t.session] || sessions['London'];
    s.trades += 1;
    if (t.netProfit > 0) s.wins += 1;
    s.netProfit += t.netProfit;
  }

  return Object.entries(sessions).map(([session, data]) => ({
    session: session as any,
    trades: data.trades,
    winRate: data.trades > 0 ? Math.round((data.wins / data.trades) * 100) : 0,
    netProfit: Math.round(data.netProfit * 100) / 100,
  }));
}

export function calculateSymbolStats(trades: MetaTraderTrade[]): SymbolStats[] {
  const map = new Map<string, { trades: number; wins: number; netProfit: number; lots: number; pips: number }>();

  for (const t of trades) {
    const existing = map.get(t.symbol) || { trades: 0, wins: 0, netProfit: 0, lots: 0, pips: 0 };
    existing.trades += 1;
    if (t.netProfit > 0) existing.wins += 1;
    existing.netProfit += t.netProfit;
    existing.lots += t.lots;
    existing.pips += t.pips;
    map.set(t.symbol, existing);
  }

  return Array.from(map.entries())
    .map(([symbol, data]) => ({
      symbol,
      trades: data.trades,
      winRate: data.trades > 0 ? Math.round((data.wins / data.trades) * 100) : 0,
      netProfit: Math.round(data.netProfit * 100) / 100,
      lots: Math.round(data.lots * 100) / 100,
      pips: Math.round(data.pips * 10) / 10,
    }))
    .sort((a, b) => b.netProfit - a.netProfit);
}

export function calculateSetupStats(trades: MetaTraderTrade[]): SetupStats[] {
  const map = new Map<string, { trades: number; wins: number; netProfit: number }>();

  for (const t of trades) {
    const setupName = t.setup || 'Unassigned';
    const existing = map.get(setupName) || { trades: 0, wins: 0, netProfit: 0 };
    existing.trades += 1;
    if (t.netProfit > 0) existing.wins += 1;
    existing.netProfit += t.netProfit;
    map.set(setupName, existing);
  }

  return Array.from(map.entries())
    .map(([setup, data]) => ({
      setup,
      trades: data.trades,
      winRate: data.trades > 0 ? Math.round((data.wins / data.trades) * 100) : 0,
      netProfit: Math.round(data.netProfit * 100) / 100,
    }))
    .sort((a, b) => b.netProfit - a.netProfit);
}

export function calculateMistakeStats(trades: MetaTraderTrade[]): MistakeStats[] {
  const map = new Map<string, { count: number; totalLoss: number }>();

  for (const t of trades) {
    if (t.mistakes && t.mistakes.length > 0) {
      for (const m of t.mistakes) {
        const existing = map.get(m) || { count: 0, totalLoss: 0 };
        existing.count += 1;
        if (t.netProfit < 0) {
          existing.totalLoss += Math.abs(t.netProfit);
        }
        map.set(m, existing);
      }
    }
  }

  return Array.from(map.entries())
    .map(([mistake, data]) => ({
      mistake,
      count: data.count,
      totalLoss: Math.round(data.totalLoss * 100) / 100,
    }))
    .sort((a, b) => b.totalLoss - a.totalLoss);
}
