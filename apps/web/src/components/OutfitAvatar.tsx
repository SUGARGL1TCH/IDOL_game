import { useEffect, useRef } from 'react';
import type { MemberView, OutfitId } from '@label/shared-types';
import { getOutfitDefinition } from '@label/game-core';

const W = 160;
const H = 300;

type Pt = [number, number];
type Skin = { base: string; light: string; shade: string; deep: string };
type Hair = { base: string; light: string; dark: string };
type Palette = { base: string; light: string; dark: string };

const SKINS: Skin[] = [
  { base: '#f7d9c4', light: '#fff0e4', shade: '#dcae95', deep: '#b9856d' },
  { base: '#f2cdb4', light: '#ffe5d3', shade: '#d5a184', deep: '#ae7a5f' },
  { base: '#e3b190', light: '#f8cfb1', shade: '#c08765', deep: '#96603f' },
  { base: '#c68f6d', light: '#e2ae8c', shade: '#a06949', deep: '#754630' },
  { base: '#9a6547', light: '#b98160', shade: '#774731', deep: '#522e1e' },
  { base: '#fbe6d6', light: '#fff6ee', shade: '#e4bda6', deep: '#c0927b' },
];

const HAIRS: Hair[] = [
  { base: '#241c26', light: '#4a3a4c', dark: '#100b12' },
  { base: '#3a2821', light: '#624a3d', dark: '#1c120d' },
  { base: '#70482c', light: '#a06c45', dark: '#402512' },
  { base: '#d8b678', light: '#f5dfa9', dark: '#9c7c45' },
  { base: '#c9c3cc', light: '#f1edf4', dark: '#8a8391' },
  { base: '#8a4a3f', light: '#b06a58', dark: '#572b24' },
  { base: '#9c5c6e', light: '#c18393', dark: '#663545' },
  { base: '#2c3a52', light: '#4c5e7a', dark: '#17202f' },
];

const EYES = ['#5b3b2e', '#6d4a36', '#4a3a2c', '#6f5530', '#7a5a3f', '#4f5f72'];

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shadeHex(hex: string, amount: number): string {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16));
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const adjust = (n: number) => clamp(n + amount * 255);
  return `rgb(${adjust(channels[0]!)},${adjust(channels[1]!)},${adjust(channels[2]!)})`;
}

function P(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function spans(points: Pt[], visit: (y: number, x0: number, x1: number) => void): void {
  let top = Infinity;
  let bottom = -Infinity;
  for (const point of points) {
    top = Math.min(top, point[1]);
    bottom = Math.max(bottom, point[1]);
  }
  for (let y = Math.round(top); y <= Math.round(bottom); y += 1) {
    const crossings: number[] = [];
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i]!;
      const b = points[(i + 1) % points.length]!;
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        crossings.push(Math.round(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])));
      }
    }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const x0 = crossings[i]!;
      const x1 = crossings[i + 1]!;
      if (x1 >= x0) visit(y, x0, x1);
    }
  }
}

function fillPoly(ctx: CanvasRenderingContext2D, points: Pt[], color: string): void {
  ctx.fillStyle = color;
  spans(points, (y, x0, x1) => {
    ctx.fillRect(x0, y, x1 - x0 + 1, 1);
  });
}

function fillShaded(
  ctx: CanvasRenderingContext2D,
  points: Pt[],
  palette: { base: string; light: string; dark?: string; shade?: string },
  topLight = false,
): void {
  const dark = palette.dark ?? palette.shade ?? palette.base;
  let first = true;
  spans(points, (y, x0, x1) => {
    const width = x1 - x0 + 1;
    ctx.fillStyle = palette.base;
    ctx.fillRect(x0, y, width, 1);
    if (width > 2) {
      ctx.fillStyle = palette.light;
      ctx.fillRect(x0, y, Math.min(2, width), 1);
      ctx.fillStyle = dark;
      ctx.fillRect(x1 - 1, y, Math.min(2, width), 1);
    }
    if (topLight && first) {
      ctx.fillStyle = palette.light;
      ctx.fillRect(x0, y, width, 1);
      first = false;
    }
  });
}

function insetPoly(points: Pt[], amount: number): Pt[] {
  let cx = 0;
  let cy = 0;
  for (const point of points) {
    cx += point[0];
    cy += point[1];
  }
  cx /= points.length;
  cy /= points.length;
  return points.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    const length = Math.hypot(dx, dy) || 1;
    return [x - (dx / length) * amount, y - (dy / length) * amount] as Pt;
  });
}

function fillOutlined(
  ctx: CanvasRenderingContext2D,
  points: Pt[],
  base: string,
  outline: string,
  inset = 2,
): void {
  fillPoly(ctx, points, outline);
  fillPoly(ctx, insetPoly(points, inset), base);
}

function mirror(points: Pt[]): Pt[] {
  return points.map(([x, y]) => [W - x, y] as Pt);
}

function fillEllipseShaded(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  palette: Palette,
): void {
  for (let y = -ry; y <= ry; y += 1) {
    const width = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    ctx.fillStyle = palette.base;
    ctx.fillRect(cx - width, cy + y, width * 2 + 1, 1);
    if (width > 2) {
      ctx.fillStyle = palette.light;
      ctx.fillRect(cx - width, cy + y, 2, 1);
      ctx.fillStyle = palette.dark;
      ctx.fillRect(cx + width - 1, cy + y, 2, 1);
    }
  }
}

/* ---------------------------------------------------------------- */
/* Hair                                                              */
/* ---------------------------------------------------------------- */

function longHairShape(wavy: boolean): Pt[] {
  if (!wavy) {
    return [
      [58, 14], [102, 14], [110, 24], [112, 50], [108, 76], [112, 104],
      [108, 134], [113, 162], [105, 182], [96, 170], [92, 142], [94, 112],
      [90, 88], [70, 88], [66, 112], [68, 142], [64, 170], [55, 182],
      [47, 162], [52, 134], [48, 104], [52, 76], [48, 50], [50, 24],
    ];
  }
  return [
    [58, 14], [102, 14], [110, 25], [108, 48], [114, 70], [110, 94],
    [117, 118], [112, 144], [118, 168], [109, 188], [99, 176], [97, 148],
    [102, 126], [95, 106], [100, 84], [93, 62], [89, 42], [71, 42],
    [67, 62], [60, 84], [65, 106], [58, 126], [63, 148], [61, 176],
    [51, 188], [42, 168], [48, 144], [43, 118], [50, 94], [46, 70],
    [52, 48], [50, 25],
  ];
}

function bobShape(): Pt[] {
  return [
    [54, 16], [106, 16], [113, 28], [112, 46], [107, 64], [100, 80],
    [92, 92], [84, 88], [82, 74], [78, 74], [76, 88], [68, 92],
    [60, 80], [53, 64], [48, 46], [47, 28],
  ];
}

function bunShape(cx: number, cy: number, rx: number, ry: number): Pt[] {
  const points: Pt[] = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = (Math.PI * 2 * i) / 16;
    points.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry] as Pt);
  }
  return points;
}

function hairStrands(
  ctx: CanvasRenderingContext2D,
  shape: Pt[],
  hair: Hair,
  from: number,
  to: number,
  step = 7,
): void {
  const sheen = shadeHex(hair.base, 0.24);
  spans(insetPoly(shape, 3), (y, x0, x1) => {
    if (y >= from && y <= to) {
      const wave = Math.round(Math.sin(y / 9) * 2);
      if (y % 2 === 0) P(ctx, x0 + 4 + wave, y, 1, 1, sheen);
      if (y % 3 === 0) P(ctx, x1 - 5 - wave, y, 1, 1, sheen);
      if ((y - from) % step === 0) {
        P(ctx, x0 + 9 + wave, y, 1, 2, hair.dark);
        P(ctx, x1 - 10 - wave, y, 1, 2, hair.dark);
      }
    }
  });
}

function drawPonytail(ctx: CanvasRenderingContext2D, hair: Hair, loose: boolean): void {
  const tail: Pt[] = [
    [98, 16], [110, 14], [120, 24], [127, 42], [128, 64], [124, 88],
    [128, 112], [121, 134], [112, 128], [115, 106], [110, 84], [106, 60],
    [100, 40], [94, 28],
  ];
  fillOutlined(ctx, tail, hair.base, hair.dark);
  hairStrands(ctx, tail, hair, 28, 126);
  if (loose) {
    const looseTail: Pt[] = [
      [50, 70], [60, 84], [58, 114], [54, 140], [46, 132], [44, 104], [46, 84],
    ];
    fillOutlined(ctx, looseTail, hair.base, hair.dark);
    hairStrands(ctx, looseTail, hair, 78, 136);
  }
  P(ctx, 96, 22, 7, 3, '#c65f7f');
  P(ctx, 97, 21, 5, 1, '#ea9ab2');
  P(ctx, 96, 24, 7, 1, '#8f3c56');
}

function drawBackHair(ctx: CanvasRenderingContext2D, style: number, hair: Hair): void {
  if (style === 2) {
    const cap: Pt[] = [
      [58, 16], [102, 16], [108, 28], [104, 46], [98, 58], [90, 50],
      [70, 50], [62, 58], [56, 46], [52, 28],
    ];
    fillOutlined(ctx, cap, hair.base, hair.dark);
    hairStrands(ctx, cap, hair, 22, 52);
    drawPonytail(ctx, hair, true);
    return;
  }
  if (style === 3) {
    const loose: Pt[] = [
      [52, 34], [60, 22], [100, 22], [108, 34], [112, 60], [108, 90],
      [112, 118], [106, 142], [96, 136], [92, 108], [94, 82], [88, 62],
      [72, 62], [66, 82], [68, 108], [64, 136], [54, 142], [48, 118],
      [52, 90], [48, 60],
    ];
    fillOutlined(ctx, loose, hair.base, hair.dark);
    hairStrands(ctx, loose, hair, 36, 138);
    return;
  }
  if (style === 4) {
    const shape = longHairShape(true);
    fillOutlined(ctx, shape, hair.base, hair.dark);
    hairStrands(ctx, shape, hair, 30, 170);
    return;
  }
  if (style === 5) {
    const shape = bobShape();
    fillOutlined(ctx, shape, hair.base, hair.dark);
    hairStrands(ctx, shape, hair, 24, 88);
    return;
  }
  const shape = longHairShape(style === 1);
  fillOutlined(ctx, shape, hair.base, hair.dark);
  hairStrands(ctx, shape, hair, 26, style === 1 ? 180 : 174);
  if (style === 0) {
    // Straight glass-hair shine bands.
    spans(insetPoly(shape, 4), (y, x0, x1) => {
      if (y >= 38 && y <= 150) {
        P(ctx, x0 + 3, y, 1, 1, hair.light);
        P(ctx, x1 - 4, y, 1, 1, hair.light);
      }
    });
  }
}

function bangsShape(style: number): Pt[] {
  switch (style) {
    case 1:
      return [
        [60, 21], [100, 21], [99, 29], [94, 32], [88, 29], [82, 33],
        [75, 29], [69, 34], [63, 31], [60, 27],
      ];
    case 2:
      return [
        [60, 21], [100, 21], [99, 28], [94, 31], [88, 28], [81, 33],
        [74, 30], [67, 34], [62, 30], [60, 26],
      ];
    case 3:
      return [
        [60, 21], [100, 21], [100, 29], [95, 32], [90, 30], [85, 32],
        [80, 30], [75, 32], [70, 30], [65, 32], [60, 30],
      ];
    case 4:
      return [
        [60, 21], [100, 21], [99, 29], [95, 34], [91, 28], [87, 33],
        [84, 27], [80, 23], [76, 27], [73, 33], [69, 28], [65, 34],
        [61, 29],
      ];
    case 5:
      return [
        [60, 21], [100, 21], [99, 28], [95, 32], [89, 30], [83, 34],
        [77, 31], [71, 35], [65, 32], [60, 28],
      ];
    default:
      return [
        [58, 21], [102, 21], [102, 28], [98, 33], [93, 27], [88, 32],
        [84, 28], [80, 33], [76, 28], [71, 32], [66, 27], [61, 32],
        [58, 28],
      ];
  }
}

