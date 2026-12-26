// A quiet pentatonic pattern with a filtered noise bed, started only on user input.
export function playRiver() {
  const context = new AudioContext();
  const volume = context.createGain();
  volume.gain.value = 0.23;
  volume.connect(context.destination);
  const wave = context.createBuffer(
    1,
    context.sampleRate * 4,
    context.sampleRate,
  );
  const samples = wave.getChannelData(0);
  for (let i = 0; i < samples.length; i++)
    samples[i] = (Math.random() - 0.5) * 0.27;
  const river = context.createBufferSource();
  river.buffer = wave;
  river.loop = true;
  const filter = context.createBiquadFilter();
  filter.frequency.value = 560;
  river.connect(filter).connect(volume);
  river.start();
  const notes = [293.66, 440, 493.88, 587.33, 440, 329.63, 293.66, 220];
  let index = 0;
  function pluck() {
    const now = context.currentTime;
    const note = context.createOscillator();
    note.frequency.value = notes[index++ % notes.length];
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 4);
    note.connect(gain).connect(volume);
    note.start(now);
    note.stop(now + 4);
  }
  pluck();
  const timer = window.setInterval(pluck, 2050);
  return () => {
    window.clearInterval(timer);
    void context.close();
  };
}
