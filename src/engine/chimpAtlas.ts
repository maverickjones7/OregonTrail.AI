// Chimpanzee Brainnetome Atlas (ChimpBNA) Connectome & Reinforcement Learning Engine
// Modeled after the parcellation hierarchy of ChimpBNA (Frontal, Parietal, Temporal, Occipital, Limbic, Subcortical/Insular)

export type LobeName =
  | 'Frontal'
  | 'Parietal'
  | 'Temporal'
  | 'Occipital'
  | 'Limbic'
  | 'Subcortical';

export interface BrainRegionDef {
  id: string;
  code: string;
  name: string;
  lobe: LobeName;
  role: string;
  // Normalized anatomical coordinates (0..100) for lateral chimp brain projection
  x: number;
  y: number;
  // Radial angle index for connectogram ordering
  ringOrder: number;
}

export interface ConnectomeEdge {
  id: string;
  source: string;
  target: string;
  strength: number; // 0.2 .. 1.0
  pathway: string;
}

export interface RegionRuntimeState {
  weight: number; // 0.25 .. 2.0 (synaptic gain)
  activation: number; // 0 .. 1
  pulseType: 'idle' | 'firing' | 'reward' | 'punish';
  punishments: number;
  rewards: number;
  lastDelta: number;
  lastLesson: string;
}

export interface LearnedLesson {
  id: string;
  generation: number;
  day: number;
  context: string;
  action: string;
  outcome: string;
  delta: number;
  regions: string[];
  type: 'punish' | 'reward';
}

export interface ChimpBrainState {
  generation: number;
  epsilon: number; // exploration rate (decays as generations & experience grow)
  totalSteps: number;
  totalRewards: number;
  totalPunishments: number;
  cumulativeScore: number;
  qTable: Record<string, Record<string, number>>;
  regions: Record<string, RegionRuntimeState>;
  edges: ConnectomeEdge[];
  lessons: LearnedLesson[];
  activeCircuit: string[];
  lastDecisionSummary: string;
  lastContextKey: string;
  lastAction: string;
}

export const LOBE_COLORS: Record<LobeName, string> = {
  Frontal: '#F59E0B',
  Parietal: '#38BDF8',
  Temporal: '#A78BFA',
  Occipital: '#2DD4BF',
  Limbic: '#FB7185',
  Subcortical: '#34D399',
};

