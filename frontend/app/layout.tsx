import type { Metadata } from "next";
import "./globals.css";
import { display, body } from "./fonts";
import NavLinks from "@/components/NavLinks";

export const metadata: Metadata = {
  title: "Memory Arena — DBMS Project",
  description: "Multiplayer memory/concentration game built to demonstrate DBMS concepts on MongoDB",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`h-full ${display.variable} ${body.variable}`}>
      <body className="min-h-full flex flex-col">
        <header className="sticky top-0 z-40 border-b border-white/5 bg-[#0b0f1e]/80 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🃏</span>
              <span className="font-display text-lg font-semibold tracking-wide text-white">
                Memory Arena
              </span>
            </div>
            <NavLinks />
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
        <footer className="px-4 py-6 text-center text-xs text-slate-500">
          Built on MongoDB Atlas — transactions, indexes &amp; aggregations, wrapped in a game.
        </footer>
      </body>
    </html>
  );
}
