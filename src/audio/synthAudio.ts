/**
 * Offline zero-asset Web Audio synthesizer for subtle tactile feedback.
 * Stays muted unless player enables audio in Settings or taps audio toggle.
 */
class SynthAudio {
  private ctx: AudioContext | null = null;
  private enabled = false;

  setEnabled(val: boolean): void {
    this.enabled = val;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  playTone(freq: number, durationMs: number, type: OscillatorType = 'triangle', gainVal = 0.08): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  }

  playSuccess(): void {
    this.playTone(523.25, 110, 'triangle', 0.08);
    setTimeout(() => this.playTone(659.25, 140, 'triangle', 0.08), 80);
    setTimeout(() => this.playTone(783.99, 200, 'triangle', 0.07), 160);
  }

  playWarn(): void {
    this.playTone(260, 140, 'sine', 0.06);
    setTimeout(() => this.playTone(220, 180, 'sine', 0.05), 110);
  }

  playClick(): void {
    this.playTone(440, 45, 'sine', 0.04);
  }
}

export const synthAudio = new SynthAudio();
