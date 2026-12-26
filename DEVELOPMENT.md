# BA Sports development notes

## Stack and architecture

Three.js renders a live WebGL 2 scene. JavaScript ES modules keep the previous BA Sports engine and server compatible and allow a single offline HTML build. The shared game module accepts role-specific commands and advances a finite-state match. The browser runs this module for solo matches. For private rooms, Node.js runs it and sends authoritative state transitions over WebSockets. Clients animate between updates using the server clock and a bounded latency estimate. Actions carry the delivery sequence number to reject stale input.

The physics model uses a parabolic delivery under gravity, a pitch restitution coefficient, lateral swing or post-bounce turn, a timing and reach test at the bat plane, and a sampled shot path with drag, ground friction and bounce. Delivery time is stretched for playability. Bat animation uses the calculated contact sample. This is an arcade collision model with tolerances, not a rigid-body bat simulation. Fielders compete to intercept using distance, height and reaction time. A return clock determines whether a run was completed. The match engine commits the result once, then transitions through the celebration, over, innings break or final scorecard.

## Player models in 1.19

The studio and match meshes use the same torso and limb profiles in player-model.js. Fold shading is baked into vertex colours when the meshes are built. Printed panels keep their texture, and the unprinted surfaces use the existing merged mesh. Each guard follows its knee as a single rigid batch. The joint lengths, blade anchor and contact plane are unchanged.

## Fielding and commentary in 1.18

The physics solver assigns one pursuer to each shot. Nonnegative indices retain their field editor positions. The bowler and wicketkeeper use indices −2 and −3. The solver keeps the outbound path separate from the return and records the actual travel and collection times. The legacy path reader remains available for saved games.

The shared running clock locks a plan at pickup, using the runners’ current leg and their projected time to either crease. Each plan carries absolute release and arrival offsets in milliseconds from the play start. The host includes the decision in the running log for action replays. The live view, projected HUD and replay all read the same clock. The wicket end and number of completed crossings determine the dismissed player. A stored dive is always toward the keeper.

The commentary module selects local recordings and captions using delivery sequence, phase and confirmed results. Audio uses the existing Web Audio context with a nine-clip cache. Settings, language selection, mute and commentary history stay on each device. No audio data travels through room messages. To add a call, add corresponding caption entries, MP3 assets and imports in voices.js, then reference their index in commentary.js.

## Action replay in 1.17

The host keeps the result active for the celebration plus up to 3,600 ms of replay. The skip bit mask records each seat independently. The client draws a temporary flight or play view from the resolved path with the original batter IDs, the same contact timestamp, and runner snapshots from input changes. A replay cannot call the scoring engine. Camera cuts affect only that render. The match clock, including replay progress, stops while paused. Old saves without replay metadata still complete on their original schedule.

## Running pace in 1.16.1

The fielding solver stores the collecting fielder’s speed in metres per second on the shot result. Both runners use that speed across the 18.06 m trip. Normal acceleration takes 350 ms and sprint acceleration takes 90 ms. The running overlay, AI calls, direct-hit decision and dive share the same clock. Byes and old results without a recorded fielder use 6 m/s. The ball playback multiplier remains independent.

## Return and wicket timing in 1.16

The shared batting module applies the playback multiplier to the post-contact travel window. `throwTimes` defines the collection and release fractions for both simulation and rendering. The match host and the projected client state use `advance` to determine the threatened leg and the time of a grounded crossing. `src/crease.js` uses those times to drive the reaching hand, slide, bat and recovery, and uses `bowledImpactMs` for ball deflection and the wicket. The audio cue shares that timestamp. AI batting and adjudication use `lineCall` before and after the shot decision. Run `npm test` for the simulation and rig checks.

## Bowler reactions in 1.15

The match and Player Studio both select the animation with `bowlerCelebration` in `src/celebrations.js`. The default for a bowler is `pump`. Register future signature animations there before the fallback. The match calls `wicketAnimation` only for credited dismissals in the result phase. The player rig in `src/player-model.js` creates articulated hands on first use, then `deliveryPose` restores the original grip and face. The motion tracks in `src/wicket.js` map reference seconds to the shared result clock. The supplied video is not bundled.

## Bowling clock in 1.14.1

The shared clock schedules release at the end of the 2,000 ms plan plus `runUpMs(spin)`. The match rig, planning overlay and footstep audio all use that duration. The pace track prepends five pairs of strides to the original delivery. Spin shortens the approach before the gather. The ball still leaves the fingers at t = 0. The Bowler lens eases from 34 to 31.35 degrees before release and returns during play. The automatic End on camera stays at (0, 13.5, −112) and looks at (0, 0.76, −6.5). Its vertical field of view eases from 4.92° to 4° between 1,350 ms and 35 ms before release, then holds through contact. The existing aspect correction still applies on narrow screens.

## Bumrah portrait and wicket animation in 1.11

