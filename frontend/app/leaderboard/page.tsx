"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError, GameStats, LeaderboardEntry } from "@/lib/api";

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
    <div className="space-y-8">
      <h1 className="text-xl font-semibold">Leaderboard</h1>
      {error && (
        <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      {stats && (
        <div className="grid grid-cols-3 gap-4 text-sm">
          <StatTile label="Completed games" value={stats.totalCompletedGames} />
          <StatTile label="Avg. duration" value={`${Math.round(stats.avgDurationMs / 1000)}s`} />
          <StatTile label="Avg. moves / game" value={stats.avgMovesPerGame} />
        </div>
      )}

      <table className="w-full border-collapse overflow-hidden rounded border border-slate-200 bg-white text-sm">
        <thead className="bg-slate-100 text-left">
          <tr>
            <th className="px-3 py-2">Player</th>
            <th className="px-3 py-2">Games</th>
            <th className="px-3 py-2">Wins</th>
            <th className="px-3 py-2">Win rate</th>
            <th className="px-3 py-2">Total pairs</th>
            <th className="px-3 py-2">Avg pairs / game</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.playerId} className="border-t border-slate-200">
              <td className="px-3 py-2 font-medium">{r.name}</td>
              <td className="px-3 py-2">{r.totalGames}</td>
              <td className="px-3 py-2">{r.totalWins}</td>
              <td className="px-3 py-2">{(r.winRate * 100).toFixed(0)}%</td>
              <td className="px-3 py-2">{r.totalPairsWon}</td>
              <td className="px-3 py-2">{r.avgPairsPerGame}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="px-3 py-4 text-center text-slate-500">
                No completed games yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded border border-slate-200 bg-white p-4">
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-slate-500">{label}</div>
    </div>
  );
}
