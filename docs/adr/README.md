# ADRs (decision records)

chiken records each decision in one file. An ADR points to components (`architecture/chiken.ts`), not to files of code. The mapping between components and decisions, and the diagrams, are in [../architecture.md](../architecture.md).

- `pnpm arch`: checks the structure model against the code, and rewrites this index and the structure diagrams
- `pnpm arch why <file>`: prints the component the file belongs to and the decisions about it

<!-- adr-index:start (written by pnpm arch) -->

| Number | Decision | Status | Date | Components |
| :- | :- | :- | :- | :- |
| [ADR-0001](0001-record-decisions-as-adrs-and-tie-them-to-the-structure-model.md) | Record decisions as ADRs and tie them to the structure model | accepted | 2026-11-30 | Dev tools and lint |
| [ADR-0002](0002-keep-the-data-in-a-markdown-folder-with-a-fixed-structure.md) | Keep the data in a Markdown folder with a fixed structure, and keep no data in chiken | accepted | 2026-11-30 | Store, Domain, Data access |
| [ADR-0003](0003-make-an-export-one-html-file.md) | Make an export one HTML file that does not open outside files | accepted | 2026-11-30 | Export, Shell |
| [ADR-0004](0004-export-separately-for-oneself-and-for-the-organization.md) | Export separately for oneself and for the organization, remove what the organization must not see by rules, and stop the export when a forbidden word remains | superseded (→ ADR-0011) | 2026-11-30 | Export |
| [ADR-0005](0005-hold-a-source-by-medium-collection-and-taken.md) | Hold a source on three axes: medium, collection and taken | accepted | 2026-11-30 | Store, Data access, Domain |
| [ADR-0006](0006-define-the-domain-model-in-cue.md) | Define the domain model in CUE, and make the diagram and the data checks from it | superseded (→ ADR-0014) | 2026-11-30 | Domain, Data access, Dev tools and lint |
| [ADR-0007](0007-put-the-source-side-and-the-problem-side-in-one-row-with-the-home.md) | Give the screen a source side and a problem side, and put the home and four pages in one row | superseded (→ ADR-0031) | 2026-11-30 | Shell, Screen state, Library scene, Map scene, Detail panel, Home |
| [ADR-0008](0008-view-problems-and-actions-as-list-board-and-map.md) | View problems and actions in three views: list, board and map | superseded (→ ADR-0051) | 2026-11-30 | Map scene, Export, Diagram frame |
| [ADR-0009](0009-edit-through-a-local-server-in-the-same-transaction-as-the-cli.md) | Edit through a local server, and write back in the same transaction as the CLI | accepted | 2026-11-30 | Edit mode server, CLI, Store, Edit controls |
| [ADR-0010](0010-make-a-zip-the-default-for-distribution.md) | Make a zip the default for exports handed to others | accepted | 2026-11-30 | Export |
| [ADR-0011](0011-decide-what-to-export-with-groups-and-rules.md) | Decide what to export with groups and named rules | accepted | 2026-11-30 | Export, Store, Domain |
| [ADR-0012](0012-prebuild-the-screen-as-templates-and-distribute-it-on-npm.md) | Prebuild the screen as templates and distribute it on npm | accepted | 2026-11-30 | Export, CLI, Dev tools and lint |
| [ADR-0013](0013-let-each-data-folder-decide-the-words-of-the-body-headings.md) | Let each data folder decide the words of the body headings | accepted | 2026-11-30 | Store, CLI |
| [ADR-0014](0014-define-the-data-in-one-typescript-schema-and-drop-cue.md) | Define the data once in a TypeScript schema, and drop CUE | accepted | 2026-11-30 | Domain, Data access, Store, Dev tools and lint |
| [ADR-0015](0015-give-actions-and-problems-a-status-and-turn-results-into-insights.md) | Give actions and problems a status, and turn the results of trying into insights | accepted | 2026-11-30 | Store, Domain, Detail panel, Map scene |
| [ADR-0016](0016-use-one-date-and-time-and-let-users-add-to-the-value-lists.md) | Use one date and time, and let users add to the value lists | accepted | 2026-11-30 | Store, Domain, Data access, Library scene |
| [ADR-0017](0017-shape-the-cli-as-noun-verb-and-make-the-json-a-versioned-contract.md) | Shape the CLI as "noun verb" and make the JSON a versioned contract | accepted | 2026-11-30 | CLI, Edit mode server |
| [ADR-0018](0018-hold-links-between-sources-in-the-same-shape-as-actionlink.md) | Hold links between sources in the same shape as ActionLink | accepted | 2026-11-30 | Store, Domain, Detail panel, CLI |
| [ADR-0019](0019-version-the-data-folder-format-and-move-it-with-migrate.md) | Version the data folder format and move it with migrate | accepted | 2026-11-30 | Store, CLI |
| [ADR-0020](0020-split-the-source-detail-into-summary-takeaway-and-insights.md) | Split the source detail into summary, takeaway and insights sections, and fold impressions into insights | accepted | 2026-11-30 | Detail panel, Store, Domain |
| [ADR-0021](0021-make-the-body-the-main-part-of-the-source-detail-with-an-insights-tab.md) | Make the body the main part of the source detail, and switch to the insights with tabs | accepted | 2026-12-01 | Detail panel, Store, Domain, Export |
| [ADR-0022](0022-keep-the-claude-code-plugin-in-this-repository-at-the-cli-version.md) | Keep the Claude Code plugin in this repository and release it at the version of the CLI | superseded (→ ADR-0025) | 2026-12-01 | CLI, Dev tools and lint |
| [ADR-0023](0023-have-the-cli-print-the-instructions-for-ai-and-keep-skills-as-entries.md) | Have the CLI print the instructions for AI, and keep skills as entries only | accepted | 2026-12-01 | CLI, Store, Dev tools and lint |
| [ADR-0024](0024-make-this-repository-the-plugin-marketplace.md) | Make this repository the plugin marketplace | superseded (→ ADR-0025) | 2026-12-01 | Dev tools and lint |
| [ADR-0025](0025-let-the-cli-write-the-entry-skills-to-a-chosen-place-and-drop-the-plugin.md) | Let the CLI write the entry skills to a chosen place, and drop the plugin | accepted | 2026-12-01 | CLI, Dev tools and lint |
| [ADR-0026](0026-use-one-command-table-and-write-the-cli-words-in-english.md) | Use one command table, and write the words of the CLI in English | accepted | 2026-12-02 | CLI, Edit mode server, Edit controls |
| [ADR-0027](0027-name-the-data-fields-with-the-canonical-english-words.md) | Name the data fields with the canonical English words | accepted | 2026-12-02 | Domain, Store, CLI, Export |
| [ADR-0028](0028-translate-the-screen-and-report-with-catalogs-and-default-to-japanese.md) | Put the screen and the report on a translation mechanism, with Japanese as the default | accepted | 2026-12-02 | Domain, Store, Export, Edit mode server, CLI, Shell, Data access, Screen state, Map scene, Library scene, Detail panel, Shared blocks, Edit controls, Parts, Words of the screen and the report |
| [ADR-0029](0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md) | Use the levels Goal to Step and make a PBI the unit to start | accepted | 2026-12-02 | Domain, Store, CLI, Export, Map scene, Detail panel |
| [ADR-0030](0030-send-feedback-on-chiken-only-after-the-user-checks-a-draft.md) | Send feedback on chiken itself only after the user checks a draft | accepted | 2026-12-02 | CLI |
| [ADR-0031](0031-make-the-screen-four-scenes-plan-now-map-and-library.md) | Make the screen four scenes, plan, now, map and library, and make the home a summary | accepted | 2026-12-02 | Shell, Screen state, Plan scene, Now scene, Home, Map scene, Library scene, Detail panel |
| [ADR-0033](0033-move-the-structure-model-to-typescript-and-write-stories-in-domain-terms.md) | Move the structure model to TypeScript and write stories in the words of the domain model | accepted | 2026-12-02 | Dev tools and lint, Domain |
| [ADR-0034](0034-make-insight-links-one-shape-that-links-any-model-with-a-reason.md) | Make insight links one shape that can link any model with a reason | accepted | 2026-12-02 | Domain, Store, Export, CLI, Detail panel, Shared blocks, Data access |
| [ADR-0035](0035-work-out-priority-inputs-from-links-and-mark-strategy-sources.md) | Work out the priority inputs from the links and mark strategy sources | accepted | 2026-12-02 | Domain, Store, Export, CLI, Map scene, Detail panel, Plan scene |
| [ADR-0036](0036-put-the-goal-page-in-the-plan-scene-and-draw-lines-from-strategy.md) | Put the page for setting goals in the plan scene and draw lines from the strategy to goals and problems | accepted | 2026-12-02 | Domain, CLI, Plan scene, Shell, Shared blocks |
| [ADR-0037](0037-set-goals-and-bundle-problems-by-drawing-lines-on-the-goal-page.md) | Set goals and bundle problems by drawing lines on the goal page in edit mode | accepted | 2026-12-02 | CLI, Export, Plan scene, Edit controls, Detail panel |
| [ADR-0038](0038-review-problems-through-insight-links-with-reasons-and-mark-ai-reasons.md) | Represent the review of a problem with insight links that have a reason, and mark reasons written by AI | accepted | 2026-12-02 | Domain, Store, Export, CLI, Map scene, Detail panel, Shared blocks, Edit controls |
| [ADR-0039](0039-close-and-reopen-problems-by-actions-and-edit-the-panel-in-place.md) | Make the status of a problem an action to close and an action to reopen, and edit the detail panel in place | accepted | 2026-12-02 | Domain, Store, CLI, Edit controls, Detail panel, Shell, Screen state |
| [ADR-0040](0040-use-react-aria-components-as-the-base-of-the-screen-controls.md) | Use React Aria Components as the base of the screen controls | accepted | 2026-12-03 | Control base, Parts, Edit controls, Shell, Plan scene, Now scene, Home, Shared blocks |
| [ADR-0041](0041-write-the-source-and-docs-in-english-and-keep-japanese-in-the-catalog-and-term-table.md) | Write the source and docs in English and keep Japanese in the catalog and the term table | accepted | 2026-12-03 | Domain, Dev tools and lint, Words of the screen and the report |
| [ADR-0042](0042-show-tips-with-one-tip-part-instead-of-the-title-attribute.md) | Show tips with one Tip part instead of the title attribute | accepted | 2026-12-03 | Control base, Parts, Dev tools and lint |
| [ADR-0043](0043-open-chiken-serve-in-edit-mode-and-view-only-with-view.md) | Open chiken serve in edit mode and view only with --view | accepted | 2026-12-03 | Edit mode server, CLI, Dev tools and lint |
| [ADR-0044](0044-call-the-whole-a-knowledge-base-and-keep-data-folder-for-where-it-is-kept.md) | Call the whole a knowledge base and keep data folder for where it is kept | accepted | 2026-12-03 | Domain, CLI, Store |
| [ADR-0045](0045-lay-out-the-code-by-layer-and-match-components-to-directories.md) | Lay out the code by layer and match components to directories | accepted | 2026-12-03 | Domain, Operations, Store, Export, CLI, Edit mode server, Runtime, Dev tools and lint |
| [ADR-0046](0046-keep-the-english-names-of-values-in-the-domain-so-that-it-depends-on-nothing.md) | Keep the English names of values in the domain so that it depends on nothing | accepted | 2026-12-03 | Domain, Words of the screen and the report, Data access, Export |
| [ADR-0047](0047-edit-a-knowledge-base-through-the-promise-of-the-store.md) | Edit a knowledge base through the promise of the store | accepted | 2026-12-03 | Operations, Store, Markdown folder, CLI |
| [ADR-0048](0048-keep-how-to-write-each-item-in-one-guide-for-ai.md) | Keep how to write each item in one guide for AI | accepted | 2026-12-03 | CLI |
| [ADR-0049](0049-call-a-goal-a-target-in-japanese-and-rename-the-goal-headings.md) | Call a goal a target in Japanese and rename the goal headings with format 8 | accepted | 2026-12-03 | Domain, Words of the screen and the report, Markdown folder |
| [ADR-0050](0050-take-the-picture-of-a-source-when-ingesting-and-keep-it-in-the-data-folder.md) | Take the picture of a source when ingesting and keep it in the data folder | accepted | 2026-12-03 | Domain, Markdown folder, Store, Operations, CLI, Export, Edit mode server, Library scene |
| [ADR-0051](0051-group-the-map-scene-by-goal-show-approaches-and-sp-and-drop-the-problem-board.md) | Group the map scene by goal, show approaches and SP on the action pages, and drop the problem board | accepted | 2026-12-03 | Map scene, Screen state, Shell, Export, Diagram frame |
| [ADR-0052](0052-open-the-next-planned-milestone-when-the-current-one-is-empty.md) | Open the next planned milestone when the current one is empty | accepted | 2026-12-03 | Domain, Home, Plan scene, Now scene |
| [ADR-0053](0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md) | Hold forks as questions, and fold alternatives and goal uncertainties into them | accepted | 2026-12-04 | Domain, Store, Operations, CLI, Export |
| [ADR-0054](0054-keep-images-of-the-material-of-a-source-in-the-data-folder.md) | Keep images of the material of a source in the data folder | accepted | 2026-12-04 | Domain, Markdown folder, Store, Operations, CLI, Export, Library scene |
| [ADR-0055](0055-give-goals-and-problems-a-color-from-the-palette.md) | Give goals and problems a color from the palette | accepted | 2026-12-04 | Domain, Markdown folder, Store, Map scene, Plan scene, Detail panel |
| [ADR-0056](0056-split-the-language-of-the-data-from-the-language-of-the-screen.md) | Split the language of the data from the language of the screen | accepted | 2026-12-04 | Domain, Markdown folder, Store, Export, Edit mode server, CLI |
| [ADR-0057](0057-edit-what-a-detail-panel-shows-where-it-shows-it.md) | Edit what a detail panel shows where it shows it | accepted | 2026-12-04 | Edit controls, Detail panel, Data access |
| [ADR-0058](0058-point-editors-at-the-schema-from-the-first-line-of-chiken-yaml.md) | Point editors at the schema from the first line of chiken.yaml | accepted | 2026-12-04 | Store, Markdown folder, Dev tools and lint |
| [ADR-0059](0059-add-fold-promote-and-remove-items-from-the-detail-panel.md) | Add, fold, promote and remove items from the detail panel | accepted | 2026-12-04 | Edit controls, Detail panel, Shared blocks |
| [ADR-0060](0060-keep-texts-for-an-audience-next-to-the-texts-and-name-the-checks.md) | Keep texts for an audience next to the texts, and name the checks | accepted | 2026-12-04 | Export, Store, Domain |
| [ADR-0061](0061-keep-the-map-filters-open-as-a-column-on-request.md) | Keep the map filters open as a column on request | accepted | 2026-12-04 | Shell, Screen state |
| [ADR-0062](0062-grow-the-action-diagram-into-a-nested-map-that-changes-with-zoom.md) | Grow the action diagram into a nested map that changes with zoom | accepted (amended by ADR-0064) | 2026-12-04 | Export, Map scene, Diagram frame |
| [ADR-0063](0063-focus-the-map-scene-on-one-goal-and-draw-that-goal-alone.md) | Focus the map scene on one goal and draw that goal alone | accepted | 2026-12-04 | Map scene, Screen state, Diagram frame |
| [ADR-0064](0064-drop-the-zoom-levels-of-the-action-map.md) | Drop the zoom levels of the action map | accepted | 2026-12-04 | Export, Map scene, Diagram frame |
| [ADR-0065](0065-widen-the-goal-focus-to-the-goals-it-links-to.md) | Widen the goal focus to the goals it links to | accepted | 2026-12-04 | Map scene, Screen state, Diagram frame |
| [ADR-0066](0066-stop-a-write-that-drops-links-other-items-hold.md) | Stop a write that drops links other items hold | accepted | 2026-12-04 | Store, Operations, CLI, Edit controls |
| [ADR-0067](0067-print-the-whole-map-at-once-for-ai-tools.md) | Print the whole map at once for AI tools | accepted | 2026-12-04 | Domain, CLI |
| [ADR-0068](0068-lay-out-each-milestone-again-at-build-time.md) | Lay out each milestone again at build time | accepted | 2026-12-04 | Export, Map scene, Screen state |
| [ADR-0069](0069-let-an-action-hold-the-tickets-of-another-tool.md) | Let an action hold the tickets of another tool | accepted | 2026-12-05 | Domain, Markdown folder, CLI, Detail panel |
| [ADR-0070](0070-answer-the-questions-of-planning-a-milestone-at-once.md) | Answer the questions of planning a milestone at once | accepted | 2026-12-05 | Domain, CLI |
| [ADR-0071](0071-read-a-milestone-with-what-it-returns-what-it-keeps-back-and-whose-hands.md) | Read a milestone with what it returns, what it keeps back and whose hands do the work | accepted (amended by ADR-0073, ADR-0076) | 2026-12-05 | Domain, Markdown folder, CLI, Plan scene, Detail panel |
| [ADR-0072](0072-open-the-action-map-at-a-list-of-goals.md) | Open the action map at a list of goals | accepted | 2026-12-05 | Map scene, Screen state |
| [ADR-0073](0073-read-a-milestone-in-two-rows-the-users-hands-and-the-teams.md) | Read a milestone in two rows, the user's hands and the team's | accepted (amended by ADR-0076, ADR-0094) | 2026-12-05 | Domain, Markdown folder, CLI, Plan scene, Detail panel |
| [ADR-0074](0074-drop-what-no-decision-uses.md) | Drop what no decision uses | accepted | 2026-12-05 | Domain, Markdown folder, Export, CLI, Home, Plan scene, Map scene, Detail panel, Words of the screen and the report |
| [ADR-0075](0075-place-focused-goal-frames-to-fit-the-screen-at-a-readable-zoom.md) | Place focused goal frames to fit the screen at a readable zoom | accepted | 2026-12-06 | Export, Screen state, Map scene, Diagram frame |
| [ADR-0076](0076-count-your-hands-only.md) | Count your hands only | accepted | 2026-12-06 | Domain, Markdown folder, CLI, Plan scene, Map scene, Detail panel, Home, Words of the screen and the report |
| [ADR-0077](0077-leave-out-unset-values-on-cards-and-say-not-set-in-panels.md) | Leave out unset values on cards and say "not set" in panels | accepted | 2026-12-06 | Map scene, Plan scene, Now scene, Detail panel, Shared blocks, Words of the screen and the report |
| [ADR-0078](0078-make-each-action-card-as-tall-as-its-name.md) | Make each action card as tall as its name | accepted | 2026-12-06 | Export, Data access, Map scene, Diagram frame, Screen state, Parts |
| [ADR-0079](0079-slide-linked-goal-frames-toward-their-links.md) | Slide linked goal frames toward their links | accepted | 2026-12-06 | Screen state, Map scene |
| [ADR-0080](0080-draw-links-and-add-actions-on-the-action-diagram.md) | Draw links and add actions on the action diagram | accepted | 2026-12-06 | Edit controls, Map scene, Diagram frame, Words of the screen and the report |
| [ADR-0081](0081-let-an-action-wait-for-a-question.md) | Let an action wait for a question | accepted | 2026-12-06 | Domain, Markdown folder, Operations, CLI, Export, Data access, Detail panel, Edit controls, Now scene, Plan scene |
| [ADR-0082](0082-draw-the-links-across-focused-goals-alone.md) | Draw the links across focused goals alone | accepted | 2026-12-06 | Screen state, Map scene, Diagram frame, Words of the screen and the report |
| [ADR-0083](0083-write-body-sections-through-set-and-settle-a-question-only-with-an-answer.md) | Write body sections through set, and settle a question only with an answer | accepted | 2026-12-06 |  |
| [ADR-0084](0084-keep-where-an-item-came-from-and-split-and-merge-problems.md) | Keep where an item came from, and split and merge problems | accepted | 2026-12-06 |  |
| [ADR-0085](0085-hold-end-conditions-and-what-moves-them.md) | Hold end conditions, and what moves them | accepted | 2026-12-06 |  |
| [ADR-0086](0086-title-the-content-of-an-action-by-its-kind.md) | Title the content of an action by its kind | accepted | 2026-12-06 |  |
| [ADR-0087](0087-show-end-conditions-what-moves-them-and-history-on-the-detail-panels.md) | Show end conditions, what moves them and history on the detail panels | accepted | 2026-12-06 | Data access, Detail panel |
| [ADR-0088](0088-say-what-tending-a-goal-is-missing-and-what-a-milestone-waits-on.md) | Say what tending a goal is missing, and what a milestone waits on | accepted | 2026-12-06 | Domain, Operations, CLI |
| [ADR-0089](0089-call-the-done-condition-and-the-role-by-the-users-words.md) | Call the done condition and the role by the user's words | accepted | 2026-12-06 | Markdown folder, Detail panel |
| [ADR-0090](0090-close-what-tending-goals-still-left-open.md) | Close what tending goals still left open | accepted | 2026-12-06 | Domain, Operations, Markdown folder, CLI, Detail panel |
| [ADR-0091](0091-count-what-moves-a-goal-and-what-needs-grounds-the-same-way-everywhere.md) | Count what moves a goal, and what needs grounds, the same way everywhere | accepted | 2026-12-06 | Domain, CLI |
| [ADR-0092](0092-draw-approach-and-action-ids-in-the-color-of-their-problem.md) | Draw approach and action IDs in the color of their problem | accepted | 2026-12-06 | Data access, Shared blocks, Map scene, Detail panel |
| [ADR-0093](0093-let-an-insight-support-one-end-condition.md) | Let an insight support one end condition | accepted | 2026-12-06 | Domain, Markdown folder, Operations, CLI, Export, Detail panel, Shared blocks |
| [ADR-0094](0094-count-a-problem-out-of-hours-only-with-cost-none.md) | Count a problem out of hours only with cost none | accepted | 2026-12-07 | Domain, Plan scene, CLI |
| [ADR-0095](0095-keep-actions-others-do-in-no-milestone.md) | Keep actions others do in no milestone | accepted | 2026-12-07 | Domain, CLI |
| [ADR-0096](0096-keep-the-highest-number-given-to-each-kind-of-id.md) | Keep the highest number given to each kind of ID | accepted | 2026-12-07 | Markdown folder, Store, Operations |
| [ADR-0097](0097-ask-for-why-a-problem-is-one-where-it-says-what-it-costs.md) | Ask for why a problem is one where it says what it costs | accepted | 2026-12-07 | Domain, CLI |
| [ADR-0098](0098-never-cut-the-title-of-a-goal-or-area-frame.md) | Never cut the title of a goal or area frame | accepted (amended by ADR-0099) | 2026-12-07 | Export, Map scene, Diagram frame, Screen state |
| [ADR-0099](0099-widen-a-goal-or-area-frame-to-fit-its-name-in-two-lines.md) | Widen a goal or area frame to fit its name in two lines | accepted | 2026-12-07 | Export, Map scene, Diagram frame |
| [ADR-0100](0100-route-every-link-on-the-screen-around-cards-and-titles.md) | Route every link on the screen around cards and titles | accepted | 2026-12-07 | Data access, Diagram frame, Export, Screen state |

<!-- adr-index:end -->
