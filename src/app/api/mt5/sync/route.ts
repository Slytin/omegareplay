import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { account, password, server, days_back } = body;

    if (!account || !server) {
      return NextResponse.json(
        { error: 'Account number and broker server are required.' },
        { status: 400 }
      );
    }

    // Try communicating with the Python FastAPI backend
    try {
      const response = await fetch('http://127.0.0.1:8000/api/mt5/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: Number(account),
          password: password || '',
          server,
          days_back: days_back || 60,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        return NextResponse.json(
          { error: data.detail || 'Failed to authenticate or fetch trades from MT5.' },
          { status: response.status }
        );
      }

      return NextResponse.json(data);
    } catch (err: any) {
      return NextResponse.json(
        {
          error:
            'Python MT5 Sync Service is not running locally. Please start the Python service with:\n"conda run -n trading_env python backend/main.py"\nor switch to the "Manual Statement Upload" tab.',
          serviceOffline: true,
        },
        { status: 503 }
      );
    }
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Internal server error processing MT5 sync.' },
      { status: 500 }
    );
  }
}
