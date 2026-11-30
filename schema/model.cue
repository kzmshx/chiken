package chiken

// 課題の地図のドメインモデル。データフォルダの中身はこの定義に従う。
// docs/domain-model.md の図と用語の表は、tools/diagram.ts がここから作る。

// 出どころ: 自分が感じたもの（self）か、AI の提案（ai）か
#Origin: "self" | "ai"

#ContextId:      =~"^[a-z][a-z0-9]*$"
#ProblemAreaId:  =~"^[a-z]+$"
#ProblemId: =~"^P[0-9]{2,}$"
// セッションの ID はインプットの ID と同じ（まとまり/短い名前）
#SessionId: =~"^[a-z0-9][a-z0-9-]*(/[a-z0-9][a-z0-9-]*)*$"
#InsightSourceId:  string
#InsightId: string
#ActionId:  =~"^A[0-9]{3,}$"

// グループ: 課題・アクション・インプット・知見に付ける自由な名前。エクスポートで、含めるグループと外すグループを指定して絞る（ADR-0011）
#Group: =~"^[a-z0-9][a-z0-9-]*$"

// コンテキスト: 課題が属する組織・プロジェクト（会社、個人の開発など）。1 つのデータフォルダに複数置け、領域はどれかのコンテキストに属する。知見はコンテキストをまたいで使える
#Context: {
	id:   #ContextId
	name: string @ja(名前)
	// コンテキストの説明（任意）
	sum?: string @ja(説明)
}

// 領域: 課題の分類。アーキテクチャと API、データベースなど
#ProblemArea: {
	id:   #ProblemAreaId
	name: string @ja(名前)
	// 領域の説明
	sum: string @ja(説明)
	// 領域が属するコンテキスト（組織・プロジェクト）。1 つのデータフォルダに、コンテキストごとの領域を並べられる
	context?: #ContextId @ja(コンテキスト)
}

// 課題: コンテキストの中で、自分が感じるもの、または AI が提案するもの
#Problem: {
	id: #ProblemId
	// 属する領域
	area: #ProblemAreaId @ja(領域)
	origin: #Origin @ja(出どころ)
	name:   string @ja(名前)
	// 今の状態
	now: [...string] @ja(今の状態)
	// 気にしていること
	concern?: [...string] @ja(気にしていること)
	// 自分の見立て
	own?: [...string] @ja(自分の見立て)
	// AI の提案のとき、なぜ課題と見たか
	why?: string @ja(課題と見た理由)
	// カンファレンスで気づいた課題なら、気づいたセッション
	session?: #SessionId @ja(気づいたセッション)
	groups?: [...#Group] @ja(グループ)
}

// 課題のつながり: 課題どうしの前後の関係。AI が推論したつながりも、採ったものとして扱う
#ProblemLink: {
	// 前にある課題
	up: #ProblemId @ja(前にある課題)
	// 後にある課題
	down: #ProblemId @ja(後にある課題)
	// 前提になる（pre）・進めると楽になる（ease）・似た構造（same）
	kind: "pre" | "ease" | "same" @ja(種類)
	reason: string @ja(理由)
}

// セッション: イベントの中で日と時刻を持つ登壇（聴いていないものも含む）
#Session: {
	id:   #SessionId
	day:  int & >=1 @ja(日)
	time: =~"^[0-9]{1,2}:[0-9]{2}$" @ja(時刻)
	// 会社名などの短い呼び名
	name: string @ja(呼び名)
	// 正式な題
	title?: string @ja(題)
	who?:   string @ja(登壇者)
	// 聴いたか、資料だけ読んだか
	attended: bool @ja(聴いたか)
	// 概要
	sum?: string @ja(概要)
	// 持ち帰ったこと
	take?: string @ja(持ち帰ったこと)
	// 所感を整理したもの
	notes?: [...string] @ja(所感)
	// 公開された資料の要点。「**見出し** : 本文」の形を含む
	points?: [...string] @ja(資料の要点)
	// 公開された資料へのリンク
	slides?: [...#Slide] @ja(資料)
}

// 資料: セッションの公開された資料（Speaker Deck など）
#Slide: {
	label: string @ja(題)
	host:  string @ja(置き場所)
	url:   string @ja(URL)
}

