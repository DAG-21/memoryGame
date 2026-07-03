"use client";

import { use, useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { api, ApiRequestError, GameDetail } from "@/lib/api";
import Avatar from "@/components/Avatar";
import StatusBadge from "@/components/StatusBadge";
import Confetti from "@/components/Confetti";
import { cardColor, playerColor } from "@/lib/theme";
import { sound } from "@/lib/sound";

const POLL_MS = 1500;
const MISMATCH_REVEAL_MS = 850;

export default function GameBoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const [game, setGame] = useState<GameDetail | null>(null);
  const [activePlayerId, setActivePlayerId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [flipping, setFlipping] = useState(false);

  const [revealOverride, setRevealOverride] = useState<Record<string, string>>({});
  const [shakeIds, setShakeIds] = useState<string[]>([]);
  const [poppedIds, setPoppedIds] = useState<string[]>([]);
  const [floatIds, setFloatIds] = useState<string[]>([]);
  const [celebrate, setCelebrate] = useState(false);
  const prevStatus = useRef<string | null>(null);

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

  useEffect(() => {
    if (game && game.status === "completed" && prevStatus.current !== "completed") {
      setCelebrate(true);
      sound.win();
    }
    if (game) prevStatus.current = game.status;
  }, [game]);

  async function handleFlip(cardId: string) {
    if (!game || !activePlayerId || flipping) return;
    setError(null);
    setFlipping(true);
    try {
      const res = await api.flipCard(id, activePlayerId, cardId);
      sound.flip();

      if (res.phase === "resolved") {
        if (res.wasMatch) {
          sound.match();
          const ids = res.cards.map((c) => c._id);
          setPoppedIds(ids);
          setFloatIds(ids);
          await refresh();
          setTimeout(() => setPoppedIds([]), 650);
          setTimeout(() => setFloatIds([]), 1000);
        } else {
          sound.mismatch();
          const overrides: Record<string, string> = {};
          res.cards.forEach((c) => {
            overrides[c._id] = c.value;
          });
          setRevealOverride(overrides);
          setShakeIds(res.cards.map((c) => c._id));
          await new Promise((r) => setTimeout(r, MISMATCH_REVEAL_MS));
          setRevealOverride({});
          setShakeIds([]);
          await refresh();
        }
      } else {
        await refresh();
      }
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
  const totalPairs = (game.boardSize.rows * game.boardSize.cols) / 2;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 fade-in-up">
        <h1 className="font-display text-2xl font-semibold text-white">
          {game.boardSize.rows}×{game.boardSize.cols} game
        </h1>
        <StatusBadge status={game.status} />
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      {game.status === "completed" ? (
        <div className="glass fade-in-up flex items-center gap-3 border-violet-400/30 px-5 py-4">
          <span className="text-2xl">🏆</span>
          <span className="text-white">
            {winners.length > 1 ? "It's a tie between " : "Winner: "}
            <span className="font-display font-semibold">{winners.map((w) => w.name).join(", ")}</span>
          </span>
        </div>
      ) : (
        <div
          className="glass fade-in-up flex items-center gap-3 px-5 py-4"
          style={currentTurnPlayer ? { borderColor: `${playerColor(currentTurnPlayer.playerId).ring}55` } : undefined}
        >
          {currentTurnPlayer && <Avatar id={currentTurnPlayer.playerId} name={currentTurnPlayer.name} size={36} />}
          <span className="text-slate-200">
            {game.status === "active" ? "Turn:" : "Host:"}{" "}
            <span className="font-display font-semibold text-white">{currentTurnPlayer?.name ?? "—"}</span>
          </span>
        </div>
      )}

      {game.status === "active" && (
        <div className="fade-in-up flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-400">Acting as:</span>
          <div className="flex gap-1.5">
            {game.players.map((p) => {
              const isSelected = activePlayerId === p.playerId;
              const isTurn = game.currentTurnPlayerId === p.playerId;
              return (
                <button
                  key={p.playerId}
                  onClick={() => setActivePlayerId(p.playerId)}
                  className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    isSelected ? "text-white shadow-lg" : "bg-white/5 text-slate-400 hover:bg-white/10"
                  }`}
                  style={isSelected ? { background: `linear-gradient(135deg, ${playerColor(p.playerId).from}, ${playerColor(p.playerId).to})` } : undefined}
                >
                  {isTurn && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 pulse-ring" />}
                  {p.name}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-slate-500">(single-machine demo — pass the device and switch who&apos;s acting)</span>
        </div>
      )}

      <div
        className="grid gap-2.5 sm:gap-3 fade-in-up"
        style={{ gridTemplateColumns: `repeat(${game.boardSize.cols}, minmax(0, 1fr))` }}
      >
        {game.cards.map((card) => {
          const overrideValue = revealOverride[card._id];
          const faceUp = overrideValue !== undefined || card.isFlipped || card.isMatched;
          const value = overrideValue ?? card.value;
          const disabled = faceUp || game.status !== "active" || flipping;
          const isShaking = shakeIds.includes(card._id);
          const isPopping = poppedIds.includes(card._id);
          const isFloating = floatIds.includes(card._id);

          return (
            <button
              key={card._id}
              disabled={disabled}
              onClick={() => handleFlip(card._id)}
              className="card-scene relative aspect-square disabled:cursor-default"
            >
              {isFloating && (
                <span className="float-up pointer-events-none absolute left-1/2 top-0 z-10 text-sm font-bold text-emerald-400">
                  +1
                </span>
              )}
              <div
                className={`card-inner ${faceUp ? "is-flipped" : ""} ${isShaking ? "card-shake" : ""} ${isPopping ? "card-pop" : ""}`}
              >
                <div
                  className={`card-face border ${
                    card.isMatched
                      ? "border-emerald-400/40 bg-emerald-400/10"
                      : "border-white/10 bg-gradient-to-br from-slate-800 to-slate-900 hover:from-slate-700 hover:to-slate-800"
                  }`}
                >
                  {!card.isMatched && <span className="font-display text-2xl text-violet-400/70">?</span>}
                  {card.isMatched && <span className="text-xl">✓</span>}
                </div>
                <div
                  className="card-face card-face-back border border-white/10"
                  style={{ background: value ? `${cardColor(value)}26` : undefined }}
                >
                  <span className="font-display text-2xl font-bold" style={{ color: value ? cardColor(value) : "#e2e8f0" }}>
                    {value}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {game.players.map((p) => {
          const isTurn = game.status === "active" && game.currentTurnPlayerId === p.playerId;
          return (
            <div
              key={p.playerId}
              className={`glass flex items-center gap-3 p-3 transition ${isTurn ? "border-white/30" : ""}`}
              style={isTurn ? { boxShadow: `0 0 0 2px ${playerColor(p.playerId).ring}55` } : undefined}
            >
              <Avatar id={p.playerId} name={p.name} size={36} />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-white">{p.name}</div>
                <div className="mt-1 flex gap-0.5">
                  {Array.from({ length: totalPairs }, (_, i) => (
                    <span
                      key={i}
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: i < p.pairsWon ? playerColor(p.playerId).ring : "rgba(148,163,184,0.2)" }}
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <MoveHistory gameId={id} />

      {celebrate && (
        <WinnerOverlay winners={winners} onClose={() => setCelebrate(false)} />
      )}
    </div>
  );
}

function WinnerOverlay({
  winners,
  onClose,
}: {
  winners: { playerId: string; name: string }[];
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <Confetti />
      <div className="glass scale-in relative z-10 mx-4 max-w-sm p-8 text-center">
        <div className="text-5xl">🏆</div>
        <h2 className="font-display mt-3 text-2xl font-semibold text-white">
          {winners.length > 1 ? "It's a tie!" : "We have a winner!"}
        </h2>
        <div className="mt-4 flex justify-center -space-x-3">
          {winners.map((w) => (
            <Avatar key={w.playerId} id={w.playerId} name={w.name} size={56} ring />
          ))}
        </div>
        <p className="font-display mt-3 text-lg font-medium text-white">{winners.map((w) => w.name).join(" & ")}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={onClose} className="btn-ghost text-sm">
            Keep watching
          </button>
          <Link href="/" className="btn-primary text-sm">
            Back to lobby
          </Link>
        </div>
      </div>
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
    <details className="glass fade-in-up p-4 text-sm">
      <summary className="cursor-pointer font-display font-medium text-white">Move history ({moves.length})</summary>
      <ul className="mt-3 space-y-1.5 text-slate-400">
        {moves.map((m) => (
          <li key={m._id} className="flex items-center gap-2">
            <span>{m.wasMatch ? "✅" : "❌"}</span>
            <span className="text-slate-500">#{m.turnNumber}</span>
            <span className="font-medium text-slate-300">{m.playerId.name}</span>
            <span>{m.wasMatch ? "matched a pair" : "no match"}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
