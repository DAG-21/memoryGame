const express = require('express');
const {
  createPlayer,
  listPlayers,
  getPlayer,
  updatePlayer,
  deletePlayer,
} = require('../controllers/player.controller');

const router = express.Router();

router.post('/', createPlayer);
router.get('/', listPlayers);
router.get('/:id', getPlayer);
router.put('/:id', updatePlayer);
router.delete('/:id', deletePlayer);

module.exports = router;
