import { createSounds } from '../sound';
import type { WorldEvent } from './world';

// Let the end of the recording die away under the beginning of the next
// bar. A loop source keeps its playhead across pause, mute and tab changes.
function seam(track: AudioBuffer) {
  const overlap = Math.round(track.sampleRate * 1.28);
  if (track.length < overlap * 2) return 0;
  for (let channel = 0; channel < track.numberOfChannels; channel++) {
    const data = track.getChannelData(channel);
    for (let i = 0; i < overlap; i++) {
      const end = data.length - overlap + i;
      const t = (i / overlap) * Math.PI * 0.5;
      data[end] = Math.cos(t) * data[end] + Math.sin(t) * data[i];
    }
  }
  return overlap / track.sampleRate;
}

export function createAudio() {
  const effects = createSounds();
  const controller = new AbortController();
  let started = false;
  let engine: AudioContext | undefined;
  let track: AudioBufferSourceNode | undefined;
  async function music(audio: AudioContext) {
    const file = await fetch('/game/ascent/home.m4a', {
      signal: controller.signal,
    });
    if (!file.ok) return;
    const buffer = await audio.decodeAudioData(await file.arrayBuffer());
    if (controller.signal.aborted) return;
    track = audio.createBufferSource();
    const gain = audio.createGain();
    track.buffer = buffer;
    track.loopStart = seam(buffer);
    track.loop = true;
    track.connect(gain).connect(audio.destination);
    gain.gain.setValueAtTime(0, audio.currentTime);
    gain.gain.linearRampToValueAtTime(0.33, audio.currentTime + 1.3);
    track.start();
  }
  function rush() {
    if (engine?.state !== 'running') return;
    const t = engine.currentTime;
    const source = engine.createBufferSource();
    const noise = engine.createBuffer(
      1,
      Math.round(engine.sampleRate * 0.68),
      engine.sampleRate,
    );
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    source.buffer = noise;
    const wind = engine.createBiquadFilter();
    wind.type = 'bandpass';
    wind.Q.value = 1.25;
    wind.frequency.setValueAtTime(280, t);
    wind.frequency.exponentialRampToValueAtTime(1950, t + 0.32);
    wind.frequency.exponentialRampToValueAtTime(90, t + 0.66);
    const gain = engine.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
    source.connect(wind).connect(gain).connect(engine.destination);
    source.start();
  }

  function play({ kind }: WorldEvent) {
    switch (kind) {
      case 'jump':
        effects.pop(249, 615, 0.18, 0.061);
        break;
      case 'charged':
        effects.pop(705, 1350, 0.15, 0.041);
        break;
      case 'sling':
        effects.pop(136, 936, 0.26, 0.08, 'triangle');
        effects.pop(1280, 560, 0.12, 0.034, 'sine', 0.045);
        break;
      case 'double':
        effects.pop(465, 1120, 0.22, 0.062);
        break;
      case 'dash':
        effects.pop(1220, 270, 0.14, 0.055);
        break;
      case 'burst':
        effects.pop(310, 1480, 0.42, 0.077);
        break;
      case 'land':
        effects.pop(116, 48, 0.12, 0.085, 'triangle');
        break;
      case 'bell':
      case 'collect':
        effects.pop(710, 2130, 0.45, 0.082);
        effects.pop(1380, 3120, 0.54, 0.051, 'sine', 0.14);
        break;
      case 'heal':
      case 'breath':
        effects.pop(625, 1470, 0.23, 0.057);
        break;
      case 'kick':
      case 'rush':
      case 'throw':
        effects.pop(155, 760, 0.21, 0.063, 'triangle');
        break;
      case 'fire':
        effects.pop(830, 244, 0.12, 0.029);
        break;
      case 'focus':
        effects.pop(1470, 521, 0.28, 0.04);
        break;
      case 'warn':
        effects.pop(135, 209, 0.31, 0.041, 'triangle');
        break;
      case 'spit':
      case 'shield':
        effects.pop(390, 117, 0.23, 0.063, 'triangle');
        break;
      case 'draw':
        effects.pop(424, 1265, 0.36, 0.048);
        break;
      case 'reflect':
      case 'strike':
        effects.pop(462, 1803, 0.23, 0.067, 'triangle');
        break;
      case 'kill':
      case 'pulse':
      case 'slam':
      case 'hit':
        effects.pop(196, 49, 0.28, 0.106, 'triangle');
        break;
      case 'splash':
        effects.pop(183, 649, 0.21, 0.052);
        effects.pop(417, 1210, 0.14, 0.029, 'sine', 0.078);
        break;
      case 'escape':
      case 'vent':
        rush();
        break;
      case 'fall':
        effects.pop(342, 78, 0.32, 0.067);
        break;
      case 'respawn':
        effects.pop(245, 700, 0.28, 0.065);
        break;
      case 'break':
      case 'win':
        rush();
        effects.pop(147, 58, 0.64, 0.154);
        effects.pop(1260, 2150, 1.22, 0.036, 'sine', 0.18);
        break;
    }
  }

  return {
    play,
    unlock() {
      engine = effects.unlock();
      if (!started && engine) {
        started = true;
        void music(engine).catch(() => {
          /* The effects work without a media decoder. */
        });
      }
    },
    pause: effects.suspend,
    close() {
      controller.abort();
      track?.stop();
      effects.close();
    },
  };
}
