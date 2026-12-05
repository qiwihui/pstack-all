# Prints the Antigravity SessionStart output as injectSteps JSON.
# Only known role lines whose entries are valid Antigravity Model tiers
# (inherit, flash_lite, flash, pro) or pstack aliases (inherit-parent, auto)
# reach the output, rebuilt from checked values only.
{ sheet_add($0) }

END {
  body = off ? "" : text("session-start-agy.md")
  if (found) {
    n = sheet_roles(roles, panel)
    for (i = 1; i <= SHEET_N; i++) {
      k = sheet_key(SHEET[i])
      if (k != "") raw[k] = sheet_value(SHEET[i])
    }
    role_lines = ""
    ignored = ""
    for (i = 1; i <= n; i++) {
      label = roles[i]
      if (!(label in raw)) continue
      m = split(raw[label], E, ",")
      ok = m > 0
      rebuilt = ""
      for (j = 1; j <= m; j++) {
        e = sheet_model(sheet_trim(E[j]))
        if (!agy_model(e)) { ok = 0; break }
        rebuilt = rebuilt (j > 1 ? ", " : "") e
      }
      if (ok) role_lines = role_lines (role_lines == "" ? "" : "\n") label ": " rebuilt
      else ignored = ignored "\n" label
    }
    if (role_lines != "") body = paragraph(body, text("session-start-agy-sheet.md") "\n" role_lines)
    if (ignored != "") body = paragraph(body, text("session-start-agy-ignored.md") ignored)
  }
  if (body == "") {
    print "{}"
    exit
  }
  n = split(body, L, "\n")
  out = ""
  for (i = 1; i <= n; i++) out = out (i > 1 ? "\\n" : "") esc(L[i])
  print "{\"injectSteps\":[{\"systemMessage\":{\"systemMessage\":\"" out "\"}}]}"
}

function paragraph(body, s) {
  return body == "" ? s : body "\n\n" s
}

function agy_model(id) {
  return id == "inherit" || sheet_alias(id) || id == "flash_lite" || id == "flash" || id == "pro"
}

function text(name,    file, line, s, first) {
  file = ENVIRON["PSTACK_HOOKS"] "/" name
  s = ""
  first = 1
  while ((getline line < file) > 0) {
    s = s (first ? "" : "\n") line
    first = 0
  }
  close(file)
  return s
}
