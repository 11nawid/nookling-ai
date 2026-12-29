# Contributing to Nookling AI

Welcome! Nookling AI is a local-first Windows desktop companion. You can help with character art, animation, speech, accessibility, performance, documentation, or tests. You do not need a paid account, admin key, Cloudflare account, or access to our private files to work on Community.

## Start working

1. Install Node.js (current LTS supported by the project), Git, Rust (stable, Windows MSVC toolchain), Visual Studio C++ Build Tools, and WebView2 Runtime. Follow Tauri's Windows prerequisites if a build reports missing tools.
2. Clone or download the **Community source** repository, then open its root in PowerShell.
3. Run `npm ci` to install the pinned JavaScript dependencies.
4. Run `npm run desktop` for the desktop development build. For a browser-only UI check, run `npm run dev:desktop-ui`; native settings and speech require Tauri.
5. Run `npm run lint` and `npm test` before submitting work.
6. Build a Community executable using `npm run build:community`. Close running copies of the old EXE first.

The optional local voice pack is installed with `releases/community/Install-Voices.ps1` after building the Community edition (Python 3.12 is needed). The app can use Windows speech fallback if the local engine is not available. No API key is required to test the avatar itself. Bring your own AI provider for conversation, or use the speech/text controls to test animation.

## Where to work

| Area | Source |
|---|---|
| Character list, visible names, colors and default expression | `src/art/characters.ts` |
| Stylized character rendering | `src/art/sceneCharacters.ts` |
| Face motion, cursor response and expression springs | `src/art/math.ts` |
| Mouth shapes and timing | `src/art/lipsync.ts`, `src/art/nativeLipSync.ts`, `src/art/renderer.ts` |
| Avatar canvas and desktop interactions | `src/components/LivingPortrait.tsx`, `src/components/DesktopControls.tsx` |
| Settings and accessibility | `src/components/FeatureSettings.tsx`, `src/desktop/` |
| Voice presets | `scripts/voice-worker.py` and `src-tauri/src/speech.rs` |
| Desktop window, settings and native commands | `src-tauri/src/` |
| Character thumbnail PNGs | `public/assets/previews/` |

Read [Character development](docs/CHARACTERS.md) for a step-by-step art workflow.

## Submit a contribution

- Work on a small, clearly named branch in your local Git checkout. Keep one feature or fix per change; avoid large unrelated formatting changes.
- Include screenshots or a short recording if you changed art or UI. Describe the Windows version, GPU, and whether you tested the desktop rather than just the browser.
- Run the TypeScript checks and tests above. For native Rust changes, run `cargo test --manifest-path src-tauri/Cargo.toml` when the required Rust dependencies and toolchain are installed.
- Respect the existing style and use assets you made or can legally redistribute. Include any required license or attribution. Never upload keys, voice-cloning source recordings, private assets, customer details, build caches, `.env` files, screenshots containing credentials, or full private checkout backups.
- Explain any new dependency, possible privacy effect, and performance impact. Keep basic accessibility and the four existing Community characters working.

**A new character ID changes the app's saved settings and native speech routing.** Coordinate new IDs with maintainers instead of deleting or renaming existing ones. You can propose new art and rendering in a pull request before a voice or paid grant is assigned. Community contributors cannot and should not deploy the private license service.
