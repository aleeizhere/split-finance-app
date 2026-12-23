"use client";

import { usePathname } from "next/navigation";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { AuthGate } from "@/components/auth/auth-gate";
import { LogoHorizontal } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";

const copy = {
  "/login": {
    lead: "Welcome back,",
    accent: "good to see you.",
    chips: ["Voice first", "AI sorted"],
  },
  "/signup": {
    // the app's tagline
    lead: "Say it.",
    accent: "Tallyy it.",
    chips: ["Voice first", "AI sorted", "Multi-account"],
  },
} as const;

const headline: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.15 } },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 320, damping: 28 } },
};

export default function AuthLayout({ children }: LayoutProps<"/">) {
  const pathname = usePathname();
  const text = copy[pathname as keyof typeof copy] ?? copy["/login"];

  return (
    <AuthGate mode="guest">
      <div className="flex flex-1 flex-col bg-metal">
        {/* hero */}
        <header className="px-6 pt-safe">
          <div className="flex items-center justify-between pt-6">
            <LogoHorizontal />
            <ThemeToggle />
          </div>

          <AnimatePresence mode="wait" initial={true}>
            <motion.div
              key={pathname}
              variants={headline}
              initial="hidden"
              animate="show"
              exit="exit"
              className="pt-10 pb-8"
            >
              <motion.h1
                variants={rise}
                className="text-[2.5rem] leading-[1.05] font-medium tracking-tight text-hero-foreground"
              >
                {text.lead}
              </motion.h1>
              <motion.p
                variants={rise}
                className="text-[2.5rem] leading-[1.05] font-medium tracking-tight text-lime"
              >
                {text.accent}
              </motion.p>
              <motion.ul variants={rise} className="mt-5 flex flex-wrap gap-2">
                {text.chips.map((chip) => (
                  <li
                    key={chip}
                    className="rounded-full bg-hero-muted px-3 py-1.5 text-[11px] font-semibold tracking-wide text-hero-foreground uppercase"
                  >
                    {chip}
                  </li>
                ))}
              </motion.ul>
            </motion.div>
          </AnimatePresence>
        </header>

        {/* form panel slides up once; the form inside swaps per route */}
        <motion.main
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 30, delay: 0.05 }}
          className="flex flex-1 flex-col rounded-t-[2rem] bg-card px-6 pt-8 pb-safe"
        >
          <motion.div
            key={pathname}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="flex flex-1 flex-col"
          >
            {children}
          </motion.div>
        </motion.main>
      </div>
    </AuthGate>
  );
}
