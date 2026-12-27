/*
 * The corridor of the /campaigns depth gallery, as numbers. Everything is in world pixels:
 * the origin is the stage's centre (the camera's eye level and the vanishing point), +x right,
 * +y down, and depth runs into the screen (a world z of -depth). The plane at depth 0 is the
 * stage itself, seen from `perspective` pixels away. The corridor is as wide as the stage; its
 * floor and ceiling follow the screens (`floorY` just under their stands, `ceilingY` above them),
 * so the camera rides low and the screens stand at eye level, as in the owner's references.
 *
 * The camera travels forward by `camera` pixels (the world is moved by translateZ(camera)), from
 * 0 at the top of the scroll track to `travel` at its end. A thing at depth d is then at a
 * relative depth of d - camera in front of the stage plane.
 *
 * It is a hall: screens on stands under spotlights, a dashed line down the floor. It ends in a
 * door on the floor, centred, that opens as the camera arrives.
 *
 * The screens come in pairs, as in the owner's references: one left and one right, the right one
 * a little farther (`stagger`), then the next pair well behind (`pair`). The journey opens on the
 * first pair up close, with the next one small in the distance. On narrow screens only one fits
 * across, so there they simply alternate at even steps.
 *
 * Tuning knobs: the constants in WIDE and NARROW below.
 */

export interface TilePlacement {
  side: 'left' | 'right';
  /** Centre of the tile. */
  x: number;
  y: number;
  depth: number;
  /** rotateY, in degrees: turned from the wall toward the viewer. */
  rotate: number;
}

export interface CorridorGeometry {
  narrow: boolean;
  width: number;
  height: number;
  perspective: number;
  tileWidth: number;
  tileHeight: number;
  tiles: readonly TilePlacement[];
  /** Where the camera holds a tile for viewing: its relative depth then. */
  viewDepth: number;
  /** The corridor's unit of depth: the lights and the floor marks are spaced by it. */
  gap: number;
  /** Depths of the floor marks (the dashed line down the middle). */
  rings: readonly number[];
  /** Depths of the ceiling lights down the middle. */
  lights: readonly number[];
  /**
   * The lights work like motion sensors (owner): whatever is within this depth of the camera is
   * on, the rest comes on as the camera nears. It reaches just past the second ceiling light, so
   * the hall opens on two of them and the front pair of screens.
   */
  sensorRange: number;
  /**
   * The same for the screens (each with its own light). They see a little farther, so the next
   * pair comes on soon after the camera sets off, not only when it is nearly there; never so far
   * that it is on from the start.
   */
  screenRange: number;
  /** Depth of the end wall, with the door. */
  length: number;
  /** The floor and the ceiling, from the stage's centre (the ceiling is negative: up). */
  floorY: number;
  ceilingY: number;
  /** From a screen's bottom edge to the floor: its stand. */
  standHeight: number;
  /** The door, centred, its foot `doorLift` above the floor (0: on it). */
  doorWidth: number;
  doorHeight: number;
  doorLift: number;
  /** What stands over the door (the welcome sign), in px. */
  doorRise: number;
  /** The door's width on screen when the camera stops. */
  doorEndWidth: number;
  /**
   * At the end the camera rises as it goes in, so the sign over the door stays in view
   * and the door grows down to the bottom of the screen. `endShift` is how far the world has
   * moved down when the camera stops; `endTop` is where the sign's top is on screen from then on.
   */
  endShift: number;
  endTop: number;
  /** Where the doorway's centre is on screen when the camera stops, from the stage's centre (px). */
  endY: number;
  /** The camera's whole journey. */
  travel: number;
  /** Scroll pixels for the whole journey. */
  scrollLength: number;
}

