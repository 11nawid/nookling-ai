param([ValidateSet('community')][string]$Edition='community')
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'
$root=Split-Path $PSScriptRoot -Parent; Set-Location $root
$cache=Join-Path $root '.build-cache'; New-Item -ItemType Directory -Force $cache | Out-Null
$voice=Join-Path $root '.voice-runtime'; $modelDir=Join-Path $voice 'kokoro'; New-Item -ItemType Directory -Force $modelDir | Out-Null
$base='https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1'
foreach($file in @('kokoro-v1.0.onnx','voices-v1.0.bin')){ $dest=Join-Path $modelDir $file; if(!(Test-Path $dest)){curl.exe -L --fail --retry 2 -o "$dest.part" "$base/$file";if($LASTEXITCODE){throw 'Voice model download failed'};Move-Item -LiteralPath "$dest.part" -Destination $dest -Force} }
$python=Join-Path $voice 'venv/Scripts/python.exe'; if(!(Test-Path $python)){python -m venv (Join-Path $voice 'venv');if($LASTEXITCODE){throw 'Python 3.12 required to build the runtime'}}
& $python -m pip install kokoro-onnx==0.6.1 pyinstaller==6.22.3; if($LASTEXITCODE){throw 'Voice dependency setup failed'}
$packs=@('community')
foreach($pack in $packs){
 $dir=Join-Path $cache "voice-pack-$pack"; New-Item -ItemType Directory -Force $dir,(Join-Path $dir 'kokoro') | Out-Null
 $source=Join-Path $dir 'voice-worker.py'; if($pack -eq 'community') {node --input-type=module -e "import fs from 'node:fs';import {communityWorker} from './scripts/release-voice-files.mjs';fs.writeFileSync(process.argv[1],communityWorker(fs.readFileSync('scripts/voice-worker.py','utf8')))" $source} else{Copy-Item scripts/voice-worker.py $source -Force}
 & $python -c "import numpy as np,sys; data=np.load(sys.argv[1],allow_pickle=False); keys=['af_heart','af_bella','af_sky','af_nova']; f=open(sys.argv[2],'wb'); np.savez(f,**{k:data[k] for k in keys}); f.close()" (Join-Path $modelDir 'voices-v1.0.bin') (Join-Path $dir 'kokoro/voices-avatar.bin') $pack
 if($LASTEXITCODE){throw 'Voice pack preparation failed'}
 Copy-Item (Join-Path $modelDir 'kokoro-v1.0.onnx') (Join-Path $dir 'kokoro/kokoro-v1.0.onnx') -Force
 & $python -m PyInstaller --noconfirm --onedir --name voice-worker --distpath $dir --workpath (Join-Path $dir 'build') --specpath $dir --collect-all kokoro_onnx --collect-all phonemizer --collect-all espeakng_loader --copy-metadata kokoro-onnx --copy-metadata phonemizer --exclude-module torch --exclude-module tensorflow --exclude-module matplotlib --exclude-module scipy --exclude-module pandas $source
 if($LASTEXITCODE){throw 'Voice runtime freeze failed'}
}
$tag='b13833';$assetName="llama-$tag-bin-win-cpu-x64.zip";$info=Invoke-RestMethod "https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/$tag";$asset=$info.assets | Where-Object name -eq $assetName; if(!$asset -or !$asset.digest){throw 'Pinned llama release checksum not available'}
$zip=Join-Path $cache 'llama.zip'; if(!(Test-Path $zip)){curl.exe -L --fail --retry 2 -o $zip $asset.browser_download_url;if($LASTEXITCODE){throw 'llama download failed'}}
if((Get-FileHash $zip -Algorithm SHA256).Hash.ToLower() -ne $asset.digest.Replace('sha256:','')){throw 'llama checksum mismatch'}
Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $cache 'llama') -Force
$archive=Join-Path $cache 'openai-codex-0.178.0-win32-x64.tgz'; if(!(Test-Path $archive)){npm pack @openai/codex@0.178.0-win32-x64 --pack-destination $cache --registry=https://registry.npmjs.org;if($LASTEXITCODE){throw 'Connector download failed'}}
$sha=[Convert]::ToBase64String([Convert]::FromHexString((Get-FileHash $archive -Algorithm SHA512).Hash));if($sha -ne '/U9I4O4fMDw6NHxvFhgtWnE0LVnQHIOz/dE8ktVFCH/K6dE/3AeDTa2/02KJ9/Itle7zxIyTjYepypJJmLnzAg=='){throw 'Connector checksum mismatch'}
New-Item -ItemType Directory -Force (Join-Path $cache 'codex') | Out-Null; tar -xzf $archive -C (Join-Path $cache 'codex') --strip-components 3 package/vendor/x86_64-pc-windows-msvc/bin/codex.exe package/vendor/x86_64-pc-windows-msvc/bin/codex-code-mode-host.exe
if($LASTEXITCODE){throw 'Connector extraction failed'}
Write-Output 'Bundled runtime assets ready.'
