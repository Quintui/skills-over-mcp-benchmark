#!/bin/bash
# Runs a command without any CLAUDE*/ANTHROPIC* variables inherited from a parent agent session,
# so the child Claude Code behaves like one started from a plain terminal.
for v in $(env | grep -E '^(CLAUDE|ANTHROPIC)' | cut -d= -f1); do unset "$v"; done
exec "$@"
