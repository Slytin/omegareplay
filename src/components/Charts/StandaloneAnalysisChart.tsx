'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  IChartApi,
  ISeriesApi,
  UTCTimestamp
} from 'lightweight-charts';
import {
  MousePointer,
  Minus,
  Square,
  TrendingUp,
  Type,
  Trash2,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Check,
  RefreshCw,
  Sun,
  Moon,
  CopyPlus,
  Sparkles
} from 'lucide-react';

export type DrawingTool = 'cursor' | 'hline' | 'box' | 'trendline' | 'text';
export type ChartTheme = 'dark' | 'light';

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

interface CandleData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

interface StandaloneAnalysisChartProps {
  symbol: string;
  timeframe: string;
  onTimeframeChange: (tf: string) => void;
  className?: string;
}

// Authentic TradingView Drawing Color Presets
const COLOR_PRESETS = [
  { label: 'TV Green / Bullish', value: '#089981' },
  { label: 'TV Red / Bearish', value: '#F23645' },
  { label: 'TV Blue / Structure', value: '#2962FF' },
  { label: 'TV Yellow / Liquidity', value: '#F6C344' },
  { label: 'TV Purple / Order Block', value: '#9C27B0' },
  { label: 'TV Cyan / Key Level', value: '#00BCD4' },
  { label: 'TV Orange / Imbalance', value: '#FF9800' },
  { label: 'TV Slate / Neutral', value: '#787B86' },
];

