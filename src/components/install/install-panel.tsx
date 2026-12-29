"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CheckIcon,
  CompassIcon,
  CopyIcon,
  DownloadIcon,
  EllipsisVerticalIcon,
  ExternalLinkIcon,
  ShareIcon,
  SmartphoneIcon,
  SquarePlusIcon,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { type InstallState, promptInstall, useInstall } from "@/lib/install";

/** Chrome normally offers the install within a second or two of loading. */
const PROMPT_WAIT = 4000;

export function InstallPanel() {
  const install = useInstall();
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), PROMPT_WAIT);
    return () => clearTimeout(timer);
  }, []);

  const done = install?.standalone || install?.installed;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex items-center gap-4">
        <Image
          src="/icons/icon-192.png"
          alt=""
          width={64}
          height={64}
          loading="eager"
          className="rounded-2xl"
        />
        <div>
          <p className="text-lg font-semibold">Tallyy</p>
          <p className="text-sm text-muted-foreground">Opens like any other app</p>
        </div>
      </div>

      <div aria-live="polite" className="flex flex-col gap-4">
        <Action install={install} waited={waited} />
      </div>

      {!done && (
        <Button asChild variant="hand" className="mt-auto h-12 rounded-full text-2xl">
          <Link href="/">Continue in the browser</Link>
        </Button>
      )}
    </div>
  );
}

function Action({ install, waited }: { install: InstallState | null; waited: boolean }) {
  if (!install) return <InstallButton waiting />;

  if (install.standalone) {
    return (
      <>
        <Note icon={CheckIcon}>You’re already using the installed app.</Note>
        <Button asChild size="xl">
          <Link href="/">Open Tallyy</Link>
        </Button>
      </>
    );
  }

  if (install.installed) {
    return (
      <Note icon={CheckIcon}>
        Tallyy is being added to your device. Open it from its icon in a few seconds.
      </Note>
    );
  }

  if (install.inApp) return <LeaveInAppBrowser platform={install.platform} />;

  if (install.platform === "ios") {
    return (
      <Steps
        title="Three taps on iPhone or iPad"
        steps={[
          { icon: ShareIcon, text: "Tap Share", hint: "In the browser’s bar, or inside its ••• menu" },
          { icon: SquarePlusIcon, text: "Tap Add to Home Screen", hint: "Scroll down if you don’t see it" },
          { icon: CheckIcon, text: "Tap Add", hint: "Tallyy appears on your home screen" },
        ]}
      />
    );
  }

  if (install.canPrompt) return <InstallButton />;
  if (!waited) return <InstallButton waiting />;

  if (install.platform === "android") {
    return (
      <>
        <Steps
          title="Install from the browser menu"
          steps={[
            { icon: EllipsisVerticalIcon, text: "Open the browser’s menu", hint: "Next to the address bar" },
            {
              icon: SquarePlusIcon,
              text: "Tap Install app or Add to Home screen",
              hint: "The name depends on your browser",
            },
          ]}
        />
        <p className="px-1 text-sm text-muted-foreground">
          Installed it before? Look for Tallyy among your apps.
        </p>
      </>
    );
  }

  return (
    <>
      <Note icon={SmartphoneIcon}>Tallyy is made for phones. Open this link on yours to install it.</Note>
      <CopyLink />
    </>
  );
}

function InstallButton({ waiting = false }: { waiting?: boolean }) {
  return (
    <Button size="xl" disabled={waiting} onClick={() => void promptInstall()}>
      {waiting ? <Spinner /> : <DownloadIcon />}
      Install Tallyy
    </Button>
  );
}

function LeaveInAppBrowser({ platform }: { platform: InstallState["platform"] }) {
  const browser = platform === "ios" ? "Safari" : "Chrome";
  return (
    <>
      <Note icon={CompassIcon}>
        You’re inside another app, and it can’t install Tallyy. Open this page in {browser} first.
      </Note>
      {platform === "android" && (
        <Button
          size="xl"
          onClick={() => {
            // Android's own link format for "open this in Chrome"
            const { host, protocol } = window.location;
            window.location.href = `intent://${host}/install#Intent;scheme=${protocol.slice(0, -1)};package=com.android.chrome;end`;
          }}
        >
          <ExternalLinkIcon />
          Open in Chrome
        </Button>
      )}
      <CopyLink />
      <p className="px-1 text-sm text-muted-foreground">
        Or use this app’s menu and choose “Open in browser”.
      </p>
    </>
  );
}

function CopyLink() {
  const copy = async () => {
    const link = `${window.location.origin}/install`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      // some in-app browsers block the clipboard
      toast.error("Couldn’t copy the link", { description: link });
    }
  };
  return (
    <Button variant="secondary" size="xl" onClick={() => void copy()}>
      <CopyIcon />
      Copy link
    </Button>
  );
}

function Note({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-surface p-3 pr-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-background">
        <Icon className="size-5" />
      </span>
      <p className="text-[15px]">{children}</p>
    </div>
  );
}

function Steps({
  title,
  steps,
}: {
  title: string;
  steps: { icon: LucideIcon; text: string; hint: string }[];
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="px-1 text-sm font-semibold">{title}</h2>
      <ol className="flex flex-col gap-2">
        {steps.map(({ icon: Icon, text, hint }, index) => (
          <li key={text} className="flex items-center gap-3 rounded-3xl bg-surface p-3 pr-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-background">
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">
                {index + 1}. {text}
              </span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
