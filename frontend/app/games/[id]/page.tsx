"use client";

import { use, useEffect, useState, useCallback } from "react";
import { api, ApiRequestError, GameDetail } from "@/lib/api";

const POLL_MS = 1500;

export default function GameBoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const [game, setGame] = useState<GameDetail | null>(null);
  const [activePlayerId, setActivePlayerId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [flipping, setFlipping] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const g = await api.getGame(id);
      setGame(g);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load game");
    }
    // Data-fetching effect: this polls the REST backend, an external system,
    // which is a valid useEffect use case even though it sets state.
  }, [id]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (game && !activePlayerId && game.currentTurnPlayerId) {
      setActivePlayerId(game.currentTurnPlayerId);
    }
  }, [game, activePlayerId]);

  async function handleFlip(cardId: string) {
    if (!game || !activePlayerId || flipping) return;
    setError(null);
    setFlipping(true);
    try {
      await api.flipCard(id, activePlayerId, cardId);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to flip card");
    } finally {
      setFlipping(false);
    }
  }

  if (!game) {
    return <p className="text-sm text-slate-500">{error || "Loading…"}</p>;
  }

  const currentTurnPlayer = game.players.find((p) => p.playerId === game.currentTurnPlayerId);
  const winners = game.players.filter((p) => game.winnerIds.includes(p.playerId));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">
          {game.boardSize.rows}x{game.boardSize.cols} game
        </h1>
        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs uppercase tracking-wide text-slate-600">
          {game.status}
        </span>
      </div>

      {error && (
        <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      {game.status === "completed" ? (
        <div className="rounded border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {winners.length > 1 ? "It's a tie between " : "Winner: "}
          {winners.map((w) => w.name).join(", ")}
        </div>
      ) : (
        <div className="rounded border border-slate-200 bg-white px-4 py-3 text-sm">
          Turn: <span className="font-medium">{currentTurnPlayer?.name ?? "—"}</span>
        </div>
      )}

      {game.status === "active" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Acting as:</span>
          <select
            className="rounded border border-slate-300 px-2 py-1"
            value={activePlayerId}
            onChange={(e) => setActivePlayerId(e.target.value)}
          >
            {game.players.map((p) => (
              <option key={p.playerId} value={p.playerId}>
                {p.name}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-500">
            (single-machine demo: pick who is acting for each turn — a real deployment would use per-player auth)
          </span>
        </div>
      )}

      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${game.boardSize.cols}, minmax(0, 1fr))` }}
      >
        {game.cards.map((card) => {
          const faceUp = card.isFlipped || card.isMatched;
          return (
            <button
              key={card._id}
              disabled={faceUp || game.status !== "active"}
              onClick={() => handleFlip(card._id)}
              className={`flex aspect-square items-center justify-center rounded border text-lg font-semibold transition
                ${card.isMatched ? "border-emerald-300 bg-emerald-100 text-emerald-700" : ""}
                ${!faceUp && !card.isMatched ? "border-slate-300 bg-slate-700 text-slate-700 hover:bg-slate-600" : ""}
                ${faceUp && !card.isMatched ? "border-blue-300 bg-blue-100 text-blue-700" : ""}
              `}
            >
              {faceUp ? card.value : ""}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {game.players.map((p) => (
          <div key={p.playerId} className="rounded border border-slate-200 bg-white p-3 text-sm">
            <div className="font-medium">{p.name}</div>
            <div className="text-slate-500">{p.pairsWon} pairs</div>
          </div>
        ))}
      </div>

      <MoveHistory gameId={id} />
    </div>
  );
}

function MoveHistory({ gameId }: { gameId: string }) {
  const [moves, setMoves] = useState<Awaited<ReturnType<typeof api.listMoves>>>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await api.listMoves(gameId);
        if (!cancelled) setMoves(data);
      } catch {
        // move history is supplementary; ignore errors here
      }
    }
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [gameId]);

  if (moves.length === 0) return null;

  return (
    <details className="rounded border border-slate-200 bg-white p-3 text-sm">
      <summary className="cursor-pointer font-medium">Move history ({moves.length})</summary>
      <ul className="mt-2 space-y-1 text-slate-600">
        {moves.map((m) => (
          <li key={m._id}>
            #{m.turnNumber} — {m.playerId.name}: {m.wasMatch ? "match" : "no match"}
          </li>
        ))}
      </ul>
    </details>
  );
}
