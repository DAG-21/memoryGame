const mongoose = require('mongoose');
const Game = require('../models/Game');
const GamePlayer = require('../models/GamePlayer');
const Card = require('../models/Card');
const Move = require('../models/Move');
const { ApiError } = require('../middleware/ApiError');
const { asyncHandler } = require('../middleware/asyncHandler');

// The core gameplay transaction. A turn is two calls to this endpoint (one
// per card). The first call is a single-document update; the second call
// resolves the pair and, in ONE atomic transaction, touches four
// collections: cards (flip/match state), gamePlayers (score), games
// (turn/status), and moves (audit log). Without the transaction, a crash
// between steps could credit a match without advancing/holding turn
// correctly, or reset cards without logging the move - leaving the game in
// an inconsistent state that has to be manually repaired.
const flipCard = asyncHandler(async (req, res) => {
  const { id: gameId } = req.params;
  const { playerId, cardId } = req.body;

  if (!playerId || !cardId) throw new ApiError(400, 'playerId and cardId are required');

  const session = await mongoose.startSession();
  let response;

  try {
    await session.withTransaction(async () => {
      const game = await Game.findById(gameId).session(session);
      if (!game) throw new ApiError(404, 'Game not found');
      if (game.status !== 'active') throw new ApiError(409, 'Game is not active');
      if (String(game.currentTurnPlayerId) !== String(playerId)) {
        throw new ApiError(403, "It is not this player's turn");
      }

      const card = await Card.findOne({ _id: cardId, gameId }).session(session);
      if (!card) throw new ApiError(404, 'Card not found in this game');
      if (card.isMatched) throw new ApiError(409, 'Card is already matched');
      if (card.isFlipped) throw new ApiError(409, 'Card is already face-up');
      if (game.currentFlips.some((id) => String(id) === String(cardId))) {
        throw new ApiError(409, 'Card is already part of the current flip');
      }

      card.isFlipped = true;
      await card.save({ session });
      game.currentFlips.push(card._id);

      if (game.currentFlips.length < 2) {
        await game.save({ session });
        response = { phase: 'first-flip', card: { _id: card._id, position: card.position, value: card.value } };
        return;
      }

      // Second flip of the turn: resolve the pair.
      const flippedCards = await Card.find({ _id: { $in: game.currentFlips } }).session(session);
      const [card1, card2] = flippedCards;
      const wasMatch = card1.value === card2.value;
      const turnNumber = (await Move.countDocuments({ gameId }).session(session)) + 1;

      if (wasMatch) {
        card1.isMatched = true;
        card1.matchedBy = playerId;
        card2.isMatched = true;
        card2.matchedBy = playerId;
        await card1.save({ session });
        await card2.save({ session });

        await GamePlayer.updateOne(
          { gameId, playerId },
          { $inc: { pairsWon: 1 } },
          { session }
        );

        const remaining = await Card.countDocuments({ gameId, isMatched: false }).session(session);
        game.currentFlips = [];

        if (remaining === 0) {
          game.status = 'completed';
          game.completedAt = new Date();
          const participants = await GamePlayer.find({ gameId }).session(session);
          const maxPairs = Math.max(...participants.map((p) => p.pairsWon));
          game.winnerIds = participants
            .filter((p) => p.pairsWon === maxPairs)
            .map((p) => p.playerId);
        }
        // Matched pair: same player goes again, so currentTurnPlayerId is left unchanged.
      } else {
        card1.isFlipped = false;
        card2.isFlipped = false;
        await card1.save({ session });
        await card2.save({ session });
        game.currentFlips = [];

        const participants = await GamePlayer.find({ gameId }).sort({ turnOrder: 1 }).session(session);
        const currentIndex = participants.findIndex((p) => String(p.playerId) === String(playerId));
        const nextIndex = (currentIndex + 1) % participants.length;
        game.currentTurnPlayerId = participants[nextIndex].playerId;
      }

      await game.save({ session });
      await Move.create(
        [{ gameId, playerId, cardIds: [card1._id, card2._id], wasMatch, turnNumber }],
        { session }
      );

      response = {
        phase: 'resolved',
        wasMatch,
        cards: [
          { _id: card1._id, position: card1.position, value: card1.value, isMatched: card1.isMatched },
          { _id: card2._id, position: card2.position, value: card2.value, isMatched: card2.isMatched },
        ],
        gameStatus: game.status,
        currentTurnPlayerId: game.currentTurnPlayerId,
        winnerIds: game.winnerIds,
      };
    });
  } finally {
    session.endSession();
  }

  res.json(response);
});

const listMoves = asyncHandler(async (req, res) => {
  const moves = await Move.find({ gameId: req.params.id })
    .sort({ timestamp: -1 })
    .populate('playerId', 'name');
  res.json(moves);
});

module.exports = { flipCard, listMoves };
