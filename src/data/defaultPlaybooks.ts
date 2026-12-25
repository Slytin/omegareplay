import { PlaybookStrategy } from '@/types/playbook';

export const DEFAULT_PLAYBOOKS: PlaybookStrategy[] = [
  {
    id: 'pb-ict-silver-bullet',
    name: 'ICT Silver Bullet',
    description: 'Time-based delivery algorithm targeting liquidity pools between 10:00-11:00 AM NY or 03:00-04:00 AM London.',
    targetRR: 2.5,
    preferredSession: 'New York',
    preferredSymbols: ['EURUSD', 'GBPUSD', 'US30', 'XAUUSD'],
    color: '#10B981', // Emerald
    rules: [
      'Trade taken inside specific 60-minute time window',
      'Clear buy-side or sell-side liquidity swept before entry',
      'Market Structure Shift (MSS) with energetic displacement',
      'Entry on Fair Value Gap (FVG) retest with 1:2+ R:R',
      'Risk strictly capped at maximum 1% of account equity'
    ],
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pb-order-block',
    name: 'Order Block & FVG',
    description: 'Institutional order block mitigation aligned with higher-timeframe orderflow and market structure.',
    targetRR: 3.0,
    preferredSession: 'London',
    preferredSymbols: ['EURUSD', 'GBPJPY', 'XAUUSD'],
    color: '#06B6D4', // Cyan
    rules: [
      'Higher timeframe (H4/H1) directional bias established',
      'Displacement candle created an imbalance (FVG)',
      'Entry at the mean threshold (50%) or open of the OB',
      'Stop Loss placed safely behind the invalidation level',
      'First take-profit taken at opposing liquidity'
    ],
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pb-break-retest',
    name: 'Break & Retest',
    description: 'Classic price action breakout through key horizontal support/resistance with confirmation retest.',
    targetRR: 2.0,
    preferredSession: 'All',
    preferredSymbols: ['US30', 'XAUUSD', 'GBPJPY'],
    color: '#8B5CF6', // Purple
    rules: [
      'Key daily or 4-hour key level cleanly broken with strong volume',
      'Clear retest and rejection of previous resistance as support (or vice-versa)',
      'Bullish/bearish reversal candlestick pattern on retest',
      'Minimum 1:2 Risk to Reward to the next key level'
    ],
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pb-liquidity-sweep',
    name: 'Liquidity Sweep & MSS',
    description: 'False breakout trapping retail traders at equal highs/lows followed by aggressive reversal.',
    targetRR: 3.5,
    preferredSession: 'Overlap',
    preferredSymbols: ['XAUUSD', 'EURUSD', 'GBPUSD'],
    color: '#F59E0B', // Amber
    rules: [
      'Clean sweep of obvious Asian high/low or previous day extreme',
      'Immediate sharp rejection wick leaving trapped volume',
      'Break of swing point structure (MSS) on lower timeframe (M5/M15)',
      'Target opposing session liquidity pool'
    ],
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];
