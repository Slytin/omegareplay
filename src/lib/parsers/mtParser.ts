import { MetaTraderTrade, TradingSession, TradeType } from '@/types/trade';

// Auto-detect trading session based on trade open time (UTC)
export function detectTradingSession(date: Date): TradingSession {
  const hour = date.getUTCHours();
  if (hour >= 0 && hour < 7) {
    return 'Asian';
  } else if (hour >= 7 && hour < 12) {
    return 'London';
  } else if (hour >= 12 && hour < 16) {
    return 'Overlap'; // London & New York overlap
  } else if (hour >= 16 && hour < 21) {
    return 'New York';
  } else {
    return 'Asian';
  }
}

// Calculate pips gained/lost based on asset class
export function calculatePips(
  symbol: string,
  type: TradeType,
  openPrice: number,
  closePrice: number
): number {
  const sym = symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let diff = type === 'BUY' ? closePrice - openPrice : openPrice - closePrice;

  // JPY pairs (e.g. USDJPY, GBPJPY, EURJPY)
  if (sym.includes('JPY')) {
    return Math.round((diff / 0.01) * 10) / 10;
  }
  // Gold (XAUUSD)
  if (sym.includes('XAU') || sym.includes('GOLD')) {
    return Math.round((diff / 0.1) * 10) / 10;
  }
  // US Indices (US30, NAS100, NDX100, SPX500, GER40)
  if (
    sym.includes('30') ||
    sym.includes('100') ||
    sym.includes('500') ||
    sym.includes('NAS') ||
    sym.includes('NDX') ||
    sym.includes('DOW') ||
    sym.includes('DAX') ||
    sym.includes('GER')
  ) {
    return Math.round(diff * 10) / 10;
  }
  // Crypto (BTCUSD, ETHUSD)
  if (sym.includes('BTC') || sym.includes('ETH')) {
    return Math.round(diff * 10) / 10;
  }
  // Standard Forex (EURUSD, GBPUSD, AUDUSD, USDCAD, etc.)
  return Math.round((diff / 0.0001) * 10) / 10;
}

export function parseDateString(str: string): string {
  if (!str) return new Date().toISOString();
  // Normalize "2026.09.07 10:50:29" -> "2026-09-07T10:50:29Z"
  const formatted = str.trim().replace(/\./g, '-').replace(' ', 'T') + (str.includes('Z') ? '' : 'Z');
  const d = new Date(formatted);
  if (!isNaN(d.getTime())) {
    return d.toISOString();
  }
  // Fallback direct parse
  const d2 = new Date(str.trim());
  return !isNaN(d2.getTime()) ? d2.toISOString() : new Date().toISOString();
}

export interface ParsedStatementResult {
  trades: MetaTraderTrade[];
  accountNumber?: string;
  server?: string;
  company?: string;
}

/**
 * Universal HTML Parser for MetaTrader 4 and MetaTrader 5 statements.
 * Handles both MT5 "Positions" / "Deals" reports and MT4 "Closed Transactions" detailed statements.
 */
