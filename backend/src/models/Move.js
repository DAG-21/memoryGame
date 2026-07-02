const mongoose = require('mongoose');

// Immutable audit log of every two-card flip attempt. One-to-many from both
// Game and Player. This is what the move-history view replays and what the
// accuracy aggregation (moves that were matches / total moves) runs over -
// it is intentionally never mutated after creation.
const moveSchema = new mongoose.Schema(
  {
    gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true },
    playerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    cardIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Card' }],
      validate: {
        validator: (arr) => arr.length === 2,
        message: 'a move must reference exactly 2 cards',
      },
      required: true,
    },
    wasMatch: { type: Boolean, required: true },
    turnNumber: { type: Number, required: true, min: 1 },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

// Frequent query: move history / replay for a game, newest first.
moveSchema.index({ gameId: 1, timestamp: -1 });
// Frequent query: a player's move accuracy across all games.
moveSchema.index({ playerId: 1 });

module.exports = mongoose.model('Move', moveSchema);
