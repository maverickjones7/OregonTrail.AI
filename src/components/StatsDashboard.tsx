import React from 'react';
import { AggregateStats } from '../engine/oregonTrail';
import { ChimpBrainState } from '../engine/chimpAtlas';

interface StatsDashboardProps {
  agg: AggregateStats;
  brain: ChimpBrainState;
  gensPerSec: number;
}

function pct(successes: number, attempts: number): number {
  if (attempts === 0) return 0;
  return Math.round((successes / attempts) * 100);
}

export const StatsDashboard: React.FC<StatsDashboardProps> = ({
  agg,
  brain,
  gensPerSec,
}) => {
  const avgMiles =
    agg.totalRuns > 0 ? Math.round(agg.totalMilesAllRuns / agg.totalRuns) : 0;
  const winRate =
    agg.totalRuns > 0 ? Math.round((agg.victories / agg.totalRuns) * 100) : 0;

  const decisionRows = [
    {
      label: 'Caulk & Float River',
      metric: agg.decisions.caulk,
      tone: 'bg-sky-400',
    },
    {
      label: 'Hire River Ferry',
      metric: agg.decisions.ferry,
      tone: 'bg-emerald-400',
    },
    {
      label: 'Ford River Direct',
      metric: agg.decisions.ford,
      tone: 'bg-amber-400',
    },
    {
      label: 'Hunting Expeditions',
      metric: agg.decisions.hunt,
      tone: 'bg-teal-400',
    },
    {
      label: 'Rest & Healing',
      metric: agg.decisions.rest,
      tone: 'bg-violet-400',
    },
    {
      label: 'Fort Resupply',
      metric: agg.decisions.fortRestock,
      tone: 'bg-amber-300',
    },
    {
      label: 'Steady Pace',
      metric: agg.decisions.steadyPace,
      tone: 'bg-emerald-500',
    },
    {
      label: 'Grueling Pace',
      metric: agg.decisions.gruelingPace,
      tone: 'bg-rose-400',
    },
  ];

  // SVG learning curve over recent runs
  const history = agg.history.slice(-30);
  const chartW = 360;
  const chartH = 88;

  const milesPoints = history
    .map((h, i) => {
      const x = history.length === 1 ? chartW / 2 : (i / (history.length - 1)) * chartW;
      const y = chartH - (Math.min(2040, h.miles) / 2040) * (chartH - 12) - 6;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col h-full min-h-0 gap-3 overflow-y-auto pr-0.5">
      {/* Top Aggregate KPI Grid */}
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-[#121821] border border-white/10 rounded-lg p-2.5">
          <div className="text-[11px] text-slate-400">Avg Miles</div>
          <div className="text-lg font-mono font-semibold tabular-nums text-slate-100 mt-0.5">
            {avgMiles.toLocaleString()}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-500">
            Best {agg.bestMiles.toLocaleString()} mi
          </div>
        </div>

        <div className="bg-[#121821] border border-white/10 rounded-lg p-2.5">
          <div className="text-[11px] text-slate-400">Oregon Win Rate</div>
          <div className="text-lg font-mono font-semibold tabular-nums text-emerald-400 mt-0.5">
            {winRate}%
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-500">
            {agg.victories} / {agg.totalRuns} runs
          </div>
        </div>

        <div className="bg-[#121821] border border-white/10 rounded-lg p-2.5">
          <div className="text-[11px] text-slate-400">Throughput</div>
          <div className="text-lg font-mono font-semibold tabular-nums text-amber-400 mt-0.5">
            {gensPerSec.toFixed(1)}/s
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-500">
            Gen {brain.generation}
          </div>
        </div>

        <div className="bg-[#121821] border border-white/10 rounded-lg p-2.5">
          <div className="text-[11px] text-slate-400">Punishments</div>
          <div className="text-lg font-mono font-semibold tabular-nums text-rose-400 mt-0.5">
            {brain.totalPunishments}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-500">
            {brain.totalRewards} rewards
          </div>
        </div>
      </div>

      {/* Total Supplies Consumed Across All Runs */}
      <div className="bg-[#121821] border border-white/10 rounded-lg p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-200">
            Total Supplies Consumed (All Runs)
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            Q-States: {Object.keys(brain.qTable).length}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2 text-xs font-mono tabular-nums">
          <div>
            <div className="text-[11px] font-sans text-slate-400">Food Eaten</div>
            <div className="text-slate-100 font-semibold">
              {agg.totalSuppliesConsumed.foodLbs.toLocaleString()} lbs
            </div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-slate-400">Ammo Fired</div>
            <div className="text-slate-100 font-semibold">
              {agg.totalSuppliesConsumed.bullets.toLocaleString()} rds
            </div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-slate-400">Spare Parts</div>
            <div className="text-slate-100 font-semibold">
              {agg.totalSuppliesConsumed.spareParts.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-slate-400">Cash Spent</div>
            <div className="text-slate-100 font-semibold">
              ${agg.totalSuppliesConsumed.cashSpent.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Learning Curve: Miles Traveled Per Generation */}
      <div className="bg-[#121821] border border-white/10 rounded-lg p-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-slate-200">
            Miles Traveled Across Generations
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            Goal 2,040 mi
          </span>
        </div>
        {history.length === 0 ? (
          <div className="h-[88px] flex items-center justify-center text-xs text-slate-500">
            Complete Generation 1 to plot learning progress.
          </div>
        ) : (
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-[88px]">
            {/* 2040 goal line */}
            <line
              x1={0}
              y1={6}
              x2={chartW}
              y2={6}
              stroke="rgba(16, 185, 129, 0.35)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            {/* 1020 midpoint */}
            <line
              x1={0}
              y1={chartH / 2}
              x2={chartW}
              y2={chartH / 2}
              stroke="rgba(148, 163, 184, 0.14)"
              strokeWidth="1"
            />
            {history.length > 1 && (
              <polyline
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2"
                points={milesPoints}
              />
            )}
            {history.map((h, i) => {
              const x =
                history.length === 1
                  ? chartW / 2
                  : (i / (history.length - 1)) * chartW;
              const y =
                chartH - (Math.min(2040, h.miles) / 2040) * (chartH - 12) - 6;
              return (
                <circle
                  key={`${h.generation}-${i}`}
                  cx={x}
                  cy={y}
                  r={h.victory ? 3.5 : 2.3}
                  fill={h.victory ? '#10B981' : '#F59E0B'}
                />
              );
            })}
          </svg>
        )}
      </div>

      {/* Survival Decision Success Rates */}
      <div className="bg-[#121821] border border-white/10 rounded-lg p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-200">
            Survival Decision Success Rates
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            Success / Attempts
          </span>
        </div>
        <div className="space-y-2">
          {decisionRows.map((row) => {
            const rate = pct(row.metric.successes, row.metric.attempts);
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300">{row.label}</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {rate}%{' '}
                    <span className="text-slate-500">
                      ({row.metric.successes}/{row.metric.attempts})
                    </span>
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${row.tone} transition-all duration-200`}
                    style={{ width: `${row.metric.attempts > 0 ? rate : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
