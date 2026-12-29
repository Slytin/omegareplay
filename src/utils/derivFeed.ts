export interface DerivCandle {
  time: number; // Unix timestamp in seconds (UTC)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface DerivSymbolItem {
  id: string;
  label: string;
  category: 'CFD' | 'Synthetic';
  derivSymbol: string;
}

export const REPLAY_INSTRUMENTS: DerivSymbolItem[] = [
  // CFDs (Forex, Metals, Indices, Crypto)
  { id: 'XAUUSD', label: 'XAUUSD', category: 'CFD', derivSymbol: 'frxXAUUSD' },
  { id: 'EURUSD', label: 'EURUSD', category: 'CFD', derivSymbol: 'frxEURUSD' },
  { id: 'GBPUSD', label: 'GBPUSD', category: 'CFD', derivSymbol: 'frxGBPUSD' },
  { id: 'USDJPY', label: 'USDJPY', category: 'CFD', derivSymbol: 'frxUSDJPY' },
  { id: 'US30', label: 'US30', category: 'CFD', derivSymbol: 'OTC_DJI' },
  { id: 'NAS100', label: 'NAS100', category: 'CFD', derivSymbol: 'OTC_NDX' },
  { id: 'BTCUSD', label: 'BTCUSD', category: 'CFD', derivSymbol: 'cryBTCUSD' },
  // Deriv Synthetics (Volatility, Crash/Boom, Jump, Step)
  { id: 'V75', label: 'Vol 75', category: 'Synthetic', derivSymbol: 'R_75' },
  { id: 'V100', label: 'Vol 100', category: 'Synthetic', derivSymbol: 'R_100' },
  { id: '1HZ75V', label: 'Vol 75 (1s)', category: 'Synthetic', derivSymbol: '1HZ75V' },
  { id: '1HZ100V', label: 'Vol 100 (1s)', category: 'Synthetic', derivSymbol: '1HZ100V' },
  { id: 'BOOM1000', label: 'Boom 1000', category: 'Synthetic', derivSymbol: 'BOOM1000' },
  { id: 'CRASH1000', label: 'Crash 1000', category: 'Synthetic', derivSymbol: 'CRASH1000' },
  { id: 'STEP', label: 'Step Index', category: 'Synthetic', derivSymbol: 'stpRNG' },
];

const TF_GRANULARITY: Record<string, number> = {
  M1: 60,
  M2: 120,
  M3: 180,
  M5: 300,
  M10: 600,
  M15: 900,
  M30: 1800,
  H1: 3600,
  H2: 7200,
  H4: 14400,
  H8: 28800,
  D1: 86400,
};

export function getDerivGranularity(timeframe: string): number {
  return TF_GRANULARITY[timeframe.toUpperCase()] || 1800;
}

/**
 * Maps any MT5 CFD or Deriv Synthetic symbol name to Deriv's official `active_symbols` code.
 */
