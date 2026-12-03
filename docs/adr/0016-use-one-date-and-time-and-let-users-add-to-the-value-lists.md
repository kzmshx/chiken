---
status: accepted
date: 2026-11-30
components:
  - store
  - domain
  - data
  - library
---

# Use one date and time, and let users add to the value lists

Ships in 0.2. The three axes of [ADR-0005](0005-hold-a-source-by-medium-collection-and-taken.md) stay; how the date and time are held and how the values are decided change.

## Context and problem

- Conference talks have `day` (the day number) and `time`, and `days` of the collection turns the day number into a date. Articles and videos have `date`. The same "when" is held in two ways
- The time of photos is fixed to Japan time
- chiken fixes the values of medium and collection kind, so users cannot add values such as interview, meeting or meetup. Only the event type accepts anything, which is inconsistent

## Decision

Date and time:

- A source has one date and time, `at`. It is the date and time of the source itself (the start of a talk, the publication of an article), written in ISO 8601. When it has a time, the offset is required (`2026-11-26T10:40+09:00`). If the time is not known, write only the date and never a made-up time
- The day the user took it in is `taken_at` (optional). Without it, it is the same as `at`. The source list can be ordered in time by the day taken in
- The day number is not stored. It is counted from `dates` of the collection and `at`
- A session is "a source in an event collection whose `at` has a time" (`subEvent` in schema.org). A note (`note`) is not a session even with a time (the user wrote it; it is not part of the event program)
- `session` of a problem (the session where it was noticed) becomes `found` (the source where it was noticed)
- `sessionMinutes` and `photos` stay as fields for events only. `days` of a collection and `day`, `time` and `date` of a source are moved by `migrate`
- The file name form `D1-1000 …` is no longer a rule

Value lists:

- Add interview (`interview`) and meeting (`meeting`) to the core media
- `vocab` in `chiken.yaml` can add values of medium and collection kind. Its fields are `id` (the value written in notes; it never changes), `label` (the display name), `icon` and `base` (the core value whose behavior it inherits). They are ordered as written
- `icon` is one of the 25 Lucide icons that chiken bundles (to keep the screen bundle light). Writing the same `id` as a core value replaces only its display name and icon
- A value with `base` inherits the behavior of that core value (the fields it can use, how it is taken, whether it becomes a session, its shape on the map). Filtering by a core value includes the values that inherit it
- Values not in `vocab` are not dropped. They are shown as Other with a generic icon, and the check warns
- How a source was taken and the action kind cannot be extended (they carry meaning for export filtering and the check)

Display:

- Always show the icon with the display name. Never tell values apart by color alone
- Lists and filters show the core values first, then the added values in the order of `vocab`. Unused values and empty groups are not shown
- The count of a core value includes the values that inherit it ("Talk 12 (including Workshop 3)")
- The shape on the map is decided by `base`. The display name and icon of an added value go in the label and the tooltip

Core media, and the mappings for exports later:

| chiken | schema.org | CSL 1.0.2 |
| :- | :- | :- |
| talk | Event (subEvent of ConferenceEvent) | speech |
| article | Article / BlogPosting | article / post-weblog / webpage |
| video | VideoObject | motion_picture |
| podcast | PodcastEpisode | none (Zotero uses broadcast) |
| book | Book | book / chapter |
| paper | ScholarlyArticle | article-journal / paper-conference / report |
| doc | DigitalDocument | report / document |
| note | none (CreativeWork) | none (document) |
| interview | Event / CreativeWork | interview |
| meeting | Event | event |

## Options considered

- **Keep the day number and the time**: rejected. Articles and talks would keep holding "when" in different ways. The schedule format (C3VOC) also dropped its separate day and time for a date and time with an offset
- **Dates and times without an offset, plus a `timezone` on the collection**: rejected. Dates and times without an offset cause misreadings in other tools
- **Make the value lists fully free**: rejected. The order and display names per medium, and filtering by how a source was taken, would not hold
- **Make values not in `vocab` an error**: rejected. Keeping them with a mark, instead of silently dropping or rewriting a kind that went away, was the safer choice in other tools too
- **Move the conference fields into an extension**: rejected. With one date and time, the fields for events only shrink to the two for photos

## Consequences

- Articles, videos, interviews and talks hold their date and time in the same shape, and offsets are no longer misread
- Users can add their own media and collections, and changing a display name does not break the data
- Existing data folders move `day`, `time`, `days`, `date` and `session` of problems with `migrate`. The offset for times is passed with `--offset`; without it, the offset of the local clock is used
- As this is format 2, the check reports an error and nothing is exported until the data folder is moved

## References

- schema.org [Event](https://schema.org/Event), [subEvent](https://schema.org/subEvent) and [DateTime](https://schema.org/DateTime), and Google's [structured data for events](https://developers.google.com/search/docs/appearance/structured-data/event)
- The [CSL 1.0.2 specification](https://docs.citationstyles.org/en/stable/specification.html)
- The C3VOC [schedule schema](https://raw.githubusercontent.com/voc/schedule/master/validator/json/schema.json)
- The select of Notion, the Extend of supertags in Tana, property choices in Logseq and custom object types in Capacities (prior art for how values are held and shown)
