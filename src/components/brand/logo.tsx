import { AudioLinesIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Lime voice mark + wordmark, for the black hero. */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="grid size-11 place-items-center rounded-2xl bg-lime text-lime-foreground">
        <AudioLinesIcon className="size-5" strokeWidth={2.25} />
      </span>
      {!compact && (
        <span className="text-[15px] leading-none font-semibold tracking-tight text-hero-foreground">
          Split
          <br />
          <span className="text-lime">Finance</span>
        </span>
      )}
    </div>
  );
}
