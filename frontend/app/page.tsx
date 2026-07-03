"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiRequestError, Game, Player } from "@/lib/api";
import Avatar from "@/components/Avatar";
import StatusBadge from "@/components/StatusBadge";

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

  const waitingOrActive = games.filter((g) => g.status === "waiting" || g.status === "active");
  const finished = games.filter((g) => g.status === "completed" || g.status === "cancelled");

  return (
    <div className="space-y-10">
      <div className="fade-in-up">
        <p className="text-sm font-medium uppercase tracking-widest text-violet-400">Welcome back</p>
        <h1 className="font-display text-4xl font-semibold text-white">Find a table, flip some cards 🎴</h1>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      <section className="glass fade-in-up p-6">
        <h2 className="font-display mb-4 text-xl font-semibold text-white">🎲 Create a game</h2>
        {players.length === 0 ? (
          <p className="text-sm text-slate-400">
            No players yet — add one on the{" "}
            <a className="text-violet-400 underline hover:text-violet-300" href="/players">
              Players
            </a>{" "}
            page first.
          </p>
        ) : (
          <form onSubmit={handleCreateGame} className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col text-sm text-slate-300">
              Host player
              <select
                className="input-game mt-1.5"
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
            <label className="flex flex-col text-sm text-slate-300">
              Rows
              <input
                type="number"
                min={2}
                max={6}
                className="input-game mt-1.5 w-20"
                value={rows}
                onChange={(e) => setRows(Number(e.target.value))}
              />
            </label>
            <label className="flex flex-col text-sm text-slate-300">
              Cols
              <input
                type="number"
                min={2}
                max={6}
                className="input-game mt-1.5 w-20"
                value={cols}
                onChange={(e) => setCols(Number(e.target.value))}
              />
            </label>
            <span className="rounded-full bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-400">
              {(rows * cols) / 2} pairs · {rows * cols} cards
            </span>
            <button type="submit" className="btn-primary">
              Create game
            </button>
          </form>
        )}
      </section>

      <section className="fade-in-up">
        <h2 className="font-display mb-4 text-xl font-semibold text-white">Tables</h2>
        {waitingOrActive.length === 0 && finished.length === 0 && (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-500">
            No games yet — create the first one above. 👆
          </p>
        )}

        {waitingOrActive.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {waitingOrActive.map((g) => (
              <GameCard
                key={g._id}
                game={g}
                players={players}
                joinPlayerId={joinPlayerId[g._id] || ""}
                onJoinPlayerChange={(pid) => setJoinPlayerId({ ...joinPlayerId, [g._id]: pid })}
                onJoin={() => handleJoin(g._id)}
                onStart={() => handleStart(g._id)}
              />
            ))}
          </div>
        )}

        {finished.length > 0 && (
          <>
            <h3 className="mb-3 mt-8 text-sm font-medium uppercase tracking-wide text-slate-500">Past games</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {finished.map((g) => (
                <GameCard key={g._id} game={g} players={players} joinPlayerId="" onJoinPlayerChange={() => {}} onJoin={() => {}} onStart={() => {}} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function GameCard({
  game: g,
  players,
  joinPlayerId,
  onJoinPlayerChange,
  onJoin,
  onStart,
}: {
  game: Game;
  players: Player[];
  joinPlayerId: string;
  onJoinPlayerChange: (id: string) => void;
  onJoin: () => void;
  onStart: () => void;
}) {
  return (
    <div className="glass glass-hover p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-lg font-semibold text-white">
          {g.boardSize.rows}×{g.boardSize.cols} board
        </span>
        <StatusBadge status={g.status} />
      </div>

      <div className="mt-3 flex items-center -space-x-2">
        {g.players.length === 0 && <span className="text-sm text-slate-500">No players yet</span>}
        {g.players.map((p) => (
          <div key={p.playerId} className="group relative">
            <Avatar id={p.playerId} name={p.name} size={34} ring />
          </div>
        ))}
        {g.players.length > 0 && (
          <span className="pl-4 text-xs text-slate-400">
            {g.players.map((p) => `${p.name} (${p.pairsWon})`).join(" · ")}
          </span>
        )}
      </div>

      {g.status === "waiting" && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <select
            className="input-game text-sm"
            value={joinPlayerId}
            onChange={(e) => onJoinPlayerChange(e.target.value)}
          >
            <option value="">Select player…</option>
            {players
              .filter((p) => !g.players.some((gp) => gp.playerId === p._id))
              .map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
          </select>
          <button onClick={onJoin} disabled={!joinPlayerId} className="btn-ghost text-sm">
            Join
          </button>
          {g.players.length >= 2 && (
            <button onClick={onStart} className="btn-primary text-sm">
              ▶ Start
            </button>
          )}
        </div>
      )}

      {g.status !== "waiting" && (
        <a href={`/games/${g._id}`} className="btn-ghost mt-4 inline-block text-sm">
          {g.status === "active" ? "▶ Continue watching" : "View recap"}
        </a>
      )}
    </div>
  );
}
