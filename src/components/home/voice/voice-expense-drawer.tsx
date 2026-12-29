"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Drawer as DrawerPrimitive } from "vaul";
import {
  AnimatePresence,
  motion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { MicOffIcon, SendIcon, SquareIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/form-errors";
import { formatMoney, titleCase } from "@/lib/format";
import { useCategories, useCreateExpenses } from "@/lib/queries";
import type { Account } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { MicErrorKind } from "@/lib/voice/microphone";
import type { EndReason, StopReason } from "@/lib/voice/voice-capture";
import { ExpenseCard } from "./expense-card";
import { ExpenseEditor } from "./expense-editor";
import { useMicrophone } from "./use-microphone";
import { lockCard, missingFields, type VoiceCard, type VoiceExpense } from "./voice-card";

/** End the session after this much silence once the user has spoken. */
const SILENCE_MS = 3000;
/** Hard cap on a session, to bound speech-to-text cost. */
const MAX_SESSION_MS = 30_000;

const endReasonText: Record<EndReason, string> = {
  silence: "Stopped after 3 seconds of silence",
  user: "Stopped",
  max_duration: "Stopped at the 30 second limit",
  irrelevant: "Stopped, that didn’t sound like money spent or received",
  error: "Something went wrong, so check nothing is missing",
  offline: "Lost the connection, so check nothing is missing",
};

/** Record expenses and income by voice, review the cards, submit. */
export function VoiceExpenseDrawer({
  account,
  open,
  onOpenChange,
}: {
  account: Account | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  // a fresh session each time the sheet opens (but not while it animates closed)
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  const [reviewing, setReviewing] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setSession((n) => n + 1);
      setReviewing(false);
    }
  }

  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    // once there are cards to review, a stray swipe mustn't throw them away
    <Drawer open={open} onOpenChange={onOpenChange} dismissible={!reviewing}>
      <DrawerContent className="data-[vaul-drawer-direction=bottom]:h-[94dvh] data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
        {account && (
          <Session
            key={`${account.id}-${session}`}
            account={account}
            open={open}
            onReviewing={setReviewing}
            onClose={close}
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}

function Session({
  account,
  open,
  onReviewing,
  onClose,
}: {
  account: Account;
  /** false while the sheet animates closed: the mic stops right away */
  open: boolean;
  onReviewing: (reviewing: boolean) => void;
  onClose: () => void;
}) {
  const categories = useCategories();
  const create = useCreateExpenses();
  const [phase, setPhase] = useState<"listening" | "finishing" | "review">("listening");
  const [endReason, setEndReason] = useState<EndReason | null>(null);
  const [cards, setCards] = useState<VoiceCard[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  // finished sentences, plus the one still being spoken
  const [transcript, setTranscript] = useState({ final: "", partial: "" });

  // editing: the card, and whether we're in the submit flow (missing fields only)
  const [editing, setEditing] = useState<{ id: string; onlyMissing: boolean } | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const listening = phase === "listening";

  const speakingRef = useRef(false);
  const lastVoiceRef = useRef(0);
  const cardsRef = useRef<VoiceCard[]>([]);

  const onSpeech = useCallback((isSpeaking: boolean) => {
    speakingRef.current = isSpeaking;
    lastVoiceRef.current = performance.now();
    setSpeaking(isSpeaking);
  }, []);

  const onTranscript = useCallback((text: string, final: boolean) => {
    setTranscript((prev) =>
      final ? { final: `${prev.final} ${text}`, partial: "" } : { ...prev, partial: text },
    );
  }, []);

  const showCards = useCallback((next: VoiceCard[]) => {
    cardsRef.current = next;
    setCards(next);
  }, []);

  // the newest entry may still be mid-sentence, so it stays a draft
  const onExpenses = useCallback(
    (expenses: VoiceExpense[]) =>
      showCards(
        expenses.map((e, i) => (i === expenses.length - 1 ? { ...e, status: "draft" } : lockCard(e))),
      ),
    [showCards],
  );

  const onEnded = useCallback(
    (reason: EndReason) => {
      if (cardsRef.current.length === 0) {
        toast(
          reason === "offline" || reason === "error"
            ? "Something went wrong. Tap the mic to try again."
            : "Didn’t catch any expense or income. Tap the mic to try again.",
        );
        onClose();
        return;
      }
      showCards(cardsRef.current.map(lockCard));
      setEndReason(reason);
      setPhase("review");
    },
    [showCards, onClose],
  );

  const mic = useMicrophone({
    active: phase !== "review" && open,
    onSpeech,
    onTranscript,
    onExpenses,
    onEnded,
  });
  const stopMic = mic.stop;

  /** Stops recording; the last sentence is still being read, then `onEnded`. */
  const stop = useCallback(
    (reason: StopReason) => {
      setPhase("finishing");
      stopMic(reason);
    },
    [stopMic],
  );

  useEffect(() => {
    onReviewing(phase === "review");
  }, [phase, onReviewing]);

  // The session clock: silence detection and the 30 s cap.
  useEffect(() => {
    if (!listening || !open || mic.status !== "live") return;

    const startedAt = performance.now();
    let spoke = false;

    const timer = setInterval(() => {
      const now = performance.now();
      setElapsed(now - startedAt);
      spoke ||= speakingRef.current;

      if (now - startedAt >= MAX_SESSION_MS) stop("max_duration");
      else if (spoke && !speakingRef.current && now - lastVoiceRef.current >= SILENCE_MS) stop("silence");
    }, 100);

    return () => clearInterval(timer);
  }, [listening, open, mic.status, stop]);

  // ---- review -----------------------------------------------------------------

  const openEditor = (id: string, onlyMissing: boolean) => {
    setEditing({ id, onlyMissing });
    setEditOpen(true);
  };

  /** Submit: ask for each incomplete card's missing fields first, then save the list. */
  const submit = async (list: VoiceCard[]) => {
    const next = list.find((c) => missingFields(c).length > 0);
    if (next) {
      openEditor(next.tempId, true);
      return;
    }
    try {
      await create.mutateAsync({
        accountId: account.id,
        expenses: list.map((card) => ({
          type: card.type,
          amount: card.amount!, // missingFields above made sure it's there
          description: card.description,
          time: card.datetime,
          categoryId: card.categoryId ?? undefined,
          newCategoryName: card.newCategoryName ?? undefined,
        })),
      });
      toast.success(savedText(list, account));
      onClose();
    } catch (error) {
      // the cards stay, so the user can fix them and submit again
      toast.error(errorMessage(error));
    }
  };

  const save = (updated: VoiceCard) => {
    const list = cards.map((c) => (c.tempId === updated.tempId ? updated : c));
    setCards(list);
    setEditOpen(false);
    if (editing?.onlyMissing) submit(list);
  };

  const remove = (id: string) => {
    const list = cards.filter((c) => c.tempId !== id);
    setEditOpen(false);
    if (list.length === 0) {
      toast("Nothing left to save.");
      onClose();
      return;
    }
    setCards(list);
  };

  const editingCard = editing ? cards.find((c) => c.tempId === editing.id) : undefined;
  const incomplete = cards.filter((c) => c.status === "incomplete").length;

  // ---- render -----------------------------------------------------------------

  if (mic.status !== "requesting" && mic.status !== "live") {
    return <MicProblem kind={mic.status} onClose={onClose} />;
  }

  const heard = lastWords(`${transcript.final} ${transcript.partial}`);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DrawerHeader className="flex-row items-start justify-between gap-3 px-6 pt-3 pb-2 text-left!">
        <div className="min-w-0">
          <DrawerTitle className="flex items-center gap-2">
            {listening ? "Listening" : phase === "finishing" ? "One moment" : "Review"}
            {listening && (
              <motion.span
                aria-hidden
                className="size-2.5 rounded-full bg-destructive"
                animate={{ opacity: speaking ? 1 : [1, 0.3, 1] }}
                transition={speaking ? { duration: 0.2 } : { duration: 1.4, repeat: Infinity }}
              />
            )}
          </DrawerTitle>
          <DrawerDescription className="truncate">
            {phase !== "review"
              ? `To ${titleCase(account.accountName)}`
              : `${endReason ? `${endReasonText[endReason]} · ` : ""}tap a card to edit`}
          </DrawerDescription>
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-1">
          {listening && (
            <span className="text-sm font-medium text-muted-foreground tabular-nums">
              0:{String(Math.floor(elapsed / 1000)).padStart(2, "0")}
              <span className="opacity-50"> / 0:30</span>
            </span>
          )}
          <CloseButton
            confirm={phase === "review" && confirmDiscard}
            disabled={create.isPending}
            onClick={() => {
              if (phase !== "review" || confirmDiscard) onClose();
              else setConfirmDiscard(true);
            }}
            onCancel={() => setConfirmDiscard(false)}
          />
        </div>
      </DrawerHeader>

      {/* the cards */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pt-2 pb-4">
        <AnimatePresence initial={false} mode="popLayout">
          {cards.map((card) => (
            <ExpenseCard
              key={card.tempId}
              card={card}
              categories={categories.data}
              currency={account.currency}
              onEdit={phase !== "review" || create.isPending ? undefined : () => openEditor(card.tempId, false)}
            />
          ))}
        </AnimatePresence>
        {listening && cards.length === 0 && <EmptyHint ready={mic.status === "live"} />}
      </div>

      {/* bottom: the live mic while listening, submit once done */}
      <AnimatePresence mode="wait" initial={false}>
        {phase !== "review" ? (
          <motion.div
            key="mic"
            exit={{ opacity: 0, y: 40 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className="flex flex-col items-center gap-4 border-t border-border/60 px-6 pt-5 pb-6"
          >
            <p
              aria-live="polite"
              className={cn(
                "line-clamp-2 min-h-[2.75rem] max-w-80 text-center text-[0.95rem] leading-snug",
                heard ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {heard ? `“${heard}”` : mic.status === "live" ? "Go ahead, I’m listening…" : "Starting the mic…"}
            </p>
            <VoiceOrb
              level={mic.level}
              bands={mic.bands}
              speaking={speaking}
              progress={Math.min(1, elapsed / MAX_SESSION_MS)}
            />
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => stop("user")}
              disabled={!listening || mic.status !== "live"}
              className="flex h-11 items-center gap-2 rounded-full bg-secondary px-5 font-hand text-2xl [-webkit-text-stroke:0.5px_currentColor] disabled:opacity-50"
            >
              <SquareIcon className="size-3.5 fill-current" />
              I’m done
            </motion.button>
          </motion.div>
        ) : (
          <motion.div
            key="submit"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="flex flex-col gap-2 px-6 pt-3 pb-5"
          >
            {incomplete > 0 && (
              <p className="text-center text-xs text-muted-foreground">
                {incomplete === 1 ? "1 card needs" : `${incomplete} cards need`} a detail. You’ll be asked on submit.
              </p>
            )}
            <Button size="xl" onClick={() => submit(cards)} disabled={create.isPending}>
              {create.isPending ? <Spinner /> : <SendIcon />}
              Submit {countLabel(cards)}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <DrawerPrimitive.NestedRoot open={editOpen} onOpenChange={setEditOpen}>
        <DrawerContent>
          {editing && editingCard && (
            <ExpenseEditor
              key={`${editing.id}-${editing.onlyMissing}`}
              card={editingCard}
              categories={categories.data}
              currency={account.currency}
              onlyMissing={editing.onlyMissing}
              onSave={save}
              onDelete={() => remove(editing.id)}
            />
          )}
        </DrawerContent>
      </DrawerPrimitive.NestedRoot>
    </div>
  );
}

/** "2 expenses", "1 income", or "3 entries" for a mix. */
function countLabel(cards: VoiceCard[]) {
  const income = cards.filter((c) => c.type === "CREDIT").length;
  if (income === cards.length) return `${income} income`;
  if (income > 0) return `${cards.length} entries`;
  return `${cards.length} ${cards.length === 1 ? "expense" : "expenses"}`;
}

/** e.g. "Rs 450.00 spent from Main", "Rs 3,400.00 added to Main", or both totals for a mix. */
function savedText(cards: VoiceCard[], account: Account) {
  const total = (type: VoiceCard["type"]) =>
    cards.reduce((sum, card) => (card.type === type ? sum + card.amount! : sum), 0);
  const spent = total("DEBIT");
  const received = total("CREDIT");
  const name = titleCase(account.accountName);
  if (!received) return `${formatMoney(spent, account.currency)} spent from ${name}`;
  if (!spent) return `${formatMoney(received, account.currency)} added to ${name}`;
  return `${formatMoney(spent, account.currency)} spent, ${formatMoney(received, account.currency)} received in ${name}`;
}

/** The newest words, about two lines, so the line follows the speaker. */
function lastWords(text: string, count = 14) {
  const words = text.trim().split(/\s+/);
  return words.length > count ? `… ${words.slice(-count).join(" ")}` : words.join(" ");
}

function EmptyHint({ ready }: { ready: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="m-auto flex max-w-72 flex-col items-center gap-2 text-center"
    >
      <p className="font-hand text-3xl">{ready ? "Say what you spent or got" : "One moment"}</p>
      <p className="text-sm text-muted-foreground">
        One or many, in Urdu or English. e.g. “KFC se burger lelia, 1340 ka bill bana, phir dost se 3400
        receive hue”
      </p>
    </motion.div>
  );
}

function CloseButton({
  confirm,
  disabled,
  onClick,
  onCancel,
}: {
  confirm: boolean;
  disabled: boolean;
  onClick: () => void;
  onCancel: () => void;
}) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {confirm ? (
        <motion.div
          key="confirm"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          className="flex items-center gap-1"
        >
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-full px-3 text-sm font-medium text-muted-foreground"
          >
            Keep
          </button>
          <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="h-9 rounded-full bg-destructive/10 px-3 text-sm font-semibold text-destructive disabled:opacity-50"
          >
            Discard all
          </button>
        </motion.div>
      ) : (
        <motion.button
          key="close"
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={onClick}
          disabled={disabled}
          aria-label="Close"
          className="grid size-9 place-items-center rounded-full bg-muted text-muted-foreground disabled:opacity-50"
        >
          <XIcon className="size-4" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/** Lime orb that breathes with the mic level, bars from the speech spectrum, and a 30 s ring. */
function VoiceOrb({
  level,
  bands,
  speaking,
  progress,
}: {
  level: MotionValue<number>;
  bands: MotionValue<number>[];
  speaking: boolean;
  progress: number;
}) {
  const springy = useSpring(level, { stiffness: 300, damping: 20, mass: 0.6 });
  const coreScale = useTransform(springy, [0, 1], [1, 1.18]);
  const haloScale = useTransform(springy, [0, 1], [1, 1.9]);
  const haloOpacity = useTransform(springy, [0, 0.05, 1], [0, 0.35, 0.55]);

  return (
    <div className="relative grid size-36 place-items-center">
      {/* time left in the session */}
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r="47" fill="none" strokeWidth="2" className="stroke-muted" />
        <motion.circle
          cx="50"
          cy="50"
          r="47"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="stroke-foreground/70"
          initial={false}
          animate={{ pathLength: progress }}
          transition={{ duration: 0.15, ease: "linear" }}
        />
      </svg>
      <motion.span
        aria-hidden
        style={{ scale: haloScale, opacity: haloOpacity }}
        className="absolute size-24 rounded-full bg-lime"
      />
      {!speaking && (
        <motion.span
          aria-hidden
          className="absolute size-24 rounded-full bg-lime/40"
          animate={{ scale: [1, 1.3], opacity: [0.6, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
        />
      )}
      <motion.span
        style={{ scale: coreScale }}
        className="relative flex size-24 items-center justify-center gap-1.5 rounded-full bg-lime text-lime-foreground shadow-[0_12px_30px_-10px_var(--lime)]"
      >
        {bands.map((band, i) => (
          <Bar key={i} band={band} />
        ))}
      </motion.span>
    </div>
  );
}

function Bar({ band }: { band: MotionValue<number> }) {
  const height = useTransform(band, [0, 0.6], [6, 44], { clamp: true });
  return <motion.span style={{ height }} className="w-1.5 rounded-full bg-lime-foreground" />;
}

const micProblems: Record<MicErrorKind, { title: string; body: string }> = {
  denied: {
    title: "The mic is blocked",
    body: "Allow microphone access for this site in your browser settings, then try again.",
  },
  unsupported: {
    title: "No mic here",
    body: "This browser can’t record audio here. Recording needs HTTPS (or localhost).",
  },
  "no-device": { title: "No mic found", body: "Plug in or turn on a microphone, then try again." },
  busy: { title: "The mic is busy", body: "Another app is using the microphone. Close it, then try again." },
  offline: { title: "Can’t connect", body: "The voice server can’t be reached. Check your connection, then try again." },
  failed: { title: "The mic didn’t start", body: "Something went wrong opening the microphone. Try again." },
};

function MicProblem({ kind, onClose }: { kind: MicErrorKind; onClose: () => void }) {
  const { title, body } = micProblems[kind];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
      <span className="grid size-20 place-items-center rounded-full bg-muted">
        <MicOffIcon className="size-8 text-muted-foreground" />
      </span>
      <DrawerTitle>{title}</DrawerTitle>
      <DrawerDescription className="max-w-72">{body}</DrawerDescription>
      <Button variant="hand" size="xl" onClick={onClose} className="mt-4 text-2xl">
        Close
      </Button>
    </div>
  );
}