The fitted sections and UVs in `src/bumrah-head.js` use the supplied frontal photo. The sides, rear hair and depth are approximations from this single view. The original photo is embedded as a WebP texture. Match appearances use a closed-mouth variation. The fielding mesh has fewer subdivisions to limit cost.

The arm, hand, step and gaze timing in `src/bumrah.js` is hand-keyed from the supplied celebration video. The original video is not bundled. `isBumrahWicket` uses the result and current bowler before the next delivery. It excludes run-outs just as the bowling figures do. Replay and live match use the same motion with different camera framing. Scoring, other players and network state are unchanged.

## Bowling action in 1.10

The delivery in `src/delivery.js` was hand-keyed from the supplied Jassi bowling clip. The clip is not distributed with the game. The tracks use milliseconds around the existing release time, with an approach starting 1,350 ms before release. The model uses its own upper arm and forearm lengths throughout the action. Foot targets use the same two-link joint solver as the batting stance.

The match and Player Studio both call `deliveryPose`. The ball follows the right hand until the launch position in `ballAt`. The origin is calibrated once per rig and does not depend on seeing the frame at time zero. Run `npm test` to check all five bowlers, including foot stability, release position, elbow extension, joint continuity and recovery. The studio replays the motion at reduced speed with a sample straight delivery.

## Shared player model in 1.9

All roster members use `src/player-model.js`. The existing portrait and procedural faces keep their own geometry and materials. The head attaches to the neck as one unit. Fielders use fewer surface subdivisions to reduce match rendering work. It creates the approved studio pose and jointed match variants from shared shapes. Each leg uses a skinned mesh for the trousers and a rigid pad on the shin. The hand solver follows the original impact point. Rigid decorative parts are merged per joint to reduce draw calls. The kit, number and portrait are assigned before packing.

`tests/players.js` checks the match rig using the shipped Three.js code with texture drawing stubbed out. To check the live view, open Player studio and switch from Full body to Stance, then play a delivery with Kohli on strike.

## Source map

| Project path | Responsibility |
| --- | --- |
| src/roster.js | Editable draft cards, jersey surnames, clubs, colours, squad sizes, validation |
| src/game.js and src/common.js | Lifecycle, settings, venue parameters, scoring, strike, bowler eligibility and command validation |
| src/batting.js and src/bowling.js | Contact, timing, dismissals, speed, variations, release error and bounce parameters |
| src/physics.js | Delivery and outgoing trajectory, interception and boundary crossing |
| src/running.js | Calls, sprinting, completed runs and run-outs |
| src/ai.js | Pace and length variation, shot risk, field gaps, chase pressure and difficulty |
| src/fabric.js, src/player-model.js, src/portrait.js, src/salute.js and src/wave.js | Procedural kit, three UV-mapped faces, articulated arm and necklace animation, hand-driven cloth |
| src/stance.js | Handed batting pose, two-link leg and arm solvers, bat pickup and alignment with contact |
| src/dhoni.js | Bat raise timed to the supplied video, with separate grip and blade hand positions |
| src/scene.js | Three.js stadium, pitch, lighting, jersey textures, athletes and crowd |
| src/animation.js and src/camera.js | Poses, grip, stroke alignment, umpire signals and camera targets |
| src/crowd.js and src/crowd.mp3 | Stereo stadium loop, crossfade, scene volume and event swells |
| src/celebrations.js and src/audio.js | Event hooks, synthesised sound, music and optional replacement audio |
| src/network.js and server.js | Room transport, clock estimation, readiness, disconnects, reconnect and authoritative state |
| src/client.js, src/brand.svg and src/style.css | Controls, UI, local solo storage, identity and responsive layout |
| tests/engine.js, tests/stance.js, tests/crowd.js, tests/rooms.js and tests/clock.cjs | Rules, complete simulated matches and a local two-client integration test |
| build.js, package.json and package-lock.json | Build tasks and dependency versions |
| public/index.html and host.cjs | Prebuilt offline browser game and Node room host |

### Dependencies and assets

- Three.js and its geometry utilities provide rendering. Web Audio supplies effects. The ws package handles server-side room connections. esbuild creates both bundles. Prettier formats source.
- The BA badge is SVG. The Barlow and Barlow Condensed fonts are embedded WOFF2 files. Lucide supplies interface icons. Licensing notices are in THIRD-PARTY.txt and in the HTML.
- The stadium, gear, figures, crowd textures and uniforms are generated in code. No external model, image download, player scan or audio recording is required. The supplied screenshot guided the broadcast camera and art direction. esbuild embeds the three supplied WebP portraits, the original MP4, the edited stereo crowd MP3 and the full celebration MP3 using data URLs. The client decodes the recording once, schedules a 3.35-second segment and applies a gain envelope. Replace src/celebration.mp3 to change the cue. The result duration in src/celebrations.js is shared by both clients and the match host.
- To expand the pool, append rows in src/roster.js using the existing field order. Keep old indices stable for saved matches. Set the batter count in src/roster.js. The wicket limit is one less than the number of batters. Keep at least two batters available after each nonterminal wicket. The current layout and field set are designed for 5 + 3, with enough default fielding positions for 5 + 5. Larger pools need UI testing. Changing the squad size requires a new match.
- The four celebration entries accept a custom sound URL or data URI, a pose callback and a camera callback. Rebuild to apply edits. For a portable HTML use an embedded audio data URI. Custom GLB animation clips and runtime uploads would require a loader, retargeting and an asset UI.

