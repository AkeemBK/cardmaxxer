"use client";

import { useState } from "react";
import type { Card } from "@engine";

const NETWORK_COLOURS: Record<string, string> = {
  Visa: "from-blue-800 to-blue-950",
  Mastercard: "from-orange-500 to-red-800",
  "American Express": "from-sky-500 to-sky-900",
};

export function formatChecked(iso: string | null) {
  if (!iso) return "date unknown";
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function srcOf(url: string) {
  if (/^https?:\/\//.test(url) || url.startsWith("data:image/")) return url;
  return `/cards/${url}`;
}

function networkLabel(network: string | null) {
  if (network === "American Express") return "AMEX";
  return (network ?? "").toUpperCase();
}

/** The card picture, or a stand-in in the network's colours until a picture is added. */
export function CardArt({ card, size }: { card: Pick<Card, "name" | "issuer" | "network" | "image_url">; size: "sm" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const url = card.image_url;
  const showImage = Boolean(url) && !failed;

  if (size === "lg") {
    return (
      <div className="flex h-36 w-full items-center justify-center">
        {showImage ? (
          // Pictures are transparent PNGs. No frame, so the shadow follows the card shape.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={srcOf(url!)}
            alt={`${card.name ?? "Card"} card`}
            onError={() => setFailed(true)}
            className="max-h-full max-w-full object-contain drop-shadow-[0_14px_18px_rgba(21,36,51,0.22)]"
          />
        ) : (
          <Placeholder card={card} large />
        )}
      </div>
    );
  }

  if (showImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={srcOf(url!)}
        alt=""
        onError={() => setFailed(true)}
        className="h-11 w-[4.4rem] shrink-0 object-contain drop-shadow-md"
      />
    );
  }
  return <Placeholder card={card} />;
}

function Placeholder({ card, large }: { card: Pick<Card, "issuer" | "network">; large?: boolean }) {
  const colours = NETWORK_COLOURS[card.network ?? ""] ?? "from-stone-500 to-stone-800";
  const issuer = (card.issuer ?? "?").replace(/\s*\(.*\)$/, "");
  const box = large
    ? "aspect-[1.586/1] w-44 rounded-2xl p-3.5 shadow-[0_14px_24px_rgba(21,36,51,0.18)]"
    : "h-11 w-[4.4rem] rounded-lg p-1.5 shadow-md";
  return (
    <div aria-hidden className={`relative flex shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br text-white ${box} ${colours}`}>
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/20 to-transparent" />
      <span className={`relative truncate font-semibold leading-none ${large ? "text-[11px] tracking-wide" : "text-[7px]"}`}>{issuer}</span>
      <span className={`relative rounded-sm bg-white/30 ${large ? "mt-3 h-4 w-6" : "h-2 w-3"}`} />
      <span className={`relative self-end leading-none font-medium tracking-[0.14em] opacity-80 ${large ? "text-[9px]" : "text-[6px]"}`}>
        {networkLabel(card.network)}
      </span>
    </div>
  );
}
