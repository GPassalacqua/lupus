/* Percorso: G:\MieiGiochi\lupus\lupus_audio.js */
const LupusAudio = {
  ctx: null,

  sblocca() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  ottieniContesto() {
    return this.sblocca();
  },

  suonaRogoConGemiti() {
    const ctx = this.ottieniContesto();
    if (!ctx) return;
    const adesso = ctx.currentTime;

    const durataFuoco = 4.5;
    const bufferSize = Math.floor(ctx.sampleRate * durataFuoco);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const crepitio = Math.random() > 0.996 ? (Math.random() * 2 - 1) * 1.4 : (Math.random() * 2 - 1) * 0.25;
      data[i] = crepitio;
    }
    const rumore = ctx.createBufferSource();
    rumore.buffer = buffer;

    const filtro = ctx.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.setValueAtTime(380, adesso);
    filtro.Q.setValueAtTime(0.9, adesso);

    const gainFuoco = ctx.createGain();
    gainFuoco.gain.setValueAtTime(0.01, adesso);
    gainFuoco.gain.linearRampToValueAtTime(0.28, adesso + 0.4);
    gainFuoco.gain.exponentialRampToValueAtTime(0.01, adesso + durataFuoco);

    rumore.connect(filtro);
    filtro.connect(gainFuoco);
    gainFuoco.connect(ctx.destination);
    rumore.start(adesso);

    const tempiGemiti = new Array(0.5, 1.9, 3.2);
    tempiGemiti.forEach((offset, idx) => {
      const t0 = adesso + offset;
      const osc = ctx.createOscillator();
      const formante = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      const freqBase = 230 - idx * 18;
      osc.frequency.setValueAtTime(freqBase, t0);
      osc.frequency.linearRampToValueAtTime(freqBase + 25, t0 + 0.2);
      osc.frequency.exponentialRampToValueAtTime(115, t0 + 0.95);

      formante.type = "bandpass";
      formante.frequency.setValueAtTime(620, t0);
      formante.Q.setValueAtTime(3.5, t0);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.18, t0 + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 1.0);

      osc.connect(formante);
      formante.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t0);
      osc.stop(t0 + 1.05);
    });
  },

  suonaSparoCacciatore() {
    const ctx = this.ottieniContesto();
    if (!ctx) return;
    const adesso = ctx.currentTime;

    const durata = 1.1;
    const bufferSize = Math.floor(ctx.sampleRate * durata);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.14));
    }

    const sorgente = ctx.createBufferSource();
    sorgente.buffer = buffer;

    const filtro = ctx.createBiquadFilter();
    filtro.type = "lowpass";
    filtro.frequency.setValueAtTime(1800, adesso);
    filtro.frequency.exponentialRampToValueAtTime(180, adesso + 0.6);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.65, adesso);
    gain.gain.exponentialRampToValueAtTime(0.001, adesso + durata);

    sorgente.connect(filtro);
    filtro.connect(gain);
    gain.connect(ctx.destination);
    sorgente.start(adesso);
  }
};

document.addEventListener("pointerdown", () => LupusAudio.sblocca(), { once: true });
document.addEventListener("keydown", () => LupusAudio.sblocca(), { once: true });
