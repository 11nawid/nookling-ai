# Character development

## Improve an existing Community character

Nookling has four Community characters: Cobalt (`cobalt`), Sunny (`sunflower`), Poppy (`ginger`), and Daisy (`blonde`). Visible names and stable IDs are different; do not rename the ID just to change a display name.

1. Start the app with `npm run desktop` and select the character you want to improve. Keep the existing renderer and shared rig rather than replacing them with a standalone scene.
2. Look at `src/art/characters.ts` for the character's metadata (default expression, eye style, mouth geometry, colors, thumbnail, and voice metadata). `src/art/sceneCharacters.ts` contains the stylized drawing functions. Follow the existing functions for the character rather than touching all renderers at once.
3. Use the existing motion state in `src/art/math.ts` to drive eye gaze, head pose, blink, emotional expressions and interaction. Keep movement smooth and bounded, especially at screen edges. Preserve transparency, resizing and pointer hit-testing.
4. Use the shared mouth renderer and existing viseme/phoneme timeline (`src/art/renderer.ts`, `src/art/lipsync.ts`, `src/art/nativeLipSync.ts`) for speech. Check closed lips (M, B, P), vowels, rounded lips, and silence. Test natural expression changes while talking.
5. Update the matching PNG under `public/assets/previews/` when the appearance changes. Use an owned or properly licensed image of the actual in-app character. Keep the framing and transparent background consistent.
6. Test mouse tracking, blink, happy/sad/angry expressions, speaking/silence, character switching, battery graphics settings, and low frame rates. Run `npm run lint` and `npm test`.

## Propose a new character

- Share an original design, a preview, and a description of the intended character. If you have audio or a voice model, provide its usage rights; never commit personal recordings or API credentials.
- Preserve the existing four free characters. A maintainer can approve a stable new ID and integrate the shared renderer, registry, native allowed-list and voice routing. Do not copy restricted/private premium assets into `public/` or the Community source.
- For a Community contribution, use `src/art/sceneCharacters.ts` and `src/art/characters.ts`. Don't assume the private source exists. Validate your changes with a Community build. Maintainers are responsible for integrating approved contributions into the private master renderer as needed.

## Voice changes

The existing local Kokoro worker uses a stable profile table in `scripts/voice-worker.py`, phoneme timings, and a native Rust bridge (`src-tauri/src/speech.rs`). Let maintainers handle new profiles or model distribution. Never insert secret provider credentials into the source. Keep a clean voice, recognizable phonemes, smooth timing, and no clipping. Check speech in the desktop app; a browser-only preview cannot verify native audio or timed lip sync.

## Quality checklist

- [ ] Actual transparent character preview, not a placeholder.
- [ ] Smooth eyes/head motion without extreme angles or sudden jumps.
- [ ] Natural blink and expressions, with no gaps or clipping around the face.
- [ ] Lip sync tested with phrases containing M, B, P, F, and vowels.
- [ ] Switch to every other existing character without freezes or stale speech.
- [ ] Verify Community build and tests; note any known limits or lower-end GPU issues.
- [ ] Asset ownership or permission and any required attribution documented.
