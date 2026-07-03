"use client";

import { use, useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { api, ApiRequestError, GameDetail } from "@/lib/api";
import { sound } from "@/lib/sound";
import { duel } from "@/app/fonts";
import DuelConfetti, { DuelConfettiHandle } from "@/components/DuelConfetti";
import RulesModal from "@/components/RulesModal";

const POLL_MS = 1500;
const MISMATCH_REVEAL_MS = 850;

const SLOT_COLOR = ["#FF5C8A", "#4DD4FF"] as const;

export default function GameBoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [game, setGame] = useState<GameDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flipping, setFlipping] = useState(false);
  const [message, setMessage] = useState("");
  const [showWelcome, setShowWelcome] = useState(true);

  const [revealOverride, setRevealOverride] = useState<Record<string, { face: string | null; sub: string | null; color: string | null }>>({});
  const [shakeIds, setShakeIds] = useState<string[]>([]);
  const [poppedIds, setPoppedIds] = useState<string[]>([]);
  const [floatIds, setFloatIds] = useState<string[]>([]);
  const prevStatus = useRef<string | null>(null);
  const confettiRef = useRef<DuelConfettiHandle | null>(null);
  const confettiEnabled = useRef(true);
  // On desktop-sized viewports the board is capped to fit the screen with
  // no scrolling (see gridMax below). Below that, the layout stacks
  // vertically and scrolls instead, so the height cap is dropped. Starts
  // undefined (matches the server-rendered, unconstrained markup) and is
  // only set after mount to avoid a hydration mismatch.
  const [desktopLayout, setDesktopLayout] = useState(false);

  useEffect(() => {
    const check = () => setDesktopLayout(window.innerWidth >= 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    confettiEnabled.current = typeof window !== "undefined" && localStorage.getItem("duel:confetti") !== "0";
  }, []);

  const refresh = useCallback(async () => {
    try {
      const g = await api.getGame(id);
      setGame(g);
      return g;
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load game");
      return null;
    }
  }, [id]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (game && game.status === "completed" && prevStatus.current !== "completed") {
      sound.win();
      if (confettiEnabled.current) confettiRef.current?.fire("win");
    }
    if (game) prevStatus.current = game.status;
  }, [game]);

  useEffect(() => {
    if (game && game.status === "active" && !message) {
      const current = game.players.find((p) => p.playerId === game.currentTurnPlayerId);
      setMessage(`${current?.name ?? "Player"}, you're up — flip a card.`);
    }
    // Only seed the initial banner text once per game load; every later
    // update to `message` comes from an explicit action in handleFlip/handleStop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?._id]);

  async function handleFlip(cardId: string) {
    if (!game || game.status !== "active" || flipping) return;
    const playerId = game.currentTurnPlayerId;
    if (!playerId) return;
    const actingName = game.players.find((p) => p.playerId === playerId)?.name ?? "Player";
    const otherName = game.players.find((p) => p.playerId !== playerId)?.name ?? "Opponent";

    setError(null);
    setFlipping(true);
    try {
      const res = await api.flipCard(id, playerId, cardId);
      sound.flip();

      if (res.phase === "first-flip") {
        setMessage(`${actingName}: flip a second card to match, or play safe.`);
        await refresh();
      } else if (res.wasMatch) {
        sound.match();
        const ids = res.cards.map((c) => c._id);
        setPoppedIds(ids);
        setFloatIds(ids);
        if (confettiEnabled.current) confettiRef.current?.fire("match");
        const fresh = await refresh();
        setTimeout(() => setPoppedIds([]), 650);
        setTimeout(() => setFloatIds([]), 1000);
        if (res.gameStatus !== "completed") {
          const goAgain = fresh?.matchGoAgain ?? true;
          setMessage(`${actingName} found a pair! ${goAgain ? "Go again 🎉" : otherName + "'s turn."}`);
        }
      } else {
        sound.mismatch();
        const overrides: Record<string, { face: string | null; sub: string | null; color: string | null }> = {};
        res.cards.forEach((c) => {
          overrides[c._id] = { face: c.displayFace, sub: c.displaySub, color: c.displayColor };
        });
        setRevealOverride(overrides);
        setShakeIds(res.cards.map((c) => c._id));
        await new Promise((r) => setTimeout(r, MISMATCH_REVEAL_MS));
        setRevealOverride({});
        setShakeIds([]);
        const fresh = await refresh();
        if (res.gameStatus !== "completed") {
          const penalties = fresh?.players.find((p) => p.playerId === playerId)?.penalties ?? "?";
          const limit = fresh?.penaltyLimit ?? "?";
          setMessage(`No match — ${actingName} takes a penalty (${penalties}/${limit}). ${otherName}'s turn.`);
        }
      }
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to flip card");
    } finally {
      setFlipping(false);
    }
  }

  async function handleStop() {
    if (!game || game.status !== "active" || flipping) return;
    const playerId = game.currentTurnPlayerId;
    if (!playerId) return;
    const actingName = game.players.find((p) => p.playerId === playerId)?.name ?? "Player";
    const otherName = game.players.find((p) => p.playerId !== playerId)?.name ?? "Opponent";

    setError(null);
    setFlipping(true);
    try {
      await api.stopTurn(id, playerId);
      setMessage(`${actingName} played it safe. ${otherName}'s turn.`);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to pass the turn");
    } finally {
      setFlipping(false);
    }
  }

  async function handleNewGame() {
    try {
      await api.cancelGame(id);
    } catch {
      // best-effort - the game may already be completed/gone; still navigate away
    }
    router.push("/");
  }

  async function handleRematch() {
    if (!game) return;
    setError(null);
    try {
      const [p1, p2] = [...game.players].sort((a, b) => a.turnOrder - b.turnOrder);
      const next = await api.createDuel({
        p1Name: p1.name,
        p2Name: p2.name,
        rows: game.boardSize.rows,
        cols: game.boardSize.cols,
        theme: game.theme,
        penaltyLimit: game.penaltyLimit,
        matchGoAgain: game.matchGoAgain,
      });
      router.push(`/games/${next._id}`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to start a rematch");
    }
  }

  if (!game) {
    return (
      <div className={`duel-scope flex min-h-screen items-center justify-center px-5 ${duel.variable}`}>
        <p className="text-[#B7AFD6]">{error || "Loading…"}</p>
      </div>
    );
  }

  const [p1, p2] = [...game.players].sort((a, b) => a.turnOrder - b.turnOrder);
  const cols = game.boardSize.cols;
  const totalPairs = (game.boardSize.rows * game.boardSize.cols) / 2;
  const oneFlipped = game.cards.filter((c) => c.isFlipped && !c.isMatched).length === 1;
  const activeColor = game.currentTurnPlayerId === p1.playerId ? SLOT_COLOR[0] : SLOT_COLOR[1];

  const fMain = cols >= 10 ? "clamp(11px,2.4vw,20px)" : cols >= 8 ? "clamp(15px,3.2vw,26px)" : "clamp(20px,4.4vw,34px)";
  const fSub = cols >= 10 ? "clamp(10px,2.1vw,17px)" : cols >= 8 ? "clamp(13px,2.8vw,22px)" : "clamp(17px,3.6vw,28px)";
  const bGap = cols >= 10 ? "6px" : cols >= 8 ? "8px" : "12px";
  const bMax = cols >= 10 ? "780px" : cols >= 8 ? "720px" : "640px";

  const winners = game.players.filter((p) => game.winnerIds.includes(p.playerId));
  const isTie = game.status === "completed" && winners.length !== 1;
  const winner = winners.length === 1 ? winners[0] : null;
  const loser = winner ? game.players.find((p) => p.playerId !== winner.playerId) : null;

  // On desktop the grid is capped by both width and available viewport
  // height so the whole board fits with no scrolling. On narrower/shorter
  // screens (stacked layout, see below) only the width cap applies and the
  // page scrolls instead - cramming a 10x10 board's height into a phone
  // screen would make every card unusably tiny.
  const gridMax = desktopLayout ? `min(${bMax}, calc(100vh - 260px))` : bMax;

  return (
    <div
      className={`duel-scope fixed inset-0 flex flex-col overflow-y-auto px-3 py-3 sm:px-5 sm:py-4 md:overflow-hidden ${duel.variable}`}
    >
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

      <DuelConfetti ref={confettiRef} />

      <div className="relative z-[2] mx-auto w-full max-w-[1000px] flex-none pr-20 text-center sm:pr-24">
        <div className="flex items-center justify-center gap-2 sm:gap-2.5">
          <span className="text-xl sm:text-2xl">🃏</span>
          <h1 className="m-0 text-xl font-bold leading-none tracking-tight sm:text-2xl">Memory Duel</h1>
        </div>
        <p className="mt-1 hidden text-xs font-normal text-[#B7AFD6] sm:block">Two players. Flip smart — or take the penalty.</p>
        <button
          onClick={handleNewGame}
          className="duel-btn-ghost absolute right-0 top-0 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold sm:px-3.5 sm:py-2 sm:text-xs"
        >
          New game
        </button>
      </div>

      {error && (
        <div className="relative z-[2] mx-auto mt-3 w-full max-w-[1000px] flex-none rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="relative z-[2] mx-auto flex w-full min-h-0 max-w-[1240px] flex-1 flex-col items-center justify-center gap-3 md:flex-row md:gap-4">
        <div className="flex w-full gap-3 md:w-52 md:flex-none md:gap-0 xl:w-60">
          <div className="flex-1 md:flex-none">
            <PlayerPanel
              player={p1}
              color={SLOT_COLOR[0]}
              align="left"
              active={game.status === "active" && game.currentTurnPlayerId === p1.playerId}
              dimmed={game.status === "active" && game.currentTurnPlayerId !== p1.playerId}
              limit={game.penaltyLimit}
            />
          </div>
          <div className="flex-1 md:hidden">
            <PlayerPanel
              player={p2}
              color={SLOT_COLOR[1]}
              align="right"
              active={game.status === "active" && game.currentTurnPlayerId === p2.playerId}
              dimmed={game.status === "active" && game.currentTurnPlayerId !== p2.playerId}
              limit={game.penaltyLimit}
            />
          </div>
        </div>

        <div className="flex h-full min-h-0 w-full max-w-[820px] flex-1 flex-col items-center justify-center gap-3">
          {game.status === "active" && (
            <div
              className="mx-auto flex w-full max-w-[640px] flex-none flex-col items-center justify-center gap-2 rounded-2xl border px-4.5 py-3 transition-all"
              style={{
                background: game.currentTurnPlayerId === p1.playerId ? "rgba(255,92,138,.1)" : "rgba(77,212,255,.1)",
                borderColor: game.currentTurnPlayerId === p1.playerId ? "rgba(255,92,138,.3)" : "rgba(77,212,255,.3)",
              }}
            >
              <span className="text-center text-sm font-semibold sm:text-[15px]">{message}</span>
              {oneFlipped && (
                <div className="mt-0.5 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
                  <span className="text-xs font-semibold text-[#FFC94D]">⚠ A wrong 2nd flip = penalty</span>
                  <button onClick={handleStop} disabled={flipping} className="duel-btn-ghost rounded-[10px] px-4 py-2 text-[13px] font-bold">
                    Play it safe → pass turn
                  </button>
                </div>
              )}
            </div>
          )}

          <div
            className="mx-auto grid w-full min-h-0 flex-none"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, gap: bGap, maxWidth: gridMax, maxHeight: gridMax }}
          >
            {game.cards.map((card) => {
              const override = revealOverride[card._id];
              const faceUp = override !== undefined || card.isFlipped || card.isMatched;
              const face = override?.face ?? card.displayFace;
              const sub = override?.sub ?? card.displaySub;
              const color = override?.color ?? card.displayColor;
              const isShaking = shakeIds.includes(card._id);
              const isPopping = poppedIds.includes(card._id);
              const isFloating = floatIds.includes(card._id);
              const selected = faceUp && !card.isMatched;
              // The lone face-up, unresolved card mid-turn: single-click is
              // a no-op on it (it's already flipped), but double-clicking it
              // is a shortcut for "Play it safe" - flip it back with no
              // penalty instead of risking a second, mismatching flip.
              const disabled = card.isMatched || game.status !== "active" || flipping;

              return (
                <button
                  key={card._id}
                  disabled={disabled}
                  onClick={() => { if (!selected) handleFlip(card._id); }}
                  onDoubleClick={() => { if (selected) handleStop(); }}
                  className="card-scene relative aspect-square disabled:cursor-default"
                >
                  {isFloating && (
                    <span className="float-up pointer-events-none absolute left-1/2 top-0 z-10 text-sm font-bold text-emerald-400">
                      +1
                    </span>
                  )}
                  <div
                    className={`card-inner ${faceUp ? "is-flipped" : ""} ${isShaking ? "card-shake" : ""} ${
                      isPopping ? "duel-card-pop" : ""
                    }`}
                  >
                    <div
                      className="card-face flex items-center justify-center rounded-2xl"
                      style={{
                        background: "linear-gradient(135deg,#7C5CFF,#FF5C8A)",
                        boxShadow: "0 6px 18px rgba(15,8,40,.4), inset 0 0 0 2px rgba(255,255,255,.16)",
                        opacity: card.isMatched ? 0.3 : 1,
                        transform: card.isMatched ? "scale(0.9)" : "scale(1)",
                        transition: "opacity .45s, transform .45s",
                      }}
                    >
                      <span style={{ fontSize: "clamp(16px,3.6vw,32px)", color: "rgba(255,255,255,.9)", textShadow: "0 2px 6px rgba(0,0,0,.2)" }}>✦</span>
                    </div>
                    <div
                      className="card-face card-face-back flex flex-col items-center justify-center rounded-2xl bg-white leading-none"
                      style={{
                        boxShadow: selected ? `0 0 0 4px ${activeColor}, 0 10px 24px rgba(15,8,40,.35)` : "0 6px 16px rgba(15,8,40,.3)",
                        opacity: card.isMatched ? 0.3 : 1,
                        // card-face-back's class rule supplies the base
                        // rotateY(180deg) - it must stay in this inline
                        // transform too, since inline style replaces (not
                        // merges with) the class's transform property.
                        transform: card.isMatched ? "rotateY(180deg) scale(0.9)" : "rotateY(180deg) scale(1)",
                        transition: "opacity .45s, transform .45s",
                      }}
                    >
                      <span style={{ fontSize: fMain, fontWeight: 700, color: color ?? "#1B1730" }}>{face}</span>
                      {sub && (
                        <span style={{ fontSize: fSub, fontWeight: 700, color: color ?? "#1B1730", marginTop: -2 }}>{sub}</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="flex-none text-center text-xs text-[#8F86B8]">
            {totalPairs} pairs · {game.theme} theme
          </p>
        </div>

        <div className="hidden md:block md:w-52 md:flex-none xl:w-60">
          <PlayerPanel
            player={p2}
            color={SLOT_COLOR[1]}
            align="right"
            active={game.status === "active" && game.currentTurnPlayerId === p2.playerId}
            dimmed={game.status === "active" && game.currentTurnPlayerId !== p2.playerId}
            limit={game.penaltyLimit}
          />
        </div>
      </div>

      {game.status === "completed" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c071c]/72 p-6 backdrop-blur-md">
            <div className="duel-panel max-h-[90vh] w-full max-w-[440px] overflow-y-auto bg-[#1e163af5] p-6 text-center shadow-[0_30px_80px_rgba(0,0,0,0.5)] sm:p-[34px]">
              <div className="text-[52px] leading-none">{isTie ? "🤝" : "🏆"}</div>
              <h2
                className="mb-1 mt-3.5 text-2xl font-bold"
                style={{ color: isTie ? "#FFC94D" : winner?.playerId === p1.playerId ? SLOT_COLOR[0] : SLOT_COLOR[1] }}
              >
                {isTie ? "It's a tie!" : `${winner?.name} wins!`}
              </h2>
              <p className="mb-5 text-[15px] text-[#B7AFD6]">
                {isTie
                  ? `Both players finished with ${p1.pairsWon} pairs.`
                  : game.endReason === "penalty"
                    ? `${loser?.name} hit ${game.penaltyLimit} penalties.`
                    : "Most pairs on the board."}
              </p>
              <div className="mb-6.5 flex gap-3">
                <div className="flex-1 rounded-2xl border border-[#FF5C8A59] bg-[#FF5C8A1f] p-3.5">
                  <div className="truncate text-[13px] font-semibold text-[#B7AFD6]">{p1.name}</div>
                  <div className="text-[30px] font-bold text-[#FF5C8A]">{p1.pairsWon}</div>
                </div>
                <div className="flex-1 rounded-2xl border border-[#4DD4FF59] bg-[#4DD4FF1f] p-3.5">
                  <div className="truncate text-[13px] font-semibold text-[#B7AFD6]">{p2.name}</div>
                  <div className="text-[30px] font-bold text-[#4DD4FF]">{p2.pairsWon}</div>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={handleRematch} className="duel-btn-primary flex-1 rounded-2xl py-3.5 text-base font-bold">
                  Rematch
                </button>
                <button onClick={() => router.push("/")} className="duel-btn-ghost rounded-2xl px-4.5 py-3.5 text-base font-semibold">
                  New setup
                </button>
              </div>
            </div>
          </div>
        )}

      {showWelcome && <RulesModal onClose={() => setShowWelcome(false)} />}
    </div>
  );
}

function PlayerPanel({
  player,
  color,
  align,
  active,
  dimmed,
  limit,
}: {
  player: { playerId: string; name: string; pairsWon: number; penalties: number };
  color: string;
  align: "left" | "right";
  active: boolean;
  dimmed: boolean;
  limit: number;
}) {
  const pips = Array.from({ length: limit }, (_, i) => i < player.penalties);
  const justify = align === "right" ? "justify-end" : "justify-start";

  return (
    <div
      className={`rounded-[18px] border p-4 transition-all duration-300 ${align === "right" ? "text-right" : "text-left"} ${
        active ? "duel-pulse-active scale-105" : ""
      } ${dimmed ? "scale-95 opacity-50 saturate-50" : ""}`}
      style={{
        background: active ? (align === "left" ? "rgba(255,92,138,.18)" : "rgba(77,212,255,.18)") : "rgba(255,255,255,.05)",
        borderColor: active ? color : "rgba(255,255,255,.08)",
        borderWidth: active ? 2 : 1,
        boxShadow: active ? `0 0 40px ${align === "left" ? "rgba(255,92,138,.55)" : "rgba(77,212,255,.55)"}, 0 0 0 1px ${color}` : "none",
      }}
    >
      {active && (
        <div
          className={`mb-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white ${justify}`}
          style={{ background: color }}
        >
          <span className="h-1.5 w-1.5 flex-none animate-pulse rounded-full bg-white" />
          Current turn
        </div>
      )}

      <div className={`flex min-w-0 items-center gap-2 ${justify}`}>
        {align === "left" && <span className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: color }} />}
        <span className="truncate text-[16px] font-bold">{player.name}</span>
        {align === "right" && <span className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: color }} />}
      </div>

      <div className="mt-1 text-[32px] font-bold leading-none" style={{ color }}>
        {player.pairsWon}
      </div>

      <div className="mt-3 text-[11px] font-semibold tracking-wide text-[#B7AFD6]">PENALTIES</div>
      <div className={`mt-1.5 flex flex-wrap gap-1.5 ${justify}`}>
        {pips.map((filled, i) => (
          <span
            key={i}
            className="h-[13px] w-[13px] flex-none rounded"
            style={{
              background: filled ? "#FF6B6B" : "rgba(255,255,255,.12)",
              boxShadow: filled ? "0 0 8px rgba(255,107,107,.6)" : "none",
            }}
          />
        ))}
      </div>
    </div>
  );
}
