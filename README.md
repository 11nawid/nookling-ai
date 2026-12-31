# Nookling AI Community

**Official website:** [nookling-ai.pages.dev](https://nookling-ai.pages.dev/) | **Follow development:** [@nooklingai on Threads](https://www.threads.com/@nooklingai)

Nookling AI is a local-first Windows desktop companion. Your avatar follows your cursor, reacts to you, speaks and can answer using an AI provider you choose.

**Community is free forever.** No account or activation key is needed. It includes Cobalt, Sunny, Poppy and Daisy, four local voice presets, lip sync, adaptive graphics, keyboard shortcuts, accessibility and local settings backup.

## Meet your companions

<table><tr><td align="center"><img src="public/assets/previews/cobalt.png" width="145" alt="Cobalt"/><br/><b>Cobalt</b></td><td align="center"><img src="public/assets/previews/sunflower.png" width="145" alt="Sunny"/><br/><b>Sunny</b></td><td align="center"><img src="public/assets/previews/ginger.png" width="145" alt="Poppy"/><br/><b>Poppy</b></td><td align="center"><img src="public/assets/previews/blonde.png" width="145" alt="Daisy"/><br/><b>Daisy</b></td></tr></table>

- **Living desktop avatars:** cursor-following gaze, expressions, blinking and animated lips driven by timed local speech.
- **Your AI, your choice:** default local Qwen GGUF, ChatGPT via the official Codex connector, API-key providers, or an OpenAI-compatible server.
- **Private speech:** four distinct Kokoro voices. Nookling never silently substitutes Windows speech.
- **Customizable:** keyboard shortcuts, graphics and accessibility, character switching, settings backup.

## First-run setup

![Nookling AI first-run welcome](docs/media/welcome.png)

![Choose your companion in Nookling Setup](docs/media/character-setup.png)

![Nookling AI setup showing local Qwen, ChatGPT, API and server options](docs/media/onboarding.png)

## Getting started

1. Download the latest verified Community release from [GitHub Releases](https://github.com/11nawid/nookling-ai/releases), if available.
2. Open the Windows installer. A graphical progress window installs the bundled runtimes without a console window. Windows 11 x64 and WebView2 are the target platform.
3. Follow the setup wizard: choose your character, test its voice, adjust graphics and accessibility, and set keyboard shortcuts. Choose **Local Qwen → Download & set up** for free local AI, or choose ChatGPT sign-in, API key, or your own server. Existing GGUF files can still be selected under advanced settings.
4. Finish setup to launch your avatar. Double-click it to chat, right-click for characters and settings, and reopen the Setup wizard from Settings whenever you need it.

The complete installer includes the local speech and AI runtimes, not the large Qwen GGUF model files (about 2.28 GB). Setup downloads the pinned Qwen language model and vision projector from the [Nookling local model pack](https://huggingface.co/afnawid/nookling-local-ai), with the original Qwen release as a fallback. It checks both SHA-256 hashes, saves them in Nookling's local data directory, and tests local inference automatically. A Hugging Face account is not needed, and the model can run offline after setup. You can also open the local-model installer from Settings → Custom AI → Local Qwen. The selected provider must be available; external APIs and ChatGPT/Codex usage are subject to their terms, limits and costs. The installer is unsigned until publisher signing is completed.

Starting with 0.2.0, installed Community copies check the official GitHub release for signed updates, download a matching update in the background, verify its edition, version, size and SHA-256, and restart when Nookling is idle. Settings → Updates lets you disable automatic updates or check manually. Your previous app installation and local models/settings are preserved. Older copies need to install this baseline once. Update package signatures are separate from Windows Authenticode signing.

## Build from source

See [Contributing](CONTRIBUTING.md) for Windows build prerequisites and [Character development](docs/CHARACTERS.md) for artwork and animation.

```powershell
npm ci
npm run desktop
npm run lint
npm test
npm run build:community
```

For a developer build the app executable is written to `releases/community/`. Run `npm run installer:community` after preparing the portable runtimes to produce the single setup EXE. The browser preview is intended for visual development; native settings and timed local voice need the Windows app.

## Example conversations

- “Explain this idea in one short sentence.”
- “Tell me a quick joke.”
- “Read this sentence aloud.” (Use the Speak command.)

Want to contribute? Run the checks in [the testing guide](docs/TESTING.md), or open a GitHub issue with the edition, Windows version, and steps to reproduce. Do not include API keys or other private data.

## Privacy and security

Community does not contact a Nookling activation server. Custom AI requests go to the provider you configure. API keys are protected using Windows DPAPI for your Windows account. Paid assets, the paid license verifier and the private AI engine are not part of this source or release. See [Security](SECURITY.md).

## License

Apache-2.0 for the Community project; see [LICENSE](LICENSE), [third-party notices](THIRD_PARTY_NOTICES.md) and [dependency license inventory](THIRD_PARTY_LICENSES.txt). Do not upload secrets, private assets or recordings you cannot redistribute.