function drawFrontHair(
  ctx: CanvasRenderingContext2D,
  style: number,
  hair: Hair,
  skin: Skin,
): void {
  // Crown volume.
  const cap: Pt[] = [
    [61, 14], [99, 14], [104, 22], [102, 28], [96, 27], [64, 27], [58, 28], [56, 22],
  ];
  fillOutlined(ctx, cap, hair.base, hair.dark, 1.6);
  P(ctx, 69, 17, 6, 1, shadeHex(hair.base, 0.26));
  P(ctx, 84, 16, 5, 1, shadeHex(hair.base, 0.26));
  P(ctx, 63, 19, 3, 2, shadeHex(hair.base, 0.22));

  const bangs = bangsShape(style);
  fillOutlined(ctx, bangs, hair.base, hair.dark, 1.2);
  P(ctx, 69, 23, 3, 1, shadeHex(hair.base, 0.3));
  P(ctx, 86, 22, 3, 1, shadeHex(hair.base, 0.26));
  P(ctx, 74, 26, 1, 4, shadeHex(hair.base, 0.24));
  P(ctx, 90, 26, 1, 3, shadeHex(hair.base, 0.24));
  // Strand separation and a few loose wisps below the fringe.
  P(ctx, 66, 27, 1, 5, hair.dark);
  P(ctx, 74, 25, 1, 6, hair.dark);
  P(ctx, 84, 24, 1, 7, hair.dark);
  P(ctx, 92, 27, 1, 5, hair.dark);
  P(ctx, 70, 32, 1, 3, hair.base);
  P(ctx, 81, 32, 1, 3, hair.base);
  P(ctx, 89, 31, 1, 3, hair.base);
  P(ctx, 78, 31, 3, 1, hair.dark);
  P(ctx, 88, 29, 2, 1, hair.dark);
  // Wispy gaps in the fringe so it doesn't read as a helmet.
  P(ctx, 65, 31, 2, 2, skin.base);
  P(ctx, 73, 33, 1, 1, skin.base);
  P(ctx, 85, 31, 2, 1, skin.base);
  P(ctx, 91, 32, 1, 1, skin.base);

  // Face-framing strands, kept outside the cheeks.
  const longLocks = style >= 5 ? false : true;
  const lock: Pt[] = longLocks
    ? [[56, 25], [62, 29], [63, 58], [60, 90], [56, 110], [52, 94], [51, 66], [51, 42]]
    : [[57, 26], [62, 30], [61, 47], [57, 55], [54, 45], [53, 34]];
  fillOutlined(ctx, lock, hair.base, hair.dark, 1.2);
  fillOutlined(ctx, mirror(lock), hair.base, hair.dark, 1.2);
  for (const points of [lock, mirror(lock)]) {
    spans(insetPoly(points, 2), (y, x0, x1) => {
      if (y > 30) P(ctx, x0 + 1, y, 1, 1, shadeHex(hair.base, 0.22));
      if (y > 48) P(ctx, x1 - 1, y, 1, 1, hair.dark);
    });
  }

  // Updos sit on top of the crown.
  if (style === 3) {
    for (const cx of [61, 99]) {
      fillPoly(ctx, bunShape(cx, 15, 10, 8), hair.dark);
      fillEllipseShaded(ctx, cx, 14, 8, 6, hair);
      P(ctx, cx - 4, 9, 5, 1, hair.light);
      P(ctx, cx + 2, 17, 4, 1, hair.dark);
      P(ctx, cx - 3, 21, 7, 2, '#c65f7f');
      P(ctx, cx - 2, 21, 5, 1, '#ea9ab2');
    }
  }
  if (style === 4) {
    fillPoly(ctx, bunShape(82, 12, 9, 7), hair.dark);
    fillEllipseShaded(ctx, 82, 11, 7, 6, hair);
    P(ctx, 78, 8, 4, 1, hair.light);
    P(ctx, 84, 15, 3, 1, hair.dark);
    P(ctx, 79, 17, 7, 2, '#c65f7f');
    P(ctx, 80, 17, 5, 1, '#ea9ab2');
  }

  // Fine flyaways.
  P(ctx, 71, 13, 1, 2, hair.base);
  P(ctx, 93, 12, 1, 2, hair.base);
  P(ctx, 57, 21, 2, 1, hair.base);
  P(ctx, 103, 21, 2, 1, hair.base);
  P(ctx, 63, 30, 1, 4, hair.base);
  P(ctx, 98, 30, 1, 4, hair.base);
}

/* ---------------------------------------------------------------- */
/* Head and body                                                     */
/* ---------------------------------------------------------------- */

function drawNeck(ctx: CanvasRenderingContext2D, skin: Skin): void {
  P(ctx, 73, 62, 15, 18, skin.shade);
  P(ctx, 74, 63, 13, 17, skin.base);
  P(ctx, 75, 63, 2, 15, skin.light);
  P(ctx, 86, 65, 1, 14, skin.shade);
  P(ctx, 74, 76, 13, 2, skin.shade);
  P(ctx, 67, 81, 9, 1, skin.light);
  P(ctx, 84, 81, 9, 1, skin.light);
  P(ctx, 72, 84, 1, 6, skin.shade);
  P(ctx, 87, 84, 1, 6, skin.shade);
}

function drawTorso(ctx: CanvasRenderingContext2D, skin: Skin): void {
  const torso: Pt[] = [
    [66, 76], [94, 76], [101, 79], [103, 92], [97, 110], [95, 120],
    [99, 129], [61, 129], [65, 120], [63, 110], [57, 92], [59, 79],
  ];
  fillShaded(ctx, torso, skin);
  // Collarbones and décolletage.
  P(ctx, 68, 83, 9, 1, skin.light);
  P(ctx, 83, 83, 9, 1, skin.light);
  P(ctx, 77, 86, 1, 6, skin.shade);
  P(ctx, 83, 86, 1, 6, skin.shade);
  // Bust and waist shading.
  P(ctx, 62, 92, 2, 20, skin.light);
  P(ctx, 96, 94, 2, 18, skin.shade);
  P(ctx, 66, 112, 3, 8, skin.shade);
  P(ctx, 91, 112, 3, 8, skin.shade);
  // Navel.
  P(ctx, 79, 118, 2, 1, skin.shade);
  P(ctx, 79, 117, 1, 1, skin.light);
  // Hip highlight.
  P(ctx, 68, 124, 6, 1, skin.light);
}

function drawArm(ctx: CanvasRenderingContext2D, side: -1 | 1, skin: Skin): void {
  // Rounded shoulder cap so the arm meets the torso without a notch.
  const shoulder: Pt[] = [[57, 74], [67, 74], [67, 85], [56, 85]];
  fillShaded(ctx, side < 0 ? shoulder : mirror(shoulder), skin);
  const upperLeft: Pt[] = [[50, 80], [61, 80], [61, 119], [50, 119]];
  const foreLeft: Pt[] = [[48, 117], [58, 117], [57, 144], [47, 145]];
  const points = side < 0 ? upperLeft : mirror(upperLeft);
  const fore = side < 0 ? foreLeft : mirror(foreLeft);
  fillShaded(ctx, points, skin);
  fillShaded(ctx, fore, skin);
  P(ctx, side < 0 ? 52 : 105, 96, 7, 1, skin.shade);
  P(ctx, side < 0 ? 49 : 106, 121, 8, 1, skin.shade);
  P(ctx, side < 0 ? 49 : 107, 134, 5, 1, skin.light);
}

function drawHand(ctx: CanvasRenderingContext2D, side: -1 | 1, skin: Skin): void {
  const handLeft: Pt[] = [[45, 141], [57, 140], [59, 153], [56, 159], [48, 159], [45, 153]];
  const hand = side < 0 ? handLeft : mirror(handLeft);
  fillShaded(ctx, hand, skin);
  // Finger separations, knuckles and nails.
  P(ctx, side < 0 ? 49 : 107, 146, 1, 9, skin.shade);
  P(ctx, side < 0 ? 52 : 104, 147, 1, 8, skin.shade);
  P(ctx, side < 0 ? 55 : 102, 148, 1, 6, skin.shade);
  P(ctx, side < 0 ? 46 : 110, 144, 2, 5, skin.base);
  P(ctx, side < 0 ? 47 : 110, 150, 1, 1, skin.light);
  P(ctx, side < 0 ? 47 : 110, 156, 1, 1, '#fbe4d6');
  P(ctx, side < 0 ? 50 : 107, 157, 1, 1, '#fbe4d6');
  P(ctx, side < 0 ? 53 : 104, 157, 1, 1, '#fbe4d6');
}

function drawLegs(ctx: CanvasRenderingContext2D, skin: Skin): void {
  const leftThigh: Pt[] = [
    [63, 123], [81, 123], [78, 170], [77, 192], [67, 192], [65, 170],
  ];
  const leftCalf: Pt[] = [
    [66, 190], [78, 190], [80, 206], [78, 228], [75, 250], [69, 250],
    [68, 228], [66, 206],
  ];
  for (const thigh of [leftThigh, mirror(leftThigh)]) fillShaded(ctx, thigh, skin);
  for (const calf of [leftCalf, mirror(leftCalf)]) fillShaded(ctx, calf, skin);
  // Knee shaping.
  P(ctx, 67, 188, 10, 1, skin.shade);
  P(ctx, 68, 189, 8, 1, skin.light);
  P(ctx, 83, 188, 10, 1, skin.shade);
  P(ctx, 84, 189, 8, 1, skin.light);
  // Thigh highlights and contours.
  P(ctx, 66, 128, 2, 44, skin.light);
  P(ctx, 91, 128, 2, 44, skin.light);
  P(ctx, 75, 132, 1, 40, skin.shade);
  P(ctx, 84, 132, 1, 40, skin.shade);
  // Calf highlights and shin contours.
  P(ctx, 68, 194, 2, 30, skin.light);
  P(ctx, 90, 194, 2, 30, skin.light);
  P(ctx, 74, 210, 1, 30, skin.shade);
  P(ctx, 84, 210, 1, 30, skin.shade);
  // Ankles.
  P(ctx, 69, 246, 6, 1, skin.shade);
  P(ctx, 85, 246, 6, 1, skin.shade);
}

