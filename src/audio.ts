/** Original procedural soundtrack and effects. No external recordings or melodies. */
export type AudioScene = "lobby" | "bill" | "run" | "win" | "lose" | "result";
export type AudioMood = {
  danger: number;
  remix: boolean;
  remaining: number;
  percussion?: boolean;
  /** 0 = open karaoke inside VIP room, 1 = muffled through corridor walls */
  muffle?: number;
  /** 0..1 Saigon night rain swell approaching Tầng 1 glass EXIT */
  rain?: number;
  /** True during Tầng 2 DJ Booth Vinahouse drop */
  djDrop?: boolean;
};
type Voice = { source: AudioScheduledSourceNode; gain: GainNode };
const clamp = (v: number) =>
  Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
const noteHz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const melody = [76, 0, 79, 81, 79, 0, 74, 76, 0, 74, 71, 74, 76, 0, 0, 0];
// A two-phrase hook and answering bridge, one entry per bar.
const theme = [
  melody,
  [71, 0, 74, 76, 0, 0, 74, 0, 71, 0, 67, 0, 69, 71, 74, 0],
  [72, 0, 76, 79, 0, 0, 76, 0, 72, 0, 71, 0, 69, 67, 0, 0],
  [67, 0, 0, 0, 72, 0, 0, 0, 76, 0, 79, 0, 83, 0, 81, 0],
  [79, 0, 0, 74, 0, 0, 71, 0, 67, 0, 71, 74, 79, 0, 0, 0],
  [83, 0, 81, 79, 0, 0, 74, 0, 71, 0, 74, 0, 79, 0, 0, 0],
  [81, 0, 78, 74, 0, 0, 69, 0, 74, 0, 78, 0, 81, 0, 78, 0],
  [74, 0, 0, 0, 0, 0, 0, 0, 69, 0, 71, 0, 74, 0, 0, 0],
  melody,
  [83, 0, 0, 0, 81, 0, 79, 0, 76, 0, 74, 0, 71, 0, 0, 0],
  [72, 0, 0, 0, 0, 0, 76, 0, 79, 0, 0, 0, 76, 0, 0, 0],
  [84, 0, 83, 0, 79, 0, 76, 0, 72, 0, 0, 0, 0, 0, 0, 0],
  [71, 0, 0, 74, 0, 0, 79, 0, 83, 0, 0, 0, 0, 0, 0, 0],
  [79, 0, 74, 0, 71, 0, 74, 0, 79, 0, 81, 0, 83, 0, 0, 0],
  [81, 0, 0, 0, 78, 0, 74, 0, 69, 0, 74, 0, 78, 0, 0, 0],
  [81, 0, 78, 0, 74, 0, 0, 0, 0, 0, 0, 0, 71, 0, 74, 0],
];
const chords = [
  [52, 55, 59],
  [48, 52, 55],
  [55, 59, 62],
  [50, 54, 57],
];

export class KTVAudio {
  private context?: AudioContext;
  private music?: GainNode;
  private musicFilter?: BiquadFilterNode;
  private effects?: GainNode;
  private reverbSend?: GainNode;
  private rainGain?: GainNode;
  private rainSrc?: AudioBufferSourceNode;
  private master?: GainNode;
  private noise?: AudioBuffer;
  private timer?: ReturnType<typeof setInterval>;
  private voices = new Set<Voice>();
  private scene: AudioScene = "lobby";
  private map = 0;
  private paused = false;
  private muted = false;
  private musicVolume = 0.65;
  private effectsVolume = 0.8;
  private mood: AudioMood = { danger: 0, remix: false, remaining: 90 };
  private next = 0;
  private step = 0;
  private scheduledSteps = 0;
  private error = "";
  private disposed = false;

  get status() {
    return {
      context: this.context?.state ?? "locked",
      running:
        !!this.timer &&
        this.context?.state === "running" &&
        !this.paused &&
        !this.muted,
      scene: this.scene,
      map: this.map,
      muted: this.muted,
      paused: this.paused,
      voices: this.voices.size,
      scheduledSteps: this.scheduledSteps,
      musicVolume: this.musicVolume,
      effectsVolume: this.effectsVolume,
      danger: this.mood.danger,
      remix: this.mood.remix,
      percussion: !!this.mood.percussion,
      muffle: clamp(this.mood.muffle ?? 0),
      error: this.error,
    };
  }

