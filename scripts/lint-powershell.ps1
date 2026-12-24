# Checks PowerShell files: syntax always, PSScriptAnalyzer when it is installed
# (always in CI). Called by scripts/lint-files.mjs.
param([Parameter(Mandatory, ValueFromRemainingArguments)][string[]]$Files)

$failed = $false
foreach ($file in $Files) {
    $errors = $null
    $null = [System.Management.Automation.Language.Parser]::ParseFile(
        (Resolve-Path -LiteralPath $file).ProviderPath, [ref]$null, [ref]$errors)
    foreach ($problem in $errors) {
        $failed = $true
        Write-Output "${file}:$($problem.Extent.StartLineNumber): $($problem.Message)"
    }
}

if (Get-Module -ListAvailable -Name PSScriptAnalyzer) {
    # The installers talk to a person in a terminal, so Write-Host is right there.
    $found = $Files | ForEach-Object {
        Invoke-ScriptAnalyzer -Path $_ -Severity Warning, Error -ExcludeRule PSAvoidUsingWriteHost
    }
    foreach ($problem in $found) {
        $failed = $true
        Write-Output "$($problem.ScriptName):$($problem.Line): $($problem.RuleName): $($problem.Message)"
    }
}
elseif ($env:CI) {
    Write-Output 'PSScriptAnalyzer is missing.'
    $failed = $true
}

if ($failed) { exit 1 }
