// Real-time 320x200 EGA/MCGA Framebuffer Vision Decoder for 1990 MS-DOS OREGON.EXE
// Classifies every screen structurally from empirically measured pixel geometry & color zones.

export type DosScreenKind =
  | 'BOOTING'
  | 'SPLASH'
  | 'MAIN_MENU'
  | 'PROFESSION'
  | 'NAME_ENTRY'
  | 'MONTH_SELECT'
  | 'MATT_STORE'
  | 'STORE_OR_ADVICE'
  | 'TRAIL_MENU'
  | 'TRAIL_TRAVELING'
  | 'RIVER_MENU'
  | 'RIVER_CROSSING'
  | 'HUNTING'
  | 'TOMBSTONE'
  | 'VICTORY';

export interface VisionObservation {
  screen: DosScreenKind;
  frameHash: string;
  frameDiff: number;
  blueRiverRatio: number;
  greenFieldRatio: number;
  whiteBoxRatio: number;
  darkBottomRatio: number;
  trailPopupPaused: boolean;
  hasDividerY10: boolean;
  hasDividerY24: boolean;
  hasDividerY40: boolean;
  hasDividerY96: boolean;
  hasDividerBottom: boolean;
  huntingTarget: { x: number; y: number } | null;
  hunterPos: { x: number; y: number } | null;
}

const W = 320;
const H = 200;

export function computeFrameHash(rgb: Uint8Array): string {
  let h = 2166136261;
  for (let y = 4; y < H - 4; y += 4) {
    for (let x = 4; x < W - 4; x += 6) {
      const i = (y * W + x) * 3;
      h ^= rgb[i] >> 4;
      h = Math.imul(h, 16777619);
      h ^= rgb[i + 1] >> 4;
      h = Math.imul(h, 16777619);
      h ^= rgb[i + 2] >> 4;
      h = Math.imul(h, 16777619);
    }
  }
  return (h >>> 0).toString(16);
}

export function computeFrameDiff(prev: Uint8Array | null, curr: Uint8Array): number {
  if (!prev || prev.length !== curr.length) return 1;
  let changed = 0;
  let total = 0;
  for (let y = 8; y < H - 8; y += 4) {
    for (let x = 8; x < W - 8; x += 4) {
      const i = (y * W + x) * 3;
      const d =
        Math.abs(prev[i] - curr[i]) +
        Math.abs(prev[i + 1] - curr[i + 1]) +
        Math.abs(prev[i + 2] - curr[i + 2]);
      if (d > 45) changed++;
      total++;
    }
  }
  return changed / Math.max(1, total);
}

function regionStats(
  rgb: Uint8Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number
) {
  let count = 0;
  let bright = 0;
  let blue = 0;
  let green = 0;
  let white = 0;
  let dark = 0;

  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const i = (y * W + x) * 3;
      const r = rgb[i];
      const g = rgb[i + 1];
      const b = rgb[i + 2];
      const sum = r + g + b;
      count++;
      if (sum > 260) bright++;
      if (sum < 45) dark++;
      if (r > 185 && g > 185 && b > 185) white++;
      if (b > 110 && b > r + 35 && b > g + 15) blue++;
      if (g > 85 && g > r + 22 && g > b + 18) green++;
    }
  }

  const denom = Math.max(1, count);
  return {
    brightRatio: bright / denom,
    blueRatio: blue / denom,
    greenRatio: green / denom,
    whiteRatio: white / denom,
    darkRatio: dark / denom,
  };
}

function scanHorizontalDivider(
  rgb: Uint8Array,
  yStart: number,
  yEnd: number,
  threshold = 0.65
): boolean {
  let maxRowDensity = 0;
  for (let y = yStart; y <= yEnd; y++) {
    let lit = 0;
    let total = 0;
    for (let x = 32; x < 288; x += 3) {
      const i = (y * W + x) * 3;
      if (rgb[i] + rgb[i + 1] + rgb[i + 2] > 140) lit++;
      total++;
    }
    maxRowDensity = Math.max(maxRowDensity, lit / Math.max(1, total));
  }
  return maxRowDensity >= threshold;
}

