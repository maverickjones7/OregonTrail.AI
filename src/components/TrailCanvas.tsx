import React, { useEffect, useRef } from 'react';
import { OREGON_LANDMARKS, TrailRunState } from '../engine/oregonTrail';

interface TrailCanvasProps {
  run: TrailRunState;
  paused: boolean;
  speedMultiplier: number;
  pulseSeq: number;
  lastSignal: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dust' | 'rain' | 'snow' | 'spark';
}

interface FloatingDelta {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export const TrailCanvas: React.FC<TrailCanvasProps> = ({
  run,
  paused,
  speedMultiplier,
  pulseSeq,
  lastSignal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef({ run, paused, speedMultiplier });
  simRef.current = { run, paused, speedMultiplier };

  const fxRef = useRef({
    scrollX: 0,
    wheelAngle: 0,
    shakeMag: 0,
    flashColor: '',
    flashAlpha: 0,
    hitstopTimer: 0,
    particles: [] as Particle[],
    floats: [] as FloatingDelta[],
    prevPulseSeq: pulseSeq,
  });

  // Trigger visual hit/reward feedback whenever a new RL event fires
  useEffect(() => {
    const fx = fxRef.current;
    if (pulseSeq === fx.prevPulseSeq) return;
    fx.prevPulseSeq = pulseSeq;

    const delta = run.lastRewardDelta;
    if (lastSignal === 'punish' || lastSignal === 'death') {
      fx.shakeMag = lastSignal === 'death' ? 12 : 7;
      fx.flashColor = '239, 68, 68';
      fx.flashAlpha = lastSignal === 'death' ? 0.34 : 0.22;
      fx.hitstopTimer = 0.045;
      if (delta !== 0) {
        fx.floats.push({
          x: 0.36,
          y: 0.56,
          vy: -0.09,
          text: `${delta} RL`,
          color: '#FCA5A5',
          life: 1.35,
          maxLife: 1.35,
        });
      }
    } else if (lastSignal === 'reward' || lastSignal === 'milestone' || lastSignal === 'victory') {
      fx.flashColor = '16, 185, 129';
      fx.flashAlpha = 0.16;
      if (delta > 0) {
        fx.floats.push({
          x: 0.36,
          y: 0.56,
          vy: -0.08,
          text: `+${delta} RL`,
          color: '#6EE7B7',
          life: 1.35,
          maxLife: 1.35,
        });
      }
      for (let i = 0; i < 10; i++) {
        fx.particles.push({
          x: 0.35 + (Math.random() - 0.5) * 0.08,
          y: 0.65 + (Math.random() - 0.5) * 0.05,
          vx: (Math.random() - 0.5) * 0.18,
          vy: -0.06 - Math.random() * 0.14,
          life: 0.85,
          maxLife: 0.85,
          size: 3,
          color: '#34D399',
          kind: 'spark',
        });
      }
    } else if (lastSignal === 'hunt') {
      fx.shakeMag = 3.5;
      fx.floats.push({
        x: 0.62,
        y: 0.52,
        vy: -0.08,
        text: `+${run.huntingResultPreview?.meatGained ?? 0} lbs`,
        color: '#FCD34D',
        life: 1.3,
        maxLife: 1.3,
      });
    }
  }, [pulseSeq, lastSignal, run.lastRewardDelta, run.huntingResultPreview]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = parent.getBoundingClientRect();
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(220, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const draw = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const { run: r, paused: isPaused, speedMultiplier: spd } = simRef.current;
      const fx = fxRef.current;

      const w = canvas.clientWidth || 720;
      const h = canvas.clientHeight || 420;

      // Simulation visual step
      if (fx.hitstopTimer > 0) {
        fx.hitstopTimer = Math.max(0, fx.hitstopTimer - dt);
      } else if (!isPaused && r.status === 'active') {
        const visualSpeed = r.pace === 'rest' || r.pendingEncounter ? 0.15 : Math.min(4.2, 0.75 + Math.log2(spd + 1) * 0.7);
        const paceFactor = r.pace === 'grueling' ? 1.55 : r.pace === 'strenuous' ? 1.25 : 1.0;
        const moveRate = 55 * visualSpeed * paceFactor;
        fx.scrollX += moveRate * dt;
        fx.wheelAngle += (moveRate * dt) / 16;

        // Dust puffs under wheels
        if (r.pace !== 'rest' && !r.pendingEncounter && Math.random() < 0.45) {
          fx.particles.push({
            x: 0.28 + Math.random() * 0.06,
            y: 0.755,
            vx: -0.09 - Math.random() * 0.05,
            vy: -0.02 - Math.random() * 0.03,
            life: 0.75,
            maxLife: 0.75,
            size: 3 + Math.random() * 4,
            color: 'rgba(214, 180, 132, 0.45)',
            kind: 'dust',
          });
        }
      }

      // Weather particles
      if (r.weather === 'rain' || r.weather === 'blizzard') {
        const count = r.weather === 'blizzard' ? 4 : 3;
        for (let i = 0; i < count; i++) {
          fx.particles.push({
            x: Math.random() * 1.1,
            y: -0.02,
            vx: r.weather === 'blizzard' ? -0.28 : -0.08,
            vy: r.weather === 'blizzard' ? 0.45 : 0.95,
            life: 1.8,
            maxLife: 1.8,
            size: r.weather === 'blizzard' ? 2.5 : 1.5,
            color: r.weather === 'blizzard' ? 'rgba(241, 245, 249, 0.85)' : 'rgba(125, 211, 252, 0.55)',
            kind: r.weather === 'blizzard' ? 'snow' : 'rain',
          });
        }
      }

      // Update particles & floats
      for (let i = fx.particles.length - 1; i >= 0; i--) {
        const p = fx.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0 || p.y > 1.05) {
          fx.particles.splice(i, 1);
        }
      }
      for (let i = fx.floats.length - 1; i >= 0; i--) {
        const fl = fx.floats[i];
        fl.y += fl.vy * dt;
        fl.life -= dt;
        if (fl.life <= 0) {
          fx.floats.splice(i, 1);
        }
      }

      fx.shakeMag = Math.max(0, fx.shakeMag - dt * 28);
      fx.flashAlpha = Math.max(0, fx.flashAlpha - dt * 0.75);

      const shakeX = fx.shakeMag > 0.2 ? (Math.random() - 0.5) * fx.shakeMag : 0;
      const shakeY = fx.shakeMag > 0.2 ? (Math.random() - 0.5) * fx.shakeMag : 0;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // 1. Sky Gradient matching region & weather
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
      if (r.weather === 'blizzard') {
        skyGrad.addColorStop(0, '#1E293B');
        skyGrad.addColorStop(1, '#475569');
      } else if (r.weather === 'rain') {
        skyGrad.addColorStop(0, '#0F172A');
        skyGrad.addColorStop(1, '#334155');
      } else if (r.weather === 'hot') {
        skyGrad.addColorStop(0, '#1E293B');
        skyGrad.addColorStop(0.55, '#92400E');
        skyGrad.addColorStop(1, '#F59E0B');
      } else {
        skyGrad.addColorStop(0, '#0F172A');
        skyGrad.addColorStop(0.58, '#1E3A5F');
        skyGrad.addColorStop(1, '#C27846');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-20, -20, w + 40, h + 40);

      // Sun / Moon disc
      const sunX = w * 0.78;
      const sunY = h * 0.22;
      ctx.fillStyle = r.weather === 'blizzard' || r.weather === 'rain' ? 'rgba(226, 232, 240, 0.22)' : 'rgba(253, 224, 71, 0.85)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
      ctx.fill();

      // 2. Parallax Mountains (height grows as we approach South Pass / Rockies 700-1700 mi)
      const mountainIntensity = r.miles < 400 ? 0.35 : r.miles < 1650 ? 1.0 : 0.7;
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      for (let x = 0; x <= w + 40; x += 40) {
        const wx = x + fx.scrollX * 0.14;
        const peak =
          Math.sin(wx * 0.009) * 34 * mountainIntensity +
          Math.cos(wx * 0.021) * 18 * mountainIntensity;
        ctx.lineTo(x, h * 0.54 - Math.abs(peak));
      }
      ctx.lineTo(w + 40, h * 0.68);
      ctx.lineTo(0, h * 0.68);
      ctx.closePath();
      ctx.fill();

      // Midground prairie hills
      ctx.fillStyle = r.miles > 1850 ? '#14532D' : r.weather === 'blizzard' ? '#475569' : '#365314';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.66);
      for (let x = 0; x <= w + 30; x += 30) {
        const wx = x + fx.scrollX * 0.35;
        const hill = Math.sin(wx * 0.015) * 12 + Math.cos(wx * 0.032) * 6;
        ctx.lineTo(x, h * 0.62 + hill);
      }
      ctx.lineTo(w + 30, h * 0.72);
      ctx.lineTo(0, h * 0.72);
      ctx.closePath();
      ctx.fill();

      // 3. Foreground Prairie & Dusty Trail
      const groundColor = r.weather === 'blizzard' ? '#64748B' : r.miles > 1850 ? '#166534' : '#3F3A26';
      ctx.fillStyle = groundColor;
      ctx.fillRect(0, h * 0.64, w, h * 0.36);

      // Trail road strip
      ctx.fillStyle = r.weather === 'blizzard' ? '#475569' : '#574734';
      ctx.fillRect(0, h * 0.72, w, h * 0.09);

      // Scrolling trail ruts / tufts
      ctx.strokeStyle = 'rgba(255, 237, 213, 0.15)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const rx = ((i * 80 - (fx.scrollX * 1.1) % 80) + w) % (w + 80) - 40;
        ctx.beginPath();
        ctx.moveTo(rx, h * 0.755);
        ctx.lineTo(rx + 28, h * 0.755);
        ctx.stroke();
      }

      // 4. River Crossing Foreground Overlay when at a river
      const isRiverScene = r.pendingEncounter?.type === 'river' || r.lastEventType === 'river';
      if (isRiverScene) {
        const riverGrad = ctx.createLinearGradient(0, h * 0.67, 0, h * 0.85);
        riverGrad.addColorStop(0, '#0284C7');
        riverGrad.addColorStop(1, '#0C4A6E');
        ctx.fillStyle = riverGrad;
        ctx.fillRect(w * 0.48, h * 0.66, w * 0.42, h * 0.19);

        // Animated water ripples
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 7; k++) {
          const ry = h * 0.69 + k * 9;
          const rx = w * 0.51 + ((now * 0.08 + k * 27) % (w * 0.34));
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + 24, ry);
          ctx.stroke();
        }
      }

      // 5. Hunting Scene Overlay (Bison + AI Crosshair)
      if (r.huntingResultPreview?.active) {
        const bisonX = w * 0.72 + Math.sin(now * 0.004) * 28;
        const bisonY = h * 0.675;
        // Stylized pixel-art bison silhouette
        ctx.fillStyle = '#451A03';
        ctx.fillRect(bisonX - 24, bisonY - 18, 42, 22);
        ctx.fillRect(bisonX - 30, bisonY - 22, 16, 18); // hump/head
        ctx.fillRect(bisonX - 20, bisonY + 4, 5, 10);
        ctx.fillRect(bisonX + 8, bisonY + 4, 5, 10);

        // AI Visuomotor Crosshair
        const aimX = bisonX - 4 + Math.cos(now * 0.01) * 5;
        const aimY = bisonY - 8 + Math.sin(now * 0.012) * 4;
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(aimX, aimY, 14, 0, Math.PI * 2);
        ctx.moveTo(aimX - 20, aimY);
        ctx.lineTo(aimX + 20, aimY);
        ctx.moveTo(aimX, aimY - 20);
        ctx.lineTo(aimX, aimY + 20);
        ctx.stroke();
      }

      // 6. Covered Wagon & Oxen Team (Hero Centerpiece)
      const wagonBaseX = w * 0.3;
      const wagonBaseY = h * 0.735;
      const bounce = r.pace === 'rest' || r.pendingEncounter ? 0 : Math.sin(fx.wheelAngle * 2) * 1.6;

      // Oxen (render up to 2 pairs visually if oxen > 0)
      const oxenCountVis = Math.min(2, Math.max(0, Math.ceil(r.oxen / 2)));
      for (let oxIdx = 0; oxIdx < oxenCountVis; oxIdx++) {
        const oxX = wagonBaseX + 74 + oxIdx * 48;
        const oxY = wagonBaseY - 14 + (oxIdx % 2 === 0 ? bounce * 0.5 : -bounce * 0.5);
        const legSwing = r.pace === 'rest' || r.pendingEncounter ? 0 : Math.sin(fx.wheelAngle * 2 + oxIdx) * 4;

        // Ox body
        ctx.fillStyle = oxIdx === 0 ? '#7C2D12' : '#9A3412';
        ctx.fillRect(oxX, oxY, 32, 16);
        // Ox head & horns
        ctx.fillRect(oxX + 29, oxY - 3, 10, 11);
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(oxX + 35, oxY - 3);
        ctx.lineTo(oxX + 39, oxY - 8);
        ctx.stroke();
        // Ox legs
        ctx.fillStyle = '#431407';
        ctx.fillRect(oxX + 4 + legSwing, oxY + 16, 4, 10);
        ctx.fillRect(oxX + 22 - legSwing, oxY + 16, 4, 10);
      }

      // Wagon tongue / hitch bar
      if (oxenCountVis > 0) {
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(wagonBaseX + 34, wagonBaseY - 6 + bounce);
        ctx.lineTo(wagonBaseX + 78, wagonBaseY - 4);
        ctx.stroke();
      }

      // Wagon bed
      ctx.fillStyle = '#78350F';
      ctx.fillRect(wagonBaseX - 38, wagonBaseY - 20 + bounce, 74, 16);

      // Canvas wagon bonnet (classic curved 1848 silhouette)
      ctx.fillStyle = '#F5F5F4';
      ctx.beginPath();
      ctx.moveTo(wagonBaseX - 40, wagonBaseY - 20 + bounce);
      ctx.quadraticCurveTo(wagonBaseX - 42, wagonBaseY - 56 + bounce, wagonBaseX - 2, wagonBaseY - 56 + bounce);
      ctx.quadraticCurveTo(wagonBaseX + 34, wagonBaseY - 56 + bounce, wagonBaseX + 32, wagonBaseY - 20 + bounce);
      ctx.closePath();
      ctx.fill();

      // Bonnet ribs
      ctx.strokeStyle = '#D6D3D1';
      ctx.lineWidth = 1.4;
      for (const ribOffset of [-20, -2, 16]) {
        ctx.beginPath();
        ctx.moveTo(wagonBaseX + ribOffset, wagonBaseY - 54 + bounce);
        ctx.lineTo(wagonBaseX + ribOffset, wagonBaseY - 20 + bounce);
        ctx.stroke();
      }

      // Chimp pioneer driver sitting on wagon seat
      ctx.fillStyle = '#5C3A21';
      ctx.beginPath();
      ctx.arc(wagonBaseX + 35, wagonBaseY - 28 + bounce, 6.5, 0, Math.PI * 2);
      ctx.fill();
      // Pioneer hat
      ctx.fillStyle = '#292524';
      ctx.fillRect(wagonBaseX + 27, wagonBaseY - 34 + bounce, 16, 3);
      ctx.fillRect(wagonBaseX + 30, wagonBaseY - 39 + bounce, 10, 5);

      // Rotating spoked wagon wheels
      for (const wheelX of [wagonBaseX - 22, wagonBaseX + 20]) {
        const wheelY = wagonBaseY - 2 + bounce;
        const radius = wheelX < wagonBaseX ? 13 : 11;
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(wheelX, wheelY, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 1.5;
        for (let s = 0; s < 4; s++) {
          const ang = fx.wheelAngle + (s * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(wheelX + Math.cos(ang) * radius, wheelY + Math.sin(ang) * radius);
          ctx.lineTo(wheelX - Math.cos(ang) * radius, wheelY - Math.sin(ang) * radius);
          ctx.stroke();
        }
      }

      // 7. Particles & Floating RL Deltas
      for (const p of fx.particles) {
        const px = p.x * w;
        const py = p.y * h;
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'rain') {
          ctx.fillRect(px, py, 1.5, 10);
        } else {
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      for (const fl of fx.floats) {
        const alpha = Math.max(0, fl.life / fl.maxLife);
        ctx.globalAlpha = alpha;
        ctx.font = '600 14px "JetBrains Mono", monospace';
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x * w, fl.y * h);
      }
      ctx.globalAlpha = 1;

      // 8. Route Milestone Map Strip at bottom of canvas
      const barX = 24;
      const barW = w - 48;
      const barY = h - 32;
      ctx.fillStyle = 'rgba(13, 17, 23, 0.72)';
      ctx.fillRect(barX - 8, barY - 18, barW + 16, 36);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(barX, barY);
      ctx.lineTo(barX + barW, barY);
      ctx.stroke();

      const progRatio = Math.min(1, r.miles / 2040);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(barX, barY);
      ctx.lineTo(barX + barW * progRatio, barY);
      ctx.stroke();

      for (const lm of OREGON_LANDMARKS) {
        const lx = barX + (lm.mile / 2040) * barW;
        const passed = r.miles >= lm.mile;
        ctx.fillStyle =
          lm.type === 'river'
            ? '#38BDF8'
            : lm.type === 'fort'
            ? '#F59E0B'
            : lm.type === 'destination'
            ? '#10B981'
            : '#94A3B8';
        ctx.globalAlpha = passed ? 1 : 0.45;
        ctx.beginPath();
        ctx.arc(lx, barY, lm.type === 'destination' || lm.type === 'fort' ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Wagon marker on route strip
      const markerX = barX + barW * progRatio;
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(markerX, barY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Next landmark label
      const nextLm = OREGON_LANDMARKS[r.nextLandmarkIdx] ?? OREGON_LANDMARKS[OREGON_LANDMARKS.length - 1];
      const milesToGo = Math.max(0, nextLm.mile - r.miles);
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(
        `NEXT: ${nextLm.name} (${milesToGo} mi)`,
        barX,
        barY - 6
      );
      ctx.textAlign = 'right';
      ctx.fillText(`${r.miles} / 2,040 mi`, barX + barW, barY - 6);
      ctx.textAlign = 'left';

      // Hit/Punish/Reward flash vignette
      if (fx.flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(${fx.flashColor}, ${fx.flashAlpha})`;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-[260px] bg-[#0D1117] overflow-hidden rounded-lg border border-white/10">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};
