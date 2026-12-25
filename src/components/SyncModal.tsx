'use client';

import React, { useState } from 'react';
import { MetaTraderTrade } from '@/types/trade';
import { parseStatementFile } from '@/lib/parsers/mtParser';
import { SAMPLE_TRADES } from '@/data/sampleTrades';
import { 
  X, 
  Upload, 
  Key, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  FileText, 
  Loader2, 
  HelpCircle,
  Server
} from 'lucide-react';

interface SyncModalProps {
  isOpen: boolean;
  initialTab?: 'mt5' | 'upload' | 'demo';
  onClose: () => void;
  onImportTrades: (
    trades: MetaTraderTrade[],
    accountName: string,
    accountSize?: number,
    accountInfo?: {
      balance?: number;
      equity?: number;
      initial_deposit?: number;
      margin?: number;
      margin_free?: number;
      margin_level?: number;
      leverage?: number;
      currency?: string;
    }
  ) => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  isOpen,
  initialTab = 'mt5',
  onClose,
  onImportTrades,
}) => {
  const [activeTab, setActiveTab] = useState<'mt5' | 'upload' | 'demo'>(initialTab);

  // Direct MT5 Login Form State - default to user's known account if none stored
  const [account, setAccount] = useState('12052397');
  const [server, setServer] = useState('FundedNext-Server');
  const [password, setPassword] = useState('');
  const [daysBack, setDaysBack] = useState(60);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Load saved credentials on mount
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem('trading_journal_mt5_creds');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.account) setAccount(String(parsed.account));
        if (parsed.server) setServer(parsed.server);
        if (parsed.password) setPassword(parsed.password);
      }
    } catch (e) {
      console.error('Failed to load saved MT5 credentials', e);
    }
  }, []);

  // Manual Upload State
  const [parsedPreview, setParsedPreview] = useState<{
    filename: string;
    trades: MetaTraderTrade[];
    accountLabel?: string;
  } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Handle Direct MT5 Python Login Sync
  const handleDirectSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncError(null);
    setIsSyncing(true);

    try {
      const res = await fetch('/api/mt5/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: Number(account),
          server: server.trim(),
          password,
          days_back: daysBack,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to sync MT5 account.');
      }

      if (data.trades && data.trades.length > 0) {
        try {
          localStorage.setItem(
            'trading_journal_mt5_creds',
            JSON.stringify({ account, server, password })
          );
        } catch {}

        const realSize =
          data.account?.initial_deposit ||
          data.account?.balance ||
          undefined;

        onImportTrades(
          data.trades,
          `MT5 #${account} (${data.account?.company || server})`,
          realSize,
          data.account
        );
        onClose();
      } else {
        setSyncError('Connected to MT5, but no closed trades were found in the selected timeframe.');
      }
    } catch (err: any) {
      setSyncError(err.message || 'Error communicating with MT5 sync backend.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Handle Manual File Upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const buffer = event.target?.result as ArrayBuffer;
        if (!buffer) return;

        const uint8 = new Uint8Array(buffer);
        let text = '';

        // Auto-detect character encoding (UTF-16LE, UTF-16BE, UTF-8)
        // MetaTrader 5 HTML and CSV reports default to UTF-16LE with BOM (0xFF, 0xFE)
        if (uint8.length >= 2 && uint8[0] === 0xff && uint8[1] === 0xfe) {
          const decoder = new TextDecoder('utf-16le');
          text = decoder.decode(uint8);
        } else if (uint8.length >= 2 && uint8[0] === 0xfe && uint8[1] === 0xff) {
          const decoder = new TextDecoder('utf-16be');
          text = decoder.decode(uint8);
        } else if (uint8.length >= 3 && uint8[0] === 0xef && uint8[1] === 0xbb && uint8[2] === 0xbf) {
          const decoder = new TextDecoder('utf-8');
          text = decoder.decode(uint8);
        } else if (uint8.length > 4 && uint8[1] === 0 && uint8[3] === 0) {
          // Heuristic for UTF-16LE without BOM
          const decoder = new TextDecoder('utf-16le');
          text = decoder.decode(uint8);
        } else {
          // Standard UTF-8
          const decoder = new TextDecoder('utf-8');
          text = decoder.decode(uint8);
        }

        const result = parseStatementFile(file.name, text);

        if (result.trades.length === 0) {
          setUploadError(
            'Could not find any closed trades in this statement. Please ensure it is a valid MT4/MT5 Detailed Statement HTML or CSV containing closed trades.'
          );
          setParsedPreview(null);
        } else {
          const label = result.company
            ? `${result.company} #${result.accountNumber || file.name}`
            : result.accountNumber
            ? `MT Account #${result.accountNumber}`
            : `Statement: ${file.name}`;

          setParsedPreview({
            filename: file.name,
            trades: result.trades,
            accountLabel: label
          });
        }
      } catch (err: any) {
        setUploadError(`Failed to parse file: ${err.message}`);
        setParsedPreview(null);
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const handleConfirmUpload = () => {
    if (parsedPreview) {
      onImportTrades(
        parsedPreview.trades,
        parsedPreview.accountLabel || `Statement: ${parsedPreview.filename}`
      );
      onClose();
    }
  };

  // Handle Sample Data
  const handleLoadSample = () => {
    onImportTrades(SAMPLE_TRADES, 'Sample MT5 Account (#5029182)');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-zinc-800 bg-zinc-950/50">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white">Import MetaTrader Account</h3>
            <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5">
              Sync via direct Python login, upload statement file, or load sample data.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 sm:p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Controls */}
        <div className="flex border-b border-zinc-800 bg-zinc-950/30 px-3 sm:px-5 pt-2.5 sm:pt-3 gap-1.5 sm:gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('mt5')}
            className={`pb-2.5 sm:pb-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
              activeTab === 'mt5'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Key className="h-3.5 w-3.5" />
            <span>Direct MT5 Login</span>
          </button>

          <button
            onClick={() => setActiveTab('upload')}
            className={`pb-2.5 sm:pb-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
              activeTab === 'upload'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Statement Upload</span>
          </button>

          <button
            onClick={() => setActiveTab('demo')}
            className={`pb-2.5 sm:pb-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
              activeTab === 'demo'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Sample Data</span>
          </button>
        </div>

        {/* Tab 1: Direct MT5 Python Login */}
        {activeTab === 'mt5' && (
          <form onSubmit={handleDirectSync} className="p-5 space-y-4">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300">
              <strong>Read-Only Safe:</strong> You can use your MT5 <strong>Investor Password</strong>. It only allows read access to history and cannot execute trades.
            </div>

            {syncError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start gap-2 whitespace-pre-line">
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{syncError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  MT5 Account Number
                </label>
                <input
                  type="text"
                  required
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  placeholder="e.g. 5029182"
                  className="w-full text-xs px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Broker Server Name
                </label>
                <input
                  type="text"
                  required
                  value={server}
                  onChange={(e) => setServer(e.target.value)}
                  placeholder="e.g. ICMarketsSC-Live02 or FTMO-Demo"
                  className="w-full text-xs px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Investor (Read-Only) Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter read-only investor password"
                className="w-full text-xs px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-zinc-400">History to sync:</span>
              <select
                value={daysBack}
                onChange={(e) => setDaysBack(Number(e.target.value))}
                className="text-xs px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300"
              >
                <option value={30}>Last 30 Days</option>
                <option value={60}>Last 60 Days</option>
                <option value={90}>Last 90 Days</option>
                <option value={365}>Last 1 Year</option>
              </select>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSyncing}
                className="w-full py-2.5 text-xs font-bold text-zinc-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSyncing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Connecting to MetaTrader 5...</span>
                  </>
                ) : (
                  <>
                    <Server className="h-4 w-4" />
                    <span>Connect & Sync Deals Now</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: Manual Statement Upload */}
        {activeTab === 'upload' && (
          <div className="p-5 space-y-4">
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-300">
              <strong>Supported:</strong> MT4 Detailed Statement (HTML), MT5 Trade Report (HTML/XML), and CSV Trade History exports.
            </div>

            {uploadError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Dropzone */}
            <label className="border-2 border-dashed border-zinc-700 hover:border-emerald-500/70 rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition bg-zinc-950/40 hover:bg-zinc-950/80">
              <Upload className="h-8 w-8 text-zinc-400 mb-2" />
              <div className="text-sm font-semibold text-zinc-200">
                Click or drag & drop MetaTrader statement
              </div>
              <div className="text-xs text-zinc-500 mt-1">
                Accepts .htm, .html, or .csv files
              </div>
              <input
                type="file"
                accept=".htm,.html,.csv,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {/* Parsed Preview */}
            {parsedPreview && (
              <div className="p-4 rounded-xl bg-zinc-950 border border-emerald-500/40 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>{parsedPreview.filename}</span>
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    Successfully detected <strong>{parsedPreview.trades.length} closed trades</strong>!
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmUpload}
                  className="px-4 py-2 text-xs font-bold text-zinc-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition"
                >
                  Import All Trades
                </button>
              </div>
            )}

            {/* Instructions Accordion */}
            <div className="text-[11px] text-zinc-400 bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-1">
              <div className="font-semibold text-zinc-300 flex items-center gap-1">
                <HelpCircle className="h-3 w-3 text-emerald-400" />
                <span>How to export from MetaTrader:</span>
              </div>
              <p>• <strong>MT4:</strong> Open Terminal &gt; Account History tab &gt; Right Click &gt; &quot;Save as Detailed Report&quot;.</p>
              <p>• <strong>MT5:</strong> Open Toolbox &gt; History tab &gt; Right Click &gt; Report &gt; &quot;HTML / CSV&quot;.</p>
            </div>
          </div>
        )}

        {/* Tab 3: Demo Data */}
        {activeTab === 'demo' && (
          <div className="p-6 text-center space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/20">
              <Sparkles className="h-6 w-6" />
            </div>

            <div>
              <h4 className="text-base font-bold text-white">Explore with Demo Data</h4>
              <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
                Instantly populate your journal with 30 days of realistic trades across Gold (XAUUSD), Indices (US30, NAS100), and Forex (EURUSD, GBPJPY) with setups and mistakes.
              </p>
            </div>

            <button
              onClick={handleLoadSample}
              className="px-6 py-2.5 text-xs font-bold text-zinc-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition shadow-lg shadow-amber-500/20"
            >
              Load 30-Day Sample Dataset
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