function scanHuntingEntities(rgb: Uint8Array): {
  huntingTarget: { x: number; y: number } | null;
  hunterPos: { x: number; y: number } | null;
} {
  let targetSumX = 0;
  let targetSumY = 0;
  let targetCount = 0;
  let hunterSumX = 0;
  let hunterSumY = 0;
  let hunterCount = 0;

  for (let y = 24; y < 176; y += 3) {
    for (let x = 16; x < 304; x += 3) {
      const i = (y * W + x) * 3;
      const r = rgb[i];
      const g = rgb[i + 1];
      const b = rgb[i + 2];
      if (r > 115 && g > 65 && g < 155 && b < 95 && r > g + 18) {
        targetSumX += x;
        targetSumY += y;
        targetCount++;
      }
      if (b > 130 && r < 110 && y > 40 && y < 165) {
        hunterSumX += x;
        hunterSumY += y;
        hunterCount++;
      }
    }
  }

  return {
    huntingTarget:
      targetCount >= 5
        ? { x: Math.round(targetSumX / targetCount), y: Math.round(targetSumY / targetCount) }
        : null,
    hunterPos:
      hunterCount >= 4
        ? { x: Math.round(hunterSumX / hunterCount), y: Math.round(hunterSumY / hunterCount) }
        : null,
  };
}

