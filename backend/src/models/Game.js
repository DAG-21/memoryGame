const mongoose = require('mongoose');

const GAME_STATUSES = ['waiting', 'active', 'completed', 'cancelled'];
const GAME_THEMES = ['classic', 'emoji', 'symbols', 'numbers', 'shapes', 'cards'];
const END_REASONS = ['complete', 'penalty'];
const GAME_MODES = ['lobby', 'duel'];

// A game is the aggregate root of one play session. It does NOT embed its
// players (that's the `gamePlayers` junction collection - a many-to-many
// between players and games) nor its cards/moves (one-to-many collections
// of their own). Embedding either would make a document that grows
// unboundedly during play and would force a full-document rewrite for
// every single card flip, which conflicts with the targeted, transactional
// updates the gameplay loop needs.
const gameSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: { values: GAME_STATUSES, message: 'status must be one of: ' + GAME_STATUSES.join(', ') },
      default: 'waiting',
    },
    boardSize: {
      rows: { type: Number, required: true, min: 2 },
      cols: { type: Number, required: true, min: 2 },
    },
    currentTurnPlayerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null,
    },
    // Transient scratch space: the 0-2 cards flipped face-up in the turn
    // currently being resolved. Cleared after every flip pair is resolved.
    currentFlips: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Card' }],
      validate: {
        validator: (arr) => arr.length <= 2,
        message: 'currentFlips cannot hold more than 2 cards',
      },
      default: [],
    },
    // Array, not a single field, so ties can be represented without a
    // separate tie-break mechanism.
    winnerIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
      default: [],
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    // Discriminates the original N-player lobby flow (join/start, no
    // penalties) from the 2-player duel flow (penalties, instant loss on
    // penaltyLimit, matchGoAgain). flipCard branches on this so the penalty
    // rules never apply to - and can never regress - existing lobby games.
    mode: {
      type: String,
      enum: { values: GAME_MODES, message: 'mode must be one of: ' + GAME_MODES.join(', ') },
      default: 'lobby',
    },
    // Duel-mode config, set once at creation. 'classic' (the original
    // letter/digit pool) is the default so the untouched N-player lobby
    // flow and existing seed data keep working without a migration.
    theme: {
      type: String,
      enum: { values: GAME_THEMES, message: 'theme must be one of: ' + GAME_THEMES.join(', ') },
      default: 'classic',
    },
    penaltyLimit: { type: Number, default: 5, min: 1, max: 10 },
    matchGoAgain: { type: Boolean, default: true },
    endReason: {
      type: String,
      enum: { values: END_REASONS, message: 'endReason must be one of: ' + END_REASONS.join(', ') },
      default: null,
    },
  },
  { timestamps: true }
);

gameSchema.pre('validate', function enforceEvenBoard(next) {
  if (this.boardSize && (this.boardSize.rows * this.boardSize.cols) % 2 !== 0) {
    this.invalidate('boardSize', 'boardSize rows * cols must be even so every card value can form a pair');
  }
  next();
});

// Frequent query: "show me the games waiting for players / currently active"
gameSchema.index({ status: 1 });
// Frequent query: "most recent games" for the lobby list
gameSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Game', gameSchema);
module.exports.GAME_STATUSES = GAME_STATUSES;
