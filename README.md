# Solitaire API (sol-aas)

A stateless REST API for driving solitaire games. All game logic lives server-side — the frontend holds state between calls and sends it back with each request.

## Getting Started

```bash
npm install
npm start        # production
npm run dev      # with file watching
```

Server starts on port 3000 by default. Override with `PORT` env var.

---

## Card Format

All cards are represented as pipe-delimited strings: **`{suit}|{rank}|{visible}`**

| Part | Values | Description |
|------|--------|-------------|
| suit | `S` `H` `D` `C` | Spades, Hearts, Diamonds, Clubs |
| rank | `A` `2`–`10` `J` `Q` `K` | Card rank |
| visible | `1` `0` | Face-up / face-down |

**Examples:**
- `"S|A|1"` — Ace of Spades, face-up
- `"H|10|0"` — 10 of Hearts, face-down
- `"D|K|1"` — King of Diamonds, face-up
- `"C|J|0"` — Jack of Clubs, face-down

---

## Game State

Every response includes a complete game state object the frontend must store and send back with subsequent requests.

```json
{
  "rules": {
    "variant": "klondike",
    "drawCount": 1,
    "allowRebuild": true,
    "difficulty": "normal"
  },
  "deck":     ["C|6|0", "C|Q|0", "S|9|0"],
  "discard":  [],
  "tableau": [
    ["S|6|1"],
    ["H|3|0", "C|5|1"],
    ["D|2|0", "S|K|0", "H|7|1"],
    ["C|4|0", "S|J|0", "H|9|0", "D|3|1"],
    ["H|5|0", "C|8|0", "D|10|0", "S|2|0", "C|6|1"],
    ["D|7|0", "H|Q|0", "S|4|0", "C|3|0", "H|8|0", "D|J|1"],
    ["S|10|0","C|7|0", "H|6|0", "D|5|0", "S|3|0", "C|2|0", "H|4|1"]
  ],
  "foundations": { "S": null, "H": null, "D": null, "C": null },
  "moves": 0,
  "won": false,
  "ts": "2026-05-14T00:00:00.000Z"
}
```

| Field | Type | Description |
|-------|------|-------------|
| `rules` | object | Game configuration used for this session |
| `deck` | string[] | Remaining undrawn cards (all face-down) |
| `discard` | string[] | Cards drawn from deck but not yet played |
| `tableau` | string[][] | 7 piles of cards; last item in each array is the top card |
| `foundations` | object | Top card per suit (`S`/`H`/`D`/`C`), or `null` if empty |
| `moves` | number | Total moves made |
| `won` | boolean | Whether all 52 cards are on the foundations |
| `ts` | string | ISO timestamp of when the state was last updated |

---

## Endpoints

### `GET /game/new`

Start a new game. Returns a freshly shuffled and dealt game state.

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `variant` | string | `klondike` | Game variant |
| `drawCount` | `1` or `3` | `1` | Cards drawn per turn from deck |
| `difficulty` | `easy` `normal` `hard` | `normal` | Difficulty level |
| `allowRebuild` | `true` or `false` | `true` | Whether deck can be recycled when exhausted |

---

### `POST /game/move`

Apply a move to the current game state. The client sends its full `game` object plus a `move` descriptor. Returns the updated game state.

**Request body:**

```json
{
  "game": { ...current game state... },
  "move": { "type": "tableau-tableau", "from": 0, "to": 3, "count": 1 }
}
```

**Move types:**

| type | Required fields | Description |
|------|----------------|-------------|
| `tableau-tableau` | `from`, `to`, `count` (default 1) | Move face-up card(s) between tableau piles |
| `tableau-foundation` | `from` | Move top tableau card to its foundation pile |
| `foundation-tableau` | `suit`, `to` | Move top foundation card back onto a tableau pile |
| `deck-draw` | — | Draw card(s) from deck to discard (uses `rules.drawCount`) |
| `discard-tableau` | `to` | Play top discard card onto a tableau pile |
| `discard-foundation` | — | Play top discard card onto its foundation pile |

**Response (success):**

```json
{ "ok": true, "game": { ...updated game state... } }
```

**Response (invalid move):** HTTP 422

```json
{ "ok": false, "err": "Invalid tableau move: must alternate colours and descend in rank" }
```

---

### `POST /game/validate-move`

Check whether a move is legal **without changing state**. Useful for highlighting valid drop targets in the UI.

**Request body:** same as `/game/move`

**Response (valid):**

```json
{ "ok": true, "valid": true }
```

**Response (invalid):**

```json
{ "ok": true, "valid": false, "err": "Cannot move face-down cards" }
```

---

## Examples

### Default game (Klondike, draw 1)

```bash
curl http://localhost:3000/game/new
```