export const CHIMP_BRAIN_REGIONS: BrainRegionDef[] = [
  // Frontal Lobe (Anterior-Superior Left/Right)
  {
    id: 'SFG_dorsal',
    code: 'SFG.d',
    name: 'Superior Frontal Gyrus',
    lobe: 'Frontal',
    role: 'Long-range Oregon milestone planning & departure foresight',
    x: 28,
    y: 26,
    ringOrder: 0,
  },
  {
    id: 'MFG_dlpfc',
    code: 'MFG.dl',
    name: 'Dorsolateral Prefrontal (DLPFC)',
    lobe: 'Frontal',
    role: 'Executive pace & ration allocation under resource stress',
    x: 21,
    y: 38,
    ringOrder: 1,
  },
  {
    id: 'OFC_ventral',
    code: 'OFC.v',
    name: 'Orbitofrontal Cortex',
    lobe: 'Frontal',
    role: 'Risk vs. reward calculation at river crossings & fort trades',
    x: 17,
    y: 56,
    ringOrder: 2,
  },
  {
    id: 'IFG_operc',
    code: 'IFG.op',
    name: 'Inferior Frontal Gyrus',
    lobe: 'Frontal',
    role: 'Inhibitory brake suppressing reckless grueling/ford impulses',
    x: 29,
    y: 52,
    ringOrder: 3,
  },
  {
    id: 'PrG_motor',
    code: 'PrG.m',
    name: 'Primary Motor Cortex',
    lobe: 'Frontal',
    role: 'Wagon steering, oxen drive & frontier rifle aim execution',
    x: 44,
    y: 24,
    ringOrder: 4,
  },

  // Parietal Lobe (Superior-Posterior)
  {
    id: 'PoG_sensory',
    code: 'PoG.s',
    name: 'Postcentral Somatosensory',
    lobe: 'Parietal',
    role: 'Cold weather, frostbite & wagon jolting feedback',
    x: 53,
    y: 23,
    ringOrder: 5,
  },
  {
    id: 'SPL_spatial',
    code: 'SPL.sp',
    name: 'Superior Parietal Lobule',
    lobe: 'Parietal',
    role: 'Prairie terrain & hunting target trajectory estimation',
    x: 64,
    y: 25,
    ringOrder: 6,
  },
  {
    id: 'IPL_depth',
    code: 'IPL.dp',
    name: 'Inferior Parietal Lobule',
    lobe: 'Parietal',
    role: 'River depth & current velocity spatial judgment',
    x: 67,
    y: 41,
    ringOrder: 7,
  },
  {
    id: 'PCun_orient',
    code: 'PCun.o',
    name: 'Precuneus',
    lobe: 'Parietal',
    role: 'Route progress tracking toward Willamette Valley',
    x: 75,
    y: 31,
    ringOrder: 8,
  },

  // Occipital Lobe (Posterior Pole)
  {
    id: 'MVOcC_vis',
    code: 'MVOcC',
    name: 'Medial Ventral Occipital',
    lobe: 'Occipital',
    role: 'Prey silhouette detection & landmark horizon scanning',
    x: 84,
    y: 48,
    ringOrder: 9,
  },
  {
    id: 'LOcC_lat',
    code: 'LOcC.l',
    name: 'Lateral Occipital Cortex',
    lobe: 'Occipital',
    role: 'Weather visibility & wagon axle hazard inspection',
    x: 83,
    y: 62,
    ringOrder: 10,
  },

  // Temporal Lobe (Inferior-Lateral)
  {
    id: 'STG_aud',
    code: 'STG.a',
    name: 'Superior Temporal Gyrus',
    lobe: 'Temporal',
    role: 'River rapids roar & storm wind auditory warning',
    x: 52,
    y: 53,
    ringOrder: 11,
  },
  {
    id: 'MTG_sem',
    code: 'MTG.s',
    name: 'Middle Temporal Gyrus',
    lobe: 'Temporal',
    role: 'Disease symptom recognition (Dysentery, Cholera, Fever)',
    x: 46,
    y: 65,
    ringOrder: 12,
  },
  {
    id: 'ITG_form',
    code: 'ITG.f',
    name: 'Inferior Temporal Gyrus',
    lobe: 'Temporal',
    role: 'Supply & spare part inventory categorization',
    x: 59,
    y: 72,
    ringOrder: 13,
  },

  // Limbic Lobe (Medial Arc)
  {
    id: 'CG_acc',
    code: 'CG.acc',
    name: 'Anterior Cingulate Cortex',
    lobe: 'Limbic',
    role: 'Conflict & mistake error-monitoring surge on bad outcomes',
    x: 37,
    y: 38,
    ringOrder: 14,
  },
  {
    id: 'Hipp_mem',
    code: 'Hipp',
    name: 'Hippocampus',
    lobe: 'Limbic',
    role: 'Episodic memory of past river disasters & fort prices',
    x: 41,
    y: 56,
    ringOrder: 15,
  },
  {
    id: 'PhG_ctx',
    code: 'PhG',
    name: 'Parahippocampal Gyrus',
    lobe: 'Limbic',
    role: 'Landmark context encoding (Fort Laramie, Snake River)',
    x: 56,
    y: 58,
    ringOrder: 16,
  },

  // Subcortical & Insular
  {
    id: 'INS_intero',
    code: 'INS',
    name: 'Insular Cortex',
    lobe: 'Subcortical',
    role: 'Hunger, exhaustion & party suffering interoception',
    x: 35,
    y: 48,
    ringOrder: 17,
  },
  {
    id: 'Amyg_fear',
    code: 'Amyg',
    name: 'Amygdala',
    lobe: 'Subcortical',
    role: 'Aversive punishment conditioning & fatal risk avoidance',
    x: 33,
    y: 63,
    ringOrder: 18,
  },
  {
    id: 'Str_reward',
    code: 'Str.v',
    name: 'Ventral Striatum (NAcc)',
    lobe: 'Subcortical',
    role: 'Dopamine reward prediction & hunting / travel drive',
    x: 43,
    y: 45,
    ringOrder: 19,
  },
  {
    id: 'Tha_relay',
    code: 'Tha',
    name: 'Thalamus',
    lobe: 'Subcortical',
    role: 'Sensory-to-cortex gating across trail encounters',
    x: 50,
    y: 43,
    ringOrder: 20,
  },
];

