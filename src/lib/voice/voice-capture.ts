import { io, type Socket } from "socket.io-client";
import { api, getAccessToken } from "@/lib/api";
import { createFrameNode, flushFrameNode } from "./frame-worklet";
import type { VoiceExpense } from "@/components/home/voice/voice-card";
import { MicError, closeMicrophone, openMicrophone } from "./microphone";
import { createPcmEncoder } from "./pcm";

// Next's rewrites don't carry WebSockets, so this is the one direct call to the server.
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:3000";
const FRAME_MS = 20;
const END_TIMEOUT_MS = 15_000;

export type StopReason = "user" | "silence" | "max_duration";
/** Why the session is over: why the app stopped it, or what the server ran into. */
export type EndReason = StopReason | "irrelevant" | "error" | "offline";

export type VoiceCapture = {
  /** The graph's context and mic node, for meters and visualisers to tap. */
  context: AudioContext;
  source: MediaStreamAudioSourceNode;
  /** Sends the last bit of audio and releases the mic. `onEnded` follows. */
  stop: (reason: StopReason) => Promise<void>;
};

/** Opens the voice socket. An expired access token is refreshed once. */
async function connectSocket(): Promise<Socket> {
  const socket = io(`${SOCKET_URL}/voice`, {
    transports: ["websocket"],
    autoConnect: false,
    // a dropped connection ends the server's session, so there's nothing to resume
    reconnection: false,
    timeout: 5000,
    auth: (send) => send({ token: getAccessToken() }),
  });
  const connect = () =>
    new Promise<void>((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("connect_error", reject);
      socket.connect();
    });

  try {
    await connect().catch(async (error: Error) => {
      if (error.message !== "Unauthorized") throw error;
      // any signed-in request goes through api()'s single-flight refresh
      await api("/auth/me");
      await connect();
    });
    return socket;
  } catch (error) {
    socket.disconnect();
    throw new MicError("offline", error);
  }
}

/**
 * The front-end half of the voice pipeline, all in one place:
 *
 *   1. mic      openMicrophone()                    mono MediaStream
 *   2. socket   connectSocket()                     signed in to the Nest gateway
 *   3. frames   AudioWorklet                        Float32, 20 ms, device rate
 *   4. format   createPcmEncoder()                  16 kHz Int16 PCM, 100 ms chunks
 *   5. send     socket.emit("audio.chunk", chunk)
 *
 * The text and the expenses come back on the same socket, until `onEnded`.
 *
 * Throws a MicError if the mic or the socket can't be opened, or the signal's
 * reason if it aborts first. Aborting later drops the session, without `onEnded`.
 */
export async function startVoiceCapture({
  signal,
  onTranscript,
  onExpenses,
  onEnded,
}: {
  signal: AbortSignal;
  /** A sentence so far; it keeps changing until it arrives with `final`. */
  onTranscript: (text: string, final: boolean) => void;
  /** Every expense and income so far; each call replaces the one before. */
  onExpenses: (expenses: VoiceExpense[]) => void;
  /** Called once, after the last expenses. */
  onEnded: (reason: EndReason) => void;
}): Promise<VoiceCapture> {
  // undone if a later step fails
  const opened: (() => void)[] = [];

  try {
    // 1. mic
    const stream = await openMicrophone();
    opened.push(() => closeMicrophone(stream));
    signal.throwIfAborted();

    // 2. socket
    const socket = await connectSocket();
    opened.push(() => socket.disconnect());
    signal.throwIfAborted();

    // 3. frames
    const context = new AudioContext();
    opened.push(() => void context.close());
    // iOS starts contexts suspended
    void context.resume();
    const source = context.createMediaStreamSource(stream);
    const frames = await createFrameNode(context, Math.round((context.sampleRate * FRAME_MS) / 1000));
    signal.throwIfAborted();

    // 4. format → 5. send
    const encoder = createPcmEncoder(context.sampleRate, (chunk) => socket.emit("audio.chunk", chunk));
    frames.port.onmessage = (event: MessageEvent) => {
      if (event.data instanceof Float32Array) encoder.push(event.data);
    };

    socket.on("transcript.partial", ({ text }: { text: string }) => onTranscript(text, false));
    socket.on("transcript.final", ({ text }: { text: string }) => onTranscript(text, true));
    socket.on("transactions", onExpenses);
    socket.emit("session.start");

    // A worklet only runs while connected to the output, so route it there muted.
    const mute = context.createGain();
    mute.gain.value = 0;
    source.connect(frames).connect(mute).connect(context.destination);

    let released: Promise<void> | undefined;
    const releaseMic = () =>
      (released ??= (async () => {
        source.disconnect();
        await flushFrameNode(frames);
        encoder.flush();
        closeMicrophone(stream);
        await context.close();
      })());

    let ended = false;
    const finish = (reason: EndReason) => {
      if (ended) return;
      ended = true;
      void releaseMic();
      socket.disconnect();
      if (!signal.aborted) onEnded(reason);
    };
    socket.on("session.ended", ({ reason }: { reason: EndReason }) => finish(reason));
    socket.on("disconnect", () => finish("offline"));
    signal.addEventListener("abort", () => finish("user"), { once: true });

    const stop = async (reason: StopReason) => {
      await releaseMic();
      socket.emit("session.stop", { reason });
      // the last sentence is still being read, so the server ends the session
      setTimeout(() => finish("offline"), END_TIMEOUT_MS);
    };

    return { context, source, stop };
  } catch (error) {
    opened.forEach((close) => close());
    throw error;
  }
}
