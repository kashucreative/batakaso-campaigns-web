export interface ConfettiOptions {
  /** Pieces from `origin` (130 by default). */
  count?: number;
  /** Scales the pieces' speed from `origin`, so how far they fly (1 by default). */
  power?: number;
  /** Two more bursts from the screen's bottom corners, aimed up and inward (on by default). */
  cannons?: boolean;
  /** Where the canvas goes (document.body by default). A modal <dialog> is drawn in the top layer,
      above everything in the body, so confetti over a dialog goes inside it. */
  parent?: HTMLElement;
}

/**
 * A confetti explosion over the screen, for a "you won" moment (the Kòrdle section's win, the
 * "Pick a box" game's pick): one canvas, fixed over the viewport (no pointer events, aria-hidden),
 * that lives only while the confetti flies (about 3 s) and is removed after (or as soon as the page
 * is printed). One burst from `origin` (a point on screen, in CSS px from the viewport's top left)
 * up and out in every direction and, unless `cannons` is off, two cannons from the bottom corners
 * of the screen, aimed up and inward, so it reaches every part of the screen. Simple physics per
 * piece (gravity, air drag, spin, a flutter that flips it), drawn once per frame. Returns a stop
 * function, which also removes the canvas. Callers check reduced motion themselves.
 */
export function burstConfetti(
  origin: { x: number; y: number },
  colors: readonly string[],
  { count = 130, power = 1, cannons = true, parent = document.body }: ConfettiOptions = {},
): () => void {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    zIndex: '50',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  const context = canvas.getContext('2d');
  if (!context) return () => {};

  const width = window.innerWidth;
  const height = window.innerHeight;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.scale(ratio, ratio);
  parent.append(canvas);

  // Speeds scale with the screen, so the pieces reach its edges on every size.
  const reach = Math.max(width, height) / 900;
  const random = (min: number, max: number) => min + Math.random() * (max - min);
  type Piece = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    w: number;
    h: number;
    angle: number;
    spin: number;
    flip: number;
    flipSpeed: number;
    color: string;
    round: boolean;
  };
  const pieces: Piece[] = [];
  const add = (x: number, y: number, count: number, from: number, to: number, speedMin: number, speedMax: number) => {
    for (let index = 0; index < count; index += 1) {
      const direction = (random(from, to) * Math.PI) / 180;
      const speed = random(speedMin, speedMax) * reach;
      pieces.push({
        x,
        y,
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        w: random(7, 12),
        h: random(4, 7),
        angle: random(0, Math.PI * 2),
        spin: random(-9, 9),
        flip: random(0, Math.PI * 2),
        flipSpeed: random(8, 16),
        color: colors[index % colors.length] ?? '#fad63c',
        round: Math.random() < 0.25,
      });
    }
  };
  // Angles in degrees, 0 = right, -90 = straight up.
  add(origin.x, origin.y, count, -170, -10, 500 * power, 1350 * power);
  if (cannons) {
    add(-10, height + 10, 70, -78, -42, 1000, 1750);
    add(width + 10, height + 10, 70, -138, -102, 1000, 1750);
  }

  const LIFETIME = 3.2;
  const FADE = 0.7;
  const GRAVITY = 1500 * reach;
  let last = performance.now();
  let elapsed = 0;
  let frame = 0;

  const stop = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('beforeprint', stop);
    canvas.remove();
  };
  // Never printed.
  window.addEventListener('beforeprint', stop);

  const step = (now: number) => {
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += delta;
    const drag = Math.exp(-1.6 * delta);
    context.clearRect(0, 0, width, height);
    context.globalAlpha = elapsed > LIFETIME - FADE ? Math.max(0, (LIFETIME - elapsed) / FADE) : 1;
    let alive = 0;
    for (const piece of pieces) {
      piece.vx *= drag;
      piece.vy = piece.vy * drag + GRAVITY * delta;
      piece.x += piece.vx * delta;
      piece.y += piece.vy * delta;
      piece.angle += piece.spin * delta;
      piece.flip += piece.flipSpeed * delta;
      if (piece.y > height + 30) continue;
      alive += 1;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.angle);
      context.scale(1, Math.cos(piece.flip));
      context.fillStyle = piece.color;
      if (piece.round) {
        context.beginPath();
        context.arc(0, 0, piece.h * 0.7, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
      }
      context.restore();
    }
    if (alive === 0 || elapsed >= LIFETIME) stop();
    else frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return stop;
}
