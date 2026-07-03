// Deterministic per-player styling so the same player always gets the same
// color/initials across the lobby, leaderboard, and game board without
// storing a color field in the database.
const PALETTE = [
  { from: "#f472b6", to: "#db2777", ring: "#f472b6" }, // pink
  { from: "#60a5fa", to: "#2563eb", ring: "#60a5fa" }, // blue
  { from: "#34d399", to: "#059669", ring: "#34d399" }, // emerald
  { from: "#fbbf24", to: "#d97706", ring: "#fbbf24" }, // amber
  { from: "#a78bfa", to: "#7c3aed", ring: "#a78bfa" }, // violet
  { from: "#22d3ee", to: "#0891b2", ring: "#22d3ee" }, // cyan
  { from: "#fb7185", to: "#e11d48", ring: "#fb7185" }, // rose
  { from: "#a3e635", to: "#65a30d", ring: "#a3e635" }, // lime
] as const;

function hash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function playerColor(id: string) {
  return PALETTE[hash(id) % PALETTE.length];
}

export function playerGradient(id: string) {
  const c = playerColor(id);
  return `linear-gradient(135deg, ${c.from}, ${c.to})`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const CARD_PALETTE = [
  "#f472b6",
  "#60a5fa",
  "#34d399",
  "#fbbf24",
  "#a78bfa",
  "#22d3ee",
  "#fb7185",
  "#a3e635",
  "#f97316",
  "#818cf8",
];

export function cardColor(value: string): string {
  return CARD_PALETTE[hash(value) % CARD_PALETTE.length];
}
