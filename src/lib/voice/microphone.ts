/** Why listening couldn't start, in terms the UI can show. */
export type MicErrorKind =
  | "unsupported" // no getUserMedia: old browser, or not HTTPS/localhost
  | "denied" // the user (or a policy) blocked the mic
  | "no-device" // no microphone plugged in
  | "busy" // another app holds the mic
  | "offline" // the voice server can't be reached
  | "failed"; // anything else

export class MicError extends Error {
  constructor(
    readonly kind: MicErrorKind,
    cause?: unknown,
  ) {
    super(`Voice capture: ${kind}`, { cause });
    this.name = "MicError";
  }
}

export function canUseMicrophone() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

function kindOf(error: unknown): MicErrorKind {
  if (!(error instanceof DOMException)) return "failed";
  switch (error.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "OverconstrainedError":
      return "no-device";
    case "NotReadableError":
    case "AbortError":
      return "busy";
    default:
      return "failed";
  }
}

/**
 * Asks for the mic and returns a mono stream tuned for speech.
 * Throws a MicError the UI can map to a message.
 */
export async function openMicrophone(): Promise<MediaStream> {
  if (!canUseMicrophone()) throw new MicError("unsupported");
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (error) {
    throw new MicError(kindOf(error), error);
  }
}

export function closeMicrophone(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop());
}
