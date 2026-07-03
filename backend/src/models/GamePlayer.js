const mongoose = require('mongoose');

// Associative/junction entity for the many-to-many relationship between
// Players and Games (a player plays many games; a game has many players).
// `pairsWon` lives here - not on Player, not on Game - because it is an
// attribute of the *participation*, exactly like a relational bridge table
// would carry attributes of the relationship itself (e.g. enrollments.grade
// between students and courses).
const gamePlayerSchema = new mongoose.Schema(
  {
    gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true },
    playerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    turnOrder: { type: Number, required: true, min: 0 },
    pairsWon: { type: Number, default: 0, min: 0 },
    // Wrong-second-flip count in duel mode. Reaching the game's
    // penaltyLimit is an instant loss for this participant.
    penalties: { type: Number, default: 0, min: 0 },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// A player can only join a given game once; this is also the natural
// lookup index for "who is in this game" / "what games has this player played".
gamePlayerSchema.index({ gameId: 1, playerId: 1 }, { unique: true });
// Frequent query: leaderboard aggregation groups by playerId across games.
gamePlayerSchema.index({ playerId: 1 });

module.exports = mongoose.model('GamePlayer', gamePlayerSchema);
