/**
 * The AudioWorklet that taps raw samples off the mic.
 *
 * The browser hands a worklet 128 samples at a time (~2.7 ms at 48 kHz), far
 * too often to post each one to the main thread. This processor collects them
 * into frames of `frameSize` samples and posts each full frame (transferred,
 * not copied). Sending "flush" posts whatever is left, then "flushed", so the
 * last words before stop aren't lost.
 *
 * It's a string loaded through a Blob URL so it works with any bundler: a
 * worklet must be its own module and can't import anything.
 */
const PROCESSOR = "voice-frame-processor";

const source = /* js */ `
class VoiceFrameProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.frame = new Float32Array(options.processorOptions.frameSize);
    this.filled = 0;
    this.port.onmessage = (event) => {
      if (event.data !== "flush") return;
      this.post();
      this.port.postMessage("flushed");
    };
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    let offset = 0;
    while (offset < channel.length) {
      const count = Math.min(channel.length - offset, this.frame.length - this.filled);
      this.frame.set(channel.subarray(offset, offset + count), this.filled);
      this.filled += count;
      offset += count;
      if (this.filled === this.frame.length) this.post();
    }
    return true;
  }

  post() {
    if (this.filled === 0) return;
    const samples = this.frame.slice(0, this.filled);
    this.port.postMessage(samples, [samples.buffer]);
    this.filled = 0;
  }
}

registerProcessor("${PROCESSOR}", VoiceFrameProcessor);
`;

/** Registers the processor on `context` and returns a node that posts frames. */
export async function createFrameNode(context: AudioContext, frameSize: number) {
  const url = URL.createObjectURL(new Blob([source], { type: "application/javascript" }));
  try {
    await context.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  return new AudioWorkletNode(context, PROCESSOR, {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    channelCount: 1,
    channelCountMode: "explicit",
    processorOptions: { frameSize },
  });
}

/** Posts the partly filled frame and waits for it (or gives up after `timeoutMs`). */
export function flushFrameNode(node: AudioWorkletNode, timeoutMs = 200) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(done, timeoutMs);
    function done() {
      clearTimeout(timer);
      node.port.removeEventListener("message", onMessage);
      resolve();
    }
    function onMessage(event: MessageEvent) {
      if (event.data === "flushed") done();
    }
    node.port.addEventListener("message", onMessage);
    node.port.start();
    node.port.postMessage("flush");
  });
}
