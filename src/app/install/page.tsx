import type { Metadata } from "next";
import { LogoHorizontal } from "@/components/brand/logo";
import { InstallPanel } from "@/components/install/install-panel";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "Install Tallyy",
  description: "Add Tallyy to your phone's home screen.",
};

/** Public link to share: works signed in or out, so it sits outside both route groups. */
export default function InstallPage() {
  return (
    <div className="flex flex-1 flex-col bg-metal">
      <header className="px-6 pt-safe">
        <div className="flex items-center justify-between pt-6">
          <LogoHorizontal />
          <ThemeToggle />
        </div>
        <h1 className="pt-10 pb-8 text-[2.5rem] leading-[1.05] font-medium tracking-tight text-hero-foreground">
          Put Tallyy <span className="block text-lime">on your phone.</span>
        </h1>
      </header>
      <main className="flex flex-1 flex-col rounded-t-[2rem] bg-card px-6 pt-8 pb-safe">
        <InstallPanel />
      </main>
    </div>
  );
}
