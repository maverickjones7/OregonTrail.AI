// 1990 MS-DOS Oregon Trail Simulation Engine paired with ChimpBNA RL Feedback Loop

import {
  ChimpBrainState,
  reinforceBrain,
  selectActionFromBrain,
} from './chimpAtlas';

export type Profession = 'banker' | 'carpenter' | 'farmer';
export type Pace = 'steady' | 'strenuous' | 'grueling' | 'rest';
export type Rations = 'filling' | 'meager' | 'bare_bones';
export type WeatherType = 'clear' | 'hot' | 'rain' | 'cold' | 'blizzard';
export type RiverAction = 'ford' | 'caulk' | 'ferry' | 'wait';

export interface TrailLandmark {
  id: string;
  name: string;
  mile: number;
  type: 'start' | 'river' | 'fort' | 'landmark' | 'destination';
  ferryCost?: number;
  baseDepthFt?: number;
  description: string;
}

export const OREGON_LANDMARKS: TrailLandmark[] = [
  { id: 'independence', name: 'Independence, MO', mile: 0, type: 'start', description: "Matt's General Store & jumping-off point." },
  { id: 'kansas_river', name: 'Kansas River Crossing', mile: 102, type: 'river', ferryCost: 5, baseDepthFt: 3.8, description: 'Wide prairie river with shifting sandbars.' },
  { id: 'big_blue_river', name: 'Big Blue River', mile: 185, type: 'river', ferryCost: 8, baseDepthFt: 4.5, description: 'Steep muddy banks and swift spring current.' },
  { id: 'fort_kearney', name: 'Fort Kearney', mile: 304, type: 'fort', description: 'First U.S. Army supply outpost along the Platte.' },
  { id: 'chimney_rock', name: 'Chimney Rock', mile: 554, type: 'landmark', description: 'Towering clay spire rising above the North Platte.' },
  { id: 'fort_laramie', name: 'Fort Laramie', mile: 640, type: 'fort', description: 'Major fur trading post before the mountain ascent.' },
  { id: 'independence_rock', name: 'Independence Rock', mile: 830, type: 'landmark', description: 'Granite register of westward pioneers.' },
  { id: 'south_pass', name: 'South Pass', mile: 932, type: 'landmark', description: 'Continental Divide gateway across the Rockies.' },
  { id: 'green_river', name: 'Green River Crossing', mile: 1057, type: 'river', ferryCost: 12, baseDepthFt: 5.4, description: 'Deep snowmelt currents sweeping down from the Wind River Range.' },
  { id: 'fort_bridger', name: 'Fort Bridger', mile: 1125, type: 'fort', description: 'Mountain trading station for repairs and dried meat.' },
  { id: 'soda_springs', name: 'Soda Springs', mile: 1285, type: 'landmark', description: 'Mineral-rich bubbling springs in the Bear River Valley.' },
  { id: 'fort_hall', name: 'Fort Hall', mile: 1342, type: 'fort', description: 'Snake River Plain outpost; last major wagon resupply.' },
  { id: 'snake_river', name: 'Snake River Crossing', mile: 1524, type: 'river', ferryCost: 18, baseDepthFt: 6.2, description: 'Treacherous canyon rapids; notoriously fatal for careless fording.' },
  { id: 'fort_boise', name: 'Fort Boise', mile: 1638, type: 'fort', description: 'Hudson Bay outpost bordering the Boise Valley.' },
  { id: 'blue_mountains', name: 'Blue Mountains', mile: 1798, type: 'landmark', description: 'Steep timbered ridges prone to early autumn snows.' },
  { id: 'fort_walla_walla', name: 'Fort Walla Walla', mile: 1855, type: 'fort', description: 'Final outpost overlooking the Columbia Basin.' },
  { id: 'the_dalles', name: 'The Dalles (Columbia)', mile: 1960, type: 'river', ferryCost: 25, baseDepthFt: 7.0, description: 'Turbulent Columbia Gorge narrows before Willamette.' },
  { id: 'willamette', name: 'Willamette Valley, OR', mile: 2040, type: 'destination', description: 'Lush green sanctuary at the end of the Oregon Trail.' },
];

export interface PartyMember {
  id: string;
  name: string;
  isLead: boolean;
  alive: boolean;
  health: number; // 0..100
  ailment: string | null;
}

export interface TrailLogEntry {
  id: string;
  day: number;
  dateStr: string;
  message: string;
  severity: 'info' | 'good' | 'warning' | 'punish' | 'milestone';
  rewardDelta?: number;
}

export interface PendingEncounter {
  type: 'river' | 'fort' | 'hunting';
  landmark: TrailLandmark;
  riverDepthFt?: number;
  riverWidthFt?: number;
  lastAISuggestion?: string;
}

export interface DecisionMetric {
  attempts: number;
  successes: number;
}

export interface RunHistoryRecord {
  generation: number;
  miles: number;
  days: number;
  survivors: number;
  victory: boolean;
  netReward: number;
  foodConsumed: number;
  bulletsConsumed: number;
  cashSpent: number;
  punishments: number;
}

export interface AggregateStats {
  totalRuns: number;
  victories: number;
  totalMilesAllRuns: number;
  bestMiles: number;
  totalSuppliesConsumed: {
    foodLbs: number;
    bullets: number;
    spareParts: number;
    cashSpent: number;
  };
  decisions: {
    ford: DecisionMetric;
    caulk: DecisionMetric;
    ferry: DecisionMetric;
    hunt: DecisionMetric;
    rest: DecisionMetric;
    fortRestock: DecisionMetric;
    steadyPace: DecisionMetric;
    gruelingPace: DecisionMetric;
  };
  history: RunHistoryRecord[];
}

export interface TrailRunState {
  status: 'active' | 'victory' | 'game_over';
  profession: Profession;
  day: number;
  startMonth: number; // 3 = March .. 6 = June
  miles: number;
  nextLandmarkIdx: number;
  pace: Pace;
  rations: Rations;
  weather: WeatherType;
  temperatureF: number;

  // Inventory
  cash: number;
  foodLbs: number;
  oxen: number;
  clothingSets: number;
  bullets: number;
  spareParts: {
    wheels: number;
    axles: number;
    tongues: number;
  };

  // Party
  party: PartyMember[];
  partyHealthAvg: number; // 0..100
  healthMilestoneAwarded: Set<number>; // mile thresholds rewarded

