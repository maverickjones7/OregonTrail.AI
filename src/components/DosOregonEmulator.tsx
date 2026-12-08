import React, { useEffect, useRef, useState } from 'react';
import { unzipSync } from 'fflate';
import { analyzeDosFrame, DosScreenKind, VisionObservation } from '../engine/dosVision';

// GLFW / js-dos v8 key codes expected by emulators wdosbox
export const DOS_KEY = {
  SPACE: 32,
  ENTER: 257,
  ESC: 256,
  BACKSPACE: 259,
  RIGHT: 262,
  LEFT: 263,
  DOWN: 264,
  UP: 265,
  KEY_0: 48,
  KEY_1: 49,
  KEY_2: 50,
  KEY_3: 51,
  KEY_4: 52,
  KEY_5: 53,
  KEY_6: 54,
  KEY_7: 55,
  KEY_8: 56,
  KEY_9: 57,
  Y: 89,
  N: 78,
};

export interface DosCommandHandle {
  pressKey: (keyCode: number, holdMs?: number) => Promise<void>;
  typeText: (text: string) => Promise<void>;
}

interface DosOregonEmulatorProps {
  paused: boolean;
  autopilot: boolean;
  cyclesSpeed: 'normal' | 'fast' | 'max';
  restartTrigger: number;
  onObservation: (obs: VisionObservation) => void;
  onStatusChange: (status: 'loading' | 'running' | 'error', detail?: string) => void;
  onCommandReady: (handle: DosCommandHandle | null) => void;
}

interface EmulatorCI {
  events: () => {
    onFrameSize: (cb: (w: number, h: number) => void) => void;
    onFrame: (cb: (rgb: Uint8Array | null, rgba: Uint8Array | null) => void) => void;
    onExit: (cb: () => void) => void;
  };
  screenshot: () => Promise<ImageData>;
  sendKeyEvent: (keyCode: number, pressed: boolean) => void;
  pause: () => void;
  resume: () => void;
  mute: () => void;
  unmute: () => void;
  exit: () => Promise<void>;
}

interface EmulatorsApi {
  pathPrefix: string;
  dosboxDirect: (initFs: unknown[]) => Promise<EmulatorCI>;
  dosboxWorker: (initFs: unknown[]) => Promise<EmulatorCI>;
}

async function loadEmulatorsScript(): Promise<EmulatorsApi> {
  const win = window as unknown as { emulators?: EmulatorsApi };
  if (win.emulators) {
    win.emulators.pathPrefix = '/emulators/';
    return win.emulators;
  }
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[data-emulators="true"]');
    if (existing) {
      if (win.emulators) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load emulators.js')));
      return;
    }
    const script = document.createElement('script');
    script.src = '/emulators/emulators.js';
    script.dataset.emulators = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load /emulators/emulators.js'));
    document.head.appendChild(script);
  });
  const loaded = (window as unknown as { emulators?: EmulatorsApi }).emulators;
  if (!loaded) {
    throw new Error('emulators global missing after loading script');
  }
  loaded.pathPrefix = '/emulators/';
  return loaded;
}

function normalizeTo320x200Rgb(
  rgb: Uint8Array | null,
  rgba: Uint8Array | null,
  w: number,
  h: number
): Uint8Array | null {
  if (!rgb && !rgba) return null;
  if (w === 320 && h === 200 && rgb) {
    return new Uint8Array(rgb);
  }
  const out = new Uint8Array(320 * 200 * 3);
  for (let y = 0; y < 200; y++) {
    const sy = Math.min(h - 1, Math.floor((y * h) / 200));
    for (let x = 0; x < 320; x++) {
      const sx = Math.min(w - 1, Math.floor((x * w) / 320));
      const dstIdx = (y * 320 + x) * 3;
      if (rgb) {
        const srcIdx = (sy * w + sx) * 3;
        out[dstIdx] = rgb[srcIdx];
        out[dstIdx + 1] = rgb[srcIdx + 1];
        out[dstIdx + 2] = rgb[srcIdx + 2];
      } else if (rgba) {
        const srcIdx = (sy * w + sx) * 4;
        out[dstIdx] = rgba[srcIdx];
        out[dstIdx + 1] = rgba[srcIdx + 1];
        out[dstIdx + 2] = rgba[srcIdx + 2];
      }
    }
  }
  return out;
}

