<#
.SYNOPSIS
  Installs skills from github.com/flotoz/Skills into one or more agents (Windows).

.DESCRIPTION
  With no option, installs every skill into ~/.agents/skills (Codex and the
  agents reading .agents), plus ~/.claude/skills when Claude Code is detected
  (~/.claude or `claude` on PATH). Every parameter is an advanced option.

.PARAMETER Agent
  auto (default), agents, claude, codex, cursor or all. agents and codex both
  mean .agents/skills; all = agents, claude and cursor.

.EXAMPLE
  irm https://raw.githubusercontent.com/flotoz/Skills/main/install.ps1 | iex

.EXAMPLE
  & ([scriptblock]::Create((irm https://raw.githubusercontent.com/flotoz/Skills/main/install.ps1))) -Skill coach-my-finances -Agent claude

.EXAMPLE
  & ([scriptblock]::Create((irm https://raw.githubusercontent.com/flotoz/Skills/main/install.ps1))) -Plugin finary-coach

.EXAMPLE
  .\install.ps1 -List
#>
param(
  [string[]]$Skill = @(),
  [string[]]$Plugin = @(),
  [ValidateSet('auto', 'agents', 'claude', 'codex', 'cursor', 'all')]
  [string[]]$Agent = @('auto'),
  [switch]$Project,
  [string]$Ref = 'main',
  [switch]$List
)

$ErrorActionPreference = 'Stop'
$Repo = 'flotoz/Skills'

# Use the local checkout when run from inside the repository, otherwise download it.
$tmp = $null
if ($PSScriptRoot -and (Test-Path (Join-Path $PSScriptRoot '.claude-plugin/marketplace.json'))) {
  $src = $PSScriptRoot
} else {
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ("flotoz-skills-" + [guid]::NewGuid())
  New-Item -ItemType Directory -Path $tmp | Out-Null
  Write-Output "Downloading $Repo@$Ref..."
  $zip = Join-Path $tmp 'repo.zip'
  Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/$Repo/archive/$Ref.zip" -OutFile $zip
  Expand-Archive -Path $zip -DestinationPath $tmp
  $src = (Get-ChildItem -Path $tmp -Directory | Where-Object Name -like 'Skills-*' | Select-Object -First 1).FullName
}

try {
  # Every directory holding a SKILL.md under skills/ or plugins/*/skills/ is a skill.
  $skillDirs = @(
    @(
      (Join-Path $src 'skills/*/SKILL.md'),
      (Join-Path $src 'plugins/*/skills/*/SKILL.md')
    ) | ForEach-Object { Get-Item -Path $_ -ErrorAction SilentlyContinue } |
    ForEach-Object { $_.Directory } | Sort-Object Name
  )

  if ($skillDirs.Count -eq 0) { throw "No skills found in $src." }

  # -Skill and -Plugin narrow the selection, for -List as for installing.
  $skillDirs = @($skillDirs | Where-Object {
    ($Skill.Count -eq 0 -or $Skill -contains $_.Name) -and
    ($Plugin.Count -eq 0 -or $Plugin -contains $_.Parent.Parent.Name)
  })

  if ($List) {
    Write-Output 'Available skills (plugin/skill):'
    $skillDirs | ForEach-Object { Write-Output "  - $($_.Parent.Parent.Name)/$($_.Name)" }
    return
  }

  # Claude Code reads only .claude/skills, so auto adds it when Claude Code is here.
  $claudeDetected = (Test-Path (Join-Path $HOME '.claude')) -or [bool](Get-Command claude -ErrorAction SilentlyContinue)
  $Agent = @($Agent | ForEach-Object {
    switch ($_) {
      'auto' { 'agents'; if ($claudeDetected) { 'claude' } }
      'all' { 'agents', 'claude', 'cursor' }
      default { $_ }
    }
  })

  function Get-TargetDir([string]$name, [bool]$inProject) {
    if ($inProject) {
      switch ($name) { 'claude' { '.claude/skills' } default { '.agents/skills' } }
    } else {
      switch ($name) {
        'claude' { Join-Path $HOME '.claude/skills' }
        { $_ -in 'agents', 'codex' } { Join-Path $HOME '.agents/skills' }
        'cursor' { Join-Path $HOME '.cursor/skills' }
      }
    }
  }

  # agents and codex share a folder: copy there once.
  $targets = @($Agent | ForEach-Object { Get-TargetDir $_ $Project } | Select-Object -Unique)

  $installed = 0
  foreach ($dir in $skillDirs) {
    $pluginDir = $dir.Parent.Parent
    foreach ($target in $targets) {
      $dest = Join-Path $target $dir.Name
      New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
      if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
      Copy-Item -Recurse -Path $dir.FullName -Destination $dest
      # Each installed skill carries its plugin license.
      $license = Join-Path $pluginDir.FullName 'LICENSE'
      if (Test-Path $license) { Copy-Item $license (Join-Path $dest 'LICENSE.txt') }
      Write-Output "OK  $($dir.Name) -> $dest"
    }
    $installed++

    # Skills shipped in a plugin may need the plugin's MCP servers.
    $mcpFile = Join-Path $pluginDir.FullName '.mcp.json'
    if (Test-Path $mcpFile) {
      Write-Output "    $($dir.Name) needs these MCP servers (add them to your agent, then authenticate):"
      Get-Content $mcpFile | ForEach-Object { Write-Output "      $_" }
    }
  }

  if ($installed -eq 0) { throw "No skill matches $(@($Skill + $Plugin) -join ', '). Run with -List." }
  Write-Output "Installed $installed skill(s). Restart your agent to load them."
} finally {
  if ($tmp) { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }
}
