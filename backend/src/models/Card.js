const mongoose = require('mongoose');

// One-to-many: a Game has many Cards. Kept as its own collection (rather
// than an embedded array on Game) so a single card flip is a small,
// targeted document update instead of a rewrite of the whole board.
const cardSchema = new mongoose.Schema(
  {
    gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true },
    // Opaque match key - NOT necessarily what's rendered on the card face.
    // Some themes (e.g. shapes) have two cards that render an identical
    // glyph but belong to different pairs (distinguished only by color),
    // so `value` must stay a unique-per-pair key while displayFace/Sub/
    // Color (below) carry the actual rendered content.
    value: { type: String, required: true },
    position: { type: Number, required: true, min: 0 },
    isFlipped: { type: Boolean, default: false },
    isMatched: { type: Boolean, default: false },
    matchedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    displayFace: { type: String, default: null },
    displaySub: { type: String, default: null },
    displayColor: { type: String, default: null },
  },
  { timestamps: true }
);

// No two cards in the same game occupy the same board position.
cardSchema.index({ gameId: 1, position: 1 }, { unique: true });
// Frequent query: "how many cards are still unmatched in this game?"
cardSchema.index({ gameId: 1, isMatched: 1 });

module.exports = mongoose.model('Card', cardSchema);