export const DosOregonEmulator: React.FC<DosOregonEmulatorProps> = ({
  paused,
  autopilot,
  cyclesSpeed,
  restartTrigger,
  onObservation,
  onStatusChange,
  onCommandReady,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ciRef = useRef<EmulatorCI | null>(null);
  const phaseHintRef = useRef<DosScreenKind>('SPLASH');
  const latestRgb320Ref = useRef<Uint8Array | null>(null);
  const prevAnalyzedRgbRef = useRef<Uint8Array | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const cyclesSpeedRef = useRef(cyclesSpeed);
  cyclesSpeedRef.current = cyclesSpeed;

  const onObsRef = useRef(onObservation);
  const onStatusRef = useRef(onStatusChange);
  const onCmdRef = useRef(onCommandReady);
  onObsRef.current = onObservation;
  onStatusRef.current = onStatusChange;
  onCmdRef.current = onCommandReady;

  const [bootMessage, setBootMessage] = useState('Fetching Oregon_The_1990.zip from Archive.org...');
  const [frameDims, setFrameDims] = useState({ w: 320, h: 200 });

  useEffect(() => {
    let cancelled = false;
    let localCi: EmulatorCI | null = null;
    let imageDataBuf: ImageData | null = null;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    latestRgb320Ref.current = null;
    prevAnalyzedRgbRef.current = null;
    phaseHintRef.current = 'SPLASH';

    const bootDos = async () => {
      try {
        onStatusRef.current('loading', 'Loading DOSBox WASM & Archive.org package...');
        setBootMessage('Loading DOSBox WASM & Archive.org OREGON.EXE...');

        const [emu, zipRes] = await Promise.all([
          loadEmulatorsScript(),
          fetch('/api/oregon-trail.zip'),
        ]);
        if (!zipRes.ok) {
          throw new Error(`Archive.org proxy error: HTTP ${zipRes.status}`);
        }
        const zipArr = new Uint8Array(await zipRes.arrayBuffer());
        if (cancelled) return;

        setBootMessage('Mounting OREGON.EXE (MECC 1990)...');
        const unzipped = unzipSync(zipArr);
        const files = Object.entries(unzipped).map(([filePath, contents]) => ({
          path: filePath,
          contents: new Uint8Array(contents),
        }));

        const initialCycles =
          cyclesSpeedRef.current === 'max'
            ? 'cycles=fixed 28000'
            : cyclesSpeedRef.current === 'fast'
            ? 'cycles=fixed 18000'
            : 'cycles=fixed 9000';

        const dosConfig = {
          dosboxConf: [
            '[sdl]',
            'autolock=false',
            '[cpu]',
            'core=auto',
            initialCycles,
            '[autoexec]',
            '@echo off',
            'mount c .',
            'c:',
            'OREGON.EXE',
          ].join('\n'),
          jsdosConf: { version: '8' },
        };

        const bundle = [dosConfig, ...files];
        const ci = await emu.dosboxWorker(bundle).catch(() => emu.dosboxDirect(bundle));
        if (cancelled) {
          await ci.exit().catch(() => {});
          return;
        }
        localCi = ci;
        ciRef.current = ci;
        ci.mute();

        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        let curW = 320;
        let curH = 200;

        ci.events().onFrameSize((w, h) => {
          curW = w;
          curH = h;
          setFrameDims({ w, h });
          if (canvas) {
            canvas.width = w;
            canvas.height = h;
          }
          if (ctx) {
            imageDataBuf = ctx.createImageData(w, h);
          }
        });

        ci.events().onFrame((rgb, rgba) => {
          if (cancelled || !ctx || !canvas) return;
          const w = canvas.width || curW;
          const h = canvas.height || curH;

          if (!imageDataBuf || imageDataBuf.width !== w || imageDataBuf.height !== h) {
            imageDataBuf = ctx.createImageData(w, h);
          }

          if (rgba) {
            imageDataBuf.data.set(rgba);
            ctx.putImageData(imageDataBuf, 0, 0);
          } else if (rgb) {
            const dst = imageDataBuf.data;
            const total = w * h;
            for (let i = 0, j = 0; i < total; i++, j += 3) {
              const d = i * 4;
              dst[d] = rgb[j];
              dst[d + 1] = rgb[j + 1];
              dst[d + 2] = rgb[j + 2];
              dst[d + 3] = 255;
            }
            ctx.putImageData(imageDataBuf, 0, 0);
          }

          const norm = normalizeTo320x200Rgb(rgb, rgba, w, h);
          if (norm) {
            latestRgb320Ref.current = norm;
          }
        });

        const handle: DosCommandHandle = {
          pressKey: async (keyCode: number, holdMs = 60) => {
            if (!ciRef.current) return;
            ciRef.current.sendKeyEvent(keyCode, true);
            await new Promise((r) => setTimeout(r, holdMs));
            ciRef.current?.sendKeyEvent(keyCode, false);
          },
          typeText: async (text: string) => {
            for (const ch of text.toUpperCase()) {
              const code = ch.charCodeAt(0);
              if (!ciRef.current) return;
              ciRef.current.sendKeyEvent(code, true);
              await new Promise((r) => setTimeout(r, 40));
              ciRef.current?.sendKeyEvent(code, false);
              await new Promise((r) => setTimeout(r, 45));
            }
          },
        };

        onCmdRef.current(handle);
        onStatusRef.current('running', 'OREGON.EXE active in DOSBox');
        setBootMessage('');

        // Sequential active vision polling loop so static menus never stall the AI
        const runPoll = async () => {
          if (cancelled) return;
          if (!pausedRef.current) {
            let frame320 = latestRgb320Ref.current;
            if (!frame320 && ciRef.current) {
              try {
                const shot = await ciRef.current.screenshot();
                frame320 = normalizeTo320x200Rgb(
                  null,
                  new Uint8Array(shot.data.buffer),
                  shot.width,
                  shot.height
                );
                if (frame320) latestRgb320Ref.current = frame320;
              } catch {
                // ignore screenshot race during boot
              }
            }
            if (frame320) {
              const obs = analyzeDosFrame(
                frame320,
                prevAnalyzedRgbRef.current,
                phaseHintRef.current
              );
              prevAnalyzedRgbRef.current = frame320;
              phaseHintRef.current = obs.screen;
              onObsRef.current(obs);
            }
          }
          if (!cancelled) {
            const nextMs =
              cyclesSpeedRef.current === 'max'
                ? 170
                : cyclesSpeedRef.current === 'fast'
                ? 240
                : 360;
            pollTimer = setTimeout(runPoll, nextMs);
          }
        };
        pollTimer = setTimeout(runPoll, 250);
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to initialize DOSBox';
          setBootMessage(msg);
          onStatusRef.current('error', msg);
        }
      }
    };

    bootDos();

    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      onCmdRef.current(null);
      if (localCi) {
        localCi.exit().catch(() => {});
        ciRef.current = null;
      }
    };
  }, [restartTrigger]);

  // Pause / resume DOSBox cleanly
  useEffect(() => {
    const ci = ciRef.current;
    if (!ci) return;
    if (paused) ci.pause();
    else ci.resume();
  }, [paused]);

  // Manual keyboard passthrough when autopilot is OFF
  useEffect(() => {
    if (autopilot || paused) return;
    const mapKey = (e: KeyboardEvent): number | null => {
      if (e.key === 'Enter') return DOS_KEY.ENTER;
      if (e.key === 'Escape') return DOS_KEY.ESC;
      if (e.key === 'Backspace') return DOS_KEY.BACKSPACE;
      if (e.key === ' ') return DOS_KEY.SPACE;
      if (e.key === 'ArrowRight') return DOS_KEY.RIGHT;
      if (e.key === 'ArrowLeft') return DOS_KEY.LEFT;
      if (e.key === 'ArrowDown') return DOS_KEY.DOWN;
      if (e.key === 'ArrowUp') return DOS_KEY.UP;
      if (e.key.length === 1) {
        const up = e.key.toUpperCase().charCodeAt(0);
        if ((up >= 48 && up <= 57) || (up >= 65 && up <= 90)) return up;
      }
      return null;
    };

    const onDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = mapKey(e);
      if (code !== null && ciRef.current) {
        ciRef.current.sendKeyEvent(code, true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const code = mapKey(e);
      if (code !== null && ciRef.current) {
        ciRef.current.sendKeyEvent(code, false);
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [autopilot, paused]);

  return (
    <div className="relative w-full h-full min-h-[260px] bg-black rounded-lg border border-white/10 overflow-hidden flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={frameDims.w}
        height={frameDims.h}
        className="w-full h-full object-contain"
        style={{ imageRendering: 'pixelated' }}
      />

      {bootMessage && (
        <div className="absolute inset-0 bg-[#0D1117]/90 flex flex-col items-center justify-center p-6 text-center gap-2">
          <div className="text-xs font-mono text-amber-400">
            archive.org/details/oregon-trail-the-1990_202208
          </div>
          <div className="text-sm text-slate-200 font-medium">{bootMessage}</div>
        </div>
      )}
    </div>
  );
};
