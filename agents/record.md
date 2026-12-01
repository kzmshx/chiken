---
about: record the result of trying an action as a memo, turn what was learned into insights, and change the status
---

# Record a result (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not.

When the user has tried an action and tells you the result, keep the result as a record memo and turn what was learned into insights.

1. Create the record skeleton with `chiken source add note --id <short-name> --title … --type record --action <action> --at <date>`, and write what happened in the body
2. Add what was learned with `chiken insight add <record-id> --text … --kind fact --author self --problems …`. Use `self` only for what comes from the user's own words
3. Set the action's status with `chiken action set <action> status done` (`dropped` if the user stopped it, `doing` if they go on). Ask the user whether the problem is solved. If it is, run `chiken problem set <problem> status resolved`