function drawHead(ctx: CanvasRenderingContext2D, skin: Skin): void {
  const outer: Pt[] = [
    [66, 21], [94, 21], [99, 26], [101, 35], [100, 49], [97, 58], [92, 65],
    [85, 69], [75, 69], [68, 65], [63, 58], [60, 49], [59, 35], [61, 26],
  ];
  fillPoly(ctx, outer, skin.shade);
  fillPoly(
    ctx,
    [
      [67, 23], [93, 23], [97, 28], [99, 35], [98, 49], [95, 57], [90, 63],
      [84, 67], [76, 67], [70, 63], [65, 57], [62, 49], [61, 35], [63, 28],
    ],
    skin.base,
  );
  // Glass-skin highlights.
  P(ctx, 68, 26, 13, 2, skin.light);
  P(ctx, 66, 29, 3, 5, skin.light);
  P(ctx, 71, 48, 1, 5, skin.light);
  P(ctx, 89, 30, 2, 6, skin.light);
  P(ctx, 80, 65, 4, 1, skin.light);
  // Contour.
  P(ctx, 95, 33, 3, 16, skin.shade);
  P(ctx, 91, 55, 4, 8, skin.shade);
  P(ctx, 65, 55, 3, 7, skin.shade);
  P(ctx, 92, 64, 2, 2, skin.deep);
  // Ears with jewelry.
  for (const ear of [[58, 62], [98, 102]] as const) {
    P(ctx, ear[0], 42, 4, 13, skin.shade);
    P(ctx, ear[0] + 1, 43, 3, 11, skin.base);
    P(ctx, ear[0] + 1, 45, 1, 6, skin.light);
    P(ctx, ear[0] + 1, 48, 2, 2, skin.shade);
  }
  // Jaw shadow on neck.
  P(ctx, 70, 67, 20, 2, 'rgba(107,55,64,0.16)');
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  eyeColor: string,
  beautyMark: boolean,
): void {
  const irisDark = shadeHex(eyeColor, -0.32);
  const irisLight = shadeHex(eyeColor, 0.18);
  const lash = '#241722';

  // Soft eyeshadow and rosy blush.
  ctx.fillStyle = 'rgba(196,105,126,0.20)';
  ctx.fillRect(66, 36, 13, 3);
  ctx.fillRect(81, 36, 13, 3);
  ctx.fillStyle = 'rgba(227,113,133,0.30)';
  ctx.fillRect(65, 50, 9, 7);
  ctx.fillRect(87, 50, 9, 7);
  P(ctx, 67, 51, 2, 1, 'rgba(255,255,255,0.30)');
  P(ctx, 92, 51, 2, 1, 'rgba(255,255,255,0.26)');

  for (const side of [-1, 1] as const) {
    const ex = side < 0 ? 65 : 83;
    // Large, tall doe eyes.
    P(ctx, ex + 2, 41, 10, 12, '#fff8f2');
    P(ctx, ex + 3, 40, 8, 1, '#fff8f2');
    P(ctx, ex + 1, 43, 1, 8, '#f7e7e2');
    P(ctx, ex + 11, 43, 1, 8, '#f1dfda');
    // Softly winged upper lash.
    P(ctx, ex + 2, 40, 10, 2, lash);
    P(ctx, ex + (side < 0 ? 0 : 9), 40, 2, 3, lash);
    P(ctx, ex + (side < 0 ? 0 : 10), 42, 2, 1, lash);
    P(ctx, ex + (side < 0 ? 1 : 10), 39, 1, 1, lash);
    P(ctx, ex + (side < 0 ? 4 : 7), 39, 1, 1, lash);
    // Iris, pupil and glossy reflections, touching the lower lid.
    P(ctx, ex + 3, 42, 8, 11, irisDark);
    P(ctx, ex + 3, 43, 8, 10, eyeColor);
    P(ctx, ex + 4, 49, 6, 4, irisLight);
    P(ctx, ex + 5, 44, 2, 9, '#160f18');
    P(ctx, ex + 7, 46, 1, 5, irisDark);
    P(ctx, ex + 3, 43, 1, 2, '#ffffff');
    P(ctx, ex + 9, 48, 1, 2, '#ffffff');
    P(ctx, ex + 10, 43, 1, 1, 'rgba(255,255,255,0.6)');
    // Lower lash.
    P(ctx, ex + 3, 53, 8, 1, '#9c6670');
    // Lid crease.
    P(ctx, ex + 2, 38, 10, 1, 'rgba(154,92,106,0.38)');
  }

  // Straight brows.
  P(ctx, 67, 37, 10, 1, '#583640');
  P(ctx, 70, 36, 5, 1, '#583640');
  P(ctx, 65, 38, 2, 1, '#7b525b');
  P(ctx, 83, 37, 10, 1, '#583640');
  P(ctx, 85, 36, 5, 1, '#583640');
  P(ctx, 93, 38, 2, 1, '#7b525b');

  // Slim nose with highlight.
  P(ctx, 79, 49, 1, 8, skin.light);
  P(ctx, 80, 57, 3, 1, skin.shade);
  P(ctx, 78, 58, 1, 1, skin.deep);
  P(ctx, 83, 58, 1, 1, skin.deep);
  P(ctx, 79, 58, 3, 1, skin.light);

  // Full glossy lips with a cupid's bow.
  P(ctx, 75, 60, 4, 1, '#a94a60');
  P(ctx, 81, 60, 4, 1, '#a94a60');
  P(ctx, 78, 59, 2, 1, '#a94a60');
  P(ctx, 82, 59, 2, 1, '#a94a60');
  P(ctx, 80, 60, 1, 1, '#8e3c50');
  P(ctx, 74, 61, 12, 2, '#cf6c82');
  P(ctx, 75, 63, 10, 1, '#b95971');
  P(ctx, 77, 62, 2, 1, '#eaa0b1');
  P(ctx, 83, 62, 1, 1, '#e28fa2');
  P(ctx, 73, 61, 1, 1, '#8e3c50');
  P(ctx, 86, 61, 1, 1, '#8e3c50');

  // Cheek glow and chin.
  P(ctx, 65, 50, 2, 1, 'rgba(255,248,242,0.45)');
  P(ctx, 94, 50, 2, 1, 'rgba(255,248,242,0.38)');
  P(ctx, 79, 67, 3, 1, 'rgba(255,255,255,0.30)');

  if (beautyMark) {
    P(ctx, 94, 55, 1, 1, '#6d3a43');
  }
}

/* ---------------------------------------------------------------- */
/* Shoes                                                             */
/* ---------------------------------------------------------------- */

function footPoints(): Pt[] {
  return [[57, 250], [73, 249], [77, 254], [77, 263], [73, 267], [57, 267]];
}

function drawSneaker(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  upper: Palette,
  sole: string,
  accent: string,
): void {
  const points = side < 0 ? footPoints() : mirror(footPoints());
  fillShaded(ctx, points, upper);
  const x = side < 0 ? 56 : 82;
  // Chunky sole.
  P(ctx, x, 266, 22, 5, sole);
  P(ctx, x, 269, 22, 2, shadeHex(sole, -0.18));
  P(ctx, x + 1, 266, 20, 1, shadeHex(sole, 0.3));
  for (let i = 0; i < 4; i += 1) {
    P(ctx, x + 2 + i * 5, 271, 3, 1, shadeHex(sole, -0.3));
  }
  // Toe cap.
  P(ctx, side < 0 ? 70 : 86, 256, 7, 9, shadeHex(upper.base, 0.08));
  P(ctx, side < 0 ? 70 : 86, 263, 6, 2, upper.dark);
  // Panels.
  P(ctx, x + 3, 252, 7, 2, upper.light);
  P(ctx, x + 2, 257, 6, 1, upper.dark);
  P(ctx, x + 10, 258, 6, 1, upper.dark);
  // Laces.
  for (let i = 0; i < 3; i += 1) {
    P(ctx, x + 6, 253 + i * 4, 7, 1, accent);
    P(ctx, x + 11, 253 + i * 4, 2, 1, upper.dark);
  }
  P(ctx, x + 5, 249, 8, 3, upper.light);
  P(ctx, x + 6, 248, 6, 1, upper.dark);
  P(ctx, x + 9, 249, 2, 1, accent);
  // Ankle tab.
  P(ctx, x + 4, 246, 8, 3, upper.base);
  P(ctx, x + 7, 246, 2, 1, accent);
  // Sole stripe.
  P(ctx, x + 1, 267, 20, 1, accent);
}

function drawBoot(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  upper: Palette,
  sole: string,
  accent: string,
  shaftTop = 192,
): void {
  const shaftLeft: Pt[] = [
    [64, shaftTop], [76, shaftTop], [75, 238], [72, 250], [64, 250],
  ];
  const shaft = side < 0 ? shaftLeft : mirror(shaftLeft);
  fillShaded(ctx, shaft, upper);
  const x = side < 0 ? 63 : 85;
  // Metallic specular columns and panel seams.
  P(ctx, x + 2, shaftTop + 3, 2, 42, upper.light);
  P(ctx, x + 6, shaftTop + 5, 1, 40, shadeHex(upper.base, 0.2));
  P(ctx, x + 10, shaftTop + 4, 2, 38, upper.dark);
  P(ctx, x + 5, shaftTop + 12, 1, 26, upper.light);
  // Knee and ankle shaping.
  P(ctx, x + 3, shaftTop + 18, 8, 1, upper.dark);
  P(ctx, x + 4, shaftTop + 19, 6, 1, upper.light);
  P(ctx, x + 2, shaftTop + 36, 9, 1, upper.dark);
  P(ctx, x + 3, shaftTop + 48, 8, 1, shadeHex(upper.base, 0.12));
  // Top band.
  P(ctx, x + 1, shaftTop + 1, 11, 2, accent);
  P(ctx, x + 2, shaftTop + 1, 9, 1, upper.light);
  // Slim foot.
  const bootFoot: Pt[] = [[58, 250], [72, 249], [76, 254], [76, 262], [72, 266], [58, 266]];
  const points = side < 0 ? bootFoot : mirror(bootFoot);
  fillShaded(ctx, points, upper);
  P(ctx, side < 0 ? 70 : 86, 255, 6, 8, upper.light);
  P(ctx, side < 0 ? 71 : 87, 262, 5, 1, shadeHex(upper.base, 0.1));
  P(ctx, side < 0 ? 70 : 86, 263, 6, 1, upper.dark);
  P(ctx, side < 0 ? 58 : 84, 251, 4, 1, '#ffffff');
  // Heel and sole.
  P(ctx, side < 0 ? 57 : 83, 266, 20, 3, sole);
  P(ctx, side < 0 ? 57 : 83, 268, 20, 1, shadeHex(sole, -0.3));
  P(ctx, side < 0 ? 58 : 84, 266, 18, 1, upper.light);
  P(ctx, side < 0 ? 58 : 84, 267, 18, 1, accent);
}

function drawLoafer(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  upper: Palette,
  sole: string,
  accent: string,
): void {
  const points: Pt[] = [[57, 251], [74, 250], [78, 257], [78, 265], [57, 265]];
  fillShaded(ctx, side < 0 ? points : mirror(points), upper);
  const x = side < 0 ? 57 : 82;
  P(ctx, x + 2, 257, 9, 2, accent);
  P(ctx, x + 5, 257, 3, 2, upper.dark);
  P(ctx, x + 1, 263, 20, 4, sole);
  P(ctx, x + 1, 266, 20, 1, shadeHex(sole, -0.2));
  P(ctx, x + 2, 252, 8, 1, upper.light);
  P(ctx, x + 15, 257, 3, 5, upper.dark);
}

function drawHeel(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  upper: Palette,
  accent: string,
): void {
  const points: Pt[] = [[58, 251], [73, 251], [78, 259], [76, 267], [58, 267]];
  fillShaded(ctx, side < 0 ? points : mirror(points), upper);
  const x = side < 0 ? 58 : 82;
  P(ctx, x + 1, 265, 17, 2, accent);
  P(ctx, x + 13, 267, 3, 10, accent);
  P(ctx, x + 14, 271, 2, 1, shadeHex(accent, -0.3));
  P(ctx, x + 2, 259, 6, 1, upper.light);
}

function drawSock(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  color: string,
  from: number,
  stripes?: string[],
): void {
  const left: Pt[] = [[67, from], [79, from], [78, 250], [68, 250]];
  const points = side < 0 ? left : mirror(left);
  const palette: Palette = {
    base: color,
    light: shadeHex(color, 0.16),
    dark: shadeHex(color, -0.2),
  };
  fillShaded(ctx, points, palette);
  // Ribbing.
  for (let x = 68; x < 78; x += 3) {
    P(ctx, x, from + 3, 1, 250 - from - 5, palette.dark);
  }
  P(ctx, 68, from, 10, 2, palette.light);
  if (stripes) {
    for (let i = 0; i < stripes.length; i += 1) {
      P(ctx, 68, from + 5 + i * 3, 10, 1, stripes[i]!);
    }
  }
}

function drawFishnets(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = 'rgba(30,22,34,0.42)';
  for (let y = 156; y < 246; y += 5) {
    for (let x = 66; x < 95; x += 5) {
      ctx.fillRect(x + (y % 10 === 0 ? 2 : 0), y, 1, 1);
      ctx.fillRect(x, y + 2, 1, 1);
    }
  }
}

/* ---------------------------------------------------------------- */
/* Garment helpers                                                   */
/* ---------------------------------------------------------------- */

