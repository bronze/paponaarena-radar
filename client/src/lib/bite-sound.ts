let audio: AudioContext | undefined;

/** Estalos da mordida: início (s), duração (s), frequência (Hz) e volume. */
const CRACKS = [
  [0, 0.05, 1500, 0.9],
  [0.035, 0.04, 2400, 0.5],
  [0.07, 0.06, 1100, 0.8],
  [0.115, 0.04, 2000, 0.4],
  [0.15, 0.09, 800, 0.5],
];

/** Som de mordida crocante, gerado na hora com ruído filtrado (sem arquivo de áudio). */
export function playBite() {
  // Sem suporte a áudio, a mordida segue sem som
  if (typeof AudioContext === "undefined") return;
  audio ??= new AudioContext();
  void audio.resume().catch(() => {});

  // Cada mordida sai um pouco mais grave ou aguda, para não soar repetida
  const pitch = 0.85 + Math.random() * 0.3;
  for (const [delay, duration, frequency, volume] of CRACKS) {
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
    }
    const source = new AudioBufferSourceNode(audio, { buffer });
    const filter = new BiquadFilterNode(audio, { type: "bandpass", frequency: frequency * pitch, Q: 0.8 });
    const gain = new GainNode(audio, { gain: volume * 0.6 });
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(audio.currentTime + delay);
  }
}
