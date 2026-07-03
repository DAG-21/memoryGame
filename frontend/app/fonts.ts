import { Baloo_2, Inter, Fredoka } from "next/font/google";

export const display = Baloo_2({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

export const body = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
});

// Scoped to the Duel setup/board screens only (applied on a wrapper div
// there, not the root layout) - see globals.css's `.duel-scope` class.
export const duel = Fredoka({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-duel",
});
