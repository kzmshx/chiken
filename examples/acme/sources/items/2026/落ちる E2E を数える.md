---
id: e2e-flaky
medium: article
taken: read
title: 落ちる E2E を数える
org: Example Blog
at: 2026-01-10
url: https://example.com/flaky-e2e
sum: 落ちるテストを 1 週間記録してから隔離した話。
points: [落ちる率を 1 週間記録する, 上位 5 本で失敗の 8 割]
insights:
  - {n: 1, text: 落ちるテストを 1 週間記録すると、上位 5 本で失敗の 8 割を占めていた。, kind: fact, author: external, to: [{id: P03, reason: 遅さの多くが一部の落ちるテストから来ているかもしれない}, {id: A003, reason: 隔離する先を上位の数本に絞れる}, {id: A004, reason: 記録するだけで偏りが見えた例}]}
  - {n: 2, text: テーブルの変更をオンラインで流す道具を使うと、ロックを避けられる。, kind: fact, author: external, to: [{id: P04, reason: ロックを避ける道具がすでにある}]}
---

# 落ちる E2E を数える
