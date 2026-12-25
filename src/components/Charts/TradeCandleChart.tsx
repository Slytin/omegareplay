'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  createChart,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  IChartApi,
  ISeriesApi,
  UTCTimestamp,
} from 'lightweight-charts';
import { MetaTraderTrade } from '@/types/trade';
import { TradeExecutionPrimitive } from '@/utils/tradeExecutionPrimitive';
import { Camera, Check, Clock, RefreshCw, ZoomIn, ZoomOut, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface CandleData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

interface TradeCandleChartProps {
  trade: MetaTraderTrade;
  onScreenshotCaptured?: (dataUrl: string) => void;
  className?: string;
}

export function TradeCandleChart({
  trade,
  onScreenshotCaptured,
  className = ''
}: TradeCandleChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<IChartApi | null>(null);
  const seriesInstanceRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const onScreenshotCapturedRef = useRef(onScreenshotCaptured);
  const autoCapturedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    onScreenshotCapturedRef.current = onScreenshotCaptured;
  }, [onScreenshotCaptured]);

  const [timeframe, setTimeframe] = useState<string>('M30'); // Default to 30-minute timeframe
  const [loading, setLoading] = useState<boolean>(true);
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [snapshotTaken, setSnapshotTaken] = useState<boolean>(false);
  const [lastSnapshotUrl, setLastSnapshotUrl] = useState<string | null>(null);

  // Fetch candle data only when core execution fields or timeframe change
  const fetchCandles = useCallback(async (tf: string) => {
    setLoading(true);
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
        }
      }
    } catch (err) {
      console.error('Failed to load trade candles:', err);
    } finally {
      setLoading(false);
    }
  }, [
    trade.id,
    trade.symbol,
    trade.openTime,
    trade.closeTime,
    trade.openPrice,
    trade.closePrice,
    trade.type,
  ]);

  useEffect(() => {
    fetchCandles(timeframe);
  }, [fetchCandles, timeframe]);

  // Capture TradingView screenshot
  const captureChartSnapshot = useCallback(() => {
    if (!chartInstanceRef.current) return null;
    try {
      const canvas = chartInstanceRef.current.takeScreenshot();
      const dataUrl = canvas.toDataURL('image/png');
      setLastSnapshotUrl(dataUrl);
      setSnapshotTaken(true);
      if (onScreenshotCapturedRef.current) {
        onScreenshotCapturedRef.current(dataUrl);
      }
      return dataUrl;
    } catch (err) {
      console.error('Screenshot capture error:', err);
      return null;
    }
  }, []);

  // Initialize and update Lightweight Chart
  useEffect(() => {
    if (!chartContainerRef.current || candles.length === 0) return;

    // Clean up previous instance
    if (chartInstanceRef.current) {
      chartInstanceRef.current.remove();
      chartInstanceRef.current = null;
    }

    const container = chartContainerRef.current;
    const width = container.clientWidth || 600;
    const height = container.clientHeight || 400;

    const chart = createChart(container, {
      width,
      height,
      layout: {
        background: { type: ColorType.Solid, color: '#09090b' },
        textColor: '#a1a1aa',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        fontSize: 11
      },
      grid: {
        vertLines: { color: 'rgba(39, 39, 42, 0.6)' },
        horzLines: { color: 'rgba(39, 39, 42, 0.6)' }
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: '#52525b',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#27272a'
        },
        horzLine: {
          color: '#52525b',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#27272a'
        }
      },
      rightPriceScale: {
        borderColor: '#27272a',
        scaleMargins: {
          top: 0.15,
          bottom: 0.15
        }
      },
      timeScale: {
        borderColor: '#27272a',
        timeVisible: true,
        secondsVisible: false
      }
    });

    chartInstanceRef.current = chart;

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

    // Candlestick series
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10B981',
      downColor: '#F43F5E',
      borderVisible: false,
      wickUpColor: '#10B981',
      wickDownColor: '#F43F5E',
      priceFormat: {
        type: 'price',
        precision: pricePrecision,
        minMove,
      },
    });
    seriesInstanceRef.current = candleSeries;

    // Format candle items for lightweight-charts
    const chartData = candles.map(c => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close
    }));

    // Ensure strictly ascending by time
    chartData.sort((a, b) => a.time - b.time);

    // Match openTime and closeTime to the exact candle bar that was open at execution (d.time <= ts)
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

    // Guarantee containing candles encompass exact entry & exit prices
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

    // Stop Loss & Take Profit Price Lines
    if (trade.stopLoss && trade.stopLoss > 0) {
      candleSeries.createPriceLine({
        price: trade.stopLoss,
        color: '#F43F5E',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `SL: ${trade.stopLoss}`
      });
    }

    if (trade.takeProfit && trade.takeProfit > 0) {
      candleSeries.createPriceLine({
        price: trade.takeProfit,
        color: '#10B981',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `TP: ${trade.takeProfit}`
      });
    }

    // Entry & Exit horizontal price lines on right axis
    candleSeries.createPriceLine({
      price: trade.openPrice,
      color: '#3B82F6',
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      axisLabelVisible: true,
      title: `ENTRY: ${trade.openPrice}`
    });

    const isProfit = trade.netProfit >= 0;
    const exitColor = isProfit ? '#10B981' : '#F43F5E';

    candleSeries.createPriceLine({
      price: trade.closePrice,
      color: exitColor,
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      axisLabelVisible: true,
      title: `EXIT: ${trade.closePrice}`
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
        bgColor: '#09090b',
        panelColor: '#18181b',
        textColor: '#f4f4f5',
      });
      candleSeries.attachPrimitive(executionPrimitive);
    }

    // Frame the visible window nicely around the trade execution
    if (chartData.length > 35) {
      chart.timeScale().setVisibleLogicalRange({
        from: Math.max(0, openIdx - 18),
        to: Math.min(chartData.length - 1, closeIdx + 12),
      });
    } else {
      chart.timeScale().fitContent();
    }

    // Auto-capture screenshot once after chart has rendered (250ms delay for canvas paint)
    const captureKey = `${trade.id}_${timeframe}`;
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (autoCapturedKeyRef.current !== captureKey) {
      timer = setTimeout(() => {
        autoCapturedKeyRef.current = captureKey;
        captureChartSnapshot();
      }, 250);
    }

    // Resize observer
    const handleResize = () => {
      if (chartContainerRef.current && chartInstanceRef.current) {
        chartInstanceRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
          height: chartContainerRef.current.clientHeight
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      if (chartInstanceRef.current) {
        chartInstanceRef.current.remove();
        chartInstanceRef.current = null;
      }
    };
  }, [
    candles,
    timeframe,
    trade.id,
    trade.openTime,
    trade.closeTime,
    trade.openPrice,
    trade.closePrice,
    trade.stopLoss,
    trade.takeProfit,
    trade.type,
    trade.lots,
    trade.netProfit,
    captureChartSnapshot,
  ]);

  const handleZoomIn = () => {
    if (!chartInstanceRef.current) return;
    const logicalRange = chartInstanceRef.current.timeScale().getVisibleLogicalRange();
    if (logicalRange) {
      const bars = logicalRange.to - logicalRange.from;
      chartInstanceRef.current.timeScale().setVisibleLogicalRange({
        from: logicalRange.from + bars * 0.15,
        to: logicalRange.to - bars * 0.15
      });
    }
  };

  const handleZoomOut = () => {
    if (!chartInstanceRef.current) return;
    const logicalRange = chartInstanceRef.current.timeScale().getVisibleLogicalRange();
    if (logicalRange) {
      const bars = logicalRange.to - logicalRange.from;
      chartInstanceRef.current.timeScale().setVisibleLogicalRange({
        from: logicalRange.from - bars * 0.15,
        to: logicalRange.to + bars * 0.15
      });
    }
  };

  const handleResetZoom = () => {
    if (!chartInstanceRef.current) return;
    chartInstanceRef.current.timeScale().fitContent();
  };

  return (
    <div className={`relative flex flex-col bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl ${className}`}>
      {/* Chart Top Header & Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-zinc-900/90 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white text-base tracking-wide">{trade.symbol}</span>
            <span className="text-xs px-2 py-0.5 rounded font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {timeframe} Timeframe
            </span>
          </div>

          <div className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            trade.type === 'BUY'
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
          }`}>
            {trade.type === 'BUY' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
            {trade.type} {trade.lots} Lots
          </div>
        </div>

        {/* Timeframe & Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Timeframe Selector */}
          <div className="inline-flex rounded-lg bg-zinc-950 p-0.5 border border-zinc-800 text-xs">
            {['M5', 'M15', 'M30', 'H1', 'H4'].map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  timeframe === tf
                    ? 'bg-emerald-600 text-white shadow-sm font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* Zoom controls */}
          <div className="hidden sm:inline-flex items-center bg-zinc-950 rounded-lg border border-zinc-800 p-0.5">
            <button
              onClick={handleZoomIn}
              title="Zoom In"
              className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleZoomOut}
              title="Zoom Out"
              className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleResetZoom}
              title="Reset View"
              className="px-2 py-0.5 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded font-mono"
            >
              Fit
            </button>
          </div>

          {/* Automatic Snapshot Indicator / Manual Trigger */}
          <button
            onClick={() => captureChartSnapshot()}
            title="Auto-generated 30m TradingView snapshot"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              snapshotTaken
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-zinc-800 text-zinc-200 border-zinc-700 hover:bg-zinc-700'
            }`}
          >
            {snapshotTaken ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">30M Snapshot Ready</span>
                <span className="sm:hidden">Snapshot</span>
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5" />
                <span>Snap 30M</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Chart Canvas Container */}
      <div className="relative w-full h-[360px] sm:h-[440px] bg-zinc-950">
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-xs z-10">
            <RefreshCw className="w-6 h-6 text-emerald-500 animate-spin mb-2" />
            <span className="text-xs text-zinc-400">Loading {timeframe} TradingView Chart...</span>
          </div>
        )}

        <div ref={chartContainerRef} className="w-full h-full" />

        {/* Chart Watermark / Info Overlay */}
        <div className="absolute bottom-3 left-4 pointer-events-none flex items-center gap-2 text-[11px] text-zinc-500 bg-zinc-950/70 backdrop-blur-xs px-2.5 py-1 rounded border border-zinc-800/80">
          <Clock className="w-3 h-3 text-emerald-400" />
          <span>TradingView M30 Engine</span>
          <span>•</span>
          <span>Open: <strong className="text-zinc-300 font-mono">{trade.openPrice}</strong></span>
          <span>•</span>
          <span>Close: <strong className="text-zinc-300 font-mono">{trade.closePrice}</strong></span>
          <span>•</span>
          <span className={trade.netProfit >= 0 ? 'text-emerald-400 font-mono' : 'text-rose-400 font-mono'}>
            P&L: {trade.netProfit >= 0 ? '+' : ''}${trade.netProfit.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Screenshot Quick Preview Link if Available */}
      {lastSnapshotUrl && (
        <div className="px-4 py-2 bg-zinc-900/40 border-t border-zinc-800/60 flex items-center justify-between text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Automatic 30-minute chart screenshot attached to trade record
          </span>
          <a
            href={lastSnapshotUrl}
            download={`TradingView_M30_${trade.symbol}_Trade_${trade.ticket}.png`}
            className="text-emerald-400 hover:text-emerald-300 underline font-medium"
          >
            Download 30M PNG
          </a>
        </div>
      )}
    </div>
  );
}
