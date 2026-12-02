---
name: token-saving
description: Use to compress context: targeted reads, diff-first output, grep before cat, and no repeated code blocks in chat.
---

# Token Saving
## Trigger
Every turn, especially large repos or long files.

## Rules
- `code_search` for a symbol, then `read_files` with offset/limit around the match. Never dump a 1000-line file.
- Batch independent reads in one tool call.
- Output diffs or file paths + intent, not full file bodies.
- No restating the plan, no summarizing tool output back to the user verbatim.
- Reuse already-loaded context; do not re-read a file read earlier in the turn unless it changed.
