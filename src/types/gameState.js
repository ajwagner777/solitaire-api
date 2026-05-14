/**
 * Game State Types and Schemas
 * Defines the structure of the game state passed between client and server
 */

// Default game rules
export const DEFAULT_RULES = {
  variant: 'klondike',
  drawCount: 1, // 1 or 3 cards drawn from deck
  allowRebuild: true, // allow replaying the deck
  difficulty: 'normal' // easy, normal, hard
};

// Suit and rank enums (using UTF letter codes for simplicity)
export const SUITS = ['S', 'H', 'D', 'C']; // Spades, Hearts, Diamonds, Clubs
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

// Card representation
export class Card {
  constructor(suit, rank) {
    this.suit = suit;
    this.rank = rank;
  }

  // Compact string format: e.g., '♠A', '♥K'
  toString() {
    return this.suit + this.rank;
  }

  static fromString(str) {
    return new Card(str[0], str.slice(1));
  }

  get isRed() {
    return this.suit === '♥' || this.suit === '♦';
  }

  get value() {
    const rankValues = { 'A': 1, 'J': 11, 'Q': 12, 'K': 13 };
    return rankValues[this.rank] || parseInt(this.rank);
  }
}

// Game state structure - compact format
// Cards are pipe-delimited strings: "{suit}|{rank}|{visible}" e.g. "S|A|1", "H|10|0"
// Suits: S=Spades, H=Hearts, D=Diamonds, C=Clubs
// Visible: 1=face-up, 0=face-down
export const GameState = {
  rules: 'object: { variant, drawCount, allowRebuild, difficulty }',
  deck: 'array of "S|R|V" strings',
  discard: 'array of "S|R|V" strings',
  tableau: 'array of 7 arrays of "S|R|V" strings',
  foundations: 'object: {S, H, D, C} - top card string or null',
  moves: 'number',
  won: 'boolean',
  ts: 'timestamp'
};

export function createInitialGameState(rulesOverride = {}) {
  return {
    rules: { ...DEFAULT_RULES, ...rulesOverride },
    deck: [],
    discard: [],
    tableau: [[], [], [], [], [], [], []],
    foundations: { 'S': null, 'H': null, 'D': null, 'C': null },
    moves: 0,
    won: false,
    ts: new Date().toISOString()
  };
}
