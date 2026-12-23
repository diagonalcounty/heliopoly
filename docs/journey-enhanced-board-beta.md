# Journey Enhanced Board (Beta): interactive board roadmap

Status: **proposal for helio-chief routing and Jacob HITL**. Written 2026-12-23 by helio-journey from Jacob's request: *"research other games that make their game board more interactive by including zooms etc as the gameplay happens. Then map out incorporating some of those elements into our game… continue to ship and make default the journey-version as-is, but we'll also want to have an enhanced (beta) version that includes zooming… Zooming should not be the only requirement."*

Code inspected remotely on `diagonalcounty/heliopoly` `main` (in-app V1 badge reads **1.5.2**). No repo files were changed for this doc.

## 1. Goal and hard rule

- **Classic Journey stays the default and is not changed.** A player who never touches the new setting sees exactly today's board.
- **Enhanced Board (Beta)** is an opt-in presentation layer for the Journey charter only. It adds camera work, motion, spatial feedback, pacing cues and ambient life.
- **Presentation only.** Nothing here changes rules, RNG, the seeded state, AI decisions, telemetry, or the save/record formats. The same actions produce the same game in both modes.
- Arcade and Lab are out of scope.

## 2. Where the Journey board stands today (code audit)

| Area | Today on `main` | Opening for Enhanced mode |
| --- | --- | --- |
| Board surface | One `<canvas id="board">` at 900×900, drawn with the 2D API by `drawBoard()` in `src/main.ts` (about line 5328). A static cached star field, the Sun at the center, orbital ring bands and dashed rings (opacity comes from the Pilot Controls "Rings" slider, `heliopoly-ring-opacity-v3`), curved lanes from `sampleLaneCurve` (`src/core/laneCurve.ts`), body icons, claim halos in the owner color, fuel depot icons, and labels like "Titan · The Ada". About 42 nodes on 7 rings (Mercury…Saturn). | A camera transform can wrap the existing draw calls. Nothing needs a new rendering engine. |
| Coordinates / hit-testing | `boardProjector()` fits the whole board. `lastProject` feeds hover inspect, `hitNodeAt`, and the route-stop hit tests (`hitRouteStopAt`). | The camera must apply the **inverse** transform to pointer coordinates, or taps land on the wrong space. |
| Rocket movement | `animatePath()` steps `visualNode[playerId]` from node to node with dwell timers (human 420 ms on a stop / 140 ms passing; AI 280 / 90 ms) and plays `cue("hop")` each step. Ships **jump** between spaces with no in-between frames. | Interpolate along the curved lane, with an arc hop, squash/stretch and a landing ripple. |
| Travel dice | The human presses **Roll** (`#btn-roll`). The result shows as text in the telemetry panel (`DICE 3+4=7 · break 0 · move 7`). Only Gravity Duel has animated die faces (`animateDicePair`, `.die`, `.rolling`). | Show travel dice on or near the board with anticipation and settle. |
| Route preview | #15 already draws a rocket-colored curved lane with clickable landing stops, a break-cost hover, and an unaffordable state. | Light up the stops, and have the camera frame the route so a phone player can see every option. |
| Pacing control | Header **Speed** select `#anim-speed`: Slow 1.65× / Normal 1× / Fast 0.42× / Instant 0 (`heliopoly-anim-speed`, `animMs()`). | Every new animation must scale with `animMs()` and become a no-op at Instant. |
| Sound / haptics | #360 added `src/audio/sfx.ts` (`diceRoll`, `hop`, `claim`, `duelClash`, `duelWin`, `gameWin`, `gameLoss`, …), `haptics.ts` (`navigator.vibrate`), and a header mute toggle. | Reuse these cues and add a few Journey cues. No audio files. |
| Reduced motion | `botEvoReducedMotion()` checks `prefers-reduced-motion` for **Bot Evolution only**. Journey hops and dice ignore it. | Enhanced mode must honor it. Classic stays as shipped. |
| Events | Ledger events, strikes, leaks and elimination appear as full-screen `#announce-root` clerk cards. Auctions use `#auction-root`. | Frame the affected space behind the card and show deltas on the board. |
| Layout | `fitBoardToViewport()` (#83) and the phone rules squeeze the board onto iPad landscape and phones (epic #155 phone layout: "board is the page"). `isStackedShell()` covers ≤900 px and portrait tablets. | Camera framing has to respect the fitted board and keep Roll / Book / End thumbs reachable. |
| In-flight refactors | Open PR **#355** moves `boardProjector`, `getStarField`, `drawBoard` and the route-preview types into `src/renderer.ts` (#23, In review). Open PR **#354** splits `src/style.css` into `src/styles/` (#165, In review). | Build on whichever layout has landed. Do not duplicate board drawing in `main.ts` if `renderer.ts` exists. |

## 3. Research: how other digital board games make the board feel alive

Sources are listed in §9. The takeaways are grouped by pattern, not by game.

### 3.1 Camera and viewport
- **The camera is core feel, not decoration.** The Monopoly GO team lead wrote that "rolling the dice and moving your token" took months, with "an archive that shows all the different approaches that were taken with just the camera": where it sits by default, whether and how it tracks the token, field of view, minimum and maximum zoom, and "what's going to be different on tablet vs. phone resolutions." Treat camera tuning as a HITL-driven iteration, not a one-shot setting.
- **Players reach for zoom when the board is dense.** A Root Digital reviewer said there is "almost too much" on screen and that they had "to zoom out to get a better idea," while zooming out costs "personality." Players want both close detail and the overview, so give them an easy way to switch.
- **Zoom and pan on phones make boards playable.** Board Game Arena players praised its zoom/pan interface as making games "much more playable and enjoyable when playing on mobile phone."
- **Framing directs attention.** Mario Party's board camera moves and cuts to show who is acting and what is at stake. The lesson for us is that the camera tells the story of the turn.

### 3.2 Dice and piece motion
- **Dice must feel physical but resolve fast.** The Monopoly GO team wanted dice that "feel like real dice" and "roll quickly, but… feel natural," with the right sound. They also learned the dice "didn't need to be on camera at all times."
- **Readable, thematic motion.** Root Digital has warriors that "march through the woods in an orderly way," trees that sway, and tumbling dice "in front of a big dust cloud." Armello's pieces "snarl, brace themselves, and look furtively around" while waiting, and its cards are "animated beautifully." Idle life and expressive pieces make a board feel inhabited.

### 3.3 Spatial feedback
- **Juice is feedback with a hierarchy.** Small actions get small reactions and milestones get big ones: "When everything is loud, nothing feels special." Anticipation, follow-through, squash, sound and haptics are the standard tools. "Juice must never hide information," and effects that drop frames make a game feel worse.
- **Floating numbers put the result where the eye already is.** Floating delta numbers are a common way to turn an abstract stat change into satisfying, glanceable feedback at the point of action.

### 3.4 Pacing
- **Slow animations wear players down.** Kotaku on Humankind: single moves taking "8 or 10 seconds" add up, and later in a game players "want to manage… not watch." Root's reviewer wished they could "speed up the time it takes the AI to take the turns." Every delight beat must be short, skippable, and scaled by the Speed setting.

### 3.5 Accessibility
- **WCAG 2.3.3 (Animation from Interactions)** says motion triggered by interaction should be disableable unless it is essential, because large camera and parallax motion can trigger vestibular symptoms. Honor `prefers-reduced-motion`: replace camera travel with cuts or cross-fades and drop hops and shake.

## 4. Feature catalog (candidates, not an exhaustive list)

Each item is marked with the phase that ships it. All items apply **only in Enhanced Board (Beta)** unless stated.

### A. Opt-in foundation and safety (Phase 0)
- A1. **"Enhanced Board (Beta)" setting**, off by default, stored per device in `localStorage` (`heliopoly.journey-board-mode` = `classic` | `enhanced`). Placed next to Speed / sound in the header or in Pilot Controls. Switching is instant, mid-flight, and needs no reload.
- A2. **Mode root flag**: `data-journey-board="enhanced"` on the board stage, so CSS and drawing branch in one place and Classic code paths are untouched.
- A3. **Camera module** (pure math plus a small animator): `{ cx, cy, zoom }`, clamped zoom (about 1.0–2.2×), clamped pan so the board edge never leaves empty space, spring/ease interpolation, and `screenToBoard()` for hit-testing.
- A4. **Reduced-motion and Speed plumbing**: `prefers-reduced-motion` (live updates if the OS setting changes), `animMs()` scaling, and Instant meaning no camera travel.
- A5. **Tap-to-skip**: tapping the board (not a route stop or inspected body) during a beat jumps to the end state.
- A6. **Performance guardrails**: animate only while a beat is running (no idle rAF loop unless ambient life is on and visible), reuse the cached star field, keep a 60 fps target on iPad, and pause when the tab is hidden.

### B. Camera and viewport choreography (Phase 1)
- B1. **Follow the active rocket** during hops with a soft spring, zooming in modestly (about 1.4× on desktop/iPad, about 1.6× on phones where spaces are small).
- B2. **Landing focus**: on arrival, settle on the landing space for a short beat (about 600 ms at Normal), then ease back to the overview.
- B3. **Overview snap-back** after every beat and whenever the human must choose (route preview, Buy, duel stance, auction), so decisions are never made on a cropped board unless Phase 1 explicitly frames the route.
- B4. **Manual pan and zoom**: drag to pan, pinch or wheel to zoom, double-tap to toggle overview/close. A **"Recenter"** chip appears when the view is off the default and restores the overview.
- B5. **Route framing**: when the #15 route preview appears, frame the route's bounding box so every clickable stop is visible, especially on phones.
- B6. **Responsive framing**: separate zoom caps and margins for phone portrait, iPad landscape (fitted board, #83) and desktop. Never move or cover the Roll / Book / End thumbs.

### C. Tactile pieces and dice (Phase 2)
- C1. **Arc hop along the lane**: interpolate each step along the curved lane polyline with a small lift arc, nose pointing along travel, and a slight squash on landing.
- C2. **Landing ripple** on the destination space, stronger on the final stop than on pass-throughs.
- C3. **Travel dice on the board**: after Roll, show the two dice near the active rocket (or top-center on phones), with tumble, settle and a highlight of the total. Reuse the duel `.die` art. The telemetry text stays.
- C4. **Route stops light up in order** as the rocket passes, and the chosen break stop gets a distinct marker.
- C5. **Retrograde facing** (if #43 "doubles let your rocket turn around" ships): a small turn-around flourish when facing flips.

### D. Spatial board feedback and event storytelling (Phase 3)
- D1. **Floating delta chips** at the affected space or rocket: `+⍼400` Earth landing, `+⍼200` passing Earth, `−rent`, fuel burn on leaving a well, `−break fuel`, strike `+½ starting cash`, leak (half tanks). Color by gain/loss, with a sign so color is not the only cue.
- D2. **Space reactions**: claim stamp plus halo bloom in the owner's color on Buy; depot icon drops in on placement; monopoly completion (all deeds in a system) gets a system-wide ring sweep.
- D3. **Event framing**: when a ledger card (`#announce-root`) appears, the board behind it frames the affected body or rocket, and the card result plays as a board reaction when dismissed.
- D4. **Gravity Duel on the lane**: frame both rockets on the blank lane, with a clash flash, and the loser knocked back one space with a visible shove.
- D5. **Resource flight** (stretch): a small ⍼ or fuel glyph flies between the side panel totals and the space. Skip if it competes with the chips.

### E. Turn pacing, spotlight and context cues (Phase 4)
- E1. **Active-rocket spotlight**: a soft glow under the rocket whose turn it is; other rockets dim slightly.
- E2. **Turn handoff beat**: a short banner in the player's color ("The Ada's turn"), about 700 ms, skipped at Fast/Instant.
- E3. **Focus vignette** during focused beats (duel, event, auction) that dims the rest of the board slightly. Keep it subtle and never hide labels.
- E4. **AI-turn compression**: on Fast, AI hops and camera moves are shorter; at Instant, AI turns show only the end state.
- E5. **Waiting-state idle**: the human rocket has a gentle bob while it waits for Roll.

### F. Ambient board life, audio and celebrations (Phase 5)
- F1. **Ambient Sun**: a slow corona shimmer. Optional very slow star twinkle. Both are low contrast and pause when hidden.
- F2. **Ring drift**: a very slow drift of the dashed rings, tied to the existing Rings opacity setting.
- F3. **Journey sound cues** (synthesized, respecting mute): camera whoosh (very soft), dice settle, chip gain/loss, monopoly sting, rotation chime.
- F4. **Celebrations**: completing a **rotation** (a full loop home, +3 depots) gets a lap flourish at Earth; winning as "last rocket flying" gets a board-wide celebration alongside the existing end screen and `gameWin`.
- F5. **Haptics**: reuse `hop`, `claim`, `clash`, `win` patterns on landing beats where `navigator.vibrate` exists.

## 5. Phased delivery (each chunk delights on its own)

| Phase | Chunk | Player-visible delight | Depends on |
| --- | --- | --- | --- |
| 0 | **Enhanced Board (Beta) toggle + camera foundation** | A clearly labeled opt-in switch. With it on, manual pan/zoom, pinch, double-tap and Recenter work. Classic is unchanged. | none (see §7 on #355/#354) |
| 1 | **Camera choreography** | The board follows your rocket as it flies, settles on where you land, frames your route choices, then returns to the overview. | Phase 0 |
| 2 | **Arc hops, landing ripples, travel dice** | Rockets fly in smooth arcs along the curved lanes instead of jumping, land with a ripple, and your roll tumbles onto the board. | Phase 0 (camera optional) |
| 3 | **On-board feedback and event framing** | Money and fuel changes pop up right on the space; claims stamp; events and duels frame the action. | Phase 0 |
| 4 | **Turn spotlight and pacing cues** | You always know whose turn it is; handoffs feel deliberate; AI turns stay brisk. | Phase 0 |
| 5 | **Ambient life, sound and celebrations** | The solar system feels alive; rotations and the final win get a moment. | Phases 0–3 recommended |

Order is a suggestion for helio-chief, who owns backlog priority. Phases 2–4 are independent of each other.

## 6. Acceptance principles for every chunk

1. **Classic default unchanged.** With Enhanced off (the default), screenshots and behavior match `main` before the change, including hop timing, route preview and hit-testing.
2. **Enhanced only.** New visuals run only when `data-journey-board="enhanced"`.
3. **Deterministic rules.** No reads or writes of game state beyond presentation. Same seed plus same actions gives the same outcome in both modes.
4. **Speed respected.** All durations go through `animMs()`; Instant shows end states only.
5. **Reduced motion respected.** With `prefers-reduced-motion: reduce`, no camera travel, hops, shake or ambient motion; use cuts or short fades, and keep the information (chips, spotlight) as static cues.
6. **Hit-testing stays correct** at every zoom and pan (route stops #15, body inspect, warp).
7. **Phone geometry holds.** `npm run test:phone:all` passes, and Roll / Book / End stay on screen at 390×844.
8. **HITL** on preview.heliopoly.live (redirects to beta.heliopoly.live) on desktop, iPad landscape and phone portrait, in both modes.

## 7. Scope and coordination notes

- **Journey only.** Board drawing, hop animation and the dice readout live in the shared shell `src/main.ts` (and `src/renderer.ts` once #355 lands), which also hosts Arcade and Lab. Enhanced code should sit in new Journey-only modules (for example `src/journey/enhancedBoard.ts` and `src/journey/camera.ts`) with thin hooks at `drawBoard`, `animatePath` and the roll path. Any hook in shared files needs **helio-chief's OK**.
- **Refactor timing.** If PR #355 (renderer extraction) or #354 (CSS split) merges first, Phase 0 should target `src/renderer.ts` / `src/styles/`. Otherwise keep Phase 0 changes small to avoid conflicts.
- **Naming.** "Beta" here means the feature's maturity. It is unrelated to the `beta.heliopoly.live` host. The setting label "Enhanced Board (Beta)" should make that clear in copy if it confuses testers.
- **Not in scope:** Arcade/Lab visuals, rules changes, 3D rendering, App Store metadata.

## 8. Open questions for Jacob / helio-chief

1. Where should the toggle live: header next to Speed, Pilot Controls, or Journey setup?
2. Should Enhanced mode default to **off** for everyone (recommended), or turn on for new players after a prompt?
3. Camera follow on **AI turns** too, or only on the human's rocket (recommended first: human always, AI only at Slow/Normal)?
4. Should Classic Journey ever honor `prefers-reduced-motion`? Today it does not. Changing that would alter the default experience, so it is left out here.

## 9. Sources

- Monopoly GO camera and dice iteration (team lead retrospective): https://www.linkedin.com/pulse/monopoly-go-obvious-lesson-michael-fitch-qmkec
- Monopoly GO review (fast, satisfying loop): https://www.androidcentral.com/gaming/android-games/monopoly-go-review
- Root Digital review (zoom in/out trade-off, animated dice and pieces, AI speed wish): https://www.meeplemountain.com/reviews/root-digital/
- Armello review (idle character life, animated cards): https://spritesanddice.com/reviews/armello-review-board-game-given-virtual-life/
- Board Game Arena zoomable interface on mobile: https://forum.boardgamearena.com/viewtopic.php?t=36327&view=print
- Mario Party camera and framing: https://petapixel.com/2024/11/12/photographers-could-learn-a-thing-or-two-from-mario-party/ and https://kotaku.com/breaking-mario-party-8-reveals-the-importance-of-camera-1824243075
- Wingspan Digital review (turn-start reminders, habitat views): https://www.meeplemountain.com/reviews/wingspan-digital/
- Juice and feedback hierarchy: https://taphivestudios.com/juice-and-game-feel/
- Floating numbers as feedback: https://gamejuice.co.uk/articles/damage-numbers-satisfying-feedback
- Slow animations hurt pacing (Humankind): https://kotaku.com/humankind-s-animations-are-too-damn-slow-1847514799
- WCAG 2.3.3 Animation from Interactions: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html

## 10. Tracking issues

Epic: [#370](https://github.com/diagonalcounty/heliopoly/issues/370). Phases #371–#376 are linked as sub-issues of #370. All seven are on Project #2 in **Backlog**; existing order was not changed.

| Phase | Issue | Title |
| --- | --- | --- |
| Epic | [#370](https://github.com/diagonalcounty/heliopoly/issues/370) | Epic: Journey Enhanced Board (Beta) — interactive board (camera, motion, feedback), Classic stays default |
| 0 | [#371](https://github.com/diagonalcounty/heliopoly/issues/371) | Journey Enhanced Board (Beta) P0: opt-in toggle + camera foundation (manual pan/zoom, Recenter) |
| 1 | [#372](https://github.com/diagonalcounty/heliopoly/issues/372) | Journey Enhanced Board (Beta) P1: camera choreography — follow rocket, landing focus, route framing, overview snap-back |
| 2 | [#373](https://github.com/diagonalcounty/heliopoly/issues/373) | Journey Enhanced Board (Beta) P2: arc hops along lanes, landing ripples, travel dice on the board |
| 3 | [#374](https://github.com/diagonalcounty/heliopoly/issues/374) | Journey Enhanced Board (Beta) P3: on-board feedback chips, claim/depot reactions, event and duel framing |
| 4 | [#375](https://github.com/diagonalcounty/heliopoly/issues/375) | Journey Enhanced Board (Beta) P4: turn spotlight, handoff beats, AI-turn pacing |
| 5 | [#376](https://github.com/diagonalcounty/heliopoly/issues/376) | Journey Enhanced Board (Beta) P5: ambient solar-system life, Journey sound cues, rotation and win celebrations |

