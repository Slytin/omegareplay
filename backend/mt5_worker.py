import datetime
from typing import List, Dict, Any, Optional

try:
    import MetaTrader5 as mt5
    MT5_AVAILABLE = True
except ImportError:
    MT5_AVAILABLE = False


def detect_session(dt: datetime.datetime) -> str:
    hour = dt.hour
    if 0 <= hour < 7:
        return 'Asian'
    elif 7 <= hour < 12:
        return 'London'
    elif 12 <= hour < 16:
        return 'Overlap'
    elif 16 <= hour < 21:
        return 'New York'
    else:
        return 'Asian'


def calculate_pips(symbol: str, trade_type: str, open_price: float, close_price: float) -> float:
    sym = symbol.upper()
    diff = (close_price - open_price) if trade_type == 'BUY' else (open_price - close_price)

    if 'JPY' in sym:
        return round(diff / 0.01, 1)
    elif 'XAU' in sym or 'GOLD' in sym:
        return round(diff / 0.1, 1)
    elif any(k in sym for k in ['30', '100', '500', 'NAS', 'DOW', 'DAX', 'GER']):
        return round(diff, 1)
    elif 'BTC' in sym or 'ETH' in sym:
        return round(diff, 1)
    else:
        # Standard forex 4-decimal
        return round(diff / 0.0001, 1)


