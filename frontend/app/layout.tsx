import type { Metadata } from "next";
import "./globals.css";
import { display, body } from "./fonts";

export const metadata: Metadata = {
  title: "Memory Duel — DBMS Project",
  description: "A 2-player memory/concentration duel built to demonstrate DBMS concepts on MongoDB",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`h-full ${display.variable} ${body.variable}`}>
      <body className="min-h-full flex flex-col">
        {/* No padding/max-width here on purpose - the duel setup/board
            screens need a true full-bleed background. Pages that want the
            old centered-column look (players, leaderboard) apply their own
            `mx-auto max-w-5xl px-4 py-8` wrapper instead. */}
        <main className="flex-1">{children}</main>
        <footer className="px-4 py-6 text-center text-xs text-slate-500">
          Built on MongoDB Atlas — transactions, indexes &amp; aggregations, wrapped in a game.
        </footer>
      </body>
    </html>
  );
}
