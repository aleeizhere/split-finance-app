"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motionValue, type MotionValue } from "motion/react";
import { MicError, canUseMicrophone, type MicErrorKind } from "@/lib/voice/microphone";
import type { VoiceExpense } from "./voice-card";
import { startVoiceCapture, type EndReason, type StopReason, type VoiceCapture } from "@/lib/voice/voice-capture";

export type MicStatus = "requesting" | "live" | MicErrorKind;

/** Number of frequency bands exposed for the visualiser. */
export const BAND_COUNT = 5;

// Speech sits roughly between 80 Hz and 4 kHz.
const LOW_HZ = 80;
const HIGH_HZ = 4000;
// Below this RMS it's silence, whatever the room's noise floor.
const MIN_THRESHOLD = 0.012;
// Stay "speaking" through the short gaps between words.
const HANGOVER_MS = 350;

/**
 * Runs a voice capture (`startVoiceCapture`) while `active`, and exposes:
 * - `level`: overall loudness, 0..1, smoothed (a MotionValue, so the UI
 *   animates without re-rendering React every frame),
 * - `bands`: BAND_COUNT loudness values across the speech range,
 * - `onSpeech(speaking)`: a simple energy-based voice activity detector,
 *   called whenever the user starts or stops talking,
 * - `onTranscript`, `onExpenses`, `onEnded`: see `startVoiceCapture`,
 * - `stop(reason)`: ends the recording; `onEnded` follows once the server is
 *   done. Turning `active` off drops the session instead.
 */
export function useMicrophone({
  active,
  onSpeech,
  onTranscript,
  onExpenses,
  onEnded,
}: {
  active: boolean;
  onSpeech?: (speaking: boolean) => void;
  onTranscript?: (text: string, final: boolean) => void;
  onExpenses?: (expenses: VoiceExpense[]) => void;
  onEnded?: (reason: EndReason) => void;
}) {
  const [status, setStatus] = useState<MicStatus>(() => (canUseMicrophone() ? "requesting" : "unsupported"));
  const [level] = useState(() => motionValue(0));
  const [bands] = useState<MotionValue<number>[]>(() =>
    Array.from({ length: BAND_COUNT }, () => motionValue(0)),
  );

  // latest callbacks, without restarting the mic when they change
  const onSpeechRef = useRef(onSpeech);
  const onTranscriptRef = useRef(onTranscript);
  const onExpensesRef = useRef(onExpenses);
  const onEndedRef = useRef(onEnded);
  const captureRef = useRef<VoiceCapture | null>(null);
  useEffect(() => {
    onSpeechRef.current = onSpeech;
    onTranscriptRef.current = onTranscript;
    onExpensesRef.current = onExpenses;
    onEndedRef.current = onEnded;
  }, [onSpeech, onTranscript, onExpenses, onEnded]);

  useEffect(() => {
    if (!active || !canUseMicrophone()) return;

    const abort = new AbortController();
    let frame = 0;

    void (async () => {
      let capture: VoiceCapture;
      try {
        capture = await startVoiceCapture({
          signal: abort.signal,
          onTranscript: (text, final) => onTranscriptRef.current?.(text, final),
          onExpenses: (expenses) => onExpensesRef.current?.(expenses),
          onEnded: (reason) => onEndedRef.current?.(reason),
        });
      } catch (error) {
        if (abort.signal.aborted) return;
        setStatus(error instanceof MicError ? error.kind : "failed");
        return;
      }
      // closed while the last step finished: the abort already stopped it
      if (abort.signal.aborted) return;
      captureRef.current = capture;

      const analyser = capture.context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.55;
      capture.source.connect(analyser);

      const samples = new Float32Array(analyser.fftSize);
      const spectrum = new Uint8Array(analyser.frequencyBinCount);
      const hzPerBin = capture.context.sampleRate / analyser.fftSize;
      const firstBin = Math.max(1, Math.floor(LOW_HZ / hzPerBin));
      const lastBin = Math.min(spectrum.length - 1, Math.ceil(HIGH_HZ / hzPerBin));
      const binsPerBand = Math.max(1, Math.floor((lastBin - firstBin) / BAND_COUNT));

      let noiseFloor = 0.01;
      let lastLoud = 0;
      let speaking = false;

      setStatus("live");

      const tick = () => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const rms = Math.sqrt(sum / samples.length);

        // follow the room's noise quickly down, slowly up
        noiseFloor = rms < noiseFloor ? noiseFloor * 0.9 + rms * 0.1 : noiseFloor * 0.998 + rms * 0.002;
        const now = performance.now();
        if (rms > Math.max(MIN_THRESHOLD, noiseFloor * 2.5)) lastLoud = now;
        const nowSpeaking = now - lastLoud < HANGOVER_MS;
        if (nowSpeaking !== speaking) {
          speaking = nowSpeaking;
          onSpeechRef.current?.(speaking);
        }

        const target = Math.min(1, rms * 9);
        level.set(level.get() + (target - level.get()) * 0.35);

        analyser.getByteFrequencyData(spectrum);
        bands.forEach((band, i) => {
          let total = 0;
          const start = firstBin + i * binsPerBand;
          for (let bin = start; bin < start + binsPerBand; bin++) total += spectrum[bin] ?? 0;
          const value = total / binsPerBand / 255;
          band.set(band.get() + (value - band.get()) * 0.4);
        });

        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    })();

    return () => {
      // aborting also stops a capture that already started
      abort.abort();
      captureRef.current = null;
      cancelAnimationFrame(frame);
      level.set(0);
      bands.forEach((band) => band.set(0));
      onSpeechRef.current?.(false);
    };
  }, [active, level, bands]);

  const stop = useCallback((reason: StopReason) => void captureRef.current?.stop(reason), []);

  return { status, level, bands, stop };
}
