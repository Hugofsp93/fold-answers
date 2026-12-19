<img src="https://sorcerers.app/icon.png" alt="Sorcerer logo" width="48" align="right">

# fold-answers

<div align="left">

**Fold an answer away. Keep the question.**

<img src="assets/preview.gif" alt="fold-answers in Claude Code: a Collapse button on top of an answer folds it down to one line" width="760">

</div>

---

## What it does

Long sessions bury your questions under long answers. **fold-answers** puts a `▾ Collapse` button on top of every answer. Press it and the whole answer, tool calls included, folds down to a single `▸ Show answer` line in the same spot. Press that and it comes back.

- **The button stays put.** It sits on the answer's first line, so folding never makes the screen jump.
- **Shows the time.** The time each answer started sits beside the button, kept with the conversation.
- **Whole answers.** Text, tool calls and their results fold together.
- **Small.** One file, no dependencies.

## Install

Inside Claude Code:

```
/plugin marketplace add Hugofsp93/fold-answers
/plugin install fold-answers@fold-answers
```

Then start a new session.

## Timestamps

```
/fold-answers timestamps off
/fold-answers timestamps on
```

On by default. The choice is kept across sessions.

## Good to know

- Answers from before you installed it have no button or time. Everything after that keeps both, even when you reopen the conversation.
- The fold lives on screen only. Nothing is removed from the conversation or from Claude's context.

## Uninstall

```
/plugin uninstall fold-answers@fold-answers
```
