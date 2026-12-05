#!/bin/sh
set -eu

runtime="${1:-}"
HOOKS_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
reader="$HOOKS_DIR/read-sheet.sh"

case "$runtime" in
  agy)
    sheet="$HOME/.gemini/config/pstack-models.md"
    if [ ! -f "$sheet" ] && [ -f "$HOME/.gemini/config/rules/pstack-models.md" ]; then
      sheet="$HOME/.gemini/config/rules/pstack-models.md"
    fi
    ;;
  claude)
    config_dir="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
    sheet="$config_dir/pstack-models.md"
    if [ -f "$config_dir/rules/pstack-models.md" ]; then
      sheet="$config_dir/rules/pstack-models.md"
    fi
    if [ -n "${CLAUDE_PROJECT_DIR:-}" ]; then
      root=$(git -C "$CLAUDE_PROJECT_DIR" rev-parse --show-toplevel 2>/dev/null) || root="$CLAUDE_PROJECT_DIR"
      if [ -f "$root/.claude/pstack-models.md" ]; then
        sheet="$root/.claude/pstack-models.md"
      fi
    fi
    ;;
  codex)
    sheet="${CODEX_HOME:-$HOME/.codex}/pstack-models.md"
    ;;
  copilot)
    sheet="${COPILOT_HOME:-$HOME/.copilot}/pstack-models.md"
    ;;
  *)
    echo "session-start.sh: unknown runtime '${runtime}' (expected agy, claude, codex, or copilot)" >&2
    exit 2
    ;;
esac

found=0
normalized=""
if [ -f "$sheet" ] && [ -r "$sheet" ] && normalized=$(sh "$reader" "$sheet"); then
  found=1
fi

off=0
if [ "${PSTACK_SESSION_HOOK:-}" = "off" ] || printf '%s\n' "$normalized" | grep -Eq '^session hook:[[:space:]]*off[[:space:]]*$'; then
  case "$runtime" in
    agy | copilot) off=1 ;;
    *) exit 0 ;;
  esac
fi

if [ "$runtime" = "agy" ]; then
  printf '%s\n' "$normalized" | PSTACK_HOOKS="$HOOKS_DIR" LC_ALL=C awk -v found="$found" -v off="$off" \
    -f "$HOOKS_DIR/json.awk" \
    -f "$HOOKS_DIR/sheet.awk" \
    -f "$HOOKS_DIR/agy-context.awk"
  exit 0
fi

if [ "$runtime" = "copilot" ]; then
  printf '%s\n' "$normalized" | PSTACK_HOOKS="$HOOKS_DIR" LC_ALL=C awk -v found="$found" -v off="$off" \
    -f "$HOOKS_DIR/json.awk" \
    -f "$HOOKS_DIR/sheet.awk" \
    -f "$HOOKS_DIR/copilot-context.awk"
  exit 0
fi

cat "$HOOKS_DIR/session-start-context.md"
