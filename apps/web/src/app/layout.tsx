import type { Metadata } from "next";
import { Source_Sans_3, Source_Serif_4 } from "next/font/google";
import ConsentBanner from "@/components/ConsentBanner";
import "./globals.css";

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  display: "swap",
  weight: "variable",
  variable: "--font-source-sans",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  display: "swap",
  weight: "variable",
  variable: "--font-source-serif",
});

export const metadata: Metadata = {
  title: "Cardmaxxer: the best card for every purchase",
  description:
    "Find out which of your cards is best for an online purchase, with the maths and the source. No bank login, no card numbers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${sourceSans.variable} ${sourceSerif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-paper text-stone-900">
        {children}
        <ConsentBanner />
      </body>
    </html>
  );
}
