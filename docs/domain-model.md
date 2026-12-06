# Domain model

What chiken handles, and how they connect. The source of the definitions is [src/domain/model.ts](../src/domain/model.ts) (zod), and `pnpm diagram` writes the diagram, value rules and JSON Schema below from it. The meaning of each entity is in the [glossary](glossary.md) (the names and meanings in the model come from it). Rules across files (broken references, cycles of order) are checked by the rules (src/domain/rules.ts). How they are laid out as files is in [data-layout.md](data-layout.md).

<!-- generated:start (written by pnpm diagram. Do not edit by hand) -->

## Diagram

```mermaid
classDiagram
  direction LR
  class Context["Context"] {
    Name
    Summary?
  }
  class Area["Area"] {
    Name
    Summary
  }
  class Milestone["Milestone"] {
    Start
    End
    Capacity?
    Kept back?
    Draft? : yes / no
    Kept back for?
  }
  class Goal["Goal"] {
    Kind : improve / keep
    Origin : self / ai
    Status : open / done / dropped
    Name
    Target state?
    Done when?
    End conditions? : list
    Color? : blue / orange / teal / amber / pink / green / violet / red / brown
    Groups? : list
  }
  class GoalLink["Goal link"] {
    Reason
    Main : yes / no
  }
  class Problem["Problem"] {
    Origin : self / ai
    Status : open / resolved / archived
    Name
    Now : list
    Concerns? : list
    My view? : list
    Why it is a problem?
    Color? : blue / orange / teal / amber / pink / green / violet / red / brown
    Hours lost a week?
    Hours lost a week by others?
    Risk? : high / medium / low
    History? : list
    Groups? : list
  }
  class ProblemLink["Problem link"] {
    Kind : pre / ease / same
    Reason
  }
  class Approach["Approach"] {
    Origin : self / ai
    Name
    Why it may work?
    Done when?
    End conditions? : list
    History? : list
    Groups? : list
  }
  class ApproachLink["Approach link"] {
    Kind : pre
    Reason
  }
  class Question["Question"] {
    Origin : self / ai
    Status : open / settled / dropped
    Name
    Status quo?
    Criteria?
    Answer?
    Groups? : list
  }
  class QuestionLink["Question link"] {
    Kind : pre
    Reason
  }
  class QuestionWait["Question wait"] {
    Kind : pre
    Reason
  }
  class ServeLink["Moves"] {
    End condition
    Reason?
  }
  class Session["Session"] {
    Date and time
    Day
    Time
    Name
    Title?
    Speaker?
    Firsthand : yes / no
    Summary?
    Takeaway?
    Key points of the slides? : list
    Slides? : list
  }
  class Slide["Slides"] {
    Label
    Host
    URL
  }
  class Source["Source"] {
    Name
    Title?
    Collection?
    Medium?
    Taken? : live / watched / read / skimmed
    Note type? : research / plan / record
    Role? : strategy
    Date and time?
    Taken at?
    Summary?
    Key points? : list
    Links? : list
    URL?
    Cover?
    Images? : list
    Body?
    Groups? : list
  }
  class Insight["Insight"] {
    Text
    Speaker?
    Kind : fact / impression
    Author : self / external / ai
    What can be checked?
    Scope?
    Cite?
    Groups? : list
  }
  class InsightLink["Insight link"] {
    To
    Model at the other end : Goal / Problem / Approach / Action / Question
    End condition?
    Reason?
    Reason author?
  }
  class Action["Action"] {
    Kind : study / try / change
    Origin : self / ai
    Status : idea / doing / done / dropped
    Name
    Why it may work?
    SP estimate?
    Tickets? : list
    Expected done?
    What to verify?
    Done when?
    History? : list
    Groups? : list
    Details?
  }
  class ActionLink["Action link"] {
    Kind : pre
    Reason
  }
  class SourceLink["Source link"] {
    Kind : refer / same
    Reason?
  }
  class VocabEntry["Value"] {
    Display name
    Icon? : presentation / file-text / video / podcast / book / graduation-cap / files / notebook-pen / messages-square / users / mic / monitor-play / newspaper / scroll-text / calendar / library / layers / wrench / flask-conical / lightbulb / globe / mail / image / code / circle-help
    Base value?
  }
  Area "*" --> "0..1" Context : Context
  Goal "*" --> "0..1" Milestone : Budget
  GoalLink "*" --> "1" Goal : Goal
  GoalLink "*" --> "1" Problem : Problem
  Problem "*" --> "1" Area : Area
  Problem "*" --> "0..1" Source : Found in
  ProblemLink "*" --> "1" Problem : Earlier problem
  ProblemLink "*" --> "1" Problem : Later problem
  Approach "*" --> "1" Problem : Main problem
  Approach "*" --> "*" Problem : Also moves
  Approach "*" --> "0..1" Question : Option
  ApproachLink "*" --> "1" Approach : Earlier approach
  ApproachLink "*" --> "1" Approach : Later approach
  Question "*" --> "0..1" Goal : Goal
  Question "*" --> "0..1" Problem : Problem
  Question "*" --> "0..1" Approach : Approach
  Question "*" --> "*" Action : Chosen
  QuestionLink "*" --> "1" Action : Needed first
  QuestionLink "*" --> "1" Question : Question
  QuestionWait "*" --> "1" Question : Question waited for
  QuestionWait "*" --> "1" Action : Waiting action or approach
  ServeLink "*" --> "1" Action : Action or approach
  Source "*" --> "0..1" Session : Session
  Source "*" --> "0..1" Action : Action of the result
  Insight "*" --> "1" Source : Source
  InsightLink "*" --> "1" Insight : Insight
  Action "*" --> "0..1" Problem : Main problem
  Action "*" --> "0..1" Approach : Approach
  Action "*" --> "0..1" Goal : Goal
  Action "*" --> "*" Problem : Also moves
  Action "*" --> "0..1" Question : Option
  Action "*" --> "0..1" Milestone : Milestone
  ActionLink "*" --> "1" Action : Earlier action
  ActionLink "*" --> "1" Action : Later action
  SourceLink "*" --> "1" Source : Referring source
  SourceLink "*" --> "1" Source : Referred source
```

