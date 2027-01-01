# Reuse the installed PDF runtime without installing packages or changing PATH.
$ErrorActionPreference = 'Stop'
$entry = Join-Path $PSScriptRoot 'career-pdf/build.py'
$poppler = Get-Command pdftoppm -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
$candidates = @()
if ($poppler -and $poppler.Source -match 'CodexPrimaryRuntime') {
    $root = (Get-Item -LiteralPath $poppler.Source).Directory.Parent.Parent.Parent.Parent.FullName
    $candidates += Join-Path $root 'python/python.exe'
}
$candidates += (Get-Command python -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
foreach ($candidate in $candidates) {
    if (!$candidate -or !(Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
    & $candidate -c "from importlib.util import find_spec; raise SystemExit(not all(find_spec(p) for p in ['pypdf', 'reportlab']))"
    if ($LASTEXITCODE -eq 0) {
        & $candidate -X utf8 $entry
        if ($LASTEXITCODE -ne 0) { throw 'Portfolio PDF build failed.' }
        return
    }
}
throw 'Python with pypdf and reportlab is required.'
