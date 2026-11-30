---
id: conf
kind: event
type: conference
name: Example Conf
dates: [2026-01-15, 2026-01-16]
days: {"1": 2026-01-15, "2": 2026-01-16}
summary:
  title: Example Conf で学んだこと
  lead: 小さく移す、記録を残す、テストを速くする、の 3 つが多く語られた。
  themes:
    - name: 小さく移す
      sum: 画面やサービスを 1 つずつ移し、すぐ戻せるようにする。
      items:
        - {name: 画面ごとに移す, sum: 切り替えはルーティング 1 行。, sessions: [conf/talk1]}
    - name: テストを速くする
      sum: 並列化と、落ちるテストの隔離。
      items:
        - {name: E2E を並列にする, sum: 40 分が 15 分になった。, sessions: [conf/talk3]}
---

# Example Conf
