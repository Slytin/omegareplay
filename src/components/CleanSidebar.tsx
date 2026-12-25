'use client';

import React from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Calendar,
  Layers,
  Compass,
  Wallet,
  FlaskConical,
  GraduationCap,
  TrendingUp,
  RefreshCw,
  ArrowLeft,
  X,
} from 'lucide-react';

export type DemoNavTab =
  | 'dashboard'
  | 'calendar'
  | 'trades'
  | 'analyses'
  | 'accounts'
  | 'backtesting'
  | 'mentorship';

interface NavItem {
  id: DemoNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'trades', label: 'Trades', icon: Layers },
  { id: 'analyses', label: 'Analyses', icon: Compass },
  { id: 'accounts', label: 'Accounts', icon: Wallet },
  { id: 'backtesting', label: 'Backtesting', icon: FlaskConical },
  { id: 'mentorship', label: 'Mentorship', icon: GraduationCap },
];

interface CleanSidebarProps {
  activeTab: DemoNavTab;
  onSelectTab: (tab: DemoNavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  tradeCount?: number;
  accountName?: string;
  onOpenSyncModal: () => void;
}

export const CleanSidebar: React.FC<CleanSidebarProps> = ({
  activeTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  tradeCount = 0,
  accountName = 'MT5 #8492015',
  onOpenSyncModal,
}) => {
  return (
    <>
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-48 h-full bg-[#0b0d11] border-r border-white/[0.07] flex flex-col shrink-0 transition-transform duration-200 ease-in-out lg:static lg:h-full lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Compact Brand Header */}
        <div className="h-11 px-3 border-b border-white/[0.07] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <TrendingUp className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-bold tracking-tight text-white">
              TradingJournal
            </span>
          </div>

          <button
            onClick={onCloseMobile}
            className="p-1 text-zinc-400 hover:text-white rounded lg:hidden"
            title="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-2 py-2.5 space-y-0.5 overflow-y-auto font-sans">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badgeValue =
              item.id === 'trades' && tradeCount > 0 ? tradeCount : item.badge;

            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition group cursor-pointer ${
                  isActive
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon
                    className={`w-3.5 h-3.5 transition ${
                      isActive
                        ? 'text-zinc-950'
                        : 'text-zinc-400 group-hover:text-white'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>

                {badgeValue && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-semibold ${
                      isActive
                        ? 'bg-zinc-900 text-white'
                        : 'bg-white/[0.06] text-zinc-400'
                    }`}
                  >
                    {badgeValue}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Compact Bottom Status & Actions */}
        <div className="p-2 border-t border-white/[0.07] space-y-1.5 bg-black/20 shrink-0">
          <div className="px-2 py-1.5 rounded-lg bg-white/[0.02] border border-white/[0.06]">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-zinc-500">MT5 Terminal</span>
              <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Live
              </span>
            </div>
            <div className="text-[11px] font-mono font-semibold text-zinc-200 truncate mt-0.5">
              {accountName}
            </div>
          </div>

          <button
            onClick={onOpenSyncModal}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-bold transition cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Sync MT5</span>
          </button>

          <Link
            href="/"
            className="w-full flex items-center justify-center gap-1 px-2 py-1 rounded text-zinc-500 hover:text-zinc-300 text-[11px] hover:bg-white/[0.03] transition"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Classic View</span>
          </Link>
        </div>
      </aside>
    </>
  );
};
