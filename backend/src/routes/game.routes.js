const express = require('express');
const {
  createGame,
  listGames,
  getGame,
  updateGame,
  deleteGame,
  joinGame,
  startGame,
  createDuel,
} = require('../controllers/game.controller');
const { flipCard, stopTurn, listMoves } = require('../controllers/gameplay.controller');

const router = express.Router();

router.post('/', createGame);
router.post('/duel', createDuel);
router.get('/', listGames);
router.get('/:id', getGame);
router.put('/:id', updateGame);
router.delete('/:id', deleteGame);

router.post('/:id/join', joinGame);
router.post('/:id/start', startGame);
router.post('/:id/flip', flipCard);
router.post('/:id/stop', stopTurn);
router.get('/:id/moves', listMoves);

module.exports = router;
