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

/**
 * Samples a cubic Bezier curve into `count` equidistant points (including start, excluding end).
 * Specifically, returns points for i = 0..count-1 where i=0 is p0 and i=count would be p3.
 */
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

interface PetalLayoutConfig {
  variant: BoardVariant;
  slotCount: number;
  rOuter: number;
  rControl: number;
  rimSpanRatio: number; // fraction of sectorAngle used by outer rim 14..18..nextBase
  safeStep: number;
  homeOffsetAngle: number;
  homeRadius: number;
  homeSpacing: number;
  labelRadius: number;
}

/**
 * Builds an authentic Jackaroo N-petal board (4, 5, or 6 players).
 * Each sector has 19 holes:
 *   0: Base (Green starting dot)
 *   1..14: Inward U-bend curving around the player's side toward the center and back out
 *   15..18: Outer rim arc leading clockwise to the next player's Base
 * Safe Zone (4 holes) branches straight inward from hole 17 (base - 2).
 * Home Nest (2x2 diamond of 4 holes) sits cleanly near each player's Base.
 */
function buildPetalGeometry(cfg: PetalLayoutConfig): BoardGeometry {
  const cx = 500;
  const cy = 500;
  const sideLength = 19;
  const trackLength = cfg.slotCount * sideLength;
  const sectorAngle = (2 * Math.PI) / cfg.slotCount;
  const uSpan = sectorAngle * (1 - cfg.rimSpanRatio);
  const rimSpan = sectorAngle * cfg.rimSpanRatio;

  // Center sector 0's U-bend at the bottom (angle = PI/2)
  // So Base 0 sits to the right of bottom-center, and U-bend sweeps clockwise across bottom-center
  const uCenter0 = Math.PI / 2;
  const base0Angle = uCenter0 - uSpan / 2;

  const trackPoints: Point2D[] = [];
  const baseIndices: number[] = [];

  for (let s = 0; s < cfg.slotCount; s++) {
    baseIndices.push(s * sideLength);
    const aStart = base0Angle + s * sectorAngle;
    const aEndU = aStart + uSpan;
    const aNextBase = aStart + sectorAngle;

    const pBase = polar(cx, cy, cfg.rOuter, aStart);
    const pHole14 = polar(cx, cy, cfg.rOuter, aEndU);

    // Control points pull the curve smoothly inward toward center to form the classic Jackaroo U-petal
    const c1 = polar(cx, cy, cfg.rControl, aStart + uSpan * 0.22);
    const c2 = polar(cx, cy, cfg.rControl, aStart + uSpan * 0.78);

    // 14 intervals along the U-bend -> produces Base (0) + holes 1..13 (14 points total)
    const uPoints = sampleBezierEquidistant(pBase, c1, c2, pHole14, 14);
    for (const pt of uPoints) {
      trackPoints.push(pt);
    }

    // Remaining 5 holes (14, 15, 16, 17, 18) along the outer rim arc up to (but excluding) next Base
    for (let j = 0; j < 5; j++) {
      const a = aEndU + (j / 5) * rimSpan;
      trackPoints.push(polar(cx, cy, cfg.rOuter, a));
    }
  }

  const safeEntranceIndices = baseIndices.map((b) => (b - 2 + trackLength) % trackLength);
  const safePoints: Point2D[][] = [];
  const homePoints: Point2D[][] = [];
  const labelAnchors: Point2D[] = [];

  for (let s = 0; s < cfg.slotCount; s++) {
    const entrancePt = trackPoints[safeEntranceIndices[s]];
    // Inward unit vector from safeEntrance toward center (500, 500)
    const inDx = cx - entrancePt.x;
    const inDy = cy - entrancePt.y;
    const inLen = Math.hypot(inDx, inDy);
    const nIn: Point2D = { x: inDx / inLen, y: inDy / inLen };

    const lane: Point2D[] = [];
    for (let k = 1; k <= 4; k++) {
      lane.push({
        x: entrancePt.x + nIn.x * (k * cfg.safeStep),
        y: entrancePt.y + nIn.y * (k * cfg.safeStep),
      });
    }
    safePoints.push(lane);

    // Home nest (2x2 rotated diamond) tucked cleanly beside Base along the player's outer area
    const aBase = base0Angle + s * sectorAngle;
    const homeAngle = aBase + cfg.homeOffsetAngle;
    const homeCenter = polar(cx, cy, cfg.homeRadius, homeAngle);

    // Align 2x2 diamond with radial direction
    const cosA = Math.cos(homeAngle);
    const sinA = Math.sin(homeAngle);
    const d = cfg.homeSpacing;
    const localOffsets: [number, number][] = [
      [-d, 0],
      [0, -d],
      [d, 0],
      [0, d],
    ];
    homePoints.push(
      localOffsets.map(([lx, ly]) => ({
        x: homeCenter.x + lx * cosA - ly * sinA,
        y: homeCenter.y + lx * sinA + ly * cosA,
      }))
    );

    // Label anchor sits outside the board centered on each player's petal
    const petalMidAngle = uCenter0 + s * sectorAngle;
    labelAnchors.push(polar(cx, cy, cfg.labelRadius, petalMidAngle));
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

const TRI3_GEOMETRY = buildPetalGeometry({
  variant: 'tri3',
  slotCount: 3,
  rOuter: 382,
  rControl: 132,
  rimSpanRatio: 0.28,
  safeStep: 42,
  homeOffsetAngle: 0.2,
  homeRadius: 432,
  homeSpacing: 20,
  labelRadius: 512,
});

const SQUARE4_GEOMETRY = buildPetalGeometry({
  variant: 'square4',
  slotCount: 4,
  rOuter: 384,
  rControl: 148,
  rimSpanRatio: 0.28,
  safeStep: 40,
  homeOffsetAngle: 0.16,
  homeRadius: 430,
  homeSpacing: 19,
  labelRadius: 514,
});

const PENT5_GEOMETRY = buildPetalGeometry({
  variant: 'pent5',
  slotCount: 5,
  rOuter: 388,
  rControl: 162,
  rimSpanRatio: 0.29,
  safeStep: 36,
  homeOffsetAngle: 0.14,
  homeRadius: 432,
  homeSpacing: 17,
  labelRadius: 518,
});

const HEX6_GEOMETRY = buildPetalGeometry({
  variant: 'hex6',
  slotCount: 6,
  rOuter: 392,
  rControl: 176,
  rimSpanRatio: 0.3,
  safeStep: 34,
  homeOffsetAngle: 0.12,
  homeRadius: 434,
  homeSpacing: 16,
  labelRadius: 522,
});

export function getBoardGeometry(variant: BoardVariant): BoardGeometry {
  if (variant === 'tri3') return TRI3_GEOMETRY;
  if (variant === 'pent5') return PENT5_GEOMETRY;
  if (variant === 'hex6') return HEX6_GEOMETRY;
  return SQUARE4_GEOMETRY;
}
