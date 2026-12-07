"use client";

import { Check, Copy, Link2, MoreHorizontal, Share2 } from "lucide-react";
import { Popover } from "radix-ui";
import {
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { track } from "@/lib/client/track";
import { cn } from "@/lib/utils";
import {
  DiscordLogo,
  FacebookLogo,
  InstagramLogo,
  RedditLogo,
  TelegramLogo,
  TikTokLogo,
  WhatsAppLogo,
  XLogo,
  YouTubeLogo,
} from "./BrandIcons";
import { shareContent, type Shareable } from "./shareContent";

type Content = ReturnType<typeof shareContent>;
type Target = {
  name: string;
  Logo: ComponentType<{ className?: string }>;
} & (
  | { kind: "intent"; href: (c: Content) => string }
  // No web share link exists for these: copy the link, then open the app to paste it.
  | { kind: "paste"; open: string; where: string }
);

const enc = encodeURIComponent;
const TARGETS: Target[] = [
  {
    name: "X",
    Logo: XLogo,
    kind: "intent",
    href: (c) => `https://x.com/intent/post?text=${enc(c.text)}&url=${enc(c.url)}`,
  },
  {
    name: "WhatsApp",
    Logo: WhatsAppLogo,
    kind: "intent",
    href: (c) => `https://wa.me/?text=${enc(`${c.text} ${c.url}`)}`,
  },
  {
    name: "Telegram",
    Logo: TelegramLogo,
    kind: "intent",
    href: (c) => `https://t.me/share/url?url=${enc(c.url)}&text=${enc(c.text)}`,
  },
  {
    name: "Facebook",
    Logo: FacebookLogo,
    kind: "intent",
    href: (c) => `https://www.facebook.com/sharer/sharer.php?u=${enc(c.url)}`,
  },
  {
    name: "Reddit",
    Logo: RedditLogo,
    kind: "intent",
    href: (c) => `https://www.reddit.com/submit?url=${enc(c.url)}&title=${enc(c.title)}`,
  },
  {
    name: "Discord",
    Logo: DiscordLogo,
    kind: "paste",
    open: "https://discord.com/channels/@me",
    where: "any Discord chat or server",
  },
  {
    name: "Instagram",
    Logo: InstagramLogo,
    kind: "paste",
    open: "https://www.instagram.com/direct/inbox/",
    where: "an Instagram DM, story link sticker or your bio",
  },
  {
    name: "TikTok",
    Logo: TikTokLogo,
    kind: "paste",
    open: "https://www.tiktok.com/messages",
    where: "a TikTok message or your bio",
  },
  {
    name: "YouTube",
    Logo: YouTubeLogo,
    kind: "paste",
    open: "https://www.youtube.com/",
    where: "a YouTube description or community post",
  },
];

const mq = "(min-width: 640px)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(mq);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const useWide = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mq).matches,
    () => true,
  );

/**
 * Share button that opens a menu of apps: a pop-out on wide screens, a bottom sheet on phones.
 * `anchor` wraps the trigger in a larger element (e.g. the "Share this card" box) so the
 * pop-out lines up beside that element instead of covering what's under the button.
 */
