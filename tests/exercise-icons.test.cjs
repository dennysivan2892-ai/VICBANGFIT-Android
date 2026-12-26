const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {chromium}=require('playwright');
const html=fs.readFileSync('web/index.html','utf8');
const block=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const code=block('function escHtml(v)', 'function formatRoutineSetMeta');
const ctx=vm.createContext({});
vm.runInContext(code+block('const VIC_EXERCISE_EXPANSION=', 'async function expandExerciseLibrary'),ctx);
const expansion=vm.runInContext('VIC_EXERCISE_EXPANSION.map(([muscle_group,name,equipment])=>({muscle_group,name,equipment}))',ctx);
const library=process.env.VIC_EXERCISE_FIXTURE?JSON.parse(fs.readFileSync(process.env.VIC_EXERCISE_FIXTURE,'utf8')).map(ex=>({...ex,image_url:'https://example.test/exercise-photos/'+ex.asset})):Array.from(expansion,ex=>({...ex,image_url:'https://example.test/photo.jpg'}));
const checks=Object.fromEntries(library.slice(0,20).map(ex=>[ex.name,ex.image_url]));
assert.doesNotMatch(ctx.exerciseThumbHtml({name:'<script>alert(1)</script>',image_url:'"><script>'}),/<script>/);
for(const ex of library){assert.match(ctx.exerciseThumbHtml(ex),/<img class="exercise-thumb-photo"/,ex.name);assert.doesNotMatch(ctx.exerciseThumbHtml(ex),/<svg|data-exercise-icon/);}
assert.match(ctx.exerciseThumbHtml({name:'Ejercicio personal'}),/Sin foto/);

