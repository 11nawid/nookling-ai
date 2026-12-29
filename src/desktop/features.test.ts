import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,graphicsPlan,GraphicsGovernor,validateSettings} from './graphics';
import {shortcutChord} from './shortcuts';
test('graphics presets are ordered and adaptive drops load under costly frames',()=>{
 assert.ok(graphicsPlan('battery',true,true).fps<graphicsPlan('balanced',true,true).fps);
 assert.ok(graphicsPlan('quality',true,true).headDensity>graphicsPlan('battery',true,true).headDensity);
 const g=new GraphicsGovernor();for(let i=0;i<50;i++)g.observe(60,i*100,true);
 assert.equal(g.get('auto'),'battery');
 for(let i=50;i<180;i++)g.observe(2,i*100,true);
 assert.equal(g.get('auto'),'quality');
});
test('malformed accessibility settings are safely migrated',()=>{
 assert.deepEqual(validateSettings({graphics:'unknown',reducedMotion:'yes',largeText:1}),defaults);
 assert.equal(validateSettings({graphics:'battery',highContrast:true}).highContrast,true);
});
test('keyboard chords include function and navigation keys and require modifiers',()=>{
 const e={key:'F10',ctrlKey:true,altKey:false,shiftKey:false,metaKey:false};
 assert.equal(shortcutChord(e),'Ctrl+F10');
 assert.equal(shortcutChord({...e,key:'ArrowLeft'}),'Ctrl+ArrowLeft');
 assert.equal(shortcutChord({...e,ctrlKey:false}),'');
});
