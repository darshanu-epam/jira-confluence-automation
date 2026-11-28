# Instruction SRP Validation Results

Generated: 2026-11-28T12:03:08.233067+00:00
Rules: `instructions/validate-instructions-rules.md`

Each file is validated individually. PASS/FAIL results are static heuristic evidence, not a substitute for semantic review.


## `instructions/calculate-compound-interest.agent.md`

**Final outcome: PASS**

Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.

| Rule | Result | Justification |
|---|---|---|
| SRP-1 — Valid instruction target | PASS | Target is a standalone .agent.md file under instructions/ (the main catalog is excluded). |
| SRP-2 — One primary intent | PASS | Primary-purpose label: 'Calculate Compound Interest'; detected action(s): calculate. |
| SRP-3 — Name and purpose alignment | PASS | Matched filename-purpose words: calculate, compound, interest; 3/3 meaningful filename words overlap (100%). |
| SRP-4 — Bounded applicability | PASS | Found scope marker(s): when to use, ## constraints, do not use, use when asked, single-purpose frontmatter description. |
| SRP-5 — Supporting sections stay within one workflow | PASS | No secondary action headings or broad customization heading cluster detected. This is a heading-based scope heuristic. |
| SRP-6 — Decomposition signal | PASS | Instruction has 98 lines; authoring guidance sets a 700-line soft limit. |


## `instructions/calculate-incident-metrics.agent.md`

**Final outcome: PASS**

Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.

| Rule | Result | Justification |
|---|---|---|
| SRP-1 — Valid instruction target | PASS | Target is a standalone .agent.md file under instructions/ (the main catalog is excluded). |
| SRP-2 — One primary intent | PASS | Primary-purpose label: 'Calculate Incident Metrics'; detected action(s): calculate. |
| SRP-3 — Name and purpose alignment | PASS | Matched filename-purpose words: calculate, incident, metrics; 3/3 meaningful filename words overlap (100%). |
| SRP-4 — Bounded applicability | PASS | Found scope marker(s): when to use, ## constraints, do not use, not for, use when asked, single-purpose frontmatter description. |
| SRP-5 — Supporting sections stay within one workflow | PASS | No secondary action headings or broad customization heading cluster detected. This is a heading-based scope heuristic. |
| SRP-6 — Decomposition signal | PASS | Instruction has 117 lines; authoring guidance sets a 700-line soft limit. |


## `instructions/calculate-sla.agent.md`

**Final outcome: PASS**

Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.

| Rule | Result | Justification |
|---|---|---|
| SRP-1 — Valid instruction target | PASS | Target is a standalone .agent.md file under instructions/ (the main catalog is excluded). |
| SRP-2 — One primary intent | PASS | Primary-purpose label: 'Calculate SLA'; detected action(s): calculate. |
| SRP-3 — Name and purpose alignment | PASS | Matched filename-purpose words: calculate, sla; 2/2 meaningful filename words overlap (100%). |
| SRP-4 — Bounded applicability | PASS | Found scope marker(s): ## constraints, single-purpose frontmatter description. |
| SRP-5 — Supporting sections stay within one workflow | PASS | No secondary action headings or broad customization heading cluster detected. This is a heading-based scope heuristic. |
| SRP-6 — Decomposition signal | PASS | Instruction has 105 lines; authoring guidance sets a 700-line soft limit. |


## `instructions/calculate-sprint-metrics.agent.md`

**Final outcome: PASS**

Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.

| Rule | Result | Justification |
|---|---|---|
| SRP-1 — Valid instruction target | PASS | Target is a standalone .agent.md file under instructions/ (the main catalog is excluded). |
| SRP-2 — One primary intent | PASS | Primary-purpose label: 'Calculate Sprint Metrics'; detected action(s): calculate. |
| SRP-3 — Name and purpose alignment | PASS | Matched filename-purpose words: calculate, metrics, sprint; 3/3 meaningful filename words overlap (100%). |
| SRP-4 — Bounded applicability | PASS | Found scope marker(s): when to use, ## constraints, do not use, not for, use when asked, single-purpose frontmatter description. |
| SRP-5 — Supporting sections stay within one workflow | PASS | No secondary action headings or broad customization heading cluster detected. This is a heading-based scope heuristic. |
| SRP-6 — Decomposition signal | PASS | Instruction has 124 lines; authoring guidance sets a 700-line soft limit. |


## `instructions/create-status-report.agent.md`

**Final outcome: PASS**

Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.

