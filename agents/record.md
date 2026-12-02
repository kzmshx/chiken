---
about: record the result of trying an action as a memo, turn what was learned into insights, and change the status
---

# Record a result (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not.

When the user has tried an action and tells you the result, keep the result as a record memo and turn what was learned into insights.

1. Create the record skeleton with `chiken source add note --id <short-name> --title … --type record --action <action> --at <date>`, and write what happened in the body
2. Add what was learned with `chiken insight add <record-id> --text … --kind fact --author self --to …` (the problem or action it bears on). Use `self` only for what comes from the user's own words
3. Set the action's status with `chiken action set <action> status done` (`dropped` if the user stopped it, `doing` if they go on). If the user tells you the hours spent, record them with `chiken action set <action> hours <hours>`. Ask the user whether they still feel the problem. If not, run `chiken problem set <problem> status resolved` (a problem is resolved when the concern is gone, whether the action solved it or the situation changed). If they decide not to follow it any more although the concern may remain, use `archived` instead
