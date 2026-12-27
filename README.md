# Sky Hop: Special Delivery

A small 3D platform game. Last night's wind scattered the mail across the sky. Run, jump and ride a paper
plane between islands, deliver parcels to the Skyport Crew, and collect the lost letters on the way.

## Play

Double-click **Play Sky Hop.cmd**. The game opens in your browser. Close the black window when you are done.
It runs only on this PC, works without internet, and saves your progress in the browser.

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Run | WASD or arrows | left stick | drag on the left |
| Jump | Space | A | red button |
| Glide | hold Space in the air | hold A | hold the button |
| Look around | drag the mouse, or Q and E | right stick | drag on the right |
| Pause, restart, sound | P, R, M | Start | II button |

Three routes: Morning Post, Wind Season, Night Express. Each has three stamps: deliver both parcels,
find every letter, and beat the clock. Everyone you deliver to becomes a courier you can play as.
Finish the last route for the ending.

## Change things

- `js/settings.js`: speed, jump, gliding, camera, music volume. Change a number, save, reload the page.
- `js/levels.js`: islands, letters, scenery, and everything the crew says.

## How it is built

Plain web files and a local copy of Three.js r188. Nothing to install or build, and every path is relative.

| File | Job |
|---|---|
| `js/sim.js` | the rules, with no graphics |
| `js/world.js` | islands, sky, letters, fans, storms |
| `js/assets.js` | loads the crew and props, plays their moves |
| `js/audio.js` | sounds, and music played live |
| `js/main.js` | controls, camera, menus, the ending |
| `play.py` | the small server behind the launcher |

## Check it

    node tests/bot.mjs          a bot plays every route and proves every letter can be reached (1 second)
    python tests/browser.py     plays the real game in a browser (about a minute, needs Playwright)

Credits are in `CREDITS.md`. Started by OpenCode as a small one-level game, finished by Claude.
