const express = require('express');
const cors = require('cors');

const playerRoutes = require('./routes/player.routes');
const gameRoutes = require('./routes/game.routes');
const leaderboardRoutes = require('./routes/leaderboard.routes');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/players', playerRoutes);
app.use('/api/games', gameRoutes);
// Mounted at /api because it serves sibling paths /leaderboard, /stats/games,
// and /players/:id/stats rather than a single resource prefix.
app.use('/api', leaderboardRoutes);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

module.exports = app;
