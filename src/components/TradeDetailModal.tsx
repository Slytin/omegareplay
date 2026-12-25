'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MetaTraderTrade } from '@/types/trade';
import { PlaybookStrategy } from '@/types/playbook';
import { TradeCandleChart } from './Charts/TradeCandleChart';
import { 
  X, 
  Check, 
  Star, 
  Clock, 
  ShieldAlert, 
  BookOpen, 
  FileText,
  Camera,
  Image as ImageIcon,
  Download,
  Copy,
  Maximize2,
  Upload,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles
} from 'lucide-react';

interface TradeDetailModalProps {
  trade: MetaTraderTrade | null;
  playbooks?: PlaybookStrategy[];
  onClose: () => void;
  onSave: (updated: MetaTraderTrade) => void;
}

const COMMON_SETUPS = [
  'ICT Silver Bullet',
  'Order Block & FVG',
  'Break & Retest',
  'Liquidity Sweep & MSS',
  'Trend Continuation',
  'Support & Resistance',
];

const COMMON_MISTAKES = [
  'FOMO',
  'Chased Entry',
  'Revenge Trading',
  'Moved Stop Loss',
  'Overleveraged',
  'Early Exit',
  'Traded High-Impact News',
  'No Stop Loss',
];

export const TradeDetailModal: React.FC<TradeDetailModalProps> = ({
  trade,
  playbooks = [],
  onClose,
  onSave,
}) => {
  if (!trade) return null;

  const [activeTab, setActiveTab] = useState<'chart' | 'journal' | 'screenshots'>('chart');
  const [setup, setSetup] = useState(trade.setup || '');
  const [mistakes, setMistakes] = useState<string[]>(trade.mistakes || []);
  const [followedRules, setFollowedRules] = useState(trade.followedRules);
  const [rating, setRating] = useState(trade.rating || 3);
  const [notes, setNotes] = useState(trade.notes || '');

  // Screenshots state (automatic 30m snapshot + uploaded / pasted images)
  const [autoScreenshot, setAutoScreenshot] = useState<string | undefined>(trade.autoChartScreenshot);
  const [screenshots, setScreenshots] = useState<string[]>(trade.screenshotUrls || []);
  const [selectedLightboxImage, setSelectedLightboxImage] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState<boolean>(false);

  // Auto screenshot callback from TradeCandleChart
  const handleAutoScreenshotCaptured = useCallback((dataUrl: string) => {
    setAutoScreenshot(dataUrl);
  }, []);

  // Handle Ctrl+V image pasting
  const handlePaste = useCallback((e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            const result = event.target?.result as string;
            if (result) {
              setScreenshots((prev) => [...prev, result]);
              setActiveTab('screenshots');
            }
          };
          reader.readAsDataURL(file);
        }
      }
    }
  }, []);

  useEffect(() => {
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          setScreenshots((prev) => [...prev, result]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const toggleMistake = (m: string) => {
    if (mistakes.includes(m)) {
      setMistakes(mistakes.filter((x) => x !== m));
    } else {
      setMistakes([...mistakes, m]);
    }
  };

  const handleSave = () => {
    onSave({
      ...trade,
      setup: setup.trim() || undefined,
      mistakes,
      followedRules,
      rating,
      notes: notes.trim() || undefined,
      autoChartScreenshot: autoScreenshot,
      screenshotUrls: screenshots,
    });
    onClose();
  };

  const copyImageToClipboard = async (dataUrl: string) => {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type]: blob })
      ]);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      // Fallback
      navigator.clipboard.writeText(dataUrl);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    }
  };

  // Calculate hold duration
  const openMs = new Date(trade.openTime).getTime();
  const closeMs = new Date(trade.closeTime).getTime();
  const diffMins = Math.max(1, Math.round((closeMs - openMs) / 60000));
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  const durationStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

  const isProfit = trade.netProfit >= 0;

  // Combine setups list from playbooks + common
  const availableSetups = Array.from(
    new Set([...playbooks.map((p) => p.name), ...COMMON_SETUPS])
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[96vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 sm:p-5 border-b border-zinc-800 bg-zinc-900/90">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <span
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                trade.type === 'BUY'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
              }`}
            >
              {trade.type === 'BUY' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
              {trade.type}
            </span>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-white">{trade.symbol}</h3>
                <span className="text-xs text-zinc-400">• {trade.lots} lots</span>
                <span className="text-[10px] sm:text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">
                  #{trade.ticket}
                </span>
                <span className="text-[10px] sm:text-xs px-2 py-0.5 rounded font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  M30 Timeframe
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5">
                {trade.session} session • Hold Duration: {durationStr}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 px-3 sm:px-6 pt-2 sm:pt-3 border-b border-zinc-800 bg-zinc-900/40 text-xs overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('chart')}
            className={`flex items-center gap-1.5 px-3 py-2 font-medium border-b-2 transition shrink-0 whitespace-nowrap ${
              activeTab === 'chart'
                ? 'border-emerald-500 text-emerald-400 font-semibold'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>30m TradingView Chart</span>
          </button>

          <button
            onClick={() => setActiveTab('screenshots')}
            className={`flex items-center gap-1.5 px-3 py-2 font-medium border-b-2 transition shrink-0 whitespace-nowrap ${
              activeTab === 'screenshots'
                ? 'border-emerald-500 text-emerald-400 font-semibold'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Auto 30m Snapshot & Media</span>
            {(autoScreenshot || screenshots.length > 0) && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('journal')}
            className={`flex items-center gap-1.5 px-3 py-2 font-medium border-b-2 transition shrink-0 whitespace-nowrap ${
              activeTab === 'journal'
                ? 'border-emerald-500 text-emerald-400 font-semibold'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Journal & Discipline</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-3.5 sm:p-5 overflow-y-auto space-y-4 sm:space-y-5 flex-1">
          {/* Execution Quick Stats Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
            <div>
              <div className="text-[10px] text-zinc-400 uppercase font-medium">Entry Price</div>
              <div className="text-sm font-semibold text-zinc-200 mt-0.5 font-mono">{trade.openPrice}</div>
              <div className="text-[10px] text-zinc-500 truncate">{trade.openTime.slice(0, 16).replace('T', ' ')} UTC</div>
            </div>

            <div>
              <div className="text-[10px] text-zinc-400 uppercase font-medium">Exit Price</div>
              <div className="text-sm font-semibold text-zinc-200 mt-0.5 font-mono">{trade.closePrice}</div>
              <div className="text-[10px] text-zinc-500 truncate">{trade.closeTime.slice(0, 16).replace('T', ' ')} UTC</div>
            </div>

            <div>
              <div className="text-[10px] text-zinc-400 uppercase font-medium">Net Pips</div>
              <div
                className={`text-sm font-bold mt-0.5 font-mono ${
                  trade.pips >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {trade.pips >= 0 ? `+${trade.pips}` : trade.pips}
              </div>
              <div className="text-[10px] text-zinc-500">Price Movement</div>
            </div>

            <div>
              <div className="text-[10px] text-zinc-400 uppercase font-medium">Realized Net P&L</div>
              <div
                className={`text-sm font-bold mt-0.5 font-mono ${
                  isProfit ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isProfit ? '+' : ''}${trade.netProfit.toFixed(2)}
              </div>
              <div className="text-[10px] text-zinc-500">
                Swap: ${trade.swap} | Comm: ${trade.commission}
              </div>
            </div>
          </div>

          {/* TAB 1: 30M TradingView Candlestick Chart */}
          {activeTab === 'chart' && (
            <div className="space-y-3">
              <TradeCandleChart
                trade={trade}
                onScreenshotCaptured={handleAutoScreenshotCaptured}
              />
              <div className="flex flex-wrap items-center justify-between text-xs text-zinc-400 bg-zinc-900/50 p-3 rounded-xl border border-zinc-800">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>
                    <strong>30-Minute Framing:</strong> Automatic screenshot is captured and saved with execution arrows.
                  </span>
                </div>
                <button
                  onClick={() => setActiveTab('screenshots')}
                  className="text-emerald-400 hover:text-emerald-300 font-semibold underline mt-1 sm:mt-0"
                >
                  View 30m Snapshot Gallery →
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: Automated 30M Screenshot & Media Gallery */}
          {activeTab === 'screenshots' && (
            <div className="space-y-4">
              {/* Highlight Automatic 30m TradingView Screenshot */}
              <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-emerald-400" />
                    <h4 className="text-sm font-bold text-white">Automatic 30-Minute TradingView Screenshot</h4>
                  </div>
                  {autoScreenshot && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => copyImageToClipboard(autoScreenshot)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedNotice ? 'Copied!' : 'Copy'}</span>
                      </button>
                      <a
                        href={autoScreenshot}
                        download={`Trade_${trade.ticket}_M30_TradingView.png`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition"
                      >
                        <Download className="w-3 h-3" />
                        <span>Download PNG</span>
                      </a>
                    </div>
                  )}
                </div>

                {autoScreenshot ? (
                  <div
                    onClick={() => setSelectedLightboxImage(autoScreenshot)}
                    className="relative group cursor-pointer overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 aspect-video flex items-center justify-center"
                  >
                    <img
                      src={autoScreenshot}
                      alt="Automatic 30m TradingView Snapshot"
                      className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white font-medium text-xs">
                      <Maximize2 className="w-4 h-4" />
                      <span>Click to Enlarge Fullscreen</span>
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center border border-dashed border-zinc-800 rounded-lg bg-zinc-950/40">
                    <Clock className="w-6 h-6 text-zinc-600 mx-auto mb-2" />
                    <p className="text-xs text-zinc-400">
                      Switch to the <strong className="text-emerald-400">30m TradingView Chart</strong> tab to auto-capture the 30-minute snapshot.
                    </p>
                  </div>
                )}
              </div>

              {/* Additional Screenshots & Paste Box */}
              <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-purple-400" />
                    <h4 className="text-sm font-bold text-white">Manual Chart Pastes & Attachments</h4>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs rounded-lg cursor-pointer transition">
                    <Upload className="w-3 h-3" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="mb-3 p-3 bg-zinc-950/60 border border-zinc-800/80 rounded-lg text-xs text-zinc-400 flex items-center justify-between">
                  <span>💡 Tip: Press <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 font-mono">Ctrl + V</kbd> anywhere in this window to paste a chart screenshot from your clipboard.</span>
                </div>

                {screenshots.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {screenshots.map((imgUrl, index) => (
                      <div
                        key={index}
                        onClick={() => setSelectedLightboxImage(imgUrl)}
                        className="relative group cursor-pointer overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 aspect-video flex items-center justify-center"
                      >
                        <img
                          src={imgUrl}
                          alt={`Attachment ${index + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setScreenshots(screenshots.filter((_, i) => i !== index));
                          }}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-zinc-900/80 text-zinc-400 hover:text-rose-400 transition"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center border border-dashed border-zinc-800/80 rounded-lg">
                    <p className="text-xs text-zinc-500">No additional attachments pasted yet.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Journal & Discipline */}
          {activeTab === 'journal' && (
            <div className="space-y-4">
              {/* Setup / Strategy Picker */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300 mb-2">
                  <BookOpen className="h-3.5 w-3.5 text-purple-400" />
                  <span>Strategy Setup</span>
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {availableSetups.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSetup(s)}
                      className={`text-xs px-2.5 py-1 rounded-lg border transition ${
                        setup === s
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/50 font-semibold shadow-xs'
                          : 'bg-zinc-950/60 text-zinc-400 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={setup}
                  onChange={(e) => setSetup(e.target.value)}
                  placeholder="Or type a custom strategy setup..."
                  className="w-full text-xs px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-600 focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Mistakes Tagging */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-rose-300 mb-2">
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                  <span>Psychology & Mistake Tracker</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_MISTAKES.map((m) => {
                    const active = mistakes.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMistake(m)}
                        className={`text-xs px-2.5 py-1 rounded-lg border transition flex items-center gap-1 ${
                          active
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 font-medium'
                            : 'bg-zinc-950/60 text-zinc-400 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        <span>{m}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rules & Rating */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Rule Adherence Toggle */}
                <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-white">Followed Risk Rules?</div>
                    <div className="text-[11px] text-zinc-400">Did you stick to your trading plan?</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFollowedRules(!followedRules)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                      followedRules
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    }`}
                  >
                    {followedRules ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    <span>{followedRules ? 'Followed Rules' : 'Rule Broken'}</span>
                  </button>
                </div>

                {/* Execution Rating */}
                <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-white">Execution Discipline</div>
                    <div className="text-[11px] text-zinc-400">Rate trade quality (1-5)</div>
                  </div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-0.5 hover:scale-110 transition"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            star <= rating
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-zinc-700 hover:text-zinc-500'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Trade Notes & Reflection */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300 mb-2">
                  <FileText className="h-3.5 w-3.5 text-blue-400" />
                  <span>Trader Reflections & Notes</span>
                </label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="What was your thesis? How did price behave around your entry? How was your emotion management?"
                  className="w-full text-xs p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-900/90 flex items-center justify-between">
          <span className="text-xs text-zinc-400 hidden sm:inline">
            {autoScreenshot ? '✓ 30M TradingView Snapshot Attached' : 'Opening 30m chart auto-captures snapshot'}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 text-xs font-bold text-zinc-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition shadow-md shadow-emerald-500/20"
            >
              Save Journal Entry
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox Modal for Enlarge Image */}
      {selectedLightboxImage && (
        <div
          onClick={() => setSelectedLightboxImage(null)}
          className="fixed inset-0 z-60 bg-black/95 flex flex-col items-center justify-center p-4 backdrop-blur-lg"
        >
          <div className="relative max-w-5xl max-h-[85vh] w-full flex flex-col items-center">
            <div className="absolute top-2 right-2 flex items-center gap-2 z-10">
              <a
                href={selectedLightboxImage}
                download="tradingview_screenshot.png"
                onClick={(e) => e.stopPropagation()}
                className="p-2 rounded-lg bg-zinc-800 text-zinc-200 hover:text-white transition"
                title="Download"
              >
                <Download className="w-5 h-5" />
              </a>
              <button
                onClick={() => setSelectedLightboxImage(null)}
                className="p-2 rounded-lg bg-zinc-800 text-zinc-200 hover:text-white transition"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={selectedLightboxImage}
              alt="Full Resolution Screenshot"
              className="max-w-full max-h-[80vh] object-contain rounded-xl border border-zinc-800 shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
