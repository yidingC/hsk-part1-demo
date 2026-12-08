param([string]$Clip = '*')

$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    $clips = node --input-type=module -e 'globalThis.window = {}; await import("./content.js"); console.log(JSON.stringify(window.HskPartOne.voice));' | ConvertFrom-Json -AsHashtable
    if (!$clips) { throw 'No lesson audio script found.' }
    $folder = New-Item -Path (Join-Path $PSScriptRoot 'assets\voice') -ItemType Directory -Force
    $speaker = New-Object -ComObject SAPI.SpVoice
    $voices = $speaker.GetVoices()
    $primary = $voices | Where-Object { $_.GetDescription() -like '*Huihui*' } | Select-Object -First 1
    if (!$primary) { throw 'The Windows Microsoft Huihui voice is required.' }
    $alternate = $voices | Where-Object { $_.GetDescription() -like '*Kangkang*' } | Select-Object -First 1
    foreach ($item in ($clips.GetEnumerator() | Where-Object { $_.Key -like $Clip })) {
        for ($i = 0; $i -lt $item.Value.Count; $i++) {
            $line = $item.Value[$i]
            $speaker.Voice = if ($line.Count -gt 2 -and $line[2] -eq '刘明' -and $alternate) { $alternate } else { $primary }
            # A lower rate also distinguishes Liu Ming when only one Mandarin voice is available.
            $speaker.Rate = if ($line.Count -gt 2 -and $line[2] -eq '刘明') { -2 } else { -1 }
            $stream = New-Object -ComObject SAPI.SpFileStream
            $stream.Format.Type = 18
            $stream.Open((Join-Path $folder.FullName "$($item.Key)-$i.wav"), 3)
            try {
                $speaker.AudioOutputStream = $stream
                [void]$speaker.Speak($line[0])
            } finally { $stream.Close() }
        }
    }
} finally { Pop-Location }
