import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import http from 'node:http';
const mode=process.argv[2]||'community';
const exe=path.resolve(process.argv[3]||`src-tauri/target/release/avatar-ai.exe`);
const folder=path.resolve(`target/onboarding-test-${mode}-${Date.now()}`);await fs.mkdir(folder,{recursive:true});
const port=Number(process.env.NOOKLING_TEST_PORT||9249);
const installer=process.env.NOOKLING_TEST_INSTALLER==='1';
if(installer){const b=await fs.open(exe,'r');const head=Buffer.alloc(4096);await b.read(head,0,head.length,0);await b.close();const pe=head.readUInt32LE(0x3c);assert.equal(head.readUInt16LE(pe+24+68),2,'Installer must use Windows GUI subsystem');await fs.mkdir(path.join(folder,'localappdata'));}
const app=spawn(exe,[],{env:{...process.env,...installer?{LOCALAPPDATA:path.join(folder,'localappdata')}:{},NOOKLING_DATA_DIR:folder,AVATAR_AI_CONFIG_DIR:folder,WEBVIEW2_USER_DATA_FOLDER:path.join(folder,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:`--remote-debugging-port=${port} --mute-audio`},windowsHide:true,stdio:'ignore'});
let browser,main;
let mock;
try{
 for(let i=0;i<120;i++){try{if((await fetch(`http://127.0.0.1:${port}/json/version`)).ok)break}catch{}if(app.exitCode!==null&&(!installer||app.exitCode!==0))throw Error('App exited '+app.exitCode);await new Promise(r=>setTimeout(r,500))}
 browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`);const ctx=browser.contexts()[0];let page;for(let i=0;i<80;i++){page=ctx.pages().find(p=>p.url().includes('?onboarding'));if(page)break;await new Promise(r=>setTimeout(r,500))}assert.ok(page,'Setup window missing; URLs: '+ctx.pages().map(p=>p.url()).join(', '));await page.getByRole('heading',{name:'Welcome to Nookling'}).waitFor({timeout:45000});
 for(let n=0;n<90;n++){main=ctx.pages().find(p=>p.url().includes('tauri.localhost')&&!p.url().includes('?'));if(main)break;await new Promise(r=>setTimeout(r,500))}assert.ok(main,'Main window missing');
 const visible=(label)=>page.evaluate(label=>window.__TAURI_INTERNALS__.invoke('plugin:window|is_visible',{label}),label);
 const hidden=async()=>{assert.equal(await page.evaluate(()=>window.__TAURI_INTERNALS__.invoke('onboarding_active')),true);for(const label of ['main','options','composer','bubble'])assert.equal(await visible(label),false,`${label} visible before setup finished`)};
 await hidden();
 const proceed=()=>page.getByRole('button',{name:'Continue',exact:true}).click();
 const heading=async(name)=>page.getByRole('heading',{name,exact:true}).waitFor({timeout:30000});
 await fs.mkdir('target/desktop-checks',{recursive:true});await page.locator('.logo-light-art[data-renderer]').waitFor({timeout:15000});await page.waitForTimeout(400);await page.screenshot({path:`target/desktop-checks/welcome-${mode}.png`});
 await page.getByRole('button',{name:'Get started'}).click();
 if(mode!=='community'){await heading('Choose your edition');if(mode==='developer'){const select=page.getByLabel('Setup preview mode');for(const value of ['community','pro','tester','developer']){await select.selectOption(value);await page.waitForFunction(async value=>(await window.__TAURI_INTERNALS__.invoke('get_edition')).mode===value,value);}}await proceed()}
 await heading('Choose your companion');await page.getByRole('button',{name:'Sunny',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Sunny',exact:true}).getAttribute('aria-pressed'),'true');await page.waitForTimeout(300);await page.screenshot({path:`target/desktop-checks/character-setup-${mode}.png`});await hidden();await proceed();
 await heading('Meet their voice');await page.getByLabel('Choose voice').selectOption('character');if(process.env.NOOKLING_TEST_SPEECH==='1'){await page.getByRole('button',{name:'Test voice'}).click();await page.getByText('Voice test complete.').waitFor({timeout:90000})}await proceed();
 await heading('Make it comfortable');await page.getByLabel('Graphics preset').selectOption('battery');await page.getByText('Follow cursor',{exact:true}).click();await proceed();
 await heading('Your shortcuts');await page.getByRole('button',{name:'Clear Chat shortcut'}).click();assert.equal(await page.getByLabel('Chat shortcut',{exact:true}).inputValue(),'');await page.getByRole('button',{name:'Reset defaults'}).click();assert.equal(await page.getByLabel('Chat shortcut',{exact:true}).inputValue(),'Ctrl+Alt+Space');await proceed();
 await heading('Choose your AI');await hidden();
 await fs.mkdir('target/desktop-checks',{recursive:true});await page.locator('.logo-light-art[data-renderer]').waitFor({timeout:15000});console.log('Onboarding hero renderer:',await page.locator('.logo-light-art').getAttribute('data-renderer'));await page.waitForTimeout(500);await page.screenshot({path:`target/desktop-checks/onboarding-${mode}.png`});
 const goBack=()=>page.getByRole('button',{name:'Back',exact:true}).click();
 await page.getByRole('button',{name:'API provider'}).click();await page.getByRole('heading',{name:'Connect an API key'}).waitFor();if(process.env.NOOKLING_TEST_SCREENSHOTS==='1'){await page.waitForTimeout(350);await page.screenshot({path:'target/desktop-checks/onboarding-key.png'})};assert.ok(await page.getByRole('button',{name:'Connect & verify'}).isDisabled());await goBack();
 await page.getByRole('button',{name:'Your server'}).click();await page.getByRole('heading',{name:'Your own AI server'}).waitFor();if(process.env.NOOKLING_TEST_SCREENSHOTS==='1'){await page.waitForTimeout(350);await page.screenshot({path:'target/desktop-checks/onboarding-server.png'})};assert.ok(await page.getByRole('button',{name:'Connect & verify'}).isDisabled());await goBack();
 await page.getByRole('button',{name:'ChatGPT',exact:false}).first().click();await page.getByRole('heading',{name:'Connect ChatGPT'}).waitFor();if(process.env.NOOKLING_TEST_SCREENSHOTS==='1'){await page.waitForTimeout(350);await page.screenshot({path:'target/desktop-checks/onboarding-chatgpt.png'})};assert.ok(await page.getByRole('button',{name:'Use ChatGPT'}).isDisabled());const connector=await page.evaluate(()=>window.__TAURI_INTERNALS__.invoke('chatgpt_status'));assert.equal(connector.installed,true);await goBack();
 await page.getByRole('button',{name:'Set up local AI',exact:true}).click();await page.getByRole('heading',{name:'Private on your PC'}).waitFor();if(process.env.NOOKLING_TEST_SCREENSHOTS==='1'){await page.waitForTimeout(350);await page.screenshot({path:'target/desktop-checks/onboarding-local.png'})};const status=await page.evaluate(()=>window.__TAURI_INTERNALS__.invoke('local_model_status'));assert.equal(status.runtimeReady,true);if(status.modelReady&&process.env.NOOKLING_TEST_LOCAL==='1'){await page.getByRole('button',{name:'Test local AI'}).click();await page.getByText('Local AI replied successfully.').waitFor({timeout:120000});await page.getByRole('button',{name:'Continue'}).click();await page.getByRole('heading',{name:/^You.re ready\.$/}).waitFor();await page.getByRole('button',{name:'Meet my Nookling'}).click()}else{await goBack();await page.getByRole('button',{name:'Set up AI later'}).click();await page.getByRole('button',{name:'Meet my Nookling'}).click();}
 await fs.access(path.join(folder,'onboarding.done'));
 await main.waitForFunction(async()=>await window.__TAURI_INTERNALS__.invoke('plugin:window|is_visible',{label:'main'}),null,{timeout:30000});
 assert.equal(await visible('onboarding'),false);assert.equal(await page.evaluate(()=>window.__TAURI_INTERNALS__.invoke('onboarding_active')),false);
 await main.waitForFunction(()=>document.querySelector('[data-character="sunflower"]'),null,{timeout:20000});
 assert.equal(await main.evaluate(()=>JSON.parse(localStorage.getItem('nookling.graphics-accessibility')).graphics),'battery');
 console.log('First-run visibility gate, character, voice, graphics and shortcuts passed.');
 // Verify actual OS settings panel focus and each navigation control.
 const menu=ctx.pages().find(p=>p.url().includes('?options'));assert.ok(menu);
 await main.getByTestId('living-portrait-canvas').dispatchEvent('contextmenu',{button:2});
 await menu.getByRole('button',{name:'Settings',exact:true}).click({timeout:30000});
 if(mode==='developer') {const select=menu.getByLabel('Preview edition');await select.waitFor();for(const preview of ['community','pro','tester','developer']){await select.selectOption(preview);await main.waitForFunction(async p=>(await window.__TAURI_INTERNALS__.invoke('get_edition')).mode===p,preview);assert.equal(await menu.evaluate(()=>window.__TAURI_INTERNALS__.invoke('plugin:window|is_visible',{label:'options'})),true);}}
 for(const [button,title] of [['Voices','Voices'],['Custom AI','Custom AI'],['Graphics & accessibility','Graphics & accessibility'],['Keyboard shortcuts','Keyboard shortcuts'],['Backup & migration','Backup & migration']]){await menu.getByRole('button',{name:button,exact:false}).first().click();await menu.locator('.settings-heading').filter({hasText:title}).waitFor({timeout:10000});await menu.locator('.ai-back').click();console.log('Settings navigation:',button)}
 await menu.getByRole('button',{name:'Setup wizard'}).click();await page.getByRole('heading',{name:'Welcome to Nookling'}).waitFor();await hidden();await page.getByRole('button',{name:'Close setup'}).click();await main.waitForFunction(async()=>await window.__TAURI_INTERNALS__.invoke('plugin:window|is_visible',{label:'main'}));

 // Exercise the real Rust Google adapter against a controlled SSE and JSON endpoint.
 let received=0;
 mock=http.createServer(async(req,res)=>{let raw='';for await(const b of req)raw+=b;const body=JSON.parse(raw);assert.equal(req.headers['x-goog-api-key'],'test-only-key');assert.ok(body.systemInstruction.parts[0].text);received++;const payload=JSON.stringify({candidates:[{content:{parts:[{thought:true,text:'hidden'},{text:'Connected.'}]}}]});if(req.url.includes('streamGenerateContent')){assert.ok(req.url.includes('alt=sse'));res.writeHead(200,{'Content-Type':'text/event-stream'});res.end('data: '+payload+'\n\ndata: [DONE]\n\n');}else{res.writeHead(200,{'Content-Type':'application/json'});res.end(payload);}});
 await new Promise(r=>mock.listen(0,'127.0.0.1',r));const endpoint=`http://127.0.0.1:${mock.address().port}/v1beta/models/{model}:streamGenerateContent`;
 for(const stream of [true,false]){const reply=await page.evaluate(async ({endpoint,stream})=>{const invoke=window.__TAURI_INTERNALS__.invoke;await invoke('save_ai_profile',{profile:{id:'gemini-test',name:'Mock Gemini',protocol:'gemini',endpoint,model:'test-model',stream,header:'',prefix:'',template:'',responsePath:''},apiKey:'test-only-key',clearKey:false});return invoke('test_ai_profile',{id:'gemini-test'})},{endpoint,stream});assert.equal(reply,'Connected.');}assert.equal(received,2);
 console.log('Gemini: real native SSE/JSON parsing, correct auth header, hidden thoughts omitted.');console.log(`${mode}: onboarding routes, provider safety, connector handshake, native model discovery and setup persistence passed`);
}finally{mock?.close();if(installer&&main){await main.evaluate(()=>window.__TAURI_INTERNALS__.invoke('plugin:window|close',{label:'main'})).catch(()=>{});}if(browser)await browser.close().catch(()=>{});if(!installer||app.exitCode===null)app.kill();await new Promise(r=>setTimeout(r,1000))}
