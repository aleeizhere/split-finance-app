"use client";

import { useSyncExternalStore } from "react";

/** Chromium only, not in TypeScript's DOM types. */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    /** set by lib/install-script.ts */
    __installPrompt?: InstallPromptEvent;
  }
}

export type Platform = "ios" | "android" | "desktop";

export type InstallState = {
  platform: Platform;
  /** opened inside another app (Instagram, Facebook, ...), where installing doesn't work */
  inApp: boolean;
  /** this page is running in the installed app */
  standalone: boolean;
  /** the browser's install popup can be opened */
  canPrompt: boolean;
  /** installed just now, from this page */
  installed: boolean;
};

function detectPlatform(ua: string): Platform {
  if (/iPhone|iPad|iPod/.test(ua)) return "ios";
  // iPads say they're a Mac, but no Mac has a touch screen
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return "ios";
  return /Android/.test(ua) ? "android" : "desktop";
}

function detectInApp(ua: string, platform: Platform) {
  if (/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|Snapchat|Twitter|LinkedInApp|Pinterest|Line\//.test(ua)) {
    return true;
  }
  if (platform === "android") return /; wv\)/.test(ua);
  // real browsers on iOS all have "Safari/", bare web views don't
  return platform === "ios" && !/Safari\//.test(ua);
}

let current: InstallState | null = null;
const listeners = new Set<() => void>();

function read(): InstallState {
  const ua = navigator.userAgent;
  const platform = detectPlatform(ua);
  return {
    platform,
    inApp: detectInApp(ua, platform),
    standalone:
      matchMedia("(display-mode: standalone)").matches ||
      // iOS's own flag, older than display-mode
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    canPrompt: !!window.__installPrompt,
    installed: false,
  };
}

function update(change: Partial<InstallState>) {
  current = { ...getSnapshot(), ...change };
  listeners.forEach((listener) => listener());
}

const getSnapshot = () => (current ??= read());
const getServerSnapshot = () => null;

// the script in the layout ran first, so window.__installPrompt is already set
const onPromptReady = () => update({ canPrompt: true });
const onInstalled = () => {
  window.__installPrompt = undefined;
  update({ canPrompt: false, installed: true });
};

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    // events may have come while nothing was listening
    if (current && current.canPrompt !== !!window.__installPrompt) {
      current = { ...current, canPrompt: !!window.__installPrompt };
    }
    window.addEventListener("beforeinstallprompt", onPromptReady);
    window.addEventListener("appinstalled", onInstalled);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("beforeinstallprompt", onPromptReady);
      window.removeEventListener("appinstalled", onInstalled);
    }
  };
}

/** How this browser can install the app. Null on the server and during hydration. */
export function useInstall() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Opens the browser's install popup. Must be called from a tap. */
export async function promptInstall() {
  const event = window.__installPrompt;
  if (!event) return;
  // each event can open the popup only once
  window.__installPrompt = undefined;
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    update({ canPrompt: !!window.__installPrompt, installed: outcome === "accepted" });
  } catch {
    // the browser refused: the page falls back to the menu steps
    update({ canPrompt: false });
  }
}
