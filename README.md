# Nookling AI Community

Nookling AI is a local-first Windows desktop companion. Your avatar follows your cursor, reacts to you, speaks and can answer using an AI provider you choose.

**Community is free forever.** No account or activation key is needed. It includes Cobalt, Sunny, Poppy and Daisy, four local voice presets, lip sync, adaptive graphics, keyboard shortcuts, accessibility and local settings backup.

## Download and use

1. Download the latest Community ZIP from [GitHub Releases](https://github.com/11nawid/nookling-ai/releases).
2. Compare the ZIP's SHA-256 hash with the published checksum: `Get-FileHash .\Nookling-AI-Community-v0.1.0-beta.1-win-x64.zip -Algorithm SHA256`.
3. Extract the ZIP to a normal folder. Keep the included files together, then open `Nookling AI Community.exe`. Windows 11 with WebView2 Runtime is the tested platform.
4. Right-click the avatar to change characters, expressions, size or settings. Use Settings > Custom AI to connect your preferred provider.

Optional: install Python 3.12 and run the included voice setup script from the extracted folder. Read the script before running it. It downloads the open Kokoro voice engine and its dependencies; an internet connection and disk space are required. If PowerShell blocks the script, after verifying the download, launch PowerShell in the extracted folder and use the following command. The policy change applies only to that PowerShell process:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\Install-Voices.ps1"
```

The beta EXE is unsigned, so Windows may show a warning. Only download from this repository and verify the checksum. Clean-machine compatibility and publisher code signing are still pending.

## Build from source

See [Contributing](CONTRIBUTING.md) for Windows build prerequisites and [Character development](docs/CHARACTERS.md) for artwork and animation.

```powershell
npm ci
npm run desktop
npm run lint
npm test
npm run build:community
```

The executable and voice setup files are written to `releases/community/`. The browser preview is intended for visual development; native settings and timed local voice need the Windows app.

## Privacy and security

Community does not contact a Nookling activation server. Custom AI requests go to the provider you configure. API keys are protected using Windows DPAPI for your Windows account. Paid assets, the paid license verifier and the private AI engine are not part of this source or release. See [Security](SECURITY.md).

## License

Apache-2.0 for the Community project; see [LICENSE](LICENSE), [third-party notices](THIRD_PARTY_NOTICES.md) and [dependency license inventory](THIRD_PARTY_LICENSES.txt). Do not upload secrets, private assets or recordings you cannot redistribute.
