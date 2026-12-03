---
status: accepted
date: 2026-11-30
components:
  - panels
  - store
  - domain
---

# Split the source detail into summary, takeaway and insights sections, and fold impressions into insights

The shape of the detail of sources with a body was revised in [ADR-0021](0021-make-the-body-the-main-part-of-the-source-detail-with-an-insights-tab.md). The shape for sources without a body and the roles of the data stay as decided here.

## Context and problem

The source detail panel had these problems.

- Insights were far away. The detail of a heard session was about 4,100px tall, and the insights heading was about 1,360px from the top. Before it, the date and time, the title, links to the slides, the overview, the takeaway, photos, the points of the slides and impressions were lined up with the same weight
- The same thing appeared three times. The takeaway, the impressions (`notes`) and the user's own impression insights were made from the same note of the user and were lined up in nearly the same words
- The boundaries of sections were weak. Section headings were 12px and gray, less visible than the body
- Notes (such as research) showed no line saying what the note was about

## Decision

The detail panel (the same shape for sessions and other sources):

- From the top: metadata such as the date and time with links to the material (small buttons), the title, the summary, the takeaway, the insights, and collapsed reference sections (impressions, venue photos, linked sources)
- Section headings are 16px bold with a thin line above. Text comes in four sizes: title 20px, heading 16px, body and insights 15px, metadata 12px
- Every section collapses when its heading is clicked. The browser remembers which are open and closed, and keeps them when another source is opened. Summary, takeaway and insights start open, and the reference sections start closed
- The summary section combines the overview (`sum`) and the points of the slides (`points`). Notes also show it if they have `sum`
- The problems the insights help with are not a section of their own. They go at the head of the insights section as "Filter by problem". The source of truth for links to problems is each insight, and the problem tags are a tool for filtering the insight list
- Insights are no longer cards and are separated by lines. The kind, whose words it is and the problems go on one line under the text, and what can be verified opens on click

Roles of the data:

- Summary (`sum`, `points`): what the source is about. Objective
- Takeaway (`take`): one or two sentences, across the insights, concluding what the source was to the user. Not the insights reordered
- Insights: statements, one each, that serve as grounds. The user's own impressions are insights too (`kind: impression`, `author: self`)
- Impressions (`notes`) are no longer used. The check tells the user to move them to impression insights. They are still read, so until moved they appear in a closed section of the detail panel

## Options considered

- **Make the problems the insights help with a section of their own**: rejected. It summarizes the links inside the insights again from the side of the problems, and looks like a section with the same weight as the summary and the insights although it is not content to read
- **Show no problems, only the problem numbers on insight lines**: rejected. Coming from a problem, finding its insights would mean reading all of them
- **Group insights under a heading per problem**: rejected. Problem names would appear twice and the panel would get taller. Filtering gives the same view
- **Put headings in a gray band**: rejected. The boundaries become clear, but the headings look like buttons and overlap with the problem tags, which feels heavy
- **Move the summary after the insights**: rejected. Insights would be read without knowing what the source is about. Those who want to see insights early can keep the summary section closed
- **Drop the takeaway and put the user's own impression insights first**: rejected. Single impressions do not give the overall conclusion, and nothing would be left to show in one line in lists and reports

## Consequences

- In the detail of a heard session, insights are visible as soon as it opens (with the summary section closed)
- Impressions and insights no longer overlap, and impressions can also be linked to problems
- Existing data folders need their impressions moved to impression insights (`migrate` does not move them, as this includes deciding which problems to link)
- The ingest skill writes no impressions and writes the takeaway as a conclusion
