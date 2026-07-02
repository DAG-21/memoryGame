const mongoose = require('mongoose');

// A player is a standalone entity. It intentionally holds NO derived stats
// (wins, win rate, pairs matched) - those are computed on demand via the
// aggregation pipelines in controllers/leaderboard.controller.js. Storing
// them here would duplicate data that already lives in `gamePlayers` +
// `games`, and every game completion would need a second write to keep the
// copy in sync (a classic denormalization/update-anomaly risk).
const playerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [2, 'name must be at least 2 characters'],
      maxlength: [40, 'name must be at most 40 characters'],
      unique: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      unique: true,
      match: [/^\S+@\S+\.\S+$/, 'email must be a valid email address'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Player', playerSchema);
