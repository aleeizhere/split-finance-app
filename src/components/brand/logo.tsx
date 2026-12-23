import Image from "next/image";
import { cn } from "@/lib/utils";

// The hero is black in both themes, so it always takes the "dark-mode" files:
// the light-mode ones have black shapes and lettering that vanish on it.
// Use public/*-light-mode.svg only on light surfaces.

/** Round Tallyy mark, for the black hero. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/1_mark-dark-mode.svg"
      alt="Tallyy"
      width={113}
      height={114}
      loading="eager"
      className={cn("h-12 w-auto", className)}
    />
  );
}

/** Horizontal logo (mark + wordmark), for the black hero. */
export function LogoHorizontal({ className }: { className?: string }) {
  return (
    <Image
      src="/4_logoH-dark-mode.svg"
      alt="Tallyy"
      width={203}
      height={61}
      loading="eager"
      className={cn("h-11 w-auto", className)}
    />
  );
}