interface Knobs {
  /** Camera distance, as a share of the stage's width (wide) or height (narrow), clamped. */
  perspective: (w: number, h: number) => number;
  /** Tile width, as a share of the corridor's width, clamped. */
  tileWidth: (w: number) => number;
  /** Tile width : height. */
  tileAspect: number;
  /** Turn from facing the viewer, in degrees (90 would be flat on the wall). */
  tilt: number;
  /** Gap between the tile's near edge and its wall, as a share of the width. */
  wallGap: number;
  /** Vertical centre of a tile, as a share of the height (negative is up). */
  tileY: number;
  /** The stand under a tile, down to the floor, as a share of the tile's height. */
  stand: number;
  /** The room over a tile, up to the ceiling, as a share of the tile's height. */
  headroom: number;
  /** Viewing position, as a share of the perspective. */
  viewDepth: number;
  /** The corridor's unit of depth (lights, floor marks), as a share of the tile's width. */
  gap: number;
  /** Depth before the first tile's viewing position, as a share of the tile's width. */
  lead: number;
  /** Depth from a pair's left tile to its right one, as a share of the tile's width. */
  stagger: number;
  /** Depth from one pair to the next, as a share of the tile's width. */
  pair: number;
  /** Depth after the last tile to the end wall, as a share of the perspective. */
  runOut: number;
  /** The floor marks and the ceiling lights: spacing, as a share of `gap`. */
  ringStep: number;
  lightStep: number;
  /** The door: its width as a share of the stage's, its height as a share of floor to ceiling. */
  door: [number, number];
  /** If set, the door's width follows its height instead (width : height), whatever the stage's width. */
  doorAspect: number;
  /** How far the door's foot is above the floor, as a share of floor to ceiling. */
  doorLift: number;
  /**
   * What stands over the door, as a share of its width: the welcome sign, whose width
   * follows from it (it is 600 : 290, and its point is 8% of the door's width down the door;
   * HallEntrance.tsx).
   */
  doorRise: number;
  /**
   * How big the door appears when the camera stops (1 = its own size). With `doorRise` this is
   * the most: the camera stops where the door and what stands over it fill the screen's height
   * (or, on a narrow screen, its width).
   */
  doorEndScale: number;
  /** Scroll pixels per pixel of camera travel. */
  scrollPerDepth: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * The door is the entrance's portal (HallEntrance.tsx): tall double doors, about as wide as the
 * hall is high, with the welcome sign over them (`doorRise`: the sign is 74% of the portal's
 * width, 86% on a phone). At the end the door and the sign fill the screen's height (owner,
 * 2026-12-23: the sign at the top, the door down to the bottom). The screens are turned 48deg
 * from facing the viewer (owner's references): they face down the hall, and the far pair shows
 * between the near one.
 */
const WIDE: Knobs = {
  perspective: (w) => clamp(w * 0.56, 620, 1100),
  tileWidth: (w) => clamp(w * 0.34, 340, 620),
  tileAspect: 1.6,
  tilt: 48,
  wallGap: 0.05,
  tileY: -0.02,
  stand: 0.2,
  headroom: 0.75,
  viewDepth: 0.25,
  gap: 1.15,
  lead: 0,
  stagger: 0.34,
  pair: 3.4,
  runOut: 1.3,
  ringStep: 0.25,
  lightStep: 1,
  door: [0.36, 0.846],
  doorAspect: 1.19,
  doorRise: 0.278,
  doorLift: 0,
  doorEndScale: 1.6,
  scrollPerDepth: 0.45,
};

/** Phones and narrow windows: a narrower corridor, tiles that take more of the width, turned less. */
const NARROW: Knobs = {
  perspective: (_w, h) => clamp(h * 0.62, 420, 700),
  tileWidth: (w) => w * 0.9,
  tileAspect: 1.12,
  tilt: 28,
  wallGap: 0.02,
  tileY: 0.02,
  stand: 0.2,
  headroom: 0.6,
  viewDepth: 0.3,
  gap: 1.3,
  lead: 0.45,
  stagger: 1.3,
  pair: 2.6,
  runOut: 1.2,
  ringStep: 0.25,
  lightStep: 1,
  door: [0.74, 0.75],
  doorAspect: 0,
  doorRise: 0.336,
  doorLift: 0,
  doorEndScale: 1.3,
  scrollPerDepth: 0.7,
};

/** Below this stage width the narrow corridor is used. */
export const NARROW_BELOW = 720;

export function corridorGeometry(width: number, height: number, count: number): CorridorGeometry {
  const narrow = width < NARROW_BELOW;
  const k: Knobs = narrow ? NARROW : WIDE;
  const perspective = Math.round(k.perspective(width, height));
  const tileWidth = Math.round(Math.min(k.tileWidth(width), width * 0.9));
  const tileHeight = Math.round(tileWidth / k.tileAspect);
  const rad = (k.tilt * Math.PI) / 180;
  const spanX = tileWidth * Math.cos(rad);
  const viewDepth = perspective * k.viewDepth;
  const gap = tileWidth * k.gap;
  const tileY = Math.round(height * k.tileY);
  const standHeight = Math.round(tileHeight * k.stand);
  const floorY = Math.round(tileY + tileHeight / 2 + standHeight);
  const ceilingY = Math.round(tileY - tileHeight / 2 - tileHeight * k.headroom);
  // The corridor opens on the first tile: at its viewing position, or (`lead`) a little behind it.
  const first = viewDepth + tileWidth * k.lead;

  const tiles: TilePlacement[] = Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? 'left' : 'right';
    const sign = side === 'left' ? -1 : 1;
    // The near edge sits by the wall; the far edge swings out toward the middle.
    const x = sign * (width / 2 - width * k.wallGap - spanX / 2);
    // rotateY(+tilt) turns a left-wall tile to face right and toward the viewer; mirrored on the right.
    const depth = first + tileWidth * (Math.floor(i / 2) * k.pair + (i % 2) * k.stagger);
    return { side, x, y: tileY, depth: Math.round(depth), rotate: side === 'left' ? k.tilt : -k.tilt };
  });

  const lastTile = tiles[tiles.length - 1]?.depth ?? first;
  const length = Math.round(lastTile + perspective * k.runOut);
  const ringStep = gap * k.ringStep;
  const lightStep = gap * k.lightStep;
  const rings: number[] = [];
  for (let d = ringStep * 0.5; d < length - 1; d += ringStep) rings.push(Math.round(d));
  const lights: number[] = [];
  for (let d = lightStep * 0.5; d < length - lightStep * 0.5; d += lightStep) lights.push(Math.round(d));

  const sensorRange = Math.round(lightStep * 2);

  const doorHeight = Math.round((floorY - ceilingY) * k.door[1]);
  const doorWidth = Math.round(k.doorAspect ? doorHeight * k.doorAspect : width * k.door[0]);
  const doorLift = Math.round((floorY - ceilingY) * k.doorLift);
  const doorRise = Math.round(doorWidth * k.doorRise);
  // How big the door appears when the camera stops. With something over it: so that both fill
  // the screen's height (12px over them, 16px under the door's foot), the door inside its width.
  const endScale = k.doorRise
    ? clamp(Math.min((height - 28) / (doorHeight + doorRise), (width * 0.96) / doorWidth), 0.6, k.doorEndScale)
    : k.doorEndScale;
  // ... and the camera has risen by then, so the door's foot is 16px over the screen's bottom.
  const endShift = k.doorRise ? Math.max(0, Math.round((height / 2 - 16) / endScale - (floorY - doorLift))) : 0;
  const endTop = Math.round(height / 2 + (floorY - doorLift - doorHeight - doorRise + endShift) * endScale);
  // The camera stops where the door appears that big: at a relative depth of
  // perspective / scale - perspective (negative: nearer than the stage plane).
  const stopAt = perspective / endScale - perspective;
  const travel = Math.round(length - stopAt);

  return {
    narrow,
    width,
    height,
    perspective,
    tileWidth,
    tileHeight,
    tiles,
    viewDepth,
    gap,
    rings,
    lights,
    sensorRange,
    screenRange: Math.max(sensorRange, Math.round((tiles[2]?.depth ?? 0) - perspective * 0.3)),
    length,
    floorY,
    ceilingY,
    standHeight,
    doorWidth,
    doorHeight,
    doorLift,
    doorRise,
    doorEndWidth: Math.round(doorWidth * endScale),
    endShift,
    endTop,
    endY: Math.round((floorY - doorLift - doorHeight / 2 + endShift) * endScale),
    travel,
    scrollLength: Math.round(travel * k.scrollPerDepth),
  };
}

