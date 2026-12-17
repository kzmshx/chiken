# Changelog

## [0.46.1](https://github.com/kzmshx/chiken/compare/v0.46.0...v0.46.1) (2026-12-17)


### Bug Fixes

* **cli:** stop writes when CHIKEN_FOLDER and the current folder are in different data folders ([#292](https://github.com/kzmshx/chiken/issues/292)) ([a1cde44](https://github.com/kzmshx/chiken/commit/a1cde44a999b22523c2b2bcfa40817ce95452a84))

## [0.46.0](https://github.com/kzmshx/chiken/compare/v0.45.0...v0.46.0) (2026-12-07)


### Features

* **cli:** move a link of an insight to other targets with its reason in one write (tag --from) ([#288](https://github.com/kzmshx/chiken/issues/288)) ([835eced](https://github.com/kzmshx/chiken/commit/835eced5769c03813d4b29cac7dcdd2d0b366471))
* **screen:** route every line of the map diagrams on the screen around cards and frame titles, in one way ([#286](https://github.com/kzmshx/chiken/issues/286)) ([7e1724e](https://github.com/kzmshx/chiken/commit/7e1724edc26151f47bfcd5eedc2dde512dfb5237))

## [0.45.0](https://github.com/kzmshx/chiken/compare/v0.44.0...v0.45.0) (2026-12-07)


### Features

* **screen:** widen a goal or area frame on the map diagrams until its name fits in two lines, up to two cards wide ([#283](https://github.com/kzmshx/chiken/issues/283)) ([45fb0de](https://github.com/kzmshx/chiken/commit/45fb0deb529e8e56ed8c91e3abcfe1b1c437a0af))


### Bug Fixes

* **screen:** name only the goals the diagram draws on the goal chip when a milestone narrows it, and say which have nothing in it ([#285](https://github.com/kzmshx/chiken/issues/285)) ([8368d95](https://github.com/kzmshx/chiken/commit/8368d95b07a9c1847bc64d6fc61ec73d9d690c2e))

## [0.44.0](https://github.com/kzmshx/chiken/compare/v0.43.0...v0.44.0) (2026-12-06)


### Features

* **screen:** link an insight to an end condition from edit mode, and keep the arrow beside what moves a condition ([#279](https://github.com/kzmshx/chiken/issues/279)) ([47f73a3](https://github.com/kzmshx/chiken/commit/47f73a374208c2629fffa99bcf4169d1bd4ae2da))
* **screen:** pick filter values from one field each instead of a row of chips ([#282](https://github.com/kzmshx/chiken/issues/282)) ([f3c2326](https://github.com/kzmshx/chiken/commit/f3c23266eb73bb2b487eebe00dfcf4411c6902ca))


### Bug Fixes

* **screen:** list only the goals with something in the milestone picked on the action map ([#281](https://github.com/kzmshx/chiken/issues/281)) ([511a7f4](https://github.com/kzmshx/chiken/commit/511a7f43d8370fc0f9c513b921f9e37325d6336a))

## [0.43.0](https://github.com/kzmshx/chiken/compare/v0.42.0...v0.43.0) (2026-12-06)


### Features

* never cut the name of a goal or area frame on the map diagrams (ADR-0098) ([#277](https://github.com/kzmshx/chiken/issues/277)) ([1734113](https://github.com/kzmshx/chiken/commit/17341136714371c61f6655cc7a9e88d75a1dc952))

## [0.42.0](https://github.com/kzmshx/chiken/compare/v0.41.0...v0.42.0) (2026-12-06)


### ⚠ BREAKING CHANGES

* format 18 -> 19, the migration writes lastIds from the notes there now

### Features

* keep the highest number given to each kind of ID in chiken.yaml, so a removed ID is not given again (ADR-0096) ([#274](https://github.com/kzmshx/chiken/issues/274)) ([b63d1a0](https://github.com/kzmshx/chiken/commit/b63d1a09ec274f14fc0da0dbb5f9bca68b413f20))
* warn no_why on an open problem that has cost, risk or outsideCost but no grounds in why it is a problem (ADR-0097) ([#276](https://github.com/kzmshx/chiken/issues/276)) ([1a45273](https://github.com/kzmshx/chiken/commit/1a452731dae5ccd4bfd6b594436e425d83ecddfb))


### Bug Fixes

* **agents:** merge problems with problem merge and fold actions, instead of archiving or removing with rm --into ([#275](https://github.com/kzmshx/chiken/issues/275)) ([5db8cd7](https://github.com/kzmshx/chiken/commit/5db8cd7b7919187aa2206d4f6b4c0d1512088c12))
* **ci:** give npm stage publish the packed file as ./pkg/*.tgz, which it otherwise reads as a GitHub repository ([#270](https://github.com/kzmshx/chiken/issues/270)) ([97d0463](https://github.com/kzmshx/chiken/commit/97d046340c42db3e05c28685bac2e064fea94e26))
* list a problem without cost as not set even with a risk, and say in the warning that actions others do stay in no milestone ([#273](https://github.com/kzmshx/chiken/issues/273)) ([f7a53ea](https://github.com/kzmshx/chiken/commit/f7a53eae4af466b94a5781db8c7ea4e165360135))

## [0.41.0](https://github.com/kzmshx/chiken/compare/v0.40.0...v0.41.0) (2026-12-06)


### Features

* lay out the milestone ledger as a row per goal, figures aligned, actions one line each ([#266](https://github.com/kzmshx/chiken/issues/266)) ([0559c33](https://github.com/kzmshx/chiken/commit/0559c33338fff32d3e85fe5d1b10a09dbfe04419))
* let an insight support one end condition of a goal or approach, written as G04[#3](https://github.com/kzmshx/chiken/issues/3), and size half-SP work into one action (ADR-0093) ([#263](https://github.com/kzmshx/chiken/issues/263)) ([bc57d1d](https://github.com/kzmshx/chiken/commit/bc57d1da15165d470beb02d004e579c64dca1b27))


### Bug Fixes

* give the problem chips on source cards an even inset around the ID badge and corners that follow it ([#262](https://github.com/kzmshx/chiken/issues/262)) ([3d2485e](https://github.com/kzmshx/chiken/commit/3d2485e37e3b15c3ee0e2b651396b9525f2a5594))


### Performance

* keep parsed notes for the life of the process, index the lookups of the diagram layout, and clear old backups (write 1,208 -&gt; 313 ms, apply of 20 entries 12.7 -&gt; 3.5 s at scale 10) ([#260](https://github.com/kzmshx/chiken/issues/260)) ([1ce8c3d](https://github.com/kzmshx/chiken/commit/1ce8c3d1e3cc02a4071d015cf550c69d822c3be2))

## [0.40.0](https://github.com/kzmshx/chiken/compare/v0.39.0...v0.40.0) (2026-12-06)


### Features

* draw approach and action IDs in the color of their problem (ADR-0092) ([#259](https://github.com/kzmshx/chiken/issues/259)) ([c286ef5](https://github.com/kzmshx/chiken/commit/c286ef51f0e748e39993fe7026d0c07f9e177b07))


### Bug Fixes

* count only live serves to the goal's own conditions as moving it, accept every goal of the problem in serves_outside, tell approaches the conditions nothing moves, ask grounds only of actions to do, and warn actions in progress that were not chosen or wait (ADR-0091) ([#257](https://github.com/kzmshx/chiken/issues/257)) ([894fa35](https://github.com/kzmshx/chiken/commit/894fa352495596f9306b63c5c2938c8c8caa7d02))
* drop script addresses from links and images, keep other pages from framing the edit screen, remake thumbnails of replaced images and leave out photos that cannot be read ([#253](https://github.com/kzmshx/chiken/issues/253)) ([9940dbf](https://github.com/kzmshx/chiken/commit/9940dbf1ad292bb0c9486240f468f287666ea389))
* let the empty-value box grow with its words, and show not set in the cost boxes instead of repeating the label above them ([#258](https://github.com/kzmshx/chiken/issues/258)) ([48ef619](https://github.com/kzmshx/chiken/commit/48ef6191300816ad437b7d27bea7ce72aa5ceb49))
* report a frontmatter field of the wrong shape with its file and field instead of stopping every command, and read a heading with a comment after it ([#256](https://github.com/kzmshx/chiken/issues/256)) ([e28c074](https://github.com/kzmshx/chiken/commit/e28c07496a56d38ee72f5d92b20248351ac2b0ec))


### Documentation

* bring the agent guides up to 0.39, and check what they name ([#255](https://github.com/kzmshx/chiken/issues/255)) ([501fe5c](https://github.com/kzmshx/chiken/commit/501fe5c776e3752271af40270066759a4a812d7c))

## [0.39.0](https://github.com/kzmshx/chiken/compare/v0.38.0...v0.39.0) (2026-12-06)


### Features

* call the done condition and the role by the user's words in Japanese, and rename the old heading in format 18 (ADR-0089) ([#251](https://github.com/kzmshx/chiken/issues/251)) ([fe736f6](https://github.com/kzmshx/chiken/commit/fe736f67c7c1d3ca94435ebb31dda32049833b81))
* close what tending goals still left open: end conditions nothing moves in the check, split reasons and area, cost none, status quo, now lines, split as, closed problems (ADR-0090) ([#252](https://github.com/kzmshx/chiken/issues/252)) ([fd78178](https://github.com/kzmshx/chiken/commit/fd78178afbe92fbb7fa5113235647e7c9b02a740))


### Bug Fixes

* **i18n:** call risk by the loanword Japanese speakers use, not a literal coinage ([#249](https://github.com/kzmshx/chiken/issues/249)) ([2d0dd06](https://github.com/kzmshx/chiken/commit/2d0dd06d538083046c887893978238d2681a109a))

## [0.38.0](https://github.com/kzmshx/chiken/compare/v0.37.0...v0.38.0) (2026-12-06)


### Features

* say when a goal has no end conditions, mark actions with a why, move goal questions and cost in a split, and list only the questions a milestone waits on (ADR-0088) ([#248](https://github.com/kzmshx/chiken/issues/248)) ([e9cfd2b](https://github.com/kzmshx/chiken/commit/e9cfd2b93e8f03e9a02db434c0b39e17992ed870))
* show end conditions, what moves them and history on the detail panels (ADR-0087) ([#247](https://github.com/kzmshx/chiken/issues/247)) ([336294f](https://github.com/kzmshx/chiken/commit/336294f5391bccea42c69a21647d08281038e000))


### Bug Fixes

* end an end condition at a paragraph after a blank line, instead of reading it into the item above ([#245](https://github.com/kzmshx/chiken/issues/245)) ([ded3342](https://github.com/kzmshx/chiken/commit/ded3342656fac998b646d658b2c583bc22388ea8))

## [0.37.0](https://github.com/kzmshx/chiken/compare/v0.36.0...v0.37.0) (2026-12-06)


### Features

* hold end conditions of goals and approaches, and say which of them actions and approaches move (ADR-0085) ([#243](https://github.com/kzmshx/chiken/issues/243)) ([67b2ab5](https://github.com/kzmshx/chiken/commit/67b2ab5d87492e1524fc8270ab3e4dc3c2f04c04))
* split and merge problems, and keep where a problem, approach or action came from (ADR-0084) ([#241](https://github.com/kzmshx/chiken/issues/241)) ([a165329](https://github.com/kzmshx/chiken/commit/a1653299c437f5a8ec43b495dd8025c9ebb487b4))
* title the content of an action by its kind (ADR-0086) ([#244](https://github.com/kzmshx/chiken/issues/244)) ([3e254fd](https://github.com/kzmshx/chiken/commit/3e254fdbe362abacffc26a7228150918fd650398))

## [0.36.0](https://github.com/kzmshx/chiken/compare/v0.35.0...v0.36.0) (2026-12-06)


### Features

* read one goal with its text, point at settled questions without an answer and problems holding many actions, and add the tend guide ([#238](https://github.com/kzmshx/chiken/issues/238)) ([edbb23a](https://github.com/kzmshx/chiken/commit/edbb23a0a929978757e77f8e3d9d1c529b7cb238))
* write any body section through set, settle a question only with an answer, and warn a settled question whose input is still to do (ADR-0083) ([#240](https://github.com/kzmshx/chiken/issues/240)) ([1f41c88](https://github.com/kzmshx/chiken/commit/1f41c8832e46edd7289b6b9b8e44435dc3329f89))

## [0.35.0](https://github.com/kzmshx/chiken/compare/v0.34.2...v0.35.0) (2026-12-06)


### Features

* **domain:** let an approach wait for a question through its needs (ADR-0081) ([#236](https://github.com/kzmshx/chiken/issues/236)) ([524d33f](https://github.com/kzmshx/chiken/commit/524d33f442dcdfb9972fb6ac0e6c4ef9d7717e9c))

## [0.34.2](https://github.com/kzmshx/chiken/compare/v0.34.1...v0.34.2) (2026-12-06)


### Bug Fixes

* **domain:** offer a question to decide now only for the actions waiting for it ([#234](https://github.com/kzmshx/chiken/issues/234)) ([9d021d7](https://github.com/kzmshx/chiken/commit/9d021d7b4b2205743225a255e14a2039abf79244))

## [0.34.1](https://github.com/kzmshx/chiken/compare/v0.34.0...v0.34.1) (2026-12-06)


### Bug Fixes

* **i18n:** call returns the hours won back, risk its degree, and the hours lost by others the same on every screen ([#232](https://github.com/kzmshx/chiken/issues/232)) ([9db5d44](https://github.com/kzmshx/chiken/commit/9db5d44517b6ee986b82308fc954aa3cd1e2bbd5))

## [0.34.0](https://github.com/kzmshx/chiken/compare/v0.33.0...v0.34.0) (2026-12-06)


### Features

* **domain:** let an action wait for a question through its needs (ADR-0081) ([#228](https://github.com/kzmshx/chiken/issues/228)) ([f396877](https://github.com/kzmshx/chiken/commit/f396877dd098713ca75ee76c12da7f936f604e78))
* **domain:** let an open question pass on what it needs first to the actions waiting for it (ADR-0081) ([#230](https://github.com/kzmshx/chiken/issues/230)) ([fe67a01](https://github.com/kzmshx/chiken/commit/fe67a01d3e6b8c8a7fb38a1a0ec5c1043d94faa2))
* **edit:** draw links between actions and add actions to frames on the action diagram, and keep the view after a write (ADR-0080) ([#226](https://github.com/kzmshx/chiken/issues/226)) ([44a6adb](https://github.com/kzmshx/chiken/commit/44a6adb6ebcc74997fd9e65563c05378d8c6f368))
* **map:** draw the links across focused goals alone (ADR-0082) ([#227](https://github.com/kzmshx/chiken/issues/227)) ([6b8fbbc](https://github.com/kzmshx/chiken/commit/6b8fbbc81953f90eaa4a84b1595c356b3aeb5109))
* **map:** make each action card two rows and as tall as its name, and tell AI cards by the dashed border alone (ADR-0078) ([#223](https://github.com/kzmshx/chiken/issues/223)) ([17bbc9b](https://github.com/kzmshx/chiken/commit/17bbc9be5ad632b96c4ae4ef2021711f25471da2))
* **map:** slide linked goal frames toward their links within the room they have (ADR-0079) ([#225](https://github.com/kzmshx/chiken/issues/225)) ([8c93e2f](https://github.com/kzmshx/chiken/commit/8c93e2f0dc3965c0ab7489f78ce7de4851afea37))
* **ui:** name the scene problems and actions, leave unset values off cards and say not set in panels (ADR-0077) ([#221](https://github.com/kzmshx/chiken/issues/221)) ([0968f16](https://github.com/kzmshx/chiken/commit/0968f16b98ccf32bb32cbe1d695c6bb1afe3b423))


### Bug Fixes

* **i18n:** make the Japanese labels say what they do, and drop two tooltips that repeat their labels ([#229](https://github.com/kzmshx/chiken/issues/229)) ([98b10c4](https://github.com/kzmshx/chiken/commit/98b10c497cb88b1423066a1e9516a64485ca837b))
* keep links redundant only by links, offer questions to decide only for live waiting actions, and fit the diagram again when the milestone filter changes ([#231](https://github.com/kzmshx/chiken/issues/231)) ([b6a83c0](https://github.com/kzmshx/chiken/commit/b6a83c04bc8315b48e772670b24958dcbd5999f4))
* say where a heading's note goes, stack goal cards by column, cite ADR-0076 ([#224](https://github.com/kzmshx/chiken/issues/224)) ([a1cf11d](https://github.com/kzmshx/chiken/commit/a1cf11d343e65d2eb6b246ac83eb3725b233edff))

## [0.33.0](https://github.com/kzmshx/chiken/compare/v0.32.0...v0.33.0) (2026-12-05)


### Features

* count your hands only, dropping the hands of actions and the team's row of the ledger (ADR-0076, format 15) ([#220](https://github.com/kzmshx/chiken/issues/220)) ([1518373](https://github.com/kzmshx/chiken/commit/1518373cb70615789e8e6f10ae63a221e1dfd2a7))
* **map:** place focused goal frames to fit the screen at a readable zoom, near the goals they link to, with narrower problem frames (ADR-0075) ([#218](https://github.com/kzmshx/chiken/issues/218)) ([47fa55e](https://github.com/kzmshx/chiken/commit/47fa55e7ab565eeae11ff0c24ad39e2e30afd945))

## [0.32.0](https://github.com/kzmshx/chiken/compare/v0.31.0...v0.32.0) (2026-12-05)


### Features

* **check:** report words an export would stop on when they are written, before the build fails ([#216](https://github.com/kzmshx/chiken/issues/216)) ([7caec15](https://github.com/kzmshx/chiken/commit/7caec159c564aae733ddb38760cf3fe7ff0883f8))
* **cli:** write a source's points and body, give reasons per target when adding an insight, split off a first step, read the gaps around a goal, and list your actions waiting for the team's ([#214](https://github.com/kzmshx/chiken/issues/214)) ([3f15cd7](https://github.com/kzmshx/chiken/commit/3f15cd73e68d1a2dc12da344517cf08fd31c110a))


### Bug Fixes

* **ui:** fill the panel's top bar, scroll wide tables, keep a diagram focused on goals readable, and mark your actions waiting for the team's ([#217](https://github.com/kzmshx/chiken/issues/217)) ([7c26aba](https://github.com/kzmshx/chiken/commit/7c26abab4f91dcc64755b29a9eab545ff385441a))

## [0.31.0](https://github.com/kzmshx/chiken/compare/v0.30.0...v0.31.0) (2026-12-05)


### Features

* **cli:** name IDs in apply, write a problem's why, read team work apart in shape, carry ledgers in dump, and fix planning papercuts ([#206](https://github.com/kzmshx/chiken/issues/206)) ([a6ca785](https://github.com/kzmshx/chiken/commit/a6ca785964a27d845cb2336215a666105f4c1f8a))
* read a milestone in two rows and drop what no decision uses (format 14) ([#208](https://github.com/kzmshx/chiken/issues/208)) ([0b3bd7d](https://github.com/kzmshx/chiken/commit/0b3bd7da03b9659ddcac00c71cb04a98aee8a6f3))
* **ui:** read the plan in two rows of hands, by goal, with the chains of prerequisites (ADR-0073) ([#209](https://github.com/kzmshx/chiken/issues/209)) ([d367c14](https://github.com/kzmshx/chiken/commit/d367c1453dfc07e192506d38543edfdc1b419d56))
* **ui:** show what a plan weighs on the map, lists, goal cards and home, and drop what no decision uses (ADR-0073, ADR-0074) ([#210](https://github.com/kzmshx/chiken/issues/210)) ([db6519f](https://github.com/kzmshx/chiken/commit/db6519fb7d2d9c0541edda6a1f36b7ebeb00431c))


### Bug Fixes

* **screen:** stop silent write failures, open the plan at the milestone being planned, and fix layout breaks found dogfooding 0.30.0 ([#205](https://github.com/kzmshx/chiken/issues/205)) ([fca8ff1](https://github.com/kzmshx/chiken/commit/fca8ff13fe5ccf76847f895b5719d884f141dc00))
* write the new fields on the screen, read prerequisites one chain a row, and keep both hands apart where SP meets a budget ([#212](https://github.com/kzmshx/chiken/issues/212)) ([a10b16f](https://github.com/kzmshx/chiken/commit/a10b16fb92398e43b9dcc6e723f05cb394ab4a6c))


### Refactoring

* call one thing by one name: budget, hours lost and returns, not filled in (ADR-0074) ([#211](https://github.com/kzmshx/chiken/issues/211)) ([375bb45](https://github.com/kzmshx/chiken/commit/375bb4563c9c5faec96d9d3ec22641f47e9ea721))

## [0.30.0](https://github.com/kzmshx/chiken/compare/v0.29.0...v0.30.0) (2026-12-05)


### Features

* read a milestone with what it returns, what it keeps back and whose hands do the work (format 13) ([#193](https://github.com/kzmshx/chiken/issues/193)) ([97675a4](https://github.com/kzmshx/chiken/commit/97675a45046b28d64011e5a99ed5f4939be32c20))
* **screen:** open the action map at a list of goals and draw the goals chosen (ADR-0072) ([#203](https://github.com/kzmshx/chiken/issues/203)) ([13ecd96](https://github.com/kzmshx/chiken/commit/13ecd96466976dfea51907035ae61504a8efcd44))
* **screen:** show what a goal returns, what is kept back, team work, carry-over and drafts on the plan ([#195](https://github.com/kzmshx/chiken/issues/195)) ([b2e578e](https://github.com/kzmshx/chiken/commit/b2e578e9074676f9530d20d199270a989af660c5))


### Bug Fixes

* **screen:** head the actions in no approach, show each insight target once, and make dark boxes, popovers and filter chips easier to tell apart ([#202](https://github.com/kzmshx/chiken/issues/202)) ([174731f](https://github.com/kzmshx/chiken/commit/174731fb53952afe265139d299c575d95210c492))
* **screen:** keep the detail panel head on one line of labels with its actions in the top bar, one default panel width, and stop cards and tables folding mid-word ([#198](https://github.com/kzmshx/chiken/issues/198)) ([241520d](https://github.com/kzmshx/chiken/commit/241520d44e6a10616443dc21d3505f85ffadc264))
* **screen:** keep the filter popover inside its frame next to the detail panel, and shoot opened popovers, menus and forms ([#196](https://github.com/kzmshx/chiken/issues/196)) ([7971e4b](https://github.com/kzmshx/chiken/commit/7971e4b82270a9c9ba92a45a84aeb190d669ff04))
* **screen:** one shape for the detail panels, and lists that show where the selection lives ([#199](https://github.com/kzmshx/chiken/issues/199)) ([2a18020](https://github.com/kzmshx/chiken/commit/2a18020c263086cc2971091146b0d202eea9bb22))
* **screen:** open the filter popover toward the view so it stays off the detail panel, and shoot the milestone select ([#197](https://github.com/kzmshx/chiken/issues/197)) ([3a0e40b](https://github.com/kzmshx/chiken/commit/3a0e40b8eda160552ae57b2c718697238822e4d0))
* **screen:** put in progress first on the now scene, fold goals without work on the plan, and choose frames off beside by goal and by area on the problem map ([#200](https://github.com/kzmshx/chiken/issues/200)) ([7682e6c](https://github.com/kzmshx/chiken/commit/7682e6cd98ca7914229633ca0fa428f63bbcee2e))
* **screen:** say what the figures add up, show edit mode as a state, set removing apart, and label size, milestone, hands and hours ([#201](https://github.com/kzmshx/chiken/issues/201)) ([a30ca2d](https://github.com/kzmshx/chiken/commit/a30ca2d5d484e4e927e8e912b03e54b0330d558c))

## [0.29.0](https://github.com/kzmshx/chiken/compare/v0.28.0...v0.29.0) (2026-12-04)


### Features

* **cli:** answer the questions of planning a milestone at once with shape, and warn of prerequisites outside the milestone ([#192](https://github.com/kzmshx/chiken/issues/192)) ([673bd1b](https://github.com/kzmshx/chiken/commit/673bd1b71e6c602c4d2f606f72f3808133f5d6da))
* let an action hold the tickets of another tool it stands for (format 12) ([#190](https://github.com/kzmshx/chiken/issues/190)) ([d837895](https://github.com/kzmshx/chiken/commit/d837895209ba8723563f9728cf827e7a0ec6c2aa))

## [0.28.0](https://github.com/kzmshx/chiken/compare/v0.27.1...v0.28.0) (2026-12-04)


### Features

* **cli:** print every item and link at once with dump, so AI tools read the map instead of the screen ([#188](https://github.com/kzmshx/chiken/issues/188)) ([9870101](https://github.com/kzmshx/chiken/commit/9870101cf3866fa06321bb4dcd503128af1bf5a4))
* **map:** lay out each milestone again and draw only what the milestone filter keeps ([#189](https://github.com/kzmshx/chiken/issues/189)) ([0c58bd2](https://github.com/kzmshx/chiken/commit/0c58bd2c8f066d541750e5269b8dd9f6abe1f9f2))
* **map:** widen the goal focus to the goals it links to ([#185](https://github.com/kzmshx/chiken/issues/185)) ([b85f8f7](https://github.com/kzmshx/chiken/commit/b85f8f7ca0fda00f45c00fff9dd10e3eb0ab7498))
* **store:** stop a write that drops links other items hold, and let rm move insight links with --into ([#187](https://github.com/kzmshx/chiken/issues/187)) ([2dbcb0d](https://github.com/kzmshx/chiken/commit/2dbcb0d7e69559d7e1c58406384dca62f225167b))

## [0.27.1](https://github.com/kzmshx/chiken/compare/v0.27.0...v0.27.1) (2026-12-04)


### Bug Fixes

* **map:** drop the zoom levels of the action map and keep the goal picker inside the filters ([#183](https://github.com/kzmshx/chiken/issues/183)) ([375e62a](https://github.com/kzmshx/chiken/commit/375e62a1cfe4fdfd13ed181cb57f9cf6583f29e3))

## [0.27.0](https://github.com/kzmshx/chiken/compare/v0.26.0...v0.27.0) (2026-12-04)


### Features

* **map:** change what the nested action map shows with zoom ([#178](https://github.com/kzmshx/chiken/issues/178)) ([e1d603f](https://github.com/kzmshx/chiken/commit/e1d603fb845c7fbf9dcda846367465d53d0c4ba2))
* **map:** draw lines of also for what is pressed or pointed at on the nested map ([#179](https://github.com/kzmshx/chiken/issues/179)) ([fcdc0a7](https://github.com/kzmshx/chiken/commit/fcdc0a7e40f98e4cbf45fb71137bf15e25d59909))
* **map:** end links to other goals at the side of the focused goal frame with a mark of the other item (ADR-0063) ([#181](https://github.com/kzmshx/chiken/issues/181)) ([7f2c0fa](https://github.com/kzmshx/chiken/commit/7f2c0fa683f2b4c454073867f383ea7624d1313f))
* **map:** focus the map scene on one goal and draw that goal alone (ADR-0063) ([#180](https://github.com/kzmshx/chiken/issues/180)) ([d16a6b2](https://github.com/kzmshx/chiken/commit/d16a6b2a0728f3f75c992aefda9cdbb6dcf8b555))
* **map:** narrow lists and boards to the focused goal, with problems also bound to it last (ADR-0063) ([#182](https://github.com/kzmshx/chiken/issues/182)) ([106c268](https://github.com/kzmshx/chiken/commit/106c2686e8d3fcba63d93ddb1510644454eed818))
* **screen:** put approach frames inside problem frames on the action map and drop its ungrouped layout (ADR-0062) ([#176](https://github.com/kzmshx/chiken/issues/176)) ([f15cdf4](https://github.com/kzmshx/chiken/commit/f15cdf4b6c9f153eb858aec0672ef4bf1f326d9c))

## [0.26.0](https://github.com/kzmshx/chiken/compare/v0.25.0...v0.26.0) (2026-12-04)


### Features

* **screen:** keep the map filters open as a column at the left, falling back to the popover when the detail panel leaves no room (ADR-0061) ([#174](https://github.com/kzmshx/chiken/issues/174)) ([b612fbf](https://github.com/kzmshx/chiken/commit/b612fbf9b08e9c3321f573e2fd1bf428c684bcd1))

## [0.25.0](https://github.com/kzmshx/chiken/compare/v0.24.0...v0.25.0) (2026-12-04)


### Features

* **screen:** add approaches, actions and questions from the panel of the item they go under (ADR-0059) ([#170](https://github.com/kzmshx/chiken/issues/170)) ([c8d22bc](https://github.com/kzmshx/chiken/commit/c8d22bcfeeda8ba18ce5c3f6899d6c5faff0439f))
* **screen:** remove items, fold an action into another and turn an action into an approach from the panel, after a step that says what changes (ADR-0059) ([#172](https://github.com/kzmshx/chiken/issues/172)) ([7af2da3](https://github.com/kzmshx/chiken/commit/7af2da3d3d35f8bb0d259495836c33171ab3c932))
* **store:** keep the texts for whom an export is for next to the texts they stand in for, and rename rules to checks, moved by migrate to format 11 (ADR-0060) ([#173](https://github.com/kzmshx/chiken/issues/173)) ([9da73b2](https://github.com/kzmshx/chiken/commit/9da73b23a7aaae889fa0a5663b6d7744c0041fba))

## [0.24.0](https://github.com/kzmshx/chiken/compare/v0.23.0...v0.24.0) (2026-12-04)


### Features

* **screen:** filter the map by milestone, keeping the actions put in it and the problems they move ([#168](https://github.com/kzmshx/chiken/issues/168)) ([00bb6d5](https://github.com/kzmshx/chiken/commit/00bb6d556614274e5ee4d517c242a6acb759b021))
* **screen:** pick the origin and groups of every item, how a source was taken and its role, and the kind and author of an insight from the detail panel (ADR-0057) ([#165](https://github.com/kzmshx/chiken/issues/165)) ([4f816b4](https://github.com/kzmshx/chiken/commit/4f816b498a0b338c3b16d303d72cbdb71f93adf3))
* **screen:** pick the parent of actions, questions and approaches, the options and needs of a question, and the source a problem was found in from the detail panel (ADR-0057) ([#166](https://github.com/kzmshx/chiken/issues/166)) ([0af3ea4](https://github.com/kzmshx/chiken/commit/0af3ea4fbe45ccb653b1ce3129132350e3beaf98))
* **screen:** rewrite the short text of sources and insights, the hours of actions and the budgets of goals in place in the detail panel (ADR-0057) ([#167](https://github.com/kzmshx/chiken/issues/167)) ([939e6dd](https://github.com/kzmshx/chiken/commit/939e6ddcc8f4d0aa92202cf9d99ebc64d08a8860))
* **store:** point editors at the schema of this chiken from the first line of chiken.yaml, written by init and migrate and checked for age (ADR-0058) ([#169](https://github.com/kzmshx/chiken/issues/169)) ([497d83b](https://github.com/kzmshx/chiken/commit/497d83b974d2ff89d1a7cbaea51b0beeabd721bc))
* **store:** split the language of the data (writtenIn) from the language of the screen (lang), with format 10 renaming lang to writtenIn (ADR-0056) ([#163](https://github.com/kzmshx/chiken/issues/163)) ([a3429ea](https://github.com/kzmshx/chiken/commit/a3429eab4eb602891479cf64168593af047ba153))

## [0.23.0](https://github.com/kzmshx/chiken/compare/v0.22.0...v0.23.0) (2026-12-03)


### Features

* **domain:** hold forks as questions with options, criteria and an answer, and move alt links and goal uncertainties into them in format 9 (ADR-0053) ([#158](https://github.com/kzmshx/chiken/issues/158)) ([7b152b0](https://github.com/kzmshx/chiken/commit/7b152b0165897c7de96b2a1e8a0b76472cbe0b16))
* **screen:** give goals and problems a color from the palette, with goals colored by their ID by default (ADR-0055) ([#161](https://github.com/kzmshx/chiken/issues/161)) ([b4ae06c](https://github.com/kzmshx/chiken/commit/b4ae06c445fe6418889d5b9a6245539e67c1ec3e))
* **screen:** show questions with their options, criteria and answer, fade the options not chosen, and list the questions that can be decided on the now scene (ADR-0053) ([#159](https://github.com/kzmshx/chiken/issues/159)) ([55f716b](https://github.com/kzmshx/chiken/commit/55f716b2b502c41484a98359bdfdce80966d4406))
* **source:** keep images of the material of a source in order and show them in the detail panel and on the card (ADR-0054) ([#160](https://github.com/kzmshx/chiken/issues/160)) ([a3307c6](https://github.com/kzmshx/chiken/commit/a3307c6132247cec1eb71b2d4c1c8e7f9606e854))


### Bug Fixes

* **plan:** fold the goal-setting lead into a help button, call strategy sources 戦略 in Japanese, and link strategy cards to their source ([#156](https://github.com/kzmshx/chiken/issues/156)) ([3f59e02](https://github.com/kzmshx/chiken/commit/3f59e024f86236db45deb14fecd8479027a7ca58))

## [0.22.0](https://github.com/kzmshx/chiken/compare/v0.21.0...v0.22.0) (2026-12-03)


### Features

* **library:** fold the records of tried actions under each month instead of mixing them into the source cards, and head the insight page by group ([#155](https://github.com/kzmshx/chiken/issues/155)) ([a648547](https://github.com/kzmshx/chiken/commit/a648547c1aab3d50dc91a93c89c58fdda1f24876))
* **map:** count problems and insights in the diagram frames and let links bundle between frames (story S13) ([#152](https://github.com/kzmshx/chiken/issues/152)) ([b2716b0](https://github.com/kzmshx/chiken/commit/b2716b012b00ae8b0d0d3427f990b50802b20498))
* **map:** give the outermost frames of the map diagrams more room and headline titles (gap 32px to 72px, title 14px to 20px, title band 44px to 60px) ([#151](https://github.com/kzmshx/chiken/issues/151)) ([a4094f0](https://github.com/kzmshx/chiken/commit/a4094f0717ee2037ff10fe27246cc7c113d95a29))


### Bug Fixes

* **panel:** leave Obsidian image embeds out of note bodies instead of showing their size as text ([#149](https://github.com/kzmshx/chiken/issues/149)) ([1763f25](https://github.com/kzmshx/chiken/commit/1763f25f60022fab056a9d9eb5dd03e66cdee0a9))
* **plan:** open the next planned milestone when the current one has nothing in it (ADR-0052) ([#153](https://github.com/kzmshx/chiken/issues/153)) ([203a475](https://github.com/kzmshx/chiken/commit/203a4756dd145dc3ff574faafd04223693a1e093))
* **screen:** keep the map toolbar, the goal-setting columns and wrapped fold headings in shape when the detail panel narrows the page ([#154](https://github.com/kzmshx/chiken/issues/154)) ([e44e297](https://github.com/kzmshx/chiken/commit/e44e29713490f612a6641fcb79ff35a02c4bf809))

## [0.21.0](https://github.com/kzmshx/chiken/compare/v0.20.0...v0.21.0) (2026-12-03)


### Features

* **map:** group the problem list by goal by default and drop the problem board (ADR-0051) ([#146](https://github.com/kzmshx/chiken/issues/146)) ([557c20f](https://github.com/kzmshx/chiken/commit/557c20fe0643c642cabfcc5e653a6fc23a17d72b))
* **map:** lay out the action list and board by goal, problem and approach with SP sums (ADR-0051) ([#147](https://github.com/kzmshx/chiken/issues/147)) ([40c8041](https://github.com/kzmshx/chiken/commit/40c8041d5a2ecabb32cb110de38561203890a8a8))
* **map:** put problems and actions in goal frames on the map diagrams when grouping by goal (ADR-0051) ([#148](https://github.com/kzmshx/chiken/issues/148)) ([7a1beea](https://github.com/kzmshx/chiken/commit/7a1beea91edbb734966853a223c8ac536210f5ab))


### Bug Fixes

* **plan:** keep the picked milestone in the URL so reloading, sharing and going back keep it ([#144](https://github.com/kzmshx/chiken/issues/144)) ([79422ff](https://github.com/kzmshx/chiken/commit/79422ff5ae1fae40457759684792f1f59765d3d1))

## [0.20.0](https://github.com/kzmshx/chiken/compare/v0.19.0...v0.20.0) (2026-12-03)


### Features

* **edit:** add milestones and change their period and capacity from the plan scene in edit mode ([#138](https://github.com/kzmshx/chiken/issues/138)) ([a50e6ef](https://github.com/kzmshx/chiken/commit/a50e6ef2ba43254676604cb0a629875677e40bc4))
* **i18n:** call a goal 目標 in Japanese and rename the default goal headings (format 8, ADR-0049) ([#140](https://github.com/kzmshx/chiken/issues/140)) ([4e9b5e3](https://github.com/kzmshx/chiken/commit/4e9b5e3262cb179144b66b36586da81f5977404a))
* **library:** lay out sources of every kind newest first as a bento of cards with the first venue photo ([#141](https://github.com/kzmshx/chiken/issues/141)) ([61be839](https://github.com/kzmshx/chiken/commit/61be83932180a98531bf488825b9dee4e24ca8b7))
* **panel:** list approaches and actions with no approach side by side in one section of the problem detail ([#139](https://github.com/kzmshx/chiken/issues/139)) ([47ea841](https://github.com/kzmshx/chiken/commit/47ea841910375885d5b9055cbec5c1562a365684))
* **source:** take the picture of a source with source cover and show it on the library cards (ADR-0050) ([#142](https://github.com/kzmshx/chiken/issues/142)) ([ae39558](https://github.com/kzmshx/chiken/commit/ae39558cd9e78bdfc947ab341d8ba2e2574843e2))


### Bug Fixes

* **panel:** fold the sections of the source detail like the other details, with the chevron after the heading ([#143](https://github.com/kzmshx/chiken/issues/143)) ([a45d142](https://github.com/kzmshx/chiken/commit/a45d142bab57af141662722097cb22173a8a27b1))
* tell the milestone under way from the next one to start instead of showing both as now ([#136](https://github.com/kzmshx/chiken/issues/136)) ([d0e0412](https://github.com/kzmshx/chiken/commit/d0e041222dc452f0eca0ff68e4d3c6943f28bd80))

## [0.19.0](https://github.com/kzmshx/chiken/compare/v0.18.0...v0.19.0) (2026-12-03)


### Features

* **panel:** draw the problems and actions linked to the one in the detail as a small diagram ([#134](https://github.com/kzmshx/chiken/issues/134)) ([9262824](https://github.com/kzmshx/chiken/commit/9262824b389c494677f24779488c33cbc9024e0e))
* **panel:** fold the sections of the detail panels and stop the panel width at a third, a half and two thirds ([#135](https://github.com/kzmshx/chiken/issues/135)) ([234a648](https://github.com/kzmshx/chiken/commit/234a6487dcfa3cfef7bba6e61055533813a168f0))
* **panel:** give the detail panels three levels of weight, short headings and one-line lists ([#131](https://github.com/kzmshx/chiken/issues/131)) ([f335746](https://github.com/kzmshx/chiken/commit/f3357468c816584f761b52a236b0ae48c52eb2b7))


### Bug Fixes

* **ui:** run the dashed strategy-to-problem links down the gap before the problems, behind the goal cards ([#133](https://github.com/kzmshx/chiken/issues/133)) ([8d846fc](https://github.com/kzmshx/chiken/commit/8d846fc0fc86f2c5f3099118f67c6b4d0973b9aa))


### Refactoring

* edit a knowledge base through the promise of the store and split the operations by kind (ADR-0047) ([#125](https://github.com/kzmshx/chiken/issues/125)) ([0802b58](https://github.com/kzmshx/chiken/commit/0802b5833d1f0a084c0af963b4f1837016af024c))
* give each component of the screen its own directory named by its ID ([#126](https://github.com/kzmshx/chiken/issues/126)) ([36cb425](https://github.com/kzmshx/chiken/commit/36cb42572c789a788d0195adfbede50876a54e91))
* keep the English names of values in the domain and move Payload to the screen, so that the domain depends on nothing (ADR-0046) ([#122](https://github.com/kzmshx/chiken/issues/122)) ([8a84d48](https://github.com/kzmshx/chiken/commit/8a84d48b574e9c715208de101c7459860c00be28))
* split the check into the rules of a knowledge base in the domain and the file-side check of the data folder ([#124](https://github.com/kzmshx/chiken/issues/124)) ([f5da588](https://github.com/kzmshx/chiken/commit/f5da588fa70f8c054080f6af88a9963011d64066))


### Documentation

* **agents:** keep how to write each item in one guide, chiken agents write (ADR-0048) ([#130](https://github.com/kzmshx/chiken/issues/130)) ([2dcb665](https://github.com/kzmshx/chiken/commit/2dcb665db2915621165659c979867ad7b797606e))
* write the command table of docs/data-layout.md from the command table of the CLI ([#129](https://github.com/kzmshx/chiken/issues/129)) ([9384985](https://github.com/kzmshx/chiken/commit/9384985f0c1d0726ec7756c54c0d579a9f1c7bbb))

## [0.18.0](https://github.com/kzmshx/chiken/compare/v0.17.0...v0.18.0) (2026-12-03)


### ⚠ BREAKING CHANGES

* call the whole a knowledge base, keep data folder for where it is kept, and take --folder instead of --root (ADR-0044) ([#119](https://github.com/kzmshx/chiken/issues/119))
* **serve:** open chiken serve in edit mode and take --view for viewing only (ADR-0043) ([#118](https://github.com/kzmshx/chiken/issues/118))

### Features

* **serve:** open chiken serve in edit mode and take --view for viewing only (ADR-0043) ([#118](https://github.com/kzmshx/chiken/issues/118)) ([6a75b5e](https://github.com/kzmshx/chiken/commit/6a75b5e346b79917aaf23b8f52b69db8ef456589))


### Refactoring

* call the whole a knowledge base, keep data folder for where it is kept, and take --folder instead of --root (ADR-0044) ([#119](https://github.com/kzmshx/chiken/issues/119)) ([7a75c86](https://github.com/kzmshx/chiken/commit/7a75c869c3a9cb2d105fa8226a46baa4de23c0dc))
* lay out the code by layer under src/ and match components to directories (ADR-0045) ([#121](https://github.com/kzmshx/chiken/issues/121)) ([e0dbb2a](https://github.com/kzmshx/chiken/commit/e0dbb2a4359528f3929bc5a027d2d47c09a9ac4b))
* **ui:** call the map view a diagram and stop calling an export a map, so that map means the scene only (ADR-0044) ([#120](https://github.com/kzmshx/chiken/issues/120)) ([73daa6e](https://github.com/kzmshx/chiken/commit/73daa6e08d26c54ce37e4940ad8e30ada96aa308))


### Documentation

* write the philosophy in the README as short paragraphs instead of bold-headed bullets ([#116](https://github.com/kzmshx/chiken/issues/116)) ([85874b1](https://github.com/kzmshx/chiken/commit/85874b19f56bc2297c8c4c5a04ee28f44e7679ad))

## [0.17.0](https://github.com/kzmshx/chiken/compare/v0.16.0...v0.17.0) (2026-12-03)


### Features

* **cli:** list insights of other sources that may say the same when adding an insight (story S11) ([#115](https://github.com/kzmshx/chiken/issues/115)) ([bb057ce](https://github.com/kzmshx/chiken/commit/bb057ceb3fbec2ec7f65bea35267513bc941a5df))


### Bug Fixes

* **ui:** keep problem names readable in narrow lists, lay out the action board in lanes, and darken the dashed edge of AI proposals ([#113](https://github.com/kzmshx/chiken/issues/113)) ([821fb20](https://github.com/kzmshx/chiken/commit/821fb20235577869af06d9fb6ddf91209cb7dd72))

## [0.16.0](https://github.com/kzmshx/chiken/compare/v0.15.0...v0.16.0) (2026-12-03)


### Features

* **i18n:** make English the source of the catalog, add the term table and the language lint, and write the example data in English (ADR-0041) ([#107](https://github.com/kzmshx/chiken/issues/107)) ([0ef44ed](https://github.com/kzmshx/chiken/commit/0ef44ed161c0b55afd18ed323765ee1bfb0eca7e))
* **ui:** build select, search, popover and dialog controls on React Aria (ADR-0040) ([#106](https://github.com/kzmshx/chiken/issues/106)) ([93680ed](https://github.com/kzmshx/chiken/commit/93680ed26bd7c0335c9b8756b4deb58ecc2aa57e))
* **ui:** show tips with one Tip part on React Aria instead of the title attribute, and stop title in lint (ADR-0042) ([#112](https://github.com/kzmshx/chiken/issues/112)) ([d3ce8c3](https://github.com/kzmshx/chiken/commit/d3ce8c386906c0d1bc40c8ca0dbf054bc1c42faf))


### Bug Fixes

* build the screen template in a folder of its own so parallel builds do not empty each other's output ([#110](https://github.com/kzmshx/chiken/issues/110)) ([133633e](https://github.com/kzmshx/chiken/commit/133633e9e25ed936dc0aba62bf18e8e5ee1d34dd))


### Refactoring

* write comments, schema descriptions, stories, tool messages and test names in English (ADR-0041) ([#108](https://github.com/kzmshx/chiken/issues/108)) ([8536f73](https://github.com/kzmshx/chiken/commit/8536f732fb40116bb9ed7146c05121431a05c229))


### Documentation

* write the docs, ADRs, CLAUDE.md, rules, README, agents and workflows in English, and name the ADR files in English (ADR-0041) ([#111](https://github.com/kzmshx/chiken/issues/111)) ([21c542f](https://github.com/kzmshx/chiken/commit/21c542fb7a84d0cabee9bbff91da93ade92ea9be))

## [0.15.0](https://github.com/kzmshx/chiken/compare/v0.14.0...v0.15.0) (2026-12-03)


### Features

* **review:** review a problem by the insights linked with a reason ([#99](https://github.com/kzmshx/chiken/issues/99)) ([cfaf0fc](https://github.com/kzmshx/chiken/commit/cfaf0fc05fbed78f97f64e4996b3e27131e9c831))
* set goals and bind problems by dragging lines on the goal page (S01, S02) ([#98](https://github.com/kzmshx/chiken/issues/98)) ([39d8c8b](https://github.com/kzmshx/chiken/commit/39d8c8b72740b8c80f55c0e90b8d442a2ec04704))
* set goals from the strategy in the plan scene (S01) ([#96](https://github.com/kzmshx/chiken/issues/96)) ([4ac84d5](https://github.com/kzmshx/chiken/commit/4ac84d529606e635e64a71cb3345d05697155a67))
* **ui:** edit in place on the detail panels and archive problems (ADR-0039) ([#100](https://github.com/kzmshx/chiken/issues/100)) ([b5f124c](https://github.com/kzmshx/chiken/commit/b5f124caeade8b6c7d5f513dea26dae10919b79a))


### Bug Fixes

* write updated and pick the current milestone by the local date, not the UTC one ([#101](https://github.com/kzmshx/chiken/issues/101)) ([cf4cbec](https://github.com/kzmshx/chiken/commit/cf4cbec0c11d41b030514edece2dd798a3dba5aa))

## [0.14.0](https://github.com/kzmshx/chiken/compare/v0.13.1...v0.14.0) (2026-12-02)


### Features

* weigh problems for priority from links and mark strategy sources (format 6) ([#94](https://github.com/kzmshx/chiken/issues/94)) ([e900cf5](https://github.com/kzmshx/chiken/commit/e900cf50dd6703b138be56396eb1140dacb32481))

## [0.13.1](https://github.com/kzmshx/chiken/compare/v0.13.0...v0.13.1) (2026-12-02)


### Performance

* **photos:** cache shot times in thumbs/shots.json so serve and build stop rereading every photo ([#92](https://github.com/kzmshx/chiken/issues/92)) ([1611b3d](https://github.com/kzmshx/chiken/commit/1611b3d15ad3cb98381bb2bcad8e8079c4269a07))

## [0.13.0](https://github.com/kzmshx/chiken/compare/v0.12.0...v0.13.0) (2026-12-02)


### Features

* link insights to any model with an optional reason (format 5) ([#91](https://github.com/kzmshx/chiken/issues/91)) ([bf7cec7](https://github.com/kzmshx/chiken/commit/bf7cec79ec2d19a875909c42cbb76b0fa4bba4f9))


### Refactoring

* **arch:** move the architecture model to TypeScript and add stories in domain-model terms (ADR-0033) ([#89](https://github.com/kzmshx/chiken/issues/89)) ([561fb54](https://github.com/kzmshx/chiken/commit/561fb54b790bff6fadfc9e17b826f2ddaf11b4d8))

## [0.12.0](https://github.com/kzmshx/chiken/compare/v0.11.0...v0.12.0) (2026-12-02)


### Features

* switch the screen between plan, now, map and library scenes (ADR-0031) ([#87](https://github.com/kzmshx/chiken/issues/87)) ([04883d4](https://github.com/kzmshx/chiken/commit/04883d4e240321826a2171b11be9e0c0a79046dc))

## [0.11.0](https://github.com/kzmshx/chiken/compare/v0.10.0...v0.11.0) (2026-12-02)


### Features

* draft feedback on chiken as an issue and file it only after a check (ADR-0030) ([#86](https://github.com/kzmshx/chiken/issues/86)) ([b53090a](https://github.com/kzmshx/chiken/commit/b53090aa8bfb294813a39e717aa057688ebaf05d))


### Documentation

* describe the package in English to match the README ([#85](https://github.com/kzmshx/chiken/issues/85)) ([39c314f](https://github.com/kzmshx/chiken/commit/39c314fbe82fe817162e9a1dd0d8ad1b52837293))
* rewrite the README in English with a logo, quick start and philosophy ([#83](https://github.com/kzmshx/chiken/issues/83)) ([56b4b6d](https://github.com/kzmshx/chiken/commit/56b4b6d6f246b5ca0d4645d3ea75652192733909))

## [0.10.0](https://github.com/kzmshx/chiken/compare/v0.9.0...v0.10.0) (2026-12-02)


### Features

* give milestones a capacity that goal budgets are taken from ([#81](https://github.com/kzmshx/chiken/issues/81)) ([6821e49](https://github.com/kzmshx/chiken/commit/6821e49cf8d09a1ff3f6799681d22f7ea88a4059))

## [0.9.0](https://github.com/kzmshx/chiken/compare/v0.8.0...v0.9.0) (2026-12-02)


### Features

* add milestone commands to add, change, remove and list milestones ([#79](https://github.com/kzmshx/chiken/issues/79)) ([d3ef5c5](https://github.com/kzmshx/chiken/commit/d3ef5c587ec25424dfc914fe90fce0769c2b6ab1))

## [0.8.0](https://github.com/kzmshx/chiken/compare/v0.7.1...v0.8.0) (2026-12-02)


### Features

* add the Goal and Approach levels, sizes and milestones as format 4 (ADR-0029) ([#76](https://github.com/kzmshx/chiken/issues/76)) ([74a76ec](https://github.com/kzmshx/chiken/commit/74a76ecd36d27aae3bf64062103f8d05826af5c9))
* promote an action to an approach and fold an action into another's steps (ADR-0029) ([#78](https://github.com/kzmshx/chiken/issues/78)) ([8c3a456](https://github.com/kzmshx/chiken/commit/8c3a45603a962fbcfdef347cda740936d876a13b))

## [0.7.1](https://github.com/kzmshx/chiken/compare/v0.7.0...v0.7.1) (2026-12-02)


### Bug Fixes

* check forbidden words only in the data of the exported HTML, not in the app code ([#75](https://github.com/kzmshx/chiken/issues/75)) ([44808b0](https://github.com/kzmshx/chiken/commit/44808b09f09ef53d39a2cd5f26c58b77a72f3225))


### Documentation

* decide the Goal, Problem, Approach, Action and Step levels (ADR-0029) ([#73](https://github.com/kzmshx/chiken/issues/73)) ([e7f6c29](https://github.com/kzmshx/chiken/commit/e7f6c29f0f92168780e9aa88592c9823bef14478))

## [0.7.0](https://github.com/kzmshx/chiken/compare/v0.6.0...v0.7.0) (2026-12-02)


### Features

* localize the screen and the report with ja and en catalogs ([#70](https://github.com/kzmshx/chiken/issues/70)) ([0d63f64](https://github.com/kzmshx/chiken/commit/0d63f64ce28595065578b6ee95d404e777dea2fd))

## [0.6.0](https://github.com/kzmshx/chiken/compare/v0.5.0...v0.6.0) (2026-12-02)


### ⚠ BREAKING CHANGES

* name data fields with the English canonical words (format 3) ([#68](https://github.com/kzmshx/chiken/issues/68))
* the 0.1 command aliases are removed (ADR-0017 amended).

### Features

* name data fields with the English canonical words (format 3) ([#68](https://github.com/kzmshx/chiken/issues/68)) ([86856b8](https://github.com/kzmshx/chiken/commit/86856b820811e86751390fc620c018fe51be29bb))


### Refactoring

* drop the 0.1 command aliases and legacy-key handling ([#55](https://github.com/kzmshx/chiken/issues/55)) ([eea69d9](https://github.com/kzmshx/chiken/commit/eea69d9bf67a790066cfeb2f9e533b5d1363bc61))
* lay out the flat problem map with ELK at build time like the others ([#63](https://github.com/kzmshx/chiken/issues/63)) ([15319a1](https://github.com/kzmshx/chiken/commit/15319a1dcce62c34b7856b6413a291719687fa4c))
* name sources and areas after the CLI nouns inside the code ([#67](https://github.com/kzmshx/chiken/issues/67)) ([9528acf](https://github.com/kzmshx/chiken/commit/9528acf95349245045f4afde5a1491af8ae64557))
* narrow an export in one pass and check forbidden words in one place ([#64](https://github.com/kzmshx/chiken/issues/64)) ([efb1552](https://github.com/kzmshx/chiken/commit/efb15522e5a8eeadf23438620f51c8e00afb20b8))
* read and write note frontmatter in one place (md.ts) ([#57](https://github.com/kzmshx/chiken/issues/57)) ([6bcd964](https://github.com/kzmshx/chiken/commit/6bcd9642930a74169213f3d5a5e322e006a15a5b))
* run CLI, apply and edit mode through one command table, in English ([#61](https://github.com/kzmshx/chiken/issues/61)) ([56cc2b0](https://github.com/kzmshx/chiken/commit/56cc2b0730aacc29af0a9881c5ab5dc0d7d4824e))
* share types, display labels and vocabulary helpers through schema/ ([#59](https://github.com/kzmshx/chiken/issues/59)) ([f8b683b](https://github.com/kzmshx/chiken/commit/f8b683b4a5dafc1ef115c92e1c07c3ae05e109ca))
* take config types, settable fields and value checks from the file schema ([#58](https://github.com/kzmshx/chiken/issues/58)) ([b8a0789](https://github.com/kzmshx/chiken/commit/b8a0789153cec79037a1462c67b0055c5e68fd10))
* write data and export messages in English ([#62](https://github.com/kzmshx/chiken/issues/62)) ([b69c107](https://github.com/kzmshx/chiken/commit/b69c107b0fac47716544ff71de8a411ae49b095f))


### Documentation

* write the AI guides and entry skills in English ([#60](https://github.com/kzmshx/chiken/issues/60)) ([1f2cf82](https://github.com/kzmshx/chiken/commit/1f2cf82ef725f1e988685c7e916174a18792869c))

## [0.5.0](https://github.com/kzmshx/chiken/compare/v0.4.0...v0.5.0) (2026-12-01)


### Features

* let chiken init complete the scaffold of an existing data folder ([#52](https://github.com/kzmshx/chiken/issues/52)) ([745b5cc](https://github.com/kzmshx/chiken/commit/745b5cc473060be8fe0966df8ba808863e0fb532))


### Bug Fixes

* make dry-run, build --json and release behave as documented ([#53](https://github.com/kzmshx/chiken/issues/53)) ([25ece77](https://github.com/kzmshx/chiken/commit/25ece779c428e0679f274e1517c26b3e393f4e8f))

## [0.4.0](https://github.com/kzmshx/chiken/compare/v0.3.0...v0.4.0) (2026-12-01)


### Features

* install entry skills with chiken skill install --to claude|agents and drop the plugin ([#49](https://github.com/kzmshx/chiken/issues/49)) ([c13f11f](https://github.com/kzmshx/chiken/commit/c13f11fd553b97cac4ae444a167bafa5e45d979c))

## [0.3.0](https://github.com/kzmshx/chiken/compare/v0.2.4...v0.3.0) (2026-12-01)


### Features

* print the AI guide from the CLI with chiken agents and keep the skills as thin entries ([#47](https://github.com/kzmshx/chiken/issues/47)) ([0773423](https://github.com/kzmshx/chiken/commit/0773423e6fe705b0c5fbf5684578efed237c25c0))


### Bug Fixes

* work on Windows (keep CRLF, build the release zip in Node) and test on macOS and Windows ([#45](https://github.com/kzmshx/chiken/issues/45)) ([b248841](https://github.com/kzmshx/chiken/commit/b2488412ffe7fb6153e7826eaa5bf1a7dc1bffa5))

## [0.2.4](https://github.com/kzmshx/chiken/compare/v0.2.3...v0.2.4) (2026-12-01)


### Features

* ship the Claude Code plugin from this repository at the CLI's version ([#42](https://github.com/kzmshx/chiken/issues/42)) ([7667e27](https://github.com/kzmshx/chiken/commit/7667e2796caeffe5c3457e62837b6a0742c1b124))


### Bug Fixes

* put one version per line in the skills so release-please bumps every pin ([#44](https://github.com/kzmshx/chiken/issues/44)) ([6932d52](https://github.com/kzmshx/chiken/commit/6932d525dda0d1c1b34c374ab0695e5e19003e17))

## [0.2.3](https://github.com/kzmshx/chiken/compare/v0.2.2...v0.2.3) (2026-12-01)


### Features

* report what a write made and warned, add to or remove from list fields, and show insights inline ([#40](https://github.com/kzmshx/chiken/issues/40)) ([cdf9d69](https://github.com/kzmshx/chiken/commit/cdf9d69b9a329ae74e79f4345f641c3f6eb57c7b))

## [0.2.2](https://github.com/kzmshx/chiken/compare/v0.2.1...v0.2.2) (2026-12-01)


### Features

* show the input's own note as the main content of its detail, with insights in a tab ([#38](https://github.com/kzmshx/chiken/issues/38)) ([032b3b1](https://github.com/kzmshx/chiken/commit/032b3b15e84d79557bfde73de3bcdf40762557ee))

## [0.2.1](https://github.com/kzmshx/chiken/compare/v0.2.0...v0.2.1) (2026-11-30)


### Features

* split the input detail into summary, takeaway and insights sections, and fold notes into insights ([#35](https://github.com/kzmshx/chiken/issues/35)) ([f4c796d](https://github.com/kzmshx/chiken/commit/f4c796d1962d584604c85f267042e9be70aa11e0))


### Maintenance

* release the input panel as 0.2.1 ([#37](https://github.com/kzmshx/chiken/issues/37)) ([4e14798](https://github.com/kzmshx/chiken/commit/4e14798e3c95cd09f2e74b50e94540f32ff2a3ce))

## [0.2.0](https://github.com/kzmshx/chiken/compare/v0.1.6...v0.2.0) (2026-11-30)


### ⚠ BREAKING CHANGES

* --json output is wrapped in the envelope, link needs --from and --to, problem add and action add need --origin, and check exits 3 when it finds errors.
* data folders must run chiken migrate to reach format 2. source add takes --at and --taken-at instead of --day, --time and --date, and set takes found instead of session.

### Features

* add apply, collection add, area add, source rm and source mv to the CLI ([#32](https://github.com/kzmshx/chiken/issues/32)) ([5993fef](https://github.com/kzmshx/chiken/commit/5993fef0e5e24ae720d9c1364cc3357ed7046635))
* add status to actions and problems, and record results as notes that point at an action ([#29](https://github.com/kzmshx/chiken/issues/29)) ([254cd58](https://github.com/kzmshx/chiken/commit/254cd58a46c99905e2f9d6428437738fe26e5c4d))
* hold input dates in one at field and let data folders add media and collection kinds (format 2) ([#27](https://github.com/kzmshx/chiken/issues/27)) ([a21b688](https://github.com/kzmshx/chiken/commit/a21b688d87218049d5866d161a868505b86af779))
* let chiken.yaml sections name the body headings chiken reads, and warn about headings it ignores ([#30](https://github.com/kzmshx/chiken/issues/30)) ([8bf8a36](https://github.com/kzmshx/chiken/commit/8bf8a364381aaf7c9be49f343e740a9e1a127752))
* link inputs to each other with refs (refer and same) ([#33](https://github.com/kzmshx/chiken/issues/33)) ([035b522](https://github.com/kzmshx/chiken/commit/035b522990d1b180d0c26c9f60b8506bf750df70))
* shape the CLI as noun and verb with a versioned JSON envelope and exit codes ([#31](https://github.com/kzmshx/chiken/issues/31)) ([3f16013](https://github.com/kzmshx/chiken/commit/3f16013bc80488c28a1cdddce08acc7073de1528))


### Bug Fixes

* do not scan the bundled JSON Schema for forbidden words in the release report ([#34](https://github.com/kzmshx/chiken/issues/34)) ([e54fef0](https://github.com/kzmshx/chiken/commit/e54fef02257df253dde4be93df48351cd40475a9))

## [0.1.6](https://github.com/kzmshx/chiken/compare/v0.1.5...v0.1.6) (2026-11-30)


### Features

* version the data-folder format and add chiken migrate and --dry-run ([#25](https://github.com/kzmshx/chiken/issues/25)) ([461bd90](https://github.com/kzmshx/chiken/commit/461bd90f579729af2b4802c7d0a2f5686e1528d8))

## [0.1.5](https://github.com/kzmshx/chiken/compare/v0.1.4...v0.1.5) (2026-11-30)


### Bug Fixes

* validate with a single zod schema so check does not depend on cue ([#22](https://github.com/kzmshx/chiken/issues/22)) ([2e2b95c](https://github.com/kzmshx/chiken/commit/2e2b95c2ea9dad1f50fe0ffb56d0ee30016a280d))


### Documentation

* **adr:** plan input-to-input links shaped like ActionLink for 0.2 ([#24](https://github.com/kzmshx/chiken/issues/24)) ([f7416c1](https://github.com/kzmshx/chiken/commit/f7416c1e7ce23ea8163b59a25fb5a6502abf3193))

## [0.1.4](https://github.com/kzmshx/chiken/compare/v0.1.3...v0.1.4) (2026-11-30)


### Bug Fixes

* call collections by their kind on screen, rename same to 似た構造, and spell out list headers ([#21](https://github.com/kzmshx/chiken/issues/21)) ([7f8148b](https://github.com/kzmshx/chiken/commit/7f8148b8f6afe341257bf16819182c61364e20a3))


### Documentation

* **adr:** defer the English scaffold; Japanese only for now ([#20](https://github.com/kzmshx/chiken/issues/20)) ([41f8fbf](https://github.com/kzmshx/chiken/commit/41f8fbfc7cb4e24b8bbd7ca71175a1b830dadce6))
* **adr:** plan a noun-verb CLI and a versioned JSON envelope for 0.2 ([#19](https://github.com/kzmshx/chiken/issues/19)) ([748f246](https://github.com/kzmshx/chiken/commit/748f246842dfcc3d0f6e65f9587c1bd738a9e057))
* **adr:** plan a single datetime and user-extensible vocabularies for 0.2 ([#18](https://github.com/kzmshx/chiken/issues/18)) ([42ec051](https://github.com/kzmshx/chiken/commit/42ec051645bace5679447af031c1e20ea39ca70e))
* **adr:** plan section headings per data folder and a single TypeScript schema for 0.2 ([#15](https://github.com/kzmshx/chiken/issues/15)) ([3a40e78](https://github.com/kzmshx/chiken/commit/3a40e7874d5c1f4d8dac4f0a52c5bf7f44e65e84))
* **adr:** plan statuses for actions and problems and results as insights ([#17](https://github.com/kzmshx/chiken/issues/17)) ([3a92e06](https://github.com/kzmshx/chiken/commit/3a92e06176f162e6de883e568cdf780362991666))

## [0.1.3](https://github.com/kzmshx/chiken/compare/v0.1.2...v0.1.3) (2026-11-30)


### Bug Fixes

* harden the data folder checks and the CLI for other users ([#13](https://github.com/kzmshx/chiken/issues/13)) ([45d2cd8](https://github.com/kzmshx/chiken/commit/45d2cd8d49cd7a9dbab5fcf27569e65c4df43396))

## [0.1.2](https://github.com/kzmshx/chiken/compare/v0.1.1...v0.1.2) (2026-11-30)


### Bug Fixes

* lead insight cards with the text and tone down the metadata ([#12](https://github.com/kzmshx/chiken/issues/12)) ([3e5b6dc](https://github.com/kzmshx/chiken/commit/3e5b6dcf87f20daf4cd679572569cd1143dfe3e1))


### Documentation

* call an exports entry エクスポート instead of the noun 書き出し ([#10](https://github.com/kzmshx/chiken/issues/10)) ([26139b9](https://github.com/kzmshx/chiken/commit/26139b987e3adb8054878e9849d1be0860870497))

## [0.1.1](https://github.com/kzmshx/chiken/compare/v0.1.0...v0.1.1) (2026-11-30)


### Documentation

* **readme:** rewrite the README in a plainer voice with a screenshot and an example ([#4](https://github.com/kzmshx/chiken/issues/4)) ([91e7e9f](https://github.com/kzmshx/chiken/commit/91e7e9f33af83a4210a282352971bf76fadf03d1))
