fn main() {
    // Never produce a release executable that tries to open Vite on localhost.
    if matches!(std::env::var("PROFILE").as_deref(), Ok("release")) && tauri_build::is_dev() {
        panic!("Release builds must embed the frontend. Use npm run desktop:build -- --no-bundle (or enable custom-protocol).");
    }
    tauri_build::build()
}