  private ensureGraph() {
    if (this.context || this.disposed) return;
    this.context = new AudioContext();
    const c = this.context;
    this.music = c.createGain();
    this.musicFilter = c.createBiquadFilter();
    this.musicFilter.type = "lowpass";
    this.musicFilter.frequency.value = 4200;
    this.musicFilter.Q.value = 0.8;
    this.effects = c.createGain();
    this.master = c.createGain();
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.knee.value = 12;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.15;
    this.music.connect(this.musicFilter);
    this.musicFilter.connect(this.master);
    this.effects.connect(this.master);

    this.master.connect(limiter);
    limiter.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = this.noise.getChannelData(0);
    // Seeded white noise keeps the procedural instrument deterministic.
    let seed = 271828;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = seed / 2147483648 - 1;
    }
    // Continuous Saigon night rain bed (swells on Tầng 1 approaching the glass EXIT)
    try {
      const rSrc = c.createBufferSource();
      rSrc.buffer = this.noise;
      rSrc.loop = true;
      const rFilter = c.createBiquadFilter();
      rFilter.type = "bandpass";
      rFilter.frequency.value = 1250;
      rFilter.Q.value = 0.65;
      this.rainGain = c.createGain();
      this.rainGain.gain.value = 0.0001;
      rSrc.connect(rFilter);
      rFilter.connect(this.rainGain);
      this.rainGain.connect(this.master);
      rSrc.start();
      this.rainSrc = rSrc;
    } catch {
      /* Ignore rain bed if audio node unsupported */
    }
    // Defer stereo hallway reverb impulse response generation off the initial gesture frame
    setTimeout(() => {
      if (this.disposed || this.context !== c || this.reverbSend || !this.musicFilter || !this.effects || !this.master) {
        return;
      }
      try {
        const revLen = Math.floor(c.sampleRate * 0.42);
        const ir = c.createBuffer(2, revLen, c.sampleRate);
        let rseed = 133742;
        for (let ch = 0; ch < 2; ch++) {
          const d = ir.getChannelData(ch);
          for (let i = 0; i < revLen; i++) {
            rseed = (Math.imul(rseed, 1664525) + 1013904223) >>> 0;
            const env = Math.pow(1 - i / revLen, 2.8);
            d[i] = (rseed / 2147483648 - 1) * env * 0.45;
          }
        }
        const conv = c.createConvolver();
        conv.buffer = ir;
        this.reverbSend = c.createGain();
        this.reverbSend.gain.value = 0.16;
        this.musicFilter.connect(this.reverbSend);
        this.effects.connect(this.reverbSend);
        this.reverbSend.connect(conv);
        conv.connect(this.master);
      } catch {
        /* Convolver unavailable in headless environment */
      }
    }, 50);
    c.onstatechange = () => {
      if (c.state === "running") this.next = c.currentTime + 0.04;
    };
  }

  /** Pre-allocate the suspended AudioContext during lobby idle so the first Start click never stalls. */
  prewarm() {
    if (this.disposed || this.context) return;
    try {
      this.ensureGraph();
    } catch {
      /* Ignore until user gesture unlocks audio */
    }
  }

  async unlock() {
    if (this.disposed) return;
    try {
      this.ensureGraph();
      await this.context!.resume();
      this.error = "";
      this.levels();
      if (!this.timer) {
        this.next = this.context!.currentTime + 0.04;
        this.timer = setInterval(() => this.schedule(), 25);
      }
    } catch (error) {
      this.error = error instanceof Error ? error.message : "Audio unavailable";
    }
  }

  setScene(scene: AudioScene, map = this.map) {
    if (this.scene === scene && this.map === map) return;
    this.scene = scene;
    this.map = Math.abs(Math.floor(map)) % 5;
    this.step = 0;
    this.stopVoices();
    if (this.context) this.next = this.context.currentTime + 0.04;
    this.levels();
  }
  update(mood: AudioMood) {
    const muffle = clamp(mood.muffle ?? 0);
    const rain = clamp(mood.rain ?? 0);
    this.mood = { ...mood, danger: clamp(mood.danger), muffle, rain };
    if (this.context && this.musicFilter) {
      const hz = 4200 - muffle * 3620; // 4200 Hz open -> 580 Hz muffled through walls
      this.musicFilter.frequency.setTargetAtTime(hz, this.context.currentTime, 0.08);
    }
    if (this.context && this.rainGain) {
      const targetRain = this.paused || this.muted ? 0.0001 : Math.max(0.0001, rain * this.effectsVolume * 0.14);
      this.rainGain.gain.setTargetAtTime(targetRain, this.context.currentTime, 0.14);
    }
  }

  /** Expressive short comic vocal bark when a character speech bubble pops */
  playBark(actorId: number) {
    if (this.disposed || this.paused || this.muted || !this.context || !this.effects) return;
    const t = this.context.currentTime + 0.005;
    const isGirl = (actorId >= 3 && actorId <= 8) || actorId === 11;
    const base =
      actorId === 9 ? 175 : actorId === 10 ? 145 : isGirl ? 390 + (actorId % 3) * 35 : 230 + actorId * 24;
    this.play(base, t, 0.075, 0.09, "triangle", true, base * (isGirl ? 1.28 : 0.86));
    this.play(base * 1.18, t + 0.06, 0.065, 0.07, "sine", true, base * 0.94);
  }

  /** Spatial stereo-panned footstep for an approaching pursuer (pan in [-1, 1], gain in [0, 1]). */
  playFootstep(pan: number, volume: number) {
    if (this.disposed || this.paused || this.muted || !this.context || !this.effects) return;
    const vol = clamp(volume) * 0.28;
    if (vol < 0.01) return;
    const c = this.context;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.085);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
    if (typeof c.createStereoPanner === "function") {
      const panner = c.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), t);
      osc.connect(g);
      g.connect(panner);
      panner.connect(this.effects);
    } else {
      osc.connect(g);
      g.connect(this.effects);
    }
    osc.start(t);
    osc.stop(t + 0.11);
  }
  setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    this.stopVoices();
    if (this.context) this.next = this.context.currentTime + 0.04;
    this.levels();
  }
  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) this.stopVoices();
    this.levels();
  }
  setVolumes(music: number, effects: number) {
    this.musicVolume = clamp(music);
    this.effectsVolume = clamp(effects);
    this.levels();
  }
  private levels() {
    if (!this.context || !this.music || !this.effects || !this.master) return;
    const t = this.context.currentTime;
    for (const [gain, value] of [
      [this.music, this.musicVolume * 0.65],
      [this.effects, this.effectsVolume * 0.65],
      [this.master, this.paused || this.muted ? 0 : 0.75],
    ] as const) {
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(value, t, 0.015);
    }
  }
  private stopVoices() {
    for (const voice of this.voices) {
      try {
        voice.source.stop();
      } catch {
        /* Already ended. */
      }
      voice.source.disconnect();
      voice.gain.disconnect();
    }
    this.voices.clear();
  }
  private play(
    hz: number,
    at: number,
    duration: number,
    volume: number,
    type: OscillatorType | "noise",
    effect = false,
    endHz?: number,
  ) {
    const c = this.context;
    if (
      !c ||
      c.state !== "running" ||
      this.muted ||
      this.paused ||
      this.voices.size >= 32
    )
      return;
    const bus = effect ? this.effects : this.music;
    if (!bus) return;
    const source =
      type === "noise" ? c.createBufferSource() : c.createOscillator();
    const gain = c.createGain();
    let filter: BiquadFilterNode | undefined;
    if (source instanceof AudioBufferSourceNode) {
      source.buffer = this.noise!;
      filter = c.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = hz;
      source.connect(filter);
      filter.connect(gain);
    } else {
      source.type = type as OscillatorType;
      source.frequency.setValueAtTime(Math.max(1, hz), at);
      if (endHz)
        source.frequency.exponentialRampToValueAtTime(
          Math.max(1, endHz),
          at + duration,
        );
      source.connect(gain);
    }
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, volume),
      at + Math.min(0.008, duration / 4),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    gain.connect(bus);
    const voice = { source, gain };
    this.voices.add(voice);
    source.onended = () => {
      source.disconnect();
      filter?.disconnect();
      gain.disconnect();
      this.voices.delete(voice);
    };
    source.start(at);
    source.stop(at + duration + 0.015);
  }
  private schedule() {
    const c = this.context;
    if (!c || c.state !== "running" || this.paused) return;
    // A suspended tab must never produce a backlog of notes on return.
    if (this.next < c.currentTime - 0.1) this.next = c.currentTime + 0.025;
    const bpm =
      this.scene === "lose"
        ? 68
        : this.scene === "lobby"
          ? 96
          : this.mood.djDrop || this.mood.remix
            ? 138
            : this.map === 3
              ? 116
              : this.map === 4
                ? 132
                : 128;
    const duration = 60 / bpm / 4;
    while (this.next < c.currentTime + 0.1) {
      this.pattern(this.step++, this.next, duration);
      this.scheduledSteps++;
      this.next += duration;
    }
  }
  private pattern(step: number, at: number, unit: number) {
    if (this.scene === "bill" || this.scene === "result") return;
    if (this.scene === "win" || this.scene === "lose") {
      const victory = this.scene === "win";
      if (step >= 32) return;
      const phrase =
        step < 16
          ? melody
          : [83, 0, 81, 0, 79, 0, 74, 0, 76, 0, 0, 0, 0, 0, 0, 0];
      const n = phrase[step % 16];
      if (n) {
        this.play(
          noteHz(n - (victory ? 0 : 12)),
          at,
          unit * 3,
          0.11,
          victory ? "triangle" : "sine",
        );
        if (victory) this.play(noteHz(n - 12), at, unit * 2, 0.044, "sawtooth");
      }
      if (step % 4 === 0) {
        if (victory) this.play(160, at, 0.18, 0.24, "sine", false, 42);
        for (const note of chords[[0, 1, 3, 0][Math.floor(step / 8)]])
          this.play(noteHz(note), at, unit * 6, 0.05, "triangle");
      }
      return;
    }
    const pos = step % 16,
      bar = Math.floor(step / 16) % 16;
    const chord = chords[Math.floor(bar / 2) % 4];
    const lobby = this.scene === "lobby";
    const busy =
      !lobby &&
      (this.mood.danger > 0.5 || this.mood.remaining < 15 || this.mood.remix || !!this.mood.djDrop);
    const drum = (
      hz: number,
      len: number,
      vol: number,
      type: OscillatorType | "noise",
      end?: number,
    ) => this.play(hz, at, len, vol, type, false, end);
    if (pos % (lobby ? 8 : 4) === 0)
      drum(145, 0.17, lobby ? 0.16 : 0.33, "sine", 43);
    if (pos === 4 || pos === 12) drum(900, 0.11, lobby ? 0.055 : 0.13, "noise");
    if (pos % (busy ? 1 : 2) === 0)
      drum(6500, pos % 4 === 2 ? 0.07 : 0.025, lobby ? 0.018 : 0.035, "noise");
    if (this.map === 1 && pos % 4 === 3)
      drum(420, 0.055, 0.055, "triangle", 180);
    if (busy && bar % 4 === 3 && pos > 11) drum(1700, 0.045, 0.065, "noise");
    if (
      !lobby &&
      this.mood.remaining < 10 &&
      pos % (this.mood.remaining < 4 ? 1 : 2) === 0
    )
      drum(780, 0.06, 0.08, "noise");
    if (lobby && pos % 4 === 0)
      this.play(noteHz(chord[1] + 12), at, unit * 4, 0.04, "triangle");
    if (this.mood.percussion && !lobby) return;
    if (busy && pos % 4 === 2)
      this.play(noteHz(chord[0]), at, unit * 0.9, 0.085, "triangle");
    const bassStep = this.map === 2 ? 2 : 4;
    if (pos % bassStep === 0)
      this.play(
        noteHz(chord[0] - 12 + (pos === 10 ? 7 : 0)),
        at,
        unit * (lobby ? 3 : 1.5),
        lobby ? 0.15 : 0.23,
        "triangle",
      );
    if (pos === 0 || pos === 8)
      for (const n of chord)
        this.play(noteHz(n + 12), at, unit * (lobby ? 6 : 2.5), 0.035, "sine");
    const melodic = theme[bar][pos];
    if (melodic && (lobby ? pos % 2 === 0 : true)) {
      if (lobby)
        this.play(
          noteHz(melodic - 12),
          at,
          unit * 3.5,
          0.04,
          "sawtooth",
          false,
          noteHz(melodic - 12) * 1.006,
        );
      const shift = [0, 12, 0, -5, 7][this.map % 5];
      this.play(
        noteHz(melodic + shift + (bar >= 8 && pos > 7 ? -12 : 0)),
        at,
        unit * 1.7,
        lobby ? 0.065 : 0.085,
        this.map === 2 || this.map === 4 ? "triangle" : "sine",
      );
      if (this.map === 1 || this.map === 4 || this.mood.djDrop)
        this.play(
          noteHz(melodic + shift),
          at + unit * 0.75,
          unit,
          0.028,
          this.mood.djDrop ? "sawtooth" : "sine",
        );
    }
  }

  cue(name: string) {
    const c = this.context;
    if (!c || c.state !== "running" || this.paused || this.muted) return;
    const t = c.currentTime + 0.005;
    const p = (
      hz: number,
      delay: number,
      duration: number,
      volume = 0.17,
      type: OscillatorType | "noise" = "triangle",
      end?: number,
    ) => this.play(hz, t + delay, duration, volume, type, true, end);
    const notes: Record<string, number[]> = {
      ding: [76, 83],
      event: [64, 60, 67],
      skill: [64, 67, 71, 76],
      win: [64, 67, 71, 76, 79],
      lose: [64, 63, 60, 52],
      bill: [48, 52, 55, 59, 64, 67, 71, 76],
      select: [71, 76],
      near: [83, 88],
    };
    if (name === "bill") {
      for (let j = 0; j < 12; j++) p(1300, j * 0.092, 0.048, 0.092, "noise");
      [52, 59, 64, 67].forEach((n, i) =>
        p(noteHz(n), 0.03 * i, 0.95, 0.2, "triangle"),
      );
    } else if (notes[name]) {
      notes[name].forEach((n, i) =>
        p(
          noteHz(n),
          i * (name === "bill" ? 0.07 : 0.095),
          name === "lose" ? 0.34 : 0.2,
          name === "bill" ? 0.1 : 0.16,
        ),
      );
    } else if (name === "slipper") {
      p(280, 0, 0.075, 0.13, "square", 110);
    } else if (name === "trolley") {
      for (let i = 0; i < 4; i++) p(1500, i * 0.065, 0.04, 0.12, "noise");
    } else if (name === "feedback") {
      p(750, 0, 0.22, 0.065, "sine", 1800);
    } else if (name === "phone") {
      [0, 0.12, 0.38, 0.5].forEach((delay) => p(880, delay, 0.08, 0.1, "sine"));
    } else if (name === "cash") {
      p(2200, 0, 0.09, 0.11, "noise");
      p(1320, 0.07, 0.22, 0.14, "sine");
    } else if (name === "door_slam") {
      p(145, 0, 0.18, 0.34, "sine", 34);
      p(620, 0, 0.12, 0.22, "noise");
      p(2100, 0.03, 0.045, 0.12, "triangle", 1100); // brass latch clack
    } else if (name === "receipt_print") {
      for (let i = 0; i < 10; i++) p(2400 + (i % 2) * 350, i * 0.045, 0.028, 0.085, "noise");
      p(1650, 0.48, 0.06, 0.13, "noise"); // paper tear-off snap
    } else if (name === "door_knock") {
      [0, 0.18, 0.36].forEach((d) => {
        p(160, d, 0.09, 0.28, "sine", 58);
        p(420, d, 0.05, 0.16, "noise");
      });
    } else if (name === "radio") {
      p(2600, 0, 0.06, 0.13, "noise");
      p(1180, 0.05, 0.05, 0.12, "square");
      p(1480, 0.11, 0.06, 0.12, "square");
    } else if (name === "zap") {
      for (let i = 0; i < 5; i++) {
        p(980 + i * 260, i * 0.04, 0.06, 0.18, "sawtooth", 240);
        p(3400, i * 0.045, 0.035, 0.16, "noise");
      }
    } else if (name === "dj_drop") {
      p(220, 0, 0.28, 0.18, "sawtooth", 880);
      p(180, 0.28, 0.36, 0.34, "sine", 36);
      p(2200, 0.28, 0.18, 0.18, "noise");
    } else if (name === "bluff") {
      p(1046, 0, 0.08, 0.15, "triangle");
      p(1318, 0.08, 0.12, 0.16, "triangle");
      p(390, 0.22, 0.22, 0.11, "sawtooth", 260);
    } else if (name === "vault") {
      p(320, 0, 0.14, 0.14, "triangle", 640);
      p(1800, 0.02, 0.08, 0.08, "noise");
    } else if (name === "stair") {
      [0, 0.07, 0.14].forEach((d, i) =>
        p(420 - i * 55, d, 0.06, 0.11, "triangle"),
      );
    } else if (name === "slap") {
      p(190, 0, 0.09, 0.24, "square", 75);
      p(1200, 0, 0.07, 0.22, "noise");
    } else if (name === "glass") {
      p(2800, 0, 0.16, 0.22, "noise");
      [0, 0.03, 0.07, 0.12, 0.17].forEach((d, i) =>
        p(2100 + i * 390, d, 0.09, 0.13, "triangle", 1050 + i * 120),
      );
    } else if (name === "smoke") {
      p(950, 0, 0.36, 0.18, "noise");
      p(260, 0, 0.14, 0.14, "sine", 120);
    } else if (name === "breaker") {
      p(140, 0, 0.12, 0.28, "sawtooth", 50);
      p(1600, 0.05, 0.16, 0.16, "noise");
    } else if (name === "kick") {
      p(170, 0, 0.14, 0.34, "sine", 42);
      p(920, 0, 0.09, 0.24, "noise");
    } else if (name === "parry") {
      p(1320, 0, 0.11, 0.22, "triangle", 1980);
      p(2480, 0.03, 0.14, 0.18, "sine", 1600);
    } else if (name === "block") {
      p(520, 0, 0.08, 0.2, "square", 320);
      p(1800, 0, 0.05, 0.14, "noise");
    } else if (name === "ko" || name === "finisher") {
      p(210, 0, 0.22, 0.36, "sine", 48);
      p(1400, 0, 0.12, 0.22, "noise");
      p(880, 0.09, 0.18, 0.18, "triangle", 440);
    } else if (name === "heal") {
      p(660, 0, 0.1, 0.16, "sine", 880);
      p(880, 0.08, 0.16, 0.18, "triangle", 1180);
    } else if (name === "pickup") {
      p(540, 0, 0.06, 0.14, "triangle", 820);
    } else if (name === "hurt") {
      p(160, 0, 0.16, 0.32, "sawtooth", 68);
      p(700, 0, 0.1, 0.22, "noise");
    } else if (name === "disco_drop") {
      p(130, 0, 0.28, 0.36, "sine", 36);
      p(2600, 0.02, 0.26, 0.26, "noise");
      [0, 0.04, 0.09, 0.14].forEach((d, i) => p(1900 + i * 420, d, 0.12, 0.14, "triangle", 900));
    } else return;
    if (
      this.music &&
      ["bill", "skill", "win", "lose", "event", "phone", "dj_drop", "radio"].includes(name)
    ) {
      const gain = this.music.gain;
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(this.musicVolume * 0.2, t, 0.02);
      gain.setTargetAtTime(this.musicVolume * 0.65, t + 0.65, 0.15);
    }
  }
  dispose() {
    this.disposed = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    try {
      this.rainSrc?.stop();
      this.rainSrc?.disconnect();
    } catch {}
    this.stopVoices();
    if (this.context) {
      this.context.onstatechange = null;
      void this.context.close().catch(() => {});
    }
  }
}
