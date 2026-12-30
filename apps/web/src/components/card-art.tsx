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

const FRAME = {
  sm: "h-11 w-[4.4rem]",
  md: "h-11 w-[4.4rem] sm:h-[4.75rem] sm:w-[7.5rem]",
} as const;

/** The card picture, or a stand-in in the network's colours until a picture is added. */
export function CardArt({ card, size }: { card: Pick<Card, "name" | "issuer" | "network" | "image_url">; size: "sm" | "md" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const url = card.image_url;
  const showImage = Boolean(url) && !failed;

  if (size === "lg") {
    return (
      <div className="flex h-40 w-full shrink-0 items-end justify-center pb-3">
        {showImage ? (
          // Pictures are transparent. The shadow follows the card, with room underneath so it does not turn into a grey box.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={srcOf(url!)}
            alt={card.name ?? "Card"}
            onError={() => setFailed(true)}
            className="max-h-32 max-w-full object-contain [filter:drop-shadow(0_2px_3px_rgba(21,36,51,0.22))_drop-shadow(0_14px_16px_rgba(21,36,51,0.16))]"
          />
        ) : (
          <Placeholder card={card} size="lg" />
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
        className={`${FRAME[size]} shrink-0 object-contain [filter:drop-shadow(0_1px_2px_rgba(21,36,51,0.2))_drop-shadow(0_8px_10px_rgba(21,36,51,0.14))]`}
      />
    );
  }
  return <Placeholder card={card} size={size} />;
}

function Placeholder({ card, size }: { card: Pick<Card, "issuer" | "network">; size: "sm" | "md" | "lg" }) {
  const colours = NETWORK_COLOURS[card.network ?? ""] ?? "from-stone-500 to-stone-800";
  const issuer = (card.issuer ?? "?").replace(/\s*\(.*\)$/, "");
  const box =
    size === "lg"
      ? "aspect-[1.586/1] w-44 rounded-2xl p-3.5 shadow-[0_2px_3px_rgba(21,36,51,0.2),0_14px_18px_rgba(21,36,51,0.16)]"
      : size === "md"
        ? "h-11 w-[4.4rem] rounded-lg p-1.5 shadow-md sm:h-[4.75rem] sm:w-[7.5rem] sm:rounded-xl sm:p-2.5 sm:shadow-[0_10px_14px_rgba(21,36,51,0.18)]"
        : "h-11 w-[4.4rem] rounded-lg p-1.5 shadow-md";
  const name = size === "lg" ? "text-sm" : size === "md" ? "text-[8px] sm:text-[11px]" : "text-[8px]";
  const chip = size === "lg" ? "mt-3 h-4 w-6" : size === "md" ? "h-2 w-3 sm:h-3 sm:w-5" : "h-2 w-3";
  const network = size === "lg" ? "text-xs" : size === "md" ? "text-[7px] sm:text-[10px]" : "text-[7px]";
  return (
    <div aria-hidden className={`relative flex shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br text-white ${box} ${colours}`}>
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/20 to-transparent" />
      <span className={`relative truncate font-semibold leading-none ${name}`}>{issuer}</span>
      <span className={`relative rounded-sm bg-white/30 ${chip}`} />
      <span className={`relative self-end leading-none font-medium tracking-wide opacity-80 ${network}`}>
        {networkLabel(card.network)}
      </span>
    </div>
  );
}
