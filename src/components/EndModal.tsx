import React from 'react';
import { ChimpBrainState } from '../engine/chimpAtlas';
import { TrailRunState } from '../engine/oregonTrail';

interface EndModalProps {
  mode: 'paused' | 'victory' | 'game_over';
  run: TrailRunState;
  brain: ChimpBrainState;
  onResume: () => void;
  onNextGeneration: () => void;
  onResetBrain: () => void;
  onReturnTitle: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({
  mode,
  run,
  brain,
  onResume,
  onNextGeneration,
  onResetBrain,
  onReturnTitle,
}) => {
  const survivors = run.party.filter((p) => p.alive).length;
  const recentLessons = brain.lessons.slice(0, 3);

  const heading =
    mode === 'paused'
      ? 'Simulation Paused'
      : mode === 'victory'
      ? 'Willamette Valley Reached'
      : 'Expedition Lost';

  const subtitle =
    mode === 'paused'
      ? `Generation ${brain.generation} halted at Mile ${run.miles.toLocaleString()} (Day ${run.day}).`
      : mode === 'victory'
      ? `ChimpBNA guided ${survivors}/5 party members 2,040 miles in ${run.day} days.`
      : `Expedition ended at Mile ${run.miles.toLocaleString()} on Day ${run.day}. Punishments stored in Hippocampus & Amygdala.`;

  return (
    <div className="fixed inset-0 z-50 bg-[#0D1117]/80 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#161E29] border border-white/15 rounded-xl p-6 space-y-5">
        <div>
          <div className="text-xs font-mono text-amber-400">
            Generation {brain.generation} Summary
          </div>
          <h2 className="text-2xl font-display font-bold text-slate-100 mt-1">
            {heading}
          </h2>
          <p className="text-sm text-slate-300 mt-1.5">{subtitle}</p>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-4 gap-2.5 bg-[#0D1117] border border-white/10 rounded-lg p-3">
          <div>
            <div className="text-[11px] text-slate-400">Distance</div>
            <div className="text-base font-mono font-semibold tabular-nums text-slate-100">
              {run.miles.toLocaleString()} mi
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Survivors</div>
            <div className="text-base font-mono font-semibold tabular-nums text-slate-100">
              {survivors} / 5
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Net RL</div>
            <div
              className={`text-base font-mono font-semibold tabular-nums ${
                run.runNetReward >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {run.runNetReward >= 0 ? '+' : ''}
              {run.runNetReward}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Mistakes</div>
            <div className="text-base font-mono font-semibold tabular-nums text-rose-400">
              {run.runPunishments}
            </div>
          </div>
        </div>

        {/* Top Synaptic Lessons */}
        {recentLessons.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-400">
              Recent Synaptic Updates
            </div>
            <div className="space-y-1.5">
              {recentLessons.map((les) => (
                <div
                  key={les.id}
                  className="text-xs px-3 py-2 rounded bg-[#0D1117] border border-white/10 flex items-center justify-between gap-2"
                >
                  <span className="text-slate-300 truncate">{les.outcome}</span>
                  <span
                    className={`font-mono tabular-nums shrink-0 ${
                      les.delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {les.delta >= 0 ? '+' : ''}
                    {les.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modal Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            {mode === 'paused' ? (
              <button
                type="button"
                onClick={onResume}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0D1117] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Resume
              </button>
            ) : (
              <button
                type="button"
                onClick={onNextGeneration}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0D1117] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Next Generation
              </button>
            )}

            <button
              type="button"
              onClick={onResetBrain}
              className="px-3.5 py-2 rounded-lg border border-white/15 hover:border-white/30 text-slate-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Reset Brain
            </button>
          </div>

          <button
            type="button"
            onClick={onReturnTitle}
            className="px-3 py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            Title Menu
          </button>
        </div>
      </div>
    </div>
  );
};