/** The camera position that holds tile `index` at its viewing position. */
export function cameraForTile(geometry: CorridorGeometry, index: number): number {
  const tile = geometry.tiles[index];
  if (!tile) return 0;
  return clamp(tile.depth - geometry.viewDepth, 0, geometry.travel);
}

/**
 * When a light at `depth` switches on, as the scene first lights up: near to far (owner), ms
 * after the start.
 */
export function lightDelay(geometry: CorridorGeometry, depth: number): number {
  return Math.round(180 + (Math.max(0, depth) / geometry.gap) * 230);
}

/**
 * When the farthest light of the entrance is on (ms): the last of those that are on from the
 * start (the rest wait for the camera).
 */
export function lightsOnAt(geometry: CorridorGeometry): number {
  return lightDelay(geometry, Math.min(geometry.length, geometry.sensorRange));
}

/** When the entrance's last screen is on (ms): only those on from the start count. */
export function screensOnAt(geometry: CorridorGeometry): number {
  const count = geometry.tiles.filter((tile) => tile.depth < geometry.screenRange).length;
  return count > 0 ? screenDelay(geometry, count - 1) : 0;
}

/**
 * When screen `index` comes on in the entrance (ms): only once every light of the entrance is on
 * (owner); then the screens switch on one after another, near to far.
 */
export function screenDelay(geometry: CorridorGeometry, index: number): number {
  const tile = geometry.tiles[index];
  if (!tile) return 0;
  return lightsOnAt(geometry) + 500 + index * 170;
}

/** Scale of something at relative depth d (in front of the stage plane). */
export function scaleAt(geometry: CorridorGeometry, relativeDepth: number): number {
  return geometry.perspective / (geometry.perspective + relativeDepth);
}