export function StandaloneAnalysisChart({
  symbol,
  timeframe,
  onTimeframeChange,
  className = ''
}: StandaloneAnalysisChartProps) {
  const outerWrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  const [loading, setLoading] = useState(true);
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [activeTool, setActiveTool] = useState<DrawingTool>('cursor');
  const [activeColor, setActiveColor] = useState<string>('#089981');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);

  // Theme state: TradingView Dark vs TradingView Light
  const [chartTheme, setChartTheme] = useState<ChartTheme>('dark');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Drafting state (first point clicked for box/trendline)
  const [activeDrawingDraft, setActiveDrawingDraft] = useState<{
    type: 'box' | 'trendline';
    price1: number;
    time1: number;
    x1: number;
    y1: number;
  } | null>(null);

  // Live mouse position on the chart surface for preview guides
  const [mousePos, setMousePos] = useState<{ x: number; y: number; price: number; time: number } | null>(null);

  // Drag state for moving drawings or resizing via handles
  const [dragState, setDragState] = useState<{
    mode: 'move' | 'handle';
    drawingId: string;
    handleIndex?: number;
    startPrice: number;
    startLogical: number;
    initialLogical1: number;
    initialLogical2?: number;
    initialDrawing: ChartDrawing;
  } | null>(null);

  // Projected drawing coordinates for SVG rendering
  const [projectedDrawings, setProjectedDrawings] = useState<any[]>([]);
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Load theme preference on mount
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('tradingview_chart_theme');
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setChartTheme(savedTheme);
      }
    } catch (e) {
      console.error('Failed to load theme preference', e);
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme: ChartTheme = chartTheme === 'dark' ? 'light' : 'dark';
    setChartTheme(nextTheme);
    try {
      localStorage.setItem('tradingview_chart_theme', nextTheme);
    } catch (e) {
      console.error('Failed to save theme preference', e);
    }
  };

  // Cross-Timeframe Drawing Visibility:
  // Keyed strictly by symbol so markings persist across all timeframes (M1 through D1)
  const symbolStorageKey = `analysis_drawings_${symbol}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(symbolStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setDrawings(parsed);
          setSelectedDrawingId(null);
          return;
        }
      }
    } catch (e) {
      console.error('Failed to load drawings', e);
    }
    setDrawings([]);
    setSelectedDrawingId(null);
  }, [symbolStorageKey]);

  // Persist drawings whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(symbolStorageKey, JSON.stringify(drawings));
    } catch (e) {
      console.error('Failed to save drawings', e);
    }
  }, [drawings, symbolStorageKey]);

  // Fetch continuous market candles for this symbol & timeframe
  const fetchCandles = useCallback(async () => {
    setLoading(true);
    try {
      const url = new URL('/api/mt5/candles', window.location.origin);
      url.searchParams.set('symbol', symbol);
      url.searchParams.set('timeframe', timeframe);
      url.searchParams.set('count', '300');

      const res = await fetch(url.toString());
      if (res.ok) {
        const data = await res.json();
        if (data.candles && data.candles.length > 0) {
          setCandles(data.candles);
        }
      }
    } catch (err) {
      console.error('Failed to load standalone candles:', err);
    } finally {
      setLoading(false);
    }
  }, [symbol, timeframe]);

  useEffect(() => {
    fetchCandles();
  }, [fetchCandles]);

  // Convert a logical bar index to a timestamp
  const getTimeFromLogical = useCallback(
    (logical: number): number => {
      if (candles.length === 0) return Math.floor(Date.now() / 1000);
      const idx = Math.round(logical);
      if (idx >= 0 && idx < candles.length) {
        return candles[idx].time;
      }
      if (idx < 0) {
        const barDuration = candles.length > 1 ? candles[1].time - candles[0].time : 1800;
        return candles[0].time + idx * barDuration;
      }
      const lastIndex = candles.length - 1;
      const barDuration = candles.length > 1 ? candles[lastIndex].time - candles[lastIndex - 1].time : 1800;
      return candles[lastIndex].time + (idx - lastIndex) * barDuration;
    },
    [candles]
  );

  // Convert timestamp to guaranteed integer logical bar index
  const getLogicalFromTime = useCallback(
    (time: number): number => {
      if (!chartRef.current || candles.length === 0) return 0;
      const ts = chartRef.current.timeScale();
      const lastIndex = candles.length - 1;

      // 1. If time is before the first candle (extrapolate negative integer logical index)
      if (time < candles[0].time) {
        const barDuration = candles.length > 1 ? candles[1].time - candles[0].time : 1800;
        return Math.round((time - candles[0].time) / barDuration);
      }

      // 2. If time is after the last candle (extrapolate future integer logical index)
      if (time > candles[lastIndex].time) {
        const barDuration = candles.length > 1 ? candles[lastIndex].time - candles[lastIndex - 1].time : 1800;
        return lastIndex + Math.round((time - candles[lastIndex].time) / barDuration);
      }

      // 3. Within data range: query Lightweight Charts built-in timeToIndex
      const index = ts.timeToIndex(time as any, true);
      if (index !== null) {
        return index;
      }

      // Fallback: binary search nearest candle
      let low = 0;
      let high = lastIndex;
      while (low <= high) {
        const mid = (low + high) >> 1;
        if (candles[mid].time === time) return mid;
        if (candles[mid].time < time) low = mid + 1;
        else high = mid - 1;
      }
      return Math.max(0, Math.min(lastIndex, low));
    },
    [candles]
  );

  // Convert chart screen X coordinate to timestamp via logical bar index
  const getTimeFromX = useCallback(
    (x: number): number => {
      if (!chartRef.current || candles.length === 0) return Math.floor(Date.now() / 1000);
      const ts = chartRef.current.timeScale();
      const logical = ts.coordinateToLogical(x);
      if (logical !== null) {
        return getTimeFromLogical(logical);
      }
      return candles[candles.length - 1]?.time || Math.floor(Date.now() / 1000);
    },
    [candles, getTimeFromLogical]
  );

  // Convert timestamp to chart screen X coordinate via guaranteed integer logical bar
  const getXFromTime = useCallback(
    (time: number, width: number): number | null => {
      if (!chartRef.current || candles.length === 0) return null;
      const ts = chartRef.current.timeScale();
      const logical = getLogicalFromTime(time);
      return ts.logicalToCoordinate(logical as any);
    },
    [candles, getLogicalFromTime]
  );

  // Re-project all drawings to current canvas viewport
  const updateOverlay = useCallback(() => {
    if (!chartRef.current || !candleSeriesRef.current || !containerRef.current) return;
    const cs = candleSeriesRef.current;
    const width = containerRef.current.clientWidth || 800;
    const height = containerRef.current.clientHeight || 550;

    const projected = drawings.map((d) => {
      const y1 = cs.priceToCoordinate(d.price1);
      const y2 = d.price2 !== undefined ? cs.priceToCoordinate(d.price2) : null;

      const x1 = getXFromTime(d.time1, width);
      const x2 = d.time2 !== undefined ? getXFromTime(d.time2, width) : null;

      return {
        ...d,
        x1,
        y1,
        x2,
        y2,
        chartWidth: width,
        chartHeight: height
      };
    });

    setProjectedDrawings(projected);
  }, [drawings, getXFromTime]);

  const updateOverlayRef = useRef(updateOverlay);
  updateOverlayRef.current = updateOverlay;

  // Initialize Lightweight Chart (DECOUPLED from drawings state)
  useEffect(() => {
    if (!containerRef.current || candles.length === 0) return;

    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }

    const container = containerRef.current;
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 550;

    const isDark = chartTheme === 'dark';

    const chart = createChart(container, {
      width,
      height,
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#131722' : '#ffffff' },
        textColor: isDark ? '#787b86' : '#50535e',
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Trebuchet MS', Roboto, Ubuntu, sans-serif",
        fontSize: 11
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(42, 46, 57, 0.5)' : 'rgba(224, 227, 235, 0.6)' },
        horzLines: { color: isDark ? 'rgba(42, 46, 57, 0.5)' : 'rgba(224, 227, 235, 0.6)' }
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: isDark ? '#787b86' : '#9598a1',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isDark ? '#2a2e39' : '#131722'
        },
        horzLine: {
          color: isDark ? '#787b86' : '#9598a1',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isDark ? '#2a2e39' : '#131722'
        }
      },
      rightPriceScale: {
        borderColor: isDark ? '#2a2e39' : '#e0e3eb',
        scaleMargins: {
          top: 0.08,
          bottom: 0.18
        }
      },
      timeScale: {
        borderColor: isDark ? '#2a2e39' : '#e0e3eb',
        timeVisible: true,
        secondsVisible: false
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: isFullscreen
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true
      }
    });

    chartRef.current = chart;

    // Deselect drawings when tapping empty chart canvas
    chart.subscribeClick(() => {
      setSelectedDrawingId(null);
    });

    // Candlestick Series with AUTHENTIC TRADINGVIEW COLORS:
    // Bullish: Green body (#089981), Green border (#089981), Green wick (#089981)
    // Bearish: Red body (#f23645), RED border (#f23645), Red wick (#f23645)
    // NOTE: Do NOT set `borderColor` globally as that would force all candle borders to the same color!
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#089981',
      downColor: '#f23645',
      borderVisible: true,
      borderUpColor: '#089981',
      borderDownColor: '#f23645',
      wickUpColor: '#089981',
      wickDownColor: '#f23645'
    });
    candleSeriesRef.current = candleSeries;

    // Volume Histogram Series
    const volumeSeries = chart.addSeries(HistogramSeries, {
      color: isDark ? '#2a2e39' : '#e0e3eb',
      priceFormat: {
        type: 'volume'
      },
      priceScaleId: ''
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.82,
        bottom: 0
      }
    });
    volumeSeriesRef.current = volumeSeries;

    // Format candle data
    const sorted = [...candles].sort((a, b) => a.time - b.time);
    const candleData = sorted.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.close > 0 && c.low > 0 ? c.low : c.open,
      close: c.close
    }));

    const volumeData = sorted.map((c) => ({
      time: c.time as UTCTimestamp,
      value: c.volume || 100,
      color: c.close >= c.open ? 'rgba(8, 153, 129, 0.35)' : 'rgba(242, 54, 69, 0.35)'
    }));

    candleSeries.setData(candleData);
    volumeSeries.setData(volumeData);
    chart.timeScale().fitContent();

    // Re-project on visible logical & time range changes
    const onRangeChange = () => {
      requestAnimationFrame(() => updateOverlayRef.current());
    };

    chart.timeScale().subscribeVisibleLogicalRangeChange(onRangeChange);
    chart.timeScale().subscribeVisibleTimeRangeChange(onRangeChange);
    updateOverlayRef.current();

    const handleResize = () => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        });
        updateOverlayRef.current();
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [candles, chartTheme]);

  // Update drawings overlay whenever drawings state changes
  useEffect(() => {
    updateOverlay();
  }, [drawings, updateOverlay]);

  // Fullscreen resize handler
  useEffect(() => {
    const timer = setTimeout(() => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        });
        updateOverlay();
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [isFullscreen, updateOverlay]);

  // Global Keyboard shortcuts: Hierarchical Escape handling & Delete
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // 1. If currently drafting (e.g. 1st point clicked for box/trendline), cancel draft ONLY
        if (activeDrawingDraft) {
          setActiveDrawingDraft(null);
          return;
        }

        // 2. If a drawing tool is active, disarm tool back to pointer ONLY
        if (activeTool !== 'cursor') {
          setActiveTool('cursor');
          return;
        }

        // 3. If a drawing is selected, deselect it ONLY
        if (selectedDrawingId) {
          setSelectedDrawingId(null);
          return;
        }

        // 4. ONLY if completely idle, exit fullscreen
        if (isFullscreen) {
          setIsFullscreen(false);
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedDrawingId) {
          const target = e.target as HTMLElement;
          if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
          setDrawings((prev) => prev.filter((d) => d.id !== selectedDrawingId));
          setSelectedDrawingId(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, selectedDrawingId, activeDrawingDraft, activeTool]);

  // Window mouse/touch events for drag & drop handle adjustments
  useEffect(() => {
    if (!dragState) {
      if (chartRef.current) {
        chartRef.current.applyOptions({
          handleScroll: {
            mouseWheel: true,
            pressedMouseMove: true,
            horzTouchDrag: true,
            vertTouchDrag: isFullscreen
          },
          handleScale: {
            axisPressedMouseMove: true,
            mouseWheel: true,
            pinch: true
          }
        });
      }
      return;
    }

    // Freeze chart scrolling & scaling while dragging shapes/handles so touch doesn't move chart
    if (chartRef.current) {
      chartRef.current.applyOptions({
        handleScroll: false,
        handleScale: false
      });
    }

    const handleMove = (clientX: number, clientY: number) => {
      if (!containerRef.current || !chartRef.current || !candleSeriesRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const currentContainerX = clientX - rect.left;
      const currentContainerY = clientY - rect.top;

      const cs = candleSeriesRef.current;
      const ts = chartRef.current.timeScale();

      const currentPrice = cs.coordinateToPrice(currentContainerY);
      const currentLogical = ts.coordinateToLogical(currentContainerX);

      if (currentPrice === null || currentLogical === null) return;

      const {
        mode,
        drawingId,
        handleIndex,
        startPrice,
        startLogical,
        initialLogical1,
        initialLogical2,
        initialDrawing
      } = dragState;

      const currentTime = getTimeFromLogical(currentLogical);

      setDrawings((prev) =>
        prev.map((d) => {
          if (d.id !== drawingId) return d;

          if (mode === 'handle') {
            // Adjusting specific handle directly to current cursor price & time
            if (d.type === 'hline') {
              return {
                ...d,
                price1: Number(currentPrice.toFixed(4)),
                label: `Key Level: ${currentPrice.toFixed(2)}`
              };
            }
            if (d.type === 'box') {
              // Predictable corner assignment based on initial bounds:
              // Handle 0: Top-Left (minTime, maxPrice)
              // Handle 1: Top-Right (maxTime, maxPrice)
              // Handle 2: Bottom-Right (maxTime, minPrice)
              // Handle 3: Bottom-Left (minTime, minPrice)
              const minTime = Math.min(initialDrawing.time1, initialDrawing.time2 ?? initialDrawing.time1);
              const maxTime = Math.max(initialDrawing.time1, initialDrawing.time2 ?? initialDrawing.time1);
              const maxPrice = Math.max(initialDrawing.price1, initialDrawing.price2 ?? initialDrawing.price1);
              const minPrice = Math.min(initialDrawing.price1, initialDrawing.price2 ?? initialDrawing.price1);

              let t1 = minTime;
              let t2 = maxTime;
              let p1 = maxPrice;
              let p2 = minPrice;

              if (handleIndex === 0) {
                t1 = currentTime;
                p1 = Number(currentPrice.toFixed(4));
              } else if (handleIndex === 1) {
                t2 = currentTime;
                p1 = Number(currentPrice.toFixed(4));
              } else if (handleIndex === 2) {
                t2 = currentTime;
                p2 = Number(currentPrice.toFixed(4));
              } else if (handleIndex === 3) {
                t1 = currentTime;
                p2 = Number(currentPrice.toFixed(4));
              }
              return { ...d, price1: p1, price2: p2, time1: t1, time2: t2 };
            }
            if (d.type === 'trendline') {
              if (handleIndex === 0) {
                return { ...d, price1: Number(currentPrice.toFixed(4)), time1: currentTime };
              } else {
                return { ...d, price2: Number(currentPrice.toFixed(4)), time2: currentTime };
              }
            }
          } else if (mode === 'move') {
            // Translating entire drawing smoothly by delta price and delta bars
            const deltaPrice = currentPrice - startPrice;
            const deltaBars = Math.round(currentLogical - startLogical);

            const newLogical1 = initialLogical1 + deltaBars;
            const newTime1 = getTimeFromLogical(newLogical1);

            if (d.type === 'hline') {
              const updatedP = Number((initialDrawing.price1 + deltaPrice).toFixed(4));
              return { ...d, price1: updatedP, label: `Key Level: ${updatedP.toFixed(2)}` };
            }
            if (d.type === 'box' || d.type === 'trendline') {
              const newLogical2 = initialLogical2 !== undefined ? initialLogical2 + deltaBars : undefined;
              const newTime2 = newLogical2 !== undefined ? getTimeFromLogical(newLogical2) : undefined;

              return {
                ...d,
                price1: Number((initialDrawing.price1 + deltaPrice).toFixed(4)),
                price2: initialDrawing.price2 !== undefined ? Number((initialDrawing.price2 + deltaPrice).toFixed(4)) : undefined,
                time1: newTime1,
                time2: newTime2
              };
            }
            if (d.type === 'text') {
              return {
                ...d,
                price1: Number((initialDrawing.price1 + deltaPrice).toFixed(4)),
                time1: newTime1
              };
            }
          }
          return d;
        })
      );
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      handleMove(e.clientX, e.clientY);
    };

    const handleWindowTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        if (e.cancelable) e.preventDefault();
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleWindowEnd = () => {
      setDragState(null);
      if (chartRef.current) {
        chartRef.current.applyOptions({
          handleScroll: {
            mouseWheel: true,
            pressedMouseMove: true,
            horzTouchDrag: true,
            vertTouchDrag: isFullscreen
          },
          handleScale: {
            axisPressedMouseMove: true,
            mouseWheel: true,
            pinch: true
          }
        });
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowEnd);
    window.addEventListener('touchmove', handleWindowTouchMove, { passive: false });
    window.addEventListener('touchend', handleWindowEnd);
    window.addEventListener('touchcancel', handleWindowEnd);

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowEnd);
      window.removeEventListener('touchmove', handleWindowTouchMove);
      window.removeEventListener('touchend', handleWindowEnd);
      window.removeEventListener('touchcancel', handleWindowEnd);
    };
  }, [dragState, getTimeFromLogical, isFullscreen]);

  // Unified Drag Initiator for both Mouse and Touch
  const startDrag = (
    e: React.MouseEvent | React.TouchEvent,
    drawing: ChartDrawing,
    mode: 'move' | 'handle',
    handleIndex?: number
  ) => {
    if (activeTool !== 'cursor' || !containerRef.current || !chartRef.current || !candleSeriesRef.current) return;
    e.stopPropagation();

    let clientX: number;
    let clientY: number;

    if ('touches' in e) {
      if (e.touches.length === 0) return;
      if (e.cancelable) e.preventDefault();
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      e.preventDefault();
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const rect = containerRef.current.getBoundingClientRect();
    const containerX = clientX - rect.left;
    const containerY = clientY - rect.top;

    const cs = candleSeriesRef.current;
    const ts = chartRef.current.timeScale();

    const startPrice = cs.coordinateToPrice(containerY);
    const startLogical = ts.coordinateToLogical(containerX);

    if (startPrice === null || startLogical === null) return;

    const initialLogical1 = getLogicalFromTime(drawing.time1);
    const initialLogical2 = drawing.time2 !== undefined ? getLogicalFromTime(drawing.time2) : undefined;

    setSelectedDrawingId(drawing.id);
    setDragState({
      mode,
      drawingId: drawing.id,
      handleIndex,
      startPrice,
      startLogical,
      initialLogical1,
      initialLogical2,
      initialDrawing: { ...drawing }
    });
  };

  // Helper to place or draft a drawing point (shared by Mouse and Touch)
  const placeOrDraftPoint = (x: number, y: number, price: number, validTime: number) => {
    if (activeTool === 'hline') {
      const newDrawing: ChartDrawing = {
        id: `hline-${Date.now()}`,
        type: 'hline',
        color: activeColor,
        price1: Number(price.toFixed(4)),
        time1: validTime,
        label: `Key Level: ${price.toFixed(2)}`
      };
      setDrawings((prev) => [...prev, newDrawing]);
      setSelectedDrawingId(newDrawing.id);
      setActiveTool('cursor');
    } else if (activeTool === 'box' || activeTool === 'trendline') {
      if (!activeDrawingDraft) {
        // First point: start drafting
        setActiveDrawingDraft({
          type: activeTool,
          price1: Number(price.toFixed(4)),
          time1: validTime,
          x1: x,
          y1: y
        });
      } else {
        // Second point: finalize shape
        const newDrawing: ChartDrawing = {
          id: `${activeTool}-${Date.now()}`,
          type: activeTool,
          color: activeColor,
          fillOpacity: 0.18,
          price1: activeDrawingDraft.price1,
          price2: Number(price.toFixed(4)),
          time1: activeDrawingDraft.time1,
          time2: validTime,
          label: activeTool === 'box' ? 'FVG / Order Block' : 'Trendline'
        };
        setDrawings((prev) => [...prev, newDrawing]);
        setSelectedDrawingId(newDrawing.id);
        setActiveDrawingDraft(null);
        setActiveTool('cursor');
      }
    } else if (activeTool === 'text') {
      const textLabel = prompt('Enter annotation note:', 'Liquidity Swept');
      if (textLabel) {
        const newDrawing: ChartDrawing = {
          id: `text-${Date.now()}`,
          type: 'text',
          color: activeColor,
          price1: Number(price.toFixed(4)),
          time1: validTime,
          label: textLabel
        };
        setDrawings((prev) => [...prev, newDrawing]);
        setSelectedDrawingId(newDrawing.id);
      }
      setActiveTool('cursor');
    }
  };

  // Track cursor position for rubber-band previews
  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!containerRef.current || !chartRef.current || !candleSeriesRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const price = candleSeriesRef.current.coordinateToPrice(y);
    const validTime = getTimeFromX(x);

    if (price !== null) {
      setMousePos({ x, y, price, time: validTime });
    }
  };

  const handleSvgTouchMove = (e: React.TouchEvent<SVGSVGElement>) => {
    if (activeTool === 'cursor' || !containerRef.current || !chartRef.current || !candleSeriesRef.current) return;
    if (e.touches.length > 0) {
      if (e.cancelable) e.preventDefault();
      const rect = containerRef.current.getBoundingClientRect();
      const x = e.touches[0].clientX - rect.left;
      const y = e.touches[0].clientY - rect.top;

      const price = candleSeriesRef.current.coordinateToPrice(y);
      const validTime = getTimeFromX(x);

      if (price !== null) {
        setMousePos({ x, y, price, time: validTime });
      }
    }
  };

  // Click / Tap on SVG to place or draft drawings
  const handleSvgMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (activeTool === 'cursor' || !containerRef.current || !chartRef.current || !candleSeriesRef.current) {
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const price = candleSeriesRef.current.coordinateToPrice(y);
    const validTime = getTimeFromX(x);
    if (price === null) return;
    placeOrDraftPoint(x, y, price, validTime);
  };

  const handleSvgTouchStart = (e: React.TouchEvent<SVGSVGElement>) => {
    if (activeTool === 'cursor' || !containerRef.current || !chartRef.current || !candleSeriesRef.current) {
      return;
    }
    if (e.touches.length > 0) {
      if (e.cancelable) e.preventDefault();
      const rect = containerRef.current.getBoundingClientRect();
      const x = e.touches[0].clientX - rect.left;
      const y = e.touches[0].clientY - rect.top;
      const price = candleSeriesRef.current.coordinateToPrice(y);
      const validTime = getTimeFromX(x);
      if (price === null) return;
      placeOrDraftPoint(x, y, price, validTime);
    }
  };

  // Right-click on SVG to cancel active drafting without leaving fullscreen
  const handleSvgContextMenu = (e: React.MouseEvent<SVGSVGElement>) => {
    if (activeDrawingDraft || activeTool !== 'cursor') {
      e.preventDefault();
      setActiveDrawingDraft(null);
      setActiveTool('cursor');
    }
  };

  // High-Resolution Snapshot Engine with authentic branding
  const captureHighResSnapshot = () => {
    if (!chartRef.current || !containerRef.current) return null;
    try {
      const chartCanvas = chartRef.current.takeScreenshot();
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = chartCanvas.width;
      exportCanvas.height = chartCanvas.height;
      const ctx = exportCanvas.getContext('2d');
      if (!ctx) return null;

      // Draw chart
      ctx.drawImage(chartCanvas, 0, 0);

      // Watermark badge
      const isDark = chartTheme === 'dark';
      ctx.fillStyle = isDark ? 'rgba(19, 23, 34, 0.85)' : 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(16, exportCanvas.height - 42, 380, 28);
      ctx.fillStyle = '#089981';
      ctx.font = 'bold 12px Inter, system-ui, sans-serif';
      ctx.fillText(`TRADINGJOURNAL • ${symbol} • ${timeframe} • TRADINGVIEW ENGINE`, 26, exportCanvas.height - 24);

      const dataUrl = exportCanvas.toDataURL('image/png');
      return dataUrl;
    } catch (e) {
      console.error('Failed to capture snapshot', e);
      return null;
    }
  };

  const copySnapshot = async () => {
    const url = captureHighResSnapshot();
    if (!url) return;
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      navigator.clipboard.writeText(url);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    }
  };

  const selectedDrawing = drawings.find((d) => d.id === selectedDrawingId);
  const latestCandle = candles[candles.length - 1];
  const prevCandle = candles[candles.length - 2];
  const priceChange = latestCandle && prevCandle ? latestCandle.close - prevCandle.close : 0;
  const pctChange = prevCandle && prevCandle.close > 0 ? (priceChange / prevCandle.close) * 100 : 0;

  const isDark = chartTheme === 'dark';

  return (
    <div
      ref={outerWrapperRef}
      className={`flex flex-col transition-all duration-150 ${
        isFullscreen
          ? 'fixed inset-0 z-50 w-screen h-[100dvh] m-0 rounded-none border-none shadow-2xl overflow-hidden'
          : `rounded-2xl border shadow-2xl overflow-hidden ${className}`
      } ${
        isDark ? 'bg-[#131722] text-[#d1d4dc] border-[#2a2e39]' : 'bg-[#ffffff] text-[#131722] border-[#e0e3eb]'
      }`}
    >
      {/* Top Chart Toolbar: Symbol, Price & Primary Action Controls */}
      <div
        className={`flex items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-2.5 border-b select-none ${
          isDark ? 'bg-[#1e222d] border-[#2a2e39]' : 'bg-[#f0f3fa] border-[#e0e3eb]'
        }`}
      >
        {/* Left: Symbol & Live Quote */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <h2 className="text-base sm:text-lg font-bold tracking-wide truncate">{symbol}</h2>
            <span
              className={`text-xs px-2 py-0.5 rounded font-mono font-medium border shrink-0 ${
                isDark ? 'bg-[#131722] text-[#787b86] border-[#2a2e39]' : 'bg-[#ffffff] text-[#50535e] border-[#e0e3eb]'
              }`}
            >
              {timeframe}
            </span>
          </div>

          {latestCandle && (
            <div className="flex items-center gap-1.5 text-xs font-mono">
              <span className="font-bold text-xs sm:text-sm">
                {latestCandle.close.toFixed(symbol.includes('JPY') ? 2 : latestCandle.close > 100 ? 2 : 4)}
              </span>
              <span className={`font-semibold text-[11px] sm:text-xs ${priceChange >= 0 ? 'text-[#089981]' : 'text-[#f23645]'}`}>
                {priceChange >= 0 ? '+' : ''}
                {priceChange.toFixed(2)} ({pctChange >= 0 ? '+' : ''}
                {pctChange.toFixed(2)}%)
              </span>
            </div>
          )}
        </div>

        {/* Right: Refresh, Theme, Snapshot, Fullscreen */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Refresh Candles */}
          <button
            onClick={fetchCandles}
            className={`p-1.5 rounded-lg border transition ${
              isDark ? 'text-[#787b86] hover:text-white bg-[#131722] hover:bg-[#2a2e39] border-[#2a2e39]' : 'text-[#50535e] hover:text-black bg-[#ffffff] hover:bg-[#e0e3eb] border-[#e0e3eb]'
            }`}
            title="Refresh latest candles"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#089981]' : ''}`} />
          </button>

          {/* Theme Toggle (Dark / Light) */}
          <button
            onClick={toggleTheme}
            className={`flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-semibold rounded-lg border transition ${
              isDark ? 'bg-[#131722] text-[#d1d4dc] hover:text-white border-[#2a2e39] hover:bg-[#2a2e39]' : 'bg-[#ffffff] text-[#131722] hover:text-black border-[#e0e3eb] hover:bg-[#e0e3eb]'
            }`}
            title={`Switch to ${isDark ? 'Light' : 'Dark'} Theme`}
          >
            {isDark ? <Sun className="w-3.5 h-3.5 text-[#f6c344]" /> : <Moon className="w-3.5 h-3.5 text-[#2962ff]" />}
            <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          {/* Snapshot Button */}
          <button
            onClick={() => {
              const url = captureHighResSnapshot();
              if (url) {
                const a = document.createElement('a');
                a.href = url;
                a.download = `TradingView_${symbol}_${timeframe}_${Date.now()}.png`;
                a.click();
              }
            }}
            className="inline-flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-xs bg-[#089981] hover:bg-[#07806c] text-white font-semibold transition"
            title="Download PNG snapshot"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Snapshot</span>
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={() => setIsFullscreen((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition ${
              isFullscreen
                ? 'bg-[#2962ff] text-white border-[#2962ff] shadow-sm'
                : isDark
                ? 'bg-[#131722] text-[#d1d4dc] hover:text-white border-[#2a2e39] hover:bg-[#2a2e39]'
                : 'bg-[#ffffff] text-[#131722] hover:text-black border-[#e0e3eb] hover:bg-[#e0e3eb]'
            }`}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Maximize Chart to Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
            <span className="sm:hidden">{isFullscreen ? 'Exit' : 'Full'}</span>
          </button>
        </div>
      </div>

      {/* Timeframe Selector Strip (Horizontally Scrollable Ribbon) */}
      <div
        className={`flex items-center gap-1 overflow-x-auto px-3 sm:px-4 py-1 border-b text-xs select-none no-scrollbar ${
          isDark ? 'bg-[#131722] border-[#2a2e39]' : 'bg-[#ffffff] border-[#e0e3eb]'
        }`}
      >
        <span className="text-[11px] font-semibold text-[#787b86] uppercase tracking-wider mr-1 hidden sm:inline">
          Timeframe:
        </span>
        {['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'].map((tf) => (
          <button
            key={tf}
            onClick={() => onTimeframeChange(tf)}
            className={`px-3 py-1 rounded-md font-semibold transition-all shrink-0 ${
              timeframe === tf
                ? 'bg-[#2962ff] text-white shadow-xs'
                : isDark
                ? 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]/50'
                : 'text-[#50535e] hover:text-[#131722] hover:bg-[#e0e3eb]/50'
            }`}
          >
            {tf}
          </button>
        ))}
      </div>

      {/* Drawing Toolbar Sub-Header Strip (Horizontally Scrollable Ribbon) */}
      <div
        className={`flex items-center justify-between gap-2 px-3 sm:px-4 py-1.5 border-b text-xs select-none ${
          isDark ? 'bg-[#1e222d]/60 border-[#2a2e39]/80' : 'bg-[#f8f9fd] border-[#e0e3eb]'
        }`}
      >
        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 no-scrollbar">
          {/* Cursor tool */}
          <button
            onClick={() => {
              setActiveTool('cursor');
              setActiveDrawingDraft(null);
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition shrink-0 ${
              activeTool === 'cursor'
                ? isDark
                  ? 'bg-[#2a2e39] text-white border-[#787b86] font-semibold'
                  : 'bg-[#e0e3eb] text-black border-[#50535e] font-semibold'
                : 'text-[#787b86] border-transparent hover:bg-zinc-500/10'
            }`}
            title="Pointer / Adjust drawings"
          >
            <MousePointer className="w-3.5 h-3.5" />
            <span>Pointer</span>
          </button>

          {/* Horizontal Level Tool */}
          <button
            onClick={() => {
              setActiveTool('hline');
              setActiveDrawingDraft(null);
              setSelectedDrawingId(null);
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition shrink-0 ${
              activeTool === 'hline'
                ? 'bg-[#089981]/15 text-[#089981] border-[#089981] font-semibold shadow-xs'
                : 'text-[#787b86] border-transparent hover:bg-zinc-500/10'
            }`}
            title="Click chart to place Support/Resistance Level"
          >
            <Minus className="w-3.5 h-3.5" />
            <span>Key Level</span>
          </button>

          {/* Box / FVG Tool */}
          <button
            onClick={() => {
              setActiveTool('box');
              setActiveDrawingDraft(null);
              setSelectedDrawingId(null);
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition shrink-0 ${
              activeTool === 'box'
                ? 'bg-[#9c27b0]/15 text-[#9c27b0] border-[#9c27b0] font-semibold shadow-xs'
                : 'text-[#787b86] border-transparent hover:bg-zinc-500/10'
            }`}
            title="Click 2 points to draw Order Block / FVG Box"
          >
            <Square className="w-3.5 h-3.5" />
            <span>FVG / Box</span>
          </button>

          {/* Trendline Tool */}
          <button
            onClick={() => {
              setActiveTool('trendline');
              setActiveDrawingDraft(null);
              setSelectedDrawingId(null);
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition shrink-0 ${
              activeTool === 'trendline'
                ? 'bg-[#2962ff]/15 text-[#2962ff] border-[#2962ff] font-semibold shadow-xs'
                : 'text-[#787b86] border-transparent hover:bg-zinc-500/10'
            }`}
            title="Click 2 points to draw Trendline"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Trendline</span>
          </button>

          {/* Text Tool */}
          <button
            onClick={() => {
              setActiveTool('text');
              setActiveDrawingDraft(null);
              setSelectedDrawingId(null);
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition shrink-0 ${
              activeTool === 'text'
                ? 'bg-[#f6c344]/15 text-[#f6c344] border-[#f6c344] font-semibold shadow-xs'
                : 'text-[#787b86] border-transparent hover:bg-zinc-500/10'
            }`}
            title="Click to drop text note"
          >
            <Type className="w-3.5 h-3.5" />
            <span>Text</span>
          </button>

          {/* Authentic TV Color Palette */}
          <div
            className={`flex items-center gap-1.5 pl-2 border-l ml-1 shrink-0 ${
              isDark ? 'border-[#2a2e39]' : 'border-[#e0e3eb]'
            }`}
          >
            {COLOR_PRESETS.map((c) => (
              <button
                key={c.value}
                onClick={() => {
                  setActiveColor(c.value);
                  if (selectedDrawingId) {
                    setDrawings((prev) =>
                      prev.map((d) => (d.id === selectedDrawingId ? { ...d, color: c.value } : d))
                    );
                  }
                }}
                title={c.label}
                className={`w-4 h-4 rounded-full transition-transform shrink-0 ${
                  activeColor === c.value ? 'scale-125 ring-2 ring-white/60' : 'opacity-70 hover:opacity-100'
                }`}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>
        </div>

        {/* Clear Button & Status */}
        <div className="flex items-center gap-2 shrink-0">
          {activeDrawingDraft && (
            <span className="text-[11px] text-[#f6c344] animate-pulse font-medium hidden sm:inline">
              Click 2nd point to complete... (Esc to cancel)
            </span>
          )}

          {drawings.length > 0 && (
            <button
              onClick={() => {
                if (confirm('Clear all drawings on this symbol?')) {
                  setDrawings([]);
                  setSelectedDrawingId(null);
                  setActiveDrawingDraft(null);
                }
              }}
              className="text-[11px] text-[#f23645] hover:text-red-400 flex items-center gap-1 px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 shrink-0 font-medium"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear ({drawings.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Chart Canvas & SVG Interactive Overlay Container */}
      <div
        className={`relative w-full select-none ${
          isFullscreen ? 'flex-1 h-full min-h-0' : 'h-[460px] sm:h-[620px]'
        } ${isDark ? 'bg-[#131722]' : 'bg-[#ffffff]'}`}
      >
        {loading && (
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center backdrop-blur-xs z-20 ${
              isDark ? 'bg-[#131722]/80' : 'bg-[#ffffff]/80'
            }`}
          >
            <RefreshCw className="w-7 h-7 text-[#089981] animate-spin mb-2" />
            <span className="text-xs text-[#787b86]">Loading {symbol} {timeframe} Candlesticks...</span>
          </div>
        )}

        {/* Lightweight Charts Canvas Container */}
        <div ref={containerRef} className="w-full h-full" />

        {/* Interactive SVG Drawing Overlay */}
        <svg
          ref={svgRef}
          onMouseMove={handleSvgMouseMove}
          onMouseDown={handleSvgMouseDown}
          onTouchStart={handleSvgTouchStart}
          onTouchMove={handleSvgTouchMove}
          onContextMenu={handleSvgContextMenu}
          className="absolute inset-0 w-full h-full overflow-visible z-10"
          style={{
            pointerEvents: activeTool !== 'cursor' ? 'auto' : 'none',
            touchAction: activeTool !== 'cursor' ? 'none' : 'auto'
          }}
        >
          {/* Full-coverage background rect that captures all pointer events when a tool is selected */}
          <rect
            x={0}
            y={0}
            width="100%"
            height="100%"
            fill="transparent"
            style={{ pointerEvents: activeTool !== 'cursor' ? 'auto' : 'none' }}
            className={activeTool !== 'cursor' ? 'cursor-crosshair' : ''}
          />

          {/* 1. Live Rubber-Band Guide for Horizontal Line Drafting */}
          {activeTool === 'hline' && mousePos && (
            <g className="pointer-events-none">
              <line
                x1={0}
                y1={mousePos.y}
                x2="100%"
                y2={mousePos.y}
                stroke={activeColor}
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
              <rect
                x={8}
                y={mousePos.y - 10}
                width={120}
                height={20}
                rx={4}
                fill={isDark ? '#1e222d' : '#f0f3fa'}
                stroke={activeColor}
                strokeWidth={1}
              />
              <text
                x={14}
                y={mousePos.y + 4}
                fill={activeColor}
                fontSize={10}
                fontWeight="bold"
                fontFamily="Inter, system-ui, sans-serif"
              >
                Click to place: {mousePos.price.toFixed(2)}
              </text>
            </g>
          )}

          {/* 2. Live Rubber-Band Guide for Box / FVG Drafting */}
          {activeTool === 'box' && activeDrawingDraft && mousePos && (
            <g className="pointer-events-none">
              <rect
                x={Math.min(activeDrawingDraft.x1, mousePos.x)}
                y={Math.min(activeDrawingDraft.y1, mousePos.y)}
                width={Math.max(4, Math.abs(mousePos.x - activeDrawingDraft.x1))}
                height={Math.max(4, Math.abs(mousePos.y - activeDrawingDraft.y1))}
                fill={activeColor}
                fillOpacity={0.2}
                stroke={activeColor}
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            </g>
          )}

          {/* 3. Live Rubber-Band Guide for Trendline Drafting */}
          {activeTool === 'trendline' && activeDrawingDraft && mousePos && (
            <g className="pointer-events-none">
              <line
                x1={activeDrawingDraft.x1}
                y1={activeDrawingDraft.y1}
                x2={mousePos.x}
                y2={mousePos.y}
                stroke={activeColor}
                strokeWidth={2}
                strokeDasharray="5 3"
              />
              <circle cx={activeDrawingDraft.x1} cy={activeDrawingDraft.y1} r={3.5} fill={activeColor} />
              <circle cx={mousePos.x} cy={mousePos.y} r={3.5} fill={activeColor} />
            </g>
          )}

          {/* 4. Render All Projected User Drawings */}
          {projectedDrawings.map((d) => {
            const isSelected = d.id === selectedDrawingId;

            // HORIZONTAL KEY LEVEL
            if (d.type === 'hline' && d.y1 !== null) {
              return (
                <g
                  key={d.id}
                  style={{ pointerEvents: 'auto', touchAction: 'none' }}
                  className="cursor-pointer group"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeTool === 'cursor') setSelectedDrawingId(d.id);
                  }}
                  onMouseDown={(e) => startDrag(e, d, 'move')}
                  onTouchStart={(e) => startDrag(e, d, 'move')}
                >
                  {/* Invisible wide hit area for easy grabbing (36px width for fingertips) */}
                  <line
                    x1={0}
                    y1={d.y1}
                    x2="100%"
                    y2={d.y1}
                    stroke="transparent"
                    strokeWidth={36}
                    style={{ touchAction: 'none' }}
                  />

                  {/* Visual Line */}
                  <line
                    x1={0}
                    y1={d.y1}
                    x2="100%"
                    y2={d.y1}
                    stroke={d.color}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                    strokeDasharray={isSelected ? undefined : '4 3'}
                  />

                  {/* Left Label Badge */}
                  <rect
                    x={8}
                    y={d.y1 - 10}
                    width={110}
                    height={20}
                    rx={4}
                    fill={isDark ? '#1e222d' : '#f0f3fa'}
                    stroke={d.color}
                    strokeWidth={isSelected ? 2 : 1}
                    onMouseDown={(e) => startDrag(e, d, 'move')}
                    onTouchStart={(e) => startDrag(e, d, 'move')}
                  />
                  <text
                    x={14}
                    y={d.y1 + 4}
                    fill={d.color}
                    fontSize={10}
                    fontWeight="bold"
                    fontFamily="Inter, system-ui, sans-serif"
                    className="pointer-events-none"
                  >
                    {d.label || d.price1}
                  </text>

                  {/* Right Scale Price Tag */}
                  <rect
                    x={d.chartWidth - 68}
                    y={d.y1 - 9}
                    width={60}
                    height={18}
                    rx={3}
                    fill={d.color}
                  />
                  <text
                    x={d.chartWidth - 38}
                    y={d.y1 + 3.5}
                    fill="#ffffff"
                    fontSize={10}
                    fontWeight="bold"
                    textAnchor="middle"
                    fontFamily="monospace"
                  >
                    {d.price1.toFixed(2)}
                  </text>

                  {/* Selected Handles with Generous Touch Targets */}
                  {isSelected && (
                    <>
                      {/* Left Handle Touch Target & Visual */}
                      <circle
                        cx={24}
                        cy={d.y1}
                        r={18}
                        fill="transparent"
                        style={{ pointerEvents: 'auto', touchAction: 'none' }}
                        onMouseDown={(e) => startDrag(e, d, 'move')}
                        onTouchStart={(e) => startDrag(e, d, 'move')}
                      />
                      <circle cx={24} cy={d.y1} r={5} fill="#ffffff" stroke={d.color} strokeWidth={2} className="pointer-events-none" />

                      {/* Right Handle Touch Target & Visual */}
                      <circle
                        cx={d.chartWidth - 80}
                        cy={d.y1}
                        r={18}
                        fill="transparent"
                        style={{ pointerEvents: 'auto', touchAction: 'none' }}
                        onMouseDown={(e) => startDrag(e, d, 'move')}
                        onTouchStart={(e) => startDrag(e, d, 'move')}
                      />
                      <circle cx={d.chartWidth - 80} cy={d.y1} r={5} fill="#ffffff" stroke={d.color} strokeWidth={2} className="pointer-events-none" />
                    </>
                  )}
                </g>
              );
            }

            // ORDER BLOCK / FVG BOX
            if (d.type === 'box' && d.y1 !== null && d.y2 !== null && d.x1 !== null && d.x2 !== null) {
              const minX = Math.min(d.x1, d.x2);
              const maxX = Math.max(d.x1, d.x2);
              const minY = Math.min(d.y1, d.y2);
              const maxY = Math.max(d.y1, d.y2);
              const width = Math.max(8, maxX - minX);
              const height = Math.max(6, maxY - minY);

              return (
                <g
                  key={d.id}
                  style={{ pointerEvents: 'auto', touchAction: 'none' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeTool === 'cursor') setSelectedDrawingId(d.id);
                  }}
                >
                  {/* Fill & Border with Move handler */}
                  <rect
                    x={minX}
                    y={minY}
                    width={width}
                    height={height}
                    rx={3}
                    fill={d.color}
                    fillOpacity={d.fillOpacity || 0.18}
                    stroke={d.color}
                    strokeWidth={isSelected ? 2 : 1.5}
                    className="cursor-move"
                    style={{ touchAction: 'none' }}
                    onMouseDown={(e) => startDrag(e, d, 'move')}
                    onTouchStart={(e) => startDrag(e, d, 'move')}
                  />

                  {/* Box Label */}
                  <text
                    x={minX + 6}
                    y={minY + 14}
                    fill={d.color}
                    fontSize={10}
                    fontWeight="bold"
                    fontFamily="Inter, system-ui, sans-serif"
                    className="pointer-events-none"
                  >
                    {d.label || 'FVG / OB'}
                  </text>

                  {/* 4 Corner Control Handles (When Selected) with 36px Touch Hit Targets */}
                  {isSelected && (
                    <>
                      {/* Top-Left Handle (Index 0) */}
                      <circle
                        cx={minX}
                        cy={minY}
                        r={18}
                        fill="transparent"
                        style={{ pointerEvents: 'auto', touchAction: 'none' }}
                        onMouseDown={(e) => startDrag(e, d, 'handle', 0)}
                        onTouchStart={(e) => startDrag(e, d, 'handle', 0)}
                      />
                      <circle
                        cx={minX}
                        cy={minY}
                        r={5}
                        fill="#ffffff"
                        stroke={d.color}
                        strokeWidth={2}
                        className="cursor-nwse-resize pointer-events-none"
                      />

                      {/* Top-Right Handle (Index 1) */}
                      <circle
                        cx={maxX}
                        cy={minY}
                        r={18}
                        fill="transparent"
                        style={{ pointerEvents: 'auto', touchAction: 'none' }}
                        onMouseDown={(e) => startDrag(e, d, 'handle', 1)}
                        onTouchStart={(e) => startDrag(e, d, 'handle', 1)}
                      />
                      <circle
                        cx={maxX}
                        cy={minY}
                        r={5}
                        fill="#ffffff"
                        stroke={d.color}
                        strokeWidth={2}
                        className="cursor-nesw-resize pointer-events-none"
                      />

                      {/* Bottom-Right Handle (Index 2) */}
                      <circle
                        cx={maxX}
                        cy={maxY}
                        r={18}
                        fill="transparent"
                        style={{ pointerEvents: 'auto', touchAction: 'none' }}
                        onMouseDown={(e) => startDrag(e, d, 'handle', 2)}
                        onTouchStart={(e) => startDrag(e, d, 'handle', 2)}
                      />
                      <circle
                        cx={maxX}
                        cy={maxY}
                        r={5}
                        fill="#ffffff"
                        stroke={d.color}
                        strokeWidth={2}
                        className="cursor-nwse-resize pointer-events-none"
                      />

                      {/* Bottom-Left Handle (Index 3) */}
                      <circle
                        cx={minX}
                        cy={maxY}
                        r={18}
                        fill="transparent"
                        style={{ pointerEvents: 'auto', touchAction: 'none' }}
                        onMouseDown={(e) => startDrag(e, d, 'handle', 3)}
                        onTouchStart={(e) => startDrag(e, d, 'handle', 3)}
                      />
                      <circle
                        cx={minX}
                        cy={maxY}
                        r={5}
                        fill="#ffffff"
                        stroke={d.color}
                        strokeWidth={2}
                        className="cursor-nesw-resize pointer-events-none"
                      />
                    </>
                  )}
                </g>
              );
            }

            // TRENDLINE
            if (d.type === 'trendline' && d.y1 !== null && d.y2 !== null && d.x1 !== null && d.x2 !== null) {
              return (
                <g
                  key={d.id}
                  style={{ pointerEvents: 'auto', touchAction: 'none' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeTool === 'cursor') setSelectedDrawingId(d.id);
                  }}
                >
                  {/* Invisible wide hit area (36px width for mobile fingertips) */}
                  <line
                    x1={d.x1}
                    y1={d.y1}
                    x2={d.x2}
                    y2={d.y2}
                    stroke="transparent"
                    strokeWidth={36}
                    className="cursor-move"
                    style={{ touchAction: 'none' }}
                    onMouseDown={(e) => startDrag(e, d, 'move')}
                    onTouchStart={(e) => startDrag(e, d, 'move')}
                  />

                  {/* Visible Line */}
                  <line
                    x1={d.x1}
                    y1={d.y1}
                    x2={d.x2}
                    y2={d.y2}
                    stroke={d.color}
                    strokeWidth={isSelected ? 3 : 2}
                    className="pointer-events-none"
                  />

                  {/* End Point Handle 0 with 40px Touch Hit Area */}
                  <circle
                    cx={d.x1}
                    cy={d.y1}
                    r={20}
                    fill="transparent"
                    style={{ pointerEvents: 'auto', touchAction: 'none' }}
                    onMouseDown={(e) => startDrag(e, d, 'handle', 0)}
                    onTouchStart={(e) => startDrag(e, d, 'handle', 0)}
                  />
                  <circle
                    cx={d.x1}
                    cy={d.y1}
                    r={isSelected ? 6 : 4}
                    fill={isSelected ? '#ffffff' : d.color}
                    stroke={d.color}
                    strokeWidth={2}
                    className="pointer-events-none"
                  />

                  {/* End Point Handle 1 with 40px Touch Hit Area */}
                  <circle
                    cx={d.x2}
                    cy={d.y2}
                    r={20}
                    fill="transparent"
                    style={{ pointerEvents: 'auto', touchAction: 'none' }}
                    onMouseDown={(e) => startDrag(e, d, 'handle', 1)}
                    onTouchStart={(e) => startDrag(e, d, 'handle', 1)}
                  />
                  <circle
                    cx={d.x2}
                    cy={d.y2}
                    r={isSelected ? 6 : 4}
                    fill={isSelected ? '#ffffff' : d.color}
                    stroke={d.color}
                    strokeWidth={2}
                    className="pointer-events-none"
                  />
                </g>
              );
            }

            // TEXT ANNOTATION
            if (d.type === 'text' && d.y1 !== null && d.x1 !== null) {
              return (
                <g
                  key={d.id}
                  style={{ pointerEvents: 'auto', touchAction: 'none' }}
                  className="cursor-move"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeTool === 'cursor') setSelectedDrawingId(d.id);
                  }}
                  onMouseDown={(e) => startDrag(e, d, 'move')}
                  onTouchStart={(e) => startDrag(e, d, 'move')}
                >
                  <circle cx={d.x1} cy={d.y1} r={5} fill={d.color} />
                  <rect
                    x={d.x1 + 6}
                    y={d.y1 - 10}
                    width={(d.label?.length || 8) * 7 + 14}
                    height={22}
                    rx={4}
                    fill={isDark ? '#1e222d' : '#f0f3fa'}
                    stroke={d.color}
                    strokeWidth={isSelected ? 2 : 1}
                  />
                  <text
                    x={d.x1 + 12}
                    y={d.y1 + 5}
                    fill={d.color}
                    fontSize={11}
                    fontWeight="bold"
                    fontFamily="Inter, system-ui, sans-serif"
                    className="pointer-events-none"
                  >
                    {d.label}
                  </text>
                </g>
              );
            }

            return null;
          })}
        </svg>

        {/* Floating Quick Action Bar for Selected Drawing (Mobile Responsive Banner) */}
        {selectedDrawing && (
          <div
            className={`absolute top-2 left-2 right-2 sm:left-auto sm:right-4 z-20 flex items-center justify-between sm:justify-start gap-1.5 px-3 py-1.5 rounded-xl border shadow-xl backdrop-blur-md overflow-x-auto no-scrollbar animate-in fade-in zoom-in-95 duration-100 ${
              isDark ? 'bg-[#1e222d]/95 border-[#2a2e39]' : 'bg-[#f0f3fa]/95 border-[#e0e3eb]'
            }`}
          >
            <span className="text-[11px] font-bold text-[#787b86] uppercase mr-1 shrink-0">
              {selectedDrawing.type}
            </span>

            {/* Quick Color Picker */}
            <div className="flex items-center gap-1 shrink-0">
              {COLOR_PRESETS.slice(0, 6).map((c) => (
                <button
                  key={c.value}
                  onClick={() => {
                    setDrawings((prev) =>
                      prev.map((d) => (d.id === selectedDrawing.id ? { ...d, color: c.value } : d))
                    );
                  }}
                  className={`w-4 h-4 rounded-full transition-transform shrink-0 ${
                    selectedDrawing.color === c.value ? 'scale-125 ring-2 ring-white/70' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>

            {/* Opacity toggle for boxes */}
            {selectedDrawing.type === 'box' && (
              <button
                onClick={() => {
                  const current = selectedDrawing.fillOpacity || 0.18;
                  const nextOpacity = current < 0.2 ? 0.35 : current < 0.4 ? 0.55 : 0.18;
                  setDrawings((prev) =>
                    prev.map((d) => (d.id === selectedDrawing.id ? { ...d, fillOpacity: nextOpacity } : d))
                  );
                }}
                className={`text-[10px] px-1.5 py-0.5 rounded border font-mono font-bold shrink-0 ${
                  isDark ? 'bg-[#131722] border-[#2a2e39] text-[#787b86]' : 'bg-[#ffffff] border-[#e0e3eb] text-[#50535e]'
                }`}
                title="Cycle fill opacity"
              >
                {Math.round((selectedDrawing.fillOpacity || 0.18) * 100)}%
              </button>
            )}

            {/* Duplicate Button */}
            <button
              onClick={() => {
                const clone: ChartDrawing = {
                  ...selectedDrawing,
                  id: `${selectedDrawing.type}-${Date.now()}`,
                  price1: Number((selectedDrawing.price1 * 1.002).toFixed(4)),
                  price2: selectedDrawing.price2 ? Number((selectedDrawing.price2 * 1.002).toFixed(4)) : undefined
                };
                setDrawings((prev) => [...prev, clone]);
                setSelectedDrawingId(clone.id);
              }}
              className={`p-1 rounded transition shrink-0 ${
                isDark ? 'hover:bg-[#2a2e39] text-[#787b86] hover:text-white' : 'hover:bg-[#e0e3eb] text-[#50535e] hover:text-black'
              }`}
              title="Duplicate drawing"
            >
              <CopyPlus className="w-3.5 h-3.5" />
            </button>

            {/* Delete Button */}
            <button
              onClick={() => {
                setDrawings((prev) => prev.filter((d) => d.id !== selectedDrawing.id));
                setSelectedDrawingId(null);
              }}
              className="p-1 rounded text-[#f23645] hover:bg-rose-500/10 transition shrink-0"
              title="Delete drawing (Del)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Authentic Bottom Watermark Badge - Hidden on mobile screens to preserve chart view */}
        <div
          className={`hidden sm:flex absolute bottom-3 left-4 pointer-events-none items-center gap-2 text-[11px] px-3 py-1.5 rounded-lg border backdrop-blur-xs select-none ${
            isDark ? 'bg-[#131722]/85 text-[#787b86] border-[#2a2e39]' : 'bg-[#ffffff]/85 text-[#50535e] border-[#e0e3eb]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#089981]" />
          <span>TradingView Studio</span>
          <span>•</span>
          <span>Cross-Timeframe Synchronized</span>
          <span>•</span>
          <span className="font-mono">{candles.length} Bars</span>
        </div>
      </div>
    </div>
  );
}