export function analyzeDosFrame(
  rgb: Uint8Array,
  prevRgb: Uint8Array | null,
  phaseHint: DosScreenKind
): VisionObservation {
  const frameHash = computeFrameHash(rgb);
  const frameDiff = computeFrameDiff(prevRgb, rgb);

  const full = regionStats(rgb, 0, 0, W, H);
  const band0_12 = regionStats(rgb, 24, 0, 296, 12);
  const band12_28 = regionStats(rgb, 24, 12, 296, 28);
  const grassTop = regionStats(rgb, 8, 16, 312, 38);
  const pic24_76 = regionStats(rgb, 16, 24, 304, 76);
  const midScene = regionStats(rgb, 20, 40, 300, 128);
  const tombCenter = regionStats(rgb, 114, 38, 226, 148);
  const leftGrass = regionStats(rgb, 4, 88, 68, 132);
  const rightGrass = regionStats(rgb, 262, 88, 316, 132);
  const popupBox76 = regionStats(rgb, 40, 76, 280, 108);
  const midGreen72_112 = regionStats(rgb, 20, 72, 300, 112);
  const panel128_184 = regionStats(rgb, 16, 128, 304, 184);
  const menuTail150_176 = regionStats(rgb, 70, 150, 260, 176);
  const bottomHalf = regionStats(rgb, 10, 128, 310, 196);

  const hasDividerY10 = scanHorizontalDivider(rgb, 6, 14, 0.70);
  const hasDividerY24 = scanHorizontalDivider(rgb, 22, 34, 0.48);
  const hasDividerY40 = scanHorizontalDivider(rgb, 36, 44, 0.70);
  const hasDividerY96 = scanHorizontalDivider(rgb, 92, 100, 0.70);
  const hasDividerBottom = scanHorizontalDivider(rgb, 170, 186, 0.70);

  const isGreenHillsTravel = midGreen72_112.greenRatio >= 0.45;
  const trailPopupPaused = isGreenHillsTravel
    ? frameDiff === 0 || popupBox76.whiteRatio > 0.18
    : popupBox76.whiteRatio < 0.84;

  let screen: DosScreenKind = phaseHint;

  if (full.darkRatio > 0.95) {
    screen = 'BOOTING';
  } else if (full.whiteRatio > 0.54 && pic24_76.whiteRatio > 0.72) {
    screen = 'SPLASH';
  } else if (
    band0_12.brightRatio < 0.04 &&
    tombCenter.whiteRatio >= 0.62 &&
    leftGrass.greenRatio >= 0.40 &&
    rightGrass.greenRatio >= 0.40
  ) {
    // OREGON.EXE tombstone epitaph screen ("Here lies ... / What would you like on the tombstone?")
    screen = 'TOMBSTONE';
  } else if (grassTop.greenRatio >= 0.14 && panel128_184.whiteRatio >= 0.45 && bottomHalf.darkRatio < 0.35) {
    // Active Oregon Trail rolling wagon scene (both open plains and green hills)
    screen = 'TRAIL_TRAVELING';
  } else if (full.greenRatio > 0.32 && midScene.greenRatio > 0.30) {
    screen = 'HUNTING';
  } else if (midScene.blueRatio >= 0.14 && bottomHalf.darkRatio >= 0.45) {
    screen = 'RIVER_CROSSING';
  } else if (
    hasDividerY24 &&
    !hasDividerY40 &&
    !hasDividerY10 &&
    hasDividerBottom &&
    band0_12.brightRatio > 0.04 &&
    bottomHalf.darkRatio > 0.75
  ) {
    // River crossing choice menu (1. ford, 2. caulk, 3. ferry, 4. wait)
    screen = 'RIVER_MENU';
  } else if (hasDividerY40 && hasDividerY96 && !hasDividerY10 && bottomHalf.darkRatio > 0.75 && pic24_76.whiteRatio < 0.50) {
    // Matt's General Store menu (has y=40 and y=96 dividers, not status white box)
    screen = 'MATT_STORE';
  } else if (hasDividerY40 && hasDividerBottom && band0_12.brightRatio < 0.20 && band12_28.brightRatio >= 0.15 && bottomHalf.darkRatio > 0.75) {
    screen = 'MAIN_MENU';
  } else if (hasDividerY10 && hasDividerBottom && band0_12.brightRatio >= 0.20 && band12_28.brightRatio < 0.15 && bottomHalf.darkRatio > 0.75) {
    screen = 'PROFESSION';
  } else if (hasDividerY10 && !hasDividerBottom && band0_12.brightRatio >= 0.20 && band12_28.brightRatio < 0.15 && bottomHalf.darkRatio > 0.75) {
    screen = 'MONTH_SELECT';
  } else if (
    hasDividerY40 &&
    !hasDividerBottom &&
    bottomHalf.darkRatio > 0.75 &&
    pic24_76.brightRatio > 0.20 &&
    menuTail150_176.brightRatio >= 0.018
  ) {
    // Landmark or Open-Trail Menu (1. Continue on trail ... 7. Trade / 8. Hunt)
    screen = 'TRAIL_MENU';
  } else if (
    !hasDividerY10 &&
    !hasDividerY40 &&
    !hasDividerBottom &&
    pic24_76.whiteRatio > 0.10 &&
    pic24_76.blueRatio > 0 &&
    bottomHalf.darkRatio > 0.85
  ) {
    screen = 'NAME_ENTRY';
  } else {
    screen = 'STORE_OR_ADVICE';
  }

  let huntingTarget: { x: number; y: number } | null = null;
  let hunterPos: { x: number; y: number } | null = null;
  if (screen === 'HUNTING') {
    const ent = scanHuntingEntities(rgb);
    huntingTarget = ent.huntingTarget;
    hunterPos = ent.hunterPos;
  }

  return {
    screen,
    frameHash,
    frameDiff,
    blueRiverRatio: midScene.blueRatio,
    greenFieldRatio: full.greenRatio,
    whiteBoxRatio: midScene.whiteRatio,
    darkBottomRatio: bottomHalf.darkRatio,
    trailPopupPaused,
    hasDividerY10,
    hasDividerY24,
    hasDividerY40,
    hasDividerY96,
    hasDividerBottom,
    huntingTarget,
    hunterPos,
  };
}
