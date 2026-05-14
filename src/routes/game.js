/**
 * Game Routes
 * Handles all game endpoints
 */

import express from 'express';
import { initializeGame, validateGameState, applyMove } from '../game/gameEngine.js';
import { DEFAULT_RULES } from '../types/gameState.js';

const router = express.Router();

/**
 * GET /game/new
 * Create a new game with optional rule parameters
 *
 * Query: ?variant=klondike&drawCount=1&difficulty=normal&allowRebuild=true
 * Response: { ok: true, game: { rules, deck, discard, tableau, foundations, moves, won, ts } }
 *   - Card format: "{suit}|{rank}|{visible}" e.g. "S|A|1", "H|10|0", "D|K|1"
 *   - Suits: S=Spades, H=Hearts, D=Diamonds, C=Clubs  |  Visible: 1=face-up, 0=face-down
 *   - Foundations: { S: "S|K|1", H: null, ... }
 */
router.get('/new', (req, res) => {
  try {
    // Parse and validate query parameters
    const rules = {
      variant: req.query.variant || DEFAULT_RULES.variant,
      drawCount: parseInt(req.query.drawCount) || DEFAULT_RULES.drawCount,
      allowRebuild: req.query.allowRebuild !== 'false', // defaults to true
      difficulty: req.query.difficulty || DEFAULT_RULES.difficulty
    };

    // Validate rule parameters
    if (![1, 3].includes(rules.drawCount)) {
      return res.status(400).json({
        ok: false,
        err: 'Invalid drawCount. Must be 1 or 3.'
      });
    }

    if (!['easy', 'normal', 'hard'].includes(rules.difficulty)) {
      return res.status(400).json({
        ok: false,
        err: 'Invalid difficulty. Must be easy, normal, or hard.'
      });
    }

    // Initialize the game with the validated rules
    const gameState = initializeGame(rules);

    // Validate the game state before returning
    const validation = validateGameState(gameState);
    if (!validation.valid) {
      return res.status(500).json({
        ok: false,
        err: validation.error
      });
    }

    res.json({
      ok: true,
      game: gameState
    });
  } catch (error) {
    console.error('Error creating new game:', error);
    res.status(500).json({
      ok: false,
      err: 'Failed to create new game'
    });
  }
});

/**
 * POST /game/move
 * Apply a move to the current game state.
 *
 * Body: { game: <current game state>, move: <move descriptor> }
 *
 * Move types:
 *   { type: "tableau-tableau",    from: 0, to: 3, count: 1 }
 *   { type: "tableau-foundation", from: 2 }
 *   { type: "foundation-tableau", suit: "H", to: 4 }
 *   { type: "deck-draw" }
 *   { type: "discard-tableau",    to: 1 }
 *   { type: "discard-foundation" }
 *
 * Response: { ok: true, game: <updated game state> }
 *        or { ok: false, err: "reason" }
 */
router.post('/move', (req, res) => {
  try {
    const { game, move } = req.body;

    if (!game) return res.status(400).json({ ok: false, err: 'Missing game state' });
    if (!move || !move.type) return res.status(400).json({ ok: false, err: 'Missing move or move.type' });

    const validation = validateGameState(game);
    if (!validation.valid) {
      return res.status(400).json({ ok: false, err: validation.error });
    }

    const result = applyMove(game, move);
    res.status(result.ok ? 200 : 422).json(result);
  } catch (error) {
    console.error('Error applying move:', error);
    res.status(500).json({ ok: false, err: 'Failed to apply move' });
  }
});

/**
 * POST /game/validate-move
 * Check whether a move is legal without changing state.
 *
 * Body: { game: <current game state>, move: <move descriptor> }
 *
 * Response: { ok: true, valid: true }
 *        or { ok: true, valid: false, err: "reason" }
 */
router.post('/validate-move', (req, res) => {
  try {
    const { game, move } = req.body;

    if (!game) return res.status(400).json({ ok: false, err: 'Missing game state' });
    if (!move || !move.type) return res.status(400).json({ ok: false, err: 'Missing move or move.type' });

    const validation = validateGameState(game);
    if (!validation.valid) {
      return res.status(400).json({ ok: false, err: validation.error });
    }

    const result = applyMove(game, move);
    if (result.ok) {
      res.json({ ok: true, valid: true });
    } else {
      res.json({ ok: true, valid: false, err: result.err });
    }
  } catch (error) {
    console.error('Error validating move:', error);
    res.status(500).json({ ok: false, err: 'Failed to validate move' });
  }
});

export default router;
