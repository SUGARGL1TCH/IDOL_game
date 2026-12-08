import { useEffect, useRef } from 'react';

export type SceneKind = 'office' | 'training' | 'stage' | 'redcarpet' | 'board';

const CAPTIONS: Record<SceneKind, string> = {
  office: 'Aurora Sound HQ · another week, another shot',
  training: 'Training room · repeat it until it looks effortless',
  stage: 'Show night · the room belongs to them',
  redcarpet: 'Starlight Awards · smile for the cameras',
  board: 'Schedule office · plan the next eight weeks',
};

interface CharacterOptions {
  x: number;
  y: number;
  scale: number;
  color: string;
  skin?: string;
  bob?: number;
  flip?: boolean;
}

export function SceneCanvas({
  scene,
  compact = false,
}: {
  scene: SceneKind;
  compact?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    let frame = 0;
    const start = performance.now();
    let width = 1;
    let height = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      context.clearRect(0, 0, width, height);
      if (scene === 'office') drawOffice(context, width, height, t);
      else if (scene === 'training') drawTraining(context, width, height, t);
      else if (scene === 'stage') drawStage(context, width, height, t);
      else if (scene === 'redcarpet') drawRedCarpet(context, width, height, t);
      else drawBoard(context, width, height, t);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [scene]);

  return (
    <div className={`scene ${compact ? 'scene-compact' : ''} scene-${scene}`}>
      <canvas ref={canvasRef} aria-label={`${scene} scene`} role="img" />
      {!compact && (
        <div className="scene-caption">
          <span className="scene-live" /> {CAPTIONS[scene]}
        </div>
      )}
    </div>
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function character(
  ctx: CanvasRenderingContext2D,
  { x, y, scale, color, skin = '#f0b48b', bob = 0, flip = false }: CharacterOptions,
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(bob) * 3 * scale);
  if (flip) ctx.scale(-1, 1);
  // legs
  ctx.strokeStyle = '#272044';
  ctx.lineWidth = 5 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7 * scale, 32 * scale);
  ctx.lineTo(-9 * scale, 50 * scale);
  ctx.moveTo(7 * scale, 32 * scale);
  ctx.lineTo(9 * scale, 50 * scale);
  ctx.stroke();
  // body
  ctx.fillStyle = color;
  roundRect(ctx, -13 * scale, 6 * scale, 26 * scale, 30 * scale, 8 * scale);
  ctx.fill();
  // arms
  ctx.strokeStyle = color;
  ctx.lineWidth = 7 * scale;
  ctx.beginPath();
  ctx.moveTo(-11 * scale, 14 * scale);
  ctx.lineTo(-20 * scale, 30 * scale);
  ctx.moveTo(11 * scale, 14 * scale);
  ctx.lineTo(20 * scale, 30 * scale);
  ctx.stroke();
  // head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -4 * scale, 13 * scale, 0, Math.PI * 2);
  ctx.fill();
  // hair
  ctx.fillStyle = '#24203b';
  ctx.beginPath();
  ctx.arc(0, -8 * scale, 13 * scale, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOffice(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const wall = ctx.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#ffe9d2');
  wall.addColorStop(1, '#f6d4b0');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);
  // window
  const wx = w * 0.58;
  const wy = h * 0.12;
  const ww = w * 0.28;
  const wh = h * 0.42;
  ctx.fillStyle = '#24345e';
  roundRect(ctx, wx, wy, ww, wh, 8);
  ctx.fill();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, '#352c66');
  sky.addColorStop(0.6, '#f28a96');
  sky.addColorStop(1, '#ffcf8b');
  ctx.fillStyle = sky;
  roundRect(ctx, wx + 5, wy + 5, ww - 10, wh - 10, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(36,28,60,0.55)';
  for (let i = 0; i < 8; i += 1) {
    const bw = ww * (0.06 + (i % 3) * 0.035);
    const bh = 20 + ((i * 17) % 38);
    ctx.fillRect(wx + 10 + (i * (ww - 20)) / 8, wy + wh - 6 - bh, bw, bh);
  }
  ctx.fillStyle = 'rgba(255,244,210,0.6)';
  ctx.fillRect(wx + 7, wy + wh / 2, ww - 14, 2);
  ctx.fillRect(wx + ww / 2, wy + 7, 2, wh - 14);
  // floor
  ctx.fillStyle = '#d7a97e';
  ctx.fillRect(0, h * 0.7, w, h * 0.3);
  ctx.strokeStyle = 'rgba(90,55,40,0.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo((w / 5) * i, h * 0.7);
    ctx.lineTo((w / 5) * i + 30, h);
    ctx.stroke();
  }
  // desk
  ctx.fillStyle = '#5b3e66';
  roundRect(ctx, w * 0.08, h * 0.6, w * 0.34, h * 0.075, 5);
  ctx.fill();
  ctx.fillStyle = '#3e2a49';
  ctx.fillRect(w * 0.1, h * 0.67, 12, h * 0.2);
  ctx.fillRect(w * 0.36, h * 0.67, 12, h * 0.2);
  // monitor with equalizer
  ctx.fillStyle = '#1c1932';
  roundRect(ctx, w * 0.13, h * 0.36, w * 0.16, h * 0.22, 6);
  ctx.fill();
  ctx.fillStyle = '#2cffc7';
  for (let i = 0; i < 7; i += 1) {
    const bar = 4 + Math.abs(Math.sin(t * 3 + i * 0.7)) * 11;
    ctx.fillRect(w * 0.145 + i * 8, h * 0.53 - bar, 4, bar);
  }
  ctx.fillStyle = '#473a5f';
  ctx.fillRect(w * 0.2, h * 0.58, 4, 10);
  // plant
  ctx.fillStyle = '#e98463';
  roundRect(ctx, w * 0.83, h * 0.62, 26, 24, 4);
  ctx.fill();
  ctx.strokeStyle = '#3f9b73';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(w * 0.845, h * 0.62);
    ctx.quadraticCurveTo(w * 0.83 + i * 8, h * 0.48, w * 0.855 + i * 6, h * 0.44 + (i % 2) * 6);
    ctx.stroke();
  }
  // characters
  character(ctx, { x: w * 0.27, y: h * 0.48, scale: 0.95, color: '#ff4d8d', bob: t * 2 });
  character(ctx, {
    x: w * 0.39,
    y: h * 0.5,
    scale: 0.82,
    color: '#6c5ce7',
    bob: t * 2 + 1.4,
    flip: true,
  });
  // floating notes
  ctx.fillStyle = 'rgba(108,92,231,0.5)';
  for (let i = 0; i < 3; i += 1) {
    const x = w * 0.73 + Math.sin(t + i) * 9;
    const y = h * 0.3 - ((t * 12 + i * 22) % 40);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 2, y - 8, 2, 9);
  }
}

