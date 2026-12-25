export interface Point2D {
  x: number;
  y: number;
}

export interface BoardGeometry {
  variant: 'square4' | 'hex6';
  slotCount: number;
  sideLength: number;
  trackLength: number;
  trackPoints: Point2D[];
  /** For each boardSlot (0..slotCount-1): track index of its Base */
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

function lerp(a: Point2D, b: Point2D, t: number): Point2D {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Square 4-player Jackaroo board (also used for 2-player 1v1 on opposite slots 0 and 2).
 * 4 sides x 19 holes = 76 outer track holes in clockwise order around a rounded square.
 * Slot 0 = Bottom (starts near bottom-left, moves clockwise up left side -> top -> right -> bottom)
 * Slot 1 = Left
 * Slot 2 = Top
 * Slot 3 = Right
 *
 * ViewBox: 0 0 1000 1000, center (500, 500)
 */
export function buildSquare4Geometry(): BoardGeometry {
  const sideLength = 19;
  const trackLength = 76;
  const margin = 122;
  const min = margin;
  const max = 1000 - margin;
  const corners: Point2D[] = [
    { x: min, y: max }, // 0: bottom-left (Slot 0 base is right near here -> moves UP left side!)
    { x: min, y: min }, // 1: top-left
    { x: max, y: min }, // 2: top-right
    { x: max, y: max }, // 3: bottom-right
  ];

  // Put 19 evenly spaced holes along each of the 4 sides clockwise:
  // Side 0: bottom-left -> top-left (indices 0..18), so index 0 is bottom-left corner?
  // Even nicer: shift so Slot 0 sits cleanly at the BOTTOM center-left (like a real Jackaroo wooden board)
  // Let's trace clockwise from bottom-left (0):
  // Side 0 (indices 0..18): corners[0] -> corners[1] (left edge going UP)
  // Side 1 (indices 19..37): corners[1] -> corners[2] (top edge going RIGHT)
  // Side 2 (indices 38..56): corners[2] -> corners[3] (right edge going DOWN)
  // Side 3 (indices 57..75): corners[3] -> corners[0] (bottom edge going LEFT)
  // With Base at slot*19 + 4 (inset 4 holes from corner so base & safe lane look balanced!), wait:
  // Keeping baseIndices = [0, 19, 38, 57] makes math super clean if we place index 0 at the bottom-right-ish or bottom-left-ish of bottom edge!
  // Let's place index 0 at 4 holes from bottom-right moving LEFT along bottom edge? Wait:
  // Clockwise on a board:
  // Bottom edge goes RIGHT -> LEFT (x decreases).
  // Left edge goes BOTTOM -> TOP (y decreases).
  // Top edge goes LEFT -> RIGHT (x increases).
  // Right edge goes TOP -> BOTTOM (y increases).
  // Let's start index 0 at bottom-left + 4 holes? No, let's place index 0 cleanly on the BOTTOM edge, slightly right of center?
  // Wait: if Slot 0 is the BOTTOM player:
  // - Their Home nest is at the bottom-right or bottom-left corner.
  // - Their Base (index 0) is near the bottom-left (going clockwise up the left edge), OR on the bottom edge at t=0.72 (going left toward bottom-left corner)!
  // Let's check! If bottom edge goes right-to-left (from corners[3] to corners[0]):
  //   index 0..18 along bottom edge (t = 0/19 .. 18/19 from corners[3] to corners[0]) -> wait: then Base 0 is at corners[3] (bottom-right) and Safe Entrance is index 74 (near bottom-right on the right edge!).
  //   Even better: let's offset the visual ring by +4 holes along each side so:
  //   For Slot 0 (Bottom player):
  //     - Safe Entrance (index 74) is on the bottom edge (2 holes before Base 0)!
  //     - Base (index 0) is on the bottom edge (near bottom-left-center, 2 holes after Safe Entrance)!
  //     - Safe Zone (4 holes) branches straight UPWARD toward center from index 74!
  //     - Home Nest (4 holes) sits neatly right below/beside Base 0 at the bottom!
  //   Let's verify that visually!
  //   On the bottom edge (going RIGHT to LEFT, from x=878 to x=122 at y=878):
  //     Suppose side 0 starts at (x=720, y=878) -> goes left to (122, 878), then turns UP!
  //     Even cleaner: generate all 76 holes around the rounded square perimeter starting at bottom-right corner `corners[3]`,
  //     and rotate the index array by `offset = 5` holes so index `74` (Safe Entrance) is at bottom-right-center (`x≈620, y=878`),
  //     index `75` is at `x≈580`, and index `0` (Base) is at `x≈540, y=878` — right in front of the Bottom player!

  const rawPoints: Point2D[] = [];
  const edgeOrder: [Point2D, Point2D][] = [
    [corners[3], corners[0]], // bottom edge: right -> left
    [corners[0], corners[1]], // left edge: bottom -> top
    [corners[1], corners[2]], // top edge: left -> right
    [corners[2], corners[3]], // right edge: top -> bottom
  ];

  // Round the corners slightly for an authentic luxury wooden board feel
  const cornerRadius = 46;
  for (let side = 0; side < 4; side++) {
    const [a, b] = edgeOrder[side];
    for (let i = 0; i < sideLength; i++) {
      const t = i / sideLength;
      let pt = lerp(a, b, t);
      // Softly pull corner point (i === 0) inward toward center to form a gentle rounded corner
      if (i === 0) {
        const dx = 500 - pt.x;
        const dy = 500 - pt.y;
        const len = Math.hypot(dx, dy);
        pt = {
          x: pt.x + (dx / len) * (cornerRadius * 0.42),
          y: pt.y + (dy / len) * (cornerRadius * 0.42),
        };
      }
      rawPoints.push(pt);
    }
  }

  // Rotate indices so Base (index 0) sits near the middle-left of the bottom edge (slot 0 = bottom),
  // Safe Entrance (index 74) sits 2 holes before it on the bottom edge (near middle-right),
  // and the 4 Safe Zone holes go straight UP toward center!
  const visualOffset = 9; // index 0 is rawPoints[9] (middle of bottom edge!)
  const trackPoints: Point2D[] = [];
  for (let i = 0; i < trackLength; i++) {
    trackPoints.push(rawPoints[(i + visualOffset) % trackLength]);
  }

  const baseIndices = [0, 19, 38, 57];
  const safeEntranceIndices = baseIndices.map((b) => (b - 2 + trackLength) % trackLength);

  // Inward normal direction for each of the 4 sides (Bottom, Left, Top, Right)
  const inwardNormals: Point2D[] = [
    { x: 0, y: -1 }, // Slot 0 (Bottom) -> Safe lane goes UP
    { x: 1, y: 0 },  // Slot 1 (Left) -> Safe lane goes RIGHT
    { x: 0, y: 1 },  // Slot 2 (Top) -> Safe lane goes DOWN
    { x: -1, y: 0 }, // Slot 3 (Right) -> Safe lane goes LEFT
  ];

  // Tangent (clockwise direction) along each side
  const tangents: Point2D[] = [
    { x: -1, y: 0 }, // Bottom moves left
    { x: 0, y: -1 }, // Left moves up
    { x: 1, y: 0 },  // Top moves right
    { x: 0, y: 1 },  // Right moves down
  ];

  const safePoints: Point2D[][] = [];
  const homePoints: Point2D[][] = [];
  const labelAnchors: Point2D[] = [];

  for (let s = 0; s < 4; s++) {
    const entrance = trackPoints[safeEntranceIndices[s]];
    const base = trackPoints[baseIndices[s]];
    const n = inwardNormals[s];
    const t = tangents[s];

    // 4 Safe Zone holes stepping straight inward from Safe Entrance
    const lane: Point2D[] = [];
    for (let k = 1; k <= 4; k++) {
      lane.push({
        x: entrance.x + n.x * (k * 46),
        y: entrance.y + n.y * (k * 46),
      });
    }
    safePoints.push(lane);

    // 4 Home nest holes arranged in a neat 2x2 diamond/grid tucked inside near Base (offset along tangent)
    const nestCenter: Point2D = {
      x: base.x + n.x * 84 + t.x * 110,
      y: base.y + n.y * 84 + t.y * 110,
    };
    const nestOffsets: [number, number][] = [
      [-21, -21],
      [21, -21],
      [-21, 21],
      [21, 21],
    ];
    homePoints.push(
      nestOffsets.map(([ox, oy]) => ({
        x: nestCenter.x + ox,
        y: nestCenter.y + oy,
      }))
    );

    // Label anchor sits cleanly outside the wooden frame (48..952) with zero overlap
    labelAnchors.push({
      x: n.x !== 0 ? 500 - n.x * 524 : 500,
      y: n.y !== 0 ? 500 - n.y * 490 : 500,
    });
  }

  return {
    variant: 'square4',
    slotCount: 4,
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

/**
 * Hexagonal 6-player Jackaroo board (for 3v3 and 2v2v2).
 * 6 sides x 16 holes = 96 outer track holes in clockwise order around a regular hexagon.
 * ViewBox: 0 0 1000 1000, center (500, 500)
 */
export function buildHex6Geometry(): BoardGeometry {
  const sideLength = 16;
  const trackLength = 96;
  const cx = 500;
  const cy = 500;
  const radius = 432;

  // Flat-bottom hexagon vertices in clockwise order starting at bottom-right (+60 deg in screen coords where +y is down)
  // Angles in degrees: 60 (bottom-right), 120 (bottom-left), 180 (left), 240 (top-left), 300 (top-right), 0 (right)
  const vertexAnglesDeg = [60, 120, 180, 240, 300, 0];
  const vertices: Point2D[] = vertexAnglesDeg.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  });

  const rawPoints: Point2D[] = [];
  for (let side = 0; side < 6; side++) {
    const a = vertices[side];
    const b = vertices[(side + 1) % 6];
    for (let i = 0; i < sideLength; i++) {
      const t = i / sideLength;
      let pt = lerp(a, b, t);
      if (i === 0) {
        const dx = cx - pt.x;
        const dy = cy - pt.y;
        const len = Math.hypot(dx, dy);
        pt = { x: pt.x + (dx / len) * 12, y: pt.y + (dy / len) * 12 };
      }
      rawPoints.push(pt);
    }
  }

  // Offset by 8 holes so Base (index 0) sits right in the middle of the bottom edge (Slot 0 = bottom)
  const visualOffset = 8;
  const trackPoints: Point2D[] = [];
  for (let i = 0; i < trackLength; i++) {
    trackPoints.push(rawPoints[(i + visualOffset) % trackLength]);
  }

  const baseIndices = [0, 16, 32, 48, 64, 80];
  const safeEntranceIndices = baseIndices.map((b) => (b - 2 + trackLength) % trackLength);

  const safePoints: Point2D[][] = [];
  const homePoints: Point2D[][] = [];
  const labelAnchors: Point2D[] = [];

  for (let s = 0; s < 6; s++) {
    const entrance = trackPoints[safeEntranceIndices[s]];
    const base = trackPoints[baseIndices[s]];

    // Inward vector toward center (500, 500) from midpoint of this edge
    const vA = vertices[s];
    const vB = vertices[(s + 1) % 6];
    const mid: Point2D = { x: (vA.x + vB.x) / 2, y: (vA.y + vB.y) / 2 };
    const inDx = cx - mid.x;
    const inDy = cy - mid.y;
    const inLen = Math.hypot(inDx, inDy);
    const n: Point2D = { x: inDx / inLen, y: inDy / inLen };

    // Clockwise tangent along this edge
    const tDx = vB.x - vA.x;
    const tDy = vB.y - vA.y;
    const tLen = Math.hypot(tDx, tDy);
    const t: Point2D = { x: tDx / tLen, y: tDy / tLen };

    // 4 Safe Zone holes stepping inward from Safe Entrance
    const lane: Point2D[] = [];
    for (let k = 1; k <= 4; k++) {
      lane.push({
        x: entrance.x + n.x * (k * 36),
        y: entrance.y + n.y * (k * 36),
      });
    }
    safePoints.push(lane);

    // 4 Home nest holes tucked cleanly inside near Base along the tangent
    const nestCenter: Point2D = {
      x: base.x + n.x * 68 + t.x * 62,
      y: base.y + n.y * 68 + t.y * 62,
    };
    const nestOffsets: [number, number][] = [
      [-14, -14],
      [14, -14],
      [-14, 14],
      [14, 14],
    ];
    homePoints.push(
      nestOffsets.map(([ox, oy]) => ({
        x: nestCenter.x + ox,
        y: nestCenter.y + oy,
      }))
    );

    const isFlatEdge = Math.abs(n.x) < 0.1;
    const labelOffset = isFlatEdge ? 66 : 104;
    labelAnchors.push({
      x: mid.x - n.x * labelOffset,
      y: mid.y - n.y * labelOffset,
    });
  }

  return {
    variant: 'hex6',
    slotCount: 6,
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

const SQUARE4_GEOMETRY = buildSquare4Geometry();
const HEX6_GEOMETRY = buildHex6Geometry();

export function getBoardGeometry(variant: 'square4' | 'hex6'): BoardGeometry {
  return variant === 'hex6' ? HEX6_GEOMETRY : SQUARE4_GEOMETRY;
}
