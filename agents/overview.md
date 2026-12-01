---
about: chiken とは何か、CLI の呼び方、書き換えるときの決まり、守ること、主題の一覧
---

# chiken を AI が扱うための手順（chiken {{version}}）

chiken は、知見・課題・アクションを Markdown のフォルダ（データフォルダ）に置き、つながりをたどれる地図を 1 枚の HTML に書き出す CLI。この手順は、いま動いている chiken {{version}} に合わせてある。

- データフォルダの構造: [data-layout.md](https://github.com/kzmshx/chiken/blob/v{{version}}/docs/data-layout.md)
- 語の意味: [glossary.md](https://github.com/kzmshx/chiken/blob/v{{version}}/docs/glossary.md)

この手順と data-layout.md が食い違ったら、data-layout.md に従う。

## 主題

`chiken agents <主題>` で、その主題の手順を出す。

{{topics}}

## CLI の呼び方

- データフォルダの `AGENTS.md` か、開いているプロジェクトのルールが CLI の呼び方を決めていれば、それに従う
- データフォルダは、`--root <フォルダ>`、環境変数 `CHIKEN_ROOT`、今いるフォルダから上に `chiken.yaml` を探す、の順で決まる。見つからなければ利用者に聞く
- 命令の一覧は `chiken help`、使い方と例は `chiken <名詞> <動詞> --help`
- 結果は `--json` で読む。どの命令も `{version, ok, data, error: {code, message}, check}` を返す。`ok` と `error.code`（`not_found`・`rolled_back` など）で判断し、`message` の文では判断しない
- 書き換えの命令は、その書き換えで増えた警告だけを `check.findings` に返す
- データフォルダの形式が古いと `chiken check` が止める。そのときは `chiken migrate --dry-run` を利用者に見せてから `chiken migrate` を流す

## 書き換えるとき

- ID を振る、ノートの枠を作る、知見を足す、つながりを付けるのは、すべて CLI で行う。frontmatter の ID やつながりを手で直さない。手で直したときは `chiken check` を流す
- CLI は書き換えたあとに点検し、エラーが増えたら書き換えを戻す。`--dry-run` を付けると、変わるファイルと行を見せるだけにできる
- カンマ区切りの項目（`also`・`basis`・`groups`）に足すときは `--add`、外すときは `--remove` を付ける（`chiken action set <アクション> basis <知見> --add`）。付けないと置き換えになる
- 書き換えが多いときは、命令を 1 行 1 つの JSON に並べ、`chiken apply <ファイル> --dry-run` で確かめてから `chiken apply <ファイル>` で流す。1 回のトランザクションで流れ、途中で失敗したらすべて戻る。作った ID は結果（`--json` なら `data.results`）に並ぶので、続く命令はそれを使い、番号を推測しない

## 守ること

- **新しい課題とアクションは、勝手に足さない** : 候補として利用者に見せ、採ったものだけを足す。利用者が「任せる」と言った範囲で足したものは、報告に並べる
- `chiken problem add`・`chiken action add` の `--origin` は省けない。利用者が出したものは `self`、AI が出したものは `ai`
- `origin: self` の課題とアクションの名前、課題の本文の「今の状態」「気にしていること」「自分の見立て」は利用者の言葉で、直さない
- `author: self` の知見は、利用者のメモから取ったものだけにする
- 人に配るエクスポートを通すために、`private` のグループを外したり、止める語を消したりしない。エクスポートや zip を、利用者に頼まれずにどこかへ送らない

## よく使う命令

- 点検: `chiken check`
- 課題の一覧: `chiken problem ls --json`。中身は `chiken show <ID> --json`、結ばれた知見の中身は `chiken show <ID> --insights`
- 地図を書き出す: `chiken build`。画面で開く: `chiken serve`（画面から直すなら `--edit`）
- アクションの状態を変える: `chiken action set <アクション> status doing`（`idea`・`doing`・`done`・`dropped`）
- 課題どうし、アクションどうし、インプットどうしをつなぐ: `chiken link --from <前> --to <後> --kind … --reason …`
- 知見を課題に結ぶ: `chiken tag <インプット>#<n> <課題…>`
