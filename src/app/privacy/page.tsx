import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Lock, HardDrive, Mail } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy — OmegaReplay',
  description:
    'Privacy Policy covering guest localStorage sessions, client-side MT4/MT5 statement parsing, optional account sync, and data deletion on OmegaReplay (omegareplay.com).',
};

const MONO: React.CSSProperties = {
  fontFamily: 'var(--font-plex-mono), ui-monospace, monospace',
  fontVariantNumeric: 'tabular-nums',
};

export default function PrivacyPage() {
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
              LEGAL / PRIVACY POLICY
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

      {/* Main Privacy Document Body */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div className="border-b border-[#1E2330] pb-6 space-y-2">
          <div
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xs bg-[#131722] border border-[#252B3B] text-[11px] text-[#089981]"
            style={MONO}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>LAST UPDATED: DECEMBER 25, 2026</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F5F7FA]">
            Privacy Policy
          </h1>
          <p className="text-sm text-[#8E95A5]">
            This Privacy Policy explains what data OmegaReplay (
            <span className="text-[#D1D4DC]" style={MONO}>
              omegareplay.com
            </span>
            ) processes, how guest browser storage and optional synced accounts work, and how you
            control or delete your data.
          </p>
        </div>

        {/* Section 1: Local Browser Storage (Guest Sandbox Mode) */}
        <section className="p-5 sm:p-6 rounded-sm bg-[#131722] border border-[#262C3C] space-y-3">
          <div className="flex items-center gap-2 text-[#60A5FA]">
            <HardDrive className="w-4 h-4 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[#F5F7FA]">
              1. Local Browser Storage (Guest Sandbox Sessions)
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#9BA1B0]">
            OmegaReplay allows visitors to use the Bar Replay Studio in guest{' '}
            <strong className="text-[#F3F5F8]">Sandbox Mode</strong> without creating an account.
            When operating as a guest, your workspace preferences (theme, font scale, sidebar
            layout), chart drawings, simulated backtest sessions, and local journal entries are
            stored directly inside your web browser&apos;s{' '}
            <code className="px-1.5 py-0.5 rounded-xs bg-[#0B0E14] border border-[#252A38] text-xs text-[#D1D4DC]">
              localStorage
            </code>
            . This local data stays on your device and can be cleared at any time through the
            application controls or your browser settings.
          </p>
        </section>

        {/* Section 2: Client-Side Parsing of Uploaded MT4/MT5 Reports */}
        <section className="space-y-2.5 text-sm leading-relaxed text-[#9BA1B0]">
          <h2 className="text-base font-semibold text-[#F5F7FA]">
            2. Client-Side Parsing of MT4 / MT5 Trade Statements
          </h2>
          <p>
            When you import a MetaTrader 4 or MetaTrader 5 (<strong className="text-[#F3F5F8]">MT4 / MT5</strong>)
            HTML or CSV account statement into OmegaReplay, the report file is parsed client-side
            in your browser to extract closed trade records (timestamps, symbols, lot sizes, entry
            and exit prices, commissions, swaps, and profit/loss). OmegaReplay never requests your
            live brokerage master trading password or withdrawal credentials.
          </p>
        </section>

        {/* Section 3: Optional Account Storage for Synced Journals & Sessions */}
        <section className="space-y-2.5 text-sm leading-relaxed text-[#9BA1B0]">
          <h2 className="text-base font-semibold text-[#F5F7FA]">
            3. Optional Account Registration & Cloud Sync
          </h2>
          <p>
            If you choose to register a user account to save and synchronize your trading journal,
            strategy playbooks, reflections, chart drawings, and multi-session backtest history
            across devices, we store your authentication identifier (such as email address or
            OAuth profile ID) along with the trading journal and replay records you explicitly save
            to your account. We do not sell your personal information or trading logs to third
            parties.
          </p>
        </section>

        {/* Section 4: Hosting, Security & Operational Logs */}
        <section className="space-y-2.5 text-sm leading-relaxed text-[#9BA1B0]">
          <h2 className="text-base font-semibold text-[#F5F7FA]">
            4. Standard Hosting & Operational Analytics Logs
          </h2>
          <p>
            Like standard web applications, our cloud hosting and database infrastructure collect
            routine operational telemetry — including IP addresses, request timestamps, HTTP status
            codes, and browser user-agent strings — strictly to maintain uptime, enforce API
            rate-limiting on candle feeds, diagnose errors, and protect the platform against abuse.
          </p>
        </section>

        {/* Section 5: Data Deletion & Contact */}
        <section className="p-5 sm:p-6 rounded-sm bg-[#131722] border border-[#262C3C] space-y-3">
          <div className="flex items-center gap-2 text-[#089981]">
            <Mail className="w-4 h-4 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[#F5F7FA]">
              5. Your Data Rights & Deletion Requests
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#9BA1B0]">
            You may export or delete your locally stored trades and sessions directly inside the
            workspace at any time. To request complete deletion of an optional synced account and
            all associated cloud-stored records, or for any privacy inquiries, email us at{' '}
            <a
              href="mailto:admin@omegareplay.com"
              className="text-[#60A5FA] hover:text-white underline underline-offset-2"
              style={MONO}
            >
              admin@omegareplay.com
            </a>
            . Deletion requests are processed promptly, typically within 7 business days.
          </p>
        </section>

        {/* Bottom Cross-Link */}
        <section className="pt-4 border-t border-[#1E2330] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#8E95A5]">
          <div>
            Contact:{' '}
            <a
              href="mailto:admin@omegareplay.com"
              className="text-[#60A5FA] hover:text-white underline underline-offset-2"
              style={MONO}
            >
              admin@omegareplay.com
            </a>
          </div>
          <div className="flex items-center gap-4" style={MONO}>
            <Link href="/terms" className="text-[#D1D4DC] hover:text-white transition">
              Terms of Use →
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
            <Link href="/terms" className="hover:text-white transition">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