export function ShareMenu({
  card,
  variant = "button",
  side = "bottom",
  anchor,
}: {
  card: Shareable;
  variant?: "button" | "icon";
  side?: "right" | "bottom";
  anchor?: (trigger: ReactNode) => ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const wide = useWide();

  const trigger = (props: ComponentProps<typeof Button>) =>
    variant === "icon" ? (
      <Button variant="outline" size="icon" aria-label="Share" aria-haspopup="dialog" {...props}>
        <Share2 aria-hidden />
      </Button>
    ) : (
      <Button
        aria-haspopup="dialog"
        className="bg-honey text-honey-foreground hover:bg-honey rounded-full font-bold hover:brightness-110"
        {...props}
      >
        <Share2 aria-hidden /> Share
      </Button>
    );

  if (wide) {
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        {anchor ? (
          <Popover.Anchor asChild>
            {anchor(<Popover.Trigger asChild>{trigger({})}</Popover.Trigger>)}
          </Popover.Anchor>
        ) : (
          <Popover.Trigger asChild>{trigger({})}</Popover.Trigger>
        )}
        <Popover.Portal>
          <Popover.Content
            side={side}
            align="start"
            sideOffset={side === "right" ? 10 : 14}
            collisionPadding={8}
            aria-label={`Share $${card.symbol}`}
            className={cn(
              "text-popover-foreground data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 ring-honey/50 z-50 max-w-[calc(100vw-24px)] rounded-3xl bg-[#1c1e2a] p-4 shadow-[0_30px_90px_-16px_rgba(0,0,0,0.9),0_0_60px_-18px_var(--honey)] ring-1",
              side === "right" ? "data-[side=right]:slide-in-from-left-2 w-[248px] p-3.5" : "w-[372px]",
            )}
          >
            <p className="flex items-center gap-2 font-bold">
              <Share2 className="text-honey size-4" aria-hidden /> Share ${card.symbol}
            </p>
            <ShareTargets card={card} compact={side === "right"} onDone={() => setOpen(false)} />
            <Popover.Arrow
              width={14}
              height={8}
              className="fill-[#1c1e2a] drop-shadow-[0_1px_0_var(--honey)]"
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  return (
    <>
      {anchor ? anchor(trigger({ onClick: () => setOpen(true) })) : trigger({ onClick: () => setOpen(true) })}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-w-lg rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="pb-0">
            <SheetTitle>Share ${card.symbol}</SheetTitle>
            <SheetDescription className="sr-only">Pick an app to share this token</SheetDescription>
          </SheetHeader>
          <div className="px-4">
            <ShareTargets card={card} onDone={() => setOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function ShareTargets({
  card,
  compact = false,
  onDone,
}: {
  card: Shareable;
  compact?: boolean;
  onDone: () => void;
}) {
  const content = shareContent(card);
  const [copied, setCopied] = useState(false);
  const canNative = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async () => {
    track("share");
    try {
      await navigator.clipboard.writeText(content.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      toast(content.blink ? "Blink link copied" : "Link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  };

  const go = (t: Target) => {
    track("share");
    if (t.kind === "intent") {
      window.open(t.href(content), "_blank", "noopener,noreferrer");
      onDone();
      return;
    }
    // Start the copy while the click still counts as a user action, then open the app.
    const copying = navigator.clipboard.writeText(content.url);
    window.open(t.open, "_blank", "noopener,noreferrer");
    copying
      .then(() => toast(`Link copied. Paste it in ${t.where}.`))
      .catch(() => toast.error("Couldn't copy the link. Use Copy link, then paste it."));
    onDone();
  };

  const native = async () => {
    track("share");
    try {
      await navigator.share({ title: content.title, text: content.text, url: content.url });
      onDone();
    } catch {
      // dismissed
    }
  };

  return (
    <div>
      {/* What will be shared */}
      <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white/[0.04] p-2 pl-3 ring-1 ring-white/[0.08]">
        <Link2 className="text-honey size-4 shrink-0" aria-hidden />
        <p className="text-muted-foreground min-w-0 flex-1 truncate font-mono text-xs" title={content.url}>
          {content.url.replace(/^https:\/\//, "")}
        </p>
        <Button size="sm" variant="secondary" className="shrink-0 rounded-full" onClick={() => void copy()}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="text-muted-foreground mt-2 text-xs">
        {content.blink
          ? "A Blink link: friends open it, connect their own wallet and buy $1, $5 or $10."
          : "High-risk tokens can't be shared as Blinks, so this is a link to the token page."}
      </p>

      <ul
        className={cn("mt-4 grid gap-x-1 gap-y-3", compact ? "grid-cols-3" : "grid-cols-4")}
        aria-label="Share to"
      >
        {TARGETS.map((t) => (
          <li key={t.name}>
            <button
              type="button"
              onClick={() => go(t)}
              aria-label={t.kind === "intent" ? `Share to ${t.name}` : `Copy link and open ${t.name}`}
              className="group focus-visible:ring-ring flex w-full flex-col items-center gap-1.5 rounded-2xl py-1.5 outline-none hover:bg-white/[0.04] focus-visible:ring-2"
            >
              <t.Logo
                className={cn(
                  "rounded-full shadow-[0_6px_16px_-6px_rgba(0,0,0,0.7)] ring-1 ring-white/10 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105 group-active:scale-95",
                  compact ? "size-11" : "size-12",
                )}
              />
              <span className={cn("font-medium", compact ? "text-[11px]" : "text-xs")}>{t.name}</span>
            </button>
          </li>
        ))}
        {canNative && (
          <li>
            <button
              type="button"
              onClick={() => void native()}
              aria-label="More apps"
              className="group focus-visible:ring-ring flex w-full flex-col items-center gap-1.5 rounded-2xl py-1.5 outline-none hover:bg-white/[0.04] focus-visible:ring-2"
            >
              <span
                className={cn(
                  "grid place-items-center rounded-full bg-white/10 ring-1 ring-white/10 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105",
                  compact ? "size-11" : "size-12",
                )}
              >
                <MoreHorizontal className="size-5" aria-hidden />
              </span>
              <span className={cn("font-medium", compact ? "text-[11px]" : "text-xs")}>More</span>
            </button>
          </li>
        )}
      </ul>

      <p className={cn("text-muted-foreground mt-3 text-[11px] leading-snug")}>
        Discord, Instagram, TikTok and YouTube don&apos;t accept links from websites, so we copy the link and
        open the app for you to paste it.
      </p>
    </div>
  );
}
