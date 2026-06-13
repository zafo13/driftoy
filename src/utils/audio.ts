import { GameSettings } from '../types';

class GameAudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  
  // Custom audio buffers and sources
  private engineBuffer: AudioBuffer | null = null;
  private driftBuffer: AudioBuffer | null = null;
  private isLoading = false;
  private isLoaded = false;
  
  private engineSource: AudioBufferSourceNode | null = null;
  private driftSource: AudioBufferSourceNode | null = null;
  
  // Custom oscillator fallback references
  private synthEngineOsc1: OscillatorNode | null = null;
  private synthEngineOsc2: OscillatorNode | null = null;
  private synthEngineLowpass: BiquadFilterNode | null = null;
  private synthScreechOsc: OscillatorNode | null = null;

  // Main gain controllers
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  
  private isEngineRunning = false;
  private currentSpeed = 6;
  private isDrifting = false;
  private isMuted = false;

  public init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtxClass) return;

    try {
      this.ctx = new AudioCtxClass();
      
      // 0. MASTER GAIN FOR CENTRAL MUTING
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 1, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // 1. ENGINE CONTROLLERS
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.engineGain.connect(this.masterGain);

      // 2. SCREECH CONTROLLERS
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.screechGain.connect(this.masterGain);

      // Trigger lazy file loading of both MP3 sounds
      this.loadBuffers();
    } catch (e) {
      console.warn("Failed to initialize Web Audio API: ", e);
    }
  }

  private async loadBuffers() {
    if (this.isLoading || this.isLoaded || !this.ctx) return;
    this.isLoading = true;

    try {
      // Load both game sounds from the public sound asset directory
      const [engineRes, driftRes] = await Promise.all([
        fetch('/sound/engine.mp3'),
        fetch('/sound/drift.mp3')
      ]);

      if (!engineRes.ok || !driftRes.ok) {
        throw new Error("Could not fetch the mp3 files");
      }

      const [engineAb, driftAb] = await Promise.all([
        engineRes.arrayBuffer(),
        driftRes.arrayBuffer()
      ]);

      // Decode arrays into audio context buffers
      this.engineBuffer = await this.ctx.decodeAudioData(engineAb);
      this.driftBuffer = await this.ctx.decodeAudioData(driftAb);
      
      this.isLoaded = true;
      this.isLoading = false;

      // If playing state is active, spin up the loop nodes instantly
      if (this.isEngineRunning) {
        this.startEngineSource();
      }
      if (this.isDrifting) {
        this.startDriftSource();
      }
    } catch (error) {
      console.warn("Falling back to synthesized game frequencies. Loading custom buffers failed:", error);
      this.isLoading = false;
      this.isLoaded = false;
      
      // Fallback: If downloads are blocked or files missing, construct fallback oscillators
      this.setupFallbackOscillators();
    }
  }

  private setupFallbackOscillators() {
    if (!this.ctx || !this.engineGain || !this.screechGain) return;

    try {
      // Clean previous fallback oscillators if any
      this.stopFallbackOscillators();

      // Setup 2-Oscillator rich engine drone sound
      this.synthEngineOsc1 = this.ctx.createOscillator();
      this.synthEngineOsc2 = this.ctx.createOscillator();
      this.synthEngineLowpass = this.ctx.createBiquadFilter();

      this.synthEngineOsc1.type = 'sawtooth';
      this.synthEngineOsc2.type = 'triangle';

      this.synthEngineOsc1.frequency.setValueAtTime(55, this.ctx.currentTime);
      this.synthEngineOsc2.frequency.setValueAtTime(27.5, this.ctx.currentTime);

      this.synthEngineLowpass.type = 'lowpass';
      this.synthEngineLowpass.frequency.setValueAtTime(140, this.ctx.currentTime);
      this.synthEngineLowpass.Q.setValueAtTime(2.0, this.ctx.currentTime);

      this.synthEngineOsc1.connect(this.synthEngineLowpass);
      this.synthEngineOsc2.connect(this.synthEngineLowpass);
      this.synthEngineLowpass.connect(this.engineGain);

      this.synthEngineOsc1.start();
      this.synthEngineOsc2.start();

      // Setup screech oscillator
      this.synthScreechOsc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();

      this.synthScreechOsc.type = 'sawtooth';
      this.synthScreechOsc.frequency.setValueAtTime(800, this.ctx.currentTime);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, this.ctx.currentTime);
      filter.Q.setValueAtTime(4.0, this.ctx.currentTime);

      this.synthScreechOsc.connect(filter);
      filter.connect(this.screechGain);
      this.synthScreechOsc.start();
    } catch (e) {
      console.warn("Error setting up audio fallback", e);
    }
  }

  private stopFallbackOscillators() {
    if (this.synthEngineOsc1) {
      try { this.synthEngineOsc1.stop(); } catch (e) {}
      this.synthEngineOsc1.disconnect();
      this.synthEngineOsc1 = null;
    }
    if (this.synthEngineOsc2) {
      try { this.synthEngineOsc2.stop(); } catch (e) {}
      this.synthEngineOsc2.disconnect();
      this.synthEngineOsc2 = null;
    }
    if (this.synthScreechOsc) {
      try { this.synthScreechOsc.stop(); } catch (e) {}
      this.synthScreechOsc.disconnect();
      this.synthScreechOsc = null;
    }
  }

  private startEngineSource() {
    if (!this.ctx || !this.engineBuffer || !this.engineGain || this.engineSource) return;

    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.engineBuffer;
      src.loop = true;
      src.connect(this.engineGain);
      src.start(0);
      this.engineSource = src;
    } catch (e) {
      console.error("Failed to start MP3 engine loop:", e);
    }
  }

  private startDriftSource() {
    if (!this.ctx || !this.driftBuffer || !this.screechGain || this.driftSource) return;

    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.driftBuffer;
      src.loop = true;
      src.connect(this.screechGain);
      src.start(0);
      this.driftSource = src;
    } catch (e) {
      console.error("Failed to start MP3 drift loop:", e);
    }
  }

  private stopEngineSource() {
    if (this.engineSource) {
      try { this.engineSource.stop(); } catch (e) {}
      this.engineSource.disconnect();
      this.engineSource = null;
    }
  }

  private stopDriftSource() {
    if (this.driftSource) {
      try { this.driftSource.stop(); } catch (e) {}
      this.driftSource.disconnect();
      this.driftSource = null;
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(muted ? 0.0 : 1.0, now, 0.08);
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setEngineActive(active: boolean, speed = 6) {
    this.init();
    if (!this.ctx || !this.engineGain) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.isEngineRunning = active;
    this.currentSpeed = speed;

    const now = this.ctx.currentTime;
    
    if (active) {
      // Start buffer looping if loaded, or set fallback oscillators if loading failed
      if (this.isLoaded) {
        this.startEngineSource();
        this.stopFallbackOscillators(); // disable synthesized noise
      } else if (!this.isLoading && !this.isLoaded) {
        this.setupFallbackOscillators();
      }

      // Smooth volume fade-in - lower target if drifting is currently active
      const normalVol = this.isLoaded ? 0.48 : 0.32;
      const reducedVol = this.isLoaded ? 0.12 : 0.08;
      const engineVolume = this.isDrifting ? reducedVol : normalVol;
      this.engineGain.gain.setTargetAtTime(engineVolume, now, 0.12);
    } else {
      // Smooth fade-out before fully pausing
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.screechGain?.gain.setTargetAtTime(0.0, now, 0.08);
      
      // Stop the sound loops after a gentle silence timeout to prevent clicks
      setTimeout(() => {
        if (!this.isEngineRunning) {
          this.stopEngineSource();
          this.stopDriftSource();
        }
      }, 150);
    }

    this.updateAudioParameters();
  }

  public setDriftActive(drifting: boolean) {
    this.init();
    if (!this.ctx || !this.screechGain) return;

    this.isDrifting = drifting;
    const now = this.ctx.currentTime;

    if (drifting && this.isEngineRunning) {
      if (this.isLoaded) {
        this.startDriftSource();
      }
      
      // Increase drift sound volume dynamically to stand out prominently
      const targetGain = this.isLoaded ? 0.75 : 0.12;
      this.screechGain.gain.setTargetAtTime(targetGain, now, 0.03);

      // REDUCE engine volume heavily during drifts to give priority to the tires screech!
      if (this.engineGain) {
        const reducedEngineVol = this.isLoaded ? 0.12 : 0.08;
        this.engineGain.gain.setTargetAtTime(reducedEngineVol, now, 0.08);
      }
    } else {
      // Fade out tire drift sound
      this.screechGain.gain.setTargetAtTime(0.0, now, 0.12);

      // RESTORE standard engine drone sound when drift ends
      if (this.engineGain && this.isEngineRunning) {
        const normalEngineVol = this.isLoaded ? 0.48 : 0.32;
        this.engineGain.gain.setTargetAtTime(normalEngineVol, now, 0.18);
      }
    }

    this.updateFrequencies();
  }

  private updateAudioParameters() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    
    // updated speed range from 3.0 to 6.0
    const normalizedSpeed = Math.max(3.0, Math.min(this.currentSpeed, 6.0));
    const speedRatio = (normalizedSpeed - 3.0) / 3.0; // range [0, 1]
    
    // Rev multiplier spikes up during heavy drifting sliding
    const driftRevMultiplier = this.isDrifting ? 1.35 : 1.0;

    // 1. ENGINE SOUND DECORATION & MODULATION
    if (this.isLoaded && this.engineSource) {
      // Custom MP3 audio buffer looping:
      // Modulate the playback rate. Instant change with tiny smoothing constant (0.015) to avoid sound pops
      const targetPlaybackRate = (0.75 + (speedRatio * 0.45)) * driftRevMultiplier;
      this.engineSource.playbackRate.setTargetAtTime(targetPlaybackRate, now, 0.015);
    } else if (this.synthEngineOsc1 && this.synthEngineOsc2 && this.synthEngineLowpass) {
      // Synced synthesized fallbacks:
      const baseFreq = 50 + speedRatio * 32;
      const targetFreq1 = baseFreq * driftRevMultiplier;
      const targetFreq2 = (baseFreq / 2.0) * driftRevMultiplier;
      const targetLowpass = 130 + (targetFreq1 * 1.6);

      this.synthEngineOsc1.frequency.setTargetAtTime(targetFreq1, now, 0.015);
      this.synthEngineOsc2.frequency.setTargetAtTime(targetFreq2, now, 0.015);
      this.synthEngineLowpass.frequency.setTargetAtTime(targetLowpass, now, 0.015);
    }

    // 2. DRIFT SOUND DECORATION & MODULATION
    if (this.isLoaded && this.driftSource) {
      // Subtle pitch modulation during drift curves to sound realistic
      const driftPitch = 0.95 + speedRatio * 0.18 + (Math.random() * 0.05);
      this.driftSource.playbackRate.setTargetAtTime(driftPitch, now, 0.015);
    } else if (this.synthScreechOsc) {
      // Synced synthesized fallback:
      const targetFreq = 760 + speedRatio * 150 + (Math.random() * 90);
      this.synthScreechOsc.frequency.setTargetAtTime(targetFreq, now, 0.015);
    }
  }

  // Dual helper call to sync both speed-based updates
  private updateFrequencies() {
    this.updateAudioParameters();
  }

  public playCollisionSound(type: 'cone' | 'barrier') {
    this.init();
    if (!this.ctx || this.isMuted) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      const startFreq = type === 'cone' ? 380 : 200;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.35);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(type === 'cone' ? 800 : 350, now);

      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain || this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.38);
    } catch (e) {
      console.warn("Collision audio play failed:", e);
    }
  }
}

export const audioManager = new GameAudioManager();
