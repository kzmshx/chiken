---
status: accepted
date: 2026-12-03
components:
  - domain
  - markdown-folder
  - store
  - operations
  - cli
  - export
  - server
  - library
stories:
  - S10
---

# Take the picture of a source when ingesting and keep it in the data folder

## Context and problem

- The source page of the library lays out sources as a bento of cards (equal-width columns, cards as tall as their content). A session shows its first venue photo, but an article, a video or a document had no picture, even though most of them have a url whose page names one (`og:image`)
- An export is one HTML file, and a release is a zip handed to other people. Readers open them in a browser, often offline, and should not reach outside sites by opening them
- Pages change and disappear. A picture taken today may be gone when the export is built again next quarter

## Decision

- Add the optional field `cover` to source notes: the path of a picture, relative to the data folder. Pictures are kept in `sources/covers/`, named by the source ID (`<collection>-<short name>` for a source in a collection), so moving a note (`source mv`) leaves the path as it is. `source rm` removes the picture with the note
- Take the picture when ingesting, with `chiken source cover <source> [--image <file or URL>]`. Without `--image`, it reads the `og:image` (else `twitter:image`) of the page at the url of the source. It is the only command that reaches the network; the edit itself (`setCover` in the operations) only writes what the CLI took, in the same transaction as other edits. The ingest guide asks AI to run it for articles, videos and documents with a url
- When building, a thumbnail (560px) is written to `sources/covers/thumbs/`, and the HTML loads it by a path relative to the export, as with venue photos. A zip copies it under `assets/`. A picture that cannot be read is left out with a note and does not stop the build. The check warns when `cover` points to a missing file
- A card shows the first venue photo of a session, else the cover
- The field is part of format 8 ([ADR-0049](0049-call-a-goal-a-target-in-japanese-and-rename-the-goal-headings.md), not released yet). It only adds, so the migration does nothing more for it

## Options considered

- **Take the picture every time an export is built** : not taken. Building would need the network, be slow, and give a different result when the page changes
- **Write the URL of the picture in the HTML** : not taken. Opening a handed-out export would make the reader's browser reach the outside site, and an offline zip would show nothing
- **Keep the picture next to the note (`covers/` in the folder of the note)** : not taken. Moving a note to another collection would break the relative path or need the picture moved too
- **Embed the picture in the HTML as base64** : not taken. Venue photos are already files next to the export, and embedding would make every export heavier with pictures it may not show

## Consequences

- Data folders that never run `source cover` do not change, and their cards show no picture besides venue photos
- A source with `groups` excluded from an export takes its picture out with it, since the picture goes only with the source
