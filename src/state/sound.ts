/**
 * Zero-dependency Web Audio API synthesizer for subtle tactile lab feedback.
 * Safely unlocks AudioContext only on user interaction and gracefully no-ops
 * in headless/unsupported environments.
 */

let audioCtx: AudioContext | null = null
let soundEnabledState = true

export function setSoundEnabledState(enabled: boolean): void {
  soundEnabledState = enabled
}

export function getSoundEnabledState(): boolean {
  return soundEnabledState
}

function getAudioContext(): AudioContext | null {
  if (!soundEnabledState || typeof window === 'undefined') {
    return null
  }
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Ctx) {
    return null
  }
  try {
    if (!audioCtx) {
      audioCtx = new Ctx()
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume()
    }
    return audioCtx
  } catch {
    return null
  }
}

export function playClick(): void {
  const ctx = getAudioContext()
  if (!ctx) {
    return
  }
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(760, now)
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.028)

    gain.gain.setValueAtTime(0.06, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.032)
  } catch {
    // Ignore audio scheduling failures.
  }
}

export function playWireSnap(): void {
  const ctx = getAudioContext()
  if (!ctx) {
    return
  }
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(440, now)
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.065)

    gain.gain.setValueAtTime(0.07, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.08)
  } catch {
    // Ignore audio scheduling failures.
  }
}

export function playStepTick(): void {
  const ctx = getAudioContext()
  if (!ctx) {
    return
  }
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(980, now)
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.022)

    gain.gain.setValueAtTime(0.035, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.028)
  } catch {
    // Ignore audio scheduling failures.
  }
}

export function playForbiddenBuzz(): void {
  const ctx = getAudioContext()
  if (!ctx) {
    return
  }
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(160, now)
    osc.frequency.setValueAtTime(135, now + 0.06)

    gain.gain.setValueAtTime(0.045, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.14)
  } catch {
    // Ignore audio scheduling failures.
  }
}

export function playMissionCheck(): void {
  const ctx = getAudioContext()
  if (!ctx) {
    return
  }
  try {
    const now = ctx.currentTime
    const notes = [587.33, 880]
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)

      gain.gain.setValueAtTime(0.07, start)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.13)
    })
  } catch {
    // Ignore audio scheduling failures.
  }
}

export function playBurnPop(): void {
  const ctx = getAudioContext()
  if (!ctx) {
    return
  }
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(175, now)
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16)

    gain.gain.setValueAtTime(0.08, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.18)
  } catch {
    // Ignore audio scheduling failures.
  }
}

export function playStageComplete(): void {
  const ctx = getAudioContext()
  if (!ctx) {
    return
  }
  try {
    const now = ctx.currentTime
    const chord = [523.25, 659.25, 783.99, 1046.5]
    chord.forEach((freq, idx) => {
      const start = now + idx * 0.065
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, start)

      gain.gain.setValueAtTime(0.08, start)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.25)
    })
  } catch {
    // Ignore audio scheduling failures.
  }
}
