const PCM_RATE = 16_000;
/** 100 ms of audio per chunk, so 10 small messages a second. */
const CHUNK_SAMPLES = PCM_RATE / 10;

/**
 * Turns mic frames (Float32 at the device's rate) into chunks of 16 kHz, 16-bit
 * mono PCM. Each output sample is the average of the input samples it covers;
 * the position carries over between frames, so any device rate works.
 */
export function createPcmEncoder(sampleRate: number, onChunk: (chunk: ArrayBuffer) => void) {
  let chunk = new Int16Array(CHUNK_SAMPLES);
  let filled = 0;
  let sum = 0;
  let count = 0;
  let position = 0;

  /** Sends what's collected so far, even a partial chunk. */
  const flush = () => {
    if (filled === 0) return;
    onChunk(chunk.slice(0, filled).buffer);
    chunk = new Int16Array(CHUNK_SAMPLES);
    filled = 0;
  };

  const push = (samples: Float32Array) => {
    for (const sample of samples) {
      sum += sample;
      count++;
      position += PCM_RATE;
      if (position < sampleRate) continue;

      const value = Math.max(-1, Math.min(1, sum / count)) * 32767;
      // a loop only for devices slower than 16 kHz, which need samples repeated
      for (; position >= sampleRate; position -= sampleRate) {
        chunk[filled++] = value;
        if (filled === CHUNK_SAMPLES) flush();
      }
      sum = 0;
      count = 0;
    }
  };

  return { push, flush };
}