export function parseHTMLStatement(htmlContent: string): ParsedStatementResult {
  const trades: MetaTraderTrade[] = [];
  
  // Strip null bytes (from UTF-16 conversions) and normalize spaces
  const cleanHtml = htmlContent.replace(/\0/g, '').replace(/\r?\n|\r/g, ' ');

  // Extract Account metadata from header if available
  let accountNumber: string | undefined;
  let server: string | undefined;
  let company: string | undefined;

  const accMatch = cleanHtml.match(/Account:<\/th>\s*<th[^>]*><b>([^<]+)<\/b>/i) ||
                   cleanHtml.match(/A\/C No:\s*<\/b>\s*([0-9]+)/i);
  if (accMatch) {
    const rawAcc = accMatch[1].replace(/&nbsp;/g, ' ').trim();
    const numMatch = rawAcc.match(/([0-9]{5,})/);
    accountNumber = numMatch ? numMatch[1] : rawAcc;

    if (rawAcc.includes(',')) {
      const parts = rawAcc.split(',');
      if (parts.length >= 2) {
        server = parts[1].replace(/[\(\)]/g, '').trim();
      }
    }
  }

  const compMatch = cleanHtml.match(/Company:<\/th>\s*<th[^>]*><b>([^<]+)<\/b>/i);
  if (compMatch) {
    company = compMatch[1].replace(/&nbsp;/g, ' ').trim();
  }

  // Extract all rows between <tr> and </tr>
  const rowRegex = /<tr[^>]*>(.*?)<\/tr>/gi;
  let rowMatch;
  let inPositions = false;

  while ((rowMatch = rowRegex.exec(cleanHtml)) !== null) {
    const rowContent = rowMatch[1];
    
    // Check for section starts (MT5 "Positions" or MT4 "Closed Transactions")
    if (
      /<b>\s*Positions\s*<\/b>/i.test(rowContent) ||
      /Positions/i.test(rowContent) && rowContent.includes('Time') ||
      rowContent.includes('Closed Transactions:')
    ) {
      inPositions = true;
      continue;
    }

    // Stop if we hit subsequent sections
    if (
      inPositions &&
      (/<b>\s*(Orders|Deals|Working Orders|Summary|Open Trades)\s*<\/b>/i.test(rowContent) ||
        rowContent.includes('Open Trades:') ||
        rowContent.includes('Summary:') ||
        rowContent.includes('Working Orders:') ||
        rowContent.includes('A/C No:'))
    ) {
      inPositions = false;
      break;
    }

    if (!inPositions) continue;

    // Extract all table cells, ignoring hidden spacer cells (common in MT5 HTML)
    const cellRegex = /<td([^>]*)>(.*?)<\/td>/gi;
    const cells: string[] = [];
    let cellMatch;
    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const attr = cellMatch[1];
      if (attr.includes('hidden')) continue; // Skip hidden spacer cell
      cells.push(cellMatch[2].replace(/<[^>]+>/g, '').trim());
    }

    if (cells.length < 10) continue;

    // Check MT5 format: [0]=OpenTime, [1]=Position/Ticket, [2]=Symbol, [3]=Type ('buy', 'sell'), [4]=Lots...
    if (cells[3]?.toLowerCase() === 'buy' || cells[3]?.toLowerCase() === 'sell') {
      const rawType = cells[3].toLowerCase();
      const type: TradeType = rawType === 'buy' ? 'BUY' : 'SELL';
      const ticket = cells[1];
      const symbol = cells[2].toUpperCase();
      const lots = parseFloat(cells[4]) || 0;
      const openPrice = parseFloat(cells[5].replace(/\s/g, '')) || 0;
      const stopLoss = parseFloat(cells[6].replace(/\s/g, '')) || undefined;
      const takeProfit = parseFloat(cells[7].replace(/\s/g, '')) || undefined;
      const openTime = parseDateString(cells[0]);
      const closeTime = parseDateString(cells[8]);
      const closePrice = parseFloat(cells[9].replace(/\s/g, '')) || 0;
      const commission = parseFloat(cells[10].replace(/\s/g, '')) || 0;
      const swap = parseFloat(cells[11].replace(/\s/g, '')) || 0;
      const grossProfit = parseFloat(cells[cells.length - 1].replace(/\s/g, '')) || 0;
      const netProfit = Math.round((grossProfit + commission + swap) * 100) / 100;

      const openDate = new Date(openTime);
      const session = detectTradingSession(isNaN(openDate.getTime()) ? new Date() : openDate);
      const pips = calculatePips(symbol, type, openPrice, closePrice);

      trades.push({
        id: `mt5-${ticket}`,
        ticket,
        accountNumber,
        symbol,
        type,
        lots,
        openTime,
        closeTime,
        openPrice,
        closePrice,
        stopLoss: stopLoss && stopLoss > 0 ? stopLoss : undefined,
        takeProfit: takeProfit && takeProfit > 0 ? takeProfit : undefined,
        commission,
        swap,
        grossProfit,
        netProfit,
        pips,
        session,
        mistakes: [],
        followedRules: true,
      });
    }
    // Check MT4 format: [0]=Ticket, [1]=OpenTime, [2]=Type ('buy', 'sell'), [3]=Lots, [4]=Symbol...
    else if (cells[2]?.toLowerCase() === 'buy' || cells[2]?.toLowerCase() === 'sell') {
      const rawType = cells[2].toLowerCase();
      const type: TradeType = rawType === 'buy' ? 'BUY' : 'SELL';
      const ticket = cells[0];
      const symbol = cells[4].toUpperCase();
      const lots = parseFloat(cells[3]) || 0;
      const openPrice = parseFloat(cells[5].replace(/\s/g, '')) || 0;
      const stopLoss = parseFloat(cells[6].replace(/\s/g, '')) || undefined;
      const takeProfit = parseFloat(cells[7].replace(/\s/g, '')) || undefined;
      const openTime = parseDateString(cells[1]);
      const closeTime = parseDateString(cells[8]);
      const closePrice = parseFloat(cells[9].replace(/\s/g, '')) || 0;
      const commission = parseFloat(cells[10].replace(/\s/g, '')) || 0;
      const swap = parseFloat(cells[12]?.replace(/\s/g, '') || '0') || 0;
      const grossProfit = parseFloat(cells[cells.length - 1].replace(/\s/g, '')) || 0;
      const netProfit = Math.round((grossProfit + commission + swap) * 100) / 100;

      const openDate = new Date(openTime);
      const session = detectTradingSession(isNaN(openDate.getTime()) ? new Date() : openDate);
      const pips = calculatePips(symbol, type, openPrice, closePrice);

      trades.push({
        id: `mt4-${ticket}`,
        ticket,
        accountNumber,
        symbol,
        type,
        lots,
        openTime,
        closeTime,
        openPrice,
        closePrice,
        stopLoss: stopLoss && stopLoss > 0 ? stopLoss : undefined,
        takeProfit: takeProfit && takeProfit > 0 ? takeProfit : undefined,
        commission,
        swap,
        grossProfit,
        netProfit,
        pips,
        session,
        mistakes: [],
        followedRules: true,
      });
    }
  }

  return {
    trades,
    accountNumber,
    server,
    company
  };
}

