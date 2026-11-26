type MusicMode = 'normal' | 'boss' | 'star';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private musicMode: MusicMode = 'normal';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.7, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.stopMusic();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicMode(mode: MusicMode): void {
    this.musicMode = mode;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    dest?: GainNode | null,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const target = dest ?? this.sfxGain;
    if (!target) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(target);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private noiseBurst(duration: number, volume: number, highpass = 600, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;

    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;

    const gain = ctx.createGain();
    const start = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(start);
    src.stop(start + duration + 0.02);
  }

  public playUiClick(): void {
    this.tone(540, 760, 0.06, 'triangle', 0.22);
  }

  public playDialogueBlip(speaker: 'princess_buddy' | 'buddy' | 'mojo_jojo' | 'devil'): void {
    if (speaker === 'princess_buddy') {
      this.tone(740, 980, 0.08, 'sine', 0.2);
      this.tone(980, 1180, 0.09, 'triangle', 0.16, 0.06);
    } else if (speaker === 'mojo_jojo') {
      this.tone(420, 610, 0.07, 'square', 0.16);
      this.tone(590, 340, 0.08, 'square', 0.15, 0.06);
    } else if (speaker === 'devil') {
      this.tone(125, 72, 0.18, 'sawtooth', 0.26);
      this.tone(95, 58, 0.2, 'square', 0.18, 0.04);
    } else {
      this.tone(440, 560, 0.07, 'triangle', 0.2);
    }
  }

  public playJump(): void {
    this.tone(240, 580, 0.14, 'square', 0.22);
    this.tone(360, 720, 0.12, 'triangle', 0.16, 0.02);
  }

  public playDoubleJump(): void {
    this.tone(380, 880, 0.14, 'triangle', 0.24);
    this.tone(560, 1080, 0.1, 'sine', 0.18, 0.03);
  }

  public playCoin(): void {
    this.tone(987.77, 987.77, 0.07, 'square', 0.2);
    this.tone(1318.51, 1318.51, 0.22, 'square', 0.2, 0.065);
  }

  public playBlockHit(): void {
    this.tone(210, 130, 0.09, 'triangle', 0.3);
    this.noiseBurst(0.07, 0.2, 400);
  }

  public playBrickBreak(): void {
    this.noiseBurst(0.14, 0.35, 300);
    this.tone(180, 75, 0.12, 'sawtooth', 0.22);
  }

  public playPowerUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.02, 0.09, 'triangle', 0.24, idx * 0.055);
    });
  }

  public playKick(): void {
    // Punchy Kick-the-Buddy comical thwack + whoosh
    this.noiseBurst(0.09, 0.34, 700);
    this.tone(310, 95, 0.1, 'sawtooth', 0.26);
    this.tone(520, 220, 0.07, 'triangle', 0.18);
  }

  public playFireball(): void {
    this.tone(680, 240, 0.12, 'sawtooth', 0.2);
    this.noiseBurst(0.08, 0.18, 1200);
  }

  public playStomp(combo = 1): void {
    const pitchBoost = Math.min(combo - 1, 8) * 65;
    this.tone(260 + pitchBoost, 120 + pitchBoost * 0.4, 0.11, 'square', 0.25);
    this.tone(420 + pitchBoost, 620 + pitchBoost, 0.09, 'triangle', 0.22, 0.03);
    this.noiseBurst(0.06, 0.22, 500);
  }

  public playHurt(): void {
    this.tone(260, 95, 0.22, 'sawtooth', 0.32);
    this.tone(180, 70, 0.24, 'square', 0.22, 0.04);
    this.noiseBurst(0.12, 0.25, 350);
  }

  public playRespawn(): void {
    const notes = [392.0, 523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      this.tone(f, f, 0.1, 'sine', 0.25, i * 0.06);
    });
  }

  public playBossRoar(): void {
    this.tone(110, 55, 0.42, 'sawtooth', 0.34);
    this.tone(146, 68, 0.38, 'square', 0.22, 0.05);
    this.noiseBurst(0.28, 0.25, 220);
  }

  public playBossDefeat(): void {
    this.noiseBurst(0.32, 0.38, 250);
    const fanfare = [392, 493.88, 587.33, 783.99, 987.77];
    fanfare.forEach((n, i) => {
      this.tone(n, n, 0.14, 'square', 0.24, i * 0.08);
    });
  }

  public playLevelClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.1, 0.2, 0.3, 0.45, 0.56];
    const durs = [0.09, 0.09, 0.09, 0.13, 0.09, 0.35];
    notes.forEach((f, i) => {
      this.tone(f, f, durs[i], 'square', 0.22, times[i]);
      this.tone(f * 0.5, f * 0.5, durs[i], 'triangle', 0.18, times[i]);
    });
  }

  public playGameOver(): void {
    const notes = [392, 369.99, 349.23, 329.63, 261.63];
    notes.forEach((f, i) => {
      this.tone(f, f * 0.94, i === 4 ? 0.48 : 0.18, 'sawtooth', 0.22, i * 0.18);
    });
  }

  public playVictory(): void {
    const melody = [
      523.25, 523.25, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5, 1318.51,
    ];
    const offsets = [0, 0.12, 0.24, 0.38, 0.52, 0.68, 0.82, 0.98, 1.2];
    melody.forEach((f, i) => {
      const dur = i >= 7 ? 0.38 : 0.11;
      this.tone(f, f, dur, 'square', 0.22, offsets[i]);
      this.tone(f * 0.5, f * 0.5, dur, 'triangle', 0.2, offsets[i]);
    });
  }

  public startMusic(): void {
    if (!this.musicEnabled) return;
    this.ensureContext();
    if (this.musicTimer !== null) return;

    const normalLead = [
      659, 659, 0, 659, 0, 523, 659, 0, 784, 0, 0, 0, 392, 0, 0, 0,
      523, 0, 0, 392, 0, 0, 330, 0, 0, 440, 0, 494, 0, 466, 440, 0,
    ];
    const normalBass = [
      196, 0, 262, 0, 196, 0, 262, 0, 247, 0, 196, 0, 147, 0, 196, 0,
      131, 0, 196, 0, 165, 0, 196, 0, 220, 0, 247, 0, 220, 0, 175, 0,
    ];

    const bossLead = [
      220, 220, 262, 220, 294, 220, 330, 294,
      220, 220, 262, 220, 349, 330, 294, 262,
    ];
    const bossBass = [
      110, 110, 110, 131, 110, 110, 147, 131,
      98, 98, 98, 110, 117, 110, 98, 87,
    ];

    const starLead = [
      523, 659, 784, 1046, 784, 1046, 587, 740,
      880, 1175, 880, 1175, 659, 784, 988, 1318,
    ];

    const tickMusic = () => {
      if (!this.musicEnabled || this.muted || !this.ctx || !this.musicGain) return;
      const idx = this.stepIndex++;
      if (this.musicMode === 'star') {
        const f = starLead[idx % starLead.length];
        this.tone(f, f, 0.09, 'square', 0.24, 0, this.musicGain);
        this.tone(f * 0.5, f * 0.5, 0.09, 'triangle', 0.2, 0, this.musicGain);
      } else if (this.musicMode === 'boss') {
        const l = bossLead[idx % bossLead.length];
        const b = bossBass[idx % bossBass.length];
        this.tone(l, l, 0.13, 'sawtooth', 0.18, 0, this.musicGain);
        this.tone(b, b, 0.14, 'square', 0.2, 0, this.musicGain);
      } else {
        const l = normalLead[idx % normalLead.length];
        const b = normalBass[idx % normalBass.length];
        if (l > 0) this.tone(l, l, 0.12, 'triangle', 0.22, 0, this.musicGain);
        if (b > 0) this.tone(b, b, 0.14, 'sine', 0.22, 0, this.musicGain);
      }
    };

    this.musicTimer = window.setInterval(tickMusic, 145);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
