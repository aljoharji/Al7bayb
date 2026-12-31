export interface Point2D {
  x: number;
  y: number;
}

export type BoardVariant = 'tri3' | 'square4' | 'pent5' | 'hex6';

export interface BoardGeometry {
  variant: BoardVariant;
  slotCount: number;
  sideLength: number;
  trackLength: number;
  trackPoints: Point2D[];
  /** For each boardSlot (0..slotCount-1): track index of its Base (Green starting dot) */
  baseIndices: number[];
  /** For each boardSlot (0..slotCount-1): track index right before Safe Zone branches off */
  safeEntranceIndices: number[];
  /** For each boardSlot (0..slotCount-1): 4 Safe Zone hole points [0..3] */
  safePoints: Point2D[][];
  /** For each boardSlot (0..slotCount-1): 4 Home nest hole points [0..3] */
  homePoints: Point2D[][];
  /** For each boardSlot (0..slotCount-1): anchor point for player label/badge */
  labelAnchors: Point2D[];
}

function polar(cx: number, cy: number, r: number, angleRad: number): Point2D {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function cubicBezier(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D, t: number): Point2D {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

function sampleBezierEquidistant(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  intervals: number
): Point2D[] {
  const SAMPLES = 240;
  const pts: Point2D[] = [];
  const cumLen: number[] = [0];
  let prev = p0;
  pts.push(prev);

  for (let i = 1; i <= SAMPLES; i++) {
    const cur = cubicBezier(p0, p1, p2, p3, i / SAMPLES);
    const d = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    cumLen.push(cumLen[cumLen.length - 1] + d);
    pts.push(cur);
    prev = cur;
  }

  const totalLen = cumLen[cumLen.length - 1];
  const result: Point2D[] = [p0];

  for (let k = 1; k < intervals; k++) {
    const target = (k / intervals) * totalLen;
    let lo = 0;
    let hi = SAMPLES;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumLen[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const idx = Math.max(1, lo);
    const l0 = cumLen[idx - 1];
    const l1 = cumLen[idx];
    const frac = l1 > l0 ? (target - l0) / (l1 - l0) : 0;
    result.push({
      x: pts[idx - 1].x + (pts[idx].x - pts[idx - 1].x) * frac,
      y: pts[idx - 1].y + (pts[idx].y - pts[idx - 1].y) * frac,
    });
  }

  return result;
}

interface StraightPetalConfig {
  variant: BoardVariant;
  slotCount: number;
  rOuter: number;
  rControl: number;
  holeAngleStep: number; // angular spacing along the straight rim segment in front of each player
  safeStep: number;
  homeRadius: number;
  homeSpacing: number;
  labelRadius: number;
}

/**
 * Straight-aligned Jackaroo N-petal board (3, 4, 5, or 6 players).
 * Every player's seat is centered at `seatAngle = PI/2 + s * (2*PI/N)`:
 *   - Slot 0 sits straight at Bottom (6 o'clock)
 *   - Their 2x2 Home Nest sits straight in front of their badge
 *   - Their Safe Zone branches straight inward toward the center
 *   - Their Green Base dot sits right beside their Safe Zone in front of them
 *   - The U-bend (1..14) sweeps cleanly through the quadrant between players
 */
function buildStraightPetalGeometry(cfg: StraightPetalConfig): BoardGeometry {
  const cx = 500;
  const cy = 500;
  const sideLength = 19;
  const trackLength = cfg.slotCount * sideLength;
  const sectorAngle = (2 * Math.PI) / cfg.slotCount;
  const step = cfg.holeAngleStep;

  const trackPoints: Point2D[] = [];
  const baseIndices: number[] = [];

  for (let s = 0; s < cfg.slotCount; s++) {
    baseIndices.push(s * sideLength);
    const seatAngle = Math.PI / 2 + s * sectorAngle;
    const nextSeatAngle = seatAngle + sectorAngle;

    // Base sits 1 hole clockwise of seatAngle; hole 18 is at seatAngle; hole 17 (safeEntrance) is 1 hole before seatAngle
    const aBase = seatAngle + step;
    const aHole14 = nextSeatAngle - 4 * step;
    const uSpan = aHole14 - aBase;

    const pBase = polar(cx, cy, cfg.rOuter, aBase);
    const pHole14 = polar(cx, cy, cfg.rOuter, aHole14);

    // Control points pull inward in the quadrant between player s and player s+1
    const c1 = polar(cx, cy, cfg.rControl, aBase + uSpan * 0.2);
    const c2 = polar(cx, cy, cfg.rControl, aBase + uSpan * 0.8);

    // 14 intervals along the U-bend -> Base (0) + holes 1..13 (14 points)
    const uPoints = sampleBezierEquidistant(pBase, c1, c2, pHole14, 14);
    for (const pt of uPoints) {
      trackPoints.push(pt);
    }

    // Holes 14, 15, 16, 17, 18 straight in front of next player (s+1)
    for (let j = 0; j < 5; j++) {
      const a = aHole14 + j * step;
      trackPoints.push(polar(cx, cy, cfg.rOuter, a));
    }
  }

  const safeEntranceIndices = baseIndices.map((b) => (b - 2 + trackLength) % trackLength);
  const safePoints: Point2D[][] = [];
  const homePoints: Point2D[][] = [];
  const labelAnchors: Point2D[] = [];

  for (let s = 0; s < cfg.slotCount; s++) {
    const seatAngle = Math.PI / 2 + s * sectorAngle;
    const entrancePt = trackPoints[safeEntranceIndices[s]];

    // Safe Zone goes straight inward parallel to the player's axis (toward center)
    const nIn: Point2D = {
      x: -Math.cos(seatAngle),
      y: -Math.sin(seatAngle),
    };

    const lane: Point2D[] = [];
    for (let k = 1; k <= 4; k++) {
      lane.push({
        x: entrancePt.x + nIn.x * (k * cfg.safeStep),
        y: entrancePt.y + nIn.y * (k * cfg.safeStep),
      });
    }
    safePoints.push(lane);

    // 2x2 Home Nest sits straight in front of the player (centered on seatAngle, outside track)
    const homeCenter = polar(cx, cy, cfg.homeRadius, seatAngle);
    const rot = seatAngle - Math.PI / 2;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const d = cfg.homeSpacing;
    const gridOffsets: [number, number][] = [
      [-d, -d],
      [d, -d],
      [-d, d],
      [d, d],
    ];
    homePoints.push(
      gridOffsets.map(([gx, gy]) => ({
        x: homeCenter.x + gx * cosR - gy * sinR,
        y: homeCenter.y + gx * sinR + gy * cosR,
      }))
    );

    // Player badge sits straight outside their Home Nest
    labelAnchors.push(polar(cx, cy, cfg.labelRadius, seatAngle));
  }

  return {
    variant: cfg.variant,
    slotCount: cfg.slotCount,
    sideLength,
    trackLength,
    trackPoints,
    baseIndices,
    safeEntranceIndices,
    safePoints,
    homePoints,
    labelAnchors,
  };
}

const TRI3_GEOMETRY = buildStraightPetalGeometry({
  variant: 'tri3',
  slotCount: 3,
  rOuter: 382,
  rControl: 132,
  holeAngleStep: 0.105,
  safeStep: 42,
  homeRadius: 432,
  homeSpacing: 15,
  labelRadius: 512,
});

const SQUARE4_GEOMETRY = buildStraightPetalGeometry({
  variant: 'square4',
  slotCount: 4,
  rOuter: 384,
  rControl: 148,
  holeAngleStep: 0.095,
  safeStep: 40,
  homeRadius: 432,
  homeSpacing: 14.5,
  labelRadius: 514,
});

const PENT5_GEOMETRY = buildStraightPetalGeometry({
  variant: 'pent5',
  slotCount: 5,
  rOuter: 388,
  rControl: 162,
  holeAngleStep: 0.085,
  safeStep: 36,
  homeRadius: 434,
  homeSpacing: 13.5,
  labelRadius: 518,
});

const HEX6_GEOMETRY = buildStraightPetalGeometry({
  variant: 'hex6',
  slotCount: 6,
  rOuter: 392,
  rControl: 176,
  holeAngleStep: 0.078,
  safeStep: 34,
  homeRadius: 436,
  homeSpacing: 12.5,
  labelRadius: 522,
});

export function getBoardGeometry(variant: BoardVariant): BoardGeometry {
  if (variant === 'tri3') return TRI3_GEOMETRY;
  if (variant === 'pent5') return PENT5_GEOMETRY;
  if (variant === 'hex6') return HEX6_GEOMETRY;
  return SQUARE4_GEOMETRY;
}