function paintNeckline(
  ctx: CanvasRenderingContext2D,
  kind: 'crew' | 'v' | 'sweetheart' | 'off' | 'high',
  skin: Skin,
  rim: string,
): void {
  if (kind === 'crew') {
    fillPoly(ctx, [[71, 76], [89, 76], [88, 84], [80, 87], [72, 84]], rim);
    fillPoly(ctx, [[73, 78], [87, 78], [86, 83], [80, 85], [74, 83]], skin.shade);
    fillPoly(ctx, [[74, 79], [86, 79], [85, 82], [80, 84], [75, 82]], skin.base);
    P(ctx, 77, 79, 6, 1, skin.light);
    return;
  }
  if (kind === 'v') {
    fillPoly(ctx, [[73, 76], [87, 76], [80, 90]], rim);
    fillPoly(ctx, [[75, 78], [85, 78], [80, 88]], skin.shade);
    fillPoly(ctx, [[76, 79], [84, 79], [80, 86]], skin.base);
    return;
  }
  if (kind === 'sweetheart') {
    fillPoly(
      ctx,
      [[64, 86], [71, 79], [80, 84], [89, 79], [96, 86], [95, 94], [80, 98], [65, 94]],
      rim,
    );
    fillPoly(
      ctx,
      [[66, 86], [71, 81], [80, 86], [89, 81], [94, 86], [93, 92], [80, 96], [67, 92]],
      skin.base,
    );
    P(ctx, 68, 87, 5, 2, skin.light);
    P(ctx, 87, 87, 5, 2, skin.light);
    P(ctx, 76, 89, 2, 6, skin.shade);
    P(ctx, 83, 90, 1, 5, skin.shade);
    return;
  }
  if (kind === 'high') {
    fillPoly(ctx, [[73, 74], [87, 74], [86, 82], [74, 82]], rim);
    fillPoly(ctx, [[75, 76], [85, 76], [84, 80], [76, 80]], skin.shade);
    return;
  }
  fillPoly(ctx, [[67, 74], [93, 74], [93, 82], [67, 82]], skin.shade);
  fillPoly(ctx, [[68, 75], [92, 75], [92, 81], [68, 81]], skin.base);
  P(ctx, 73, 75, 4, 2, skin.light);
  P(ctx, 84, 75, 4, 2, skin.light);
}

function drawSleeve(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  palette: Palette,
  length: 'long' | 'short' | 'puff' | 'none',
  cuff?: string,
): void {
  if (length === 'none') return;
  if (length === 'short' || length === 'puff') {
    const puff: Pt[] = [[47, 78], [62, 78], [64, 88], [60, 99], [50, 100], [46, 89]];
    const points = side < 0 ? puff : mirror(puff);
    fillShaded(ctx, points, palette);
    P(ctx, side < 0 ? 50 : 105, 81, 6, 1, palette.light);
    P(ctx, side < 0 ? 51 : 106, 84, 3, 7, palette.light);
    P(ctx, side < 0 ? 47 : 108, 95, 12, 3, cuff ?? palette.dark);
    return;
  }
  const long: Pt[] = [[48, 78], [62, 78], [61, 124], [59, 142], [47, 144], [48, 122]];
  const points = side < 0 ? long : mirror(long);
  fillShaded(ctx, points, palette);
  P(ctx, side < 0 ? 50 : 107, 81, 9, 1, palette.dark);
  P(ctx, side < 0 ? 50 : 107, 96, 8, 1, palette.light);
  P(ctx, side < 0 ? 49 : 108, 112, 8, 1, palette.dark);
  // Cuff.
  P(ctx, side < 0 ? 47 : 107, 137, 12, 6, cuff ?? palette.dark);
  P(ctx, side < 0 ? 47 : 107, 137, 12, 1, palette.light);
  P(ctx, side < 0 ? 48 : 108, 141, 10, 1, palette.dark);
}

function drawBandeau(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  top = 80,
  bottom = 103,
): void {
  const points: Pt[] = [
    [65, top], [95, top], [96, top + 6], [94, bottom - 4], [88, bottom],
    [72, bottom], [66, bottom - 4], [64, top + 6],
  ];
  fillShaded(ctx, points, palette, true);
  // Satin sheen.
  P(ctx, 67, top + 3, 26, 1, palette.light);
  P(ctx, 67, top + 7, 25, 1, shadeHex(palette.base, 0.16));
  P(ctx, 68, top + 16, 23, 1, shadeHex(palette.base, -0.1));
  // Soft vertical folds.
  P(ctx, 72, top + 4, 1, 12, shadeHex(palette.base, 0.06));
  P(ctx, 80, top + 3, 1, 15, palette.light);
  P(ctx, 88, top + 5, 1, 11, shadeHex(palette.base, -0.08));
  // Top trim.
  P(ctx, 66, top, 28, 1, palette.light);
  P(ctx, 65, top + 1, 1, 4, palette.light);
  P(ctx, 94, top + 1, 1, 4, palette.dark);
}

function drawCorset(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  top = 99,
  waist = 124,
  lacing = false,
): void {
  const points: Pt[] = [
    [64, top], [70, top + 2], [80, top - 1], [90, top + 2], [96, top],
    [95, top + 14], [92, waist], [69, waist], [65, top + 14],
  ];
  fillShaded(ctx, points, palette);
  // Structured corset panel seams.
  for (const x of [70, 90]) {
    P(ctx, x, top + 3, 1, waist - top - 4, palette.dark);
    P(ctx, x + 1, top + 4, 1, waist - top - 6, shadeHex(palette.base, 0.1));
  }
  // Neckline trim.
  P(ctx, 66, top + 1, 28, 1, palette.light);
  P(ctx, 68, top + 2, 24, 1, shadeHex(palette.base, 0.16));
  // Center panel.
  P(ctx, 79, top + 3, 2, waist - top - 5, shadeHex(palette.base, 0.08));
  P(ctx, 78, top + 5, 1, waist - top - 9, palette.dark);
  P(ctx, 81, top + 5, 1, waist - top - 9, palette.dark);
  // Waist shaping.
  P(ctx, 68, waist - 4, 24, 2, palette.dark);
  P(ctx, 70, waist - 3, 20, 1, palette.light);
  // Subtle vertical shine.
  P(ctx, 72, top + 4, 1, 16, palette.light);
  P(ctx, 88, top + 5, 1, 15, palette.dark);
  if (lacing) {
    for (let i = 0; i < 5; i += 1) {
      P(ctx, 76 + (i % 2) * 7, top + 8 + i * 3, 5, 1, '#8d5b6c');
      P(ctx, 77, top + 8 + i * 3, 3, 1, '#c18496');
    }
  }
}

function drawPleatedSkirt(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  hem = 154,
  half = 30,
  trim?: string,
  plaid?: { line: string; cream: string },
  belt?: Palette,
): void {
  const points: Pt[] = [[62, 120], [98, 120], [80 + half, hem], [80 - half, hem]];
  fillShaded(ctx, points, palette);
  spans(points, (y, x0, x1) => {
    const progress = (y - 120) / (hem - 120);
    const currentHalf = 18 + progress * (half - 18);
    for (let k = -7; k <= 7; k += 1) {
      const x = Math.round(80 + (k * currentHalf) / 7);
      if (x < x0 || x > x1) continue;
      if (plaid) {
        if (k % 2 === 0) P(ctx, x, y, 1, 1, palette.light);
        else P(ctx, x, y, 1, 1, palette.dark);
        if (k === -6 || k === 6) P(ctx, x, y, 1, 1, plaid.cream);
      } else {
        P(ctx, x, y, 1, 1, k % 2 === 0 ? palette.light : palette.dark);
      }
    }
    if (plaid && (y - 120) % 6 === 0) {
      P(ctx, x0, y, x1 - x0 + 1, 1, plaid.line);
    }
    if (plaid && (y - 120) % 6 === 3) {
      P(ctx, x0, y, x1 - x0 + 1, 1, plaid.cream);
    }
  });
  // Hem.
  P(ctx, 80 - half, hem - 1, half * 2, 1, trim ?? palette.light);
  P(ctx, 80 - half, hem, half * 2, 1, palette.dark);
  // Waistband.
  P(ctx, 62, 119, 36, 3, palette.dark);
  P(ctx, 63, 119, 34, 1, palette.light);
  if (belt) {
    P(ctx, 62, 120, 36, 3, belt.base);
    P(ctx, 62, 120, 36, 1, belt.light);
    P(ctx, 62, 122, 36, 1, belt.dark);
    P(ctx, 77, 118, 6, 6, '#d9bd77');
    P(ctx, 78, 119, 4, 4, '#f2dda5');
    P(ctx, 79, 120, 2, 2, '#a3813d');
  }
}

function drawJeans(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  hem = 254,
  wide = 0,
): void {
  // Hip block so the two legs read as trousers, not separate tubes.
  const hip: Pt[] = [
    [63, 119], [97, 119], [98, 133], [82, 139], [78, 139], [62, 133],
  ];
  fillShaded(ctx, hip, palette);
  const left: Pt[] = [[64, 132], [79, 132], [78 - wide, hem], [61 - wide, hem]];
  const right: Pt[] = [[81, 132], [96, 132], [99 + wide, hem], [82 + wide, hem]];
  fillShaded(ctx, left, palette);
  fillShaded(ctx, right, palette);
  // Fly and crotch seam.
  P(ctx, 79, 130, 2, 9, palette.dark);
  P(ctx, 80, 136, 1, 3, palette.light);
  // Waistband and fly.
  P(ctx, 62, 119, 36, 4, palette.dark);
  P(ctx, 63, 119, 34, 1, palette.light);
  P(ctx, 79, 122, 1, 8, palette.dark);
  P(ctx, 79, 122, 2, 2, '#d9bd77');
  // Pockets.
  P(ctx, 65, 126, 7, 1, palette.light);
  P(ctx, 88, 126, 7, 1, palette.light);
  P(ctx, 64, 127, 1, 6, palette.light);
  P(ctx, 96, 127, 1, 6, palette.light);
  // Side seams.
  P(ctx, 63, 130, 1, hem - 132, palette.light);
  P(ctx, 97, 130, 1, hem - 132, palette.dark);
  // Knees.
  P(ctx, 68, 190, 7, 1, palette.light);
  P(ctx, 85, 190, 7, 1, palette.light);
  P(ctx, 67, 196, 5, 1, palette.dark);
  P(ctx, 88, 196, 5, 1, palette.dark);
  // Hem.
  P(ctx, 61 - wide, hem - 2, 17, 2, palette.dark);
  P(ctx, 82 + wide, hem - 2, 17, 2, palette.dark);
}

function drawPlaidPants(
  ctx: CanvasRenderingContext2D,
  base: Palette,
  line: string,
  cream: string,
): void {
  drawJeans(ctx, base, 252, 2);
  // Tartan bands.
  for (let y = 136; y < 248; y += 9) {
    P(ctx, 62, y, 16, 1, line);
    P(ctx, 82, y, 16, 1, line);
    P(ctx, 62, y + 4, 16, 1, cream);
    P(ctx, 82, y + 4, 16, 1, cream);
  }
  for (const x of [67, 73, 86, 92]) {
    P(ctx, x, 132, 1, 116, line);
    P(ctx, x + 1, 132, 1, 116, base.light);
  }
  // Cuffs.
  P(ctx, 61, 247, 18, 5, base.dark);
  P(ctx, 81, 247, 18, 5, base.dark);
  P(ctx, 61, 247, 18, 1, base.light);
  P(ctx, 81, 247, 18, 1, base.light);
}

function drawBelt(
  ctx: CanvasRenderingContext2D,
  y: number,
  palette: Palette,
  buckle: string,
  studs?: string,
): void {
  P(ctx, 61, y, 38, 4, palette.base);
  P(ctx, 61, y, 38, 1, palette.light);
  P(ctx, 61, y + 3, 38, 1, palette.dark);
  P(ctx, 77, y - 1, 7, 6, buckle);
  P(ctx, 78, y, 5, 4, shadeHex(buckle, 0.2));
  P(ctx, 80, y + 1, 1, 2, shadeHex(buckle, -0.3));
  if (studs) {
    for (let x = 63; x < 97; x += 4) {
      P(ctx, x, y + 1, 1, 2, studs);
    }
  }
}

