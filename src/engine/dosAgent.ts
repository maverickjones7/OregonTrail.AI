// Autonomous ChimpBNA Driver for the Real 1990 MS-DOS OREGON.EXE in DOSBox
import { ChimpBrainState, reinforceBrain, selectActionFromBrain } from './chimpAtlas';
import { DOS_KEY, DosCommandHandle } from '../components/DosOregonEmulator';
import { VisionObservation } from './dosVision';
import { AggregateStats } from './oregonTrail';

export type DosBootStage =
  | 'WAIT_SPLASH'
  | 'MAIN_MENU'
  | 'PROFESSION'
  | 'NAMES'
  | 'MONTH'
  | 'STORE_INTRO'
  | 'MATT_STORE'
  | 'ON_TRAIL';

export interface DosSessionState {
  stage: DosBootStage;
  busy: boolean;
  lastActionAt: number;
  lastHash: string;
  sameHashTicks: number;
  namesSubStep: number;
  adviceSpacesSent: number;
  pendingRiverAction: 'ford' | 'caulk' | 'ferry' | 'wait' | null;
  travelTicks: number;
  trailMenuStreak: number;
  trailStallTicks: number;
  storePurchased: boolean;
  tombstoneHandled: boolean;
  tombstoneTicks: number;
  runRecorded: boolean;
  estMiles: number;
  runNetReward: number;
  runPunishments: number;
  statusLine: string;
  lastDelta: number;
}

