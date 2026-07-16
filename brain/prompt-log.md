# Gargantis — permission prompt log

Mechanical backstop for the load-bearing rule *"a recurring permission prompt
is the worst failure"*. The `PermissionRequest` hook in `.claude/settings.json`
appends one line here **every** time a permission dialog is shown — so a prompt
is captured even when recall fails or a `/loop` run is unattended. Adapted from
the sibling `gyrealm` repo's proven hook (the strongest transferable pattern
across the `~/git` repos); see `LEARNINGS.md` 2026-05-17.

This is the operational queue the **Post-prompt protocol** drains: for each
`pending` line, root-cause the *class*, add the exact `.claude/settings.json`
allowlist entry that ends it, then mark the line resolved (replace `pending`
with the rule, or delete the line). An empty/all-resolved log is the goal.

Format (auto-appended): `- <date> | <tool>(<target>) | fix:<rule> | pending`

---
- 2026-07-16 | AskUserQuestion(?) | fix:hook matcher — AskUserQuestion is a deliberate question, not a permission gap; PermissionRequest hook now filters it out | resolved
