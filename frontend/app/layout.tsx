import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Memory Game — DBMS Project",
  description: "Multiplayer memory/concentration game built to demonstrate DBMS concepts on MongoDB",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <nav className="mx-auto max-w-4xl flex items-center gap-6 px-4 py-3 text-sm font-medium">
            <span className="font-semibold text-slate-700">Memory Game — DBMS Project</span>
            <Link href="/" className="hover:underline">
              Lobby
            </Link>
            <Link href="/players" className="hover:underline">
              Players
            </Link>
            <Link href="/leaderboard" className="hover:underline">
              Leaderboard
            </Link>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