export const INITIAL_EDGES: ConnectomeEdge[] = [
  { id: 'e1', source: 'MVOcC_vis', target: 'SPL_spatial', strength: 0.72, pathway: 'Dorsal Visual Stream' },
  { id: 'e2', source: 'MVOcC_vis', target: 'ITG_form', strength: 0.68, pathway: 'Ventral Recognition Stream' },
  { id: 'e3', source: 'IPL_depth', target: 'OFC_ventral', strength: 0.65, pathway: 'Fronto-Parietal Risk Circuit' },
  { id: 'e4', source: 'STG_aud', target: 'Amyg_fear', strength: 0.6, pathway: 'Acoustic Threat Relay' },
  { id: 'e5', source: 'INS_intero', target: 'CG_acc', strength: 0.75, pathway: 'Salience Error Network' },
  { id: 'e6', source: 'Amyg_fear', target: 'OFC_ventral', strength: 0.7, pathway: 'Aversive Value Update' },
  { id: 'e7', source: 'Amyg_fear', target: 'IFG_operc', strength: 0.62, pathway: 'Punishment Action Inhibition' },
  { id: 'e8', source: 'Hipp_mem', target: 'MFG_dlpfc', strength: 0.74, pathway: 'Episodic Strategy Recall' },
  { id: 'e9', source: 'PhG_ctx', target: 'Hipp_mem', strength: 0.78, pathway: 'Landmark Memory Loop' },
  { id: 'e10', source: 'CG_acc', target: 'MFG_dlpfc', strength: 0.8, pathway: 'Cognitive Control Adjustment' },
  { id: 'e11', source: 'Str_reward', target: 'PrG_motor', strength: 0.72, pathway: 'Dopaminergic Action Drive' },
  { id: 'e12', source: 'MFG_dlpfc', target: 'SFG_dorsal', strength: 0.76, pathway: 'Long-Horizon Planning' },
  { id: 'e13', source: 'OFC_ventral', target: 'Str_reward', strength: 0.69, pathway: 'Expected Value Integration' },
  { id: 'e14', source: 'Tha_relay', target: 'INS_intero', strength: 0.66, pathway: 'Thalamo-Insular Relay' },
  { id: 'e15', source: 'SPL_spatial', target: 'PrG_motor', strength: 0.71, pathway: 'Visuomotor Aim Pathway' },
  { id: 'e16', source: 'MTG_sem', target: 'INS_intero', strength: 0.64, pathway: 'Illness Interoception' },
  { id: 'e17', source: 'PoG_sensory', target: 'CG_acc', strength: 0.58, pathway: 'Fatigue Conflict Signal' },
  { id: 'e18', source: 'PCun_orient', target: 'SFG_dorsal', strength: 0.67, pathway: 'Spatial Goal Alignment' },
  { id: 'e19', source: 'LOcC_lat', target: 'IPL_depth', strength: 0.61, pathway: 'Terrain Depth Assessment' },
];

const STORAGE_KEY = 'chimpbna_oregon_trail_brain_v1';

