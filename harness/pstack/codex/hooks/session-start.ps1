param(
  [Parameter(Mandatory = $true, Position = 0)]
  [ValidateSet("codex", "copilot")]
  [string]$Runtime
)

$ErrorActionPreference = "Stop"
$HooksDir = Split-Path -Parent $MyInvocation.MyCommand.Path

if ($Runtime -eq "codex") {
  $CodexHome = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME ".codex" }
  $Sheet = Join-Path $CodexHome "pstack-models.md"
} else {
  $CopilotHome = if ($env:COPILOT_HOME) { $env:COPILOT_HOME } else { Join-Path $HOME ".copilot" }
  $Sheet = Join-Path $CopilotHome "pstack-models.md"
}

$Found = $false
$Lines = @()
if (Test-Path -LiteralPath $Sheet -PathType Leaf) {
  try {
    $Raw = Get-Content -LiteralPath $Sheet -Raw
    if ($null -ne $Raw) {
      $Lines = $Raw -split "\r?\n"
      $Found = $true
    }
  } catch {
    $Found = $false
  }
}

$HookOff = ($env:PSTACK_SESSION_HOOK -eq "off") -or ($Lines | Where-Object { $_ -match '^session hook:\s*off\s*$' })

if ($Runtime -eq "codex") {
  if ($HookOff) { exit 0 }
  Get-Content -LiteralPath (Join-Path $HooksDir "session-start-context.md") -Raw | Write-Output
  exit 0
}

$Roles = @(
  "feature, refactoring",
  "bug-fix",
  "perf-issue",
  "hillclimb",
  "judgment and prose",
  "arena runners",
  "arena cross-judge pool",
  "swarm workers",
  "interrogate reviewers"
)
$Panels = @("arena runners", "arena cross-judge pool", "interrogate reviewers")
$Efforts = @("low", "medium", "high", "xhigh", "max")

$Values = @{}
$AnyVendors = $false
foreach ($Line in $Lines) {
  if ($Line -match '^([^ \t#:][^:]*):(.*)$') {
    $Key = $Matches[1].Trim()
    $Val = $Matches[2].Trim()
    if ($Roles -contains $Key -or $Key -eq "default effort") {
      $Values[$Key] = $Val
    } elseif ($Key -eq "panel vendors" -and $Val -eq "any") {
      $AnyVendors = $true
    }
  }
}

$ProblemsList = @()
if (-not $Found) {
  $ProblemsList += "no sheet"
} else {
  foreach ($Role in $Roles) {
    if (-not $Values.ContainsKey($Role)) {
      $ProblemsList += "missing role ``$Role``"
    }
  }
  if ($Values.ContainsKey("default effort")) {
    $De = $Values["default effort"]
    if ($De -ne "session" -and ($Efforts -notcontains $De)) {
      $ProblemsList += "default effort is not session or a level"
    }
  }
  foreach ($Role in $Roles) {
    if (-not $Values.ContainsKey($Role)) { continue }
    $Entries = $Values[$Role] -split ","
    if ($Entries.Count -eq 0) {
      $ProblemsList += "no model in ``$Role``"
      continue
    }
    $Vendors = @{}
    $HasReal = $false
    foreach ($RawEntry in $Entries) {
      $Entry = $RawEntry.Trim()
      if ($Entry -match '^(.+?)[ \t]+@([a-z]+)$' -and ($Efforts -contains $Matches[2])) {
        $Entry = $Matches[1]
      }
      if ([string]::IsNullOrEmpty($Entry)) {
        $ProblemsList += "an empty entry in ``$Role``"
        continue
      }
      if ($Entry -eq "inherit-parent" -or $Entry -eq "auto") { continue }
      if ($Entry -notmatch '^[a-z0-9][a-z0-9.-]*$') {
        $ProblemsList += "``$Role`` has an entry that is not a model ID"
        continue
      }
      $HasReal = $true
      $Vendor = ($Entry -split "-", 2)[0]
      $Vendors[$Vendor] = $true
    }
    if (($Panels -contains $Role) -and $HasReal -and $Vendors.Count -lt 2 -and (-not $AnyVendors)) {
      $VendorList = ($Vendors.Keys | Sort-Object) -join ", "
      $ProblemsList += "``$Role`` has models from one vendor ($VendorList)"
    }
  }
}

$Problems = $ProblemsList -join "; "
$Saved = ""
if ([string]::IsNullOrEmpty($Problems)) {
  $SheetHeader = (Get-Content -LiteralPath (Join-Path $HooksDir "session-start-copilot-sheet.md") -Raw).TrimEnd("`r", "`n")
  $SavedLines = @($SheetHeader, "")
  foreach ($Role in $Roles) {
    $SavedLines += "$Role`: $($Values[$Role])"
  }
  if ($Values.ContainsKey("default effort")) {
    $SavedLines += "default effort: $($Values['default effort'])"
  }
  $Saved = $SavedLines -join "`n"
}

if ($HookOff) {
  if (-not [string]::IsNullOrEmpty($Problems)) { exit 0 }
  $Body = $Saved
} else {
  $Notes = (Get-Content -LiteralPath (Join-Path $HooksDir "session-start-copilot.md") -Raw).TrimEnd("`r", "`n")
  if ([string]::IsNullOrEmpty($Problems)) {
    $Notes = "$Notes`n`n$Saved"
  } else {
    if ($Found) {
      $Notes = "$Notes`n`nsheet invalid: $Problems"
    }
    $SetupNote = (Get-Content -LiteralPath (Join-Path $HooksDir "session-start-copilot-setup.md") -Raw).TrimEnd("`r", "`n")
    $Notes = "$Notes`n`n$SetupNote"
  }
  $Context = (Get-Content -LiteralPath (Join-Path $HooksDir "session-start-context.md") -Raw).TrimEnd("`r", "`n")
  $CloseTag = "</EXTREMELY_IMPORTANT>"
  if ($Context.Contains($CloseTag)) {
    $Idx = $Context.IndexOf($CloseTag)
    $Body = $Context.Substring(0, $Idx) + "`n" + $Notes + "`n" + $Context.Substring($Idx)
  } else {
    $Body = "$Context`n$Notes"
  }
}

@{ additionalContext = $Body } | ConvertTo-Json -Compress | Write-Output
