const express = require('express');
const { getLeaderboard, getGameStats, getPlayerStats } = require('../controllers/leaderboard.controller');

const router = express.Router();

router.get('/leaderboard', getLeaderboard);
router.get('/stats/games', getGameStats);
router.get('/players/:id/stats', getPlayerStats);

module.exports = router;
