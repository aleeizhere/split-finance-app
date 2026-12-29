"use client";

import { useSyncExternalStore } from "react";

/** What the account cards show big: money out or in, for today or this month. */
export type CardView = {
  amount: "spent" | "received";
  period: "today" | "month";
};

const STORAGE_KEY = "card-view";
const DEFAULT: CardView = { amount: "spent", period: "month" };

let current: CardView | null = null;
const listeners = new Set<() => void>();

function read(): CardView {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<CardView> | null;
    return {
      amount: saved?.amount === "received" ? "received" : "spent",
      period: saved?.period === "today" ? "today" : "month",
    };
  } catch {
    // storage blocked or not JSON
    return DEFAULT;
  }
}

// cached: useSyncExternalStore needs the same object until something changes
const getSnapshot = () => (current ??= read());
const getServerSnapshot = () => DEFAULT;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setCardView(change: Partial<CardView>) {
  current = { ...getSnapshot(), ...change };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // still applies until the page is reloaded
  }
  listeners.forEach((listener) => listener());
}

/** Remembered on this device, and shared by all cards. */
export function useCardView() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
