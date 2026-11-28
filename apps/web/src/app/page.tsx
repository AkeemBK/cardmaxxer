import { loadData } from "@/lib/data";
import ShopSearch from "@/components/ShopSearch";

export default function Home() {
  const data = loadData();
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:py-12">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Cardmaxxer</h1>
        <p className="mt-1 text-lg text-slate-600">The best card for every purchase.</p>
      </header>

      <ShopSearch data={data} />

      <footer className="mt-12 max-w-2xl border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
        <p>We show the maths and the source. No bank login, no card numbers, ever.</p>
        <p className="mt-1">
          Rates come from issuers&apos; public pages; check the source before you rely on them. Where something depends on
          you (like yearly spend or intro offers), we use the standard, lower figure. This isn&apos;t financial advice.
        </p>
        <p className="mt-1">Data updated {data.generatedOn}.</p>
      </footer>
    </main>
  );
}
