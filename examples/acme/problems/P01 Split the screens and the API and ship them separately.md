---
id: P01
area: arch
origin: self
before:
  - {id: P02, kind: pre, reason: Once we decide how to expose the API, most of the split is decided}
updated: 2026-01-20
---

# Split the screens and the API and ship them separately

## Now

- The server returns pages, and there is no API
- Every time we fix a screen, we ship the server again too