function drawChain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  color: string,
): void {
  for (let i = 0; i < length; i += 1) {
    P(ctx, x + (i % 2 === 0 ? 0 : 1), y + i * 2, 1, 2, color);
  }
}

function drawStitches(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  color: string,
  step = 3,
): void {
  for (let i = 0; i < w; i += step) P(ctx, x + i, y, Math.min(2, w - i), 1, color);
}

/* ---------------------------------------------------------------- */
/* Outfits                                                           */
/* ---------------------------------------------------------------- */

function drawOutfitBody(
  ctx: CanvasRenderingContext2D,
  id: OutfitId,
  skin: Skin,
  accent: string,
  secondary: string,
): void {
  switch (id) {
    case 'BASIC': {
      drawJeans(
        ctx,
        { base: '#b9b7c2', light: '#d8d6de', dark: '#8d8a97' },
        246,
        2,
      );
      drawSneaker(
        ctx,
        -1,
        { base: '#f6f2e8', light: '#fffdf8', dark: '#d2ccbf' },
        '#e4dfd4',
        '#c3bcaf',
      );
      drawSneaker(
        ctx,
        1,
        { base: '#f6f2e8', light: '#fffdf8', dark: '#d2ccbf' },
        '#e4dfd4',
        '#c3bcbf',
      );
      // Simple white rib tank.
      fillShaded(
        ctx,
        [[63, 77], [97, 77], [99, 84], [97, 106], [94, 116], [66, 116], [62, 106], [62, 84]],
        { base: '#f8f5ee', light: '#fffdf8', dark: '#d8d2c5' },
        true,
      );
      paintNeckline(ctx, 'crew', skin, '#d8d2c5');
      P(ctx, 66, 79, 2, 8, '#f8f5ee');
      P(ctx, 92, 79, 2, 8, '#f8f5ee');
      P(ctx, 64, 109, 32, 2, '#e8e2d5');
      for (let y = 96; y < 112; y += 4) P(ctx, 68, y, 24, 1, '#e8e2d5');
      P(ctx, 76, 119, 2, 1, skin.shade);
      P(ctx, 76, 118, 1, 1, skin.light);
      // Plain label.
      P(ctx, 74, 92, 8, 1, '#a7a2ad');
      P(ctx, 74, 95, 5, 1, '#a7a2ad');
      return;
    }

    case 'PREPPY': {
      drawPleatedSkirt(
        ctx,
        { base: '#315d45', light: '#4f7d5f', dark: '#1c3a2a' },
        154,
        30,
        '#ece5d2',
        { line: '#6f9a79', cream: '#e8ddb9' },
        { base: '#203c2c', light: '#3f6c51', dark: '#14281d' },
      );
      // Knee socks and loafers.
      drawSock(ctx, -1, '#2b2631', 190);
      drawSock(ctx, 1, '#2b2631', 190);
      drawLoafer(
        ctx,
        -1,
        { base: '#2b2322', light: '#4b3d38', dark: '#171114' },
        '#141016',
        '#b48d54',
      );
      drawLoafer(
        ctx,
        1,
        { base: '#2b2322', light: '#4b3d38', dark: '#171114' },
        '#141016',
        '#b48d54',
      );
      // Shirt.
      fillShaded(
        ctx,
        [[64, 77], [96, 77], [98, 88], [96, 116], [64, 116], [62, 88]],
        { base: '#f9f6ed', light: '#fffdf7', dark: '#d8d2c2' },
        true,
      );
      paintNeckline(ctx, 'v', skin, '#d8d2c2');
      P(ctx, 72, 77, 8, 2, '#fffdf7');
      P(ctx, 81, 77, 8, 2, '#fffdf7');
      P(ctx, 73, 79, 6, 1, '#d8d2c2');
      P(ctx, 82, 79, 6, 1, '#d8d2c2');
      // Tie.
      P(ctx, 78, 80, 4, 3, '#214d36');
      P(ctx, 79, 83, 3, 15, '#2b6347');
      P(ctx, 78, 97, 5, 2, '#214d36');
      P(ctx, 77, 99, 7, 1, '#214d36');
      P(ctx, 78, 101, 5, 2, '#214d36');
      P(ctx, 80, 85, 1, 10, '#3a7a58');
      P(ctx, 79, 92, 1, 1, '#d8b36a');
      P(ctx, 79, 96, 1, 1, '#d8b36a');
      // Placket and buttons.
      P(ctx, 80, 80, 1, 36, '#e4dfd1');
      for (let y = 88; y < 112; y += 7) {
        P(ctx, 79, y, 3, 2, '#c8c1af');
        P(ctx, 80, y, 1, 1, '#f5f1e6');
      }
      // Blazer panels.
      fillShaded(
        ctx,
        [[57, 77], [73, 77], [70, 88], [68, 104], [66, 118], [58, 120], [55, 96]],
        { base: '#315d45', light: '#4f7d5f', dark: '#1c3a2a' },
      );
      fillShaded(
        ctx,
        [[103, 77], [87, 77], [90, 88], [92, 104], [94, 118], [102, 120], [105, 96]],
        { base: '#315d45', light: '#4f7d5f', dark: '#1c3a2a' },
      );
      // Lapels.
      fillShaded(
        ctx,
        [[72, 77], [83, 77], [77, 88], [72, 100], [67, 86]],
        { base: '#3c6c51', light: '#5f8f70', dark: '#22452f' },
      );
      fillShaded(
        ctx,
        [[88, 77], [77, 77], [83, 88], [88, 100], [93, 86]],
        { base: '#3c6c51', light: '#5f8f70', dark: '#22452f' },
      );
      // Gold buttons and pockets.
      for (const y of [90, 98, 106]) {
        P(ctx, 71, y, 2, 2, '#d8b36a');
        P(ctx, 71, y, 1, 1, '#f4dda4');
        P(ctx, 87, y, 2, 2, '#d8b36a');
        P(ctx, 87, y, 1, 1, '#f4dda4');
      }
      P(ctx, 57, 102, 9, 2, '#22452f');
      P(ctx, 57, 104, 9, 1, '#6f9a79');
      P(ctx, 94, 102, 9, 2, '#22452f');
      P(ctx, 94, 104, 9, 1, '#6f9a79');
      // Blazer hem.
      P(ctx, 58, 118, 10, 2, '#1c3a2a');
      P(ctx, 92, 118, 10, 2, '#1c3a2a');
      // Long sleeves, shirt cuffs.
      drawSleeve(ctx, -1, { base: '#315d45', light: '#4f7d5f', dark: '#1c3a2a' }, 'long', '#f6f1e4');
      drawSleeve(ctx, 1, { base: '#315d45', light: '#4f7d5f', dark: '#1c3a2a' }, 'long', '#f6f1e4');
      P(ctx, 48, 137, 11, 4, '#f9f6ed');
      P(ctx, 101, 137, 11, 4, '#f9f6ed');
      return;
    }

    case 'CYBER': {
      drawPleatedSkirt(
        ctx,
        { base: '#221c2e', light: '#3b324b', dark: '#0f0b17' },
        152,
        28,
        accent,
        undefined,
        { base: '#15111e', light: '#332b42', dark: '#0b0811' },
      );
      // Tech straps.
      P(ctx, 63, 126, 14, 2, '#15111e');
      P(ctx, 83, 126, 14, 2, '#15111e');
      P(ctx, 69, 124, 4, 6, accent);
      P(ctx, 87, 124, 3, 6, accent);
      // Thigh harness.
      P(ctx, 66, 130, 11, 1, '#6b5a8a');
      P(ctx, 83, 130, 11, 1, '#6b5a8a');
      // Platform boots.
      drawBoot(
        ctx,
        -1,
        { base: '#272132', light: '#433a52', dark: '#110d18' },
        '#2d2638',
        accent,
        188,
      );
      drawBoot(
        ctx,
        1,
        { base: '#272132', light: '#433a52', dark: '#110d18' },
        '#2d2638',
        accent,
        188,
      );
      // Black corset.
      drawCorset(
        ctx,
        { base: '#1e1928', light: '#382f47', dark: '#0c0912' },
        100,
        122,
        true,
      );
      P(ctx, 76, 108, 8, 1, accent);
      P(ctx, 76, 113, 8, 1, accent);
      // Cropped jacket panels.
      fillShaded(
        ctx,
        [[56, 76], [72, 76], [69, 89], [67, 102], [59, 102], [55, 90]],
        { base: '#6b53c8', light: '#8f78e8', dark: '#443184' },
      );
      fillShaded(
        ctx,
        [[104, 76], [88, 76], [91, 89], [93, 102], [101, 102], [105, 90]],
        { base: '#6b53c8', light: '#8f78e8', dark: '#443184' },
      );
      // High collar.
      fillShaded(
        ctx,
        [[71, 72], [80, 71], [89, 72], [90, 81], [80, 79], [70, 81]],
        { base: '#4b3a94', light: '#6c58c4', dark: '#2f2360' },
      );
      P(ctx, 73, 73, 7, 1, '#a08ef0');
      P(ctx, 82, 73, 6, 1, '#a08ef0');
      // Zipper edges and glow.
      P(ctx, 70, 80, 1, 21, '#d8d0f8');
      P(ctx, 89, 80, 1, 21, '#d8d0f8');
      for (let y = 83; y < 101; y += 3) {
        P(ctx, 70, y, 1, 1, accent);
        P(ctx, 89, y, 1, 1, accent);
      }
      // Jacket hem bands.
      P(ctx, 59, 100, 9, 3, '#382a72');
      P(ctx, 92, 100, 9, 3, '#382a72');
      P(ctx, 60, 100, 7, 1, '#a090f0');
      P(ctx, 93, 100, 7, 1, '#a090f0');
      // Utility pockets.
      P(ctx, 58, 88, 7, 6, '#2d2360');
      P(ctx, 58, 88, 7, 1, '#7d6bc9');
      P(ctx, 95, 88, 7, 6, '#2d2360');
      P(ctx, 95, 88, 7, 1, '#7d6bc9');
      // Sleeves with glow cuffs.
      drawSleeve(ctx, -1, { base: '#6b53c8', light: '#8f78e8', dark: '#443184' }, 'long', '#2a2152');
      drawSleeve(ctx, 1, { base: '#6b53c8', light: '#8f78e8', dark: '#443184' }, 'long', '#2a2152');
      P(ctx, 48, 137, 11, 2, '#d8d0f8');
      P(ctx, 101, 137, 11, 2, '#d8d0f8');
      P(ctx, 52, 112, 1, 10, accent);
      P(ctx, 108, 112, 1, 10, accent);
      return;
    }

    case 'ROYAL': {
      // NMIXX "Blue Valentine" look: white satin bandeau, periwinkle corset
      // and pleated mini skirt, silver knee boots, choker and bracelets.
      drawPleatedSkirt(
        ctx,
        { base: '#a8c0e9', light: '#cfe0f8', dark: '#7f9ac9' },
        154,
        31,
        '#dce8fa',
      );
      P(ctx, 49, 153, 62, 1, '#e7f0ff');
      P(ctx, 49, 154, 62, 1, '#849fce');
      // Silver boots.
      drawBoot(
        ctx,
        -1,
        { base: '#aebdcd', light: '#f6faff', dark: '#6f8096' },
        '#dbe5f0',
        '#ffffff',
        192,
      );
      drawBoot(
        ctx,
        1,
        { base: '#aebdcd', light: '#f6faff', dark: '#6f8096' },
        '#dbe5f0',
        '#ffffff',
        192,
      );
      // White satin bandeau.
      drawBandeau(
        ctx,
        { base: '#f5f7fa', light: '#ffffff', dark: '#ccd6e2' },
        78,
        102,
      );
      P(ctx, 68, 100, 24, 1, '#c9d4e1');
      // Thin periwinkle straps.
      P(ctx, 71, 72, 2, 10, '#a8c0e9');
      P(ctx, 87, 72, 2, 10, '#a8c0e9');
      P(ctx, 71, 72, 2, 1, '#cfe0f8');
      P(ctx, 87, 72, 2, 1, '#cfe0f8');
      // Corset bodice.
      drawCorset(
        ctx,
        { base: '#a8c0e9', light: '#cfe0f8', dark: '#7f9ac9' },
        99,
        124,
        false,
      );
      // Corset seam detail.
      P(ctx, 72, 102, 1, 20, '#8faddb');
      P(ctx, 88, 102, 1, 20, '#8faddb');
      P(ctx, 79, 100, 2, 22, '#c3d6f2');
      P(ctx, 78, 106, 4, 1, '#eef5ff');
      P(ctx, 78, 114, 4, 1, '#eef5ff');
      // Waist peplum seam.
      P(ctx, 66, 121, 28, 1, '#8faddb');
      P(ctx, 68, 122, 24, 1, '#c7d9f4');
      // Silver choker.
      P(ctx, 74, 76, 13, 1, '#dfe7f1');
      P(ctx, 74, 77, 13, 1, '#aebbc9');
      P(ctx, 79, 78, 3, 3, '#e9f0f8');
      P(ctx, 80, 79, 1, 1, '#9fb4d6');
      return;
    }

    case 'CAMPUS': {
      drawPleatedSkirt(
        ctx,
        { base: '#2b3550', light: '#48597a', dark: '#182035' },
        154,
        29,
        '#f1ede2',
      );
      P(ctx, 51, 153, 58, 1, '#f7f3e8');
      drawSock(ctx, -1, '#f4f1e8', 196, ['#2b3550', '#2b3550']);
      drawSock(ctx, 1, '#f4f1e8', 196, ['#2b3550', '#2b3550']);
      drawSneaker(
        ctx,
        -1,
        { base: '#f4f1e8', light: '#fffdf8', dark: '#d4cfc2' },
        '#ded9cd',
        '#2b3550',
      );
      drawSneaker(
        ctx,
        1,
        { base: '#f4f1e8', light: '#fffdf8', dark: '#d4cfc2' },
        '#ded9cd',
        '#2b3550',
      );
      // White tee.
      fillShaded(
        ctx,
        [[64, 77], [96, 77], [97, 96], [95, 116], [65, 116], [63, 96]],
        { base: '#f8f6ef', light: '#fffdf8', dark: '#d9d4c7' },
        true,
      );
      paintNeckline(ctx, 'crew', skin, '#d9d4c7');
      P(ctx, 69, 93, 10, 1, '#c9c3b5');
      P(ctx, 71, 96, 6, 1, '#c9c3b5');
      // Varsity jacket.
      fillShaded(
        ctx,
        [[56, 76], [73, 76], [70, 90], [67, 106], [63, 118], [57, 118], [54, 92]],
        { base: '#2b3550', light: '#48597a', dark: '#182035' },
      );
      fillShaded(
        ctx,
        [[104, 76], [87, 76], [90, 90], [93, 106], [97, 118], [103, 118], [106, 92]],
        { base: '#2b3550', light: '#48597a', dark: '#182035' },
      );
      // Ribbed collar.
      for (let x = 72; x < 89; x += 2) {
        P(ctx, x, 74, 1, 5, '#2b3550');
        P(ctx, x + 1, 74, 1, 5, '#1a2238');
      }
      P(ctx, 72, 74, 17, 1, '#52648a');
      // Snap buttons.
      for (const y of [84, 95, 106]) {
        P(ctx, 69, y, 2, 2, '#e9e3d4');
        P(ctx, 89, y, 2, 2, '#e9e3d4');
      }
      // Letter patch.
      P(ctx, 86, 84, 13, 14, '#f1ede2');
      P(ctx, 87, 85, 11, 12, '#faf7ee');
      P(ctx, 89, 87, 2, 8, '#b03a4a');
      P(ctx, 94, 87, 2, 8, '#b03a4a');
      P(ctx, 89, 93, 7, 2, '#b03a4a');
      P(ctx, 91, 87, 2, 8, '#2b3550');
      // Pockets.
      P(ctx, 56, 98, 8, 1, '#5b6d92');
      P(ctx, 56, 99, 8, 6, '#263049');
      P(ctx, 96, 98, 8, 1, '#5b6d92');
      P(ctx, 96, 99, 8, 6, '#263049');
      // Ribbed hem.
      for (let x = 58; x < 68; x += 2) {
        P(ctx, x, 115, 1, 4, '#2b3550');
        P(ctx, x + 1, 115, 1, 4, '#182035');
      }
      for (let x = 92; x < 102; x += 2) {
        P(ctx, x, 115, 1, 4, '#2b3550');
        P(ctx, x + 1, 115, 1, 4, '#182035');
      }
      // White sleeves with navy cuffs.
      drawSleeve(ctx, -1, { base: '#f4f1e8', light: '#fffdf8', dark: '#d4cfc2' }, 'long', '#2b3550');
      drawSleeve(ctx, 1, { base: '#f4f1e8', light: '#fffdf8', dark: '#d4cfc2' }, 'long', '#2b3550');
      P(ctx, 48, 116, 11, 2, '#2b3550');
      P(ctx, 101, 116, 11, 2, '#2b3550');
      return;
    }

    case 'NOIR': {
      drawFishnets(ctx);
      drawPleatedSkirt(
        ctx,
        { base: '#171219', light: '#332a3b', dark: '#08060a' },
        150,
        26,
        '#4a3c52',
        undefined,
        { base: '#0d0b11', light: '#2b2333', dark: '#050407' },
      );
      // Studs along the hem.
      for (let x = 58; x < 103; x += 7) {
        P(ctx, x, 146, 1, 2, '#c9bfe0');
      }
      P(ctx, 63, 154, 34, 1, '#2b2333');
      // Asymmetric fold.
      fillPoly(ctx, [[55, 146], [72, 149], [70, 152], [54, 149]], '#241c2c');
      // Choker lower piece.
      drawBoot(
        ctx,
        -1,
        { base: '#1a141e', light: '#352b3b', dark: '#09060b' },
        '#221a29',
        '#a596c7',
        192,
      );
      drawBoot(
        ctx,
        1,
        { base: '#1a141e', light: '#352b3b', dark: '#09060b' },
        '#221a29',
        '#a596c7',
        192,
      );
      // Corset.
      drawCorset(
        ctx,
        { base: '#1b1521', light: '#382e42', dark: '#0a070d' },
        99,
        123,
        true,
      );
      paintNeckline(ctx, 'sweetheart', skin, '#3a2c42');
      // Lace trim.
      P(ctx, 66, 87, 28, 1, '#6d5a77');
      for (let i = 0; i < 9; i += 1) {
        P(ctx, 67 + i * 3, 88, 1, 1, '#a58db1');
        P(ctx, 68 + i * 3, 89, 1, 1, '#4f4059');
      }
      // Boning.
      for (const x of [70, 76, 86]) {
        P(ctx, x, 91, 1, 28, '#0c0910');
        P(ctx, x + 1, 92, 1, 26, '#2d2434');
      }
      // Off-shoulder straps.
      P(ctx, 64, 84, 12, 2, '#241c2c');
      P(ctx, 84, 84, 12, 2, '#241c2c');
      // Choker and pendant.
      P(ctx, 74, 76, 13, 1, '#0e0b12');
      P(ctx, 74, 77, 13, 1, '#4d4159');
      P(ctx, 79, 78, 3, 3, '#b9aff0');
      P(ctx, 79, 81, 3, 1, '#8173bf');
      P(ctx, 79, 82, 1, 1, '#b9aff0');
      // Fishnet arm hints.
      ctx.fillStyle = 'rgba(30,22,34,0.35)';
      for (let y = 120; y < 140; y += 4) {
        for (let x = 49; x < 58; x += 4) ctx.fillRect(x + (y % 2), y, 1, 1);
        for (let x = 102; x < 111; x += 4) ctx.fillRect(x + (y % 2), y, 1, 1);
      }
      // Silver rings.
      P(ctx, 49, 135, 7, 1, '#cfc6dc');
      P(ctx, 104, 135, 7, 1, '#cfc6dc');
      return;
    }

    case 'PASTEL': {
      drawPleatedSkirt(
        ctx,
        { base: '#e88aab', light: '#f8b8ce', dark: '#bc5f82' },
        154,
        30,
        '#fff3f8',
      );
      // Lace hem.
      for (let x = 51; x < 110; x += 5) {
        P(ctx, x, 152, 3, 2, '#fff5fa');
        P(ctx, x + 1, 154, 1, 1, '#f6d8e4');
      }
      drawSneaker(
        ctx,
        -1,
        { base: '#fff9fb', light: '#ffffff', dark: '#ecd0da' },
        '#f2e2e8',
        '#e58caa',
      );
      drawSneaker(
        ctx,
        1,
        { base: '#fff9fb', light: '#ffffff', dark: '#ecd0da' },
        '#f2e2e8',
        '#e58caa',
      );
      // White bandeau.
      drawBandeau(
        ctx,
        { base: '#fdf7fa', light: '#ffffff', dark: '#e3d2da' },
        80,
        102,
      );
      P(ctx, 71, 86, 18, 1, '#f4dfe8');
      // Pink cardigan panels.
      fillShaded(
        ctx,
        [[55, 76], [71, 76], [68, 89], [65, 106], [62, 118], [56, 118], [53, 91]],
        { base: '#f3b6cd', light: '#ffd9e7', dark: '#d18da9' },
      );
      fillShaded(
        ctx,
        [[105, 76], [89, 76], [92, 89], [95, 106], [98, 118], [104, 118], [107, 91]],
        { base: '#f3b6cd', light: '#ffd9e7', dark: '#d18da9' },
      );
      // Ribbed trims.
      for (const [x, w] of [[71, 6], [84, 6], [55, 15], [91, 15]] as const) {
        for (let i = 0; i < w; i += 2) {
          P(ctx, x + i, 74, 1, 3, '#ffd9e7');
          P(ctx, x + i + 1, 74, 1, 3, '#d18da9');
        }
      }
      for (let x = 62; x < 68; x += 2) {
        P(ctx, x, 115, 1, 4, '#f3b6cd');
        P(ctx, x + 1, 115, 1, 4, '#d18da9');
      }
      for (let x = 93; x < 99; x += 2) {
        P(ctx, x, 115, 1, 4, '#f3b6cd');
        P(ctx, x + 1, 115, 1, 4, '#d18da9');
      }
      // Buttons.
      for (let y = 88; y < 110; y += 8) {
        P(ctx, 70, y, 2, 2, '#fff7fa');
        P(ctx, 90, y, 2, 2, '#fff7fa');
      }
      // Pockets.
      P(ctx, 56, 99, 8, 1, '#ffe3ee');
      P(ctx, 56, 100, 8, 6, '#eaa6c1');
      P(ctx, 96, 99, 8, 1, '#ffe3ee');
      P(ctx, 96, 100, 8, 6, '#eaa6c1');
      // Puff long sleeves.
      drawSleeve(ctx, -1, { base: '#f3b6cd', light: '#ffd9e7', dark: '#d18da9' }, 'long', '#f7c9da');
      drawSleeve(ctx, 1, { base: '#f3b6cd', light: '#ffd9e7', dark: '#d18da9' }, 'long', '#f7c9da');
      drawSleeve(ctx, -1, { base: '#f3b6cd', light: '#ffd9e7', dark: '#d18da9' }, 'puff', '#f7c9da');
      drawSleeve(ctx, 1, { base: '#f3b6cd', light: '#ffd9e7', dark: '#d18da9' }, 'puff', '#f7c9da');
      // Tiny bow at the neckline.
      P(ctx, 75, 84, 4, 2, '#ef9dba');
      P(ctx, 82, 83, 4, 2, '#ef9dba');
      P(ctx, 79, 84, 3, 2, '#d97e9e');
      P(ctx, 80, 84, 1, 1, '#fff3f8');
      return;
    }

    case 'DENIM': {
      drawJeans(
        ctx,
        { base: '#6f94b7', light: '#a2c2dd', dark: '#4c6e8e' },
        150,
        0,
      );
      // Frayed shorts hem.
      for (let x = 64; x < 96; x += 4) {
        P(ctx, x, 149, 2, 1, '#a9c8e2');
        P(ctx, x + 1, 150, 1, 1, '#4c6e8e');
      }
      P(ctx, 63, 124, 34, 1, '#c9dfef');
      P(ctx, 79, 122, 3, 2, '#e2c078');
      // Socks and chunky sneakers.
      drawSock(ctx, -1, '#f7f4ec', 198, ['#d8e6f1', '#d8e6f1']);
      drawSock(ctx, 1, '#f7f4ec', 198, ['#d8e6f1', '#d8e6f1']);
      drawSneaker(
        ctx,
        -1,
        { base: '#f7f4ec', light: '#fffdf8', dark: '#d9d3c7' },
        '#e8e3d8',
        '#7fa4c4',
      );
      drawSneaker(
        ctx,
        1,
        { base: '#f7f4ec', light: '#fffdf8', dark: '#d9d3c7' },
        '#e8e3d8',
        '#7fa4c4',
      );
      // White crop tee / bandeau.
      drawBandeau(
        ctx,
        { base: '#f8f5ed', light: '#fffdf8', dark: '#d9d4c6' },
        79,
        98,
      );
      P(ctx, 72, 86, 16, 1, '#e8e3d6');
      // Denim jacket panels.
      fillShaded(
        ctx,
        [[55, 76], [72, 76], [69, 90], [66, 106], [61, 119], [55, 119], [52, 92]],
        { base: '#6f94b7', light: '#a2c2dd', dark: '#4c6e8e' },
      );
      fillShaded(
        ctx,
        [[105, 76], [88, 76], [91, 90], [94, 106], [99, 119], [105, 119], [108, 92]],
        { base: '#6f94b7', light: '#a2c2dd', dark: '#4c6e8e' },
      );
      // Collar.
      fillShaded(
        ctx,
        [[72, 75], [80, 74], [88, 75], [90, 82], [80, 80], [70, 82]],
        { base: '#7fa4c4', light: '#b3d1e6', dark: '#557a9c' },
      );
      P(ctx, 74, 75, 12, 1, '#cfe4f3');
      // Chest pockets.
      for (const [x, s] of [[57, 1], [93, -1]] as const) {
        P(ctx, x, 90, 10, 8, '#6287a9');
        P(ctx, x, 90, 10, 1, '#8fb0cf');
        P(ctx, x + (s > 0 ? 1 : 7), 91, 2, 2, '#e2c078');
      }
      // Gold stitching.
      drawStitches(ctx, 56, 86, 12, '#e2c078');
      drawStitches(ctx, 92, 86, 12, '#e2c078');
      drawStitches(ctx, 57, 101, 9, '#e2c078');
      drawStitches(ctx, 94, 101, 9, '#e2c078');
      P(ctx, 69, 82, 1, 35, '#e2c078');
      P(ctx, 90, 82, 1, 35, '#e2c078');
      // Hem.
      P(ctx, 58, 116, 12, 3, '#54789a');
      P(ctx, 90, 116, 12, 3, '#54789a');
      // Buttons.
      for (let y = 84; y < 112; y += 9) {
        P(ctx, 70, y, 2, 2, '#e2c078');
        P(ctx, 70, y, 1, 1, '#f6e2b4');
      }
      // Rolled sleeves.
      drawSleeve(ctx, -1, { base: '#6f94b7', light: '#a2c2dd', dark: '#4c6e8e' }, 'long', '#b9d3e6');
      drawSleeve(ctx, 1, { base: '#6f94b7', light: '#a2c2dd', dark: '#4c6e8e' }, 'long', '#b9d3e6');
      P(ctx, 48, 132, 11, 4, '#b9d3e6');
      P(ctx, 101, 132, 11, 4, '#b9d3e6');
      P(ctx, 48, 132, 11, 1, '#dceaf4');
      P(ctx, 101, 132, 11, 1, '#dceaf4');
      drawStitches(ctx, 49, 135, 9, '#e2c078');
      drawStitches(ctx, 102, 135, 9, '#e2c078');
      // Silver necklace.
      P(ctx, 74, 78, 13, 1, '#e8e4d8');
      P(ctx, 79, 79, 3, 2, '#9bbcd8');
      return;
    }

    case 'PUNK': {
      drawPlaidPants(
        ctx,
        { base: '#2b2731', light: '#474050', dark: '#151218' },
        '#5c5363',
        '#7a4353',
      );
      // Studded belt and hanging chain.
      drawBelt(
        ctx,
        120,
        { base: '#171319', light: '#3a3340', dark: '#0b080d' },
        '#b7b0c0',
        '#d8d2e0',
      );
      drawChain(ctx, 62, 128, 11, '#c9c3d3');
      P(ctx, 63, 149, 5, 1, '#8f8798');
      // Combat boots.
      drawBoot(
        ctx,
        -1,
        { base: '#1a161e', light: '#3b3442', dark: '#08060a' },
        '#2d2832',
        '#a9a2b2',
        196,
      );
      drawBoot(
        ctx,
        1,
        { base: '#1a161e', light: '#3b3442', dark: '#08060a' },
        '#2d2832',
        '#a9a2b2',
        196,
      );
      // Black graphic tee.
      fillShaded(
        ctx,
        [[63, 76], [97, 76], [98, 88], [96, 112], [94, 120], [66, 120], [64, 112], [62, 88]],
        { base: '#211d26', light: '#3d3745', dark: '#0f0c13' },
        true,
      );
      paintNeckline(ctx, 'crew', skin, '#423a48');
      // Graphic.
      P(ctx, 72, 87, 17, 17, '#332d3b');
      P(ctx, 74, 89, 13, 1, '#b7a0c6');
      P(ctx, 73, 92, 15, 1, '#8a6f96');
      P(ctx, 75, 95, 11, 1, '#b7a0c6');
      P(ctx, 77, 98, 7, 1, '#8a6f96');
      P(ctx, 79, 84, 3, 23, '#3a3244');
      P(ctx, 74, 101, 13, 1, '#6b5a76');
      // Distressed hem.
      for (let x = 66; x < 95; x += 4) {
        P(ctx, x, 119, 2, 1, '#423a48');
        P(ctx, x + 1, 120, 1, 1, '#6f6877');
      }
      // Sleeves.
      drawSleeve(ctx, -1, { base: '#211d26', light: '#3d3745', dark: '#0f0c13' }, 'short', '#3a3340');
      drawSleeve(ctx, 1, { base: '#211d26', light: '#3d3745', dark: '#0f0c13' }, 'short', '#3a3340');
      // Studded wristbands.
      P(ctx, 48, 126, 10, 4, '#151218');
      P(ctx, 102, 126, 10, 4, '#151218');
      P(ctx, 49, 127, 8, 1, '#c9c3d3');
      P(ctx, 103, 127, 8, 1, '#c9c3d3');
      // Spiked choker.
      P(ctx, 74, 76, 13, 2, '#121016');
      for (let i = 0; i < 5; i += 1) P(ctx, 75 + i * 3, 78, 1, 1, '#d8d2e0');
      P(ctx, 79, 80, 3, 2, '#b7a0c6');
      return;
    }

    case 'ICE': {
      // Long icy gown.
      drawPleatedSkirt(
        ctx,
        { base: '#c8dcef', light: '#eef8ff', dark: '#9cb9d5' },
        262,
        42,
        '#f6fbff',
      );
      // Remove the short-skirt waistband look with a smooth waistline.
      P(ctx, 62, 119, 36, 3, '#bdd4ea');
      P(ctx, 63, 119, 34, 1, '#e8f4ff');
      // Layered sheer overskirt.
      fillShaded(
        ctx,
        [[63, 122], [97, 122], [122, 258], [116, 264], [44, 264], [38, 258]],
        { base: '#dceaf8', light: '#f7fbff', dark: '#b3cbe2' },
      );
      spans(
        [[63, 122], [97, 122], [122, 258], [116, 264], [44, 264], [38, 258]],
        (y, x0, x1) => {
          if ((y - 122) % 11 === 0) {
            P(ctx, x0 + 4, y, 3, 1, 'rgba(255,255,255,0.7)');
            P(ctx, x1 - 8, y, 2, 1, 'rgba(255,255,255,0.55)');
          }
        },
      );
      // Hem crystals and silver toes.
      for (let x = 46; x < 116; x += 7) {
        P(ctx, x, 261, 2, 1, '#ffffff');
        P(ctx, x + 1, 262, 1, 1, '#a9c6df');
      }
      P(ctx, 65, 264, 7, 1, '#dbe6f0');
      P(ctx, 88, 264, 7, 1, '#dbe6f0');
      // Sheer sleeves.
      const sheerLeft: Pt[] = [[50, 78], [59, 78], [58, 130], [55, 144], [50, 142], [49, 118]];
      ctx.fillStyle = 'rgba(220,236,248,0.55)';
      for (const points of [sheerLeft, mirror(sheerLeft)]) {
        spans(points, (y, x0, x1) => ctx.fillRect(x0, y, x1 - x0 + 1, 1));
      }
      P(ctx, 51, 80, 2, 40, 'rgba(255,255,255,0.55)');
      P(ctx, 107, 80, 2, 40, 'rgba(255,255,255,0.55)');
      // Bodice.
      drawCorset(
        ctx,
        { base: '#bcd6ec', light: '#e9f5ff', dark: '#8fafcf' },
        98,
        124,
        false,
      );
      paintNeckline(ctx, 'sweetheart', skin, '#8fafcf');
      // Silver filigree and crystals.
      P(ctx, 66, 100, 1, 20, '#eef8ff');
      P(ctx, 93, 100, 1, 20, '#eef8ff');
      P(ctx, 68, 105, 24, 1, '#e3f2fd');
      P(ctx, 68, 114, 24, 1, '#e3f2fd');
      P(ctx, 78, 99, 1, 24, '#f7fbff');
      P(ctx, 82, 99, 1, 24, '#f7fbff');
      for (const [x, y] of [[71, 101], [88, 102], [75, 111], [85, 111]] as const) {
        P(ctx, x, y, 2, 2, '#ffffff');
        P(ctx, x + 1, y - 1, 1, 1, '#e6f4ff');
        P(ctx, x + 1, y + 2, 1, 1, '#8fb2d1');
      }
      // Silver waistband.
      P(ctx, 68, 120, 24, 3, '#e8f3fc');
      P(ctx, 68, 120, 24, 1, '#ffffff');
      P(ctx, 68, 122, 24, 1, '#a6c2dc');
      // Off-shoulder sheer straps.
      P(ctx, 68, 74, 24, 2, 'rgba(236,247,255,0.6)');
      P(ctx, 68, 74, 24, 1, 'rgba(255,255,255,0.75)');
      return;
    }

    default: {
      return;
    }
  }
}

