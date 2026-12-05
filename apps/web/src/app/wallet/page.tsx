import type { Metadata } from "next";
import { ChangeCounting } from "@/components/ConsentBanner";
import WalletPage from "@/components/WalletPage";
import SiteHeader from "@/components/SiteHeader";
import { loadData } from "@/lib/data";

export const metadata: Metadata = {
  title: "Your wallet · Cardmaxxer",
  description: "The cards you own, the points balances you enter, and personalised offers you add. Saved on this device.",
};

export default function Page() {
  const data = loadData();
  return (
    <main className="flex-1 bg-stone-950">
      <SiteHeader tone="on-clay" />
      <div className="mx-auto w-full max-w-3xl px-3 pt-2 pb-6 sm:px-4 sm:pt-4">
        <div className="sheet-in overflow-hidden rounded-2xl bg-white text-stone-900 shadow-[0_16px_40px_rgba(0,0,0,0.28)]">
          <div className="px-5 py-8 sm:px-8">
            <WalletPage cards={data.cards} programs={data.programs} merchants={data.merchants} />
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl px-4 pb-10 text-sm text-white [&_button]:text-white [&_button]:decoration-white/50">
        <ChangeCounting />
      </div>
    </main>
  );
}
