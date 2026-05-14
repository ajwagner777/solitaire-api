/**
 * Game Engine - Core logic for solitaire
 * All game rules and state transitions happen here
 */

import { Card, SUITS, RANKS, createInitialGameState } from '../types/gameState.js';

// ─── Card string helpers ────────────────────────────────────────────────────

/**
 * Parse a card string "S|A|1" → { suit, rank, visible }
 */
export function parseCard(str) {
  const [suit, rank, vis] = str.split('|');
  return { suit, rank, visible: vis === '1' };
}

/**
 * Serialise back to "S|A|1"
 */
export function serializeCard(suit, rank, visible) {
  return `${suit}|${rank}|${visible ? 1 : 0}`;
}

const RANK_ORDER = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function rankValue(rank) {
  return RANK_ORDER.indexOf(rank) + 1; // A=1 … K=13
}

function isRed(suit) {
  return suit === 'H' || suit === 'D';
}

/**
 * Creates a standard 52-card deck
 */
export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(new Card(suit, rank));
    }
  }
  return deck;
}

/**
 * Fisher-Yates shuffle algorithm
 */
export function shuffleDeck(deck) {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Initialize a new game with the given rules
 * Returns complete game state ready for play
 */
export function initializeGame(rulesOverride = {}) {
  const gameState = createInitialGameState(rulesOverride);

  // Create and shuffle deck
  const fullDeck = createDeck();
  const shuffled = shuffleDeck(fullDeck);

  // Deal to tableau: 1 card to pile 1, 2 to pile 2, etc.
  // First card in each pile is face-up, others are face-down
  let cardIndex = 0;
  for (let pileIndex = 0; pileIndex < 7; pileIndex++) {
    for (let cardInPile = 0; cardInPile <= pileIndex; cardInPile++) {
      const card = shuffled[cardIndex++];
      const isVisible = cardInPile === pileIndex;
      gameState.tableau[pileIndex].push(`${card.suit}|${card.rank}|${isVisible ? 1 : 0}`);
    }
  }

  // Remaining cards go to the deck (all face-down)
  gameState.deck = shuffled.slice(cardIndex).map(card => `${card.suit}|${card.rank}|0`);

  return gameState;
}

/**
 * Validate that the provided game state is well-formed
 */
export function validateGameState(gameState) {
  if (!gameState || typeof gameState !== 'object') {
    return { valid: false, error: 'Invalid game state' };
  }

  if (!gameState.rules) {
    return { valid: false, error: 'Missing rules' };
  }

  if (!Array.isArray(gameState.tableau) || gameState.tableau.length !== 7) {
    return { valid: false, error: 'Invalid tableau' };
  }

  if (typeof gameState.foundations !== 'object' || !gameState.foundations) {
    return { valid: false, error: 'Invalid foundations' };
  }

  return { valid: true };
}

// ─── Move logic ─────────────────────────────────────────────────────────────

/**
 * Move types:
 *   tableau-tableau  – move one or more face-up cards from one tableau pile to another
 *   tableau-foundation – move top card of a tableau pile to its foundation
 *   foundation-tableau – move top foundation card back onto a tableau pile
 *   deck-draw         – draw card(s) from the deck into the discard pile
 *   discard-tableau   – play top discard card onto a tableau pile
 *   discard-foundation – play top discard card onto its foundation
 */

/**
 * Check whether `card` can be placed on top of `targetCard` in the tableau.
 * Rules: alternating colour, descending rank.
 */
function canPlaceOnTableau(card, targetCard) {
  if (!targetCard) {
    // Empty pile: only Kings can go here
    return rankValue(card.rank) === 13;
  }
  const target = parseCard(targetCard);
  return (
    isRed(card.suit) !== isRed(target.suit) &&
    rankValue(card.rank) === rankValue(target.rank) - 1
  );
}

/**
 * Check whether `card` can be placed on its foundation pile.
 * Rules: same suit, ascending rank starting from Ace.
 */
function canPlaceOnFoundation(card, foundationTop) {
  if (!foundationTop) {
    return card.rank === 'A';
  }
  const top = parseCard(foundationTop);
  return (
    card.suit === top.suit &&
    rankValue(card.rank) === rankValue(top.rank) + 1
  );
}

/**
 * Flip the top card of a tableau pile face-up if it's face-down.
 */
function revealTopCard(pile) {
  if (pile.length === 0) return pile;
  const top = parseCard(pile[pile.length - 1]);
  if (!top.visible) {
    pile[pile.length - 1] = serializeCard(top.suit, top.rank, true);
  }
  return pile;
}

/**
 * Check whether the game is won (all foundations complete).
 */
function checkWin(foundations) {
  return Object.values(foundations).every(top => {
    if (!top) return false;
    return parseCard(top).rank === 'K';
  });
}

/**
 * Apply a move to the game state and return { ok, game, err }.
 * The caller provides the full current game state and a move descriptor.
 *
 * Move descriptor shape:
 *   { type: 'tableau-tableau',    from: 0,  to: 3, count: 1 }
 *   { type: 'tableau-foundation', from: 2 }
 *   { type: 'foundation-tableau', suit: 'H', to: 4 }
 *   { type: 'deck-draw' }
 *   { type: 'discard-tableau',    to: 1 }
 *   { type: 'discard-foundation' }
 */
export function applyMove(gameState, move) {
  // Deep-clone so we never mutate the input
  const state = JSON.parse(JSON.stringify(gameState));

  switch (move.type) {

    case 'tableau-tableau': {
      const { from, to, count = 1 } = move;
      if (from === to) return { ok: false, err: 'Source and destination are the same pile' };
      if (from < 0 || from > 6 || to < 0 || to > 6) return { ok: false, err: 'Pile index out of range' };

      const srcPile = state.tableau[from];
      const dstPile = state.tableau[to];

      // Validate that the requested cards are all face-up
      const cards = srcPile.slice(-count);
      if (cards.length < count) return { ok: false, err: 'Not enough cards in source pile' };
      if (cards.some(c => !parseCard(c).visible)) return { ok: false, err: 'Cannot move face-down cards' };

      const movingCard = parseCard(cards[0]);
      const dstTop = dstPile.length > 0 ? dstPile[dstPile.length - 1] : null;

      if (!canPlaceOnTableau(movingCard, dstTop)) {
        return { ok: false, err: 'Invalid tableau move: must alternate colours and descend in rank' };
      }

      state.tableau[to] = dstPile.concat(srcPile.splice(-count));
      revealTopCard(state.tableau[from]);
      break;
    }

    case 'tableau-foundation': {
      const { from } = move;
      if (from < 0 || from > 6) return { ok: false, err: 'Pile index out of range' };

      const srcPile = state.tableau[from];
      if (srcPile.length === 0) return { ok: false, err: 'Source pile is empty' };

      const card = parseCard(srcPile[srcPile.length - 1]);
      if (!card.visible) return { ok: false, err: 'Top card is face-down' };

      if (!canPlaceOnFoundation(card, state.foundations[card.suit])) {
        return { ok: false, err: 'Invalid foundation move: must be same suit in ascending rank from Ace' };
      }

      state.foundations[card.suit] = srcPile.pop();
      revealTopCard(state.tableau[from]);
      break;
    }

    case 'foundation-tableau': {
      const { suit, to } = move;
      if (!['S', 'H', 'D', 'C'].includes(suit)) return { ok: false, err: 'Invalid suit' };
      if (to < 0 || to > 6) return { ok: false, err: 'Pile index out of range' };

      const foundationTop = state.foundations[suit];
      if (!foundationTop) return { ok: false, err: 'Foundation pile is empty' };

      const card = parseCard(foundationTop);
      const dstPile = state.tableau[to];
      const dstTop = dstPile.length > 0 ? dstPile[dstPile.length - 1] : null;

      if (!canPlaceOnTableau(card, dstTop)) {
        return { ok: false, err: 'Invalid tableau move: must alternate colours and descend in rank' };
      }

      state.tableau[to].push(serializeCard(card.suit, card.rank, true));
      // Update foundation to card beneath, or null
      const foundationPrev = RANK_ORDER[RANK_ORDER.indexOf(card.rank) - 1];
      state.foundations[suit] = foundationPrev
        ? serializeCard(suit, foundationPrev, true)
        : null;
      break;
    }

    case 'deck-draw': {
      if (state.deck.length === 0) {
        if (!state.rules.allowRebuild) return { ok: false, err: 'Deck is empty and rebuild is disabled' };
        // Recycle discard back into deck (reversed, face-down)
        state.deck = state.discard.reverse().map(c => {
          const p = parseCard(c);
          return serializeCard(p.suit, p.rank, false);
        });
        state.discard = [];
      }

      const drawCount = state.rules.drawCount || 1;
      const drawn = state.deck.splice(-drawCount).reverse();
      const flipped = drawn.map(c => {
        const p = parseCard(c);
        return serializeCard(p.suit, p.rank, true);
      });
      state.discard.push(...flipped);
      break;
    }

    case 'discard-tableau': {
      const { to } = move;
      if (to < 0 || to > 6) return { ok: false, err: 'Pile index out of range' };
      if (state.discard.length === 0) return { ok: false, err: 'Discard pile is empty' };

      const cardStr = state.discard[state.discard.length - 1];
      const card = parseCard(cardStr);
      const dstPile = state.tableau[to];
      const dstTop = dstPile.length > 0 ? dstPile[dstPile.length - 1] : null;

      if (!canPlaceOnTableau(card, dstTop)) {
        return { ok: false, err: 'Invalid tableau move: must alternate colours and descend in rank' };
      }

      state.tableau[to].push(state.discard.pop());
      break;
    }

    case 'discard-foundation': {
      if (state.discard.length === 0) return { ok: false, err: 'Discard pile is empty' };

      const cardStr = state.discard[state.discard.length - 1];
      const card = parseCard(cardStr);

      if (!canPlaceOnFoundation(card, state.foundations[card.suit])) {
        return { ok: false, err: 'Invalid foundation move: must be same suit in ascending rank from Ace' };
      }

      state.foundations[card.suit] = state.discard.pop();
      break;
    }

    default:
      return { ok: false, err: `Unknown move type: ${move.type}` };
  }

  state.moves += 1;
  state.won = checkWin(state.foundations);
  state.ts = new Date().toISOString();

  return { ok: true, game: state };
}