/* ---------------------------------------------------------------- */
/* Accessories                                                       */
/* ---------------------------------------------------------------- */

function drawChoker(
  ctx: CanvasRenderingContext2D,
  color: string,
  accent: string,
): void {
  P(ctx, 74, 75, 13, 2, color);
  P(ctx, 74, 75, 13, 1, shadeHex(color, 0.2));
  P(ctx, 79, 77, 3, 3, accent);
  P(ctx, 79, 80, 3, 1, shadeHex(accent, -0.25));
}

function drawHeadphones(
  ctx: CanvasRenderingContext2D,
  mode: 'head' | 'neck',
  color: string,
  glow: string,
): void {
  if (mode === 'head') {
    P(ctx, 58, 15, 8, 2, color);
    P(ctx, 66, 13, 28, 2, color);
    P(ctx, 94, 15, 8, 2, color);
    P(ctx, 58, 17, 2, 12, color);
    P(ctx, 100, 17, 2, 12, color);
    P(ctx, 59, 14, 6, 1, shadeHex(color, 0.25));
    P(ctx, 52, 40, 10, 18, color);
    P(ctx, 98, 40, 10, 18, color);
    P(ctx, 53, 41, 8, 3, shadeHex(color, 0.2));
    P(ctx, 54, 46, 6, 8, glow);
    P(ctx, 99, 41, 8, 3, shadeHex(color, 0.2));
    P(ctx, 100, 46, 6, 8, glow);
    P(ctx, 55, 44, 2, 1, '#ffffff');
    P(ctx, 101, 44, 2, 1, '#ffffff');
    return;
  }
  P(ctx, 68, 80, 24, 2, color);
  P(ctx, 64, 82, 5, 7, color);
  P(ctx, 91, 82, 5, 7, color);
  P(ctx, 65, 83, 3, 4, glow);
  P(ctx, 92, 83, 3, 4, glow);
  P(ctx, 74, 79, 12, 1, shadeHex(color, 0.2));
}

