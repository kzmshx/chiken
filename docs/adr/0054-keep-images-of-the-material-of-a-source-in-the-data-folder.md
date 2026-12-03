---
status: accepted
date: 2026-12-04
components:
  - domain
  - markdown-folder
  - store
  - operations
  - cli
  - export
  - library
stories:
  - S10
---

# Keep images of the material of a source in the data folder

Widens [ADR-0050](0050-take-the-picture-of-a-source-when-ingesting-and-keep-it-in-the-data-folder.md), which keeps one picture per source.

## Context and problem

- Some material comes only as pictures: screenshots of slides shown in a meeting, photos of a printed document. The insights are written by reading them, but once ingested, the pictures were left outside the data folder, and the original could not be looked at again from the source
- A cover is one picture standing for the source on its card. Material is several pictures in order, and it is read, so it needs a view large enough to read text, not only a thumbnail
- An export of a release is a zip whose pictures are copied flat under `assets/` by file name, so two sources must never give pictures the same name

## Decision

- Add the optional field `images` to source notes: the paths of the pictures, in order, relative to the data folder. They are kept in `sources/images/`, named by the source ID and a number (`<ID>-01.png`, a hyphen in place of the slash of a collection), in one folder so their names never meet
- Keep them with `chiken source image <source> <file or URL>…`, which adds to the end, and drop one with `--remove <number or path>`. Numbers go on from the largest kept, so a removed name is not reused. `source rm` removes the pictures with the note. As with covers, the CLI reads the files; the edit only keeps what it is given
- When building, a thumbnail (560px) and a large view (1800px) are written to `sources/images/thumbs/`, as with venue photos. The detail panel of the source shows them first, before the body, and opens the large view; a card without a cover shows the first one
- The check warns when an image is missing. The field is part of format 9 ([ADR-0053](0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md)) and only adds

## Options considered

- **Write the pictures into the body as Markdown images** : not taken. The body is read by people in their editor, the paths would be written by hand, and the body shown on the screen ([ADR-0021](0021-make-the-body-the-main-part-of-the-source-detail-with-an-insights-tab.md)) leaves out embeds (`![[…]]`)
- **Several covers instead of a new field** : not taken. The cover stands for the source and is shown cropped on a card; material is read in order and needs its own view
- **One folder per source (`sources/images/<ID>/01.png`)** : not taken. The thumbnails of two sources would share names in the flat `assets/` of a zip

## Consequences

- Material given as pictures stays with the source, in order, and can be looked at again from the detail panel, also in an export
- A source with `groups` excluded from an export takes its pictures out with it
- The pictures make the data folder and the zip heavier. Only what was given is kept, and the export writes resized copies
