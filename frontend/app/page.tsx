"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiRequestError, Game, Player } from "@/lib/api";

export default function LobbyPage() {
  const router = useRouter();
  const [players, setPlayers] = useState<Player[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [hostPlayerId, setHostPlayerId] = useState("");
  const [rows, setRows] = useState(2);
  const [cols, setCols] = useState(4);

  const [joinPlayerId, setJoinPlayerId] = useState<Record<string, string>>({});

  async function refresh() {
    try {
      const [p, g] = await Promise.all([api.listPlayers(), api.listGames()]);
      setPlayers(p);
      setGames(g);
      if (!hostPlayerId && p.length) setHostPlayerId(p[0]._id);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load lobby data");
    }
  }

  useEffect(() => {
    refresh();
    // Intentionally runs once on mount only; refresh() is also called
    // explicitly after each mutation (create/join/start).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateGame(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const game = await api.createGame({ rows, cols, hostPlayerId });
      await refresh();
      router.push(`/games/${game._id}`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to create game");
    }
  }

  async function handleJoin(gameId: string) {
    const playerId = joinPlayerId[gameId];
    if (!playerId) return;
    setError(null);
    try {
      await api.joinGame(gameId, playerId);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to join game");
    }
  }

  async function handleStart(gameId: string) {
    setError(null);
    try {
      await api.startGame(gameId);
      router.push(`/games/${gameId}`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to start game");
    }
  }

  return (
    <div className="space-y-10">
      {error && (
        <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      <section>
        <h1 className="mb-4 text-xl font-semibold">Create a game</h1>
        {players.length === 0 ? (
          <p className="text-sm text-slate-600">
            No players yet — add one on the <a className="underline" href="/players">Players</a> page first.
          </p>
        ) : (
          <form onSubmit={handleCreateGame} className="flex flex-wrap items-end gap-3 rounded border border-slate-200 bg-white p-4">
            <label className="flex flex-col text-sm">
              Host player
              <select
                className="mt-1 rounded border border-slate-300 px-2 py-1"
                value={hostPlayerId}
                onChange={(e) => setHostPlayerId(e.target.value)}
              >
                {players.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col text-sm">
              Rows
              <input
                type="number"
                min={2}
                max={6}
                className="mt-1 w-20 rounded border border-slate-300 px-2 py-1"
                value={rows}
                onChange={(e) => setRows(Number(e.target.value))}
              />
            </label>
            <label className="flex flex-col text-sm">
              Cols
              <input
                type="number"
                min={2}
                max={6}
                className="mt-1 w-20 rounded border border-slate-300 px-2 py-1"
                value={cols}
                onChange={(e) => setCols(Number(e.target.value))}
              />
            </label>
            <span className="text-xs text-slate-500">{(rows * cols) / 2} pairs, {rows * cols} cards</span>
            <button
              type="submit"
              className="rounded bg-slate-800 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
            >
              Create game
            </button>
          </form>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Games</h2>
        <div className="space-y-3">
          {games.map((g) => (
            <div key={g._id} className="rounded border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium">
                    {g.boardSize.rows}x{g.boardSize.cols} board
                  </span>{" "}
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs uppercase tracking-wide text-slate-600">
                    {g.status}
                  </span>
                </div>
                <a href={`/games/${g._id}`} className="text-sm text-blue-600 underline">
                  View
                </a>
              </div>
              <div className="mt-2 text-sm text-slate-600">
                Players: {g.players.map((p) => `${p.name} (${p.pairsWon})`).join(", ") || "none yet"}
              </div>

              {g.status === "waiting" && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    className="rounded border border-slate-300 px-2 py-1 text-sm"
                    value={joinPlayerId[g._id] || ""}
                    onChange={(e) => setJoinPlayerId({ ...joinPlayerId, [g._id]: e.target.value })}
                  >
                    <option value="">Select player to join…</option>
                    {players
                      .filter((p) => !g.players.some((gp) => gp.playerId === p._id))
                      .map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                  <button
                    onClick={() => handleJoin(g._id)}
                    className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50"
                  >
                    Join
                  </button>
                  {g.players.length >= 2 && (
                    <button
                      onClick={() => handleStart(g._id)}
                      className="rounded bg-emerald-600 px-3 py-1 text-sm font-medium text-white hover:bg-emerald-500"
                    >
                      Start game
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
          {games.length === 0 && <p className="text-sm text-slate-500">No games yet.</p>}
        </div>
      </section>
    </div>
  );
}