  // Per-run consumption & RL tracking
  runSuppliesConsumed: {
    foodLbs: number;
    bullets: number;
    spareParts: number;
    cashSpent: number;
  };
  runNetReward: number;
  runPunishments: number;
  lastEventType: 'none' | 'travel' | 'reward' | 'punish' | 'river' | 'hunt' | 'milestone' | 'death';
  lastEventMessage: string;
  lastRewardDelta: number;
  pendingEncounter: PendingEncounter | null;
  huntingResultPreview: {
    shotsFired: number;
    meatGained: number;
    active: boolean;
  } | null;

  logs: TrailLogEntry[];
}

const AGGREGATE_STORAGE_KEY = 'chimpbna_oregon_aggregate_stats_v1';

export function createInitialAggregateStats(): AggregateStats {
  return {
    totalRuns: 0,
    victories: 0,
    totalMilesAllRuns: 0,
    bestMiles: 0,
    totalSuppliesConsumed: {
      foodLbs: 0,
      bullets: 0,
      spareParts: 0,
      cashSpent: 0,
    },
    decisions: {
      ford: { attempts: 0, successes: 0 },
      caulk: { attempts: 0, successes: 0 },
      ferry: { attempts: 0, successes: 0 },
      hunt: { attempts: 0, successes: 0 },
      rest: { attempts: 0, successes: 0 },
      fortRestock: { attempts: 0, successes: 0 },
      steadyPace: { attempts: 0, successes: 0 },
      gruelingPace: { attempts: 0, successes: 0 },
    },
    history: [],
  };
}

export function loadAggregateStats(): AggregateStats {
  try {
    const raw = localStorage.getItem(AGGREGATE_STORAGE_KEY);
    if (!raw) return createInitialAggregateStats();
    const parsed = JSON.parse(raw) as AggregateStats;
    if (!parsed || !parsed.decisions) return createInitialAggregateStats();
    return parsed;
  } catch {
    return createInitialAggregateStats();
  }
}

