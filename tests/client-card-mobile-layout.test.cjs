const fs=require('fs');
const assert=require('assert');
const html=fs.readFileSync(new URL('../web/index.html',`file://${__filename}`).pathname,'utf8');

assert.match(html,/@media\(max-width:430px\)[\s\S]*?#clientStrip \.client-card\{display:block/);
assert.match(html,/#clientStrip \.client-adherence-stack\{width:100%;margin-top:10px/);
assert.match(html,/#clientStrip \.client-adherence-line\{display:grid;grid-template-columns:minmax\(0,1fr\) auto/);
assert.match(html,/#clientStrip \.client-adherence-line span\{font-size:11px;white-space:nowrap;text-align:right/);
console.log('PASS mobile client cards keep food and workout adherence inside the available width');
