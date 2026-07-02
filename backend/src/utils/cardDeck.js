// Symbol pool for card values. Letters are used instead of emoji/icons to
// keep the demo dependency-free and readable in raw API responses.
const SYMBOL_POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');

function shuffle(array) {
  const result = array.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Builds a shuffled array of { position, value } for a board of the given
// size. rows * cols must be even (enforced by the Game schema validator).
function buildDeck(rows, cols) {
  const totalCards = rows * cols;
  const pairCount = totalCards / 2;

  if (pairCount > SYMBOL_POOL.length) {
    throw new Error(`Board too large: need ${pairCount} distinct values but only ${SYMBOL_POOL.length} are available`);
  }

  const values = SYMBOL_POOL.slice(0, pairCount);
  const deck = shuffle([...values, ...values]);

  return deck.map((value, position) => ({ value, position }));
}

module.exports = { buildDeck };
