import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

// Exercise the installed-style desktop UI with a disposable native data folder.
// No real provider, API key, or account is needed or changed.
const folder = path.resolve(`target/confirmation-check-${Date.now()}`);
await fs.mkdir(folder, { recursive: true });
const exe = path.resolve(process.argv[2] || '.build-cache/installer-stage/community/Nookling AI Community.exe');
const port = 12600 + Math.floor(Math.random() * 1000);
const app = spawn(exe, [], { env: { ...process.env, NOOKLING_SKIP_ONBOARDING: '1', NOOKLING_DATA_DIR: folder, AVATAR_AI_CONFIG_DIR: folder, WEBVIEW2_USER_DATA_FOLDER: path.join(folder, 'webview'), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port} --mute-audio` }, windowsHide: true, stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) break; } catch {}
    if (app.exitCode !== null) throw Error(`Desktop exited: ${app.exitCode}`);
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const ctx = browser.contexts()[0];
  let main, options;
  for (let n = 0; n < 80; n++) {
    main = ctx.pages().find(p => p.url().includes('tauri.localhost') && !p.url().includes('?'));
    options = ctx.pages().find(p => p.url().includes('?options'));
    if (main && options) break;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  assert.ok(main && options, 'Desktop windows missing');
  await main.getByTestId('living-portrait-canvas').waitFor({ timeout: 45000 });
  const invoke = (cmd, args = {}) => main.evaluate(({ cmd, args }) => window.__TAURI_INTERNALS__.invoke(cmd, args), { cmd, args });
  const id = 'confirmation-test';
  const name = 'Confirmation test provider';
  await invoke('save_ai_profile', { profile: { id, name, protocol: 'openai', endpoint: 'http://127.0.0.1:1/v1/chat/completions', model: 'test', stream: false, header: '', prefix: '', template: '', responsePath: '' }, apiKey: 'test-only', clearKey: false });
  await invoke('select_ai_profile', { id });
  await main.getByTestId('living-portrait-canvas').dispatchEvent('contextmenu', { button: 2 });
  await options.getByRole('button', { name: 'Settings', exact: true }).click({ timeout: 30000 });
  await options.getByRole('button', { name: 'Custom AI', exact: false }).click();
  const deleteButton = options.getByRole('button', { name: `Delete ${name}`, exact: true });
  const dialog = options.getByRole('dialog', { name: 'Delete AI provider?' });
  let nativeDialogs = 0;
  options.on('dialog', async d => { nativeDialogs++; await d.dismiss(); });
  const open = async () => {
    await deleteButton.click();
    await expect(dialog).toBeVisible();
    assert.equal(await options.evaluate(() => window.__TAURI_INTERNALS__.invoke('plugin:window|is_visible', { label: 'options' })), true, 'Options window was hidden before confirmation');
    await expect(dialog.getByText(name, { exact: false })).toContainText('Local Qwen');
    await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  };
  const stillSaved = async () => {
    const store = await invoke('get_ai_profiles');
    assert.equal(store.active, id);
    assert.ok(store.profiles.some(p => p.id === id && p.hasKey));
    await expect(deleteButton).toBeVisible();
  };
  await open();
  await fs.mkdir('target/desktop-checks', { recursive: true });
  await options.screenshot({ path: 'target/desktop-checks/nookling-confirmation.png' });
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await stillSaved();
  await open();
  await options.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  assert.equal(await options.evaluate(() => window.__TAURI_INTERNALS__.invoke('plugin:window|is_visible', { label: 'options' })), true, 'Escape closed parent settings');
  await stillSaved();
  await open();
  await dialog.getByRole('button', { name: 'Close confirmation' }).click();
  await stillSaved();
  await open();
  await dialog.getByRole('button', { name: 'Delete provider', exact: true }).click();
  await expect(deleteButton).toHaveCount(0);
  await expect(options.getByRole('status')).toHaveText(`${name} removed.`);
  const store = await invoke('get_ai_profiles');
  assert.equal(store.active, 'local');
  assert.ok(!store.profiles.some(p => p.id === id));
  assert.equal(nativeDialogs, 0, 'Native browser confirmation unexpectedly appeared');
  console.log('Branded confirmation passed: cancel, Escape, close, confirmed deletion, key removal, local fallback, and no browser dialog.');
} finally {
  await browser?.close().catch(() => {});
  app.kill();
}
