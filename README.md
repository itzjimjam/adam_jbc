# Adam Game Companion

A mobile-friendly companion app for the Adam Game idea.

## What it does

- Lets players choose up to 4 packs.
- Rolls a die and uses the result to select a card from each chosen pack.
- Stores packs and cards locally in an IndexedDB database.
- Supports importing data from JSON or CSV files.
- Once every player has finished rolling, starts a head-to-head battle mode: for 3-4 players it's a rotating 1v1 gauntlet (loser eliminated, winner's surviving dinos carry their HP into the next matchup); the admin enters each side's move (Bite/Swipe/Charge/Special) and whether the defender blocks, and the app applies each card's printed type match-ups to work out damage.

## Import format

### JSON example

```json
{
  "packs": [
    { "id": "pack-1", "name": "Pack 1", "color": "#64d2ff" }
  ],
  "cards": [
    { "name": "Card Name", "pack": "Pack 1", "rarity": "common", "health": 5000, "attack": 1200, "resistance": "bite", "neutral": "swipe", "weakness": "charge" }
  ]
}
```

`health`, `attack`, `resistance`, `neutral`, and `weakness` are optional and only used for battle mode (`resistance`/`neutral`/`weakness` are each one of `bite`, `swipe`, or `charge` — the move the card takes half/normal/double damage from). Cards imported without them fall back to generic combat stats so battle mode still works.

### CSV example

```csv
pack,card
Pack 1,Card Name
Pack 1,Another Card
```

## Run locally

Open index.html in a browser, or serve the folder with a simple static server.

```bash
python3 -m http.server 8000
```

Then visit http://127.0.0.1:8000.