## Values

| Entity | Field | Values | Meaning |
| :- | :- | :- | :- |
| Goal | Kind | `improve` / `keep` | Improve (improve, closes the gap with now) or keep (keep, holds a good state) |
| Goal | Origin | `self` / `ai` | The user (self) or an AI proposal (ai) |
| Goal | Status | `open` / `done` / `dropped` | Open (open) when not written; whether it is worked on now is read from the current milestone (ADR-0074) |
| Goal | Color | `blue` / `orange` / `teal` / `amber` / `pink` / `green` / `violet` / `red` / `brown` | Blue (blue), Orange (orange), Teal (teal), Amber (amber), Pink (pink), Green (green), Violet (violet), Red (red), Brown (brown) |
| Problem | Origin | `self` / `ai` | The user (self) or an AI proposal (ai) |
| Problem | Status | `open` / `resolved` / `archived` | Open (open) when not written |
| Problem | Color | `blue` / `orange` / `teal` / `amber` / `pink` / `green` / `violet` / `red` / `brown` | Blue (blue), Orange (orange), Teal (teal), Amber (amber), Pink (pink), Green (green), Violet (violet), Red (red), Brown (brown) |
| Problem | Risk | `high` / `medium` / `low` | High (high), Medium (medium), Low (low) |
| Problem link | Kind | `pre` / `ease` / `same` | A prerequisite (pre), makes it easier (ease) or similar structure (same) |
| Approach | Origin | `self` / `ai` | The user (self) or an AI proposal (ai) |
| Approach link | Kind | `pre` | Needed first (pre). Alternatives are the options of a question (ADR-0053) |
| Question | Origin | `self` / `ai` | The user (self) or an AI proposal (ai) |
| Question | Status | `open` / `settled` / `dropped` | Open (open) when not written |
| Question link | Kind | `pre` | Needed first (pre). Alternatives are the options of a question (ADR-0053) |
| Question wait | Kind | `pre` | Needed first (pre). Alternatives are the options of a question (ADR-0053) |
| Source | Taken | `live` / `watched` / `read` / `skimmed` | Heard live (live), Watched a recording (watched), Read in full (read), Slides or summary only (skimmed) |
| Source | Note type | `research` / `plan` / `record` | Research (research), Plan (plan), Record (record) |
| Source | Role | `strategy` | Strategy (strategy) |
| Insight | Kind | `fact` / `impression` | A fact (fact) or an impression (impression) |
| Insight | Author | `self` / `external` / `ai` | The user (self), an outside speaker, document or article (external), or an AI proposal (ai) |
| Insight link | Model at the other end | `Goal` / `Problem` / `Approach` / `Action` / `Question` | Set when reading, from which model the ID at the other end belongs to. The screen and the report read this, not the form of the ID |
| Action | Kind | `study` / `try` / `change` | How deep it goes: study (makes material for a decision), try (a small move in one place) or change (changes how the team or production works) |
| Action | Origin | `self` / `ai` | The user (self) or an AI proposal (ai) |
| Action | Status | `idea` / `doing` / `done` / `dropped` | Idea (idea) when not written |
| Action link | Kind | `pre` | Needed first (pre). Alternatives are the options of a question (ADR-0053) |
| Source link | Kind | `refer` / `same` | Refers to (refer, has a direction) or the same topic (same, no direction) |
| Value | Icon | `presentation` / `file-text` / `video` / `podcast` / `book` / `graduation-cap` / `files` / `notebook-pen` / `messages-square` / `users` / `mic` / `monitor-play` / `newspaper` / `scroll-text` / `calendar` / `library` / `layers` / `wrench` / `flask-conical` / `lightbulb` / `globe` / `mail` / `image` / `code` / `circle-help` | The icon of a value list entry (a Lucide name) |

<!-- generated:end -->

## Decisions

- **Two origins** : Both problems and actions are either felt by the user or proposed by AI. Anything AI filled in or inferred is treated as a proposal
- **Problem links have no origin** : Order between problems involves inference, but is treated as adopted
- **Actions and problems are N : N** : An action has one main problem and can have problems also moved forward. Lists show it once under the main problem, and the problems also moved forward appear in the detail panel
- **Insights are split into facts and impressions** : Facts, cases and numbers from a source are facts (fact), and the user's own take is an impression (impression). The author is one of three: the user, external (speaker, document, article) or proposed by AI
- **Two kinds of action links** : Needed first (the order of steps) and either one (alternatives). Held separately from problem links
- **Contexts sit above areas** : A data folder holds several contexts (organizations, projects), and each area belongs to one of them. Insights can be used across contexts
- **Groups decide what is shown** : Groups are put on problems, actions, sources and insights, and each export says which groups to include and which to exclude. The groups of a source also apply to its insights (ADR-0011)
