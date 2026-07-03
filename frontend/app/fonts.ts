import { Baloo_2, Inter } from "next/font/google";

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
