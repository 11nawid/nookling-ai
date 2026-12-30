import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import http from 'node:http';
const mode=process.argv[2]||'community';
const exe=path.resolve(process.argv[3]||`src-tauri/target/release/avatar-ai.exe`);
const folder=path.resolve(`target/onboarding-test-${mode}-${Date.now()}`);await fs.mkdir(folder,{recursive:true});
const port=9249;
const app=spawn(exe,[],{env:{...process.env,NOOKLING_DATA_DIR:folder,AVATAR_AI_CONFIG_DIR:folder,WEBVIEW2_USER_DATA_FOLDER:path.join(folder,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:`--remote-debugging-port=${port} --mute-audio`},windowsHide:true,stdio:'ignore'});
let browser;
let mock;
try{
 for(let i=0;i<120;i++){try{if((await fetch(`http://127.0.0.1:${port}/json/version`)).ok)break}catch{}if(app.exitCode!==null)throw Error('App exited '+app.exitCode);await new Promise(r=>setTimeout(r,500))}
 browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`);const ctx=browser.contexts()[0];let page;for(let i=0;i<80;i++){page=ctx.pages().find(p=>p.url().includes('?onboarding'));if(page)break;await new Promise(r=>setTimeout(r,500))}assert.ok(page,'Setup window missing; URLs: '+ctx.pages().map(p=>p.url()).join(', '));await page.getByRole('heading',{name:'Choose your AI'}).waitFor();
 await fs.mkdir('target/desktop-checks',{recursive:true});await page.locator('.logo-light-art[data-renderer]').waitFor({timeout:15000});console.log('Onboarding hero renderer:',await page.locator('.logo-light-art').getAttribute('data-renderer'));await page.waitForTimeout(500);await page.screenshot({path:`target/desktop-checks/onboarding-${mode}.png`});
 const goBack=()=>page.getByRole('button',{name:'Back',exact:true}).click();
 await page.getByRole('button',{name:'API provider'}).click();await page.getByRole('heading',{name:'Connect an API key'}).waitFor();if(process.env.NOOKLING_TEST_SCREENSHOTS==='1'){await page.waitForTimeout(350);await page.screenshot({path:'target/desktop-checks/onboarding-key.png'})};assert.ok(await page.getByRole('button',{name:'Connect & verify'}).isDisabled());await goBack();
 await page.getByRole('button',{name:'Your server'}).click();await page.getByRole('heading',{name:'Your own AI server'}).waitFor();if(process.env.NOOKLING_TEST_SCREENSHOTS==='1'){await page.waitForTimeout(350);await page.screenshot({path:'target/desktop-checks/onboarding-server.png'})};assert.ok(await page.getByRole('button',{name:'Connect & verify'}).isDisabled());await goBack();
 await page.getByRole('button',{name:'ChatGPT',exact:false}).first().click();await page.getByRole('heading',{name:'Connect ChatGPT'}).waitFor();if(process.env.NOOKLING_TEST_SCREENSHOTS==='1'){await page.waitForTimeout(350);await page.screenshot({path:'target/desktop-checks/onboarding-chatgpt.png'})};assert.ok(await page.getByRole('button',{name:'Use ChatGPT'}).isDisabled());const connector=await page.evaluate(()=>window.__TAURI_INTERNALS__.invoke('chatgpt_status'));assert.equal(connector.installed,true);await goBack();
 await page.getByRole('button',{name:'Set up local AI',exact:true}).click();await page.getByRole('heading',{name:'Private on your PC'}).waitFor();if(process.env.NOOKLING_TEST_SCREENSHOTS==='1'){await page.waitForTimeout(350);await page.screenshot({path:'target/desktop-checks/onboarding-local.png'})};const status=await page.evaluate(()=>window.__TAURI_INTERNALS__.invoke('local_model_status'));assert.equal(status.runtimeReady,true);if(status.modelReady&&process.env.NOOKLING_TEST_LOCAL==='1'){await page.getByRole('button',{name:'Test local AI'}).click();await page.getByText('Local AI replied successfully.').waitFor({timeout:120000});await page.getByRole('button',{name:'Continue'}).click();await page.getByRole('heading',{name:/^You.re ready\.$/}).waitFor();await page.getByRole('button',{name:'Meet my Nookling'}).click()}else await page.getByRole('button',{name:'Close setup'}).click();
 await fs.access(path.join(folder,'onboarding.done'));
 // Exercise the real Rust Google adapter against a controlled SSE and JSON endpoint.
 let received=0;
 mock=http.createServer(async(req,res)=>{let raw='';for await(const b of req)raw+=b;const body=JSON.parse(raw);assert.equal(req.headers['x-goog-api-key'],'test-only-key');assert.ok(body.systemInstruction.parts[0].text);received++;const payload=JSON.stringify({candidates:[{content:{parts:[{thought:true,text:'hidden'},{text:'Connected.'}]}}]});if(req.url.includes('streamGenerateContent')){assert.ok(req.url.includes('alt=sse'));res.writeHead(200,{'Content-Type':'text/event-stream'});res.end('data: '+payload+'\n\ndata: [DONE]\n\n');}else{res.writeHead(200,{'Content-Type':'application/json'});res.end(payload);}});
 await new Promise(r=>mock.listen(0,'127.0.0.1',r));const endpoint=`http://127.0.0.1:${mock.address().port}/v1beta/models/{model}:streamGenerateContent`;
 for(const stream of [true,false]){const reply=await page.evaluate(async ({endpoint,stream})=>{const invoke=window.__TAURI_INTERNALS__.invoke;await invoke('save_ai_profile',{profile:{id:'gemini-test',name:'Mock Gemini',protocol:'gemini',endpoint,model:'test-model',stream,header:'',prefix:'',template:'',responsePath:''},apiKey:'test-only-key',clearKey:false});return invoke('test_ai_profile',{id:'gemini-test'})},{endpoint,stream});assert.equal(reply,'Connected.');}assert.equal(received,2);
 console.log('Gemini: real native SSE/JSON parsing, correct auth header, hidden thoughts omitted.');console.log(`${mode}: onboarding routes, provider safety, connector handshake, native model discovery and setup persistence passed`);
}finally{mock?.close();if(browser)await browser.close();app.kill();await new Promise(r=>setTimeout(r,1000))}
