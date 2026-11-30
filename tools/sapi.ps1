param([Parameter(Mandatory=$true)][string]$ListPath)

Add-Type -AssemblyName System.Speech

$json = [System.IO.File]::ReadAllText($ListPath, [System.Text.Encoding]::UTF8)
$items = $json | ConvertFrom-Json

$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice = $synth.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq 'fr-FR' } | Select-Object -First 1
if ($voice) { $synth.SelectVoice($voice.VoiceInfo.Name) }
$synth.Rate = -1
$synth.Volume = 100

foreach ($item in $items) {
  $synth.SetOutputToWaveFile($item.wav)
  $synth.Speak($item.say)
  $synth.SetOutputToNull()
}

$synth.Dispose()
Write-Output "sapi ok $($items.Count)"
