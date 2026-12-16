"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { AccountCard, AccountCardSkeleton, NewAccountCard } from "@/components/home/account-card";
import { titleCase } from "@/lib/format";
import type { Account } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Cards away from the centre shrink and fade a little as you swipe. */
function tween(api: NonNullable<CarouselApi>) {
  const progress = api.scrollProgress();
  const snaps = api.scrollSnapList();
  const slides = api.slideNodes();
  const span = Math.max(snaps.length - 1, 1);
  snaps.forEach((snap, index) => {
    const distance = Math.min(Math.abs(snap - progress) * span, 1);
    const card = slides[index]?.firstElementChild as HTMLElement | null;
    if (!card) return;
    card.style.transform = `scale(${1 - distance * 0.07})`;
    card.style.opacity = String(1 - distance * 0.35);
  });
}

/**
 * Horizontally swipeable accounts. The last slide is "New account".
 * `selected` is the index of the centred slide; `focusId` asks the carousel to
 * move to an account once it appears in the list (after create, merge, ...).
 */
export function AccountCarousel({
  accounts,
  loading,
  selected,
  onSelectedChange,
  focusId,
  onFocused,
  onManage,
  onNew,
}: {
  accounts: Account[];
  loading: boolean;
  selected: number;
  onSelectedChange: (index: number) => void;
  focusId: string | null;
  onFocused: () => void;
  onManage: (account: Account) => void;
  onNew: () => void;
}) {
  const [api, setApi] = useState<CarouselApi>();
  const slideCount = accounts.length + 1;

  useEffect(() => {
    if (!api) return;
    const onSelect = () => onSelectedChange(api.selectedScrollSnap());
    const onTween = () => tween(api);
    api.on("select", onSelect).on("reInit", onSelect);
    api.on("scroll", onTween).on("reInit", onTween).on("slideFocus", onTween);
    const frame = requestAnimationFrame(onTween);
    return () => {
      cancelAnimationFrame(frame);
      api.off("select", onSelect).off("reInit", onSelect);
      api.off("scroll", onTween).off("reInit", onTween).off("slideFocus", onTween);
    };
  }, [api, onSelectedChange]);

  // slides were added/removed: re-measure, then honour a pending focus request
  useEffect(() => {
    if (!api) return;
    api.reInit();
    if (!focusId) return;
    const index = accounts.findIndex((a) => a.id === focusId);
    if (index === -1) return;
    api.scrollTo(index);
    onFocused();
  }, [api, accounts, focusId, onFocused]);

  const goTo = useCallback((index: number) => api?.scrollTo(index), [api]);

  if (loading) {
    return (
      <div className="bg-[linear-gradient(to_bottom,transparent_50%,var(--background)_50%)] px-[8%]">
        <AccountCardSkeleton />
      </div>
    );
  }

  return (
    <div>
      <Carousel
        setApi={setApi}
        opts={{ align: "center", containScroll: false }}
        aria-label="Your accounts"
        // metallic hero shows through the top half of the cards, page colour behind the rest
        className="bg-[linear-gradient(to_bottom,transparent_50%,var(--background)_50%)]"
      >
        <CarouselContent className="-ml-3">
          {accounts.map((account, index) => (
            <CarouselItem
              key={account.id}
              className="basis-[84%] pl-3"
              aria-label={`${titleCase(account.accountName)}, ${index + 1} of ${slideCount}`}
            >
              <div className="h-full will-change-transform">
                <AccountCard
                  account={account}
                  active={index === selected}
                  onManage={() => (index === selected ? onManage(account) : goTo(index))}
                />
              </div>
            </CarouselItem>
          ))}
          <CarouselItem key="new" className="basis-[84%] pl-3" aria-label="New account">
            <div className="h-full will-change-transform">
              <NewAccountCard
                active={selected === accounts.length}
                onClick={() => (selected === accounts.length ? onNew() : goTo(accounts.length))}
              />
            </div>
          </CarouselItem>
        </CarouselContent>
      </Carousel>

      {/* position dots */}
      <div className="flex justify-center gap-1.5 bg-background pt-4" role="tablist" aria-label="Choose account">
        {Array.from({ length: slideCount }, (_, index) => (
          <button
            key={index}
            type="button"
            role="tab"
            aria-selected={index === selected}
            aria-label={
              index < accounts.length ? titleCase(accounts[index].accountName) : "New account"
            }
            onClick={() => goTo(index)}
            className={cn(
              "h-1.5 rounded-full transition-all duration-300",
              index === selected ? "w-5 bg-foreground" : "w-1.5 bg-muted-foreground/30",
            )}
          />
        ))}
      </div>
    </div>
  );
}
