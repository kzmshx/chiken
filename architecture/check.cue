package arch

import (
	"list"
	"strings"
)

// 構造のモデルとコードの実際の姿（facts）を突き合わせる決まり。tools/arch.ts が facts を入れ、violations を書き出す。
// violations が空でなければ検査は止まる。図には出さない。

facts: #Facts

_ids: [for c in components {c.id}]
_byId: {for c in components {(c.id): c}}

violations: [
	// 構成要素: 親と依存先が実在する
	for c in components if c.parent != _|_ if !list.Contains(_ids, c.parent) {"構成要素 \(c.id): 親 \(c.parent) がない"},
	for c in components for d in c.dependsOn if !list.Contains(_ids, d) {"構成要素 \(c.id): 依存先 \(d) がない"},
	// 構成要素: 範囲を持つのはコンポーネントか、子を持たないコンテナ
	for c in components if len(c.paths) > 0 for k in components if k.parent != _|_ if k.parent == c.id {"構成要素 \(c.id): 子（\(k.id)）を持つのに範囲を持っている"},
	// ファイル: どのファイルも、ちょうど 1 つの構成要素に入る
	for f in facts.files if len(f.components) == 0 {"\(f.path): どの構成要素にも入っていない"},
	for f in facts.files if len(f.components) > 1 {"\(f.path): \(len(f.components)) 個の構成要素に入っている（\(strings.Join(f.components, ", "))）"},
	// import: 構成要素をまたぐ import は、依存してよい先に限る
	for i in facts.imports if !list.Contains(_byId[i.from].dependsOn, i.to) {"\(i.file): \(i.from) から \(i.to) を import しているが、\(i.from) の依存してよい先にない"},
	// やりとり: 相手の外部が実在する
	for c in components if c.flows != _|_ for f in c.flows if !list.Contains([for e in externals {e.id}], f.to) {"構成要素 \(c.id): 外部 \(f.to) がない"},
	// ADR: 指す構成要素が実在する
	for a in facts.adrs for c in a.components if !list.Contains(_ids, c) {"\(a.id): 構成要素 \(c) がない"},
]
