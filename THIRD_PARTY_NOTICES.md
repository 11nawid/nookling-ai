# Third-party notices

Nookling AI Community is licensed under Apache-2.0. Original Community artwork and branding are included with the maintainer's permission.

The application uses third-party software including React, Vite, Tauri, Lucide, Three.js and others listed in the pinned npm and Cargo dependency manifests. Each dependency retains its own license and copyright; the Apache-2.0 license does not change those terms.

Local speech uses Kokoro ONNX (Apache-2.0) and Python dependencies. The complete installer bundles the runtime as installed resources, not as part of the main program executable. See https://github.com/thewh1teagle/kokoro-onnx for the runtime, model files and their notices. The setup restricts the application voice pack to four presets.

The installer also uses llama.cpp (MIT; https://github.com/ggml-org/llama.cpp), and optionally the official Codex connector (Apache-2.0; https://github.com/openai/codex). This integration was informed by the MIT-licensed Opensky project (https://github.com/saadkamal/opensky). The interface and implementation are Nookling-specific. Qwen GGUF model weights are not included; obtain them from an authorized source and observe their license. eSpeak NG is GPL-3.0; source is available at https://github.com/espeak-ng/espeak-ng. Review the full corresponding-source and notices obligations before publicly distributing an installer.

The software is an unsigned beta. A full third-party license inventory and clean-machine verification are required before a stable release.
