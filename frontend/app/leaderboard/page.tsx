"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiRequestError, GameStats, LeaderboardEntry } from "@/lib/api";
import Avatar from "@/components/Avatar";

const MEDALS = ["🥇", "🥈", "🥉"];

export default function LeaderboardPage() {
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [stats, setStats] = useState<GameStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getLeaderboard(), api.getGameStats()])
      .then(([lb, s]) => {
        setRows(lb);
        setStats(s);
      })
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Failed to load leaderboard"));
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
        <span>🃏</span> Memory Duel
      </Link>
      <div className="fade-in-up">
        <p className="text-sm font-medium uppercase tracking-widest text-violet-400">Hall of fame</p>
        <h1 className="font-display text-4xl font-semibold text-white">Leaderboard</h1>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      {stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatTile icon="🏁" label="Completed games" value={stats.totalCompletedGames} />
          <StatTile icon="⏱️" label="Avg. duration" value={`${Math.round(stats.avgDurationMs / 1000)}s`} />
          <StatTile icon="🔁" label="Avg. moves / game" value={stats.avgMovesPerGame} />
        </div>
      )}

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-500">
          No completed games yet — finish a match to appear here.
        </p>
      ) : (
        <div className="glass fade-in-up divide-y divide-white/5 overflow-hidden">
          {rows.map((r, i) => (
            <div key={r.playerId} className="flex items-center gap-4 px-5 py-4">
              <div className="w-8 shrink-0 text-center font-display text-lg font-semibold text-slate-400">
                {MEDALS[i] ?? i + 1}
              </div>
              <Avatar id={r.playerId} name={r.name} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                  <span className="truncate font-display font-semibold text-white">{r.name}</span>
                  <span className="text-xs text-slate-400">
                    {r.totalWins}/{r.totalGames} wins · {r.totalPairsWon} pairs · {r.avgPairsPerGame} avg
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all"
                    style={{ width: `${Math.round(r.winRate * 100)}%` }}
                  />
                </div>
              </div>
              <div className="w-14 shrink-0 text-right font-display text-lg font-semibold text-white">
                {Math.round(r.winRate * 100)}%
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatTile({ icon, label, value }: { icon: string; label: string; value: string | number }) {
  return (
    <div className="glass fade-in-up p-4 text-center sm:text-left">
      <div className="text-2xl">{icon}</div>
      <div className="font-display mt-1 text-2xl font-semibold text-white">{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
}