| Rule | Result | Justification |
|---|---|---|
| SRP-1 — Valid instruction target | PASS | Target is a standalone .agent.md file under instructions/ (the main catalog is excluded). |
| SRP-2 — One primary intent | PASS | Primary-purpose label: 'Create Status Report'; detected action(s): create. |
| SRP-3 — Name and purpose alignment | PASS | Matched filename-purpose words: create, report, status; 3/3 meaningful filename words overlap (100%). |
| SRP-4 — Bounded applicability | PASS | Found scope marker(s): single-purpose frontmatter description. |
| SRP-5 — Supporting sections stay within one workflow | PASS | No secondary action headings or broad customization heading cluster detected. This is a heading-based scope heuristic. |
| SRP-6 — Decomposition signal | PASS | Instruction has 130 lines; authoring guidance sets a 700-line soft limit. |


## `instructions/create-training-module.agent.md`

**Final outcome: PASS**

Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.

| Rule | Result | Justification |
|---|---|---|
| SRP-1 — Valid instruction target | PASS | Target is a standalone .agent.md file under instructions/ (the main catalog is excluded). |
| SRP-2 — One primary intent | PASS | Primary-purpose label: 'create training module'; detected action(s): create. No H1 heading; filename used as the primary-purpose label. |
| SRP-3 — Name and purpose alignment | PASS | Matched filename-purpose words: create, module, training; 3/3 meaningful filename words overlap (100%). |
| SRP-4 — Bounded applicability | PASS | Found scope marker(s): when to use, when user asks. |
| SRP-5 — Supporting sections stay within one workflow | PASS | No secondary action headings or broad customization heading cluster detected. This is a heading-based scope heuristic. |
| SRP-6 — Decomposition signal | PASS | Instruction has 119 lines; authoring guidance sets a 700-line soft limit. |


## `instructions/creating-instructions.agent.md`

**Final outcome: FAIL**

Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.

| Rule | Result | Justification |
|---|---|---|
| SRP-1 — Valid instruction target | PASS | Target is a standalone .agent.md file under instructions/ (the main catalog is excluded). |
| SRP-2 — One primary intent | PASS | Primary-purpose label: 'creating instructions'; detected action(s): create. No H1 heading; filename used as the primary-purpose label. |
| SRP-3 — Name and purpose alignment | PASS | Matched filename-purpose words: create; 1/1 meaningful filename words overlap (100%). |
| SRP-4 — Bounded applicability | PASS | Found scope marker(s): when to use, if you are asked. |
| SRP-5 — Supporting sections stay within one workflow | FAIL | multiple customization primitive/platform headings: Claude Code, Cursor, VS Code, skills This is a heading-based scope heuristic. |
| SRP-6 — Decomposition signal | PASS | Instruction has 246 lines; authoring guidance sets a 700-line soft limit. |


## `instructions/retrieve-sprint-stats.agent.md`

**Final outcome: PASS**

Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.

| Rule | Result | Justification |
|---|---|---|
| SRP-1 — Valid instruction target | PASS | Target is a standalone .agent.md file under instructions/ (the main catalog is excluded). |
| SRP-2 — One primary intent | PASS | Primary-purpose label: 'Retrieve Sprint Stats'; detected action(s): retrieve. |
| SRP-3 — Name and purpose alignment | PASS | Matched filename-purpose words: retrieve, sprint, stats; 3/3 meaningful filename words overlap (100%). |
| SRP-4 — Bounded applicability | PASS | Found scope marker(s): when to use, ## constraints, do not use, use when asked, single-purpose frontmatter description. |
| SRP-5 — Supporting sections stay within one workflow | PASS | No secondary action headings or broad customization heading cluster detected. This is a heading-based scope heuristic. |
| SRP-6 — Decomposition signal | PASS | Instruction has 101 lines; authoring guidance sets a 700-line soft limit. |


## `instructions/validation-instructions.agent.md`

**Final outcome: PASS**

Static heuristic assessment; a human should review semantic scope, especially any failed heading-based signal.

| Rule | Result | Justification |
|---|---|---|
| SRP-1 — Valid instruction target | PASS | Target is a standalone .agent.md file under instructions/ (the main catalog is excluded). |
| SRP-2 — One primary intent | PASS | Primary-purpose label: 'validation instructions'; detected action(s): validate. No H1 heading; filename used as the primary-purpose label. |
| SRP-3 — Name and purpose alignment | PASS | Matched filename-purpose words: validate; 1/1 meaningful filename words overlap (100%). |
| SRP-4 — Bounded applicability | PASS | Found scope marker(s): when asked to. |
| SRP-5 — Supporting sections stay within one workflow | PASS | No secondary action headings or broad customization heading cluster detected. This is a heading-based scope heuristic. |
| SRP-6 — Decomposition signal | PASS | Instruction has 16 lines; authoring guidance sets a 700-line soft limit. |
