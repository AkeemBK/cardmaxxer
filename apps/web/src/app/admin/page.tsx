import type { Metadata } from "next";
import AdminPage from "@/components/AdminPage";
import { PageFrame } from "@/components/SiteHeader";
import { loadData } from "@/lib/data";

export const metadata: Metadata = {
  title: "Admin · Cardmaxxer",
  description: "Web analytics, product analytics, and the card list, for an admin account.",
};

export default function Page() {
  const data = loadData();
  return (
    <PageFrame>
      <AdminPage cards={data.cards} programs={data.programs} />
    </PageFrame>
  );
}