export function mapToDerivSymbol(rawSymbol: string): string {
  const s = rawSymbol.trim();
  const upper = s.toUpperCase();
  const compact = upper.replace(/[^A-Z0-9_]/g, '');

  // Already a native Deriv code
  if (
    /^R_(10|25|50|75|100)$/.test(upper) ||
    /^1HZ(10|15|25|30|50|75|90|100|150|200|250|300)V$/.test(upper) ||
    /^(BOOM|CRASH)(300N|500|600|900|1000)$/.test(upper) ||
    /^JD(10|25|50|75|100)$/.test(upper) ||
    /^OTC_/.test(upper) ||
    /^frx[A-Z]{6}$/i.test(s) ||
    /^cry[A-Z]{6}$/i.test(s)
  ) {
    if (upper.startsWith('FRX')) return `frx${upper.slice(3)}`;
    if (upper.startsWith('CRY')) return `cry${upper.slice(3)}`;
    return upper;
  }

  if (s === 'stpRNG' || compact.includes('STEP')) {
    return 'stpRNG';
  }

  // 1. Deriv Synthetics: Volatility (1s) Indices
  const vol1sMatch = upper.match(/VOLATILITY\s*(\d+)\s*\(1S\)|V(\d+)[\s_]*1S|1HZ(\d+)V/);
  if (vol1sMatch) {
    const num = vol1sMatch[1] || vol1sMatch[2] || vol1sMatch[3];
    return `1HZ${num}V`;
  }

  // 2. Deriv Synthetics: Standard Volatility Indices (10, 25, 50, 75, 100)
  const volMatch = upper.match(/VOLATILITY\s*(100|75|50|25|10)\b|^V(100|75|50|25|10)$|^VOL(100|75|50|25|10)$/);
  if (volMatch) {
    const num = volMatch[1] || volMatch[2] || volMatch[3];
    return `R_${num}`;
  }

  // 3. Deriv Synthetics: Boom & Crash
  const boomMatch = upper.match(/BOOM\s*(300|500|600|900|1000)/);
  if (boomMatch) {
    const num = boomMatch[1];
    return num === '300' ? 'BOOM300N' : `BOOM${num}`;
  }
  const crashMatch = upper.match(/CRASH\s*(300|500|600|900|1000)/);
  if (crashMatch) {
    const num = crashMatch[1];
    return num === '300' ? 'CRASH300N' : `CRASH${num}`;
  }

  // 4. Deriv Synthetics: Jump Indices
  const jumpMatch = upper.match(/JUMP\s*(100|75|50|25|10)|^JD(100|75|50|25|10)$/);
  if (jumpMatch) {
    const num = jumpMatch[1] || jumpMatch[2];
    return `JD${num}`;
  }

  // 5. Deriv Synthetics: Range Break & Daily Reset
  if (upper.includes('RANGE BREAK 100') || compact === 'RB100') return 'RB_100';
  if (upper.includes('RANGE BREAK 200') || compact === 'RB200') return 'RB_200';
  if (upper.includes('BULL MARKET') || compact === 'RDBULL') return 'RDBULL';
  if (upper.includes('BEAR MARKET') || compact === 'RDBEAR') return 'RDBEAR';

  // 6. CFDs: Metals & Commodities
  if (upper.includes('XAU') || upper.includes('GOLD')) return 'frxXAUUSD';
  if (upper.includes('XAG') || upper.includes('SILVER')) return 'frxXAGUSD';
  if (upper.includes('XPT') || upper.includes('PLATINUM')) return 'frxXPTUSD';
  if (upper.includes('XPD') || upper.includes('PALLADIUM')) return 'frxXPDUSD';
  if (upper.includes('WTI') || upper.includes('USOIL') || upper.includes('BRENT') || upper.includes('XTI')) {
    return 'frxBROUSD';
  }

  // 7. CFDs: Crypto
  if (upper.includes('BTC') || upper.includes('BITCOIN')) return 'cryBTCUSD';
  if (upper.includes('ETH') || upper.includes('ETHEREUM')) return 'cryETHUSD';

  // 8. CFDs: Global Stock Indices
  if (upper.includes('US30') || upper.includes('DJI') || upper.includes('WS30') || upper.includes('DJ30') || upper.includes('DOW')) {
    return 'OTC_DJI';
  }
  if (upper.includes('NAS') || upper.includes('NDX') || upper.includes('USTEC') || upper.includes('US100')) {
    return 'OTC_NDX';
  }
  if (upper.includes('SPX') || upper.includes('US500') || upper.includes('SP500')) {
    return 'OTC_SPC';
  }
  if (upper.includes('UK100') || upper.includes('FTSE')) return 'OTC_FTSE';
  if (upper.includes('GER40') || upper.includes('DE40') || upper.includes('DAX') || upper.includes('GER30')) {
    return 'OTC_GDAXI';
  }
  if (upper.includes('JP225') || upper.includes('JPN225') || upper.includes('NIKKEI')) return 'OTC_N225';
  if (upper.includes('AUS200')) return 'OTC_AS51';
  if (upper.includes('FRA40')) return 'OTC_FCHI';
  if (upper.includes('EU50') || upper.includes('EUSTX')) return 'OTC_SX5E';

  // 9. CFDs: Forex 6-character currency pairs (strip broker suffixes like .pro, .raw, m, i)
  const fxMatch = upper.match(/^([A-Z]{6})/);
  if (fxMatch) {
    return `frx${fxMatch[1]}`;
  }

  return `frxEURUSD`;
}

// In-memory rate-limit protection cache
interface CacheEntry {
  candles: DerivCandle[];
  derivSymbol: string;
  expiresAt: number;
}

