package arch

// chiken の構造（構成要素）のモデル。コードの範囲・依存してよい向き・判断（ADR）を、構成要素の単位で持つ。
// tools/arch.ts が、コードの実際の姿（どのファイルがどの構成要素に入るか、どこを import しているか、ADR がどの構成要素を指すか）を
// facts に集め、check.cue の規則で検査する。図と表は docs/architecture.md に書き出す。

#ComponentId: =~"^[a-z][a-z-]*$"

// 構成要素: システム・コンテナ・コンポーネントの 3 階層
#Component: {
	id:   #ComponentId
	kind: "system" | "container" | "component"
	name: string
	// 何をする構成要素か
	sum: string
	// 親の構成要素（システムにはない）
	parent?: #ComponentId
	// この構成要素に入るファイル（glob）。コンテナが子を持つときは、子の側に書く
	paths: [...string]
	// 依存してよい構成要素。ここにない向きの import は検査で止まる
	dependsOn: [...#ComponentId]
	// 外部とのやりとり（コンテナだけ）
	flows?: [...#Flow]
}

// 外部: chiken が読む・書き出す相手。全体の図にだけ出る
#External: {
	id:   #ComponentId
	name: string
	sum:  string
	// ほかの外部への流れ（配る zip → 読む人 など）
	links?: [...{to: #ComponentId, label: string}]
}

// コンテナと外部のやりとり
#Flow: {
	to:    #ComponentId
	label: string
	dir:   "in" | "out" // in: 外から読む、out: 外へ書き出す
}

// 判断（ADR）: docs/adr/NNNN-*.md の frontmatter から集める
#Adr: {
	id:     =~"^ADR-[0-9]{4}$"
	title:  string
	status: "proposed" | "accepted" | "superseded" | "deprecated"
	date:   =~"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"
	// 判断が関わる構成要素。コンテナを指せば、その子にも効く
	components: [...#ComponentId]
	supersededBy?: =~"^ADR-[0-9]{4}$"
}

// コードの実際の姿。tools/arch.ts が集める
#Facts: {
	// 検査の対象のファイルと、そのファイルの範囲に入る構成要素
	files: [...{path: string, components: [...#ComponentId]}]
	// 構成要素をまたぐ import
	imports: [...{from: #ComponentId, to: #ComponentId, file: string}]
	adrs: [...#Adr]
}
