---
name: Unbounded research stalled a workflow
description: An open-ended web-research agent held a barrier for three hours while the deliverable waited behind it
type: feedback
---

**Event (2026-11-13, terriest's first requirements draft).** A workflow ran
three researchers in parallel, behind a barrier, before three drafting
agents. The two that read local sibling repos finished in eleven minutes.
The third, given seven web topics, no search budget and the session's top
effort, was still searching three hours later. The user asked twice where
the draft was. The workflow was stopped, the draft written directly from the
two finished reports in about twenty minutes, and a review from local files
only took another 23.

**Hypothesis.** A fan-out is as slow as its least-bounded agent, and
open-ended web research has no natural end. The barrier made the whole
deliverable wait on it, and the estimate given to the user ("another hour or
more") was a guess with nothing to check it against.

**Test.** Next time a workflow has a web stage: give it a budget (topics,
searches or sources) and a lower effort tier, keep it out of the path the
deliverable waits on (pipeline, or fold its findings in afterwards), and
check the agents' transcript timestamps before giving the user an estimate.