class MT5Worker:
    def __init__(self):
        self.initialized = False

    def init_terminal(self, path: Optional[str] = None) -> bool:
        if not MT5_AVAILABLE:
            return False
        if not self.initialized:
            if path:
                self.initialized = mt5.initialize(path=path)
            else:
                self.initialized = mt5.initialize()
        return self.initialized

    def sync_trades(
        self,
        account: int,
        password: str,
        server: str,
        days_back: int = 60
    ) -> Dict[str, Any]:
        """
        Connects via investor password to MT5 and fetches closed trade history.
        """
        if not MT5_AVAILABLE:
            return {
                "success": False,
                "error": "MetaTrader5 Python library is not available in current environment",
                "trades": []
            }

        acc_num = int(account)
        server_name = server.strip()

        # Step 1: Attempt to initialize with credentials directly
        initialized = mt5.initialize(
            login=acc_num,
            password=password,
            server=server_name,
            timeout=15000
        )

        # Step 2: If initialize returned False, check terminal status and try explicit login
        if not initialized:
            init_code, init_desc = mt5.last_error()
            
            # If error is -6 (auth failed on default account), terminal is actually running!
            # Proceed to authenticate with the provided credentials
            authorized = mt5.login(
                login=acc_num,
                password=password,
                server=server_name,
                timeout=15000
            )

            if not authorized:
                login_code, login_desc = mt5.last_error()
                return {
                    "success": False,
                    "error": f"MT5 Authorization Failed: {login_desc} ({login_code}).\n• Make sure MetaTrader 5 is open on your desktop.\n• Verify Account Number ({acc_num}) and Server ({server_name}) match your broker exactly.\n• Check your Investor (read-only) Password.",
                    "trades": []
                }

        # Fetch account details
        acc_info = mt5.account_info()
        acc_dict = acc_info._asdict() if acc_info else {}

        # Fetch deals history
        # MetaTrader 5 broker servers (FundedNext, IC Markets, FTMO, Eightcap, etc.) operate on GMT+2 / GMT+3.
        # Adding 2 days into the future guarantees all recent and today's closed deals are captured regardless of broker timezone or clock offset.
        to_date = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=2)
        from_date = to_date - datetime.timedelta(days=days_back + 2)

        deals = mt5.history_deals_get(from_date, to_date)
        if deals is None:
            deals = ()

        # Group and format deals into completed trades
        formatted_trades: List[Dict[str, Any]] = []

        # MT5 Deal entry types:
        # DEAL_ENTRY_IN (0) = entry
        # DEAL_ENTRY_OUT (1) = exit
        # DEAL_ENTRY_INOUT (2) = reverse
        # DEAL_ENTRY_OUT_BY (3) = closed by opposite
        
        # Position mapping
        positions: Dict[int, Dict[str, Any]] = {}

        for deal in deals:
            d = deal._asdict()
            pos_id = d.get('position_id', d.get('order', 0))
            entry_type = d.get('entry', 0)
            deal_type = d.get('type', 0) # 0 = BUY, 1 = SELL

            deal_time = datetime.datetime.fromtimestamp(d.get('time', 0), tz=datetime.timezone.utc)

            # Only track BUY (0) and SELL (1) deals
            if deal_type not in (0, 1):
                continue

            if entry_type == 0:  # ENTRY_IN
                positions[pos_id] = {
                    "ticket": str(pos_id),
                    "symbol": d.get('symbol', ''),
                    "type": 'BUY' if deal_type == 0 else 'SELL',
                    "lots": float(d.get('volume', 0)),
                    "openPrice": float(d.get('price', 0)),
                    "openTime": deal_time.isoformat(),
                    "commission": float(d.get('commission', 0)),
                    "swap": float(d.get('swap', 0)),
                    "fee": float(d.get('fee', 0)),
                }
            elif entry_type in (1, 2, 3):  # ENTRY_OUT
                # If ENTRY_IN was not in the current date range (e.g. swing trade opened before from_date),
                # query MT5 history specifically for this position ID to recover entry details
                if pos_id not in positions:
                    pos_deals = mt5.history_deals_get(position=pos_id)
                    if pos_deals:
                        for pd in pos_deals:
                            pdd = pd._asdict()
                            if pdd.get('entry') == 0:
                                pd_time = datetime.datetime.fromtimestamp(pdd.get('time', 0), tz=datetime.timezone.utc)
                                positions[pos_id] = {
                                    "ticket": str(pos_id),
                                    "symbol": pdd.get('symbol', d.get('symbol', '')),
                                    "type": 'BUY' if pdd.get('type') == 0 else 'SELL',
                                    "lots": float(pdd.get('volume', d.get('volume', 0))),
                                    "openPrice": float(pdd.get('price', 0)),
                                    "openTime": pd_time.isoformat(),
                                    "commission": float(pdd.get('commission', 0)),
                                    "swap": float(pdd.get('swap', 0)),
                                    "fee": float(pdd.get('fee', 0)),
                                }
                                break

                if pos_id in positions:
                    pos = positions[pos_id]
                    close_price = float(d.get('price', 0))
                    profit = float(d.get('profit', 0))
                    deal_comm = float(d.get('commission', 0))
                    deal_swap = float(d.get('swap', 0))

                    total_comm = pos['commission'] + deal_comm
                    total_swap = pos['swap'] + deal_swap
                    net_profit = profit + total_comm + total_swap

                    pips = calculate_pips(pos['symbol'], pos['type'], pos['openPrice'], close_price)
                    open_dt = datetime.datetime.fromisoformat(pos['openTime'].replace('Z', '+00:00'))
                    session = detect_session(open_dt)

                    formatted_trades.append({
                        "id": f"mt5-{pos['ticket']}",
                        "ticket": pos['ticket'],
                        "accountNumber": str(account),
                        "symbol": pos['symbol'].upper(),
                        "type": pos['type'],
                        "lots": float(d.get('volume', pos['lots'])),
                        "openTime": pos['openTime'],
                        "closeTime": deal_time.isoformat(),
                        "openPrice": pos['openPrice'],
                        "closePrice": close_price,
                        "commission": round(total_comm, 2),
                        "swap": round(total_swap, 2),
                        "grossProfit": round(profit, 2),
                        "netProfit": round(net_profit, 2),
                        "pips": pips,
                        "session": session,
                        "setup": "",
                        "mistakes": [],
                        "followedRules": True,
                        "notes": f"Auto-synced from MT5 deal {d.get('ticket', '')}",
                    })

        # Calculate initial deposit and real account metrics from MT5
        initial_deposit = 0.0
        for deal in deals:
            d = deal._asdict()
            # In MetaTrader 5, deal type 2 is DEAL_TYPE_BALANCE (deposits, credits, adjustments)
            if d.get('type') == 2 and d.get('profit', 0) > 0:
                if initial_deposit == 0.0:
                    initial_deposit = float(d.get('profit', 0))

        total_closed_pnl = sum(t.get('netProfit', 0) for t in formatted_trades)
        current_balance = float(acc_dict.get('balance', 0)) if acc_dict else 0.0
        current_equity = float(acc_dict.get('equity', current_balance)) if acc_dict else current_balance

        # If explicit deposit deal was not within the synced history window, derive starting balance:
        # Starting Balance = Current Balance - Net Profit from closed deals
        if initial_deposit <= 0:
            if current_balance > 0 and (current_balance - total_closed_pnl) > 0:
                initial_deposit = round(current_balance - total_closed_pnl, 2)
            else:
                initial_deposit = current_balance

        return {
            "success": True,
            "account": {
                "login": str(account),
                "server": server,
                "balance": current_balance,
                "equity": current_equity,
                "initial_deposit": initial_deposit,
                "currency": acc_dict.get('currency', 'USD') if acc_dict else 'USD',
                "company": acc_dict.get('company', '') if acc_dict else '',
                "leverage": acc_dict.get('leverage', 100) if acc_dict else 100,
                "margin": float(acc_dict.get('margin', 0)) if acc_dict else 0.0,
                "margin_free": float(acc_dict.get('margin_free', 0)) if acc_dict else 0.0,
                "margin_level": float(acc_dict.get('margin_level', 0)) if acc_dict else 0.0,
            },
            "trades": formatted_trades
        }

    def get_candles(
        self,
        symbol: str,
        timeframe: str = "M30",
        from_time: Optional[str] = None,
        to_time: Optional[str] = None,
        count: int = 100
    ) -> Dict[str, Any]:
        """
        Fetches historical OHLC candlestick rates from MT5.
        Defaults to M30 (30-minute) timeframe for trade charts.
        """
        if not MT5_AVAILABLE:
            return {"success": False, "error": "MT5 library unavailable", "candles": []}

        tf_map = {
            "M1": mt5.TIMEFRAME_M1,
            "M5": mt5.TIMEFRAME_M5,
            "M15": mt5.TIMEFRAME_M15,
            "M30": mt5.TIMEFRAME_M30,
            "H1": mt5.TIMEFRAME_H1,
            "H4": mt5.TIMEFRAME_H4,
            "D1": mt5.TIMEFRAME_D1,
        }
        tf = tf_map.get(timeframe.upper(), mt5.TIMEFRAME_M30)

        # Make sure terminal is initialized
        if not self.init_terminal():
            return {"success": False, "error": "MT5 terminal not initialized", "candles": []}

        # Resolve symbol name in MT5 (e.g. case sensitivity, suffix)
        sym = symbol.strip()
        selected = mt5.symbol_select(sym, True)
        if not selected:
            # Try finding matching symbol
            all_syms = mt5.symbols_get()
            if all_syms:
                for s in all_syms:
                    if sym.upper() in s.name.upper():
                        sym = s.name
                        mt5.symbol_select(sym, True)
                        break

        rates = None
        try:
            if from_time and to_time:
                # Parse ISO strings
                dt_from = datetime.datetime.fromisoformat(from_time.replace('Z', '+00:00'))
                dt_to = datetime.datetime.fromisoformat(to_time.replace('Z', '+00:00'))
                rates = mt5.copy_rates_range(sym, tf, dt_from, dt_to)
            else:
                rates = mt5.copy_rates_from_pos(sym, tf, 0, count)
        except Exception as e:
            return {"success": False, "error": str(e), "candles": []}

        if rates is None or len(rates) == 0:
            return {"success": False, "error": f"No candles returned for {sym}", "candles": []}

        candles = []
        for r in rates:
            candles.append({
                "time": int(r['time']), # Unix timestamp in seconds
                "open": float(r['open']),
                "high": float(r['high']),
                "low": float(r['low']),
                "close": float(r['close']),
                "volume": int(r['tick_volume'])
            })

        return {
            "success": True,
            "symbol": sym,
            "timeframe": timeframe,
            "candles": candles
        }
