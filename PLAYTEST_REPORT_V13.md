# TRPG Chronicle v1.3 playtest

Baseline is `origin/feat/v1.2-polish` at `23f3a828ebd0c536a09e90f35cd4138e423d1cf3`. Both runs used `node scripts/playtest-sim.mjs --sessions 300` against in-memory SQLite, all 6 official scenarios, and the offline narrator. Browser notes are from headless Chrome on the built table.

## Before

300 sessions, 2400 deterministic rolls, 0 crashes, 0 soft locks, 0 secret leaks. Elapsed 19.4s.

| Measure | Before |
|---|---|
| Destiny draws | 0 / 300 (0%) |
| Failures with no next move | 275 / 995 (27.6%) |
| Narration lines that match the band | 13.9% (320 / 2300) |
| Distinct narration lines | 30 |
| Longest identical narration run | 12 |
| Narrow-win lines that are the same sentence | 66.9% |
| Narrow-loss lines that are the same sentence | 70.8% |
| Critical lines that are the same sentence | 60.3% |
| Longest stretch with no HP / SAN / clue / scene / momentum swing | 8 commands |

Band shares: failure 31.3%, strong 23.3%, success 23.0%, narrow win 9.8%, narrow loss 8.7%, critical 2.4%, fumble 1.5%.

Chrome, 12 live rolls on 《子夜四〇四》 plus phone sizes. On 6 sampled rolls the timeline already showed the final face and the badge (`1d100 = 51 / ≤60 常规成功`, and the same for a miss by 3 and a miss by 39) while `.dice-poly-tumble` was still running. The die itself landed about half a second later. A second roll replaced the overlay instead of waiting. Bonus and penalty dice were a single face. Outcome sound is started in the store when the event arrives, not when the die lands.

### Top 10 before the change

1. The result card spoils the face. The number and the success badge are on screen while the die is still tumbling.
2. The sting plays when the card arrives, so sound and the settle frame do not land together.
3. The first thing the eye hits is a cold formula. A miss by 3 and a miss by 39 are the same red "失败".
4. Offline narration does not know the band. Face match is 13.9%. Narrow wins, narrow losses, crits, and fumbles each collapse onto one or two repeated lines. Five rounds in a row repeat.
5. Destiny never happens unless the GM clicks the deck. Trigger rate is 0 across 300 sessions.
6. 27.6% of failures leave no luck spend, no push, and no momentum. A fumble offers nothing.
7. Bonus dice, penalty dice, and a following damage or SAN die are not shown as a kept pair. The next roll swallows the overlay.
8. The card does not list what the roll just did to momentum, omen, damage, or a clue.
9. Investigation can run 8 commands with no swing in HP, SAN, clues, scene, or momentum.
10. After a miss, the only buttons are the same system actions. There is no "change angle" or "ask an ally", so a new player can freeze.

## After

Same harness, 300 sessions, 2400 rolls, 0 crashes, 0 soft locks, 0 secret leaks. Elapsed 20.2s. One pre-existing script note remains: 25 `CAST_SPELL` attempts by 菲恩·影步 failed because that preset had no 1st-level slot left. The session continued.

| Measure | Before | After |
|---|---|---|
| Destiny draws | 0 (0%) | 21 / 300 (7.0%) |
| Failures with no next move | 275 / 995 (27.6%) | 0 / 933 (0%) |
| Narration matching the band | 13.9% | 80.7% (1856 / 2300) |
| Distinct narration lines | 30 | 352 |
| Longest identical run | 12 | 3 |
| Narrow-win top-line share | 66.9% | 11.1% |
| Narrow-loss top-line share | 70.8% | 10.9% |
| Critical top-line share | 60.3% | 15.3% |
| Fumble top-line share | 57.1% | 11.1% |

Band shares moved with the dice, not with a new RNG: strong 25.6%, failure 23.4%, success 19.5%, narrow win 13.6%, narrow loss 13.2%, critical 2.5%, fumble 2.3%. All seven bands occurred. The longest no-swing stretch is still 8 commands, because a plain investigation check still does not change HP. The tail of those stretches dropped from 1.30 to 1.02 commands, and omen ticks now count as a swing when a scene, a danger clock, a failed push, or a fumble lands.

On 1280×800 the timeline card read `faces settling…` with no `1d100 =` while the die was tumbling. After `.dice-poly-land` the same card showed `1d100 = 51 / ≤60` and the situational line. `AudioContext` reached `running`. 1280×800, 375×812, and 390×844 had no horizontal overflow, and the composer stayed on screen. `node scripts/check-mobile.mjs` also passed 375×812 and 390×844, including the 430px-tall viewport, both volume sliders, and master mute.

How it felt: the number waits. A narrow miss now says it was close and offers luck, momentum, another angle, or an ally. Destiny shows up on its own about once every fourteen short sessions, instead of only when someone remembers the button. The offline host quotes the band instead of reprinting the same manor sentence.
