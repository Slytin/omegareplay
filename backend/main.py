from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List
import uvicorn
from mt5_worker import MT5Worker

app = FastAPI(
    title="TradingJournal MT5 Sync API",
    description="Direct Investor-Password MT5 Integration Service",
    version="1.0.0"
)

# Enable CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

worker = MT5Worker()

class MT5SyncRequest(BaseModel):
    account: int = Field(..., description="MetaTrader Account Number")
    password: Optional[str] = Field("", description="Investor (read-only) or Master Password")
    server: str = Field(..., description="Broker Server Name e.g. ICMarketsSC-Live")
    days_back: Optional[int] = Field(60, description="How many days of history to sync")

@app.get("/api/health")
def health_check():
    return {
        "status": "online",
        "service": "TradingJournal MT5 Sync Backend",
        "mt5_ready": True
    }

@app.post("/api/mt5/sync")
def sync_mt5(payload: MT5SyncRequest):
    result = worker.sync_trades(
        account=payload.account,
        password=payload.password,
        server=payload.server,
        days_back=payload.days_back or 60
    )
    if not result.get("success"):
        raise HTTPException(
            status_code=400,
            detail=result.get("error", "Failed to sync MetaTrader account")
        )
    return result

@app.get("/api/mt5/candles")
def get_candles(
    symbol: str,
    timeframe: Optional[str] = "M30",
    from_time: Optional[str] = None,
    to_time: Optional[str] = None,
    count: Optional[int] = 100
):
    result = worker.get_candles(
        symbol=symbol,
        timeframe=timeframe or "M30",
        from_time=from_time,
        to_time=to_time,
        count=count or 100
    )
    if not result.get("success"):
        raise HTTPException(
            status_code=400,
            detail=result.get("error", f"Failed to retrieve candles for {symbol}")
        )
    return result

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)

