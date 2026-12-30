import type { GameEvent } from './engine';

// Short, gesture-activated effects. Pitch sweeps distinguish fruit, wood
// and water without needing a sound file or a running background track.
export function createSounds() {
  let audio: AudioContext | undefined;

  function unlock() {
    try {
      if (!window.AudioContext) return;
      audio ??= new AudioContext();
      if (audio.state === 'suspended')
        void audio.resume().catch(() => undefined);
      return audio;
    } catch {
      // An embedded browser may disallow audio even after a touch.
    }
  }

  function pop(
    from: number,
    to: number,
    seconds: number,
    volume: number,
    shape: OscillatorType = 'sine',
    delay = 0,
  ) {
    if (audio?.state !== 'running') return;
    const t = audio.currentTime + delay;
    const voice = audio.createOscillator();
    const envelope = audio.createGain();
    voice.type = shape;
    voice.frequency.setValueAtTime(from, t);
    voice.frequency.exponentialRampToValueAtTime(to, t + seconds * 0.72);
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(volume, t + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    voice.connect(envelope).connect(audio.destination);
    voice.start(t);
    voice.stop(t + seconds);
  }

  function play(kind: GameEvent['kind'] | 'throw', combo = 0) {
    switch (kind) {
      case 'throw':
        pop(470, 145, 0.18, 0.1, 'triangle');
        break;
      case 'orange': {
        const pitch = 540 + Math.min(7, combo) * 105;
        pop(pitch * 0.59, pitch * 1.45, 0.15, 0.15);
        pop(pitch * 1.8, pitch * 1.6, 0.12, 0.04, 'sine', 0.025);
        break;
      }
      case 'wall':
      case 'stone':
        pop(320, 160, 0.11, 0.11, 'triangle');
        pop(1040, 680, 0.06, 0.035);
        break;
      case 'bumper':
        pop(210, 930, 0.23, 0.13, 'triangle');
        break;
      case 'catch':
        pop(320, 150, 0.13, 0.13, 'triangle');
        pop(560, 1250, 0.24, 0.13, 'sine', 0.07);
        break;
      case 'miss':
        pop(290, 72, 0.24, 0.1);
        pop(128, 325, 0.12, 0.04, 'sine', 0.09);
        break;
      case 'won':
        pop(686, 930, 0.42, 0.07, 'sine', 0.15);
        pop(1830, 1890, 0.64, 0.045, 'sine', 0.16);
        break;
      case 'lost':
        pop(260, 127, 0.48, 0.085, 'triangle', 0.12);
    }
  }

  return {
    unlock,
    pop,
    suspend() {
      if (audio?.state === 'running')
        void audio.suspend().catch(() => undefined);
    },
    play,
    close() {
      void audio?.close().catch(() => undefined);
      audio = undefined;
    },
  };
}
