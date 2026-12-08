import React, { useMemo, useState } from 'react';
import {
  BrainRegionDef,
  CHIMP_BRAIN_REGIONS,
  ChimpBrainState,
  LOBE_COLORS,
  LobeName,
} from '../engine/chimpAtlas';
import { ChevronDown, ChevronRight, ThumbsDown, ThumbsUp } from 'lucide-react';

interface ChimpAtlasPanelProps {
  brain: ChimpBrainState;
  mode: 'atlas' | 'connectogram';
  selectedRegionId: string;
  onSelectRegion: (id: string) => void;
  onStimulateRegion: (regionId: string, delta: number) => void;
}

const LOBES: LobeName[] = [
  'Frontal',
  'Parietal',
  'Temporal',
  'Occipital',
  'Limbic',
  'Subcortical',
];

export const ChimpAtlasPanel: React.FC<ChimpAtlasPanelProps> = ({
  brain,
  mode,
  selectedRegionId,
  onSelectRegion,
  onStimulateRegion,
}) => {
  const [expandedLobes, setExpandedLobes] = useState<Record<LobeName, boolean>>({
    Frontal: true,
    Parietal: false,
    Temporal: false,
    Occipital: false,
    Limbic: true,
    Subcortical: true,
  });

  const regionsByLobe = useMemo(() => {
    const map: Record<LobeName, BrainRegionDef[]> = {
      Frontal: [],
      Parietal: [],
      Temporal: [],
      Occipital: [],
      Limbic: [],
      Subcortical: [],
    };
    for (const r of CHIMP_BRAIN_REGIONS) {
      map[r.lobe].push(r);
    }
    return map;
  }, []);

  const selectedDef =
    CHIMP_BRAIN_REGIONS.find((r) => r.id === selectedRegionId) ?? CHIMP_BRAIN_REGIONS[1];
  const selectedRuntime = brain.regions[selectedDef.id];
  const activeSet = useMemo(() => new Set(brain.activeCircuit), [brain.activeCircuit]);

  const toggleLobe = (lobe: LobeName) => {
    setExpandedLobes((prev) => ({ ...prev, [lobe]: !prev[lobe] }));
  };

  // Connectogram geometry helpers
  const cx = 140;
  const cy = 128;
  const ringR = 96;
  const totalNodes = CHIMP_BRAIN_REGIONS.length;
  const nodePositions = useMemo(() => {
    const pos: Record<string, { x: number; y: number; angle: number }> = {};
    CHIMP_BRAIN_REGIONS.forEach((r, idx) => {
      const angle = (idx / totalNodes) * Math.PI * 2 - Math.PI / 2;
      pos[r.id] = {
        x: cx + Math.cos(angle) * ringR,
        y: cy + Math.sin(angle) * ringR,
        angle,
      };
    });
    return pos;
  }, [totalNodes]);

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* Upper Split: Left Hierarchical ChimpBNA Tree + Right Anatomical / Connectogram SVG */}
      <div className="grid grid-cols-12 gap-3 flex-1 min-h-0">
        {/* Hierarchical Region Tree (mirrors ChimpBNA left sidebar) */}
        <div className="col-span-5 bg-[#121821] border border-white/10 rounded-lg p-2.5 overflow-y-auto min-h-0">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
            <span className="text-xs font-semibold text-slate-200">ChimpBNA Hierarchy</span>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {CHIMP_BRAIN_REGIONS.length} ROIs
            </span>
          </div>

          <div className="space-y-1">
            {LOBES.map((lobe) => {
              const isOpen = expandedLobes[lobe];
              const lobeColor = LOBE_COLORS[lobe];
              const items = regionsByLobe[lobe];
              const lobePunish = items.reduce(
                (acc, r) => acc + (brain.regions[r.id]?.punishments ?? 0),
                0
              );

              return (
                <div key={lobe}>
                  <button
                    type="button"
                    onClick={() => toggleLobe(lobe)}
                    className="w-full flex items-center justify-between px-1.5 py-1 text-left rounded hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: lobeColor }}
                      />
                      <span className="text-xs font-medium text-slate-200 truncate">
                        {lobe}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                      {lobePunish > 0 ? `-${lobePunish}` : items.length}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="pl-4 mt-0.5 space-y-0.5">
                      {items.map((reg) => {
                        const rt = brain.regions[reg.id];
                        const isSelected = reg.id === selectedDef.id;
                        const isActive = activeSet.has(reg.id);
                        const isPunished = rt?.pulseType === 'punish';
                        const isRewarded = rt?.pulseType === 'reward';

                        return (
                          <button
                            key={reg.id}
                            type="button"
                            onClick={() => onSelectRegion(reg.id)}
                            className={`w-full flex items-center justify-between px-2 py-1 rounded text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/40'
                                : isPunished
                                ? 'bg-red-500/15 text-red-200'
                                : isRewarded
                                ? 'bg-emerald-500/15 text-emerald-200'
                                : isActive
                                ? 'bg-white/10 text-slate-100'
                                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                            }`}
                          >
                            <span className="text-[11px] font-mono truncate">
                              {reg.code}
                            </span>
                            <span className="text-[10px] font-mono tabular-nums shrink-0 ml-1">
                              w{(rt?.weight ?? 1).toFixed(2)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Anatomical Brain Atlas OR Structural Connectogram */}
        <div className="col-span-7 bg-[#121821] border border-white/10 rounded-lg p-2.5 flex flex-col min-h-0">
          <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
            <span className="text-xs font-semibold text-slate-200">
              {mode === 'atlas'
                ? 'Pan troglodytes Cortical Atlas'
                : 'Structural Connectogram'}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              ε {brain.epsilon.toFixed(2)}
            </span>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center relative">
            {mode === 'atlas' ? (
              <svg
                viewBox="0 0 100 92"
                className="w-full h-full max-h-[250px]"
                aria-label="Chimpanzee Brainnetome Atlas lateral brain view"
              >
                <defs>
                  <radialGradient id="brainGlow" cx="50%" cy="45%" r="55%">
                    <stop offset="0%" stopColor="#1E293B" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#0D1117" stopOpacity="0.95" />
                  </radialGradient>
                </defs>

                {/* Stylized Chimpanzee Lateral Cerebral Hemisphere & Cerebellum Silhouette */}
                <path
                  d="M 14 54 C 12 36, 22 18, 46 16 C 68 14, 86 28, 90 48 C 92 60, 84 70, 74 71 C 70 71, 66 69, 60 72 C 52 75, 42 74, 34 69 C 24 67, 15 62, 14 54 Z"
                  fill="url(#brainGlow)"
                  stroke="rgba(148, 163, 184, 0.35)"
                  strokeWidth="0.9"
                />
                {/* Cerebellum & Brainstem */}
                <path
                  d="M 61 72 C 67 80, 81 80, 84 71 C 80 68, 69 68, 61 72 Z"
                  fill="#161F2C"
                  stroke="rgba(148, 163, 184, 0.25)"
                  strokeWidth="0.7"
                />
                {/* Sylvian & Central Sulci */}
                <path
                  d="M 46 16 C 45 28, 43 37, 40 44"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.22)"
                  strokeWidth="0.7"
                  strokeDasharray="1.5 1.5"
                />
                <path
                  d="M 28 53 C 38 49, 52 46, 68 45"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.22)"
                  strokeWidth="0.7"
                  strokeDasharray="1.5 1.5"
                />

                {/* White-matter Connectome Tracts */}
                {brain.edges.map((edge) => {
                  const s = CHIMP_BRAIN_REGIONS.find((r) => r.id === edge.source);
                  const t = CHIMP_BRAIN_REGIONS.find((r) => r.id === edge.target);
                  if (!s || !t) return null;
                  const active = activeSet.has(s.id) && activeSet.has(t.id);
                  const punished =
                    brain.regions[s.id]?.pulseType === 'punish' ||
                    brain.regions[t.id]?.pulseType === 'punish';
                  return (
                    <line
                      key={edge.id}
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      stroke={
                        punished && active
                          ? '#EF4444'
                          : active
                          ? '#F59E0B'
                          : 'rgba(148, 163, 184, 0.16)'
                      }
                      strokeWidth={active ? 1.15 : 0.45 * edge.strength}
                      strokeOpacity={active ? 0.9 : 0.5}
                    />
                  );
                })}

                {/* Parcellated ChimpBNA Nodes */}
                {CHIMP_BRAIN_REGIONS.map((reg) => {
                  const rt = brain.regions[reg.id];
                  const isSelected = reg.id === selectedDef.id;
                  const isActive = activeSet.has(reg.id);
                  const pulse = rt?.pulseType ?? 'idle';
                  const lobeColor = LOBE_COLORS[reg.lobe];
                  const radius = 2.4 + (rt?.weight ?? 1) * 1.15;

                  const fill =
                    pulse === 'punish'
                      ? '#EF4444'
                      : pulse === 'reward'
                      ? '#10B981'
                      : lobeColor;

                  return (
                    <g
                      key={reg.id}
                      className="cursor-pointer"
                      onClick={() => onSelectRegion(reg.id)}
                    >
                      {(isSelected || isActive || pulse !== 'idle') && (
                        <circle
                          cx={reg.x}
                          cy={reg.y}
                          r={radius + 2.2}
                          fill="none"
                          stroke={
                            pulse === 'punish'
                              ? '#EF4444'
                              : pulse === 'reward'
                              ? '#10B981'
                              : '#F59E0B'
                          }
                          strokeWidth={isSelected ? 1.1 : 0.7}
                          strokeOpacity={0.85}
                        />
                      )}
                      <circle
                        cx={reg.x}
                        cy={reg.y}
                        r={radius}
                        fill={fill}
                        fillOpacity={isActive || isSelected ? 0.95 : 0.7}
                        stroke="#0D1117"
                        strokeWidth="0.6"
                      />
                      {(isSelected || isActive) && (
                        <text
                          x={reg.x}
                          y={reg.y - radius - 1.8}
                          textAnchor="middle"
                          fill="#F8FAFC"
                          fontSize="3.3"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {reg.code}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            ) : (
              <svg
                viewBox="0 0 280 256"
                className="w-full h-full max-h-[250px]"
                aria-label="ChimpBNA structural connectogram"
              >
                {/* Outer radial guide ring */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={ringR}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.14)"
                  strokeWidth="1"
                />

                {/* Chord Edges */}
                {brain.edges.map((edge) => {
                  const p1 = nodePositions[edge.source];
                  const p2 = nodePositions[edge.target];
                  if (!p1 || !p2) return null;
                  const active =
                    activeSet.has(edge.source) || activeSet.has(edge.target);
                  const punished =
                    brain.regions[edge.source]?.pulseType === 'punish' ||
                    brain.regions[edge.target]?.pulseType === 'punish';
                  return (
                    <path
                      key={edge.id}
                      d={`M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}`}
                      fill="none"
                      stroke={
                        punished
                          ? '#EF4444'
                          : active
                          ? '#F59E0B'
                          : 'rgba(148, 163, 184, 0.2)'
                      }
                      strokeWidth={active ? 1.9 * edge.strength : 0.85}
                      strokeOpacity={active ? 0.88 : 0.35}
                    />
                  );
                })}

                {/* Radial Region Nodes + Labels */}
                {CHIMP_BRAIN_REGIONS.map((reg) => {
                  const p = nodePositions[reg.id];
                  const rt = brain.regions[reg.id];
                  const isSelected = reg.id === selectedDef.id;
                  const pulse = rt?.pulseType ?? 'idle';
                  const color =
                    pulse === 'punish'
                      ? '#EF4444'
                      : pulse === 'reward'
                      ? '#10B981'
                      : LOBE_COLORS[reg.lobe];
                  const lx = cx + Math.cos(p.angle) * (ringR + 15);
                  const ly = cy + Math.sin(p.angle) * (ringR + 15);

                  return (
                    <g
                      key={reg.id}
                      className="cursor-pointer"
                      onClick={() => onSelectRegion(reg.id)}
                    >
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={isSelected ? 6.5 : 4.2 + (rt?.weight ?? 1) * 1.1}
                        fill={color}
                        stroke={isSelected ? '#FFFFFF' : '#0D1117'}
                        strokeWidth={isSelected ? 1.5 : 1}
                      />
                      <text
                        x={lx}
                        y={ly + 3}
                        textAnchor="middle"
                        fill={isSelected ? '#FDE68A' : '#94A3B8'}
                        fontSize="7.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {reg.code}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Region Inspector + Targeted Operant Conditioning */}
      <div className="bg-[#121821] border border-white/10 rounded-lg p-3 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: LOBE_COLORS[selectedDef.lobe] }}
              />
              <span className="font-semibold text-slate-100 truncate">
                {selectedDef.name}
              </span>
              <span className="text-slate-500">·</span>
              <span className="font-mono text-slate-400">{selectedDef.lobe} Lobe</span>
            </div>
            <p className="text-xs text-slate-400 mt-1 line-clamp-1">
              {selectedDef.role}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onStimulateRegion(selectedDef.id, 15)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Reward & strengthen this brain region"
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>Reward</span>
            </button>
            <button
              type="button"
              onClick={() => onStimulateRegion(selectedDef.id, -20)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Punish & inhibit mistakes in this brain region"
            >
              <ThumbsDown className="w-3.5 h-3.5" />
              <span>Punish</span>
            </button>
          </div>
        </div>

        <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums text-slate-400">
          <span>Weight: {(selectedRuntime?.weight ?? 1).toFixed(2)}</span>
          <span className="text-emerald-400">Rewards: {selectedRuntime?.rewards ?? 0}</span>
          <span className="text-red-400">Punished: {selectedRuntime?.punishments ?? 0}</span>
          <span className="truncate max-w-[200px] text-slate-300 font-sans">
            {selectedRuntime?.lastLesson}
          </span>
        </div>
      </div>
    </div>
  );
};
