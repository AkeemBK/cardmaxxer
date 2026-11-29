import type { Metadata } from "next";
import ConsentBanner from "@/components/ConsentBanner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cardmaxxer: the best card for every purchase",
  description:
    "Find out which of your cards is best for an online purchase, with the maths and the source. No bank login, no card numbers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-paper text-stone-900">
        {children}
        <ConsentBanner />
      </body>
    </html>
  );
}
