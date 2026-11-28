import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cardmaxxer: the best card for every purchase",
  description:
    "Find out which of your cards is best for an online purchase, with the maths and the source. No bank login, no card numbers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-white text-slate-900">
        {children}
      </body>
    </html>
  );
}
