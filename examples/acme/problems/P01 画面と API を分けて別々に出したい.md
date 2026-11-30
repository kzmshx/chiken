---
id: P01
area: arch
origin: self
before:
  - {id: P02, kind: pre, reason: API の出し方が決まると、分け方の大部分が決まる}
updated: 2026-01-20
---

# 画面と API を分けて別々に出したい

## 今の状態

- サーバーがページを返していて、API がない
- 画面を直すたびにサーバーも出し直している