## Recorded stadium crowd

The source was the uploaded 56-second recording. The stereo edit in src/crowd.mp3 uses 29.60–36.95, 9.55–14.93, 52.93–55.95, 20.98–25.00, 1.25–5.80 and 42.68–45.38 seconds in that order. It uses a 91 Hz to 9.3 kHz bandpass, level matching and overlapping equal-power fades. The 32 kHz file is 22.26 seconds long. The app blends the tail over the first 1.08 seconds of decoded samples and sets the loop endpoint before the duplicated tail. Replace the MP3 and run npm run build to change the recording.

One source starts after browser audio activation. Its event gain, screen gain and Crowd slider act independently. The existing music and effects use their own buses. If decoding fails the game falls back to synthesized ambience.

## Stance and bat raise

The optional final roster column is batting handedness. Use 1 for right-handed and -1 for left-handed. Only joint targets are mirrored, keeping the jersey text readable. The raised guard is derived from the supplied batting still. The swing uses the same contact sample as the ball path. Tests check the glove and blade positions across multiple heights and lines.

The Dhoni sequence in src/dhoni.js is timed to the uploaded clip. Point the handle at about 0.5 s, dip the head, raise the bat at 0.81–1.04 s and hold until the clip ends, then recover. Studio plays src/dhoni.mp4 locally and silently. The live match uses the rig with the shared match clock, so scoring and playback do not depend on video decoding. Edit the head contour in src/portrait.js if replacing the 1280 × 720 WebP. The source and standalone HTML include the original assets.

## Team kits

Keep the team indexes in src/roster.js stable for saves. The teamOrder array sets the menu order. The colour fields control the base, shoulders, trim, trousers, helmet and lettering. The jerseyPanel function in src/fabric.js draws each front and back for the 3D shirt, menu preview and cloth celebration. The team selector uses the same palette in solo and private rooms.

## Verification

Run npm test. Twenty-three tests cover all 90 team matchups, the fourth-wicket limit, last-pair chases, stereo loop transitions, scene volume, all three signature celebrations, glove alignment, planted feet, mirrored stances, bat contact, match-ending audio cues, squad validation, timing progression, both innings at 5/10/20 overs in both orders, bowling quotas, extras, strike, sprinting, run-outs, flight, bounce, boundaries, catching, bowled, LBW, stumping, free hits, role checks and a two-client match with a rejoin. The WebSocket test runs the first shot in real time and advances the test server clock for later deliveries.

Browser checks through version 1.5 used headless Chromium and software WebGL. Checks included menu and squad screens, desktop and mobile-sized layouts, pause, save, resume, a complete five-over-format solo game with accelerated time and simulated input, timed fours and sixes, dismissals, innings change, results and return to menu. A separate local browser pair created a room, selected squads, completed the toss, saw an identical wicket and score, then observed the disconnect notice. For versions 1.3 through 1.5, browser instrumentation also confirmed that each four, six and wicket scheduled the uploaded buffer from offset zero for 3.35 seconds. These checks do not measure real-device frame rates, audio quality or public internet latency.

## Status and roadmap

| Phase | Implemented in this prototype | Remaining work |
| --- | --- | --- |
| 1 · Solo | Playable two-innings game, four-wicket limit, AI, timing, manual running, scoreboard, sound cues, signals and celebrations | Playtest timing, mobile controls and match balance on real devices |
| 2 · Squad | Seven batting and five bowling cards, exact 5 + 3 draft, kit colours, numbered original athletes | More varied bodies, clothing and stances. Replace rigid limbs with original rigged GLB models, skinning and authored clips |
| 3 · Rules | Longer formats, spin and swing, catches, throws, LBW, wides, no-balls, stumping, run-outs and tactical AI | Refine leg-side wides, pad projection, byes, keeper collisions, crossing and free-hit edge cases. Add complete umpire sequences and deeper field tactics |
| 4 · Rooms | Private codes, player names, squad readiness, toss, score sync, pause and reconnect | Test geographically separated players, packet loss and sustained load. Add persistent recovery before a public launch |
| 5 · Presentation | Day and night, crowd motion and flashes, shot tracking, celebration views, scalable resolution, Web Audio and code hooks | Individual spectator animation, fuller stadium variation, recorded umpire audio, clip uploads, and measured 60 FPS performance budgets |

All grounds currently use one stadium design with different parameters. The keeper, officials and fielders use simplified movement. The square-leg official is stationary. Running and shots use compressed timing. The AI is heuristic. Match awards use simple run and wicket weights. The room server is intended for private testing. A deployed public multiplayer service and cross-device certification are outside this build.
