'use client';

import React, { useState } from 'react';
import { PlaybookStrategy } from '@/types/playbook';
import { MetaTraderTrade } from '@/types/trade';
import {
  X,
  BookOpen,
  Plus,
  CheckCircle2,
  TrendingUp,
  Target,
  Sparkles,
  BarChart3,
  Layers,
  Award
} from 'lucide-react';

interface PlaybookManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  playbooks: PlaybookStrategy[];
  onAddPlaybook: (playbook: PlaybookStrategy) => void;
  trades: MetaTraderTrade[];
}

export function PlaybookManagerModal({
  isOpen,
  onClose,
  playbooks,
  onAddPlaybook,
  trades
}: PlaybookManagerModalProps) {
  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string>(
    playbooks[0]?.id || ''
  );
  const [isCreating, setIsCreating] = useState<boolean>(false);

  // New playbook form state
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newTargetRR, setNewTargetRR] = useState('2.5');
  const [newSession, setNewSession] = useState<'All' | 'Asian' | 'London' | 'New York' | 'Overlap'>('All');
  const [newSymbols, setNewSymbols] = useState('EURUSD, XAUUSD');
  const [newRuleInput, setNewRuleInput] = useState('');
  const [newRulesList, setNewRulesList] = useState<string[]>([
    'HTF directional bias confirmed',
    'Clear liquidity pool swept',
    'Risk strictly under 1% of equity'
  ]);
  const [newColor, setNewColor] = useState('#10B981');

  if (!isOpen) return null;

  // Calculate live statistics for each playbook based on current trades
  const getPlaybookStats = (playbookName: string) => {
    const matchingTrades = trades.filter(
      (t) => t.setup && t.setup.toLowerCase() === playbookName.toLowerCase()
    );

    const totalTrades = matchingTrades.length;
    const winningTrades = matchingTrades.filter((t) => t.netProfit > 0).length;
    const losingTrades = matchingTrades.filter((t) => t.netProfit < 0).length;
    const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
    const netProfit = matchingTrades.reduce((acc, t) => acc + t.netProfit, 0);

    const grossProfit = matchingTrades
      .filter((t) => t.netProfit > 0)
      .reduce((acc, t) => acc + t.netProfit, 0);
    const grossLoss = Math.abs(
      matchingTrades
        .filter((t) => t.netProfit < 0)
        .reduce((acc, t) => acc + t.netProfit, 0)
    );

    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.9 : 0;

    return {
      totalTrades,
      winningTrades,
      losingTrades,
      winRate,
      netProfit,
      profitFactor
    };
  };

  const selectedPlaybook = playbooks.find((p) => p.id === selectedPlaybookId) || playbooks[0];
  const selectedStats = selectedPlaybook ? getPlaybookStats(selectedPlaybook.name) : null;

  const handleAddRule = () => {
    if (newRuleInput.trim()) {
      setNewRulesList([...newRulesList, newRuleInput.trim()]);
      setNewRuleInput('');
    }
  };

  const handleRemoveRule = (index: number) => {
    setNewRulesList(newRulesList.filter((_, i) => i !== index));
  };

  const handleSavePlaybook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const newPlaybook: PlaybookStrategy = {
      id: `pb-${Date.now()}`,
      name: newName.trim(),
      description: newDescription.trim() || 'Custom trading strategy',
      targetRR: parseFloat(newTargetRR) || 2.0,
      preferredSession: newSession,
      preferredSymbols: newSymbols
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
      rules: newRulesList,
      color: newColor,
      createdAt: new Date().toISOString()
    };

    onAddPlaybook(newPlaybook);
    setSelectedPlaybookId(newPlaybook.id);
    setIsCreating(false);
    // Reset form
    setNewName('');
    setNewDescription('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-wide">Strategy Manager</h2>
              <p className="text-xs text-zinc-400">
                Define rule-based trading strategies, track strategy win-rates, and execute disciplined trades.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Left Sidebar: Strategy List */}
            <div className="md:col-span-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                  Strategies ({playbooks.length})
                </span>
                <button
                  onClick={() => setIsCreating(!isCreating)}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Strategy
                </button>
              </div>

              <div className="flex flex-col gap-2 overflow-y-auto max-h-[420px] pr-1">
                {playbooks.map((pb) => {
                  const stats = getPlaybookStats(pb.name);
                  const isSelected = !isCreating && selectedPlaybookId === pb.id;

                  return (
                    <button
                      key={pb.id}
                      onClick={() => {
                        setSelectedPlaybookId(pb.id);
                        setIsCreating(false);
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-all ${
                        isSelected
                          ? 'bg-zinc-900 border-emerald-500/50 shadow-md ring-1 ring-emerald-500/20'
                          : 'bg-zinc-900/40 border-zinc-800/80 hover:bg-zinc-900/70 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: pb.color }}
                          />
                          <span className="font-semibold text-sm text-zinc-100">{pb.name}</span>
                        </div>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                          1:{pb.targetRR} RR
                        </span>
                      </div>

                      <p className="text-xs text-zinc-400 line-clamp-1 mb-2">{pb.description}</p>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-zinc-800/60 font-mono">
                        <span className="text-zinc-500">{stats.totalTrades} trades</span>
                        <span className={stats.winRate >= 50 ? 'text-emerald-400 font-semibold' : 'text-zinc-400'}>
                          {stats.winRate.toFixed(1)}% WR
                        </span>
                        <span className={stats.netProfit >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                          {stats.netProfit >= 0 ? '+' : ''}${stats.netProfit.toFixed(2)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Pane: Strategy Details or Create Form */}
            <div className="md:col-span-7 flex flex-col">
              {isCreating ? (
                /* Create New Strategy Form */
                <form onSubmit={handleSavePlaybook} className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      <h3 className="font-bold text-white text-base">Create Strategy</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCreating(false)}
                      className="text-xs text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">Strategy Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ICT 2022 Mentorship Model"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">Description & Thesis</label>
                    <textarea
                      rows={2}
                      placeholder="Core logic, confluence criteria, and execution mechanics..."
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500 resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">Target R:R</label>
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        value={newTargetRR}
                        onChange={(e) => setNewTargetRR(e.target.value)}
                        className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">Preferred Session</label>
                      <select
                        value={newSession}
                        onChange={(e) => setNewSession(e.target.value as any)}
                        className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value="All">All Sessions</option>
                        <option value="London">London</option>
                        <option value="New York">New York</option>
                        <option value="Overlap">Overlap</option>
                        <option value="Asian">Asian</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">Symbols (Comma-separated)</label>
                    <input
                      type="text"
                      placeholder="EURUSD, XAUUSD, US30"
                      value={newSymbols}
                      onChange={(e) => setNewSymbols(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">Execution Checklist Rules</label>
                    <div className="flex gap-2 mb-2">
                      <input
                        type="text"
                        placeholder="Add a required rule (e.g. Invalidation behind key swing)"
                        value={newRuleInput}
                        onChange={(e) => setNewRuleInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddRule();
                          }
                        }}
                        className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={handleAddRule}
                        className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-xs font-semibold"
                      >
                        Add Rule
                      </button>
                    </div>

                    <div className="flex flex-col gap-1.5 max-h-32 overflow-y-auto">
                      {newRulesList.map((rule, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs bg-zinc-950 px-2.5 py-1.5 rounded border border-zinc-800">
                          <span className="text-zinc-300 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            {rule}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveRule(idx)}
                            className="text-zinc-500 hover:text-rose-400"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 mt-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-md transition-colors text-sm"
                  >
                    Save & Activate Strategy
                  </button>
                </form>
              ) : selectedPlaybook ? (
                /* Selected Playbook Overview & Performance Cards */
                <div className="flex flex-col gap-4">
                  {/* Title & Badge */}
                  <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-xl">
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full"
                          style={{ backgroundColor: selectedPlaybook.color }}
                        />
                        <h3 className="font-bold text-white text-lg">{selectedPlaybook.name}</h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                        Target 1:{selectedPlaybook.targetRR} RR
                      </span>
                    </div>

                    <p className="text-xs text-zinc-300 leading-relaxed mb-4">
                      {selectedPlaybook.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
                        Session: <strong className="text-zinc-200">{selectedPlaybook.preferredSession}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
                        Pairs: <strong className="text-zinc-200">{selectedPlaybook.preferredSymbols.join(', ')}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Real-time Strategy Performance Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-zinc-900/50 border border-zinc-800/80 rounded-xl">
                      <div className="flex items-center gap-1.5 text-zinc-400 text-xs mb-1">
                        <Layers className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Trades Taken</span>
                      </div>
                      <span className="text-lg font-bold text-white font-mono">
                        {selectedStats?.totalTrades || 0}
                      </span>
                    </div>

                    <div className="p-3 bg-zinc-900/50 border border-zinc-800/80 rounded-xl">
                      <div className="flex items-center gap-1.5 text-zinc-400 text-xs mb-1">
                        <Award className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Win Rate</span>
                      </div>
                      <span className="text-lg font-bold text-emerald-400 font-mono">
                        {selectedStats ? selectedStats.winRate.toFixed(1) : '0.0'}%
                      </span>
                    </div>

                    <div className="p-3 bg-zinc-900/50 border border-zinc-800/80 rounded-xl">
                      <div className="flex items-center gap-1.5 text-zinc-400 text-xs mb-1">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Net Profit</span>
                      </div>
                      <span className={`text-lg font-bold font-mono ${
                        (selectedStats?.netProfit || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}>
                        {(selectedStats?.netProfit || 0) >= 0 ? '+' : ''}$
                        {selectedStats ? selectedStats.netProfit.toFixed(2) : '0.00'}
                      </span>
                    </div>

                    <div className="p-3 bg-zinc-900/50 border border-zinc-800/80 rounded-xl">
                      <div className="flex items-center gap-1.5 text-zinc-400 text-xs mb-1">
                        <Target className="w-3.5 h-3.5 text-purple-400" />
                        <span>Profit Factor</span>
                      </div>
                      <span className="text-lg font-bold text-white font-mono">
                        {selectedStats?.profitFactor.toFixed(2) || '0.00'}
                      </span>
                    </div>
                  </div>

                  {/* Rules Checklist */}
                  <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-xl">
                    <h4 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      Execution Checklist & Rules ({selectedPlaybook.rules.length})
                    </h4>

                    <div className="flex flex-col gap-2">
                      {selectedPlaybook.rules.map((rule, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2.5 p-2 rounded-lg bg-zinc-950/60 border border-zinc-800/60 text-xs text-zinc-200"
                        >
                          <span className="w-5 h-5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span className="leading-relaxed">{rule}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
