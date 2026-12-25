'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Scissors,
  ArrowUpRight,
  ArrowRight,
  MousePointer,
  Minus,
  TrendingUp,
  Square,
  Type,
  Clock,
  Check,
  Layers,
  BarChart3,
  Calendar,
  BookOpen,
} from 'lucide-react';

interface HeroCandle {
  timeLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface HeroPreset {
  id: 'XAUUSD' | 'V75' | 'NAS100' | 'BOOM1000';
  symbol: string;
  name: string;
  category: 'CFD' | 'Synthetic';
  tf: string;
  decimals: number;
  direction: 'BUY' | 'SELL';
  lots: string;
  setup: string;
  entryBar: number;
  defaultCutBar: number;
  entry: number;
  sl: number;
  tp: number;
  usdPerUnit: number;
  zone: {
    low: number;
    high: number;
    startBar: number;
    endBar: number;
    label: string;
  };
  candles: HeroCandle[];
}

const HERO_PRESETS: HeroPreset[] = [
  {
    id: 'XAUUSD',
    symbol: 'XAUUSD',
    name: 'Gold Spot',
    category: 'CFD',
    tf: 'M15',
    decimals: 2,
    direction: 'BUY',
    lots: '1.00',
    setup: 'ICT Silver Bullet · FVG',
    entryBar: 15,
    defaultCutBar: 17,
    entry: 2648.5,
    sl: 2644.5,
    tp: 2661.3,
    usdPerUnit: 100,
    zone: {
      low: 2647.4,
      high: 2649.6,
      startBar: 9,
      endBar: 24,
      label: 'M15 Bullish FVG',
    },
    candles: [
      { timeLabel: '08:00', open: 2649.2, high: 2650.1, low: 2648.1, close: 2648.6, volume: 380 },
      { timeLabel: '08:15', open: 2648.6, high: 2649.4, low: 2647.2, close: 2647.5, volume: 420 },
      { timeLabel: '08:30', open: 2647.5, high: 2648.0, low: 2645.9, close: 2646.3, volume: 510 },
      { timeLabel: '08:45', open: 2646.3, high: 2646.9, low: 2644.8, close: 2645.4, volume: 690 },
      { timeLabel: '09:00', open: 2645.4, high: 2646.6, low: 2644.6, close: 2646.2, volume: 740 },
      { timeLabel: '09:15', open: 2646.2, high: 2647.4, low: 2645.7, close: 2647.0, volume: 530 },
      { timeLabel: '09:30', open: 2647.0, high: 2647.8, low: 2646.1, close: 2646.5, volume: 480 },
      { timeLabel: '09:45', open: 2646.5, high: 2647.6, low: 2645.8, close: 2647.3, volume: 610 },
      { timeLabel: '10:00', open: 2647.3, high: 2650.4, low: 2647.1, close: 2650.1, volume: 960 },
      { timeLabel: '10:15', open: 2650.1, high: 2653.6, low: 2649.6, close: 2653.2, volume: 1120 },
      { timeLabel: '10:30', open: 2653.2, high: 2655.0, low: 2652.4, close: 2654.4, volume: 840 },
      { timeLabel: '10:45', open: 2654.4, high: 2654.9, low: 2652.1, close: 2652.6, volume: 590 },
      { timeLabel: '11:00', open: 2652.6, high: 2653.1, low: 2650.8, close: 2651.2, volume: 520 },
      { timeLabel: '11:15', open: 2651.2, high: 2651.8, low: 2649.7, close: 2650.0, volume: 490 },
      { timeLabel: '11:30', open: 2650.0, high: 2650.5, low: 2648.9, close: 2649.3, volume: 460 },
      { timeLabel: '11:45', open: 2649.3, high: 2649.8, low: 2647.8, close: 2648.8, volume: 780 },
      { timeLabel: '12:00', open: 2648.8, high: 2651.4, low: 2648.4, close: 2651.1, volume: 860 },
      { timeLabel: '12:15', open: 2651.1, high: 2652.9, low: 2650.5, close: 2652.5, volume: 790 },
      { timeLabel: '12:30', open: 2652.5, high: 2655.2, low: 2652.0, close: 2654.8, volume: 940 },
      { timeLabel: '12:45', open: 2654.8, high: 2656.1, low: 2653.7, close: 2654.2, volume: 610 },
      { timeLabel: '13:00', open: 2654.2, high: 2657.8, low: 2654.0, close: 2657.4, volume: 1020 },
      { timeLabel: '13:15', open: 2657.4, high: 2659.9, low: 2656.8, close: 2659.5, volume: 980 },
      { timeLabel: '13:30', open: 2659.5, high: 2662.1, low: 2659.1, close: 2661.7, volume: 1180 },
      { timeLabel: '13:45', open: 2661.7, high: 2663.0, low: 2660.8, close: 2662.4, volume: 830 },
      { timeLabel: '14:00', open: 2662.4, high: 2663.4, low: 2661.2, close: 2661.9, volume: 640 },
      { timeLabel: '14:15', open: 2661.9, high: 2663.8, low: 2661.5, close: 2663.2, volume: 710 },
    ],
  },
  {
    id: 'V75',
    symbol: 'V75',
    name: 'Volatility 75',
    category: 'Synthetic',
    tf: 'M5',
    decimals: 1,
    direction: 'BUY',
    lots: '0.50',
    setup: 'Liquidity Sweep & MSS',
    entryBar: 15,
    defaultCutBar: 17,
    entry: 419400.0,
    sl: 416900.0,
    tp: 427400.0,
    usdPerUnit: 0.1,
    zone: {
      low: 418500.0,
      high: 419900.0,
      startBar: 8,
      endBar: 24,
      label: 'M5 Demand OB',
    },
    candles: [
      { timeLabel: '14:00', open: 420800, high: 421400, low: 419900, close: 420100, volume: 520 },
      { timeLabel: '14:05', open: 420100, high: 420600, low: 419100, close: 419300, volume: 560 },
      { timeLabel: '14:10', open: 419300, high: 419800, low: 418200, close: 418500, volume: 640 },
      { timeLabel: '14:15', open: 418500, high: 418900, low: 417100, close: 417600, volume: 810 },
      { timeLabel: '14:20', open: 417600, high: 418800, low: 416950, close: 418600, volume: 920 },
      { timeLabel: '14:25', open: 418600, high: 419400, low: 418100, close: 419000, volume: 610 },
      { timeLabel: '14:30', open: 419000, high: 419300, low: 418300, close: 418700, volume: 540 },
      { timeLabel: '14:35', open: 418700, high: 420900, low: 418500, close: 420700, volume: 990 },
      { timeLabel: '14:40', open: 420700, high: 422800, low: 420400, close: 422500, volume: 1140 },
      { timeLabel: '14:45', open: 422500, high: 423600, low: 421900, close: 423100, volume: 880 },
      { timeLabel: '14:50', open: 423100, high: 423400, low: 421600, close: 421900, volume: 640 },
      { timeLabel: '14:55', open: 421900, high: 422300, low: 420800, close: 421100, volume: 590 },
      { timeLabel: '15:00', open: 421100, high: 421500, low: 420100, close: 420400, volume: 530 },
      { timeLabel: '15:05', open: 420400, high: 420800, low: 419700, close: 419900, volume: 510 },
      { timeLabel: '15:10', open: 419900, high: 420300, low: 419500, close: 419700, volume: 490 },
      { timeLabel: '15:15', open: 419700, high: 420200, low: 418900, close: 419800, volume: 870 },
      { timeLabel: '15:20', open: 419800, high: 421600, low: 419500, close: 421300, volume: 950 },
      { timeLabel: '15:25', open: 421300, high: 422900, low: 421000, close: 422600, volume: 910 },
      { timeLabel: '15:30', open: 422600, high: 424400, low: 422200, close: 424100, volume: 1030 },
      { timeLabel: '15:35', open: 424100, high: 424600, low: 423200, close: 423600, volume: 690 },
      { timeLabel: '15:40', open: 423600, high: 425900, low: 423400, close: 425600, volume: 1080 },
      { timeLabel: '15:45', open: 425600, high: 427100, low: 425200, close: 426800, volume: 1040 },
      { timeLabel: '15:50', open: 426800, high: 428100, low: 426500, close: 427800, volume: 1210 },
      { timeLabel: '15:55', open: 427800, high: 428600, low: 427100, close: 428200, volume: 860 },
      { timeLabel: '16:00', open: 428200, high: 428900, low: 427500, close: 427900, volume: 720 },
      { timeLabel: '16:05', open: 427900, high: 429200, low: 427700, close: 428800, volume: 790 },
    ],
  },
  {
    id: 'NAS100',
    symbol: 'NAS100',
    name: 'US Tech 100',
    category: 'CFD',
    tf: 'M5',
    decimals: 1,
    direction: 'SELL',
    lots: '2.00',
    setup: 'NY Open Judas Swing',
    entryBar: 15,
    defaultCutBar: 17,
    entry: 20445.0,
    sl: 20468.0,
    tp: 20376.0,
    usdPerUnit: 20,
    zone: {
      low: 20441.0,
      high: 20455.0,
      startBar: 8,
      endBar: 24,
      label: 'Bearish Supply OB',
    },
    candles: [
      { timeLabel: '09:00', open: 20432.0, high: 20439.0, low: 20428.0, close: 20437.5, volume: 480 },
      { timeLabel: '09:05', open: 20437.5, high: 20446.0, low: 20435.0, close: 20444.0, volume: 530 },
      { timeLabel: '09:10', open: 20444.0, high: 20454.0, low: 20442.0, close: 20451.5, volume: 620 },
      { timeLabel: '09:15', open: 20451.5, high: 20464.5, low: 20449.0, close: 20459.0, volume: 890 },
      { timeLabel: '09:20', open: 20459.0, high: 20466.0, low: 20451.0, close: 20453.0, volume: 940 },
      { timeLabel: '09:25', open: 20453.0, high: 20456.5, low: 20445.0, close: 20447.5, volume: 680 },
      { timeLabel: '09:30', open: 20447.5, high: 20455.0, low: 20444.0, close: 20452.0, volume: 790 },
      { timeLabel: '09:35', open: 20452.0, high: 20454.5, low: 20433.0, close: 20435.0, volume: 1120 },
      { timeLabel: '09:40', open: 20435.0, high: 20437.5, low: 20419.0, close: 20421.5, volume: 1090 },
      { timeLabel: '09:45', open: 20421.5, high: 20425.0, low: 20414.0, close: 20417.0, volume: 820 },
      { timeLabel: '09:50', open: 20417.0, high: 20427.0, low: 20416.0, close: 20425.5, volume: 610 },
      { timeLabel: '09:55', open: 20425.5, high: 20433.0, low: 20423.5, close: 20431.0, volume: 580 },
      { timeLabel: '10:00', open: 20431.0, high: 20438.5, low: 20429.0, close: 20436.5, volume: 560 },
      { timeLabel: '10:05', open: 20436.5, high: 20442.0, low: 20434.5, close: 20440.5, volume: 540 },
      { timeLabel: '10:10', open: 20440.5, high: 20444.0, low: 20438.0, close: 20442.5, volume: 520 },
      { timeLabel: '10:15', open: 20442.5, high: 20448.5, low: 20439.0, close: 20440.0, volume: 880 },
      { timeLabel: '10:20', open: 20440.0, high: 20441.5, low: 20428.0, close: 20429.5, volume: 950 },
      { timeLabel: '10:25', open: 20429.5, high: 20432.0, low: 20417.0, close: 20419.0, volume: 910 },
      { timeLabel: '10:30', open: 20419.0, high: 20421.5, low: 20404.0, close: 20406.5, volume: 1050 },
      { timeLabel: '10:35', open: 20406.5, high: 20413.0, low: 20403.5, close: 20410.5, volume: 670 },
      { timeLabel: '10:40', open: 20410.5, high: 20412.0, low: 20392.0, close: 20394.0, volume: 1090 },
      { timeLabel: '10:45', open: 20394.0, high: 20396.5, low: 20381.0, close: 20383.5, volume: 1020 },
      { timeLabel: '10:50', open: 20383.5, high: 20385.0, low: 20371.5, close: 20373.5, volume: 1190 },
      { timeLabel: '10:55', open: 20373.5, high: 20378.0, low: 20368.0, close: 20371.0, volume: 840 },
      { timeLabel: '11:00', open: 20371.0, high: 20376.0, low: 20366.5, close: 20374.0, volume: 690 },
      { timeLabel: '11:05', open: 20374.0, high: 20375.5, low: 20364.0, close: 20366.5, volume: 730 },
    ],
  },
  {
    id: 'BOOM1000',
    symbol: 'BOOM1000',
    name: 'Boom 1000 Index',
    category: 'Synthetic',
    tf: 'M1',
    decimals: 1,
    direction: 'BUY',
    lots: '1.00',
    setup: 'Order Block Spike Base',
    entryBar: 15,
    defaultCutBar: 17,
    entry: 13844.5,
    sl: 13838.5,
    tp: 13868.5,
    usdPerUnit: 30,
    zone: {
      low: 13841.5,
      high: 13846.0,
      startBar: 6,
      endBar: 24,
      label: 'M1 Spike Base OB',
    },
    candles: [
      { timeLabel: '18:00', open: 13850.0, high: 13850.2, low: 13848.4, close: 13848.6, volume: 320 },
      { timeLabel: '18:01', open: 13848.6, high: 13848.8, low: 13847.0, close: 13847.1, volume: 310 },
      { timeLabel: '18:02', open: 13847.1, high: 13847.3, low: 13845.5, close: 13845.6, volume: 330 },
      { timeLabel: '18:03', open: 13845.6, high: 13845.8, low: 13843.9, close: 13844.0, volume: 340 },
      { timeLabel: '18:04', open: 13844.0, high: 13844.2, low: 13842.3, close: 13842.5, volume: 350 },
      { timeLabel: '18:05', open: 13842.5, high: 13856.8, low: 13842.1, close: 13856.2, volume: 1180 },
      { timeLabel: '18:06', open: 13856.2, high: 13856.5, low: 13854.6, close: 13854.8, volume: 360 },
      { timeLabel: '18:07', open: 13854.8, high: 13855.0, low: 13853.1, close: 13853.2, volume: 330 },
      { timeLabel: '18:08', open: 13853.2, high: 13853.4, low: 13851.6, close: 13851.7, volume: 320 },
      { timeLabel: '18:09', open: 13851.7, high: 13851.9, low: 13850.1, close: 13850.2, volume: 310 },
      { timeLabel: '18:10', open: 13850.2, high: 13850.4, low: 13848.6, close: 13848.7, volume: 325 },
      { timeLabel: '18:11', open: 13848.7, high: 13848.9, low: 13847.2, close: 13847.3, volume: 315 },
      { timeLabel: '18:12', open: 13847.3, high: 13847.5, low: 13845.9, close: 13846.0, volume: 340 },
      { timeLabel: '18:13', open: 13846.0, high: 13846.2, low: 13844.8, close: 13844.9, volume: 355 },
      { timeLabel: '18:14', open: 13844.9, high: 13845.1, low: 13843.6, close: 13843.8, volume: 390 },
      { timeLabel: '18:15', open: 13843.8, high: 13853.4, low: 13843.4, close: 13852.9, volume: 1120 },
      { timeLabel: '18:16', open: 13852.9, high: 13853.1, low: 13851.4, close: 13851.5, volume: 350 },
      { timeLabel: '18:17', open: 13851.5, high: 13851.7, low: 13850.0, close: 13850.1, volume: 340 },
      { timeLabel: '18:18', open: 13850.1, high: 13862.4, low: 13849.8, close: 13861.9, volume: 1210 },
      { timeLabel: '18:19', open: 13861.9, high: 13862.1, low: 13860.3, close: 13860.5, volume: 360 },
      { timeLabel: '18:20', open: 13860.5, high: 13860.7, low: 13859.0, close: 13859.1, volume: 345 },
      { timeLabel: '18:21', open: 13859.1, high: 13871.2, low: 13858.8, close: 13870.6, volume: 1290 },
      { timeLabel: '18:22', open: 13870.6, high: 13870.8, low: 13869.1, close: 13869.2, volume: 370 },
      { timeLabel: '18:23', open: 13869.2, high: 13869.4, low: 13867.7, close: 13867.9, volume: 350 },
      { timeLabel: '18:24', open: 13867.9, high: 13874.5, low: 13867.6, close: 13874.0, volume: 1090 },
      { timeLabel: '18:25', open: 13874.0, high: 13874.2, low: 13872.5, close: 13872.7, volume: 340 },
    ],
  },
];

const MONO: React.CSSProperties = {
  fontFamily: 'var(--font-plex-mono), ui-monospace, monospace',
  fontVariantNumeric: 'tabular-nums',
};

function formatPrice(val: number, decimals: number) {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export default function OmegaReplayLandingPage() {
  const [activePresetId, setActivePresetId] = useState<HeroPreset['id']>('XAUUSD');
  const preset = useMemo(
    () => HERO_PRESETS.find((p) => p.id === activePresetId) || HERO_PRESETS[0],
    [activePresetId]
  );

  const [replayBar, setReplayBar] = useState<number>(preset.defaultCutBar);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isCutArmed, setIsCutArmed] = useState<boolean>(false);

  // Switch preset cleanly
  const handleSelectPreset = (id: HeroPreset['id']) => {
    const target = HERO_PRESETS.find((p) => p.id === id) || HERO_PRESETS[0];
    setActivePresetId(id);
    setReplayBar(target.defaultCutBar);
    setIsPlaying(false);
    setIsCutArmed(false);
  };

  // Playback interval inside the hero terminal preview
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setReplayBar((prev) => {
        if (prev >= preset.candles.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 520);
    return () => clearInterval(timer);
  }, [isPlaying, preset.candles.length]);

  // Trade outcome & live floating P&L calculation across visible bars
  const simState = useMemo(() => {
    const currentCandle = preset.candles[replayBar] || preset.candles[0];
    const riskDist = Math.abs(preset.entry - preset.sl);
    const riskUsd = riskDist * preset.usdPerUnit;

    if (replayBar < preset.entryBar) {
      return {
        status: 'PENDING' as const,
        currentCandle,
        pnlUsd: 0,
        rMult: 0,
        exitBar: null as number | null,
        exitPrice: null as number | null,
      };
    }

    // Check if TP or SL was hit between entryBar + 1 and replayBar
    for (let i = preset.entryBar + 1; i <= replayBar; i++) {
      const bar = preset.candles[i];
      if (preset.direction === 'BUY') {
        if (bar.low <= preset.sl) {
          return {
            status: 'SL_HIT' as const,
            currentCandle,
            pnlUsd: -riskUsd,
            rMult: -1,
            exitBar: i,
            exitPrice: preset.sl,
          };
        }
        if (bar.high >= preset.tp) {
          const winDist = preset.tp - preset.entry;
          return {
            status: 'TP_HIT' as const,
            currentCandle,
            pnlUsd: winDist * preset.usdPerUnit,
            rMult: Number((winDist / riskDist).toFixed(2)),
            exitBar: i,
            exitPrice: preset.tp,
          };
        }
      } else {
        if (bar.high >= preset.sl) {
          return {
            status: 'SL_HIT' as const,
            currentCandle,
            pnlUsd: -riskUsd,
            rMult: -1,
            exitBar: i,
            exitPrice: preset.sl,
          };
        }
        if (bar.low <= preset.tp) {
          const winDist = preset.entry - preset.tp;
          return {
            status: 'TP_HIT' as const,
            currentCandle,
            pnlUsd: winDist * preset.usdPerUnit,
            rMult: Number((winDist / riskDist).toFixed(2)),
            exitBar: i,
            exitPrice: preset.tp,
          };
        }
      }
    }

    // Still open: mark-to-market at currentCandle.close
    const diff =
      preset.direction === 'BUY'
        ? currentCandle.close - preset.entry
        : preset.entry - currentCandle.close;
    const pnlUsd = diff * preset.usdPerUnit;
    const rMult = Number((diff / riskDist).toFixed(2));

    return {
      status: 'OPEN' as const,
      currentCandle,
      pnlUsd,
      rMult,
      exitBar: null as number | null,
      exitPrice: null as number | null,
    };
  }, [preset, replayBar]);

  // SVG Coordinate projection across the 26 bars
  const chartProjection = useMemo(() => {
    const allPrices = preset.candles.flatMap((c) => [c.high, c.low]);
    allPrices.push(preset.tp, preset.sl, preset.entry);
    const rawMin = Math.min(...allPrices);
    const rawMax = Math.max(...allPrices);
    const pad = (rawMax - rawMin) * 0.11;
    const minP = rawMin - pad;
    const maxP = rawMax + pad;
    const span = Math.max(0.0001, maxP - minP);

    const plotLeft = 14;
    const plotRight = 674;
    const plotTop = 36;
    const plotBottom = 342;
    const plotW = plotRight - plotLeft;
    const plotH = plotBottom - plotTop;

    const toY = (price: number) => plotTop + ((maxP - price) / span) * plotH;
    const stepX = plotW / preset.candles.length;
    const toX = (idx: number) => plotLeft + idx * stepX + stepX * 0.5;

    const maxVol = Math.max(...preset.candles.map((c) => c.volume), 1);

    // 5 evenly spaced horizontal grid price levels
    const gridLevels = [0.15, 0.35, 0.55, 0.75, 0.92].map((pct) => {
      const price = maxP - pct * span;
      return { price, y: toY(price) };
    });

    return {
      minP,
      maxP,
      plotLeft,
      plotRight,
      plotTop,
      plotBottom,
      stepX,
      toX,
      toY,
      maxVol,
      gridLevels,
    };
  }, [preset]);

  const studioUrl = `/studio?tab=replay&symbol=${preset.symbol}&tf=${preset.tf}`;

  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#D1D4DC] flex flex-col justify-between relative overflow-x-hidden selection:bg-[#2962FF]/30 selection:text-white">
      {/* Subtle Quantitative Grid + Atmospheric Radial Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 65% 50% at 72% 32%, rgba(41, 98, 255, 0.11), transparent 70%),
            radial-gradient(ellipse 45% 40% at 78% 72%, rgba(8, 153, 129, 0.07), transparent 70%),
            linear-gradient(to right, rgba(42, 46, 57, 0.24) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(42, 46, 57, 0.24) 1px, transparent 1px)
          `,
          backgroundSize: '100% 100%, 100% 100%, 56px 56px, 56px 56px',
        }}
      />

      {/* =================================================================== */}
      {/* TOP INSTITUTIONAL NAVIGATION BAR                                    */}
      {/* =================================================================== */}
      <header className="relative z-20 border-b border-[#1E2330] bg-[#0B0E14]/85 backdrop-blur-md">
        <div className="max-w-[1380px] mx-auto h-14 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: OmegaReplay Brand Mark */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-7 h-7 rounded-xs bg-[#131722] border border-[#2A3042] group-hover:border-[#2962FF] transition flex items-center justify-center relative overflow-hidden shadow-sm">
                <div className="absolute inset-x-0 top-0 h-[2px] bg-[#2962FF]" />
                <span
                  className="text-sm font-semibold text-white tracking-tighter"
                  style={MONO}
                >
                  Ω
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-semibold tracking-tight text-[#F3F5F8]">
                  OMEGAREPLAY
                </span>
                <span
                  className="text-[10px] text-[#787B86] hidden sm:inline"
                  style={MONO}
                >
                  .COM
                </span>
              </div>
            </Link>

            {/* Primary Nav Links */}
            <nav className="hidden md:flex items-center gap-5 text-xs text-[#8E94A3]">
              <Link
                href={studioUrl}
                className="hover:text-white transition flex items-center gap-1.5"
              >
                <span>Replay Studio</span>
              </Link>
              <Link
                href="/studio?tab=dashboard"
                className="hover:text-white transition"
              >
                Equity & Analytics
              </Link>
              <Link
                href="/studio?tab=playbook"
                className="hover:text-white transition"
              >
                Playbooks
              </Link>
              <Link
                href="/studio?tab=calendar"
                className="hover:text-white transition"
              >
                P&L Calendar
              </Link>
            </nav>
          </div>

          {/* Right: Live Sandbox Status + Direct Entry Actions */}
          <div className="flex items-center gap-2.5">
            <div
              className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-xs bg-[#131722] border border-[#232836] text-[11px] text-[#9BA1B0]"
              style={MONO}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#089981] animate-pulse" />
              <span>SANDBOX LIVE · NO LOGIN WALL</span>
            </div>

            <Link
              href="/studio?tab=dashboard"
              className="px-3 py-1.5 rounded-xs text-xs font-medium text-[#D1D4DC] bg-[#131722] hover:bg-[#1A1F2E] border border-[#2A2E39] transition"
            >
              Open Journal
            </Link>

            <Link
              href={studioUrl}
              className="px-3.5 py-1.5 rounded-xs text-xs font-semibold text-white bg-[#2962FF] hover:bg-[#1E53E5] transition flex items-center gap-1.5 shadow-sm"
            >
              <span>Launch Replay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* =================================================================== */}
      {/* HERO SECTION: ASYMMETRIC COPY + LIVE INTERACTIVE REPLAY TERMINAL    */}
      {/* =================================================================== */}
      <main className="relative z-10 flex-1 flex items-center py-8 sm:py-12 lg:py-14">
        <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* ------------------------------------------------------------- */}
            {/* LEFT COLUMN (5 COLS): VALUE PROPOSITION, CTAs & MARKET RAIL   */}
            {/* ------------------------------------------------------------- */}
            <div className="xl:col-span-5 space-y-6">
              {/* Quantitative Eyebrow Pill */}
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xs bg-[#131722] border border-[#252B3B]">
                <span
                  className="px-1.5 py-0.5 rounded-xs bg-[#2962FF]/15 text-[#60A5FA] border border-[#2962FF]/30 text-[10px] font-semibold uppercase tracking-wider"
                  style={MONO}
                >
                  Ω ENGINE
                </span>
                <span
                  className="text-[11px] text-[#9BA1B0] tracking-wide uppercase"
                  style={MONO}
                >
                  CFDs · Gold · Deriv Synthetics
                </span>
              </div>

              {/* Headline */}
              <div className="space-y-3.5">
                <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-semibold tracking-[-0.03em] leading-[1.08] text-[#F5F7FA]">
                  Cut the tape.
                  <br />
                  <span className="text-[#9AA4B8]">
                    Prove your edge before you risk capital.
                  </span>
                </h1>

                <p className="text-sm sm:text-[15px] leading-relaxed text-[#8E95A5] max-w-xl">
                  Rewind historical candles bar by bar across Forex, Gold, US Indices, and
                  24/7 Volatility & Crash/Boom Synthetics. Execute MT5-style one-click orders
                  with draggable SL/TP lines and log every session straight into your
                  behavioral journal.
                </p>
              </div>

              {/* Primary & Secondary Hero CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={studioUrl}
                  className="px-5 py-2.5 rounded-xs text-xs sm:text-sm font-semibold text-white bg-[#2962FF] hover:bg-[#1E53E5] border border-[#4477FF]/40 transition flex items-center gap-2 shadow-lg shadow-[#2962FF]/15"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Launch Free Replay Sandbox</span>
                </Link>

                <Link
                  href="/studio?tab=dashboard"
                  className="px-4 py-2.5 rounded-xs text-xs sm:text-sm font-medium text-[#D1D4DC] bg-[#131722] hover:bg-[#1B202E] border border-[#2A2E39] transition flex items-center gap-1.5"
                >
                  <span>Explore Journal & Analytics</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#787B86]" />
                </Link>
              </div>

              {/* Interactive Market Quick-Selector (Controls Hero Chart & Launch Target) */}
              <div className="pt-2 space-y-2">
                <div
                  className="text-[11px] uppercase tracking-wider text-[#6E7485] flex items-center justify-between"
                  style={MONO}
                >
                  <span>Preview Market Tape (Interactive)</span>
                  <span className="text-[#089981]">Click candle or +1 Bar →</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-1.5">
                  {HERO_PRESETS.map((item) => {
                    const active = item.id === preset.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectPreset(item.id)}
                        className="px-3 py-2 rounded-xs border text-left transition cursor-pointer flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: active ? '#171D2B' : '#11151F',
                          borderColor: active ? '#2962FF' : '#222734',
                        }}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-xs font-semibold text-[#F3F5F8]"
                              style={MONO}
                            >
                              {item.symbol}
                            </span>
                            <span
                              className="text-[10px] px-1 py-0.2 rounded-xs"
                              style={{
                                ...MONO,
                                backgroundColor:
                                  item.category === 'Synthetic'
                                    ? 'rgba(16, 185, 129, 0.12)'
                                    : 'rgba(41, 98, 255, 0.14)',
                                color:
                                  item.category === 'Synthetic' ? '#34D399' : '#60A5FA',
                              }}
                            >
                              {item.category}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#787B86] truncate mt-0.5">
                            {item.setup}
                          </div>
                        </div>
                        <span
                          className="text-[10px] text-[#8E95A5] shrink-0"
                          style={MONO}
                        >
                          {item.tf}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Flush Quantitative Capability Specs */}
              <div className="grid grid-cols-3 border-t border-[#1E2330] pt-4 gap-4">
                <div>
                  <div
                    className="text-sm sm:text-base font-semibold text-[#F3F5F8]"
                    style={MONO}
                  >
                    CFDs + R_75
                  </div>
                  <div className="text-[11px] text-[#787B86] mt-0.5">
                    Gold, FX, Indices & Deriv Synthetics
                  </div>
                </div>
                <div className="border-l border-[#1E2330] pl-4">
                  <div
                    className="text-sm sm:text-base font-semibold text-[#F3F5F8]"
                    style={MONO}
                  >
                    MT5 Ticket
                  </div>
                  <div className="text-[11px] text-[#787B86] mt-0.5">
                    1-Click Buy/Sell & Drag SL/TP
                  </div>
                </div>
                <div className="border-l border-[#1E2330] pl-4">
                  <div
                    className="text-sm sm:text-base font-semibold text-[#F3F5F8]"
                    style={MONO}
                  >
                    0 Friction
                  </div>
                  <div className="text-[11px] text-[#787B86] mt-0.5">
                    Free guest sandbox, instant chart
                  </div>
                </div>
              </div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* RIGHT COLUMN (7 COLS): LIVE INTERACTIVE REPLAY TERMINAL DECK  */}
            {/* ------------------------------------------------------------- */}
            <div className="xl:col-span-7">
              <div className="rounded-sm border border-[#282E3D] bg-[#131722] shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden">
                {/* 1. Terminal Window Chrome & Mode Header */}
                <div className="h-9 px-3 bg-[#191E2B] border-b border-[#262B3A] flex items-center justify-between gap-2 text-xs select-none">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#2A3040]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#2A3040]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#2A3040]" />
                    </div>
                    <span className="text-[#2A3040]">|</span>
                    <span
                      className="px-2 py-0.5 rounded-xs text-[10px] font-semibold uppercase tracking-wider bg-[#2962FF]/15 text-[#60A5FA] border border-[#2962FF]/35 flex items-center gap-1.5 shrink-0"
                      style={MONO}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#60A5FA] animate-pulse" />
                      SANDBOX MODE
                    </span>
                    <span
                      className="text-[11px] text-[#7D8496] truncate hidden sm:inline"
                      style={MONO}
                    >
                      omegareplay.com/studio · {preset.symbol} ({preset.tf})
                    </span>
                  </div>

                  <Link
                    href={studioUrl}
                    className="px-2 py-0.5 rounded-xs text-[11px] font-medium text-[#D1D4DC] hover:text-white bg-[#131722] border border-[#2A3042] hover:border-[#2962FF] transition flex items-center gap-1 shrink-0"
                    style={MONO}
                  >
                    <span>Open Full Studio</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>

                {/* 2. Main Studio Body: Left Drawing Rail + Interactive Replay Chart */}
                <div className="flex relative">
                  {/* Left TradingView-Style 38px Drawing Toolbar */}
                  <div className="w-9 bg-[#171B26] border-r border-[#252A38] py-2.5 flex flex-col items-center gap-2 text-[#787B86] shrink-0 select-none">
                    <div
                      className="p-1.5 rounded-xs text-[#D1D4DC] bg-[#23293A]"
                      title="Cursor"
                    >
                      <MousePointer className="w-3.5 h-3.5" />
                    </div>
                    <div className="p-1.5 rounded-xs hover:text-[#D1D4DC]" title="Key Level">
                      <Minus className="w-3.5 h-3.5" />
                    </div>
                    <div className="p-1.5 rounded-xs hover:text-[#D1D4DC]" title="Trendline">
                      <TrendingUp className="w-3.5 h-3.5" />
                    </div>
                    <div
                      className="p-1.5 rounded-xs bg-[#2962FF]/20 text-[#60A5FA] border border-[#2962FF]/40"
                      title="Order Block / FVG Zone Active"
                    >
                      <Square className="w-3.5 h-3.5" />
                    </div>
                    <div className="p-1.5 rounded-xs hover:text-[#D1D4DC]" title="Annotation">
                      <Type className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Interactive SVG Chart Viewport */}
                  <div className="flex-1 relative bg-[#131722] select-none">
                    {/* Floating Top-Left Compact MT5 One-Click Ticket */}
                    <div
                      className="absolute top-2.5 left-2.5 z-20 w-56 sm:w-64 p-2 rounded-xs bg-[#1B202E]/95 border border-[#2C3347] shadow-xl backdrop-blur-sm"
                      style={MONO}
                    >
                      <div className="flex items-stretch gap-1">
                        <div className="flex-1 py-1 px-1.5 rounded-xs bg-[#F23645] text-white text-center">
                          <div className="text-[9px] font-semibold opacity-90">SELL</div>
                          <div className="text-[11px] font-bold">
                            {formatPrice(simState.currentCandle.close, preset.decimals)}
                          </div>
                        </div>
                        <div className="px-2 py-1 rounded-xs bg-[#11151F] border border-[#2A3042] flex flex-col justify-center items-center">
                          <span className="text-[8px] text-[#787B86] uppercase">LOTS</span>
                          <span className="text-[11px] font-bold text-[#F3F5F8]">
                            {preset.lots}
                          </span>
                        </div>
                        <div className="flex-1 py-1 px-1.5 rounded-xs bg-[#089981] text-white text-center">
                          <div className="text-[9px] font-semibold opacity-90">BUY</div>
                          <div className="text-[11px] font-bold">
                            {formatPrice(simState.currentCandle.close, preset.decimals)}
                          </div>
                        </div>
                      </div>

                      {/* Live Simulated Position Strip */}
                      <div className="mt-1.5 pt-1.5 border-t border-[#282E40] flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="px-1.5 py-0.2 rounded-xs text-[10px] font-bold text-white"
                            style={{
                              backgroundColor:
                                preset.direction === 'BUY' ? '#089981' : '#F23645',
                            }}
                          >
                            {preset.direction} {preset.lots}L
                          </span>
                          <span className="text-[#8E95A5] text-[10px]">
                            {simState.status === 'PENDING'
                              ? 'LIMIT'
                              : simState.status === 'TP_HIT'
                              ? 'TP HIT'
                              : simState.status === 'SL_HIT'
                              ? 'SL HIT'
                              : 'OPEN'}
                          </span>
                        </div>

                        <span
                          className="font-bold"
                          style={{
                            color:
                              simState.status === 'PENDING'
                                ? '#8E95A5'
                                : simState.pnlUsd >= 0
                                ? '#089981'
                                : '#F23645',
                          }}
                        >
                          {simState.status === 'PENDING'
                            ? 'Waiting fill'
                            : `${simState.pnlUsd >= 0 ? '+' : '-'}$${Math.abs(
                                simState.pnlUsd
                              ).toFixed(0)} (${simState.rMult >= 0 ? '+' : ''}${
                                simState.rMult
                              }R)`}
                        </span>
                      </div>
                    </div>

                    {/* Top-Right OHLC Monospace Ticker */}
                    <div
                      className="hidden sm:flex absolute top-2.5 right-20 z-20 items-center gap-2.5 px-2.5 py-1 rounded-xs bg-[#131722]/90 border border-[#252A38] text-[11px]"
                      style={MONO}
                    >
                      <span className="font-semibold text-white">
                        {preset.symbol} · {preset.tf}
                      </span>
                      <span className="text-[#787B86]">
                        O{' '}
                        <span className="text-[#D1D4DC]">
                          {formatPrice(simState.currentCandle.open, preset.decimals)}
                        </span>
                      </span>
                      <span className="text-[#787B86]">
                        H{' '}
                        <span className="text-[#089981]">
                          {formatPrice(simState.currentCandle.high, preset.decimals)}
                        </span>
                      </span>
                      <span className="text-[#787B86]">
                        L{' '}
                        <span className="text-[#F23645]">
                          {formatPrice(simState.currentCandle.low, preset.decimals)}
                        </span>
                      </span>
                      <span className="text-[#787B86]">
                        C{' '}
                        <span className="text-white">
                          {formatPrice(simState.currentCandle.close, preset.decimals)}
                        </span>
                      </span>
                    </div>

                    {/* Cut Armed Instruction Pill */}
                    {isCutArmed && (
                      <div
                        className="absolute top-12 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-[#F59E0B] text-black text-[11px] font-semibold shadow-lg"
                        style={MONO}
                      >
                        Click any candle below to cut price action to that bar
                      </div>
                    )}

                    {/* TP Hit Toast Pill */}
                    {simState.status === 'TP_HIT' && (
                      <div
                        className="absolute top-12 right-20 z-30 px-2.5 py-1 rounded-xs bg-[#172322] border border-[#089981] text-[#34D399] text-[11px] font-semibold flex items-center gap-1.5 shadow-lg"
                        style={MONO}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          TP HIT · +{simState.rMult}R (+${Math.abs(simState.pnlUsd).toFixed(0)})
                        </span>
                      </div>
                    )}

                    {/* Main Candlestick + FVG Zone + Price Lines SVG */}
                    <svg
                      viewBox="0 0 760 382"
                      className={`w-full h-[330px] sm:h-[375px] block ${
                        isCutArmed ? 'cursor-crosshair' : 'cursor-pointer'
                      }`}
                    >
                      {/* Horizontal Grid Lines & Right Axis Labels */}
                      {chartProjection.gridLevels.map((lvl, idx) => (
                        <g key={idx}>
                          <line
                            x1={0}
                            y1={lvl.y}
                            x2={chartProjection.plotRight}
                            y2={lvl.y}
                            stroke="rgba(42, 46, 57, 0.55)"
                            strokeWidth={1}
                          />
                          <text
                            x={chartProjection.plotRight + 6}
                            y={lvl.y + 3.5}
                            fill="#6E7485"
                            fontSize={10}
                            fontFamily="monospace"
                          >
                            {formatPrice(lvl.price, preset.decimals)}
                          </text>
                        </g>
                      ))}

                      {/* Right Price Scale Divider */}
                      <line
                        x1={chartProjection.plotRight}
                        y1={0}
                        x2={chartProjection.plotRight}
                        y2={382}
                        stroke="#252A38"
                        strokeWidth={1}
                      />

                      {/* Institutional FVG / Order Block Shaded Zone */}
                      {(() => {
                        const zX1 = chartProjection.toX(preset.zone.startBar);
                        const zX2 = chartProjection.toX(
                          Math.min(preset.zone.endBar, Math.max(replayBar + 2, preset.zone.startBar + 4))
                        );
                        const zTop = chartProjection.toY(preset.zone.high);
                        const zBot = chartProjection.toY(preset.zone.low);
                        return (
                          <g>
                            <rect
                              x={zX1}
                              y={zTop}
                              width={Math.max(24, zX2 - zX1)}
                              height={Math.max(6, zBot - zTop)}
                              fill="#2962FF"
                              fillOpacity={0.14}
                              stroke="#2962FF"
                              strokeOpacity={0.55}
                              strokeWidth={1}
                              strokeDasharray="3 3"
                            />
                            <text
                              x={zX1 + 6}
                              y={zTop + 12}
                              fill="#60A5FA"
                              fontSize={9.5}
                              fontFamily="monospace"
                              fontWeight="600"
                            >
                              {preset.zone.label}
                            </text>
                          </g>
                        );
                      })()}

                      {/* Take Profit, Entry, and Stop Loss Lines + Right-Axis Tags */}
                      {[
                        {
                          label: 'TP',
                          price: preset.tp,
                          color: '#089981',
                          dashed: true,
                        },
                        {
                          label: preset.direction,
                          price: preset.entry,
                          color: '#2962FF',
                          dashed: false,
                        },
                        {
                          label: 'SL',
                          price: preset.sl,
                          color: '#F23645',
                          dashed: true,
                        },
                      ].map((ln) => {
                        const y = chartProjection.toY(ln.price);
                        return (
                          <g key={ln.label}>
                            <line
                              x1={0}
                              y1={y}
                              x2={chartProjection.plotRight}
                              y2={y}
                              stroke={ln.color}
                              strokeWidth={ln.dashed ? 1.3 : 1.6}
                              strokeDasharray={ln.dashed ? '5 4' : undefined}
                            />
                            <rect
                              x={chartProjection.plotRight + 2}
                              y={y - 8.5}
                              width={82}
                              height={17}
                              rx={2}
                              fill={ln.color}
                            />
                            <text
                              x={chartProjection.plotRight + 6}
                              y={y + 3.5}
                              fill="#FFFFFF"
                              fontSize={9.5}
                              fontFamily="monospace"
                              fontWeight="700"
                            >
                              {formatPrice(ln.price, preset.decimals)}
                            </text>
                          </g>
                        );
                      })}

                      {/* Vertical Replay Cut Cursor Line */}
                      {replayBar < preset.candles.length - 1 && (
                        <g>
                          <line
                            x1={chartProjection.toX(replayBar) + chartProjection.stepX * 0.5}
                            y1={16}
                            x2={chartProjection.toX(replayBar) + chartProjection.stepX * 0.5}
                            y2={chartProjection.plotBottom}
                            stroke="#F59E0B"
                            strokeOpacity={0.55}
                            strokeWidth={1}
                            strokeDasharray="3 3"
                          />
                          <text
                            x={chartProjection.toX(replayBar) + chartProjection.stepX * 0.5 - 32}
                            y={336}
                            fill="#F59E0B"
                            fontSize={9}
                            fontFamily="monospace"
                          >
                            CUT TAPE ▸
                          </text>
                        </g>
                      )}

                      {/* Candlesticks + Volume Histogram (Future bars dimmed ghost outline when cut) */}
                      {preset.candles.map((c, idx) => {
                        const isVisible = idx <= replayBar;
                        const cx = chartProjection.toX(idx);
                        const isBull = c.close >= c.open;
                        const color = isBull ? '#089981' : '#F23645';
                        const yHigh = chartProjection.toY(c.high);
                        const yLow = chartProjection.toY(c.low);
                        const yOpen = chartProjection.toY(c.open);
                        const yClose = chartProjection.toY(c.close);
                        const bodyTop = Math.min(yOpen, yClose);
                        const bodyH = Math.max(2, Math.abs(yClose - yOpen));
                        const bodyW = Math.max(6, chartProjection.stepX * 0.56);

                        const volH = (c.volume / chartProjection.maxVol) * 34;

                        return (
                          <g
                            key={c.timeLabel}
                            onClick={() => {
                              setIsPlaying(false);
                              setReplayBar(Math.max(4, idx));
                              setIsCutArmed(false);
                            }}
                            style={{ opacity: isVisible ? 1 : 0.08 }}
                          >
                            {/* Hit target column so clicking any bar cuts directly to it */}
                            <rect
                              x={cx - chartProjection.stepX * 0.5}
                              y={0}
                              width={chartProjection.stepX}
                              height={360}
                              fill="transparent"
                            />
                            {/* Volume bar */}
                            <rect
                              x={cx - bodyW / 2}
                              y={356 - volH}
                              width={bodyW}
                              height={volH}
                              fill={color}
                              fillOpacity={0.2}
                            />
                            {/* Candle wick */}
                            <line
                              x1={cx}
                              y1={yHigh}
                              x2={cx}
                              y2={yLow}
                              stroke={color}
                              strokeWidth={1.4}
                            />
                            {/* Candle body */}
                            <rect
                              x={cx - bodyW / 2}
                              y={bodyTop}
                              width={bodyW}
                              height={bodyH}
                              fill={color}
                              rx={0.5}
                            />
                            {/* Time Axis Label every 5 bars */}
                            {idx % 5 === 0 && (
                              <text
                                x={cx - 13}
                                y={373}
                                fill="#6E7485"
                                fontSize={9.5}
                                fontFamily="monospace"
                              >
                                {c.timeLabel}
                              </text>
                            )}
                          </g>
                        );
                      })}

                      {/* Trade Entry & Exit Execution Connector Line */}
                      {replayBar >= preset.entryBar && (
                        <g>
                          <line
                            x1={chartProjection.toX(preset.entryBar)}
                            y1={chartProjection.toY(preset.entry)}
                            x2={chartProjection.toX(simState.exitBar ?? replayBar)}
                            y2={chartProjection.toY(
                              simState.exitPrice ?? simState.currentCandle.close
                            )}
                            stroke="#60A5FA"
                            strokeWidth={1.6}
                            strokeDasharray="4 3"
                          />
                          <circle
                            cx={chartProjection.toX(preset.entryBar)}
                            cy={chartProjection.toY(preset.entry)}
                            r={4}
                            fill="#2962FF"
                            stroke="#131722"
                            strokeWidth={1.5}
                          />
                          {simState.exitBar !== null && simState.exitPrice !== null && (
                            <circle
                              cx={chartProjection.toX(simState.exitBar)}
                              cy={chartProjection.toY(simState.exitPrice)}
                              r={4.5}
                              fill={simState.status === 'TP_HIT' ? '#089981' : '#F23645'}
                              stroke="#FFFFFF"
                              strokeWidth={1.5}
                            />
                          )}
                        </g>
                      )}
                    </svg>

                    {/* Floating Bottom Replay Control Dock */}
                    <div
                      className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1.5 rounded-full bg-[#1B202E]/95 border border-[#2E3548] shadow-2xl backdrop-blur-md flex items-center gap-1.5 text-xs"
                      style={MONO}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setIsCutArmed((p) => !p);
                        }}
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 cursor-pointer transition border"
                        style={{
                          backgroundColor: isCutArmed ? '#F59E0B' : '#121620',
                          color: isCutArmed ? '#000000' : '#D1D4DC',
                          borderColor: isCutArmed ? '#F59E0B' : '#2A3042',
                        }}
                        title="Click any bar on the chart to cut future candles"
                      >
                        <Scissors className="w-3 h-3" />
                        <span>Cut</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setReplayBar(preset.defaultCutBar);
                        }}
                        className="p-1.5 rounded-full bg-[#121620] border border-[#2A3042] text-[#9BA1B0] hover:text-white cursor-pointer"
                        title="Reset to entry cut point"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setReplayBar((b) => Math.max(4, b - 1));
                        }}
                        className="p-1.5 rounded-full bg-[#121620] border border-[#2A3042] text-[#D1D4DC] hover:text-white cursor-pointer"
                        title="Step Back 1 Bar"
                      >
                        <SkipBack className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (replayBar >= preset.candles.length - 1) {
                            setReplayBar(preset.entryBar);
                            setIsPlaying(true);
                          } else {
                            setIsPlaying((p) => !p);
                          }
                        }}
                        className="px-3.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-sm"
                        style={{
                          backgroundColor: isPlaying ? '#F59E0B' : '#2962FF',
                          color: isPlaying ? '#000000' : '#FFFFFF',
                        }}
                      >
                        {isPlaying ? (
                          <Pause className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3 fill-current" />
                        )}
                        <span>{isPlaying ? 'Pause' : 'Play'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setReplayBar((b) => Math.min(preset.candles.length - 1, b + 1));
                        }}
                        className="px-2 py-1 rounded-full bg-[#121620] border border-[#2A3042] text-[11px] text-[#D1D4DC] hover:text-white flex items-center gap-0.5 cursor-pointer"
                        title="Step Forward 1 Bar"
                      >
                        <span>+1</span>
                        <SkipForward className="w-3 h-3" />
                      </button>

                      <span className="hidden sm:inline text-[#2A3042]">|</span>

                      <span className="hidden sm:flex items-center gap-1 text-[11px] text-[#8E95A5] pr-1">
                        <Clock className="w-3 h-3 opacity-70" />
                        <span>
                          Bar {replayBar + 1}/{preset.candles.length} ·{' '}
                          {simState.currentCandle.timeLabel} UTC
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Terminal Footer HUD: Session & Journal Sync Metrics */}
                <div
                  className="px-3.5 py-2 bg-[#171B26] border-t border-[#252A38] grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]"
                  style={MONO}
                >
                  <div>
                    <span className="text-[#6E7485] block text-[10px]">SIMULATED EQUITY</span>
                    <span className="font-semibold text-[#F3F5F8]">
                      $
                      {(10000 + (simState.status === 'PENDING' ? 0 : simState.pnlUsd)).toLocaleString(
                        'en-US',
                        { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6E7485] block text-[10px]">R-MULTIPLE</span>
                    <span
                      className="font-semibold"
                      style={{
                        color: simState.rMult >= 0 ? '#089981' : '#F23645',
                      }}
                    >
                      {simState.rMult >= 0 ? '+' : ''}
                      {simState.rMult.toFixed(2)}R
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6E7485] block text-[10px]">PLAYBOOK TAG</span>
                    <span className="text-[#D1D4DC] truncate block">{preset.setup}</span>
                  </div>
                  <div className="flex items-center sm:justify-end">
                    <Link
                      href={studioUrl}
                      className="text-[#60A5FA] hover:text-white transition flex items-center gap-1 font-medium"
                    >
                      <span>Trade Live Feed</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* =================================================================== */}
      {/* GROUNDING SPEC BAR & TRADINGVIEW ATTRIBUTION FOOTER                 */}
      {/* =================================================================== */}
      <footer className="relative z-10 border-t border-[#1C212E] bg-[#0D1018]/90">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#787B86]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-1.5">
            <span className="flex items-center gap-1.5 text-[#9BA1B0]">
              <Layers className="w-3.5 h-3.5 text-[#2962FF]" />
              <span>Deriv Live WebSocket Feed</span>
            </span>
            <span className="flex items-center gap-1.5 text-[#9BA1B0]">
              <BarChart3 className="w-3.5 h-3.5 text-[#089981]" />
              <span>MT4 / MT5 Statement Import</span>
            </span>
            <span className="flex items-center gap-1.5 text-[#9BA1B0]">
              <BookOpen className="w-3.5 h-3.5 text-[#60A5FA]" />
              <span>Rule-Based Playbook Checklists</span>
            </span>
            <span className="flex items-center gap-1.5 text-[#9BA1B0]">
              <Calendar className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Session Equity & P&L Calendar</span>
            </span>
          </div>

          <div
            className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-1.5 text-[11px] text-[#6E7485]"
            style={MONO}
          >
            <span>
              © 2026 OmegaReplay · Charts powered by{' '}
              <a
                href="https://www.tradingview.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#9BA1B0] hover:text-white underline underline-offset-2 transition"
              >
                TradingView Lightweight Charts™
              </a>
            </span>
            <span className="hidden sm:inline text-[#2A3042]">|</span>
            <div className="flex items-center gap-3">
              <Link href="/terms" className="text-[#9BA1B0] hover:text-white transition">
                Terms
              </Link>
              <Link href="/privacy" className="text-[#9BA1B0] hover:text-white transition">
                Privacy
              </Link>
              <a
                href="mailto:admin@omegareplay.com"
                className="text-[#9BA1B0] hover:text-white transition"
              >
                admin@omegareplay.com
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