// インプット: 知見が書かれている場所
#InsightSource: {
	id: #InsightSourceId
	// イベントのセッションなら、そのセッション（インプットの ID と同じ）
	session?: #SessionId @ja(セッション)
	label:    string @ja(名前)
	// 外部の記事の題
	title?: string @ja(題)
	// まとまり（イベント・連載・本）の中のインプットなら、そのまとまりの ID
	collection?: string @ja(まとまり)
	// 媒体と受け取り方（src/model/source.ts）。画面の並びの区分は、こことメモの種別から決める
	medium?: "talk" | "article" | "video" | "podcast" | "book" | "paper" | "doc" | "note" @ja(媒体)
	taken?:  "live" | "watched" | "read" | "skimmed" @ja(受け取り方)
	// メモ（note）の種別
	noteType?: "research" | "plan" | "record" @ja(メモの種別)
	date?:   string @ja(日付)
	// セッションでないインプットの要点と、資料などのリンク
	points?: [...string] @ja(要点)
	links?: [...#Slide] @ja(リンク)
	// 元の記事・動画・文書の URL
	url?: string @ja(URL)
	// インプットのグループは、その知見にも効く
	groups?: [...#Group] @ja(グループ)
}

// 知見: インプットから受け取ったもの。事実・事例・数字（fact）と、自分の受け止め（impression、所感）がある
#Insight: {
	id: #InsightId
	// 書かれているインプット
	source: #InsightSourceId @ja(インプット)
	text:   string @ja(本文)
	// 話し手や会社
	who?: string @ja(話し手)
	// 事実（fact）か所感（impression）か
	kind: "fact" | "impression" @ja(種類)
	// 書き手: 自分（self）・外部の登壇者や資料や記事（external）・AI の提案（ai）
	author: "self" | "external" | "ai" @ja(書き手)
	// 手がかりになる課題
	problems: [...#ProblemId] @ja(手がかりになる課題)
	// この知見から組織の中で確かめられること（AI の提案）
	verify?: string @ja(確かめられること)
	groups?: [...#Group] @ja(グループ)
}

// アクション: 課題に対して次にやること。調べる・試す・変える
#Action: {
	id: #ActionId
	// 踏み込みの深さ: 調べる（study、判断の材料を作る）・試す（try、1 か所で小さく動かす）・変える（change、チームや本番の仕組みを変える）
	kind:   "study" | "try" | "change" @ja(種類)
	origin: #Origin @ja(出どころ)
	name:   string @ja(名前)
	// なぜ効きそうか
	why?: string @ja(効きそうな理由)
	// 主な課題
	problem: #ProblemId @ja(主な課題)
	// あわせて進む課題（主な課題のほかに、このアクションで前に進む課題）
	also?: [...#ProblemId] @ja(あわせて進む課題)
	// 根拠の知見
	basis?: [...#InsightId] @ja(根拠の知見)
	// 確かめること
	check?: string @ja(確かめること)
	// 終わりの条件
	done?: string @ja(終わりの条件)
	groups?: [...#Group] @ja(グループ)
	// 詳細の Markdown。アクションのノートの本文に「## 手順」があるとき、本文をそのまま付ける（schema の検査には渡さない）
	doc?: string @ja(詳細)
}

// アクションのつながり: やることの段取り。課題のつながりとは独立に持つ
#ActionLink: {
	// 前にあるアクション
	from: #ActionId @ja(前のアクション)
	// 後にあるアクション
	to: #ActionId @ja(後のアクション)
	// 前に要る（pre）・どちらか（alt）。alt は向きを持たない
	kind: "pre" | "alt" @ja(種類)
	reason: string @ja(理由)
}

// 地図: すべてをまとめる
#Map: {
	title: string
	lead:  string
	// どこから手を付けるか（AI の提案）
	priorityNote?: {
		up: [...#ProblemId]
		down: [...#ProblemId]
		text: [...string]
	}
	contexts: [...#Context]
	problemAreas: [...#ProblemArea]
	problems: [...#Problem]
	problemLinks: [...#ProblemLink]
	sessions: [...#Session]
	insightSources: [...#InsightSource]
	insights: [...#Insight]
	actions: [...#Action]
	actionLinks: [...#ActionLink]
}