function drawTraining(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  ctx.fillStyle = '#e9e5ff';
  ctx.fillRect(0, 0, w, h);
  // mirror
  ctx.fillStyle = '#c9c2f2';
  roundRect(ctx, w * 0.08, h * 0.1, w * 0.84, h * 0.54, 8);
  ctx.fill();
  ctx.strokeStyle = '#8c7ee0';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(w * 0.14, h * 0.12);
  ctx.lineTo(w * 0.3, h * 0.12);
  ctx.lineTo(w * 0.18, h * 0.61);
  ctx.lineTo(w * 0.1, h * 0.61);
  ctx.fill();
  // barre
  ctx.strokeStyle = '#b5aa8e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w * 0.1, h * 0.44);
  ctx.lineTo(w * 0.9, h * 0.44);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (const x of [0.15, 0.5, 0.85]) {
    ctx.beginPath();
    ctx.moveTo(w * x, h * 0.44);
    ctx.lineTo(w * x, h * 0.32);
    ctx.stroke();
  }
  // floor
  ctx.fillStyle = '#d9c9b2';
  ctx.fillRect(0, h * 0.68, w, h * 0.32);
  // dancers
  const colors = ['#ff4d8d', '#6c5ce7', '#1fbf92'];
  for (let i = 0; i < 3; i += 1) {
    const x = w * (0.28 + i * 0.22);
    const phase = t * 2.2 + i * 1.8;
    ctx.save();
    ctx.translate(x, h * 0.57);
    ctx.rotate(Math.sin(phase) * 0.08);
    character(ctx, {
      x: 0,
      y: 0,
      scale: 1,
      color: colors[i]!,
      bob: phase,
    });
    ctx.restore();
    // motion arcs
    ctx.strokeStyle = colors[i] + '55';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, h * 0.46, 28 + Math.sin(phase) * 5, -0.8, 0.8);
    ctx.stroke();
  }
  // note icons
  ctx.fillStyle = '#6c5ce7';
  for (let i = 0; i < 4; i += 1) {
    const x = w * (0.15 + i * 0.2);
    const y = h * (0.18 + (i % 2) * 0.06) + Math.sin(t * 2 + i) * 5;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 3, y - 11, 2, 12);
  }
}