const derivCandleCache = new Map<string, CacheEntry>();

export interface FetchDerivCandlesParams {
  symbol: string;
  timeframe: string;
  count?: number;
  startEpoch?: number;
  endEpoch?: number;
}

export interface FetchDerivCandlesResult {
  candles: DerivCandle[];
  derivSymbol: string;
  cached: boolean;
}

/**
 * Resolves Deriv's active public market-data WebSocket URL.
 * Defaults to `wss://api.derivws.com/trading/v1/options/ws/public` (replacing the retired
 * `ws.derivws.com/websockets/v3` host), with optional `NEXT_PUBLIC_DERIV_WS_URL` override.
 */
export function getDerivPublicWsUrl(appId?: string): string {
  if (process.env.NEXT_PUBLIC_DERIV_WS_URL) {
    return process.env.NEXT_PUBLIC_DERIV_WS_URL;
  }
  if (process.env.NEXT_PUBLIC_DERIV_WS_HOST) {
    const resolvedAppId = appId || process.env.NEXT_PUBLIC_DERIV_APP_ID || '1089';
    return `wss://${process.env.NEXT_PUBLIC_DERIV_WS_HOST}/websockets/v3?app_id=${encodeURIComponent(
      resolvedAppId
    )}`;
  }
  return 'wss://api.derivws.com/trading/v1/options/ws/public';
}

/**
 * Fetches OHLC candles from Deriv's live WebSocket API
 * with automatic caching to avoid rate-limiting.
 */
export async function fetchDerivCandles({
  symbol,
  timeframe,
  count = 300,
  startEpoch,
  endEpoch,
}: FetchDerivCandlesParams): Promise<FetchDerivCandlesResult | null> {
  const derivSymbol = mapToDerivSymbol(symbol);
  const granularity = getDerivGranularity(timeframe);
  const appId = process.env.NEXT_PUBLIC_DERIV_APP_ID || '1089';

  const nowSec = Math.floor(Date.now() / 1000);
  // Support explicit endEpoch (e.g., anchored replay window or historical trade window)
  const useHistoricalWindow =
    typeof endEpoch === 'number' &&
    endEpoch > 0 &&
    endEpoch < nowSec - 30;

  const clampedEnd = useHistoricalWindow ? Math.min(endEpoch!, nowSec) : undefined;
  const cacheKey = `${derivSymbol}_${granularity}_${count}_${
    useHistoricalWindow ? `${Math.floor(clampedEnd! / granularity)}` : 'latest'
  }`;

  const cached = derivCandleCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      candles: cached.candles.map((c) => ({ ...c })),
      derivSymbol: cached.derivSymbol,
      cached: true,
    };
  }

  if (typeof WebSocket === 'undefined') {
    return null;
  }

  const wsUrl = getDerivPublicWsUrl(appId);

  return new Promise<FetchDerivCandlesResult | null>((resolve) => {
    let settled = false;
    const finish = (val: FetchDerivCandlesResult | null, sock?: WebSocket) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        // 0 = CONNECTING, 1 = OPEN across Browser, Node.js, and Cloudflare Workers
        if (sock && (sock.readyState === 1 || sock.readyState === 0)) {
          sock.close(1000, 'done');
        }
      } catch {
        // ignore close errors
      }
      resolve(val);
    };

    let ws: WebSocket;
    const timer = setTimeout(() => {
      finish(null, ws);
    }, 4500);

    try {
      ws = new WebSocket(wsUrl);
    } catch {
      finish(null);
      return;
    }

    let retriedLatest = false;

    ws.onopen = () => {
      // Deriv's ticks_history returns `count` candles ending at `end` when `start` is omitted
      const payload: Record<string, unknown> = {
        ticks_history: derivSymbol,
        adjust_start_time: 1,
        count: Math.min(Math.max(count, 40), 1000),
        end: useHistoricalWindow && clampedEnd ? String(clampedEnd) : 'latest',
        granularity,
        style: 'candles',
      };

      try {
        ws.send(JSON.stringify(payload));
      } catch {
        finish(null, ws);
      }
    };

    ws.onmessage = (event) => {
      try {
        const raw = typeof event.data === 'string' ? event.data : String(event.data);
        const msg = JSON.parse(raw);

        if (msg.error || !Array.isArray(msg.candles) || msg.candles.length === 0) {
          if (useHistoricalWindow && !retriedLatest && ws.readyState === 1) {
            retriedLatest = true;
            ws.send(
              JSON.stringify({
                ticks_history: derivSymbol,
                adjust_start_time: 1,
                count: Math.min(Math.max(count, 40), 1000),
                end: 'latest',
                granularity,
                style: 'candles',
              })
            );
            return;
          }
          finish(null, ws);
          return;
        }

        const candles: DerivCandle[] = msg.candles
          .map((c: { epoch: number; open: number | string; high: number | string; low: number | string; close: number | string }) => {
            const open = Number(c.open);
            const high = Number(c.high);
            const low = Number(c.low);
            const close = Number(c.close);
            const range = Math.abs(high - low);
            const pseudoVol = Math.max(50, Math.round(120 + (range / Math.max(open * 0.0005, 0.00001)) * 80));
            return {
              time: Number(c.epoch),
              open,
              high,
              low,
              close,
              volume: pseudoVol,
            };
          })
          .sort((a: DerivCandle, b: DerivCandle) => a.time - b.time);

        // Cache for 60s (live/latest) or 5 mins (historical range)
        const ttlMs = useHistoricalWindow ? 5 * 60 * 1000 : 60 * 1000;
        derivCandleCache.set(cacheKey, {
          candles,
          derivSymbol,
          expiresAt: Date.now() + ttlMs,
        });

        finish(
          {
            candles: candles.map((c) => ({ ...c })),
            derivSymbol,
            cached: false,
          },
          ws
        );
      } catch {
        finish(null, ws);
      }
    };

    ws.onerror = () => {
      finish(null, ws);
    };

    ws.onclose = () => {
      if (!settled) {
        finish(null);
      }
    };
  });
}

