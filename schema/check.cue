package chiken

import "list"

// データの参照の切れを止める決まり。図には出さない（OpenAPI に書き出せないため、model.cue と分けてある）
//
//   cue vet schema/model.cue schema/check.cue <map.json> -d '#Checked'

#Checked: #Map & {
	contexts:     _
	problemAreas: _
	sessions: _
	problemAreas: [...{context?: or([for c in contexts {c.id}])}]
	problems: [...{area: or([for d in problemAreas {d.id}]), now: list.MinItems(1)}]
	problemLinks: [...{up: _pids, down: _pids}]
	insightSources: [...{session?: _sids}]
	// 知見は、取り込んだ時点では課題に結ばれていなくてよい（chiken check が知らせる）
	insights: [...{source: or([for s in insightSources {s.id}]), problems: [..._pids]}]
	actions: [...{problem: _pids, also?: [..._pids], basis?: [..._iids]}]

	actionLinks: [...{from: _aids, to: _aids}]
	priorityNote?: {up: [..._pids], down: [..._pids]}

	_pids: or([for p in problems {p.id}])
	_sids: or([for s in sessions {s.id}])
	_iids: or([for i in insights {i.id}])
	_aids: or([for a in actions {a.id}])
}