function drawStage(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1a0f33');
  bg.addColorStop(1, '#32145c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // beams
  for (let i = 0; i < 3; i += 1) {
    const x = w * (0.2 + i * 0.3);
    const sway = Math.sin(t * 0.7 + i) * 0.16;
    ctx.save();
    ctx.globalAlpha = 0.18;
    const grad = ctx.createLinearGradient(x, 0, x + sway * 200, h);
    grad.addColorStop(0, ['#ff4d8d', '#1fbf92', '#f4a62a'][i]!);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 18, 0);
    ctx.lineTo(x + 18, 0);
    ctx.lineTo(x + w * 0.25 + sway * w, h * 0.75);
    ctx.lineTo(x - w * 0.2 + sway * w, h * 0.75);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f4a62a';
    ctx.beginPath();
    ctx.arc(x, 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // curtains
  ctx.fillStyle = '#7e1744';
  for (let i = 0; i < 5; i += 1) {
    const x = i * 14;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 10, h * 0.35, x + 3, h * 0.75);
    ctx.lineTo(x + 16, h * 0.75);
    ctx.lineTo(x + 16, 0);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  for (let i = 0; i < 5; i += 1) {
    const x = i * 14;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 10, h * 0.35, x + 3, h * 0.75);
    ctx.lineTo(x + 16, h * 0.75);
    ctx.lineTo(x + 16, 0);
    ctx.fill();
  }
  ctx.restore();
  // stage
  ctx.fillStyle = '#1d1630';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  ctx.fillStyle = '#ffcf6b';
  ctx.fillRect(0, h * 0.72, w, 4);
  // singer
  character(ctx, {
    x: w * 0.5,
    y: h * 0.53,
    scale: 1.25,
    color: '#ff4d8d',
    bob: t * 2.5,
  });
  // microphone
  ctx.strokeStyle = '#f3e9ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 + 24, h * 0.52);
  ctx.lineTo(w * 0.5 + 36, h * 0.6);
  ctx.stroke();
  ctx.fillStyle = '#f3e9ff';
  ctx.beginPath();
  ctx.arc(w * 0.5 + 24, h * 0.51, 4, 0, Math.PI * 2);
  ctx.fill();
  // side speakers
  ctx.fillStyle = '#0d0a18';
  for (const x of [0.08, 0.86]) {
    roundRect(ctx, w * x, h * 0.6, w * 0.06, h * 0.22, 4);
    ctx.fill();
  }
  // crowd
  ctx.fillStyle = '#090713';
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 16; i += 1) {
      const x = w * 0.03 + i * (w * 0.06) + (row % 2) * 8;
      const y = h * (0.82 + row * 0.08);
      ctx.beginPath();
      ctx.arc(x, y, 12 + (i % 3), Math.PI, Math.PI * 2);
      ctx.fill();
      if ((i + row) % 4 === 0) {
        ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.sin(t * 4 + i) * 0.2})`;
        ctx.fillRect(x + 4, y - 26, 2, 6);
        ctx.fillStyle = '#090713';
      }
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 12; i += 1) {
    const x = (i * 97 + t * 13) % w;
    const y = (i * 41 + t * 8) % (h * 0.6);
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRedCarpet(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  ctx.fillStyle = '#1b1028';
  ctx.fillRect(0, 0, w, h);
  // backdrop
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.22, 10, w * 0.5, h * 0.22, w * 0.5);
  glow.addColorStop(0, 'rgba(244,166,42,0.35)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2a193d';
  ctx.fillRect(w * 0.2, h * 0.08, w * 0.6, h * 0.4);
  ctx.strokeStyle = '#d7a94b';
  ctx.lineWidth = 2;
  ctx.strokeRect(w * 0.2, h * 0.08, w * 0.6, h * 0.4);
  ctx.fillStyle = '#f4a62a';
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STARLIGHT AWARDS', w * 0.5, h * 0.2);
  ctx.font = '10px "Courier New", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('SEASON ONE', w * 0.5, h * 0.24);
  // carpet
  ctx.fillStyle = '#a5173a';
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h);
  ctx.lineTo(w * 0.62, h);
  ctx.lineTo(w * 0.58, h * 0.62);
  ctx.lineTo(w * 0.42, h * 0.62);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.46, h);
  ctx.lineTo(w * 0.47, h * 0.62);
  ctx.moveTo(w * 0.54, h);
  ctx.lineTo(w * 0.53, h * 0.62);
  ctx.stroke();
  // stanchions
  for (const x of [0.31, 0.69]) {
    ctx.strokeStyle = '#d7a94b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * x, h * 0.55);
    ctx.lineTo(w * x, h * 0.85);
    ctx.stroke();
    ctx.fillStyle = '#d7a94b';
    ctx.beginPath();
    ctx.arc(w * x, h * 0.55, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#d7a94b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.31, h * 0.58);
  ctx.quadraticCurveTo(w * 0.5, h * 0.65, w * 0.69, h * 0.58);
  ctx.stroke();
  // photographers
  for (let i = 0; i < 5; i += 1) {
    const x = w * (0.05 + i * 0.06);
    character(ctx, {
      x,
      y: h * 0.55,
      scale: 0.68,
      color: '#4a3b5f',
      skin: '#dba275',
      bob: t + i,
    });
    ctx.fillStyle = '#16111f';
    roundRect(ctx, x + 11, h * 0.46, 15, 10, 2);
    ctx.fill();
    if (Math.sin(t * 3 + i) > 0.75) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(x + 18, h * 0.46, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(x + 18, h * 0.46, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // star couple
  character(ctx, { x: w * 0.45, y: h * 0.6, scale: 1.2, color: '#ff4d8d', bob: t * 1.4 });
  character(ctx, {
    x: w * 0.55,
    y: h * 0.6,
    scale: 1.2,
    color: '#6c5ce7',
    bob: t * 1.4 + 1,
    flip: true,
  });
  // trophy
  ctx.fillStyle = '#f4c445';
  ctx.beginPath();
  ctx.moveTo(w * 0.73, h * 0.58);
  ctx.lineTo(w * 0.77, h * 0.58);
  ctx.lineTo(w * 0.76, h * 0.66);
  ctx.lineTo(w * 0.74, h * 0.66);
  ctx.fill();
  ctx.fillRect(w * 0.745, h * 0.66, 4, 10);
  ctx.beginPath();
  ctx.arc(w * 0.75, h * 0.57, 7, 0, Math.PI * 2);
  ctx.fill();
  // flash sparkles
  for (let i = 0; i < 8; i += 1) {
    const phase = (t * 2 + i * 0.37) % 1;
    if (phase < 0.15) {
      const x = w * (0.1 + ((i * 0.12) % 0.8));
      const y = h * (0.25 + ((i * 0.17) % 0.5));
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y + 5);
      ctx.stroke();
    }
  }
}

function drawBoard(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  ctx.fillStyle = '#f3ddba';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#c89458';
  roundRect(ctx, w * 0.06, h * 0.09, w * 0.88, h * 0.8, 8);
  ctx.fill();
  ctx.fillStyle = '#e6cc9f';
  roundRect(ctx, w * 0.085, h * 0.12, w * 0.83, h * 0.74, 5);
  ctx.fill();
  // calendar grid
  const noteColors = ['#ffd9e6', '#d5f7ec', '#ffedc7', '#e5e0ff', '#ffd9e6', '#d5f7ec'];
  for (let i = 0; i < 8; i += 1) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = w * 0.11 + col * (w * 0.19);
    const y = h * 0.19 + row * (h * 0.3);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    roundRect(ctx, x, y, w * 0.15, h * 0.2, 5);
    ctx.fill();
    ctx.fillStyle = '#8d6a4a';
    ctx.font = 'bold 8px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`WEEK ${i + 1}`, x + 6, y + 12);
    ctx.fillStyle = noteColors[i]!;
    ctx.save();
    ctx.translate(x + 8, y + 20 + Math.sin(t + i) * 1);
    ctx.rotate((i % 2 === 0 ? -1 : 1) * 0.03);
    roundRect(ctx, 0, 0, w * 0.11, h * 0.09, 2);
    ctx.fill();
    ctx.fillStyle = '#57465b';
    ctx.fillRect(6, 8, w * 0.07, 1.5);
    ctx.fillRect(6, 13, w * 0.055, 1.5);
    ctx.restore();
  }
  // push pins
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = ['#ff4d8d', '#6c5ce7', '#1fbf92', '#f4a62a', '#ff4d8d'][i]!;
    ctx.beginPath();
    ctx.arc(w * (0.1 + i * 0.2), h * 0.11, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // coffee
  ctx.fillStyle = '#5b3e66';
  roundRect(ctx, w * 0.82, h * 0.75, 22, 16, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 2; i += 1) {
    ctx.beginPath();
    ctx.arc(w * 0.835 + i * 8, h * 0.73 - Math.sin(t * 2 + i) * 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}
