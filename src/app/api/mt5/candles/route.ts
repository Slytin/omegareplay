import { NextRequest, NextResponse } from 'next/server';
import { fetchDerivCandles } from '@/utils/derivFeed';

interface Candle {
  time: number; // Unix timestamp in seconds (UTC)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// Generates high-fidelity realistic candles matching trade parameters and timeframe
function generateRealisticM30Candles(
  symbol: string,
  openTimeStr: string,
  closeTimeStr: string,
  openPrice: number,
  closePrice: number,
  tradeType: string,
  barInterval: number = 1800
): Candle[] {
  const openDate = new Date(openTimeStr);
  const closeDate = new Date(closeTimeStr);

  const openTs = Math.floor(openDate.getTime() / 1000);
  const closeTs = Math.floor(closeDate.getTime() / 1000);

  const openBarTime = Math.floor(openTs / barInterval) * barInterval;
  const closeBarTime = Math.max(openBarTime, Math.floor(closeTs / barInterval) * barInterval);

  // Align timestamps to timeframe intervals
  const startTs = openBarTime - 18 * barInterval;
  const endTs = Math.max(
    closeBarTime + 14 * barInterval,
    startTs + 32 * barInterval
  );

  const candles: Candle[] = [];
  const totalBars = Math.floor((endTs - startTs) / barInterval);

  // Symbol volatility scaling
  let pipSize = 0.0001;
  if (symbol.includes('JPY')) pipSize = 0.01;
  else if (symbol.includes('XAU') || symbol.includes('GOLD')) pipSize = 0.1;
  else if (symbol.includes('30') || symbol.includes('100') || symbol.includes('500') || symbol.includes('NAS')) pipSize = 1.0;
  else if (symbol.includes('BTC') || symbol.includes('ETH')) pipSize = 10.0;

  const volatility = Math.abs(closePrice - openPrice) * 0.15 || pipSize * 15;

  let currentPrice = openPrice - (tradeType === 'BUY' ? volatility * 3 : -volatility * 3);

  // Pseudo-random deterministic generator using trade coordinates
  let seed = openPrice * 1000 + closePrice * 100 + openTs % 10000;
  const pseudoRand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  for (let i = 0; i <= totalBars; i++) {
    const barTime = startTs + i * barInterval;
    let target = currentPrice;

    if (barTime < openBarTime) {
      // Approach openPrice progressively
      const progress = (barTime - startTs) / Math.max(barInterval, openBarTime - startTs);
      target = currentPrice + (openPrice - currentPrice) * progress + (pseudoRand() - 0.48) * volatility;
    } else if (barTime >= openBarTime && barTime <= closeBarTime) {
      // Trade active: traverse from openPrice to closePrice
      const tradeDuration = Math.max(closeBarTime - openBarTime, barInterval);
      const progress = Math.min(1, Math.max(0, (barTime - openBarTime) / tradeDuration));
      const trend = openPrice + (closePrice - openPrice) * progress;
      const noise = (pseudoRand() - 0.5) * volatility * 0.5;
      target = trend + noise;
    } else {
      // Post-trade continuation
      const drift = (pseudoRand() - 0.5) * volatility * 0.8;
      target = currentPrice + drift;
    }

    const decimals = pipSize < 0.001 ? 5 : pipSize < 0.1 ? 3 : 2;
    let open = Number(currentPrice.toFixed(decimals));
    let close = Number(target.toFixed(decimals));

    // Pin exact trade open and close on the containing bars
    if (barTime === openBarTime && openBarTime === closeBarTime) {
      open = openPrice;
      close = closePrice;
    } else if (barTime === openBarTime) {
      open = openPrice;
    } else if (barTime === closeBarTime) {
      close = closePrice;
    }

    let maxVal = Math.max(open, close);
    let minVal = Math.min(open, close);
    if (barTime === openBarTime) {
      maxVal = Math.max(maxVal, openPrice);
      minVal = Math.min(minVal, openPrice);
    }
    if (barTime === closeBarTime) {
      maxVal = Math.max(maxVal, closePrice);
      minVal = Math.min(minVal, closePrice);
    }

    const upperWick = Math.max(pipSize * 1.5, pseudoRand() * volatility * 0.8);
    const lowerWick = Math.max(pipSize * 1.5, pseudoRand() * volatility * 0.8);

    const high = Math.max(maxVal, Number((maxVal + upperWick).toFixed(decimals)));
    const low = Math.min(minVal, Number((Math.max(0.00001, minVal - lowerWick)).toFixed(decimals)));
    const volume = Math.floor(100 + pseudoRand() * 900);

    candles.push({
      time: barTime,
      open,
      high,
      low,
      close,
      volume
    });

    currentPrice = close;
  }

  return candles;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const symbol = (searchParams.get('symbol') || 'EURUSD').toUpperCase();
  const timeframe = (searchParams.get('timeframe') || 'M30').toUpperCase();
  const count = parseInt(searchParams.get('count') || '300', 10);
  const openTime = searchParams.get('openTime');
  const closeTime = searchParams.get('closeTime');
  const openPrice = parseFloat(searchParams.get('openPrice') || '0');
  const closePrice = parseFloat(searchParams.get('closePrice') || '0');
  const type = (searchParams.get('type') || 'BUY').toUpperCase();
  const anchorTime = parseInt(searchParams.get('anchorTime') || '0', 10);
  const toTime = parseInt(searchParams.get('toTime') || '0', 10);

  // Determine timeframe seconds interval
  const tfIntervals: Record<string, number> = {
    M1: 60,
    M5: 300,
    M15: 900,
    M30: 1800,
    H1: 3600,
    H4: 14400,
    D1: 86400,
  };
  const interval = tfIntervals[timeframe] || 1800;

  // =========================================================================
  // TIER 1 (PRIMARY): DERIV LIVE BROKER WEBSOCKET FEED (CFDs & Synthetics)
  // =========================================================================
  try {
    let startEpoch: number | undefined;
    let endEpoch: number | undefined;
    const nowSec = Math.floor(Date.now() / 1000);

    if (openTime && closeTime) {
      const openTs = Math.floor(new Date(openTime).getTime() / 1000);
      const closeTs = Math.floor(new Date(closeTime).getTime() / 1000);
      startEpoch = openTs - Math.max(24 * 3600, 36 * interval);
      endEpoch = closeTs + Math.max(24 * 3600, 24 * interval);
    } else if (anchorTime > 0) {
      // Ensure ~120 bars of lookback before anchorTime and ~680 bars forward toward toTime
      const lookbackBars = 120;
      const forwardBars = Math.max(200, count - lookbackBars);
      const desiredEnd =
        toTime > anchorTime
          ? Math.min(toTime + 12 * interval, anchorTime + forwardBars * interval)
          : anchorTime + Math.floor(count * 0.45) * interval;
      endEpoch = Math.min(nowSec, desiredEnd);
    }

    const derivResult = await fetchDerivCandles({
      symbol,
      timeframe,
      count: openTime && closeTime ? Math.max(count, 240) : count,
      startEpoch,
      endEpoch,
    });

    if (derivResult && derivResult.candles.length > 0) {
      const derivCandles: Candle[] = derivResult.candles.map((c) => ({ ...c }));

      if (openTime && closeTime && openPrice > 0 && closePrice > 0) {
        const openTs = Math.floor(new Date(openTime).getTime() / 1000);
        const closeTs = Math.floor(new Date(closeTime).getTime() / 1000);
        const openBarTime = Math.floor(openTs / interval) * interval;
        const closeBarTime = Math.max(openBarTime, Math.floor(closeTs / interval) * interval);
        const tradeBarsSpan = Math.max(0, Math.round((closeBarTime - openBarTime) / interval));

        // Check if Deriv returned candles covering openTs directly
        let openIdx = 0;
        for (let i = 0; i < derivCandles.length; i++) {
          if (derivCandles[i].time <= openTs) openIdx = i;
          else break;
        }
        const matchedBar = derivCandles[openIdx];
        const timeAligned = matchedBar && Math.abs(openTs - matchedBar.time) <= interval * 3;

        if (!timeAligned) {
          // Use a shared H4-aligned reference timestamp so M5, M15, M30, H1, and H4 shift by the exact same offset
          const lastBarTime = derivCandles[derivCandles.length - 1].time;
          const latestH4 = Math.floor(lastBarTime / 14400) * 14400;
          const sharedRefEpoch = latestH4 - 6 * 14400; // 24h before latest H4 boundary
          const tradeH4Anchor = Math.floor(openTs / 14400) * 14400;
          const sharedTimeShift = tradeH4Anchor - sharedRefEpoch;

          for (let i = 0; i < derivCandles.length; i++) {
            derivCandles[i].time += sharedTimeShift;
          }

          openIdx = 0;
          for (let i = 0; i < derivCandles.length; i++) {
            if (derivCandles[i].time <= openTs) openIdx = i;
            else break;
          }
        }

        let closeIdx = Math.min(derivCandles.length - 1, openIdx + tradeBarsSpan);
        for (let i = openIdx; i < derivCandles.length; i++) {
          if (derivCandles[i].time <= closeTs) closeIdx = i;
          else break;
        }

        // Align cross-broker basis offset if needed and ensure wicks encompass entry/exit
        const refOpenBar = derivCandles[openIdx];
        if (refOpenBar) {
          const priceDiffRatio = Math.abs(refOpenBar.open - openPrice) / Math.max(openPrice, 0.0001);
          const decimals = symbol.includes('JPY')
            ? 3
            : openPrice < 20 && !symbol.includes('XAU')
            ? 5
            : 2;

          if (priceDiffRatio > 0.0015 && priceDiffRatio < 0.25) {
            const delta = openPrice - refOpenBar.open;
            for (let i = 0; i < derivCandles.length; i++) {
              derivCandles[i].open = Number((derivCandles[i].open + delta).toFixed(decimals));
              derivCandles[i].high = Number((derivCandles[i].high + delta).toFixed(decimals));
              derivCandles[i].low = Number((derivCandles[i].low + delta).toFixed(decimals));
              derivCandles[i].close = Number((derivCandles[i].close + delta).toFixed(decimals));
            }
          }

          // Guarantee entry & exit bars touch exact execution prices
          const ob = derivCandles[openIdx];
          const cb = derivCandles[closeIdx];
          if (ob && priceDiffRatio < 0.25) {
            ob.high = Math.max(ob.high, openPrice);
            ob.low = Math.min(ob.low, openPrice);
          }
          if (cb && priceDiffRatio < 0.25) {
            cb.high = Math.max(cb.high, closePrice);
            cb.low = Math.min(cb.low, closePrice);
          }
        }
      }

      return NextResponse.json({
        success: true,
        source: 'deriv',
        derivSymbol: derivResult.derivSymbol,
        symbol,
        timeframe,
        candles: derivCandles,
      });
    }
  } catch {
    // Deriv WebSocket unavailable -> proceed to Tier 2 (Local MT5)
  }

  // =========================================================================
  // TIER 2 (SECONDARY): LOCAL MT5 PYTHON BACKEND
  // =========================================================================
  try {
    const backendUrl = new URL('http://127.0.0.1:8000/api/mt5/candles');
    backendUrl.searchParams.set('symbol', symbol);
    backendUrl.searchParams.set('timeframe', timeframe);
    backendUrl.searchParams.set('count', count.toString());

    if (openTime && closeTime) {
      // Fetch timeframe-proportional buffer around trade
      const bufferBeforeMs = Math.max(24 * 3600, 36 * interval) * 1000;
      const bufferAfterMs = Math.max(24 * 3600, 24 * interval) * 1000;
      const fromDt = new Date(new Date(openTime).getTime() - bufferBeforeMs).toISOString();
      const toDt = new Date(new Date(closeTime).getTime() + bufferAfterMs).toISOString();
      backendUrl.searchParams.set('from_time', fromDt);
      backendUrl.searchParams.set('to_time', toDt);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const res = await fetch(backendUrl.toString(), {
      signal: controller.signal,
      cache: 'no-store'
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data.candles && data.candles.length > 0) {
        const mt5Candles: Candle[] = data.candles;
        let validForTrade = true;

        if (openTime && closeTime && openPrice > 0 && closePrice > 0) {
          const openTs = Math.floor(new Date(openTime).getTime() / 1000);
          const closeTs = Math.floor(new Date(closeTime).getTime() / 1000);

          let openIdx = 0;
          for (let i = 0; i < mt5Candles.length; i++) {
            if (mt5Candles[i].time <= openTs) openIdx = i;
            else break;
          }
          let closeIdx = openIdx;
          for (let i = openIdx; i < mt5Candles.length; i++) {
            if (mt5Candles[i].time <= closeTs) closeIdx = i;
            else break;
          }

          const openBar = mt5Candles[openIdx];
          const closeBar = mt5Candles[closeIdx];
          const priceDiffRatio = openBar
            ? Math.abs(openBar.open - openPrice) / Math.max(openPrice, 0.0001)
            : 1;
          const timeDiffSec = openBar ? Math.abs(openTs - openBar.time) : Infinity;

          // Verify MT5 candles match this trade's price regime & timestamp window
          if (!openBar || !closeBar || priceDiffRatio > 0.05 || timeDiffSec > interval * 6) {
            validForTrade = false;
          } else {
            // Ensure candle wicks encompass Ask/Bid execution prices
            openBar.high = Math.max(openBar.high, openPrice);
            openBar.low = Math.min(openBar.low, openPrice);
            closeBar.high = Math.max(closeBar.high, closePrice);
            closeBar.low = Math.min(closeBar.low, closePrice);
          }
        }

        if (validForTrade) {
          return NextResponse.json({
            success: true,
            source: 'mt5',
            symbol: data.symbol || symbol,
            timeframe,
            candles: mt5Candles
          });
        }
      }
    }
  } catch {
    // Backend offline or timeout -> smoothly fallback to realistic candle generator
  }

  // Standalone Market Analysis: If no specific trade open/close is specified, generate continuous market history
  if (!openTime || !closeTime) {
    let basePrice = 1.0850;
    let pipSize = 0.0001;
    let volatility = 0.0008;

    if (symbol.includes('XAU') || symbol.includes('GOLD')) {
      basePrice = 2655.40;
      pipSize = 0.1;
      volatility = 1.8;
    } else if (symbol.includes('NDX') || symbol.includes('100') || symbol.includes('NAS')) {
      basePrice = 20380.50;
      pipSize = 1.0;
      volatility = 18.0;
    } else if (symbol.includes('30') || symbol.includes('DOW') || symbol.includes('US30')) {
      basePrice = 43250.00;
      pipSize = 1.0;
      volatility = 35.0;
    } else if (symbol.includes('500') || symbol.includes('SPX')) {
      basePrice = 5860.00;
      pipSize = 0.5;
      volatility = 5.0;
    } else if (symbol.includes('BTC')) {
      basePrice = 68420.00;
      pipSize = 10.0;
      volatility = 250.0;
    } else if (symbol.includes('JPY')) {
      basePrice = 152.40;
      pipSize = 0.01;
      volatility = 0.15;
    } else if (symbol.includes('GBP')) {
      basePrice = 1.2985;
      pipSize = 0.0001;
      volatility = 0.0010;
    }

    const nowTs = Math.floor(Date.now() / 1000);
    const startTs = Math.floor(nowTs / interval) * interval - count * interval;
    const standaloneCandles: Candle[] = [];
    let current = basePrice;
    let seed = symbol.split('').reduce((acc, char) => acc + char.charCodeAt(0), 1000);

    const pseudo = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (let i = 0; i < count; i++) {
      const barTime = startTs + i * interval;
      const change = (pseudo() - 0.495) * volatility * 1.5;
      const open = Number(current.toFixed(symbol.includes('JPY') ? 2 : basePrice > 100 ? 2 : 5));
      const close = Number((open + change).toFixed(symbol.includes('JPY') ? 2 : basePrice > 100 ? 2 : 5));
      const maxVal = Math.max(open, close);
      const minVal = Math.min(open, close);
      const upper = pseudo() * volatility * 0.8;
      const lower = pseudo() * volatility * 0.8;
      const high = Number((maxVal + upper).toFixed(symbol.includes('JPY') ? 2 : basePrice > 100 ? 2 : 5));
      const low = Number(Math.max(0.001, minVal - lower).toFixed(symbol.includes('JPY') ? 2 : basePrice > 100 ? 2 : 5));
      const volume = Math.floor(200 + pseudo() * 1800);

      standaloneCandles.push({
        time: barTime,
        open,
        high,
        low,
        close,
        volume
      });
      current = close;
    }

    return NextResponse.json({
      success: true,
      source: 'synthetic-standalone',
      symbol,
      timeframe,
      candles: standaloneCandles
    });
  }

  // Fallback to high-fidelity trade-bound candles
  const now = new Date();
  const fallbackOpenTime = openTime || new Date(now.getTime() - 4 * 3600 * 1000).toISOString();
  const fallbackCloseTime = closeTime || new Date(now.getTime() - 1 * 3600 * 1000).toISOString();
  const fallbackOpenPrice = openPrice || (symbol.includes('XAU') ? 2650.00 : 1.0850);
  const fallbackClosePrice = closePrice || (fallbackOpenPrice + (type === 'BUY' ? 0.0030 : -0.0030));

  const candles = generateRealisticM30Candles(
    symbol,
    fallbackOpenTime,
    fallbackCloseTime,
    fallbackOpenPrice,
    fallbackClosePrice,
    type,
    interval
  );

  return NextResponse.json({
    success: true,
    source: 'synthetic-m30',
    symbol,
    timeframe,
    candles
  });
}