export function saveAggregateStats(stats: AggregateStats): void {
  try {
    localStorage.setItem(AGGREGATE_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function clearAggregateStats(): void {
  try {
    localStorage.removeItem(AGGREGATE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function formatTrailDate(startMonth: number, dayOffset: number): string {
  const baseDate = new Date(1848, startMonth - 1, 1);
  baseDate.setDate(baseDate.getDate() + dayOffset);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[baseDate.getMonth()]} ${baseDate.getDate()}, 1848`;
}

export function getHealthTierLabel(avg: number): 'Good' | 'Fair' | 'Poor' | 'Critical' {
  if (avg >= 72) return 'Good';
  if (avg >= 45) return 'Fair';
  if (avg >= 22) return 'Poor';
  return 'Critical';
}

export function createNewRun(
  profession: Profession,
  brain: ChimpBrainState
): { run: TrailRunState; brain: ChimpBrainState } {
  const startingCash = profession === 'banker' ? 1600 : profession === 'carpenter' ? 800 : 400;

  // ChimpBNA AI chooses initial Matt's General Store allocation strategy!
  const storeStrategies = ['balanced_expedition', 'reckless_cheap', 'food_heavy', 'oxen_rush'] as const;
  const { action: storePlan } = selectActionFromBrain(
    brain,
    `store:init:${profession}`,
    [...storeStrategies],
    ['MFG_dlpfc', 'SFG_dorsal', 'ITG_form', 'PhG_ctx'],
    // Gen 1 naive chimp has no bias toward balanced; may try reckless_cheap and learn via punishment!
    { balanced_expedition: 0, reckless_cheap: 2, food_heavy: 1, oxen_rush: 1 }
  );

  let cash = startingCash;
  let oxen = 4;
  let foodLbs = 400;
  let clothingSets = 4;
  let bullets = 80;
  let wheels = 1;
  let axles = 1;
  let tongues = 1;

  if (storePlan === 'balanced_expedition') {
    oxen = profession === 'farmer' ? 4 : 6;
    foodLbs = profession === 'farmer' ? 650 : 950;
    clothingSets = 6;
    bullets = 140;
    wheels = 2;
    axles = 2;
    tongues = 2;
  } else if (storePlan === 'reckless_cheap') {
    // Classic rookie mistake: under-buys food & spare parts, keeps cash!
    oxen = 2;
    foodLbs = 220;
    clothingSets = 1;
    bullets = 20;
    wheels = 0;
    axles = 0;
    tongues = 0;
  } else if (storePlan === 'food_heavy') {
    oxen = 3;
    foodLbs = 1100;
    clothingSets = 2;
    bullets = 40;
    wheels = 0;
    axles = 1;
    tongues = 0;
  } else if (storePlan === 'oxen_rush') {
    oxen = 8;
    foodLbs = 320;
    clothingSets = 2;
    bullets = 60;
    wheels = 1;
    axles = 0;
    tongues = 1;
  }

  // Cost calculation (1990 Matt's Store pricing: $20/ox, $0.20/lb food, $10/clothing, $2/20 bullets, $10/part)
  const calcCost = () =>
    oxen * 20 +
    Math.round(foodLbs * 0.2) +
    clothingSets * 10 +
    Math.round((bullets / 20) * 2) +
    (wheels + axles + tongues) * 10;

  let cost = calcCost();
  while (cost > cash && foodLbs > 120) {
    foodLbs -= 50;
    cost = calcCost();
  }
  while (cost > cash && oxen > 2) {
    oxen -= 1;
    cost = calcCost();
  }
  while (cost > cash && clothingSets > 1) {
    clothingSets -= 1;
    cost = calcCost();
  }
  while (cost > cash && wheels + axles + tongues > 0) {
    if (tongues > 0) tongues -= 1;
    else if (axles > 0) axles -= 1;
    else wheels -= 1;
    cost = calcCost();
  }
  cash = Math.max(0, cash - cost);

  const party: PartyMember[] = [
    { id: 'p1', name: 'Pan (Chimp Lead)', isLead: true, alive: true, health: 92, ailment: null },
    { id: 'p2', name: 'Koko', isLead: false, alive: true, health: 90, ailment: null },
    { id: 'p3', name: 'Washoe', isLead: false, alive: true, health: 90, ailment: null },
    { id: 'p4', name: 'Nim', isLead: false, alive: true, health: 88, ailment: null },
    { id: 'p5', name: 'Kanzi', isLead: false, alive: true, health: 90, ailment: null },
  ];

  const startMsg = `Matt's General Store (${storePlan.replace('_', ' ')}): Bought ${oxen} oxen, ${foodLbs} lbs food, ${bullets} bullets, ${wheels + axles + tongues} spare parts ($${cost} spent).`;
  brain.lastDecisionSummary = startMsg;

  // Immediate mild reward or warning if store strategy left zero spare parts or tiny food
  if (storePlan === 'reckless_cheap' || (wheels + axles + tongues === 0 && foodLbs < 300)) {
    reinforceBrain(brain, {
      contextKey: `store:init:${profession}`,
      action: storePlan,
      rewardDelta: -10,
      regions: ['MFG_dlpfc', 'ITG_form'],
      outcomeText: `Under-provisioned at Matt's Store (${foodLbs} lbs food, 0 spare parts).`,
      day: 0,
    });
  } else if (storePlan === 'balanced_expedition') {
    reinforceBrain(brain, {
      contextKey: `store:init:${profession}`,
      action: storePlan,
      rewardDelta: 10,
      regions: ['MFG_dlpfc', 'SFG_dorsal'],
      outcomeText: `Well-balanced outfit leaving Independence with ${oxen} oxen & ${foodLbs} lbs food.`,
      day: 0,
    });
  }

  const run: TrailRunState = {
    status: 'active',
    profession,
    day: 1,
    startMonth: 4, // April departure
    miles: 0,
    nextLandmarkIdx: 1,
    pace: 'steady',
    rations: 'filling',
    weather: 'clear',
    temperatureF: 62,
    cash,
    foodLbs,
    oxen,
    clothingSets,
    bullets,
    spareParts: { wheels, axles, tongues },
    party,
    partyHealthAvg: 90,
    healthMilestoneAwarded: new Set<number>(),
    runSuppliesConsumed: {
      foodLbs: 0,
      bullets: 0,
      spareParts: 0,
      cashSpent: cost,
    },
    runNetReward: 0,
    runPunishments: 0,
    lastEventType: 'travel',
    lastEventMessage: startMsg,
    lastRewardDelta: 0,
    pendingEncounter: null,
    huntingResultPreview: null,
    logs: [
      {
        id: 'log-0',
        day: 0,
        dateStr: formatTrailDate(4, 0),
        message: startMsg,
        severity: 'info',
      },
    ],
  };

  return { run, brain };
}

function appendLog(
  run: TrailRunState,
  message: string,
  severity: TrailLogEntry['severity'],
  rewardDelta?: number
) {
  run.logs.unshift({
    id: `log-${run.day}-${Math.random().toString(36).slice(2, 7)}`,
    day: run.day,
    dateStr: formatTrailDate(run.startMonth, run.day),
    message,
    severity,
    rewardDelta,
  });
  if (run.logs.length > 60) {
    run.logs.length = 60;
  }
}

function getTrailContextKey(run: TrailRunState): string {
  const healthTier = getHealthTierLabel(run.partyHealthAvg).toLowerCase();
  const foodTier = run.foodLbs <= 0 ? 'empty' : run.foodLbs < 90 ? 'low' : 'ok';
  const weatherTier = run.weather === 'blizzard' || run.weather === 'cold' ? 'harsh' : 'mild';
  return `trail:${healthTier}:${foodTier}:${weatherTier}`;
}

// Execute 1 simulation day (or resolve active river/fort encounter)
export function stepSimulationDay(
  run: TrailRunState,
  brain: ChimpBrainState,
  agg: AggregateStats
): { runFinished: boolean; eventSignal: 'step' | 'reward' | 'punish' | 'hunt' | 'river' | 'milestone' | 'victory' | 'death' } {
  if (run.status !== 'active') {
    return { runFinished: true, eventSignal: 'step' };
  }

  run.huntingResultPreview = null;
  let eventSignal: 'step' | 'reward' | 'punish' | 'hunt' | 'river' | 'milestone' | 'victory' | 'death' = 'step';

  // 1. If there is a pending River or Fort encounter, ChimpBNA resolves it now!
  if (run.pendingEncounter) {
    const enc = run.pendingEncounter;
    if (enc.type === 'river') {
      const depth = enc.riverDepthFt ?? 4.5;
      const depthBucket = depth >= 5.2 ? 'deep' : depth >= 3.3 ? 'moderate' : 'shallow';
      const cashBucket = run.cash >= (enc.landmark.ferryCost ?? 15) ? 'can_pay' : 'broke';
      const ctxKey = `river:${depthBucket}:${cashBucket}`;

      const validActions: RiverAction[] =
        run.cash >= (enc.landmark.ferryCost ?? 10)
          ? ['ford', 'caulk', 'ferry', 'wait']
          : ['ford', 'caulk', 'wait'];

      const { action } = selectActionFromBrain(
        brain,
        ctxKey,
        validActions,
        ['IPL_depth', 'OFC_ventral', 'Amyg_fear', 'Hipp_mem'],
        // Naive Gen 1 chimp slightly favors ford until punished!
        { ford: 2, caulk: 0, ferry: -1, wait: -1 }
      );

      if (action === 'wait') {
        // Waiting 1 day lowers river depth slightly and consumes daily rations
        enc.riverDepthFt = Math.max(2.4, Number((depth - 0.6).toFixed(1)));
        run.day += 1;
        const waitFood = Math.min(run.foodLbs, 10);
        run.foodLbs -= waitFood;
        run.runSuppliesConsumed.foodLbs += waitFood;
        agg.totalSuppliesConsumed.foodLbs += waitFood;
        const msg = `Waited by ${enc.landmark.name}; water receded to ${enc.riverDepthFt} ft.`;
        run.lastEventType = 'river';
        run.lastEventMessage = msg;
        run.lastRewardDelta = 2;
        brain.lastDecisionSummary = `Wait at ${enc.landmark.name} (depth ${depth} ft).`;
        reinforceBrain(brain, {
          contextKey: ctxKey,
          action: 'wait',
          rewardDelta: depth >= 5.2 ? 6 : -2,
          regions: ['IPL_depth', 'Hipp_mem'],
          outcomeText: msg,
          day: run.day,
        });
        run.runNetReward += depth >= 5.2 ? 6 : -2;
        appendLog(run, msg, 'info', depth >= 5.2 ? 6 : -2);
        return { runFinished: false, eventSignal: 'river' };
      }

      if (action === 'ferry') {
        const ferryCost = enc.landmark.ferryCost ?? 12;
        run.cash = Math.max(0, run.cash - ferryCost);
        run.runSuppliesConsumed.cashSpent += ferryCost;
        agg.totalSuppliesConsumed.cashSpent += ferryCost;
        agg.decisions.ferry.attempts += 1;
        agg.decisions.ferry.successes += 1;
        run.pendingEncounter = null;
        run.nextLandmarkIdx += 1;

        const reward = depth >= 4.8 ? 32 : 18;
        reinforceBrain(brain, {
          contextKey: ctxKey,
          action: 'ferry',
          rewardDelta: reward,
          regions: ['OFC_ventral', 'Hipp_mem', 'Str_reward'],
          outcomeText: `Hired ferry across ${enc.landmark.name} (${depth} ft) safely for $${ferryCost}.`,
          day: run.day,
        });
        run.runNetReward += reward;
        run.lastEventType = 'reward';
        run.lastRewardDelta = reward;
        run.lastEventMessage = `Ferry safely crossed ${enc.landmark.name} (-$${ferryCost}).`;
        brain.lastDecisionSummary = `OFC selected safe Ferry at ${enc.landmark.name}.`;
        appendLog(run, `${run.lastEventMessage} (+${reward} RL)`, 'good', reward);
        return { runFinished: false, eventSignal: 'reward' };
      }

      if (action === 'caulk') {
        agg.decisions.caulk.attempts += 1;
        const failProb = depth > 6.5 ? 0.35 : depth > 4.5 ? 0.14 : 0.05;
        const tipped = Math.random() < failProb;
        run.pendingEncounter = null;
        run.nextLandmarkIdx += 1;

        if (!tipped) {
          agg.decisions.caulk.successes += 1;
          const reward = depth >= 4.0 ? 30 : 22;
          reinforceBrain(brain, {
            contextKey: ctxKey,
            action: 'caulk',
            rewardDelta: reward,
            regions: ['IPL_depth', 'OFC_ventral', 'Str_reward'],
            outcomeText: `Caulked wagon floated cleanly across ${enc.landmark.name} (${depth} ft)!`,
            day: run.day,
          });
          run.runNetReward += reward;
          run.lastEventType = 'reward';
          run.lastRewardDelta = reward;
          run.lastEventMessage = `Caulked & floated across ${enc.landmark.name} (${depth} ft) with zero losses.`;
          brain.lastDecisionSummary = `Caulk & Float succeeded across ${depth} ft rapids.`;
          appendLog(run, `${run.lastEventMessage} (+${reward} RL)`, 'good', reward);
          return { runFinished: false, eventSignal: 'reward' };
        } else {
          // Swamped while caulking high rapids
          const lostFood = Math.min(run.foodLbs, 65);
          run.foodLbs -= lostFood;
          const penalty = -26;
          reinforceBrain(brain, {
            contextKey: ctxKey,
            action: 'caulk',
            rewardDelta: penalty,
            regions: ['IPL_depth', 'Amyg_fear', 'CG_acc'],
            outcomeText: `Swamped caulked wagon in ${depth} ft rapids at ${enc.landmark.name}; lost ${lostFood} lbs food.`,
            day: run.day,
          });
          run.runNetReward += penalty;
          run.runPunishments += 1;
          run.lastEventType = 'punish';
          run.lastRewardDelta = penalty;
          run.lastEventMessage = `Wagon swamped floating ${enc.landmark.name}! Lost ${lostFood} lbs food.`;
          brain.lastDecisionSummary = `Punished: Caulked in ${depth} ft rapids.`;
          appendLog(run, `${run.lastEventMessage} (${penalty} RL)`, 'punish', penalty);
          return { runFinished: false, eventSignal: 'punish' };
        }
      }

      // Action: FORD
      agg.decisions.ford.attempts += 1;
      const fordFailProb = depth <= 2.9 ? 0.04 : depth <= 4.0 ? 0.35 : 0.86;
      const fordFailed = Math.random() < fordFailProb;
      run.pendingEncounter = null;
      run.nextLandmarkIdx += 1;

      if (!fordFailed) {
        agg.decisions.ford.successes += 1;
        const reward = 24;
        reinforceBrain(brain, {
          contextKey: ctxKey,
          action: 'ford',
          rewardDelta: reward,
          regions: ['IPL_depth', 'PrG_motor', 'Str_reward'],
          outcomeText: `Forded shallow ${enc.landmark.name} (${depth} ft) cleanly.`,
          day: run.day,
        });
        run.runNetReward += reward;
        run.lastEventType = 'reward';
        run.lastRewardDelta = reward;
        run.lastEventMessage = `Forded ${enc.landmark.name} (${depth} ft) safely.`;
        brain.lastDecisionSummary = `Shallow ford succeeded at ${depth} ft.`;
        appendLog(run, `${run.lastEventMessage} (+${reward} RL)`, 'good', reward);
        return { runFinished: false, eventSignal: 'reward' };
      } else {
        // Major mistake: fording deep river tips wagon, loses oxen/food & can drown a chimp!
        const lostFood = Math.min(run.foodLbs, 95 + Math.floor(Math.random() * 60));
        run.foodLbs -= lostFood;
        const lostOx = run.oxen > 1 && Math.random() < 0.45 ? 1 : 0;
        run.oxen -= lostOx;
        let drownedName: string | null = null;
        if (depth >= 5.2 && Math.random() < 0.48) {
          const aliveNonLead = run.party.filter((p) => p.alive && !p.isLead);
          const victim = aliveNonLead[0] ?? run.party.find((p) => p.alive);
          if (victim) {
            victim.alive = false;
            victim.health = 0;
            victim.ailment = 'Drowned';
            drownedName = victim.name;
          }
        }
        const penalty = drownedName ? -55 : -38;
        const msg = drownedName
          ? `MISTAKE: Forded ${depth} ft ${enc.landmark.name}! Wagon tipped — ${drownedName} drowned, lost ${lostFood} lbs food.`
          : `MISTAKE: Forded ${depth} ft ${enc.landmark.name}! Wagon overturned — lost ${lostFood} lbs food${lostOx ? ' and 1 ox' : ''}.`;

        reinforceBrain(brain, {
          contextKey: ctxKey,
          action: 'ford',
          rewardDelta: penalty,
          regions: ['IPL_depth', 'OFC_ventral', 'Amyg_fear', 'Hipp_mem'],
          outcomeText: msg,
          day: run.day,
        });
        run.runNetReward += penalty;
        run.runPunishments += 1;
        run.lastEventType = 'punish';
        run.lastRewardDelta = penalty;
        run.lastEventMessage = msg;
        brain.lastDecisionSummary = `PUNISHED (${penalty}): Reckless ford at ${depth} ft!`;
        appendLog(run, `${msg} (${penalty} RL)`, 'punish', penalty);
        return checkPartyVitality(run, brain, agg, drownedName ? 'death' : 'punish');
      }
    }

    if (enc.type === 'fort') {
      // Fort Restock decision
      const needFood = run.foodLbs < 220;
      const needParts = run.spareParts.wheels + run.spareParts.axles + run.spareParts.tongues === 0;
      const fortCtx = `fort:${needFood ? 'low_food' : 'ok_food'}:${run.cash >= 25 ? 'has_cash' : 'broke'}`;
      const fortActions = ['buy_supplies', 'rest_at_fort', 'push_on'] as const;
      const { action } = selectActionFromBrain(
        brain,
        fortCtx,
        [...fortActions],
        ['PhG_ctx', 'MFG_dlpfc', 'ITG_form'],
        { buy_supplies: 1, rest_at_fort: 0, push_on: 1 }
      );

      run.pendingEncounter = null;
      run.nextLandmarkIdx += 1;

      if (action === 'buy_supplies' && run.cash >= 15) {
        agg.decisions.fortRestock.attempts += 1;
        let spent = 0;
        let gainedFood = 0;
        if (needFood || run.foodLbs < 350) {
          const buyLbs = Math.min(250, Math.floor((run.cash * 0.55) / 0.25));
          if (buyLbs >= 20) {
            gainedFood = buyLbs;
            const cost = Math.round(buyLbs * 0.25);
            run.foodLbs += buyLbs;
            run.cash -= cost;
            spent += cost;
          }
        }
        if (needParts && run.cash >= 15) {
          run.spareParts.wheels += 1;
          run.cash -= 15;
          spent += 15;
        }
        if (run.bullets < 40 && run.cash >= 6) {
          run.bullets += 40;
          run.cash -= 6;
          spent += 6;
        }
        run.runSuppliesConsumed.cashSpent += spent;
        agg.totalSuppliesConsumed.cashSpent += spent;

        const goodBuy = spent > 0 && (needFood || needParts);
        if (goodBuy) agg.decisions.fortRestock.successes += 1;
        const delta = goodBuy ? 18 : 6;
        reinforceBrain(brain, {
          contextKey: fortCtx,
          action: 'buy_supplies',
          rewardDelta: delta,
          regions: ['PhG_ctx', 'MFG_dlpfc', 'Str_reward'],
          outcomeText: `Restocked at ${enc.landmark.name}: +${gainedFood} lbs food ($${spent}).`,
          day: run.day,
        });
        run.runNetReward += delta;
        run.lastEventType = 'milestone';
        run.lastRewardDelta = delta;
        run.lastEventMessage = `Resupplied at ${enc.landmark.name} (+${gainedFood} lbs food, $${spent} spent).`;
        brain.lastDecisionSummary = `Fort resupply at ${enc.landmark.name}.`;
        appendLog(run, `${run.lastEventMessage} (+${delta} RL)`, 'milestone', delta);
        return { runFinished: false, eventSignal: 'milestone' };
      } else if (action === 'rest_at_fort') {
        agg.decisions.rest.attempts += 1;
        for (const p of run.party) {
          if (p.alive) {
            p.health = Math.min(100, p.health + 16);
            if (p.health > 65) p.ailment = null;
          }
        }
        recomputeAvgHealth(run);
        agg.decisions.rest.successes += 1;
        const delta = 14;
        reinforceBrain(brain, {
          contextKey: fortCtx,
          action: 'rest_at_fort',
          rewardDelta: delta,
          regions: ['PhG_ctx', 'INS_intero', 'Str_reward'],
          outcomeText: `Rested party at ${enc.landmark.name}; health restored to ${run.partyHealthAvg}%.`,
          day: run.day,
        });
        run.runNetReward += delta;
        run.lastEventType = 'reward';
        run.lastRewardDelta = delta;
        run.lastEventMessage = `Rested at ${enc.landmark.name}; party health improved to ${run.partyHealthAvg}%.`;
        appendLog(run, `${run.lastEventMessage} (+${delta} RL)`, 'good', delta);
        return { runFinished: false, eventSignal: 'reward' };
      } else {
        // Pushed on without buying food while starving!
        const mistake = needFood && run.cash >= 25;
        const delta = mistake ? -20 : 8;
        reinforceBrain(brain, {
          contextKey: fortCtx,
          action: 'push_on',
          rewardDelta: delta,
          regions: ['PhG_ctx', 'MFG_dlpfc'],
          outcomeText: mistake
            ? `Skipped buying food at ${enc.landmark.name} despite low food (${run.foodLbs} lbs) & $${run.cash} cash.`
            : `Passed ${enc.landmark.name} with strong reserves.`,
          day: run.day,
        });
        run.runNetReward += delta;
        if (mistake) {
          run.runPunishments += 1;
          run.lastEventType = 'punish';
          eventSignal = 'punish';
        } else {
          run.lastEventType = 'milestone';
          eventSignal = 'milestone';
        }
        run.lastRewardDelta = delta;
        run.lastEventMessage = mistake
          ? `Mistake: Passed ${enc.landmark.name} without buying needed food!`
          : `Cleared ${enc.landmark.name} cleanly.`;
        appendLog(run, `${run.lastEventMessage} (${delta > 0 ? '+' : ''}${delta} RL)`, mistake ? 'punish' : 'milestone', delta);
        return { runFinished: false, eventSignal };
      }
    }
  }

  // 2. Daily Weather & Temperature Update
  run.day += 1;
  const currentMonth = ((run.startMonth - 1 + Math.floor(run.day / 30)) % 12) + 1;
  const weatherRoll = Math.random();
  if (currentMonth >= 10 || run.miles > 1720) {
    run.weather = weatherRoll < 0.25 ? 'blizzard' : weatherRoll < 0.58 ? 'cold' : 'clear';
    run.temperatureF = run.weather === 'blizzard' ? 19 : run.weather === 'cold' ? 34 : 48;
  } else if (currentMonth >= 6 && currentMonth <= 8) {
    run.weather = weatherRoll < 0.18 ? 'rain' : weatherRoll < 0.5 ? 'hot' : 'clear';
    run.temperatureF = run.weather === 'hot' ? 92 : 76;
  } else {
    run.weather = weatherRoll < 0.2 ? 'rain' : weatherRoll < 0.3 ? 'cold' : 'clear';
    run.temperatureF = run.weather === 'cold' ? 40 : 64;
  }

  // 3. ChimpBNA AI chooses daily action: Pace, Rations, or Hunt!
  const ctxKey = getTrailContextKey(run);
  const dailyActions = [
    'steady_filling',
    'strenuous_meager',
    'grueling_bare',
    'rest_filling',
    'hunt_expedition',
  ] as const;

  const { action: dailyChoice } = selectActionFromBrain(
    brain,
    ctxKey,
    [...dailyActions],
    ['MFG_dlpfc', 'INS_intero', 'Str_reward', 'PrG_motor'],
    // Naive Gen 1 chimp explores reckless pace/bare bones or empty hunting until punished!
    { steady_filling: 0, strenuous_meager: 1, grueling_bare: 2, rest_filling: -1, hunt_expedition: 1 }
  );

  let stepReward = 0;
  let outcomeNote = '';

  if (dailyChoice === 'hunt_expedition') {
    agg.decisions.hunt.attempts += 1;
    if (run.bullets < 5) {
      // Resource exhaustion penalty! Trying to hunt with no bullets
      stepReward = -18;
      run.runPunishments += 1;
      outcomeNote = `MISTAKE: Attempted hunt with only ${run.bullets} bullets — wasted a full trail day!`;
      run.lastEventType = 'punish';
      eventSignal = 'punish';
      run.huntingResultPreview = { shotsFired: 0, meatGained: 0, active: false };
    } else {
      const shots = Math.min(run.bullets, 8 + Math.floor(Math.random() * 9));
      run.bullets -= shots;
      run.runSuppliesConsumed.bullets += shots;
      agg.totalSuppliesConsumed.bullets += shots;

      // Occipital + Parietal + Motor weights improve hunting aim over generations!
      const aimSkill =
        0.48 +
        0.18 *
          ((brain.regions['MVOcC_vis']?.weight ?? 1) +
            (brain.regions['SPL_spatial']?.weight ?? 1) +
            (brain.regions['PrG_motor']?.weight ?? 1) -
            3);
      const hitSuccess = Math.random() < Math.max(0.25, Math.min(0.92, aimSkill));
      const meat = hitSuccess ? 55 + Math.floor(Math.random() * 95) : Math.floor(Math.random() * 14);
      const carriedMeat = Math.min(100, meat); // 1990 wagon carry cap per hunt: 100 lbs
      run.foodLbs += carriedMeat;
      if (carriedMeat >= 40) {
        agg.decisions.hunt.successes += 1;
        stepReward = run.foodLbs < 260 ? 22 : 10;
        outcomeNote = `Hunted bison/deer (${shots} bullets): carried ${carriedMeat} lbs back to wagon.`;
        run.lastEventType = 'hunt';
        eventSignal = 'hunt';
      } else {
        stepReward = -8;
        run.runPunishments += 1;
        outcomeNote = `Poor hunt (${shots} bullets, only ${carriedMeat} lbs meat).`;
        run.lastEventType = 'punish';
        eventSignal = 'punish';
      }
      run.huntingResultPreview = { shotsFired: shots, meatGained: carriedMeat, active: true };
    }
    run.pace = 'rest';
    run.rations = run.foodLbs > 40 ? 'filling' : 'bare_bones';
  } else if (dailyChoice === 'rest_filling') {
    agg.decisions.rest.attempts += 1;
    run.pace = 'rest';
    run.rations = run.foodLbs >= 20 ? 'filling' : 'bare_bones';
    const healed = run.partyHealthAvg < 75;
    for (const p of run.party) {
      if (p.alive) {
        p.health = Math.min(100, p.health + (run.foodLbs > 0 ? 11 : 3));
        if (p.health > 68) p.ailment = null;
      }
    }
    if (healed) {
      agg.decisions.rest.successes += 1;
      stepReward = 14;
      outcomeNote = `Rested wagon to heal sick party (avg health now ${Math.round(run.partyHealthAvg + 9)}%).`;
      run.lastEventType = 'reward';
      eventSignal = 'reward';
    } else {
      stepReward = -4;
      outcomeNote = `Rested unnecessarily while party was already healthy (${run.partyHealthAvg}%).`;
      run.lastEventType = 'travel';
      eventSignal = 'step';
    }
  } else {
    // Traveling day
    if (dailyChoice === 'steady_filling') {
      run.pace = 'steady';
      run.rations = 'filling';
      agg.decisions.steadyPace.attempts += 1;
    } else if (dailyChoice === 'strenuous_meager') {
      run.pace = 'strenuous';
      run.rations = 'meager';
    } else {
      run.pace = 'grueling';
      run.rations = 'bare_bones';
      agg.decisions.gruelingPace.attempts += 1;
    }

    // Check oxen exhaustion
    if (run.oxen <= 0) {
      stepReward -= 26;
      run.runPunishments += 1;
      outcomeNote = 'RESOURCE EXHAUSTION: 0 oxen remaining — wagon stranded!';
      run.lastEventType = 'punish';
      eventSignal = 'punish';
      // Emergency penalty and lose party health
      for (const p of run.party) {
        if (p.alive) p.health = Math.max(0, p.health - 18);
      }
    } else {
      const paceMiles =
        run.pace === 'steady' ? 16 : run.pace === 'strenuous' ? 22 : 27;
      const oxenFactor = Math.min(1.25, 0.55 + run.oxen * 0.14);
      const weatherFactor =
        run.weather === 'blizzard' ? 0.42 : run.weather === 'rain' ? 0.78 : 1.0;
      const milesGained = Math.max(4, Math.round(paceMiles * oxenFactor * weatherFactor));
      run.miles = Math.min(2040, run.miles + milesGained);
      agg.totalMilesAllRuns += milesGained;

      if (run.pace === 'steady' && run.partyHealthAvg >= 50) {
        agg.decisions.steadyPace.successes += 1;
      }
      if (run.pace === 'grueling' && run.partyHealthAvg >= 60) {
        agg.decisions.gruelingPace.successes += 1;
      }

      // Pace & Rations health impact
      const healthBefore = run.partyHealthAvg;
      if (run.pace === 'grueling' && healthBefore < 50) {
        stepReward -= 18;
        run.runPunishments += 1;
        outcomeNote = `MISTAKE: Forced Grueling pace & Bare Bones while party health was ${getHealthTierLabel(healthBefore)}!`;
        run.lastEventType = 'punish';
        eventSignal = 'punish';
      } else {
        stepReward += Math.round(milesGained * 0.28);
        outcomeNote = `Traveled ${milesGained} mi (${run.pace} pace, ${run.rations.replace('_', ' ')} rations).`;
        run.lastEventType = 'travel';
      }
    }
  }

  // 4. Daily Food Consumption & Starvation Penalty
  const aliveCount = run.party.filter((p) => p.alive).length;
  const rationPerPerson = run.rations === 'filling' ? 3 : run.rations === 'meager' ? 2 : 1;
  const foodNeeded = aliveCount * rationPerPerson;
  const foodEaten = Math.min(run.foodLbs, foodNeeded);
  run.foodLbs -= foodEaten;
  run.runSuppliesConsumed.foodLbs += foodEaten;
  agg.totalSuppliesConsumed.foodLbs += foodEaten;

  if (run.foodLbs <= 0) {
    // Resource Exhaustion Penalty: Starvation!
    stepReward -= 24;
    run.runPunishments += 1;
    outcomeNote = `RESOURCE EXHAUSTION: Out of food! Party is starving.`;
    run.lastEventType = 'punish';
    eventSignal = 'punish';
    for (const p of run.party) {
      if (p.alive) p.health = Math.max(0, p.health - 14);
    }
  } else {
    // Health adjustment from pace, rations, clothing vs cold
    const paceDrain = run.pace === 'grueling' ? 7.5 : run.pace === 'strenuous' ? 3.2 : run.pace === 'steady' ? 0.8 : -2;
    const rationDelta = run.rations === 'filling' ? 2.4 : run.rations === 'meager' ? -0.8 : -4.2;
    const coldDrain =
      (run.weather === 'blizzard' || run.weather === 'cold') && run.clothingSets < aliveCount
        ? 4.5
        : 0;
    const netHealthShift = rationDelta - paceDrain - coldDrain;
    for (const p of run.party) {
      if (!p.alive) continue;
      p.health = Math.max(0, Math.min(100, p.health + netHealthShift + (Math.random() - 0.5) * 3));
    }
  }

  // 5. Random 1990 Oregon Trail Events (Illness, Wagon Breakdowns, Thief, Wild Berries)
  const eventRoll = Math.random();
  if (run.pace !== 'rest' && eventRoll < 0.085) {
    // Wagon breakdown!
    const partRoll = Math.random();
    if (partRoll < 0.34) {
      if (run.spareParts.wheels > 0) {
        run.spareParts.wheels -= 1;
        run.runSuppliesConsumed.spareParts += 1;
        agg.totalSuppliesConsumed.spareParts += 1;
        outcomeNote = `Broken wagon wheel repaired using spare part.`;
      } else {
        stepReward -= 18;
        run.runPunishments += 1;
        run.day += 2;
        outcomeNote = `EXHAUSTED SPARE PARTS: Broken wheel with 0 spares — lost 2 days improvising!`;
        run.lastEventType = 'punish';
        eventSignal = 'punish';
      }
    } else if (partRoll < 0.67) {
      if (run.spareParts.axles > 0) {
        run.spareParts.axles -= 1;
        run.runSuppliesConsumed.spareParts += 1;
        agg.totalSuppliesConsumed.spareParts += 1;
        outcomeNote = `Broken wagon axle replaced with spare.`;
      } else {
        stepReward -= 18;
        run.runPunishments += 1;
        run.day += 2;
        outcomeNote = `EXHAUSTED SPARE PARTS: Broken axle with 0 spares — lost 2 days!`;
        run.lastEventType = 'punish';
        eventSignal = 'punish';
      }
    } else {
      if (run.spareParts.tongues > 0) {
        run.spareParts.tongues -= 1;
        run.runSuppliesConsumed.spareParts += 1;
        agg.totalSuppliesConsumed.spareParts += 1;
        outcomeNote = `Broken wagon tongue replaced with spare.`;
      } else {
        stepReward -= 16;
        run.runPunishments += 1;
        run.day += 2;
        outcomeNote = `EXHAUSTED SPARE PARTS: Broken tongue with 0 spares — lost 2 days!`;
        run.lastEventType = 'punish';
        eventSignal = 'punish';
      }
    }
  } else if (eventRoll > 0.91 && run.partyHealthAvg < 72) {
    // Classic Oregon Trail ailment
    const ailments = ['Dysentery', 'Cholera', 'Typhoid Fever', 'Exhaustion', 'Measles'];
    const target = run.party.find((p) => p.alive && !p.ailment);
    if (target) {
      target.ailment = ailments[Math.floor(Math.random() * ailments.length)];
      target.health = Math.max(0, target.health - 18);
      outcomeNote = `${target.name} came down with ${target.ailment}!`;
      stepReward -= 10;
      run.runPunishments += 1;
      run.lastEventType = 'punish';
      eventSignal = 'punish';
    }
  } else if (eventRoll > 0.48 && eventRoll < 0.52) {
    // Wild berries / abandoned cache
    run.foodLbs += 35;
    stepReward += 6;
    outcomeNote = `Found wild berries & clean spring water (+35 lbs food).`;
  }

  // 6. Check Party Member Deaths & Health Milestones!
  let anyDied = false;
  for (const p of run.party) {
    if (p.alive && p.health <= 0) {
      p.alive = false;
      p.health = 0;
      anyDied = true;
      stepReward -= 55; // Severe penalty for party member death!
      run.runPunishments += 1;
      const deathCause = p.ailment ?? (run.foodLbs <= 0 ? 'Starvation' : 'Exhaustion');
      outcomeNote = `FATALITY: ${p.name} died of ${deathCause} at mile ${run.miles}!`;
      run.lastEventType = 'death';
      eventSignal = 'death';
      appendLog(run, `${outcomeNote} (-55 RL)`, 'punish', -55);
    }
  }

  recomputeAvgHealth(run);

  // Health Milestones every 500 miles if party arrives in Good health (>= 68%)
  const milestoneTier = Math.floor(run.miles / 500) * 500;
  if (
    milestoneTier >= 500 &&
    !run.healthMilestoneAwarded.has(milestoneTier) &&
    run.partyHealthAvg >= 68 &&
    !anyDied
  ) {
    run.healthMilestoneAwarded.add(milestoneTier);
    const healthBonus = 20;
    stepReward += healthBonus;
    outcomeNote = `HEALTH MILESTONE (${milestoneTier} mi): Party health ${run.partyHealthAvg}% (+${healthBonus} RL)!`;
    run.lastEventType = 'reward';
    eventSignal = 'reward';
    appendLog(run, outcomeNote, 'good', healthBonus);
  }

  // 7. Apply RL feedback to ChimpBNA
  if (stepReward !== 0) {
    reinforceBrain(brain, {
      contextKey: ctxKey,
      action: dailyChoice,
      rewardDelta: stepReward,
      regions:
        stepReward < 0
          ? ['INS_intero', 'CG_acc', 'Amyg_fear', 'MTG_sem']
          : ['MFG_dlpfc', 'Str_reward', 'SFG_dorsal'],
      outcomeText: outcomeNote,
      day: run.day,
    });
    run.runNetReward += stepReward;
  }

  run.lastRewardDelta = stepReward;
  run.lastEventMessage = outcomeNote;
  brain.lastDecisionSummary = outcomeNote;

  if (!anyDied && (stepReward <= -12 || stepReward >= 12)) {
    appendLog(
      run,
      `${outcomeNote} (${stepReward > 0 ? '+' : ''}${stepReward} RL)`,
      stepReward < 0 ? 'punish' : 'good',
      stepReward
    );
  }

  // 8. Check Landmark / River / Fort / Willamette Valley arrival
  const nextLm = OREGON_LANDMARKS[run.nextLandmarkIdx];
  if (nextLm && run.miles >= nextLm.mile) {
    if (nextLm.type === 'destination') {
      // VICTORY AT WILLAMETTE VALLEY!
      const survivors = run.party.filter((p) => p.alive).length;
      const victoryReward = 140 + survivors * 25;
      reinforceBrain(brain, {
        contextKey: 'trail:victory',
        action: 'reach_willamette',
        rewardDelta: victoryReward,
        regions: ['SFG_dorsal', 'Str_reward', 'PCun_orient', 'Hipp_mem'],
        outcomeText: `ARRIVED IN WILLAMETTE VALLEY! ${survivors}/5 survived in ${run.day} days.`,
        day: run.day,
      });
      run.runNetReward += victoryReward;
      run.status = 'victory';
      run.lastEventType = 'milestone';
      run.lastRewardDelta = victoryReward;
      run.lastEventMessage = `Reached Willamette Valley, Oregon with ${survivors}/5 survivors in ${run.day} days!`;
      appendLog(run, `${run.lastEventMessage} (+${victoryReward} RL)`, 'milestone', victoryReward);
      recordRunCompletion(run, brain, agg, true);
      return { runFinished: true, eventSignal: 'victory' };
    } else if (nextLm.type === 'river') {
      const depthVariation = (Math.random() - 0.45) * 1.8;
      const depth = Math.max(2.2, Number(((nextLm.baseDepthFt ?? 4.2) + depthVariation).toFixed(1)));
      run.pendingEncounter = {
        type: 'river',
        landmark: nextLm,
        riverDepthFt: depth,
        riverWidthFt: Math.round(140 + depth * 38),
      };
      run.lastEventType = 'river';
      run.lastEventMessage = `Arrived at ${nextLm.name} (Depth: ${depth} ft). ChimpBNA evaluating crossing...`;
      appendLog(run, `Arrived at ${nextLm.name} · Depth ${depth} ft.`, 'info');
      return { runFinished: false, eventSignal: 'river' };
    } else if (nextLm.type === 'fort') {
      run.pendingEncounter = {
        type: 'fort',
        landmark: nextLm,
      };
      run.lastEventType = 'milestone';
      run.lastEventMessage = `Reached ${nextLm.name} (Mile ${nextLm.mile}). Evaluating restock & rest.`;
      appendLog(run, `Reached ${nextLm.name} (Mile ${nextLm.mile}).`, 'milestone');
      return { runFinished: false, eventSignal: 'milestone' };
    } else {
      // Geographic landmark
      run.nextLandmarkIdx += 1;
      const lmBonus = 15;
      reinforceBrain(brain, {
        contextKey: `landmark:${nextLm.id}`,
        action: 'reach_landmark',
        rewardDelta: lmBonus,
        regions: ['PCun_orient', 'PhG_ctx', 'Str_reward'],
        outcomeText: `Reached ${nextLm.name} (Mile ${nextLm.mile}).`,
        day: run.day,
      });
      run.runNetReward += lmBonus;
      run.lastEventType = 'milestone';
      run.lastRewardDelta = lmBonus;
      run.lastEventMessage = `Passed ${nextLm.name} at Mile ${nextLm.mile}.`;
      appendLog(run, `${run.lastEventMessage} (+${lmBonus} RL)`, 'milestone', lmBonus);
      eventSignal = 'milestone';
    }
  }

  return checkPartyVitality(run, brain, agg, eventSignal);
}

function recomputeAvgHealth(run: TrailRunState) {
  const alive = run.party.filter((p) => p.alive);
  if (alive.length === 0) {
    run.partyHealthAvg = 0;
  } else {
    run.partyHealthAvg = Math.round(alive.reduce((s, p) => s + p.health, 0) / alive.length);
  }
}

function checkPartyVitality(
  run: TrailRunState,
  brain: ChimpBrainState,
  agg: AggregateStats,
  currentSignal: 'step' | 'reward' | 'punish' | 'hunt' | 'river' | 'milestone' | 'victory' | 'death'
): { runFinished: boolean; eventSignal: 'step' | 'reward' | 'punish' | 'hunt' | 'river' | 'milestone' | 'victory' | 'death' } {
  const aliveCount = run.party.filter((p) => p.alive).length;
  if (aliveCount === 0 || run.day >= 260) {
    run.status = 'game_over';
    const failPenalty = -60;
    reinforceBrain(brain, {
      contextKey: `trail:failure:${Math.floor(run.miles / 400) * 400}`,
      action: 'expedition_lost',
      rewardDelta: failPenalty,
      regions: ['Amyg_fear', 'CG_acc', 'Hipp_mem'],
      outcomeText:
        aliveCount === 0
          ? `Expedition perished at Mile ${run.miles} on Day ${run.day}.`
          : `Winter trapped the wagon at Mile ${run.miles} after ${run.day} days.`,
      day: run.day,
    });
    run.runNetReward += failPenalty;
    run.runPunishments += 1;
    run.lastEventType = 'death';
    run.lastRewardDelta = failPenalty;
    run.lastEventMessage =
      aliveCount === 0
        ? `Entire party perished at Mile ${run.miles}. ChimpBNA updated aversive memory.`
        : `Trapped by winter at Mile ${run.miles}.`;
    recordRunCompletion(run, brain, agg, false);
    return { runFinished: true, eventSignal: 'death' };
  }
  return { runFinished: false, eventSignal: currentSignal };
}

function recordRunCompletion(
  run: TrailRunState,
  brain: ChimpBrainState,
  agg: AggregateStats,
  victory: boolean
) {
  const survivors = run.party.filter((p) => p.alive).length;
  agg.totalRuns += 1;
  if (victory) agg.victories += 1;
  if (run.miles > agg.bestMiles) agg.bestMiles = run.miles;

  agg.history.push({
    generation: brain.generation,
    miles: run.miles,
    days: run.day,
    survivors,
    victory,
    netReward: Math.round(run.runNetReward),
    foodConsumed: run.runSuppliesConsumed.foodLbs,
    bulletsConsumed: run.runSuppliesConsumed.bullets,
    cashSpent: run.runSuppliesConsumed.cashSpent,
    punishments: run.runPunishments,
  });
  if (agg.history.length > 60) {
    agg.history.shift();
  }
}
