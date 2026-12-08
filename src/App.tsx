import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChimpBrainState,
  clearSavedBrain,
  createInitialBrain,
  loadSavedBrain,
  prepareNextGeneration,
  reinforceBrain,
  saveBrain,
} from './engine/chimpAtlas';
import {
  AggregateStats,
  clearAggregateStats,
  createInitialAggregateStats,
  createNewRun,
  formatTrailDate,
  getHealthTierLabel,
  loadAggregateStats,
  Profession,
  saveAggregateStats,
  stepSimulationDay,
  TrailRunState,
} from './engine/oregonTrail';
import {
  createInitialDosSession,
  DosSessionState,
  stepDosChimpAgent,
} from './engine/dosAgent';
import { VisionObservation } from './engine/dosVision';
import { soundEngine } from './audio/soundEngine';
import {
  DosCommandHandle,
  DosOregonEmulator,
} from './components/DosOregonEmulator';
import { TrailCanvas } from './components/TrailCanvas';
import { ChimpAtlasPanel } from './components/ChimpAtlasPanel';
import { StatsDashboard } from './components/StatsDashboard';
import { TitleScreen } from './components/TitleScreen';
import { EndModal } from './components/EndModal';
import {
  Bot,
  FastForward,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';
type SpeedTier = 1 | 5 | 25 | 100 | 1000;
type RightTab = 'atlas' | 'connectogram' | 'stats';

const CHIMP_AVATAR_SRC = '/src/assets/images/chimp_pioneer_emblem_1796219356761.jpg';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [profession, setProfession] = useState<Profession>('carpenter');
  const [speedMultiplier, setSpeedMultiplier] = useState<SpeedTier>(5);
  const [autoNextGen, setAutoNextGen] = useState<boolean>(true);
  const [autopilot, setAutopilot] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<RightTab>('atlas');
  const [selectedRegionId, setSelectedRegionId] = useState<string>('OFC_ventral');
  const [avatarErr, setAvatarErr] = useState(false);

  // Live DOSBox OREGON.EXE state
  const [dosStatus, setDosStatus] = useState<'loading' | 'running' | 'error'>('loading');
  const [dosDetail, setDosDetail] = useState<string>('Initializing DOSBox...');
  const [dosRestartTrigger, setDosRestartTrigger] = useState<number>(0);
  const dosCmdRef = useRef<DosCommandHandle | null>(null);
  const dosSessionRef = useRef<DosSessionState>(createInitialDosSession());
  const [dosScreenLabel, setDosScreenLabel] = useState<string>('SPLASH');

  // Shared ChimpBNA Brain & Multi-Run Aggregate Stats
  const brainRef = useRef<ChimpBrainState>(loadSavedBrain() ?? createInitialBrain());
  const aggRef = useRef<AggregateStats>(loadAggregateStats());
  const runRef = useRef<TrailRunState>(createNewRun(profession, brainRef.current).run);

  const [, setRenderVersion] = useState(0);
  const [pulseSeq, setPulseSeq] = useState(0);
  const [lastSignal, setLastSignal] = useState('step');
  const [gensPerSec, setGensPerSec] = useState(0);

  const genTimestampRef = useRef<number[]>([]);

  // Speed <= 25 runs the real 1990 OREGON.EXE DOSBox binary; 100x / Turbo runs accelerated RL batch training
  const isDosMode = speedMultiplier <= 25;

  const forceSyncUI = useCallback((signal?: string) => {
    if (signal) {
      setLastSignal(signal);
      setPulseSeq((s) => s + 1);
    }
    setRenderVersion((v) => v + 1);
  }, []);

  const persistAll = useCallback(() => {
    saveBrain(brainRef.current);
    saveAggregateStats(aggRef.current);
  }, []);

  const recordGenerationTimestamp = useCallback(() => {
    const now = performance.now();
    genTimestampRef.current.push(now);
    const cutoff = now - 3000;
    while (genTimestampRef.current.length > 0 && genTimestampRef.current[0] < cutoff) {
      genTimestampRef.current.shift();
    }
    setGensPerSec(Number((genTimestampRef.current.length / 3).toFixed(1)));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = performance.now();
      const cutoff = now - 3000;
      while (genTimestampRef.current.length > 0 && genTimestampRef.current[0] < cutoff) {
        genTimestampRef.current.shift();
      }
      setGensPerSec(Number((genTimestampRef.current.length / 3).toFixed(1)));
    }, 600);
    return () => clearInterval(timer);
  }, []);

  const handleStartGame = useCallback(() => {
    const { run, brain } = createNewRun(profession, brainRef.current);
    brainRef.current = brain;
    runRef.current = run;
    dosSessionRef.current = createInitialDosSession();
    setDosRestartTrigger((n) => n + 1);
    setGameState('PLAYING');
    forceSyncUI('step');
  }, [profession, forceSyncUI]);

  const handleNextGeneration = useCallback(() => {
    brainRef.current = prepareNextGeneration(brainRef.current);
    const { run, brain } = createNewRun(profession, brainRef.current);
    brainRef.current = brain;
    runRef.current = run;
    dosSessionRef.current = createInitialDosSession();
    setDosRestartTrigger((n) => n + 1);
    persistAll();
    setGameState('PLAYING');
    forceSyncUI('step');
  }, [profession, persistAll, forceSyncUI]);

  const handleResetBrain = useCallback(() => {
    clearSavedBrain();
    clearAggregateStats();
    brainRef.current = createInitialBrain();
    aggRef.current = createInitialAggregateStats();
    const { run, brain } = createNewRun(profession, brainRef.current);
    brainRef.current = brain;
    runRef.current = run;
    dosSessionRef.current = createInitialDosSession();
    setDosRestartTrigger((n) => n + 1);
    genTimestampRef.current = [];
    setGensPerSec(0);
    forceSyncUI('step');
    if (gameState !== 'TITLE_MENU') {
      setGameState('PLAYING');
    }
  }, [profession, gameState, forceSyncUI]);

  const playSignalAudio = useCallback((signal: string, spd: SpeedTier) => {
    if (spd >= 100) return;
    if (signal === 'punish' || signal === 'death') {
      soundEngine.playPunishment();
    } else if (signal === 'reward' || signal === 'milestone') {
      soundEngine.playReward();
    } else if (signal === 'hunt') {
      soundEngine.playRifleShot();
    } else if (signal === 'river') {
      soundEngine.playSplash();
    } else if (signal === 'victory') {
      soundEngine.playGameOver(true);
    } else if (spd === 1) {
      soundEngine.playStep();
    }
  }, []);

  // Live DOSBox OREGON.EXE Frame Observation Callback -> Drives ChimpBNA AI
  const handleDosObservation = useCallback(
    (obs: VisionObservation) => {
      setDosScreenLabel(obs.screen);
      if (gameState !== 'PLAYING' || !autopilot || !dosCmdRef.current) return;

      void stepDosChimpAgent({
        obs,
        session: dosSessionRef.current,
        brain: brainRef.current,
        agg: aggRef.current,
        cmd: dosCmdRef.current,
        speedTier: speedMultiplier,
        onFeedback: (sig, message, delta) => {
          playSignalAudio(sig, speedMultiplier);
          runRef.current.lastEventMessage = message;
          runRef.current.lastRewardDelta = delta;
          runRef.current.miles = dosSessionRef.current.estMiles;
          runRef.current.runNetReward = dosSessionRef.current.runNetReward;
          runRef.current.runPunishments = dosSessionRef.current.runPunishments;
          runRef.current.logs.unshift({
            id: `dos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            day: Math.max(1, Math.round(dosSessionRef.current.travelTicks / 2)),
            dateStr: '1848 (DOS)',
            message,
            severity: delta < 0 ? 'punish' : delta > 0 ? 'good' : 'info',
            rewardDelta: delta !== 0 ? delta : undefined,
          });
          if (runRef.current.logs.length > 50) runRef.current.logs.length = 50;
          persistAll();
          forceSyncUI(sig);
        },
        onRunEnded: (victory) => {
          recordGenerationTimestamp();
          persistAll();
          if (autoNextGen) {
            brainRef.current = prepareNextGeneration(brainRef.current);
            dosSessionRef.current = createInitialDosSession();
            setDosRestartTrigger((n) => n + 1);
            forceSyncUI(victory ? 'victory' : 'death');
          } else {
            setGameState(victory ? 'VICTORY' : 'GAME_OVER');
          }
        },
      }).then(() => {
        forceSyncUI();
      });
    },
    [
      autoNextGen,
      autopilot,
      forceSyncUI,
      gameState,
      persistAll,
      playSignalAudio,
      recordGenerationTimestamp,
      speedMultiplier,
    ]
  );

  // Single manual step (Batch RL mode)
  const handleManualStep = useCallback(() => {
    if (isDosMode) return;
    if (runRef.current.status !== 'active') return;
    const { runFinished, eventSignal } = stepSimulationDay(
      runRef.current,
      brainRef.current,
      aggRef.current
    );
    playSignalAudio(eventSignal, 1);

    if (runFinished) {
      recordGenerationTimestamp();
      persistAll();
      if (autoNextGen) {
        brainRef.current = prepareNextGeneration(brainRef.current);
        const { run, brain } = createNewRun(profession, brainRef.current);
        brainRef.current = brain;
        runRef.current = run;
      } else {
        setGameState(eventSignal === 'victory' ? 'VICTORY' : 'GAME_OVER');
      }
    }
    forceSyncUI(eventSignal);
  }, [
    autoNextGen,
    forceSyncUI,
    isDosMode,
    persistAll,
    playSignalAudio,
    profession,
    recordGenerationTimestamp,
  ]);

  // Trainer Operant Conditioning: Punish or Reward current decision / brain region
  const handleTrainerFeedback = useCallback(
    (delta: number, targetRegionId?: string) => {
      const brain = brainRef.current;
      const run = runRef.current;
      const regions = targetRegionId ? [targetRegionId] : brain.activeCircuit;
      const label = delta < 0 ? 'Trainer Punishment' : 'Trainer Reward';

      reinforceBrain(brain, {
        contextKey: brain.lastContextKey || 'trainer:manual',
        action: brain.lastAction || 'manual_eval',
        rewardDelta: delta,
        regions,
        outcomeText: `${label} (${delta > 0 ? '+' : ''}${delta}) applied by overseer.`,
        day: run.day,
      });

      run.runNetReward += delta;
      dosSessionRef.current.runNetReward += delta;
      if (delta < 0) {
        run.runPunishments += 1;
        dosSessionRef.current.runPunishments += 1;
        soundEngine.playPunishment();
      } else {
        soundEngine.playReward();
      }
      run.lastRewardDelta = delta;
      run.lastEventMessage = `${label}: ${brain.lastAction.replace('_', ' ')} (${delta > 0 ? '+' : ''}${delta} RL)`;
      run.logs.unshift({
        id: `trn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        day: run.day,
        dateStr: isDosMode ? 'DOSBox' : formatTrailDate(run.startMonth, run.day),
        message: run.lastEventMessage,
        severity: delta < 0 ? 'punish' : 'good',
        rewardDelta: delta,
      });
      if (run.logs.length > 50) run.logs.length = 50;
      persistAll();
      forceSyncUI(delta < 0 ? 'punish' : 'reward');
    },
    [forceSyncUI, isDosMode, persistAll]
  );

  // High-throughput Batch RL Simulation loop when speedMultiplier >= 100 (100x / Turbo)
  useEffect(() => {
    if (gameState !== 'PLAYING' || isDosMode) return;

    const intervalMs = speedMultiplier === 100 ? 30 : 16;
    const stepsPerTick = speedMultiplier === 100 ? 18 : 220;

    const timer = setInterval(() => {
      let lastSig = 'step';
      let finishedNow = false;

      for (let i = 0; i < stepsPerTick; i++) {
        if (runRef.current.status !== 'active') {
          if (autoNextGen) {
            brainRef.current = prepareNextGeneration(brainRef.current);
            const { run, brain } = createNewRun(profession, brainRef.current);
            brainRef.current = brain;
            runRef.current = run;
          } else {
            finishedNow = true;
            break;
          }
        }

        const res = stepSimulationDay(runRef.current, brainRef.current, aggRef.current);
        lastSig = res.eventSignal;

        if (res.runFinished) {
          recordGenerationTimestamp();
          if (autoNextGen) {
            brainRef.current = prepareNextGeneration(brainRef.current);
            const { run, brain } = createNewRun(profession, brainRef.current);
            brainRef.current = brain;
            runRef.current = run;
          } else {
            finishedNow = true;
            break;
          }
        }
      }

      if (finishedNow) {
        persistAll();
        setGameState(lastSig === 'victory' ? 'VICTORY' : 'GAME_OVER');
      } else if (Math.random() < 0.15) {
        persistAll();
      }

      forceSyncUI(lastSig);
    }, intervalMs);

    return () => clearInterval(timer);
  }, [
    autoNextGen,
    forceSyncUI,
    gameState,
    isDosMode,
    persistAll,
    profession,
    recordGenerationTimestamp,
    speedMultiplier,
  ]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  // Keyboard shortcuts (disabled when Manual DOSBox keyboard mode is active so keys reach OREGON.EXE)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (isDosMode && !autopilot && gameState === 'PLAYING') {
        if (e.key === 'Escape') setGameState('PAUSED');
        return;
      }

      const key = e.key.toLowerCase();

      if (gameState === 'TITLE_MENU') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (key === ' ') {
        e.preventDefault();
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      } else if (key === 'escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      } else if (key === 's' && gameState === 'PLAYING' && !isDosMode) {
        handleManualStep();
      } else if (key === 'p' && gameState === 'PLAYING') {
        handleTrainerFeedback(-25);
      } else if (key === 'r' && gameState === 'PLAYING') {
        handleTrainerFeedback(20);
      } else if (key === 'm') {
        toggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    autopilot,
    gameState,
    handleManualStep,
    handleStartGame,
    handleTrainerFeedback,
    isDosMode,
    toggleMute,
  ]);

  const brain = brainRef.current;
  const run = runRef.current;
  const agg = aggRef.current;
  const dosSess = dosSessionRef.current;

  const avgMilesAll =
    agg.totalRuns > 0 ? Math.round(agg.totalMilesAllRuns / agg.totalRuns) : 0;
  const winRateAll =
    agg.totalRuns > 0 ? Math.round((agg.victories / agg.totalRuns) * 100) : 0;

  if (gameState === 'TITLE_MENU') {
    return (
      <TitleScreen
        savedGeneration={brain.generation}
        savedAvgMiles={avgMilesAll}
        savedWinRate={winRateAll}
        profession={profession}
        onSelectProfession={setProfession}
        onStart={handleStartGame}
        onResetBrain={handleResetBrain}
      />
    );
  }

  const healthLabel = getHealthTierLabel(run.partyHealthAvg);
  const aliveCount = run.party.filter((p) => p.alive).length;

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0D1117] text-[#E6EDF3] flex flex-col">
      {/* Compact Top Game Control & Telemetry Strip */}
      <header className="h-14 shrink-0 border-b border-white/10 bg-[#121821] px-4 flex items-center justify-between gap-3">
        {/* Identity & Live Generation Telemetry */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-md overflow-hidden border border-amber-500/35 bg-[#0D1117] shrink-0">
            {!avatarErr ? (
              <img
                src={CHIMP_AVATAR_SRC}
                alt="ChimpBNA Pioneer"
                referrerPolicy="no-referrer"
                onError={() => setAvatarErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-mono text-amber-400">
                CB
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums whitespace-nowrap overflow-hidden">
            <span className="font-display font-semibold text-sm text-slate-100">
              ChimpBNA Trail
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-amber-400 font-semibold">Gen {brain.generation}</span>
            <span className="text-slate-500 hidden sm:inline">·</span>
            <span className="text-slate-300 hidden sm:inline">
              Avg {avgMilesAll.toLocaleString()} mi
            </span>
            <span className="text-slate-500 hidden md:inline">·</span>
            <span className="text-emerald-400 hidden md:inline">
              Win {winRateAll}%
            </span>
            <span className="text-slate-500 hidden lg:inline">·</span>
            <span className="text-slate-400 hidden lg:inline">
              {gensPerSec.toFixed(1)} gen/s
            </span>
          </div>
        </div>

        {/* Speed Controls: 1x/5x/25x Live OREGON.EXE DOSBox, 100x/Turbo Multi-Gen RL */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-[#0D1117] border border-white/10 rounded-lg p-0.5">
            {([
              { val: 1, label: '1x DOS', title: 'Live 1990 OREGON.EXE at authentic speed' },
              { val: 5, label: '5x DOS', title: 'Live 1990 OREGON.EXE at fast cycles' },
              { val: 25, label: 'Max DOS', title: 'Live 1990 OREGON.EXE at max DOSBox cycles' },
              { val: 100, label: '100x RL', title: 'Fast batch RL trainer sharing ChimpBNA brain' },
              { val: 1000, label: 'Turbo', title: 'Maximum generations/sec RL training' },
            ] as const).map((tier) => {
              const active = speedMultiplier === tier.val;
              return (
                <button
                  key={tier.val}
                  type="button"
                  title={tier.title}
                  onClick={() => {
                    if (speedMultiplier > 25 && tier.val <= 25) {
                      dosSessionRef.current = createInitialDosSession();
                      setDosRestartTrigger((n) => n + 1);
                    }
                    setSpeedMultiplier(tier.val);
                  }}
                  className={`px-2.5 py-1 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-amber-500 text-[#0D1117] font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tier.label}
                </button>
              );
            })}
          </div>

          {isDosMode && (
            <button
              type="button"
              onClick={() => setAutopilot((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                autopilot
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-[#0D1117] border-white/15 text-slate-300'
              }`}
              title="Toggle ChimpBNA AI Autopilot vs Manual Keyboard Control"
            >
              {autopilot ? <Bot className="w-3.5 h-3.5" /> : <Keyboard className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">{autopilot ? 'AI Auto' : 'Manual'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setAutoNextGen((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 ${
              autoNextGen
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-[#0D1117] border-white/10 text-slate-400 hover:text-slate-200'
            }`}
            title="Automatically start next generation on completion"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Auto-Gen</span>
          </button>

          <button
            type="button"
            onClick={() => setGameState(gameState === 'PLAYING' ? 'PAUSED' : 'PLAYING')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {gameState === 'PLAYING' ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Play</span>
              </>
            )}
          </button>

          {!isDosMode && (
            <button
              type="button"
              onClick={handleManualStep}
              className="p-1.5 rounded-lg border border-white/10 hover:bg-white/10 text-slate-300 transition-colors cursor-pointer shrink-0"
              title="Step 1 Day (S)"
            >
              <StepForward className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Direct Operant Conditioning & Utility Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleTrainerFeedback(-25)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Punish current AI decision (P)"
          >
            <ThumbsDown className="w-3.5 h-3.5" />
            <span>Punish</span>
          </button>

          <button
            type="button"
            onClick={() => handleTrainerFeedback(20)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Reward current AI decision (R)"
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            <span>Reward</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className="p-1.5 rounded-lg border border-white/10 hover:bg-white/10 text-slate-300 transition-colors cursor-pointer shrink-0"
            title="Mute / Unmute Audio (M)"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleResetBrain}
            className="p-1.5 rounded-lg border border-white/10 hover:bg-white/10 text-slate-300 transition-colors cursor-pointer shrink-0"
            title="Reset ChimpBNA Brain to Gen 1"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Split Game Workspace */}
      <main className="flex-1 min-h-0 p-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left 7 cols: Live 1990 OREGON.EXE DOSBox Viewport (or Turbo Visualizer) + Logs */}
        <section className="lg:col-span-7 flex flex-col min-h-0 gap-3">
          {/* Original OREGON.EXE DOSBox Canvas OR High-Speed RL Canvas */}
          <div className="flex-[1.55] min-h-[270px] relative flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 px-1">
              <span>
                {isDosMode
                  ? `MECC 1990 OREGON.EXE · ${dosStatus === 'running' ? dosScreenLabel : dosDetail}`
                  : 'Accelerated Multi-Gen RL Simulator (Shared ChimpBNA Weights)'}
              </span>
              <span className="text-slate-500">
                archive.org/details/oregon-trail-the-1990_202208
              </span>
            </div>

            <div className="flex-1 min-h-0">
              {isDosMode ? (
                <DosOregonEmulator
                  paused={gameState !== 'PLAYING'}
                  autopilot={autopilot}
                  cyclesSpeed={
                    speedMultiplier === 25
                      ? 'max'
                      : speedMultiplier === 5
                      ? 'fast'
                      : 'normal'
                  }
                  restartTrigger={dosRestartTrigger}
                  onObservation={handleDosObservation}
                  onStatusChange={(st, detail) => {
                    setDosStatus(st);
                    if (detail) setDosDetail(detail);
                  }}
                  onCommandReady={(cmd) => {
                    dosCmdRef.current = cmd;
                  }}
                />
              ) : (
                <TrailCanvas
                  run={run}
                  paused={gameState !== 'PLAYING'}
                  speedMultiplier={speedMultiplier}
                  pulseSeq={pulseSeq}
                  lastSignal={lastSignal}
                />
              )}
            </div>
          </div>

          {/* Telemetry Strip (adapts cleanly between Live DOSBox & Batch RL) */}
          <div className="bg-[#121821] border border-white/10 rounded-lg px-3.5 py-2.5 shrink-0">
            {isDosMode ? (
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-amber-400 font-semibold">
                    Stage: {dosSess.stage}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-200 truncate">{dosSess.statusLine}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-slate-300">~{dosSess.estMiles} mi</span>
                  <span className="text-slate-500">·</span>
                  <span
                    className={
                      dosSess.runNetReward >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }
                  >
                    Net RL {dosSess.runNetReward >= 0 ? '+' : ''}
                    {dosSess.runNetReward}
                  </span>
                  <span className="text-slate-500">·</span>
                  <button
                    type="button"
                    onClick={handleNextGeneration}
                    className="text-amber-400 hover:text-amber-300 underline underline-offset-2 cursor-pointer"
                  >
                    Reboot Run
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 text-xs font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">Date</div>
                    <div className="text-slate-100 font-medium truncate">
                      {formatTrailDate(run.startMonth, run.day)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">Party Health</div>
                    <div
                      className={`font-semibold ${
                        run.partyHealthAvg >= 70
                          ? 'text-emerald-400'
                          : run.partyHealthAvg >= 40
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {healthLabel} · {run.partyHealthAvg}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">Food</div>
                    <div
                      className={
                        run.foodLbs <= 40
                          ? 'text-rose-400 font-semibold'
                          : 'text-slate-100 font-semibold'
                      }
                    >
                      {run.foodLbs.toLocaleString()} lbs
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">Oxen & Cash</div>
                    <div className="text-slate-100">
                      {run.oxen} ox · ${run.cash}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">Ammo & Parts</div>
                    <div className="text-slate-100">
                      {run.bullets} rds ·{' '}
                      {run.spareParts.wheels +
                        run.spareParts.axles +
                        run.spareParts.tongues}{' '}
                      sp
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">Pace / Rations</div>
                    <div className="text-slate-200 capitalize truncate">
                      {run.pace} / {run.rations.replace('_', ' ')}
                    </div>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-3">
                    {run.party.map((member) => (
                      <span
                        key={member.id}
                        className={`font-mono tabular-nums ${
                          !member.alive
                            ? 'text-rose-400 line-through'
                            : member.ailment
                            ? 'text-amber-300'
                            : 'text-slate-300'
                        }`}
                      >
                        {member.name.split(' ')[0]}{' '}
                        {member.alive ? `${Math.round(member.health)}%` : 'DEAD'}
                      </span>
                    ))}
                  </div>
                  <span className="font-mono tabular-nums text-slate-400">
                    Alive {aliveCount}/5 · Net RL {run.runNetReward >= 0 ? '+' : ''}
                    {run.runNetReward}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Live AI Decision & Punishment Journal */}
          <div className="flex-1 min-h-[110px] bg-[#121821] border border-white/10 rounded-lg p-3 flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10 shrink-0">
              <div className="text-xs font-medium text-slate-200 truncate">
                {run.lastEventMessage}
              </div>
              {run.lastRewardDelta !== 0 && (
                <span
                  className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                    run.lastRewardDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {run.lastRewardDelta > 0 ? '+' : ''}
                  {run.lastRewardDelta} RL
                </span>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pt-2 space-y-1">
              {run.logs.slice(0, 18).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-baseline justify-between gap-3 text-xs py-0.5"
                >
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                      {entry.dateStr === '1848 (DOS)' ? 'DOS' : `D${entry.day}`}
                    </span>
                    <span
                      className={`truncate ${
                        entry.severity === 'punish'
                          ? 'text-rose-300'
                          : entry.severity === 'good'
                          ? 'text-emerald-300'
                          : entry.severity === 'milestone'
                          ? 'text-amber-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {entry.message}
                    </span>
                  </div>
                  {entry.rewardDelta !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums shrink-0 ${
                        entry.rewardDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {entry.rewardDelta >= 0 ? '+' : ''}
                      {entry.rewardDelta}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right 5 cols: ChimpBNA Atlas / Connectogram / Simulation Stats Dashboard */}
        <aside className="lg:col-span-5 flex flex-col min-h-0 bg-[#161E29] border border-white/10 rounded-lg p-3 gap-3">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-[#0D1117] border border-white/10 rounded-lg">
              {(
                [
                  { id: 'atlas', label: 'Brain Atlas' },
                  { id: 'connectogram', label: 'Connectogram' },
                  { id: 'stats', label: 'Training Stats' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    rightTab === tab.id
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
              Runs: {agg.totalRuns}
            </span>
          </div>

          <div className="flex-1 min-h-0">
            {rightTab === 'stats' ? (
              <StatsDashboard agg={agg} brain={brain} gensPerSec={gensPerSec} />
            ) : (
              <ChimpAtlasPanel
                brain={brain}
                mode={rightTab}
                selectedRegionId={selectedRegionId}
                onSelectRegion={setSelectedRegionId}
                onStimulateRegion={(id, delta) => handleTrainerFeedback(delta, id)}
              />
            )}
          </div>
        </aside>
      </main>

      {/* Pause / Victory / Game Over Modal */}
      {(gameState === 'PAUSED' || gameState === 'VICTORY' || gameState === 'GAME_OVER') && (
        <EndModal
          mode={
            gameState === 'PAUSED'
              ? 'paused'
              : gameState === 'VICTORY'
              ? 'victory'
              : 'game_over'
          }
          run={run}
          brain={brain}
          onResume={() => setGameState('PLAYING')}
          onNextGeneration={handleNextGeneration}
          onResetBrain={handleResetBrain}
          onReturnTitle={() => setGameState('TITLE_MENU')}
        />
      )}
    </div>
  );
}
