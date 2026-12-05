# Prints the GitHub Copilot SessionStart output as additionalContext JSON.
# When off=1, prints only validated role lines (or exits silently when invalid/missing).
{ sheet_add($0) }

END {
  n = sheet_roles(roles, panel)
  problems = found ? sheet_problems() : "no sheet"
  if (problems == "") {
    saved = text("session-start-copilot-sheet.md") "\n"
    for (i = 1; i <= n; i++) saved = saved "\n" roles[i] ": " VALUE[roles[i]]
    if ("default effort" in VALUE) saved = saved "\ndefault effort: " VALUE["default effort"]
  }
  if (off) {
    if (problems != "") exit
    body = saved
  } else {
    notes = text("session-start-copilot.md")
    if (problems == "") notes = notes "\n\n" saved
    else {
      if (found) notes = notes "\n\nsheet invalid: " problems
      notes = notes "\n\n" text("session-start-copilot-setup.md")
    }
    body = text("session-start-context.md")
    close_tag = "</EXTREMELY_IMPORTANT>"
    i = index(body, close_tag)
    if (i) body = substr(body, 1, i - 1) "\n" notes "\n" substr(body, i)
    else body = body "\n" notes
  }
  n = split(body, L, "\n")
  out = ""
  for (i = 1; i <= n; i++) out = out (i > 1 ? "\\n" : "") esc(L[i])
  print "{\"additionalContext\":\"" out "\"}"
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