function drawTiara(
  ctx: CanvasRenderingContext2D,
  metal: string,
  gem: string,
): void {
  P(ctx, 69, 18, 22, 2, metal);
  P(ctx, 70, 17, 4, 2, metal);
  P(ctx, 78, 14, 5, 5, metal);
  P(ctx, 87, 17, 3, 2, metal);
  P(ctx, 70, 16, 1, 1, '#ffffff');
  P(ctx, 79, 15, 3, 3, gem);
  P(ctx, 80, 16, 1, 1, '#ffffff');
  P(ctx, 86, 18, 1, 1, '#ffffff');
  P(ctx, 73, 19, 1, 1, gem);
  P(ctx, 88, 19, 1, 1, gem);
}

function drawBeret(
  ctx: CanvasRenderingContext2D,
  color: string,
  light: string,
  dark: string,
): void {
  fillShaded(
    ctx,
    [[61, 20], [74, 13], [92, 14], [101, 21], [99, 29], [80, 31], [62, 28]],
    { base: color, light, dark },
  );
  P(ctx, 64, 26, 34, 1, dark);
  P(ctx, 81, 12, 3, 2, dark);
  P(ctx, 80, 11, 5, 1, color);
  P(ctx, 66, 20, 8, 1, light);
  P(ctx, 80, 17, 10, 1, light);
}

