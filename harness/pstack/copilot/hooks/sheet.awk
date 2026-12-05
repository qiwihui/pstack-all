# POSIX awk pstack model sheet parser and validator. Run under LC_ALL=C.
# Covers upstream pstack's 9 roles and ignores unknown keys (such as YAML frontmatter).

function sheet_roles(roles, panel,    n) {
  split("", roles)
  split("", panel)
  n = 0
  roles[++n] = "feature, refactoring"
  roles[++n] = "bug-fix"
  roles[++n] = "perf-issue"
  roles[++n] = "hillclimb"
  roles[++n] = "judgment and prose"
  roles[++n] = "arena runners"
  roles[++n] = "arena cross-judge pool"
  roles[++n] = "swarm workers"
  roles[++n] = "interrogate reviewers"
  panel["arena runners"] = 1
  panel["arena cross-judge pool"] = 1
  panel["interrogate reviewers"] = 1
  SHEET_EFFORT["low"] = 1
  SHEET_EFFORT["medium"] = 1
  SHEET_EFFORT["high"] = 1
  SHEET_EFFORT["xhigh"] = 1
  SHEET_EFFORT["max"] = 1
  return n
}

function sheet_add(line) {
  SHEET[++SHEET_N] = line
}

function sheet_trim(s) {
  sub(/^[ \t]+/, "", s)
  sub(/[ \t]+$/, "", s)
  return s
}

function sheet_model(e,    level) {
  if (match(e, /[ \t]+@[a-z]+$/)) {
    level = substr(e, RSTART)
    sub(/^[ \t]+@/, "", level)
    if (level in SHEET_EFFORT) e = substr(e, 1, RSTART - 1)
  }
  return e
}

function sheet_alias(id) {
  return id == "inherit-parent" || id == "auto"
}

function sheet_vendor(id) {
  sub(/-.*/, "", id)
  return id
}

function sheet_key(line) {
  return line ~ /^[^ \t#]/ && index(line, ":") ? sheet_trim(substr(line, 1, index(line, ":") - 1)) : ""
}

function sheet_value(line) {
  return sheet_trim(substr(line, index(line, ":") + 1))
}

function sheet_problems(    roles, panel, n, want, any, i, label, out, E, m, j, e, V, nv, vl, real, bad) {
  n = sheet_roles(roles, panel)
  split("", want)
  for (i = 1; i <= n; i++) want[roles[i]] = 1
  split("", VALUE)
  split("", SHEET_OK)
  split("", SHEET_MODELS)
  MODEL_LIST = ""
  MODEL_ALIASES = 0
  any = 0
  for (i = 1; i <= SHEET_N; i++) {
    label = sheet_key(SHEET[i])
    if (label in want || label == "default effort") VALUE[label] = sheet_value(SHEET[i])
    else if (label == "panel vendors" && sheet_value(SHEET[i]) == "any") any = 1
  }
  out = ""
  for (i = 1; i <= n; i++) if (!(roles[i] in VALUE)) out = out "; missing role `" roles[i] "`"
  SHEET_EFFORT_OK = ("default effort" in VALUE) && (VALUE["default effort"] == "session" || (VALUE["default effort"] in SHEET_EFFORT))
  if (("default effort" in VALUE) && !SHEET_EFFORT_OK) out = out "; default effort is not session or a level"
  for (i = 1; i <= n; i++) {
    label = roles[i]
    if (!(label in VALUE)) continue
    m = split(VALUE[label], E, ",")
    if (m == 0) out = out "; no model in `" label "`"
    split("", V)
    nv = 0
    vl = ""
    real = 0
    bad = m == 0
    for (j = 1; j <= m; j++) {
      e = sheet_model(sheet_trim(E[j]))
      if (e == "") { out = out "; an empty entry in `" label "`"; bad = 1; continue }
      if (sheet_alias(e)) { MODEL_ALIASES = 1; SHEET_MODELS[e] = 1; continue }
      if (e !~ /^[a-z0-9][a-z0-9.-]*$/) { out = out "; `" label "` has an entry that is not a model ID"; bad = 1; continue }
      if (!(e in SHEET_MODELS)) MODEL_LIST = MODEL_LIST (MODEL_LIST == "" ? "" : ", ") "`" e "`"
      SHEET_MODELS[e] = 1
      real = 1
      if (!(sheet_vendor(e) in V)) {
        V[sheet_vendor(e)] = 1
        nv++
        vl = vl (vl == "" ? "" : ", ") sheet_vendor(e)
      }
    }
    SHEET_OK[label] = !bad
    if ((label in panel) && real && nv < 2 && !any) out = out "; `" label "` has models from one vendor (" vl ")"
  }
  return substr(out, 3)
}