export function createInitialDosSession(): DosSessionState {
  return {
    stage: 'WAIT_SPLASH',
    busy: false,
    lastActionAt: 0,
    lastHash: '',
    sameHashTicks: 0,
    namesSubStep: 0,
    adviceSpacesSent: 0,
    pendingRiverAction: null,
    travelTicks: 0,
    trailMenuStreak: 0,
    trailStallTicks: 0,
    storePurchased: false,
    tombstoneHandled: false,
    tombstoneTicks: 0,
    runRecorded: false,
    estMiles: 0,
    runNetReward: 0,
    runPunishments: 0,
    statusLine: 'Booting OREGON.EXE (MECC 1990) from Archive.org...',
    lastDelta: 0,
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function stepDosChimpAgent(params: {
  obs: VisionObservation;
  session: DosSessionState;
  brain: ChimpBrainState;
  agg: AggregateStats;
  cmd: DosCommandHandle;
  speedTier: number;
  onFeedback: (
    signal: 'step' | 'reward' | 'punish' | 'hunt' | 'river' | 'death',
    message: string,
    delta: number
  ) => void;
  onRunEnded: (victory: boolean) => void;
}): Promise<void> {
  const { obs, session, brain, agg, cmd, speedTier, onFeedback, onRunEnded } = params;
  if (session.busy) return;

  const now = Date.now();
  const minCooldown = speedTier >= 25 ? 200 : speedTier >= 5 ? 280 : 480;
  if (now - session.lastActionAt < minCooldown) return;

  if (obs.frameHash === session.lastHash) {
    session.sameHashTicks += 1;
  } else {
    session.sameHashTicks = 0;
    session.lastHash = obs.frameHash;
  }

  if (obs.screen === 'BOOTING') {
    session.statusLine = 'Loading MS-DOS OREGON.EXE...';
    return;
  }

  session.busy = true;
  session.lastActionAt = now;

  try {
    if (obs.screen !== 'TOMBSTONE') {
      session.tombstoneHandled = false;
      session.tombstoneTicks = 0;
    }

    // If the entire party died after departing Independence, OREGON.EXE returns to Main Menu / Splash.
    if (session.storePurchased && (obs.screen === 'MAIN_MENU' || obs.screen === 'SPLASH')) {
      if (!session.runRecorded) {
        session.runRecorded = true;
        agg.totalRuns += 1;
        if (session.estMiles > agg.bestMiles) agg.bestMiles = session.estMiles;
        agg.history.push({
          generation: brain.generation,
          miles: session.estMiles,
          days: Math.max(1, Math.round(session.travelTicks / 2)),
          survivors: 0,
          victory: false,
          netReward: session.runNetReward,
          foodConsumed: Math.round(session.travelTicks * 9),
          bulletsConsumed: 20,
          cashSpent: 280,
          punishments: session.runPunishments,
        });
      }
      session.statusLine = `Expedition ended at ~${session.estMiles} mi — resetting for next generation...`;
      onRunEnded(false);
      return;
    }

    // 1. Trust verified screen geometry directly!
    switch (obs.screen) {
      case 'SPLASH':
        session.stage = 'WAIT_SPLASH';
        break;
      case 'MAIN_MENU':
        session.stage = 'MAIN_MENU';
        break;
      case 'PROFESSION':
        session.stage = 'PROFESSION';
        break;
      case 'NAME_ENTRY':
        session.stage = 'NAMES';
        break;
      case 'MONTH_SELECT':
        session.stage = 'MONTH';
        break;
      case 'MATT_STORE':
        session.stage = 'MATT_STORE';
        break;
      case 'TRAIL_MENU':
      case 'TRAIL_TRAVELING':
      case 'RIVER_MENU':
      case 'RIVER_CROSSING':
      case 'HUNTING':
      case 'TOMBSTONE':
        session.stage = 'ON_TRAIL';
        break;
      case 'STORE_OR_ADVICE':
        if (session.storePurchased) {
          session.stage = 'ON_TRAIL';
        } else if (session.stage !== 'NAMES' && session.stage !== 'MATT_STORE') {
          session.stage = 'STORE_INTRO';
        }
        break;
    }

    // 2. Execute exact verified input for each screen
    if (session.stage === 'WAIT_SPLASH') {
      session.statusLine = 'Advancing 1990 MECC title screen...';
      await cmd.pressKey(DOS_KEY.SPACE);
      return;
    }

    if (session.stage === 'MAIN_MENU') {
      session.statusLine = 'Main Menu: Selecting 1. Travel the trail';
      await cmd.pressKey(DOS_KEY.KEY_1);
      await sleep(75);
      await cmd.pressKey(DOS_KEY.ENTER);
      return;
    }

    if (session.stage === 'PROFESSION') {
      const { action } = selectActionFromBrain(
        brain,
        'dos:profession',
        ['banker', 'carpenter', 'farmer'],
        ['SFG_dorsal', 'MFG_dlpfc']
      );
      const key =
        action === 'banker'
          ? DOS_KEY.KEY_1
          : action === 'carpenter'
          ? DOS_KEY.KEY_2
          : DOS_KEY.KEY_3;
      session.statusLine = `Profession: ChimpBNA chose ${action}`;
      await cmd.pressKey(key);
      await sleep(80);
      await cmd.pressKey(DOS_KEY.ENTER);
      return;
    }

    if (session.stage === 'NAMES') {
      const names = ['PAN', 'KOKO', 'WASH', 'NIM', 'KANZ'];
      if (session.namesSubStep < names.length) {
        const nm = names[session.namesSubStep];
        session.statusLine = `Entering party member ${session.namesSubStep + 1}/5: ${nm}`;
        await cmd.typeText(nm);
        await sleep(60);
        await cmd.pressKey(DOS_KEY.ENTER);
        session.namesSubStep += 1;
      } else {
        session.statusLine = 'Confirming Chimp pioneer names (Y)';
        await cmd.pressKey(DOS_KEY.Y);
        await sleep(75);
        await cmd.pressKey(DOS_KEY.ENTER);
      }
      return;
    }

    if (session.stage === 'MONTH') {
      const { action } = selectActionFromBrain(
        brain,
        'dos:month',
        ['march', 'april', 'may'],
        ['SFG_dorsal', 'Hipp_mem']
      );
      const key =
        action === 'march'
          ? DOS_KEY.KEY_1
          : action === 'april'
          ? DOS_KEY.KEY_2
          : DOS_KEY.KEY_3;
      session.statusLine = `Departure Month: ChimpBNA chose ${action}`;
      await cmd.pressKey(key);
      await sleep(80);
      await cmd.pressKey(DOS_KEY.ENTER);
      return;
    }

    if (session.stage === 'STORE_INTRO') {
      session.adviceSpacesSent += 1;
      session.statusLine = "Advancing Independence & Matt's General Store intro...";
      await cmd.pressKey(DOS_KEY.SPACE);
      return;
    }

    if (session.stage === 'MATT_STORE') {
      if (!session.storePurchased) {
        session.storePurchased = true;
        const { action: buyPlan } = selectActionFromBrain(
          brain,
          'dos:store:matt',
          ['balanced_outfit', 'minimal_rush'],
          ['MFG_dlpfc', 'ITG_form', 'OFC_ventral'],
          { balanced_outfit: 0, minimal_rush: 1 }
        );
        session.statusLine = `Matt's General Store: Buying ${buyPlan.replace('_', ' ')}`;

        // 1. Oxen (requires digit -> Enter -> qty -> Enter)
        await cmd.pressKey(DOS_KEY.KEY_1);
        await sleep(80);
        await cmd.pressKey(DOS_KEY.ENTER);
        await sleep(170);
        await cmd.typeText(buyPlan === 'balanced_outfit' ? '3' : '1');
        await cmd.pressKey(DOS_KEY.ENTER);
        await sleep(200);

        // 2. Food
        await cmd.pressKey(DOS_KEY.KEY_2);
        await sleep(80);
        await cmd.pressKey(DOS_KEY.ENTER);
        await sleep(170);
        await cmd.typeText(buyPlan === 'balanced_outfit' ? '500' : '180');
        await cmd.pressKey(DOS_KEY.ENTER);
        await sleep(200);

        // 3. Clothing
        await cmd.pressKey(DOS_KEY.KEY_3);
        await sleep(80);
        await cmd.pressKey(DOS_KEY.ENTER);
        await sleep(170);
        await cmd.typeText(buyPlan === 'balanced_outfit' ? '3' : '1');
        await cmd.pressKey(DOS_KEY.ENTER);
        await sleep(200);

        // 4. Ammo
        await cmd.pressKey(DOS_KEY.KEY_4);
        await sleep(80);
        await cmd.pressKey(DOS_KEY.ENTER);
        await sleep(170);
        await cmd.typeText(buyPlan === 'balanced_outfit' ? '4' : '1');
        await cmd.pressKey(DOS_KEY.ENTER);
        await sleep(200);

        if (buyPlan === 'balanced_outfit') {
          // 5. Spare parts (wheels, axles, tongues) so broken parts don't strand the wagon
          await cmd.pressKey(DOS_KEY.KEY_5);
          await sleep(80);
          await cmd.pressKey(DOS_KEY.ENTER);
          await sleep(170);
          await cmd.typeText('2'); // wheels
          await cmd.pressKey(DOS_KEY.ENTER);
          await sleep(170);
          await cmd.typeText('2'); // axles
          await cmd.pressKey(DOS_KEY.ENTER);
          await sleep(170);
          await cmd.typeText('2'); // tongues
          await cmd.pressKey(DOS_KEY.ENTER);
          await sleep(200);

          agg.totalSuppliesConsumed.cashSpent += 318;
          reinforceBrain(brain, {
            contextKey: 'dos:store:matt',
            action: 'balanced_outfit',
            rewardDelta: 12,
            regions: ['MFG_dlpfc', 'SFG_dorsal'],
            outcomeText: "Outfitted wagon + 6 spare parts at Matt's Store (+12 RL).",
            day: 1,
          });
          onFeedback('reward', "Outfitted wagon + spare parts at Matt's General Store.", 12);
        } else {
          agg.totalSuppliesConsumed.cashSpent += 140;
          reinforceBrain(brain, {
            contextKey: 'dos:store:matt',
            action: 'minimal_rush',
            rewardDelta: -12,
            regions: ['MFG_dlpfc', 'ITG_form'],
            outcomeText: "Under-bought supplies & skipped spare parts (-12 RL).",
            day: 1,
          });
          onFeedback('punish', "Under-bought supplies at Matt's General Store.", -12);
        }

        // Leave Matt's General Store cleanly
        await cmd.pressKey(DOS_KEY.SPACE);
        await sleep(240);
        await cmd.pressKey(DOS_KEY.SPACE);
        session.stage = 'ON_TRAIL';
        return;
      }

      session.statusLine = "Leaving Matt's General Store for Oregon Trail...";
      await cmd.pressKey(DOS_KEY.SPACE);
      return;
    }

    // 3. ON_TRAIL: Live Vision-Driven Reinforcement Learning in OREGON.EXE
    if (obs.screen === 'TOMBSTONE') {
      session.tombstoneTicks += 1;
      if (!session.tombstoneHandled) {
        session.tombstoneHandled = true;
        const penalty = -45;
        reinforceBrain(brain, {
          contextKey: session.pendingRiverAction
            ? `dos:river:${session.pendingRiverAction}`
            : 'dos:trail:mortality',
          action: session.pendingRiverAction ?? 'trail_pace',
          rewardDelta: penalty,
          regions: ['Amyg_fear', 'CG_acc', 'Hipp_mem'],
          outcomeText: `OREGON.EXE Gravestone at ~${session.estMiles} mi (${penalty} RL).`,
          day: Math.max(1, Math.round(session.travelTicks / 2)),
        });
        session.pendingRiverAction = null;
        session.runNetReward += penalty;
        session.runPunishments += 1;
        onFeedback('death', 'Gravestone in OREGON.EXE — mortality penalty applied.', penalty);
      }

      if (session.tombstoneTicks >= 10) {
        if (!session.runRecorded) {
          session.runRecorded = true;
          agg.totalRuns += 1;
          if (session.estMiles > agg.bestMiles) agg.bestMiles = session.estMiles;
          agg.history.push({
            generation: brain.generation,
            miles: session.estMiles,
            days: Math.max(1, Math.round(session.travelTicks / 2)),
            survivors: 0,
            victory: false,
            netReward: session.runNetReward,
            foodConsumed: Math.round(session.travelTicks * 9),
            bulletsConsumed: 20,
            cashSpent: 280,
            punishments: session.runPunishments,
          });
        }
        onRunEnded(false);
        return;
      }

      session.statusLine = 'Tombstone screen: declining edits (N) to continue...';
      if (session.tombstoneTicks % 3 === 0) {
        await cmd.pressKey(DOS_KEY.SPACE);
      } else {
        await cmd.pressKey(DOS_KEY.N);
        await sleep(65);
        await cmd.pressKey(DOS_KEY.ENTER);
      }
      return;
    }

    if (obs.screen === 'RIVER_MENU') {
      const { action } = selectActionFromBrain(
        brain,
        'dos:river:crossing',
        ['ford', 'caulk', 'ferry', 'wait'],
        ['IPL_depth', 'OFC_ventral', 'Amyg_fear', 'Hipp_mem'],
        { ford: 1.5, caulk: 0, ferry: -0.5, wait: -1 }
      );
      const isNewRiverChoice = session.pendingRiverAction !== action;
      session.pendingRiverAction = action;
      const key =
        action === 'ford'
          ? DOS_KEY.KEY_1
          : action === 'caulk'
          ? DOS_KEY.KEY_2
          : action === 'ferry'
          ? DOS_KEY.KEY_3
          : DOS_KEY.KEY_4;

      if (isNewRiverChoice) {
        if (action === 'ford') agg.decisions.ford.attempts += 1;
        if (action === 'caulk') agg.decisions.caulk.attempts += 1;
        if (action === 'ferry') agg.decisions.ferry.attempts += 1;
        onFeedback('river', `ChimpBNA chose ${action} at river crossing.`, 0);
      }

      session.statusLine = `River Crossing (OREGON.EXE): ChimpBNA chose ${action.toUpperCase()}`;
      await cmd.pressKey(key);
      await sleep(80);
      await cmd.pressKey(DOS_KEY.ENTER);
      await sleep(150);
      return;
    }

    if (obs.screen === 'RIVER_CROSSING') {
      session.trailMenuStreak = 0;
      session.trailStallTicks = 0;
      session.statusLine = 'Crossing river in OREGON.EXE...';
      if (session.sameHashTicks >= 4) {
        await cmd.pressKey(DOS_KEY.SPACE);
      }
      return;
    }

    if (obs.screen === 'HUNTING') {
      session.trailMenuStreak = 0;
      session.trailStallTicks = 0;
      agg.decisions.hunt.attempts += 1;
      agg.totalSuppliesConsumed.bullets += 2;
      session.statusLine = 'Hunting on the prairie in OREGON.EXE...';
      if (obs.huntingTarget && obs.hunterPos) {
        const dx = obs.huntingTarget.x - obs.hunterPos.x;
        const dy = obs.huntingTarget.y - obs.hunterPos.y;
        if (Math.abs(dx) > 14) {
          await cmd.pressKey(dx > 0 ? DOS_KEY.RIGHT : DOS_KEY.LEFT, 70);
        }
        if (Math.abs(dy) > 14) {
          await cmd.pressKey(dy > 0 ? DOS_KEY.DOWN : DOS_KEY.UP, 70);
        }
        if (Math.abs(dx) <= 32 && Math.abs(dy) <= 32) {
          await cmd.pressKey(DOS_KEY.SPACE, 55);
          agg.decisions.hunt.successes += 1;
          onFeedback('hunt', 'ChimpBNA fired rifle at prairie prey in OREGON.EXE!', 4);
        }
      } else {
        await cmd.pressKey(DOS_KEY.SPACE, 50);
      }
      return;
    }

    if (obs.screen === 'TRAIL_MENU') {
      session.trailMenuStreak += 1;
      session.trailStallTicks += 1;

      if (session.trailMenuStreak >= 6) {
        const penalty = -45;
        reinforceBrain(brain, {
          contextKey: 'dos:store:matt',
          action: 'minimal_rush',
          rewardDelta: penalty,
          regions: ['MFG_dlpfc', 'Amyg_fear', 'Hipp_mem'],
          outcomeText: `Wagon stranded without spare parts at ~${session.estMiles} mi (${penalty} RL).`,
          day: Math.max(1, Math.round(session.travelTicks / 2)),
        });
        session.runNetReward += penalty;
        session.runPunishments += 1;
        if (!session.runRecorded) {
          session.runRecorded = true;
          agg.totalRuns += 1;
          if (session.estMiles > agg.bestMiles) agg.bestMiles = session.estMiles;
          agg.history.push({
            generation: brain.generation,
            miles: session.estMiles,
            days: Math.max(1, Math.round(session.travelTicks / 2)),
            survivors: 4,
            victory: false,
            netReward: session.runNetReward,
            foodConsumed: Math.round(session.travelTicks * 9),
            bulletsConsumed: 20,
            cashSpent: 280,
            punishments: session.runPunishments,
          });
        }
        onFeedback(
          'death',
          `Wagon stranded without spare parts at ~${session.estMiles} mi — punishment applied.`,
          penalty
        );
        onRunEnded(false);
        return;
      }

      if (session.trailMenuStreak === 3) {
        const penalty = -15;
        reinforceBrain(brain, {
          contextKey: 'dos:trail:maintenance',
          action: 'attempt_trade',
          rewardDelta: penalty,
          regions: ['MFG_dlpfc', 'CG_acc'],
          outcomeText: `Trail blocked at ~${session.estMiles} mi — attempting trade for broken part.`,
          day: Math.max(1, Math.round(session.travelTicks / 2)),
        });
        session.runNetReward += penalty;
        session.runPunishments += 1;
        session.statusLine = 'Trail blocked (broken wheel/part): Attempting Trade (7)...';
        onFeedback('punish', 'Wagon blocked by broken part — attempting emergency trade.', penalty);
        await cmd.pressKey(DOS_KEY.KEY_7);
        await sleep(80);
        await cmd.pressKey(DOS_KEY.ENTER);
        return;
      }

      if (session.trailMenuStreak === 4) {
        session.statusLine = 'Trail Menu: Resting / checking options (6)...';
        await cmd.pressKey(DOS_KEY.KEY_6);
        await sleep(80);
        await cmd.pressKey(DOS_KEY.ENTER);
        return;
      }

      session.statusLine = 'Trail Menu: Selecting 1. Continue on trail';
      await cmd.pressKey(DOS_KEY.KEY_1);
      await sleep(80);
      await cmd.pressKey(DOS_KEY.ENTER);
      return;
    }

    if (obs.screen === 'TRAIL_TRAVELING') {
      if (obs.trailPopupPaused) {
        session.trailStallTicks += 1;
        session.statusLine = 'Responding to trail popup in OREGON.EXE...';
        if (session.sameHashTicks >= 1) {
          await cmd.pressKey(DOS_KEY.N);
          await sleep(65);
          await cmd.pressKey(DOS_KEY.ENTER);
        } else {
          await cmd.pressKey(DOS_KEY.SPACE);
        }
        return;
      }

      // Wagon is actively rolling forward on its own! Reset stall counters.
      session.trailMenuStreak = 0;
      session.trailStallTicks = 0;
      session.travelTicks += 1;
      session.estMiles = Math.min(2040, session.estMiles + 14);
      agg.totalMilesAllRuns += 14;
      agg.totalSuppliesConsumed.foodLbs += 9;

      if (session.pendingRiverAction) {
        const act = session.pendingRiverAction;
        session.pendingRiverAction = null;
        if (act === 'caulk') agg.decisions.caulk.successes += 1;
        if (act === 'ferry') agg.decisions.ferry.successes += 1;
        if (act === 'ford') agg.decisions.ford.successes += 1;
        const reward = 26;
        reinforceBrain(brain, {
          contextKey: 'dos:river:crossing',
          action: act,
          rewardDelta: reward,
          regions: ['OFC_ventral', 'Hipp_mem', 'Str_reward'],
          outcomeText: `River crossing (${act}) succeeded cleanly (+${reward} RL).`,
          day: Math.max(1, Math.round(session.travelTicks / 2)),
        });
        session.runNetReward += reward;
        onFeedback('reward', `Crossed river cleanly via ${act} (+${reward} RL).`, reward);
      } else if (session.travelTicks % 6 === 0) {
        const reward = 8;
        reinforceBrain(brain, {
          contextKey: 'dos:trail:steady',
          action: 'continue_trail',
          rewardDelta: reward,
          regions: ['SFG_dorsal', 'Str_reward', 'PCun_orient'],
          outcomeText: `Steady wagon progress (~${session.estMiles} mi) in OREGON.EXE.`,
          day: Math.max(1, Math.round(session.travelTicks / 2)),
        });
        session.runNetReward += reward;
        onFeedback('reward', `Wagon advancing steadily (~${session.estMiles} mi).`, reward);
      }
      session.statusLine = `Wagon rolling on Oregon Trail (~${session.estMiles} mi)...`;
      return;
    }

    // STORE_OR_ADVICE after store (store outro, trade prompt, or "Press SPACE BAR to continue")
    session.trailStallTicks += 1;
    session.statusLine = 'Advancing trail prompt in OREGON.EXE...';
    if (session.sameHashTicks >= 2) {
      await cmd.pressKey(DOS_KEY.N);
      await sleep(65);
      await cmd.pressKey(DOS_KEY.ENTER);
    } else {
      await cmd.pressKey(DOS_KEY.SPACE);
    }
  } finally {
    session.busy = false;
  }
}
