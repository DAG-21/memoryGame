"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiRequestError, Theme } from "@/lib/api";
import { duel } from "./fonts";
import RulesModal from "@/components/RulesModal";

const THEMES: { key: Theme; label: string; sample: string }[] = [
  { key: "emoji", label: "Emoji", sample: "🎈" },
  { key: "symbols", label: "Symbols", sample: "★" },
  { key: "numbers", label: "Numbers", sample: "7" },
  { key: "shapes", label: "Shapes", sample: "◆" },
  { key: "cards", label: "Cards", sample: "🂡" },
];

const GRIDS = {
  "6x6": { rows: 6, cols: 6, label: "Classic", detail: "6 × 6 · 18 pairs" },
  "8x8": { rows: 8, cols: 8, label: "Hard", detail: "8 × 8 · 32 pairs" },
  "10x10": { rows: 10, cols: 10, label: "Epic", detail: "10 × 10 · 50 pairs" },
} as const;
type GridKey = keyof typeof GRIDS;

export default function DuelSetupPage() {
  const router = useRouter();
  const [p1Name, setP1Name] = useState("");
  const [p2Name, setP2Name] = useState("");
  const [theme, setTheme] = useState<Theme>("emoji");
  const [gridKey, setGridKey] = useState<GridKey>("6x6");
  const [penaltyLimit, setPenaltyLimit] = useState(5);
  const [matchGoAgain, setMatchGoAgain] = useState(true);
  const [confetti, setConfetti] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  async function handleStart() {
    setAttempted(true);
    const n1 = p1Name.trim();
    const n2 = p2Name.trim();
    if (!n1 || !n2) {
      setError("Both player names are required.");
      return;
    }
    if (n1.toLowerCase() === n2.toLowerCase()) {
      setError("Player names must be different.");
      return;
    }

    setError(null);
    setStarting(true);
    try {
      const g = GRIDS[gridKey];
      localStorage.setItem("duel:confetti", confetti ? "1" : "0");
      const game = await api.createDuel({
        p1Name: n1,
        p2Name: n2,
        rows: g.rows,
        cols: g.cols,
        theme,
        penaltyLimit,
        matchGoAgain,
      });
      router.push(`/games/${game._id}`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to start the duel");
      setStarting(false);
    }
  }

  return (
    <div className={`duel-scope px-3 pb-8 pt-5 sm:px-5 sm:pb-12 sm:pt-7 ${duel.variable}`}>
      <div className="relative min-h-screen overflow-hidden">
        <div
          className="duel-blob"
          style={{ top: -120, left: -100, width: 420, height: 420, background: "radial-gradient(circle at 30% 30%, #7C5CFF, transparent 70%)", opacity: 0.5 }}
        />
        <div
          className="duel-blob"
          style={{ bottom: -160, right: -120, width: 480, height: 480, background: "radial-gradient(circle at 60% 40%, #FF5C8A, transparent 70%)", opacity: 0.45, animationDuration: "18s", animationDirection: "reverse" }}
        />
        <div
          className="duel-blob"
          style={{ top: "40%", right: "12%", width: 280, height: 280, background: "radial-gradient(circle at 50% 50%, #4DD4FF, transparent 70%)", opacity: 0.28, animationDuration: "22s" }}
        />

        <div className="relative z-[2] mx-auto max-w-[1000px]">
          <div className="mb-6 text-center">
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              <span className="text-2xl sm:text-3xl">🃏</span>
              <h1 className="m-0 text-2xl font-bold leading-none tracking-tight sm:text-[34px]">Memory Duel</h1>
            </div>
            <p className="mt-1.5 text-sm font-normal text-[#B7AFD6] sm:text-[15px]">
              Two players. Flip smart — or take the penalty.
            </p>
          </div>

          <div className="duel-panel mx-auto mt-2 max-w-[560px] bg-white/5 p-5 shadow-[0_24px_60px_rgba(10,5,30,0.4)] sm:p-7">
            {error && (
              <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <label className="mb-2.5 block text-[13px] font-semibold uppercase tracking-wide text-[#B7AFD6]">
              Players <span className="text-[#FF5C8A]">*</span>
            </label>
            <div className="mb-1.5 flex flex-col gap-3 sm:flex-row">
              <div
                className={`flex flex-1 items-center gap-2.5 rounded-2xl border bg-[#FF5C8A1f] px-3.5 ${
                  attempted && !p1Name.trim() ? "border-red-400" : "border-[#FF5C8A66]"
                }`}
              >
                <span className="h-3 w-3 flex-none rounded-full bg-[#FF5C8A] shadow-[0_0_10px_#FF5C8A]" />
                <input
                  value={p1Name}
                  onChange={(e) => setP1Name(e.target.value)}
                  placeholder="Player 1 name"
                  maxLength={14}
                  required
                  className="flex-1 bg-transparent py-3.5 text-base font-semibold text-white outline-none placeholder:text-white/40"
                />
              </div>
              <div
                className={`flex flex-1 items-center gap-2.5 rounded-2xl border bg-[#4DD4FF1f] px-3.5 ${
                  attempted && !p2Name.trim() ? "border-red-400" : "border-[#4DD4FF66]"
                }`}
              >
                <span className="h-3 w-3 flex-none rounded-full bg-[#4DD4FF] shadow-[0_0_10px_#4DD4FF]" />
                <input
                  value={p2Name}
                  onChange={(e) => setP2Name(e.target.value)}
                  placeholder="Player 2 name"
                  maxLength={14}
                  required
                  className="flex-1 bg-transparent py-3.5 text-base font-semibold text-white outline-none placeholder:text-white/40"
                />
              </div>
            </div>
            <p className="mb-6 text-xs text-[#8F86B8]">Both names are required to start a duel.</p>

            <label className="mb-2.5 block text-[13px] font-semibold uppercase tracking-wide text-[#B7AFD6]">
              Card style
            </label>
            <div className="mb-6 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
              {THEMES.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTheme(t.key)}
                  className={`flex flex-col items-center justify-center rounded-2xl border-2 py-3 transition-all sm:py-3.5 ${
                    theme === t.key ? "border-[#B98CFF] bg-[#7C5CFF40]" : "border-white/10 bg-white/5"
                  }`}
                >
                  <span className="text-2xl leading-none sm:text-[26px]">{t.sample}</span>
                  <span className="mt-1.5 text-xs font-semibold">{t.label}</span>
                </button>
              ))}
            </div>

            <label className="mb-2.5 block text-[13px] font-semibold uppercase tracking-wide text-[#B7AFD6]">
              Board size
            </label>
            <div className="mb-7 grid grid-cols-3 gap-2 sm:gap-2.5">
              {(Object.keys(GRIDS) as GridKey[]).map((key) => {
                const g = GRIDS[key];
                return (
                  <button
                    key={key}
                    onClick={() => setGridKey(key)}
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 px-1 py-3 transition-all sm:py-4 ${
                      gridKey === key ? "border-[#B98CFF] bg-[#7C5CFF40]" : "border-white/10 bg-white/5"
                    }`}
                  >
                    <span className="text-sm font-bold sm:text-[17px]">{g.label}</span>
                    <span className="mt-0.5 text-center text-[10px] font-medium text-[#B7AFD6] sm:text-xs">{g.detail}</span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={handleStart}
              disabled={starting}
              className="duel-btn-primary w-full rounded-2xl py-4 text-lg font-bold disabled:opacity-60"
            >
              {starting ? "Starting…" : "Start the duel →"}
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="mx-auto mt-4 block text-sm font-medium text-[#B7AFD6] underline decoration-[#B7AFD6]/50 underline-offset-4 hover:text-white"
            >
              ⚙ Additional settings
            </button>
          </div>
        </div>

        {showSettings && (
          <div className="fixed inset-0 z-[55] flex items-center justify-center bg-[#0c071c]/72 p-6 backdrop-blur-md">
            <div className="duel-panel max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-[26px] bg-[#1e163afa] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.5)] sm:p-[30px]">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="m-0 text-xl font-bold">⚙ Additional settings</h2>
                <button
                  onClick={() => setShowSettings(false)}
                  className="h-8 w-8 rounded-[10px] bg-white/10 text-lg text-[#B7AFD6] hover:bg-white/20"
                >
                  ✕
                </button>
              </div>

              <div className="flex items-center justify-between gap-3.5 border-b border-white/10 py-3.5">
                <div>
                  <div className="text-[15px] font-semibold">Penalty limit</div>
                  <div className="text-xs text-[#B7AFD6]">Reach this many and you lose.</div>
                </div>
                <div className="flex flex-none items-center gap-3.5">
                  <button
                    onClick={() => setPenaltyLimit((n) => Math.max(1, n - 1))}
                    className="h-[34px] w-[34px] rounded-[10px] border border-white/20 bg-white/5 text-xl font-bold leading-none hover:bg-white/15"
                  >
                    −
                  </button>
                  <span className="min-w-[26px] text-center text-xl font-bold">{penaltyLimit}</span>
                  <button
                    onClick={() => setPenaltyLimit((n) => Math.min(10, n + 1))}
                    className="h-[34px] w-[34px] rounded-[10px] border border-white/20 bg-white/5 text-xl font-bold leading-none hover:bg-white/15"
                  >
                    +
                  </button>
                </div>
              </div>

              <ToggleRow
                title="Winner goes again"
                subtitle="Keep your turn after a match."
                on={matchGoAgain}
                onToggle={() => setMatchGoAgain((v) => !v)}
              />
              <ToggleRow
                title="Confetti celebrations"
                subtitle="Bursts on matches and wins."
                on={confetti}
                onToggle={() => setConfetti((v) => !v)}
                last
              />

              <button
                onClick={() => setShowSettings(false)}
                className="duel-btn-primary mt-5 w-full rounded-2xl py-3.5 text-base font-bold"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {showWelcome && <RulesModal onClose={() => setShowWelcome(false)} />}
      </div>
    </div>
  );
}

function ToggleRow({
  title,
  subtitle,
  on,
  onToggle,
  last,
}: {
  title: string;
  subtitle: string;
  on: boolean;
  onToggle: () => void;
  last?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between gap-3.5 py-3.5 ${last ? "" : "border-b border-white/10"}`}>
      <div>
        <div className="text-[15px] font-semibold">{title}</div>
        <div className="text-xs text-[#B7AFD6]">{subtitle}</div>
      </div>
      <button
        onClick={onToggle}
        className="relative h-7 w-12 flex-none rounded-full transition-colors"
        style={{ background: on ? "#45E0A8" : "rgba(255,255,255,.15)" }}
      >
        <span
          className="absolute left-[3px] top-[3px] h-[22px] w-[22px] rounded-full bg-white transition-transform"
          style={{ transform: on ? "translateX(20px)" : "translateX(0)" }}
        />
      </button>
    </div>
  );
}
