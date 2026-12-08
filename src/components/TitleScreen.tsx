import React, { useState } from 'react';
import { Profession } from '../engine/oregonTrail';

interface TitleScreenProps {
  savedGeneration: number;
  savedAvgMiles: number;
  savedWinRate: number;
  profession: Profession;
  onSelectProfession: (p: Profession) => void;
  onStart: () => void;
  onResetBrain: () => void;
}

const BACKDROP_SRC = '/src/assets/images/oregon_trail_backdrop_1796219356230.jpg';
const CHIMP_EMBLEM_SRC = '/src/assets/images/chimp_pioneer_emblem_1796219356761.jpg';

export const TitleScreen: React.FC<TitleScreenProps> = ({
  savedGeneration,
  savedAvgMiles,
  savedWinRate,
  profession,
  onSelectProfession,
  onStart,
  onResetBrain,
}) => {
  const [backdropErr, setBackdropErr] = useState(false);
  const [emblemErr, setEmblemErr] = useState(false);

  return (
    <div className="fixed inset-0 bg-[#0D1117] text-[#E6EDF3] overflow-hidden flex flex-col justify-between">
      {/* Illustrated Key-Art Backdrop */}
      {!backdropErr ? (
        <img
          src={BACKDROP_SRC}
          alt="Covered wagon crossing the Oregon Trail prairie at twilight"
          referrerPolicy="no-referrer"
          onError={() => setBackdropErr(true)}
          className="absolute inset-0 w-full h-full object-cover object-right select-none"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 75% 45%, rgba(217, 119, 6, 0.25), transparent 55%), linear-gradient(120deg, #0D1117 30%, #1E293B 100%)',
          }}
        />
      )}

      {/* Measured contrast scrim preserving right-side wagon & mountain art */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0D1117] via-[#0D1117]/82 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0D1117]/90 via-transparent to-[#0D1117]/40 pointer-events-none" />

      {/* Main Left-Anchored Content */}
      <div className="relative z-10 flex-1 flex items-center px-8 md:px-16 max-w-2xl">
        <div className="w-full space-y-6">
          {/* Bespoke Inline SVG Frontier + Connectome Title Lockup */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl overflow-hidden border border-amber-500/35 bg-[#121821] shrink-0 flex items-center justify-center">
              {!emblemErr ? (
                <img
                  src={CHIMP_EMBLEM_SRC}
                  alt="ChimpBNA Pioneer Emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <svg viewBox="0 0 40 40" className="w-10 h-10 text-amber-400">
                  <circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <circle cx="14" cy="17" r="2.2" fill="currentColor" />
                  <circle cx="26" cy="17" r="2.2" fill="currentColor" />
                  <path d="M 14 25 Q 20 29 26 25" fill="none" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              )}
            </div>

            <svg
              viewBox="0 0 360 72"
              className="h-16 w-auto max-w-full"
              role="img"
              aria-label="ChimpBNA: The Oregon Trail"
            >
              <path
                d="M 2 14 L 18 14 M 2 14 L 10 8"
                stroke="#F59E0B"
                strokeWidth="1.6"
                fill="none"
                strokeLinecap="round"
              />
              <text
                x="26"
                y="17"
                fill="#F59E0B"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="1.6"
              >
                CHIMPANZEE BRAINNETOME RL
              </text>
              <text
                x="0"
                y="50"
                fill="#F8FAFC"
                fontSize="34"
                fontWeight="700"
                fontFamily="Fraunces, Georgia, serif"
              >
                The Oregon Trail
              </text>
              <line x1="0" y1="62" x2="220" y2="62" stroke="rgba(245, 158, 11, 0.45)" strokeWidth="1.5" />
            </svg>
          </div>

          <p className="text-sm md:text-base text-slate-300 leading-relaxed max-w-lg text-balance">
            A 21-region ChimpBNA neural connectome plays the original 1990 MS-DOS
            OREGON.EXE from Archive.org—learning from river disasters, starvation,
            tombstones, and your direct punishment across generations.
          </p>

          {/* Profession Selector (1990 Start Choice) */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-400">
              Starting Expedition Outfit
            </div>
            <div className="grid grid-cols-3 gap-2.5 max-w-md">
              {(
                [
                  { id: 'banker', label: 'Banker', cash: '$1,600' },
                  { id: 'carpenter', label: 'Carpenter', cash: '$800' },
                  { id: 'farmer', label: 'Farmer', cash: '$400' },
                ] as const
              ).map((opt) => {
                const active = profession === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectProfession(opt.id)}
                    className={`px-3 py-2.5 rounded-lg text-left transition-colors border cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400/70 text-amber-100'
                        : 'bg-[#121821]/85 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold whitespace-nowrap">
                      {opt.label}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                      {opt.cash}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Action + Optional Reset */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={onStart}
              className="px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0D1117] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {savedGeneration > 1 ? `Resume Generation ${savedGeneration}` : 'Start Simulation'}
            </button>

            {savedGeneration > 1 && (
              <button
                type="button"
                onClick={onResetBrain}
                className="px-4 py-3 rounded-lg border border-white/15 hover:border-white/30 text-slate-300 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Reset Brain
              </button>
            )}
          </div>

          {savedGeneration > 1 && (
            <div className="text-xs font-mono tabular-nums text-slate-400 flex items-center gap-2">
              <span>Learned Memory Active</span>
              <span aria-hidden="true">·</span>
              <span>Gen {savedGeneration}</span>
              <span aria-hidden="true">·</span>
              <span>Avg {savedAvgMiles} mi</span>
              <span aria-hidden="true">·</span>
              <span>Win Rate {savedWinRate}%</span>
            </div>
          )}
        </div>
      </div>

      {/* Single Flat Control Hint Line */}
      <div className="relative z-10 px-8 md:px-16 py-4 text-xs font-mono text-slate-400">
        Enter Start · Space Pause · S Step · P Punish · R Reward · M Mute
      </div>
    </div>
  );
};