```json
{
  "ok": true,
  "game": {
    "rules": { "variant": "klondike", "drawCount": 1, "allowRebuild": true, "difficulty": "normal" },
    "deck": ["C|6|0", "C|Q|0", "S|9|0", "H|2|0", "D|8|0"],
    "discard": [],
    "tableau": [
      ["S|6|1"],
      ["H|3|0", "C|5|1"],
      ["D|2|0", "S|K|0", "H|7|1"],
      ["C|4|0", "S|J|0", "H|9|0", "D|3|1"],
      ["H|5|0", "C|8|0", "D|10|0", "S|2|0", "C|6|1"],
      ["D|7|0", "H|Q|0", "S|4|0", "C|3|0", "H|8|0", "D|J|1"],
      ["S|10|0","C|7|0", "H|6|0", "D|5|0", "S|3|0", "C|2|0", "H|4|1"]
    ],
    "foundations": { "S": null, "H": null, "D": null, "C": null },
    "moves": 0,
    "won": false,
    "ts": "2026-05-14T00:00:00.000Z"
  }
}
```

---

### Draw-3 game (harder)

```bash
curl "http://localhost:3000/game/new?drawCount=3"
```

```json
{
  "ok": true,
  "game": {
    "rules": { "variant": "klondike", "drawCount": 3, "allowRebuild": true, "difficulty": "normal" },
    "deck": ["H|7|0", "D|4|0", "C|9|0", "S|5|0", "H|J|0"],
    ...
  }
}
```

---

### Hard difficulty, no deck rebuild

```bash
curl "http://localhost:3000/game/new?difficulty=hard&allowRebuild=false"
```

```json
{
  "ok": true,
  "game": {
    "rules": { "variant": "klondike", "drawCount": 1, "allowRebuild": false, "difficulty": "hard" },
    ...
  }
}
```

---

### Maximum difficulty

```bash
curl "http://localhost:3000/game/new?drawCount=3&difficulty=hard&allowRebuild=false"
```

---

### Move: tableau to tableau (move 1 card from pile 0 to pile 3)

```bash
curl -X POST http://localhost:3000/game/move \
  -H "Content-Type: application/json" \
  -d '{ "game": { ...game state... }, "move": { "type": "tableau-tableau", "from": 0, "to": 3, "count": 1 } }'
```

```json
{ "ok": true, "game": { ...updated state, "moves": 1 ... } }
```

---

### Move: tableau pile to foundation

```bash
curl -X POST http://localhost:3000/game/move \
  -H "Content-Type: application/json" \
  -d '{ "game": { ...game state... }, "move": { "type": "tableau-foundation", "from": 2 } }'
```

---

### Move: draw from deck

```bash
curl -X POST http://localhost:3000/game/move \
  -H "Content-Type: application/json" \
  -d '{ "game": { ...game state... }, "move": { "type": "deck-draw" } }'
```

---

### Move: play top discard card onto a tableau pile

```bash
curl -X POST http://localhost:3000/game/move \
  -H "Content-Type: application/json" \
  -d '{ "game": { ...game state... }, "move": { "type": "discard-tableau", "to": 4 } }'
```

---

### Validate a move without applying it

```bash
curl -X POST http://localhost:3000/game/validate-move \
  -H "Content-Type: application/json" \
  -d '{ "game": { ...game state... }, "move": { "type": "tableau-tableau", "from": 0, "to": 3, "count": 1 } }'
```

```json
{ "ok": true, "valid": true }
```

Invalid move response:

```json
{ "ok": true, "valid": false, "err": "Invalid tableau move: must alternate colours and descend in rank" }
```

---

## Error Responses

All errors return a non-2xx status with `{ ok: false, err: "..." }`.

### Invalid `drawCount`

```bash
curl "http://localhost:3000/game/new?drawCount=5"
```

```json
{
  "ok": false,
  "err": "Invalid drawCount. Must be 1 or 3."
}
```

### Invalid `difficulty`

```bash
curl "http://localhost:3000/game/new?difficulty=extreme"
```

```json
{
  "ok": false,
  "err": "Invalid difficulty. Must be easy, normal, or hard."
}
```

### Not found

```bash
curl "http://localhost:3000/unknown"
```

```json
{
  "ok": false,
  "err": "Not found"
}
```

---

## Health Check

```bash
curl http://localhost:3000/health
```

```json
{ "status": "ok" }
```

---

## Stateless Design

This API holds **no server-side state**. Every request is self-contained:

1. `GET /game/new` → server returns initial `game` state
2. Frontend stores the `game` object
3. Future move/draw/undo endpoints will accept `game` in the request body, apply logic, and return updated `game`
4. Frontend replaces its stored state with the response

This means any client can reconstruct or resume a game at any point by holding the state locally.
