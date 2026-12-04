# word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yorstann/word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yorstann/word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**SYLLINK** — a word game built from syllable tiles. Spell any word from your 8 tiles; start it with the last tile of the previous word to extend the chain and multiply its points (x2, x3, x4...). 8 words per game, 615 words, 111 syllable tiles, a splice bonus for 6-letter words (+10), a grand bonus for 8-letter words (+20), a 3-star rating to chase (40 / 70 / 110 points), plus a hint, one redraw — and a free rescue redraw whenever the hand is dead, so a game can never stall. Runs entirely offline in desktop Chrome — no install, no network, no account.

## Run it

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Deterministic demo states for the screenshots: `?shot=cover&seed=134` (mid-game, chain x5, a chained word spelled in the tray), `?shot=start&seed=1` (how-to-play), `?shot=play&seed=94` (a round in progress, chaining LATINO for +64), `?shot=end&seed=134` (game over, 8/8 words, 156 points, chain x8, ★★★).

---

<sub>Entered on [make.fun](https://make.fun/?ref=2qd39n6s&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
