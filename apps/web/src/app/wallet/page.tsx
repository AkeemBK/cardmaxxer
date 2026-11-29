import type { Metadata } from "next";
import WalletPage from "@/components/WalletPage";
import { PageFrame } from "@/components/SiteHeader";
import { loadData } from "@/lib/data";

export const metadata: Metadata = {
  title: "Your wallet · Cardmaxxer",
  description: "The cards you own, and the points balances you enter. Saved on this device.",
};

export default function Page() {
  const data = loadData();
  return (
    <PageFrame>
      <WalletPage cards={data.cards} programs={data.programs} />
    </PageFrame>
  );
}
