---
about: アクションを試した結果をメモの記録に残し、分かったことを知見にし、状態を変える
---

# 試した結果を記録する（chiken {{version}}）

全体の決まりは `chiken agents` にある。先に読んでいなければ読む。

利用者がアクションを試して結果を話したら、結果をメモの記録に残し、分かったことを知見にする。

1. `chiken source add note --id <短い名前> --title … --type record --action <アクション> --at <日付>` で記録の枠を作り、本文に経緯を書く
2. 分かったことを `chiken insight add <記録の ID> --text … --kind fact --author self --problems …` で足す。利用者の言葉から取ったものだけを `self` にする
3. アクションの状態を `chiken action set <アクション> status done`（やめたなら `dropped`、続けるなら `doing`）にする。課題が片付いたかは利用者に聞き、片付いたなら `chiken problem set <課題> status resolved`
