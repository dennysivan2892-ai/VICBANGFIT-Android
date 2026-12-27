
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('web/index.html','utf8');
const code=src.slice(src.indexOf('let trainerChatClientId=null,trainerChatCache=[]'),src.indexOf('let trainerBilling=[];'));
const nodes=new Map();
function node(){return {hidden:false,value:'',disabled:false,scrollTop:0,scrollHeight:100,clientHeight:100,textContent:'',style:{setProperty(){}},classList:{add(){},remove(){}},addEventListener(){},replaceChildren(){},querySelector(){return null},querySelectorAll(){return []}}}
const document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)},documentElement:node(),addEventListener(){},hidden:false};
const win={innerHeight:800,innerWidth:390,addEventListener(){}};
const ctx=vm.createContext({document,window:win,console,Date,Map,Set,URL,Blob,crypto:globalThis.crypto,navigator:{},setInterval:()=>0,setTimeout:()=>0,clearInterval(){},clearTimeout(){},requestAnimationFrame:fn=>fn(),vicActivePage:()=>'mensajes',toast(){},currentProfile:{id:'coach',role:'trainer'},clients:[],sb:{}});
vm.runInContext(code,ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('chatMime({type:"image/png"},"photo")'),'image/png');
assert.equal(run('chatMime({type:"audio/webm;codecs=opus"},"audio")'),'audio/webm');
assert.equal(run('chatMime({type:"",name:"voice.m4a"},"audio")'),'audio/mp4');
assert.equal(run('chatMime({type:"image/svg+xml"},"photo")'),null);
assert.equal(run('chatMime({type:"text/html"},"photo")'),null);
assert.equal(run('chatDuration(65000)'),'1:05');
assert.equal(run('chatMerge([{id:"2",created_at:"2026-01-01T00:01:00Z",body:"x"}],[{id:"1",created_at:"2026-01-01T00:00:00Z"},{id:"2",created_at:"2026-01-01T00:01:00Z",read_at:"now"}]).map(x=>x.id).join(",")'),'1,2');
assert.equal(run('chatMerge([{id:"2",created_at:"2026-01-01T00:01:00Z",body:"x"}],[{id:"2",read_at:"now"}])[0].body'),'x');
run(`chatState.trainer={key:'coach/client',owner:'coach',trainerId:'coach',clientId:'client',rows:[],loading:true};chatRenderMessages=()=>{};chatEnable=()=>{};chatMarkRead=()=>{};const queryCalls=[];sb.from=()=>({select(v){queryCalls.push(['select',v]);return this},eq(k,v){queryCalls.push(['eq',k,v]);return this},order(k,v){queryCalls.push(['order',k,v.ascending]);return this},limit(n){queryCalls.push(['limit',n]);return this},then(a){return Promise.resolve({data:Array.from({length:80},(_,i)=>({id:String(i),created_at:new Date(Date.UTC(2026,1,1,0,i)).toISOString()}))}).then(a)}})`);
(async()=>{await run('chatFetch("trainer",chatState.trainer,{initial:true})');assert(run('queryCalls.some(x=>x[0]==="order"&&x[1]==="created_at"&&x[2]===false)'));assert(run('queryCalls.some(x=>x[0]==="limit"&&x[1]===80)'));assert.equal(run('chatState.trainer.rows.length'),80);assert.equal(run('chatState.trainer.rows.at(-1).id'),'79');assert(run('chatState.trainer.hasMore'));console.log('OK: syntax, attachment allowlist, duration, chronological merge, latest message query and pagination flag')})().catch(e=>{console.error(e);process.exitCode=1});
