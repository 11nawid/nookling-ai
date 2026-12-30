# Test the Nookling app

Use a Windows 11 x64 machine. The native app has a different profile for each edition. Do not test using real credentials or customer license codes unless you explicitly authorize the test.

## Automated checks

- `npm run lint` and `npm test`: TypeScript, avatar animation, lip-sync, phrase streaming, preferences, graphics and shortcuts.
- `cargo test --manifest-path src-tauri/Cargo.toml`: native permissions, custom provider formats, encrypted credentials and speech permissions.
- `npm run prepare:runtime`: prepare the portable voice/llama/ChatGPT runtime on a build machine (Python is required for building only).
- `npm run installer:community`: create one Windows x64 setup EXE in `releases/installers`.
- `Nookling AI Community Setup.exe --verify`: verify the installer file table and payload boundaries without installing anything.
- `Nookling AI Community Setup.exe --extract-only C:\Temp\NooklingTest`: extract to a new empty directory for test runs, without launching the app. This does not overwrite existing files.
- `node scripts/check-onboarding.mjs community "C:\Temp\NooklingTest\Nookling AI Community.exe"`: isolated onboarding and native connector checks. Set `NOOKLING_TEST_LOCAL=1` to additionally require a real local Qwen response. The model and matching projector are discovered in Downloads or configured via Setup.

## Release acceptance checklist

- [ ] First launch and reopening Setup: choice, local model test, API key, own server, ChatGPT account sign-in, and setup completion persisted.
- [ ] Online provider: real request with your authorized key, cancellation, invalid key, rate limits, network interruption. Keys never appear in chat or logs.
- [ ] Local Qwen: correct GGUF model responds, missing files give a useful error, no network request for local mode.
- [ ] ChatGPT: official connector starts, browser sign-in completes, a real text reply returns, cancel and expired sign-in handled.
- [ ] Every available avatar: switch, pointer tracking, expressions, speech in the matching voice, lip sync and stopping mid-speech. No silent system speech substitution.
- [ ] Settings: shortcuts, graphics, accessibility, bubble duration, backup/restore and local data removal.
- [ ] Community: 4 characters and 4 voices; paid features cannot be unlocked.
- [ ] Private edition maintainers: verify signed license, preview permissions, premium characters and all voices on separate profiles.
- [ ] Clean Windows machine: only one downloaded setup EXE, no Python installation; test WebView2 availability, runtime, restart and upgrade. Verify code signing and third-party license obligations before public binary distribution.