/**
 * Universal CSV Parser for MT4 and MT5 CSV exports.
 * Auto-detects delimiters (comma, tab, semicolon) and dynamic header offsets.
 */
export function parseCSVStatement(csvText: string): ParsedStatementResult {
  const clean = csvText.replace(/\0/g, '');
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { trades: [] };

  // Detect delimiter
  let delimiter = ',';
  const firstLines = lines.slice(0, 5).join('\n');
  if (firstLines.split('\t').length > firstLines.split(',').length) {
    delimiter = '\t';
  } else if (firstLines.split(';').length > firstLines.split(',').length) {
    delimiter = ';';
  }

  // Find header line
  let headerIndex = -1;
  let headers: string[] = [];

  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const cols = lines[i].toLowerCase().split(delimiter).map(c => c.trim().replace(/['"]/g, ''));
    const hasSymbol = cols.some(c => c.includes('symbol') || c.includes('item'));
    const hasType = cols.some(c => c.includes('type') || c.includes('action') || c.includes('direction'));
    const hasPrice = cols.some(c => c.includes('price') || c.includes('profit'));

    if (hasSymbol && (hasType || hasPrice)) {
      headerIndex = i;
      headers = cols;
      break;
    }
  }

  if (headerIndex === -1) {
    // Default to first line if no clear match
    headerIndex = 0;
    headers = lines[0].toLowerCase().split(delimiter).map(c => c.trim().replace(/['"]/g, ''));
  }

  const ticketIdx = headers.findIndex((h) => h.includes('ticket') || h.includes('deal') || h.includes('order') || h.includes('position'));
  const symbolIdx = headers.findIndex((h) => h.includes('symbol') || h.includes('item'));
  const typeIdx = headers.findIndex((h) => h.includes('type') || h.includes('action') || h.includes('direction'));
  const lotsIdx = headers.findIndex((h) => h.includes('volume') || h.includes('size') || h.includes('lots'));
  const openTimeIdx = headers.findIndex((h) => h.includes('open time') || h === 'time');
  const closeTimeIdx = headers.findIndex((h, idx) => idx !== openTimeIdx && (h.includes('close time') || h === 'time'));
  const openPriceIdx = headers.findIndex((h) => h.includes('open price') || (h.includes('price') && !h.includes('close')));
  const closePriceIdx = headers.findIndex((h, idx) => idx !== openPriceIdx && (h.includes('close price') || h.includes('price')));
  const profitIdx = headers.findIndex((h) => h.includes('profit'));
  const commissionIdx = headers.findIndex((h) => h.includes('commission') || h.includes('fee'));
  const swapIdx = headers.findIndex((h) => h.includes('swap'));
  const slIdx = headers.findIndex((h) => h.includes('s/l') || h.includes('sl') || h.includes('stop'));
  const tpIdx = headers.findIndex((h) => h.includes('t/p') || h.includes('tp') || h.includes('take'));

  const trades: MetaTraderTrade[] = [];

  for (let i = headerIndex + 1; i < lines.length; i++) {
    const rawCols = lines[i].split(delimiter).map((c) => c.trim().replace(/['"]/g, ''));
    if (rawCols.length < 4) continue;

    const rawType = (rawCols[typeIdx] || '').toLowerCase();
    if (!rawType.includes('buy') && !rawType.includes('sell')) continue;

    const type: TradeType = rawType.includes('buy') ? 'BUY' : 'SELL';
    const ticket = rawCols[ticketIdx] || `csv-${i}`;
    const symbol = (rawCols[symbolIdx] || 'UNKNOWN').toUpperCase();
    const lots = parseFloat(rawCols[lotsIdx]) || 1.0;
    const openPrice = parseFloat(rawCols[openPriceIdx]) || 0;
    const closePrice = closePriceIdx >= 0 ? parseFloat(rawCols[closePriceIdx]) || openPrice : openPrice;
    
    const grossProfit = parseFloat(rawCols[profitIdx]) || 0;
    const commission = commissionIdx >= 0 ? parseFloat(rawCols[commissionIdx]) || 0 : 0;
    const swap = swapIdx >= 0 ? parseFloat(rawCols[swapIdx]) || 0 : 0;
    const netProfit = grossProfit + commission + swap;

    const openTime = parseDateString(rawCols[openTimeIdx]);
    const closeTime = closeTimeIdx >= 0 ? parseDateString(rawCols[closeTimeIdx]) : openTime;

    const openDate = new Date(openTime);
    const session = detectTradingSession(isNaN(openDate.getTime()) ? new Date() : openDate);
    const pips = calculatePips(symbol, type, openPrice, closePrice);

    trades.push({
      id: `trade-${ticket}`,
      ticket,
      symbol,
      type,
      lots,
      openTime,
      closeTime,
      openPrice,
      closePrice,
      stopLoss: slIdx >= 0 ? parseFloat(rawCols[slIdx]) || undefined : undefined,
      takeProfit: tpIdx >= 0 ? parseFloat(rawCols[tpIdx]) || undefined : undefined,
      commission,
      swap,
      grossProfit,
      netProfit: Math.round(netProfit * 100) / 100,
      pips,
      session,
      mistakes: [],
      followedRules: true,
    });
  }

  return { trades };
}

/**
 * Universal entry point: automatically detects MT4/MT5 HTML or CSV.
 */
export function parseStatementFile(filename: string, content: string): ParsedStatementResult {
  const lowerName = filename.toLowerCase();
  const lowerContent = content.toLowerCase();

  if (
    lowerName.endsWith('.htm') ||
    lowerName.endsWith('.html') ||
    lowerContent.includes('<html') ||
    lowerContent.includes('<!doctype') ||
    lowerContent.includes('<table')
  ) {
    return parseHTMLStatement(content);
  } else {
    return parseCSVStatement(content);
  }
}
