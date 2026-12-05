"use client";

import { useState } from "react";
import logos from "@/lib/merchant-logos.json";

const FILES: Record<string, string> = logos;

export function shopInitial(name: string | null | undefined) {
  const cleaned = (name ?? "").replace(/^the\s+/i, "").trim();
  const char = Array.from(cleaned)[0];
  return (char ?? "?").toLocaleUpperCase("en-GB");
}

export default function ShopLogo({ id, name }: { id: string; name: string | null | undefined }) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const src = FILES[id];
  const showLetter = !src || failedId === id;

  if (showLetter) {
    return (
      <span
        aria-hidden
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-stone-100 text-sm font-semibold text-stone-700"
      >
        {shopInitial(name)}
      </span>
    );
  }

  return (
    <span className="inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-stone-200 bg-white">
      {/* Icons are saved files, same as the card pictures. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        width={32}
        height={32}
        draggable={false}
        decoding="async"
        onError={() => setFailedId(id)}
        className="size-7 object-contain"
      />
    </span>
  );
}
