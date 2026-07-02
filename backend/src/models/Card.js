const mongoose = require('mongoose');

// One-to-many: a Game has many Cards. Kept as its own collection (rather
// than an embedded array on Game) so a single card flip is a small,
// targeted document update instead of a rewrite of the whole board.
const cardSchema = new mongoose.Schema(
  {
    gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true },
    value: { type: String, required: true },
    position: { type: Number, required: true, min: 0 },
    isFlipped: { type: Boolean, default: false },
    isMatched: { type: Boolean, default: false },
    matchedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
  },
  { timestamps: true }
);

// No two cards in the same game occupy the same board position.
cardSchema.index({ gameId: 1, position: 1 }, { unique: true });
// Frequent query: "how many cards are still unmatched in this game?"
cardSchema.index({ gameId: 1, isMatched: 1 });

module.exports = mongoose.model('Card', cardSchema);
