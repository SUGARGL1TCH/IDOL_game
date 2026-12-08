const SOUND_KEY = 'label-tycoon-sound';
let context: AudioContext | null = null;

export function isSoundEnabled(): boolean {
  return localStorage.getItem(SOUND_KEY) !== 'off';
}

export function setSoundEnabled(enabled: boolean): void {
  localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off');
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!context) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

function tone(
  frequency: number,
  duration: number,
  options: { type?: OscillatorType; gain?: number; delay?: number } = {},
): void {
  if (!isSoundEnabled()) return;
  const ctx = getContext();
  if (!ctx) return;
  const start = ctx.currentTime + (options.delay ?? 0);
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = options.type ?? 'sine';
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(options.gain ?? 0.04, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export function playClick(): void {
  tone(720, 0.045, { type: 'triangle', gain: 0.02 });
}

export function playSuccess(): void {
  tone(523.25, 0.12, { type: 'sine', gain: 0.035 });
  tone(659.25, 0.14, { type: 'sine', gain: 0.03, delay: 0.08 });
  tone(783.99, 0.18, { type: 'sine', gain: 0.03, delay: 0.16 });
}

export function playAwardStinger(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((note, index) => {
    tone(note, 0.32, { type: 'triangle', gain: 0.045, delay: index * 0.12 });
    tone(note / 2, 0.38, { type: 'sine', gain: 0.02, delay: index * 0.12 });
  });
}

export function playError(): void {
  tone(180, 0.18, { type: 'sawtooth', gain: 0.025 });
  tone(140, 0.22, { type: 'sawtooth', gain: 0.02, delay: 0.08 });
}
