
const assert=require('node:assert/strict');
const fs=require('node:fs');const http=require('node:http');const {chromium}=require('playwright');
const source=fs.readFileSync('web/index.html','utf8');
const start=source.indexOf('let trainerChatClientId=null,trainerChatCache=[]');
const end=source.indexOf('let trainerBilling=[];',start);
const script=source.slice(start,end);
const sections=['mensajes','client_messages'].map(id=>source.match(new RegExp('<section id="'+id+'" class="section">[\\s\\S]*?</section>'))[0]).join('');
const css=source.match(/<style[^>]*>([\s\S]*?)<\/style>/)[1];
const mock=`
let currentProfile={id:'11111111-1111-4111-8111-111111111111',role:'trainer'};
const coach=currentProfile.id,client='22222222-2222-4222-8222-222222222222',other='33333333-3333-4333-8333-333333333333';
let clients=[{id:client,name:'Paul'},{id:other,name:'Laura'}];
const rows=Array.from({length:350},(_,i)=>({id:String(i).padStart(36,'0'),trainer_id:coach,client_id:client,sender_id:i%2?client:coach,body:'Message '+i,created_at:new Date(Date.UTC(2026,11,26,10,i)).toISOString(),read_at:null,attachment_type:null,attachment_path:null}));
const calls=[],files=new Map(),toastMessages=[];
function vicActivePage(){return document.querySelector('.section.active')?.id||null}
function showPage(id){chatLeavePage(vicActivePage());document.querySelectorAll('.section').forEach(e=>e.classList.toggle('active',e.id===id));if(id==='client_messages')return loadClientChat();if(id==='mensajes')return loadTrainerMessages()}
function toast(s){toastMessages.push(s)}
function profileAvatarHtml(c,cls){return '<span class="'+cls+'">P</span>'}
function applyProfileAvatar(){}
function profileAvatarSignedUrl(){return Promise.resolve('')}
async function loadTrainerClients(){}
const sb={
 channel(){return{on(){return this},subscribe(){return this}}},removeChannel(){},
 functions:{invoke:async()=>({data:{}})},
 rpc:async(name,p)=>{calls.push({name,p});if(name==='chat_trainer_inbox')return{data:clients.flatMap(c=>{const r=rows.filter(x=>x.client_id===c.id);return r.length?[{...r.at(-1),unread_count:r.filter(x=>!x.read_at&&x.sender_id!==coach).length}]:[]})};if(name==='mark_chat_messages_read'){rows.filter(x=>x.client_id===p.p_client_id&&x.sender_id!==currentProfile.id).forEach(x=>x.read_at=new Date().toISOString());return{data:1}}return{data:[]}},
 storage:{from(){return{upload:async(path,file)=>{files.set(path,file);calls.push({upload:path});return{data:{path}}},download:async path=>({data:files.get(path)}),remove:async paths=>{paths.forEach(p=>files.delete(p));return{data:[]}}}}},
 from(table){let eqs=[],neqs=[],is=[],limit=1000,desc=false,head=false,insert=null,older=null,one=false;
 const q={select(f,opt){head=!!opt?.head;return this},eq(k,v){eqs.push([k,v]);return this},neq(k,v){neqs.push([k,v]);return this},is(k,v){is.push([k,v]);return this},order(k,opt){if(k==='created_at')desc=opt?.ascending===false;return this},limit(n){limit=n;return this},or(s){older=s.split(',')[0].slice('created_at.lt.'.length);return this},insert(p){insert=p;return this},single(){one=true;return this},maybeSingle(){one=true;return this},then(a,b){return Promise.resolve().then(()=>{if(table==='trainer_clients')return{data:{trainer_id:coach}};if(table==='profiles')return{data:{full_name:'Dennys'}};if(insert){const row={...insert,id:crypto.randomUUID(),created_at:new Date().toISOString(),read_at:null};rows.push(row);calls.push({insert:row});return{data:row}}let data=rows.filter(r=>eqs.every(([k,v])=>r[k]===v)&&neqs.every(([k,v])=>r[k]!==v)&&is.every(([k,v])=>r[k]===v)&&(!older||r.created_at<older));if(desc)data=data.slice().reverse();return head?{count:data.length}:{data:one?data[0]:data.slice(0,limit)}}).then(a,b)}};return q}
};
`;
(async()=>{
 const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style><section class="section active" id="dashboard"></section><section id="client_home" class="section"></section>'+sections+'<script>'+mock+script+'</script>')});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
 const context=await browser.newContext({viewport:{width:390,height:844},permissions:['microphone']});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.evaluate(()=>showPage('mensajes'));
 await page.locator('.chat-client-row').first().click();await page.waitForFunction(()=>chatState.trainer.rows.length===80);
 assert.equal(await page.evaluate(()=>chatState.trainer.rows.at(-1).body),'Message 349');
 assert.equal(await page.locator('#trainerChatTitle').textContent(),'Paul');
 await page.waitForTimeout(100);
 assert(await page.evaluate(()=>chatNearBottom(chatEl('trainer','Messages'))));
 await page.evaluate(()=>{chatEl('trainer','Messages').scrollTop=0});
 await page.locator('.chat-load-older').click();await page.waitForFunction(()=>chatState.trainer.rows.length===160);
 assert.equal(await page.evaluate(()=>chatState.trainer.rows[0].body),'Message 190');
 assert(!(await page.evaluate(()=>chatNearBottom(chatEl('trainer','Messages')))));
 await page.evaluate(()=>{const row={...rows.at(-1),id:crypto.randomUUID(),body:'Realtime test',created_at:new Date().toISOString(),sender_id:client};rows.push(row);chatReceive('trainer',{eventType:'INSERT',new:row})});
 assert(!(await page.evaluate(()=>chatNearBottom(chatEl('trainer','Messages')))));
 await page.locator('#trainerChatJump').click();await page.waitForTimeout(100);assert(await page.evaluate(()=>chatNearBottom(chatEl('trainer','Messages'))));
 await page.locator('#trainerChatInput').fill('Hola Paul');await page.locator('#trainerChatSend').click();await page.waitForFunction(()=>rows.some(m=>m.body==='Hola Paul'));
 assert(await page.getByText('Hola Paul',{exact:true}).isVisible());
 // Real media selection and private upload using synthetic test bytes; no real client files.
 await page.locator('#trainerChatPhotoFile').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])});
 assert(await page.locator('#trainerChatPreview').isVisible());
 await page.locator('#trainerChatSend').click();await page.waitForFunction(()=>rows.some(m=>m.attachment_type==='photo'));
 assert(await page.evaluate(()=>rows.find(m=>m.attachment_type==='photo').attachment_path.startsWith(coach+'/'+client+'/'+coach+'/')));
 await page.locator('#trainerChatMic').click();await page.waitForFunction(()=>!!chatState.trainer.recording);
 await page.waitForTimeout(700);await page.getByRole('button',{name:'Detener'}).click();await page.waitForFunction(()=>chatState.trainer.preview?.kind==='audio');
 await page.locator('#trainerChatSend').click();await page.waitForFunction(()=>rows.some(m=>m.attachment_type==='audio'));
 await page.locator('#trainerChatInput').fill('Borrador Paul');
 await page.getByRole('button',{name:'Volver a conversaciones'}).click();await page.locator('.chat-client-row').filter({hasText:'Laura'}).click();await page.waitForFunction(()=>chatState.trainer.clientId===other&&!chatState.trainer.loading);
 assert.equal(await page.locator('#trainerChatInput').inputValue(),'');
 await page.getByRole('button',{name:'Volver a conversaciones'}).click();await page.locator('.chat-client-row').filter({hasText:'Paul'}).click();await page.waitForFunction(()=>chatState.trainer.clientId===client&&!chatState.trainer.loading);
 assert.equal(await page.locator('#trainerChatInput').inputValue(),'Borrador Paul');
 await page.evaluate(()=>{chatResetSession();currentProfile={id:client,role:'client'};return showPage('client_messages')});
 await page.waitForFunction(()=>chatState.client.rows.length===80);
 await page.locator('#clientChatInput').fill('Cliente responde');await page.locator('#clientChatSend').click();await page.waitForFunction(()=>rows.some(m=>m.body==='Cliente responde'));
 assert.equal(await page.evaluate(()=>rows.find(m=>m.body==='Cliente responde').sender_id),await page.evaluate(()=>client));
 assert.deepEqual(errors,[]);
 console.log('OK: latest 80/350, older pagination, scroll preservation, realtime update, text, photo upload, fake microphone recording/upload, drafts, role isolation and client send');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
