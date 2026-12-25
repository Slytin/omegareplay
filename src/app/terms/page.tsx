import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ShieldAlert, Scale, Layers } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Use — OmegaReplay',
  description:
    'Terms of Use, educational simulation disclaimer, and market data and charting attribution for OmegaReplay (omegareplay.com).',
};

const MONO: React.CSSProperties = {
  fontFamily: 'var(--font-plex-mono), ui-monospace, monospace',
  fontVariantNumeric: 'tabular-nums',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#D1D4DC] flex flex-col justify-between selection:bg-[#2962FF]/30 selection:text-white">
      {/* Top Institutional Header */}
      <header className="border-b border-[#1E2330] bg-[#0B0E14]/90 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-5xl mx-auto h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-7 h-7 rounded-xs bg-[#131722] border border-[#2A3042] group-hover:border-[#2962FF] transition flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-[2px] bg-[#2962FF]" />
                <span className="text-sm font-semibold text-white" style={MONO}>
                  Ω
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-semibold tracking-tight text-[#F3F5F8]">
                  OMEGAREPLAY
                </span>
                <span className="text-[10px] text-[#787B86] hidden sm:inline" style={MONO}>
                  .COM
                </span>
              </div>
            </Link>
            <span className="text-[#262B3A]">|</span>
            <span className="text-xs text-[#8E95A5]" style={MONO}>
              LEGAL / TERMS OF USE
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="px-3 py-1.5 rounded-xs text-xs font-medium text-[#D1D4DC] bg-[#131722] hover:bg-[#1A1F2E] border border-[#2A2E39] transition flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </Link>
            <Link
              href="/studio"
              className="px-3.5 py-1.5 rounded-xs text-xs font-semibold text-white bg-[#2962FF] hover:bg-[#1E53E5] transition flex items-center gap-1.5"
            >
              <span>Open Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Legal Document Body */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div className="border-b border-[#1E2330] pb-6 space-y-2">
          <div
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xs bg-[#131722] border border-[#252B3B] text-[11px] text-[#60A5FA]"
            style={MONO}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>EFFECTIVE DATE: DECEMBER 25, 2026</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F5F7FA]">
            Terms of Use
          </h1>
          <p className="text-sm text-[#8E95A5]">
            Please read these Terms of Use carefully before accessing or using OmegaReplay (
            <span className="text-[#D1D4DC]" style={MONO}>
              omegareplay.com
            </span>
            ). By using the platform, you agree to be bound by these terms.
          </p>
        </div>

        {/* Section 1: Educational & Analytical Simulation Only */}
        <section className="p-5 sm:p-6 rounded-sm bg-[#131722] border border-[#262C3C] space-y-3">
          <div className="flex items-center gap-2 text-[#F59E0B]">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[#F5F7FA]">
              1. Educational & Analytical Simulation Only (No Financial Advice or Brokerage)
            </h2>
          </div>
          <div className="space-y-3 text-sm leading-relaxed text-[#9BA1B0]">
            <p>
              <strong className="text-[#F3F5F8]">OmegaReplay (omegareplay.com)</strong> is strictly a
              historical market replay simulator and self-directed behavioral trading journal.
              OmegaReplay is <strong className="text-[#F3F5F8]">NOT</strong> a broker-dealer,
              futures commission merchant, financial advisor, investment manager, cryptocurrency
              exchange, decentralized exchange (DEX), or trading signal service.
            </p>
            <p>
              No real-money deposits, client fund custody, live brokerage order execution, or
              personalized investment recommendations are offered on or through this platform. All
              order tickets, one-click buy/sell controls, lot-size calculators, stop-loss and
              take-profit lines, and equity curves operate strictly on{' '}
              <strong className="text-[#F3F5F8]">simulated historical and replay data</strong> for
              personal educational practice and statistical review.
            </p>
            <p>
              Trading foreign exchange, contracts for difference (CFDs), indices, commodities,
              cryptocurrencies, and synthetic indices carries a high level of risk and may not be
              suitable for all individuals. Hypothetical or simulated backtest performance has
              inherent limitations and does not represent actual live trading results or guarantee
              future performance.
            </p>
          </div>
        </section>

        {/* Section 2: Market Data, Non-Commercial License & Charting Attribution */}
        <section className="p-5 sm:p-6 rounded-sm bg-[#131722] border border-[#262C3C] space-y-3">
          <div className="flex items-center gap-2 text-[#60A5FA]">
            <Layers className="w-4 h-4 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[#F5F7FA]">
              2. Market Data, Permitted Use & Charting Attribution
            </h2>
          </div>
          <div className="space-y-3 text-sm leading-relaxed text-[#9BA1B0]">
            <p>
              Charting visualizations on OmegaReplay are powered by{' '}
              <a
                href="https://www.tradingview.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#60A5FA] hover:text-white underline underline-offset-2"
              >
                TradingView Lightweight Charts™
              </a>
              , licensed under the Apache License, Version 2.0 (Copyright © TradingView, Inc.,{' '}
              <a
                href="https://www.tradingview.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#D1D4DC] hover:text-white underline underline-offset-2"
              >
                https://www.tradingview.com/
              </a>
              ).
            </p>
            <p>
              All market data feeds, replay candles, charts, and user-imported MT4/MT5 trade
              statement analytics displayed on OmegaReplay are provided strictly for{' '}
              <strong className="text-[#F3F5F8]">
                personal, non-commercial educational analysis and historical backtesting
              </strong>
              . Visitors and users are strictly prohibited from:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[#9BA1B0]">
              <li>
                Using, scraping, redistributing, sub-licensing, or rebroadcasting any part of the
                website&apos;s content, market data, or charts for commercial purposes without
                securing their own direct licenses from the respective licensors.
              </li>
              <li>
                Using the website, its replay engine, or its charting interfaces in any manner that
                breaches applicable local, national, or international laws or financial regulations.
              </li>
            </ul>
            <p>
              <strong className="text-[#F3F5F8]">Third-Party Trademarks:</strong> MetaTrader, MT4,
              MT5, Deriv, and TradingView are registered trademarks or trademarks of their
              respective owners. OmegaReplay is an independent software application and is not
              affiliated with, endorsed by, or sponsored by MetaQuotes Ltd, Deriv Group, or
              TradingView, Inc.
            </p>
          </div>
        </section>

        {/* Section 3: User Accounts, Statement Uploads & Acceptable Conduct */}
        <section className="space-y-3 text-sm leading-relaxed text-[#9BA1B0]">
          <h2 className="text-base font-semibold text-[#F5F7FA]">
            3. User Responsibilities & Uploaded Statements
          </h2>
          <p>
            You retain full ownership of the trading journal notes, custom strategy playbooks, and
            historical trade reports (HTML/CSV statements) that you import into OmegaReplay. You
            are solely responsible for maintaining the confidentiality of any optional account
            credentials and ensuring you have the right to upload any statement files you process
            through the platform.
          </p>
          <p>
            You agree not to attempt to disrupt, reverse-engineer, overload, or abuse OmegaReplay
            API endpoints, WebSocket proxy routes, or server infrastructure.
          </p>
        </section>

        {/* Section 4: Disclaimer of Warranties & Limitation of Liability */}
        <section className="space-y-3 text-sm leading-relaxed text-[#9BA1B0]">
          <h2 className="text-base font-semibold text-[#F5F7FA]">
            4. Disclaimer of Warranties & Limitation of Liability
          </h2>
          <p>
            OmegaReplay is provided on an &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; basis
            without warranties of any kind, express or implied, including accuracy, completeness,
            or uninterrupted availability of historical or live candle feeds. In no event shall
            OmegaReplay or its operators be liable for any trading losses, lost profits, or
            indirect damages arising from reliance on simulated replay sessions or journal metrics.
          </p>
        </section>

        {/* Section 5: Contact */}
        <section className="pt-4 border-t border-[#1E2330] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#8E95A5]">
          <div>
            Questions regarding these Terms? Contact{' '}
            <a
              href="mailto:admin@omegareplay.com"
              className="text-[#60A5FA] hover:text-white underline underline-offset-2"
              style={MONO}
            >
              admin@omegareplay.com
            </a>
            .
          </div>
          <div className="flex items-center gap-4" style={MONO}>
            <Link href="/privacy" className="text-[#D1D4DC] hover:text-white transition">
              Privacy Policy →
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1C212E] bg-[#0D1018]/90 py-4 px-4 sm:px-6 text-xs text-[#6E7485]">
        <div
          className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2"
          style={MONO}
        >
          <span>© 2026 OmegaReplay (omegareplay.com)</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-white transition">
              Home
            </Link>
            <Link href="/studio" className="hover:text-white transition">
              Replay Studio
            </Link>
            <Link href="/privacy" className="hover:text-white transition">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
