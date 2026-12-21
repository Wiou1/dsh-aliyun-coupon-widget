// A tiny locally synthesized completion chime for the native DSH-go bridge.
// Pure PCM/WAV bytes: no file, network, evaluation or native codegen involved.

const SAMPLE_RATE = 44100
const NOTES = [
  // frequency Hz, start seconds, duration seconds, peak gain
  [659.25, 0.00, 0.20, 0.30],
  [783.99, 0.095, 0.24, 0.27],
  [1046.50, 0.19, 0.40, 0.24],
]
const TOTAL_SECONDS = 0.68

function buildWav() {
  const frames = Math.floor(SAMPLE_RATE * TOTAL_SECONDS)
  const samples = new Float64Array(frames)
  for (const [frequency, start, duration, peak] of NOTES) {
    const first = Math.floor(start * SAMPLE_RATE)
    const length = Math.floor(duration * SAMPLE_RATE)
    for (let i = 0; i < length && first + i < frames; i++) {
      const t = i / SAMPLE_RATE
      // Quick 22 ms rise, exponential ring-down; each note is a pure sine.
      const attack = Math.min(1, t / 0.022)
      const envelope = attack * Math.exp(-t / (duration * 0.38))
      samples[first + i] += Math.sin(2 * Math.PI * frequency * t) * peak * envelope
    }
  }
  const dataBytes = frames * 2
  const wav = Buffer.alloc(44 + dataBytes)
  wav.write('RIFF', 0, 'ascii')
  wav.writeUInt32LE(36 + dataBytes, 4)
  wav.write('WAVE', 8, 'ascii')
  wav.write('fmt ', 12, 'ascii')
  wav.writeUInt32LE(16, 16) // PCM fmt chunk size
  wav.writeUInt16LE(1, 20) // linear PCM
  wav.writeUInt16LE(1, 22) // mono
  wav.writeUInt32LE(SAMPLE_RATE, 24)
  wav.writeUInt32LE(SAMPLE_RATE * 2, 28) // byte rate
  wav.writeUInt16LE(2, 32) // block align
  wav.writeUInt16LE(16, 34) // bits per sample
  wav.write('data', 36, 'ascii')
  wav.writeUInt32LE(dataBytes, 40)
  for (let i = 0; i < frames; i++) {
    // Soft fade-out at the very end plus gentle saturation to stay below FS.
    const tail = Math.min(1, (frames - i) / (SAMPLE_RATE * 0.035))
    const value = Math.tanh(samples[i] * tail)
    wav.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(value * 32767))), 44 + i * 2)
  }
  return wav
}

let cached = null

/** The same gentle C6–G6–C7 chime as the Web Audio widget, encoded as WAV. */
export function nativeChimeWav() {
  if (!cached) cached = buildWav()
  return cached
}

export const NATIVE_CHIME_MIME = 'audio/wav'
