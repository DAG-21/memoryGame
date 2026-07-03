// Symbol pool for the original/default theme. Letters are used instead of
// emoji/icons to keep this theme dependency-free and readable in raw API
// responses. Other themes (below) are the duel-mode card styles.
const SYMBOL_POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');

const EMOJI = ['🍕','🎈','🚀','🐙','🌈','🎸','🦄','🍩','🎨','🐳','🌟','🍉','🎃','👑','🦋','🍄','🐸','🍓','⚡','🎵','🐝','🌺','🍔','🎁','🐢','🍒','🎯','🐬','🌵','🍭','🐧','🌻','🍇','🎪','🐨','🍑','🎺','🦊','🌙','🍦','🐼','🌸','🍿','🎠','🐰','🍋','🎮','🦁','⭐','🍪','🐷','🌷','🍬','🎡','🐮','🍎','🎬','🦉','🔥','🍊'];

const SYMBOLS = ['♔','♕','♖','♗','♘','♙','★','☆','✦','✧','✩','✪','✫','✬','✭','✮','✯','☀','☁','☂','☃','☄','☾','☽','♠','♣','♥','♦','♫','♪','♬','♩','✈','⚓','⚙','⚡','⚑','⚔','⚖','⚗','⚛','⚜','❤','❄','❈','❉','❋','❀','✂','✉','✎','✏','✔','☯'];

const SHAPE_GLYPHS = ['●','■','▲','◆','★','♥','♦','⬟','⬢','◗'];
const SHAPE_COLORS = ['#FF5C8A','#4DD4FF','#45E0A8','#FFC94D','#B98CFF','#FF8A4C','#67E8A0','#7C5CFF'];

const CARD_RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const CARD_SUITS = [
  { glyph: '♥', color: '#E5484D' },
  { glyph: '♦', color: '#E5484D' },
  { glyph: '♠', color: '#22203C' },
  { glyph: '♣', color: '#22203C' },
];

function shuffle(array) {
  const result = array.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Builds the pool of { matchKey, displayFace, displaySub, displayColor }
// for one theme, already sliced down to `pairCount` entries. `matchKey` is
// deliberately opaque and distinct from displayFace: the shapes theme has
// two cards that render an identical glyph ('●') but belong to different
// pairs distinguished only by color, so equality must be checked on
// matchKey, never on the rendered face.
function buildThemePool(theme, pairCount) {
  if (theme === 'classic') {
    if (pairCount > SYMBOL_POOL.length) {
      throw new Error(`Board too large: need ${pairCount} distinct values but only ${SYMBOL_POOL.length} are available`);
    }
    return SYMBOL_POOL.slice(0, pairCount).map((v) => ({
      matchKey: v,
      displayFace: v,
      displaySub: null,
      displayColor: null,
    }));
  }

  if (theme === 'emoji') {
    if (pairCount > EMOJI.length) {
      throw new Error(`Board too large: need ${pairCount} distinct values but only ${EMOJI.length} are available`);
    }
    return EMOJI.slice(0, pairCount).map((face, i) => ({
      matchKey: `emoji${i}`,
      displayFace: face,
      displaySub: null,
      displayColor: null,
    }));
  }

  if (theme === 'symbols') {
    if (pairCount > SYMBOLS.length) {
      throw new Error(`Board too large: need ${pairCount} distinct values but only ${SYMBOLS.length} are available`);
    }
    return SYMBOLS.slice(0, pairCount).map((face, i) => ({
      matchKey: `symbols${i}`,
      displayFace: face,
      displaySub: null,
      displayColor: '#2A2350',
    }));
  }

  if (theme === 'numbers') {
    return Array.from({ length: pairCount }, (_, i) => ({
      matchKey: `numbers${i}`,
      displayFace: String(i + 1),
      displaySub: null,
      displayColor: '#2A2350',
    }));
  }

  if (theme === 'shapes') {
    const pool = [];
    for (const color of SHAPE_COLORS) {
      for (const glyph of SHAPE_GLYPHS) {
        pool.push({ face: glyph, color });
      }
    }
    if (pairCount > pool.length) {
      throw new Error(`Board too large: need ${pairCount} distinct values but only ${pool.length} are available`);
    }
    return pool.slice(0, pairCount).map((entry, i) => ({
      matchKey: `shapes${i}`,
      displayFace: entry.face,
      displaySub: null,
      displayColor: entry.color,
    }));
  }

  if (theme === 'cards') {
    const pool = [];
    for (const rank of CARD_RANKS) {
      for (const suit of CARD_SUITS) {
        pool.push({ rank, suit });
      }
    }
    if (pairCount > pool.length) {
      throw new Error(`Board too large: need ${pairCount} distinct values but only ${pool.length} are available`);
    }
    return pool.slice(0, pairCount).map((entry, i) => ({
      matchKey: `cards${i}`,
      displayFace: entry.rank,
      displaySub: entry.suit.glyph,
      displayColor: entry.suit.color,
    }));
  }

  throw new Error(`Unknown theme: ${theme}`);
}

// Builds a shuffled array of { value, position, displayFace, displaySub,
// displayColor } for a board of the given size and theme. rows * cols must
// be even (enforced by the Game schema validator). `value` is the opaque
// match key (see buildThemePool) - it is what Card.value stores and what
// flipCard compares for a match, never the rendered face directly.
function buildDeck(rows, cols, theme = 'classic') {
  const totalCards = rows * cols;
  const pairCount = totalCards / 2;

  const pool = buildThemePool(theme, pairCount);
  const doubled = shuffle([...pool, ...pool]);

  return doubled.map((entry, position) => ({
    value: entry.matchKey,
    position,
    displayFace: entry.displayFace,
    displaySub: entry.displaySub,
    displayColor: entry.displayColor,
  }));
}

module.exports = { buildDeck };
