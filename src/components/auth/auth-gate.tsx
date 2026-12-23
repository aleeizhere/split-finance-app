"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { LogoMark } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

/**
 * Client-side route guard.
 * - `user`: only for signed-in users, guests go to /login
 * - `guest`: only for signed-out users, signed-in users go to /
 *
 * Children are always rendered (Next.js needs every segment in the tree to
 * validate instant navigation); until access is settled they sit hidden and
 * inert under the splash.
 */
export function AuthGate({
  mode,
  children,
}: {
  mode: "user" | "guest";
  children: React.ReactNode;
}) {
  const { status } = useAuth();
  const router = useRouter();
  const allowed =
    (mode === "user" && status === "authenticated") ||
    (mode === "guest" && status === "unauthenticated");

  useEffect(() => {
    if (status === "loading" || allowed) return;
    router.replace(mode === "user" ? "/login" : "/");
  }, [status, allowed, mode, router]);

  return (
    <>
      <div
        inert={!allowed}
        aria-hidden={!allowed}
        className={cn("flex flex-1 flex-col", !allowed && "invisible")}
      >
        {children}
      </div>
      <AnimatePresence>
        {!allowed && (
          <motion.div
            key="splash"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 z-50 flex"
          >
            <Splash />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export function Splash() {
  return (
    <div className="flex flex-1 items-center justify-center bg-metal">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: [1, 1.06, 1] }}
        transition={{
          opacity: { duration: 0.3 },
          scale: { duration: 1.4, repeat: Infinity, ease: "easeInOut" },
        }}
      >
        <LogoMark className="h-16" />
      </motion.div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