const paired=vm.runInContext('Object.entries(VIC_EXERCISE_PHOTO_ORIGINAL_SEX)',ctx);
assert.equal(paired.length,131,'Every unique photo has a paired version');
const originalBase=vm.runInContext('VIC_EXERCISE_BASE_PHOTOS',ctx),counterpartBase=vm.runInContext('VIC_EXERCISE_OTHER_PHOTOS',ctx);
for(const [asset,sex] of paired){
 const ex={name:asset,image_url:originalBase+asset};
 const other=sex==='male'?'female':'male';
 assert.equal(ctx.resolveExercisePhotoUrl(ex,sex),originalBase+asset);
 assert.equal(ctx.resolveExercisePhotoUrl(ex,other),counterpartBase+asset);
 for(const unspecified of ['',null,'other','unknown'])assert.equal(ctx.resolveExercisePhotoUrl(ex,unspecified),originalBase+asset);
 assert(ctx.exerciseThumbHtml(ex,'',other).includes('src="'+counterpartBase+asset+'"'));
 assert.equal(ex.image_url,originalBase+asset,'Do not mutate exercise data');
}
assert.equal(ctx.resolveExercisePhotoUrl({image_url:originalBase+'unknown.svg'},'female'),originalBase+'unknown.svg');
assert.equal(ctx.resolveExercisePhotoUrl({image_url:'https://personal.example/image.jpg'},'female'),'https://personal.example/image.jpg');
const pairFixture=process.env.VIC_EXERCISE_FIXTURE?JSON.parse(fs.readFileSync(process.env.VIC_EXERCISE_FIXTURE,'utf8')):null;
if(pairFixture){assert.equal(pairFixture.length,146);assert(pairFixture.every(x=>paired.some(([asset])=>asset===x.asset)));}
vm.runInContext("let currentProfile={id:'trainer',role:'trainer'},clients=[{id:'p',gender:'male'},{id:'l',gender:'female'},{id:'u',gender:'other'}]",ctx);
assert.equal(ctx.exercisePhotoSexForClient('p'),'male');assert.equal(ctx.exercisePhotoSexForClient('l'),'female');assert.equal(ctx.exercisePhotoSexForClient('u'),'');assert.equal(ctx.exercisePhotoSexForClient('missing'),'');
vm.runInContext("currentProfile={id:'p',role:'client',exercisePhotoSex:'male'}",ctx);
assert.equal(ctx.exercisePhotoSexForClient('p'),'male');assert.equal(ctx.exercisePhotoSexForClient('l'),'','Do not use another client profile');
vm.runInContext("currentProfile={id:'l',role:'client',exercisePhotoSex:'female'}",ctx);
assert.equal(ctx.exercisePhotoSexForClient('l'),'female');assert.equal(ctx.exercisePhotoSexForClient('p'),'','Account switching cannot inherit prior sex');
vm.runInContext("currentProfile=null",ctx);assert.equal(ctx.exercisePhotoSexForClient('l'),'');
assert.match(html,/exerciseThumbHtml\(ex,'',exercisePhotoSexForClient\(r\.client_id\)\)/);
assert.match(html,/exerciseThumbHtml\(ex,'',exercisePhotoSexForClient\(routine\.client_id\)\)/);
assert.match(html,/exerciseThumbHtml\(ex,'',routineEditorPhotoSex\(\)\)/);
assert.match(html,/async function routineSyncVolumeProfileForClient\(\)\{\s*refreshRoutineExercisePhotos\(\)/);
assert.match(html,/select\('current_weight_kg,goal,sex'\)/);
console.log('PASS profile photos: 131 paired image paths; per-client isolation, unknown values and personal photos retained');

(async()=>{
 const {Window}=await import('happy-dom');
 const dom=new Window({settings:{disableJavaScriptEvaluation:false}});
 try{
  dom.document.head.innerHTML='<style>'+html.match(/<style>([\s\S]*?)<\/style>/)[1]+'</style>';
  dom.document.body.innerHTML=library.map(ex=>ctx.exerciseThumbHtml(ex)).join('');
  assert.equal(dom.document.querySelectorAll('.exercise-thumb img').length,library.length);
  assert.equal(dom.document.querySelectorAll('.exercise-thumb svg').length,0);
  dom.document.body.innerHTML=ctx.exerciseThumbHtml({name:'Curl bayesiano',image_url:'https://vicbangfit.test/photo.png'});
  const img=dom.document.querySelector('img'),fallback=dom.document.querySelector('.exercise-photo-status');
  assert(img&&fallback.textContent==='Cargando…');assert(!img.classList.contains('is-ready'));
  // Verify the exact handlers without fetching a production image.
  dom.eval('(function(){'+img.getAttribute('onload')+'})').call(img);
  assert(img.classList.contains('is-ready'));
  dom.eval('(function(){'+img.getAttribute('onerror')+'})').call(img);
  assert(!img.classList.contains('is-ready')&&img.hidden);assert(!fallback.hidden);assert.equal(fallback.textContent,'Sin foto');
  // Switching the selected client redraws only the thumbnails, not the prescription.
  const [asset,sex]=paired[0]; const photoExercise={id:'ex1',name:'Ejercicio',image_url:originalBase+asset};
  dom.document.body.innerHTML='<select id="routineClient"><option value="p">Paul</option><option value="l">Laura</option></select><div id="routineBuilderModal"><div class="routine-exercise-row"><div class="re-thumb"></div><select class="re-exercise"><option value="ex1">Ejercicio</option></select><input class="re-sets" value="4"><input class="re-rest" value="90"></div></div>';
  ctx.document=dom.document;ctx.routineExerciseLibrary=[photoExercise];vm.runInContext("currentProfile={id:'trainer',role:'trainer'}",ctx);
  for(const [id,target] of [['p','male'],['l','female'],['p','male']]){
   dom.document.getElementById('routineClient').value=id;ctx.refreshRoutineExercisePhotos();
   assert.equal(dom.document.querySelector('.re-thumb img').getAttribute('src'),(sex===target?originalBase:counterpartBase)+asset);
   assert.equal(dom.document.querySelector('.re-sets').value,'4');assert.equal(dom.document.querySelector('.re-rest').value,'90');
  }
  ctx.document=undefined;
  assert.match(html,/\.exercise-thumb-photo\{[^}]*opacity:0/);
  assert.match(html,/\.exercise-thumb-photo\.is-ready:not\(\[hidden\]\)\{opacity:1\}/);
 }finally{await dom.happyDOM.close()}
 console.log('PASS DOM: '+library.length+' exercise photo thumbnails, no logos, neutral fallback and photo state handlers.');
 if(process.argv.includes('--unit'))return;
 const browser=await chromium.launch({headless:true});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  // Real CSS + rendering helper, independent of login and production data.
  await page.setContent('<style>'+html.match(/<style>([\s\S]*?)<\/style>/)[1]+'</style><div id="examples" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:8px"></div><div class="exercise-library-card" id="photo"></div><div class="re-thumb" id="broken"></div><div class="workout-exercise-head" id="slow"></div>');
  await page.addScriptTag({content:code});
  const photo='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="green"/></svg>');
  await page.route('https://vicbangfit.test/broken.png',r=>r.abort());
  let pending;
  await page.route('https://vicbangfit.test/slow.png',r=>new Promise(resolve=>{pending=()=>{r.abort().finally(resolve)}}));
  await page.evaluate(({checks,photo})=>{
   document.getElementById('examples').innerHTML=Object.keys(checks).map(name=>'<div class="exercise-routine-line" style="font-size:11px">'+exerciseThumbHtml({name})+'<span>'+escHtml(name)+'</span></div>').join('');
   document.getElementById('photo').innerHTML=exerciseThumbHtml({name:'Press inclinado',image_url:photo});
   document.getElementById('broken').innerHTML=exerciseThumbHtml({name:'Curl femoral sentado',image_url:'https://vicbangfit.test/broken.png'});
   document.getElementById('slow').innerHTML=exerciseThumbHtml({name:'Hip thrust',image_url:'https://vicbangfit.test/slow.png'});
  },{checks,photo});
  await page.waitForFunction(()=>document.querySelector('#photo img').classList.contains('is-ready'));
  await page.waitForFunction(()=>document.querySelector('#broken img').hidden);
  assert.equal(await page.locator('#photo img').evaluate(el=>getComputedStyle(el).opacity),'1');
  assert.equal(await page.locator('#broken .exercise-photo-status').isVisible(),true);
  assert.equal(await page.locator('#slow .exercise-photo-status').isVisible(),true);
  assert.equal(await page.locator('#slow img').evaluate(el=>getComputedStyle(el).opacity),'0');
  if(pending)pending();
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:844});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   for(const [sel,size] of [['#photo',width<=620?68:76],['#broken',42],['#slow',58]]){
    const box=await page.locator(sel+' .exercise-thumb').boundingBox();assert.equal(box.width,size);assert.equal(box.height,size);
   }
  }
  await page.setViewportSize({width:390,height:844});
  if(process.env.VIC_ICON_SCREENSHOT)await page.screenshot({path:process.env.VIC_ICON_SCREENSHOT,fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: '+library.length+' exercise photos, neutral fallback, valid/missing/slow image, responsive thumbs.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