export type DerivStreamStatus =
  | 'disconnected'
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'market_closed'
  | 'error';

export interface SubscribeDerivCandlesParams {
  symbol: string;
  timeframe: string;
  count?: number;
  appId?: string;
  onHistory: (candles: DerivCandle[], derivSymbol: string) => void;
  onTick: (candle: DerivCandle, derivSymbol: string) => void;
  onStatusChange?: (status: DerivStreamStatus, detail?: string) => void;
}

function computePseudoVolume(open: number, high: number, low: number): number {
  const range = Math.abs(high - low);
  return Math.max(50, Math.round(120 + (range / Math.max(open * 0.0005, 0.00001)) * 80));
}

/**
 * Subscribes directly from the browser (or runtime with global WebSocket) to Deriv's
 * real-time OHLC candle stream (`subscribe: 1`), with 25s heartbeat pings, market-closed
 * graceful fallback, and exponential-backoff auto-reconnect.
 *
 * Returns an `unsubscribe()` cleanup function.
 */
export function subscribeDerivCandles({
  symbol,
  timeframe,
  count = 600,
  appId,
  onHistory,
  onTick,
  onStatusChange,
}: SubscribeDerivCandlesParams): () => void {
  if (typeof WebSocket === 'undefined') {
    onStatusChange?.('error', 'WebSocket unavailable in current environment');
    return () => {};
  }

  const derivSymbol = mapToDerivSymbol(symbol);
  const granularity = getDerivGranularity(timeframe);
  const wsUrl = getDerivPublicWsUrl(appId);

  let disposed = false;
  let ws: WebSocket | null = null;
  let subscriptionId: string | null = null;
  let pingInterval: ReturnType<typeof setInterval> | null = null;
  let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  let reconnectAttempt = 0;
  let marketClosedFallback = false;

  const clearTimers = () => {
    if (pingInterval) {
      clearInterval(pingInterval);
      pingInterval = null;
    }
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
  };

  const connect = () => {
    if (disposed) return;
    onStatusChange?.(reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

    try {
      ws = new WebSocket(wsUrl);
    } catch (err) {
      onStatusChange?.('error', err instanceof Error ? err.message : 'Failed to open WebSocket');
      return;
    }

    ws.onopen = () => {
      if (disposed || !ws) return;
      reconnectAttempt = 0;

      // 25s keepalive ping so Deriv does not close idle browser tabs
      if (pingInterval) clearInterval(pingInterval);
      pingInterval = setInterval(() => {
        try {
          if (ws && ws.readyState === 1) {
            ws.send(JSON.stringify({ ping: 1 }));
          }
        } catch {
          // ignore
        }
      }, 25000);

      try {
        ws.send(
          JSON.stringify({
            ticks_history: derivSymbol,
            adjust_start_time: 1,
            count: Math.min(Math.max(count, 40), 1000),
            end: 'latest',
            granularity,
            style: 'candles',
            subscribe: 1,
          })
        );
      } catch {
        onStatusChange?.('error', 'Failed to send subscription request');
      }
    };

    ws.onmessage = (event) => {
      if (disposed) return;
      try {
        const raw = typeof event.data === 'string' ? event.data : String(event.data);
        const msg = JSON.parse(raw);

        if (msg.msg_type === 'ping' || msg.ping) {
          return;
        }

        if (msg.error) {
          const code = String(msg.error.code || '');
          const errMsg = String(msg.error.message || 'Deriv stream error');
          // Weekend / market-closed fallback: fetch latest historical bars without subscribe
          if (
            !marketClosedFallback &&
            (code === 'MarketIsClosed' || errMsg.toLowerCase().includes('market is presently closed'))
          ) {
            marketClosedFallback = true;
            if (ws && ws.readyState === 1) {
              ws.send(
                JSON.stringify({
                  ticks_history: derivSymbol,
                  adjust_start_time: 1,
                  count: Math.min(Math.max(count, 40), 1000),
                  end: 'latest',
                  granularity,
                  style: 'candles',
                })
              );
            }
            onStatusChange?.('market_closed', errMsg);
            return;
          }
          onStatusChange?.('error', errMsg);
          return;
        }

        if (msg.subscription?.id) {
          subscriptionId = String(msg.subscription.id);
        }

        // 1. Initial historical candle batch
        if (Array.isArray(msg.candles) && msg.candles.length > 0) {
          const byTime = new Map<number, DerivCandle>();
          for (const c of msg.candles) {
            const time = Number(c.epoch);
            const open = Number(c.open);
            const high = Number(c.high);
            const low = Number(c.low);
            const close = Number(c.close);
            byTime.set(time, {
              time,
              open,
              high,
              low,
              close,
              volume: computePseudoVolume(open, high, low),
            });
          }
          const sorted = Array.from(byTime.values()).sort((a, b) => a.time - b.time);
          onHistory(sorted, derivSymbol);
          onStatusChange?.(marketClosedFallback ? 'market_closed' : 'live');
          return;
        }

        // 2. Real-time streaming OHLC tick update
        if (msg.ohlc) {
          if (msg.ohlc.id) {
            subscriptionId = String(msg.ohlc.id);
          }
          const rawOpenTime = Number(msg.ohlc.open_time);
          const time =
            rawOpenTime > 0
              ? rawOpenTime
              : Math.floor(Number(msg.ohlc.epoch) / granularity) * granularity;
          const open = Number(msg.ohlc.open);
          const high = Number(msg.ohlc.high);
          const low = Number(msg.ohlc.low);
          const close = Number(msg.ohlc.close);

          onStatusChange?.('live');
          onTick(
            {
              time,
              open,
              high,
              low,
              close,
              volume: computePseudoVolume(open, high, low),
            },
            derivSymbol
          );
        }
      } catch {
        // ignore malformed frame
      }
    };

    ws.onerror = () => {
      if (disposed) return;
      // onclose handles reconnect scheduling
    };

    ws.onclose = () => {
      clearTimers();
      if (disposed || marketClosedFallback) return;
      const delayMs = Math.min(8000, 1500 * Math.pow(2, reconnectAttempt));
      reconnectAttempt += 1;
      onStatusChange?.('reconnecting');
      reconnectTimeout = setTimeout(() => {
        connect();
      }, delayMs);
    };
  };

  connect();

  return () => {
    disposed = true;
    clearTimers();
    try {
      if (ws) {
        if (ws.readyState === 1 && subscriptionId) {
          ws.send(JSON.stringify({ forget: subscriptionId }));
        }
        if (ws.readyState === 1 || ws.readyState === 0) {
          ws.close(1000, 'unsubscribe');
        }
      }
    } catch {
      // ignore cleanup errors
    }
    ws = null;
  };
}
