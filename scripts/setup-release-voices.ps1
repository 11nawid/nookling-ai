$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$edition=(Get-Content (Join-Path $PSScriptRoot 'edition.txt') -Raw).Trim()
if($edition -notin @('community')){throw 'Invalid edition'}
$runtime=Join-Path $PSScriptRoot '.voice-runtime'
$models=Join-Path $runtime 'kokoro'
New-Item -ItemType Directory -Force $models | Out-Null
$base='https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1'
$model=Join-Path $models 'kokoro-v1.0.onnx'
if(!(Test-Path $model)){curl.exe -L --fail --retry 2 -o "$model.part" "$base/kokoro-v1.0.onnx";if($LASTEXITCODE -ne 0){throw 'Model download failed'};Move-Item "$model.part" $model -Force}
$all=Join-Path $env:TEMP ('nookling-voices-'+[guid]::NewGuid()+'.bin')
try {
 curl.exe -L --fail --retry 2 -o $all "$base/voices-v1.0.bin"
 if($LASTEXITCODE -ne 0){throw 'Voices download failed'}
 $python=Join-Path $runtime 'venv/Scripts/python.exe'
 if(!(Test-Path $python)){python -m venv (Join-Path $runtime 'venv');if($LASTEXITCODE -ne 0){throw 'Install Python 3.12 and try again'}}
 & $python -m pip install kokoro-onnx==0.6.1
 if($LASTEXITCODE -ne 0){throw 'Voice install failed'}
 & $python -c "import numpy as np,sys; data=np.load(sys.argv[1],allow_pickle=False); keys=['af_heart','af_bella','af_sky','af_nova']; f=open(sys.argv[2],'wb'); np.savez(f,**{k:data[k] for k in keys}); f.close()" $all (Join-Path $models 'voices-avatar.bin') $edition
 if($LASTEXITCODE -ne 0){throw 'Voice pack preparation failed'}
 Copy-Item (Join-Path $PSScriptRoot 'voice-worker.py') (Join-Path $runtime 'voice-worker.py') -Force
 Write-Output "Voice pack ready for $edition"
} finally{if(Test-Path $all){Remove-Item -LiteralPath $all}}
