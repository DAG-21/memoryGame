const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export class ApiRequestError extends Error {}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
    cache: "no-store",
  });

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiRequestError(body.error || `Request to ${path} failed with status ${res.status}`);
  }
  return body as T;
}

export type Player = {
  _id: string;
  name: string;
  email?: string;
  createdAt: string;
};

export type GamePlayerSummary = {
  playerId: string;
  name: string;
  turnOrder: number;
  pairsWon: number;
  penalties: number;
};

export type Theme = "classic" | "emoji" | "symbols" | "numbers" | "shapes" | "cards";

export type Game = {
  _id: string;
  status: "waiting" | "active" | "completed" | "cancelled";
  mode: "lobby" | "duel";
  boardSize: { rows: number; cols: number };
  currentTurnPlayerId: string | null;
  winnerIds: string[];
  players: GamePlayerSummary[];
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  theme: Theme;
  penaltyLimit: number;
  matchGoAgain: boolean;
  endReason: "complete" | "penalty" | null;
};

export type CardView = {
  _id: string;
  position: number;
  value: string | null;
  isFlipped: boolean;
  isMatched: boolean;
  matchedBy: string | null;
  displayFace: string | null;
  displaySub: string | null;
  displayColor: string | null;
};

export type GameDetail = Game & { cards: CardView[] };

export type Move = {
  _id: string;
  playerId: { _id: string; name: string };
  cardIds: string[];
  wasMatch: boolean;
  turnNumber: number;
  timestamp: string;
};

export type LeaderboardEntry = {
  playerId: string;
  name: string;
  totalGames: number;
  totalWins: number;
  totalPairsWon: number;
  avgPairsPerGame: number;
  winRate: number;
};

export type GameStats = {
  totalCompletedGames: number;
  avgDurationMs: number;
  avgMovesPerGame: number;
};

type FlipResultCard = {
  _id: string;
  position: number;
  value: string;
  displayFace: string | null;
  displaySub: string | null;
  displayColor: string | null;
};

export type FlipResult =
  | { phase: "first-flip"; card: FlipResultCard }
  | {
      phase: "resolved";
      wasMatch: boolean;
      cards: (FlipResultCard & { isMatched: boolean })[];
      gameStatus: string;
      endReason: "complete" | "penalty" | null;
      currentTurnPlayerId: string | null;
      winnerIds: string[];
    };

export type PlayerStats = {
  playerId: string;
  name: string;
  totalMoves: number;
  matches: number;
  accuracyPct: number;
};

export const api = {
  // Players
  listPlayers: () => request<Player[]>("/api/players"),
  createPlayer: (data: { name: string; email?: string }) =>
    request<Player>("/api/players", { method: "POST", body: JSON.stringify(data) }),
  updatePlayer: (id: string, data: { name: string; email?: string }) =>
    request<Player>(`/api/players/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deletePlayer: (id: string) => request<void>(`/api/players/${id}`, { method: "DELETE" }),

  // Games
  listGames: (status?: string) => request<Game[]>(`/api/games${status ? `?status=${status}` : ""}`),
  getGame: (id: string) => request<GameDetail>(`/api/games/${id}`),
  createGame: (data: { rows: number; cols: number; hostPlayerId: string }) =>
    request<Game>("/api/games", { method: "POST", body: JSON.stringify(data) }),
  joinGame: (id: string, playerId: string) =>
    request<Game>(`/api/games/${id}/join`, { method: "POST", body: JSON.stringify({ playerId }) }),
  startGame: (id: string) => request<Game>(`/api/games/${id}/start`, { method: "POST" }),
  createDuel: (data: {
    p1Name: string;
    p2Name: string;
    rows: number;
    cols: number;
    theme: Theme;
    penaltyLimit: number;
    matchGoAgain: boolean;
  }) => request<Game>("/api/games/duel", { method: "POST", body: JSON.stringify(data) }),
  cancelGame: (id: string) =>
    request<Game>(`/api/games/${id}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) }),
  deleteGame: (id: string) => request<void>(`/api/games/${id}`, { method: "DELETE" }),
  flipCard: (id: string, playerId: string, cardId: string) =>
    request<FlipResult>(`/api/games/${id}/flip`, {
      method: "POST",
      body: JSON.stringify({ playerId, cardId }),
    }),
  stopTurn: (id: string, playerId: string) =>
    request<{ currentTurnPlayerId: string | null }>(`/api/games/${id}/stop`, {
      method: "POST",
      body: JSON.stringify({ playerId }),
    }),
  listMoves: (id: string) => request<Move[]>(`/api/games/${id}/moves`),

  // Stats
  getLeaderboard: () => request<LeaderboardEntry[]>("/api/leaderboard"),
  getGameStats: () => request<GameStats>("/api/stats/games"),
  getPlayerStats: (id: string) => request<PlayerStats>(`/api/players/${id}/stats`),
};