function drawEarrings(
  ctx: CanvasRenderingContext2D,
  metal: string,
  gem: string,
  style: 'stud' | 'drop' | 'hoop',
): void {
  if (style === 'stud') {
    P(ctx, 58, 51, 2, 2, metal);
    P(ctx, 100, 51, 2, 2, metal);
    P(ctx, 59, 51, 1, 1, gem);
    P(ctx, 101, 51, 1, 1, gem);
    return;
  }
  if (style === 'hoop') {
    P(ctx, 58, 50, 1, 5, metal);
    P(ctx, 59, 54, 2, 1, metal);
    P(ctx, 60, 51, 1, 3, metal);
    P(ctx, 101, 50, 1, 5, metal);
    P(ctx, 100, 54, 2, 1, metal);
    P(ctx, 99, 51, 1, 3, metal);
    return;
  }
  P(ctx, 59, 51, 1, 2, metal);
  P(ctx, 100, 51, 1, 2, metal);
  P(ctx, 58, 53, 3, 3, gem);
  P(ctx, 100, 53, 3, 3, gem);
  P(ctx, 59, 53, 1, 1, '#ffffff');
  P(ctx, 101, 53, 1, 1, '#ffffff');
  P(ctx, 58, 56, 1, 1, metal);
  P(ctx, 102, 56, 1, 1, metal);
}

function drawHairClip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  accent: string,
  bunny = false,
): void {
  if (bunny) {
    P(ctx, x, y, 2, 6, color);
    P(ctx, x + 4, y, 2, 6, color);
    P(ctx, x + 2, y + 4, 3, 3, color);
    P(ctx, x, y + 1, 1, 3, accent);
    P(ctx, x + 5, y + 1, 1, 3, accent);
    P(ctx, x + 3, y + 5, 1, 1, accent);
    return;
  }
  P(ctx, x, y, 5, 2, color);
  P(ctx, x + 1, y + 2, 3, 2, color);
  P(ctx, x, y, 1, 1, accent);
  P(ctx, x + 4, y + 1, 1, 1, accent);
}

function drawAccessories(
  ctx: CanvasRenderingContext2D,
  id: OutfitId,
  accent: string,
  secondary: string,
): void {
  switch (id) {
    case 'PREPPY':
      drawBeret(ctx, '#315d45', '#4f7d5f', '#1c3a2a');
      drawEarrings(ctx, '#d8b36a', '#f3dca4', 'stud');
      break;
    case 'CYBER':
      drawHeadphones(ctx, 'head', '#2a2338', '#b9a8ff');
      P(ctx, 58, 49, 1, 2, accent);
      P(ctx, 102, 49, 1, 2, accent);
      P(ctx, 76, 75, 8, 1, '#c9c0f4');
      break;
    case 'ROYAL':
      // Small silver hair pins like the Blue Valentine reference.
      P(ctx, 90, 25, 4, 1, '#e9eff7');
      P(ctx, 91, 24, 2, 1, '#c3cfdd');
      P(ctx, 93, 26, 2, 1, '#dfe8f2');
      P(ctx, 68, 28, 3, 1, '#e9eff7');
      P(ctx, 69, 27, 1, 1, '#c3cfdd');
      drawEarrings(ctx, '#dfe7f1', '#9fb4d6', 'drop');
      P(ctx, 76, 84, 8, 1, '#dfe7f1');
      P(ctx, 78, 85, 4, 2, '#aebbc9');
      P(ctx, 79, 86, 2, 1, '#f2f7fc');
      // Silver bracelets and rings.
      P(ctx, 46, 145, 12, 1, '#e7eef7');
      P(ctx, 46, 147, 12, 1, '#b3c0cf');
      P(ctx, 102, 145, 12, 1, '#e7eef7');
      P(ctx, 102, 147, 12, 1, '#b3c0cf');
      P(ctx, 104, 134, 1, 4, '#dfe7f1');
      P(ctx, 46, 138, 1, 3, '#f0f5fa');
      break;
    case 'CAMPUS':
      drawHeadphones(ctx, 'neck', '#242c42', '#8fa3c8');
      drawHairClip(ctx, 92, 24, '#d8b36a', '#f5e1ae');
      break;
    case 'NOIR':
      drawChoker(ctx, '#121016', '#b9aff0');
      drawEarrings(ctx, '#b9aff0', '#8e7fc6', 'hoop');
      P(ctx, 100, 28, 4, 2, '#a23550');
      P(ctx, 102, 30, 2, 4, '#7c2339');
      break;
    case 'PASTEL':
      drawHairClip(ctx, 93, 22, '#fff6fa', '#ef9dba', true);
      drawHairClip(ctx, 84, 20, '#fff6fa', '#ef9dba', true);
      drawEarrings(ctx, '#f3c1d4', '#ffffff', 'stud');
      break;
    case 'DENIM':
      drawHairClip(ctx, 94, 25, '#9bbcd8', '#dceaf4');
      drawEarrings(ctx, '#d8d3c6', '#a9c8e0', 'stud');
      break;
    case 'PUNK':
      drawChoker(ctx, '#121016', '#c9c3d3');
      drawEarrings(ctx, '#d8d2e0', '#b7a0c6', 'hoop');
      P(ctx, 57, 44, 1, 1, '#c9c3d3');
      P(ctx, 58, 47, 1, 1, '#c9c3d3');
      P(ctx, 103, 44, 1, 1, '#c9c3d3');
      // Pink hair streak in the bangs.
      P(ctx, 90, 24, 2, 4, '#c26283');
      P(ctx, 91, 28, 1, 6, '#a04766');
      P(ctx, 92, 34, 1, 3, '#c26283');
      break;
    case 'ICE':
      drawTiara(ctx, '#dfeefb', '#8fc6ea');
      drawEarrings(ctx, '#e8f4ff', '#a9d6f0', 'drop');
      P(ctx, 63, 31, 1, 5, '#eaf6ff');
      P(ctx, 97, 30, 1, 6, '#eaf6ff');
      P(ctx, 64, 36, 1, 1, '#ffffff');
      P(ctx, 96, 34, 1, 1, '#ffffff');
      break;
    default:
      // Studio Basics: neutral hair tie and studs.
      P(ctx, 93, 27, 7, 2, '#c9c2b6');
      P(ctx, 94, 26, 5, 1, '#e4ddd0');
      drawEarrings(ctx, '#d8d3c6', '#f4f1e8', 'stud');
      break;
  }
  void accent;
  void secondary;
}

/* ---------------------------------------------------------------- */
/* Scene                                                             */
/* ---------------------------------------------------------------- */

function drawScene(
  ctx: CanvasRenderingContext2D,
  id: OutfitId,
  seedText: string,
  accent: string,
  secondary: string,
): void {
  const seed = hash(seedText);
  const style = seed % 6;
  const skin = SKINS[(seed >>> 4) % SKINS.length]!;
  const hair = HAIRS[(seed >>> 9) % HAIRS.length]!;
  const eyeColor = EYES[(seed >>> 14) % EYES.length]!;
  const beautyMark = ((seed >>> 18) & 3) === 0;

  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;

  // Ground shadow.
  ctx.fillStyle = 'rgba(35,28,53,0.15)';
  ctx.fillRect(48, 277, 64, 4);
  ctx.fillRect(56, 281, 48, 2);

  // Ambient sparkles.
  ctx.fillStyle = `${accent}88`;
  ctx.fillRect(20, 56, 2, 6);
  ctx.fillRect(19, 59, 4, 2);
  ctx.fillRect(136, 100, 2, 5);
  ctx.fillRect(135, 102, 4, 2);
  ctx.fillStyle = `${secondary}66`;
  ctx.fillRect(130, 40, 2, 2);
  ctx.fillRect(28, 120, 2, 2);
  ctx.fillRect(126, 190, 2, 2);
  ctx.fillRect(30, 186, 1, 3);

  drawBackHair(ctx, style, hair);
  drawLegs(ctx, skin);
  // Shoes first so trousers can fall over their shafts.
  // (Each outfit draws its own footwear.)
  drawTorso(ctx, skin);
  drawNeck(ctx, skin);
  drawArm(ctx, -1, skin);
  drawArm(ctx, 1, skin);
  drawOutfitBody(ctx, id, skin, accent, secondary);
  drawHand(ctx, -1, skin);
  drawHand(ctx, 1, skin);
  drawHead(ctx, skin);
  drawFace(ctx, skin, eyeColor, beautyMark);
  drawFrontHair(ctx, style, hair, skin);
  drawAccessories(ctx, id, accent, secondary);

  // Final glass-skin glints.
  P(ctx, 70, 43, 1, 1, 'rgba(255,255,255,0.3)');
  P(ctx, 95, 46, 1, 1, 'rgba(255,255,255,0.22)');
  P(ctx, 80, 67, 4, 1, 'rgba(255,255,255,0.18)');
}

export function OutfitAvatar({
  member,
  outfitId,
  size = 'sm',
}: {
  member: Pick<MemberView, 'id' | 'name' | 'outfitId'>;
  outfitId?: OutfitId;
  size?: 'sm' | 'md' | 'lg';
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const id = outfitId ?? member.outfitId;
  const outfit = getOutfitDefinition(id);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    drawScene(context, id, `${member.id}:${member.name}`, outfit.accent, outfit.secondary);
  }, [id, member.id, member.name, outfit.accent, outfit.secondary]);

  return (
    <div className={`outfit-avatar outfit-${size} pixel-outfit`} aria-label={`${member.name} wearing ${outfit.name}`}>
      <canvas ref={canvasRef} width={W} height={H} />
    </div>
  );
}