export function createInitialBrain(): ChimpBrainState {
  const regions: Record<string, RegionRuntimeState> = {};
  for (const r of CHIMP_BRAIN_REGIONS) {
    regions[r.id] = {
      weight: 1.0,
      activation: 0.12,
      pulseType: 'idle',
      punishments: 0,
      rewards: 0,
      lastDelta: 0,
      lastLesson: 'Naive baseline synapse — awaiting trail experience.',
    };
  }

  return {
    generation: 1,
    epsilon: 0.38, // Gen 1 makes exploratory mistakes so it can be punished and learn!
    totalSteps: 0,
    totalRewards: 0,
    totalPunishments: 0,
    cumulativeScore: 0,
    qTable: {},
    regions,
    edges: INITIAL_EDGES.map((e) => ({ ...e })),
    lessons: [],
    activeCircuit: ['MFG_dlpfc', 'Str_reward', 'PrG_motor'],
    lastDecisionSummary: 'Awaiting departure from Independence, Missouri.',
    lastContextKey: 'init',
    lastAction: 'none',
  };
}

export function loadSavedBrain(): ChimpBrainState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ChimpBrainState;
    if (!parsed || !parsed.regions || !parsed.qTable) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveBrain(brain: ChimpBrainState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(brain));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSavedBrain(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

// Q-learning action selection using ChimpBNA circuit weighting
export function selectActionFromBrain<T extends string>(
  brain: ChimpBrainState,
  contextKey: string,
  validActions: T[],
  circuitRegions: string[],
  naivePriorBias?: Partial<Record<T, number>>
): { action: T; wasExploration: boolean; qSnapshot: Record<string, number> } {
  if (!brain.qTable[contextKey]) {
    const initEntry: Record<string, number> = {};
    for (const a of validActions) {
      initEntry[a] = naivePriorBias?.[a] ?? 0;
    }
    brain.qTable[contextKey] = initEntry;
  } else {
    for (const a of validActions) {
      if (brain.qTable[contextKey][a] === undefined) {
        brain.qTable[contextKey][a] = naivePriorBias?.[a] ?? 0;
      }
    }
  }

  const qRow = brain.qTable[contextKey];

  // Modulate Q-values slightly by active ChimpBNA region weights (plasticity!)
  const avgWeight =
    circuitRegions.reduce((acc, id) => acc + (brain.regions[id]?.weight ?? 1), 0) /
    Math.max(1, circuitRegions.length);

  // Decay epsilon smoothly as steps accumulate
  const effectiveEpsilon = Math.max(0.04, brain.epsilon * Math.exp(-brain.totalSteps / 260));
  const explore = Math.random() < effectiveEpsilon;

  let chosen: T = validActions[0];
  if (explore) {
    chosen = validActions[Math.floor(Math.random() * validActions.length)];
  } else {
    let bestScore = -Infinity;
    for (const a of validActions) {
      // Higher amygdala/IFG weight amplifies avoidance of negative Q actions
      const rawQ = qRow[a] ?? 0;
      const weightedQ = rawQ < 0 ? rawQ * (0.75 + 0.35 * (brain.regions['Amyg_fear']?.weight ?? 1)) : rawQ * avgWeight;
      const tieBreak = (Math.random() - 0.5) * 0.25;
      if (weightedQ + tieBreak > bestScore) {
        bestScore = weightedQ + tieBreak;
        chosen = a;
      }
    }
  }

  // Activate circuit regions in brain state
  for (const id of Object.keys(brain.regions)) {
    const reg = brain.regions[id];
    reg.activation = Math.max(0.08, reg.activation * 0.65);
    if (reg.pulseType === 'firing') reg.pulseType = 'idle';
  }
  for (const id of circuitRegions) {
    if (brain.regions[id]) {
      brain.regions[id].activation = 0.92;
      brain.regions[id].pulseType = 'firing';
    }
  }
  brain.activeCircuit = [...circuitRegions];
  brain.lastContextKey = contextKey;
  brain.lastAction = chosen;
  brain.totalSteps += 1;

  return {
    action: chosen,
    wasExploration: explore,
    qSnapshot: { ...qRow },
  };
}

// Apply reinforcement reward (+) or punishment (-) to Q-table and ChimpBNA regions
export function reinforceBrain(
  brain: ChimpBrainState,
  params: {
    contextKey: string;
    action: string;
    rewardDelta: number; // positive = reward, negative = punishment
    regions: string[];
    outcomeText: string;
    day: number;
    nextContextMaxQ?: number;
  }
): void {
  const { contextKey, action, rewardDelta, regions, outcomeText, day, nextContextMaxQ = 0 } = params;
  const alpha = 0.42;
  const gamma = 0.85;

  if (!brain.qTable[contextKey]) {
    brain.qTable[contextKey] = { [action]: 0 };
  }
  const currentQ = brain.qTable[contextKey][action] ?? 0;
  const target = rewardDelta + gamma * nextContextMaxQ;
  brain.qTable[contextKey][action] = Number((currentQ + alpha * (target - currentQ)).toFixed(2));

  const isPunish = rewardDelta < 0;
  brain.cumulativeScore += rewardDelta;

  if (isPunish) {
    brain.totalPunishments += 1;
    // Error-monitoring & aversive regions always respond to punishment
    const punishRegions = Array.from(new Set([...regions, 'CG_acc', 'Amyg_fear']));
    for (const id of punishRegions) {
      const reg = brain.regions[id];
      if (!reg) continue;
      reg.punishments += 1;
      reg.lastDelta = rewardDelta;
      reg.activation = 1.0;
      reg.pulseType = 'punish';
      // Amygdala & ACC grow more sensitive when punished; reckless drive region dampens slightly
      if (id === 'Amyg_fear' || id === 'CG_acc' || id === 'IFG_operc' || id === 'Hipp_mem') {
        reg.weight = Math.min(2.0, Number((reg.weight + 0.08).toFixed(2)));
      } else {
        reg.weight = Math.max(0.35, Number((reg.weight - 0.05).toFixed(2)));
      }
      reg.lastLesson = outcomeText;
    }
    brain.activeCircuit = punishRegions;
  } else if (rewardDelta > 0) {
    brain.totalRewards += 1;
    const rewardRegions = Array.from(new Set([...regions, 'Str_reward']));
    for (const id of rewardRegions) {
      const reg = brain.regions[id];
      if (!reg) continue;
      reg.rewards += 1;
      reg.lastDelta = rewardDelta;
      reg.activation = 1.0;
      reg.pulseType = 'reward';
      reg.weight = Math.min(2.0, Number((reg.weight + 0.05).toFixed(2)));
      reg.lastLesson = outcomeText;
    }
    brain.activeCircuit = rewardRegions;
  }

  // Update connectome edge strengths connecting active regions
  const regionSet = new Set(brain.activeCircuit);
  for (const edge of brain.edges) {
    if (regionSet.has(edge.source) || regionSet.has(edge.target)) {
      const shift = isPunish ? (edge.target === 'Amyg_fear' || edge.source === 'Amyg_fear' ? 0.04 : -0.02) : 0.03;
      edge.strength = Math.max(0.2, Math.min(1.0, Number((edge.strength + shift).toFixed(2))));
    }
  }

  brain.lessons.unshift({
    id: `${brain.generation}-${day}-${Math.random().toString(36).slice(2, 7)}`,
    generation: brain.generation,
    day,
    context: contextKey,
    action,
    outcome: outcomeText,
    delta: rewardDelta,
    regions: [...brain.activeCircuit],
    type: isPunish ? 'punish' : 'reward',
  });
  if (brain.lessons.length > 40) {
    brain.lessons.length = 40;
  }
}

export function prepareNextGeneration(brain: ChimpBrainState): ChimpBrainState {
  const nextRegions: Record<string, RegionRuntimeState> = {};
  for (const [id, r] of Object.entries(brain.regions)) {
    nextRegions[id] = {
      ...r,
      activation: 0.15,
      pulseType: 'idle',
      lastDelta: 0,
    };
  }
  return {
    ...brain,
    generation: brain.generation + 1,
    epsilon: Math.max(0.06, Number((brain.epsilon * 0.72).toFixed(3))),
    regions: nextRegions,
    activeCircuit: ['SFG_dorsal', 'Hipp_mem', 'MFG_dlpfc'],
    lastDecisionSummary: `Generation ${brain.generation + 1} initialized with ${brain.lessons.length} stored lessons.`,
  };
}
