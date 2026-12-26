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
const checks={'Press inclinado con barra':'incline-press','Press cerrado':'close-grip-press','Cruce de poleas alto':'crossover','Remo Pendlay':'bent-row','Dominadas neutras':'pullup','Jalón con brazos rectos':'straight-pull','Curl femoral sentado':'leg-curl-seated','Curl femoral tumbado':'leg-curl','Curl bayesiano':'bayesian-curl','Curl martillo':'hammer-curl','Elevación frontal con disco':'front-raise','Elevación lateral en polea':'lateral-raise','Extensión de tríceps en polea':'pushdown','Extensión por encima de la cabeza con cuerda':'overhead-triceps','Hip thrust unilateral':'hip-thrust','Abducción de cadera en polea':'abduction-cable','Aducción de cadera en máquina':'adduction','Sentadilla búlgara':'split-squat','Elevación de gemelos en prensa':'calf-press','Plancha frontal':'plank','Plancha lateral':'side-plank','Elevación de piernas colgado':'hanging-leg','Bicicleta estática':'bike'};
for(const [name,type] of Object.entries(checks))assert.equal(ctx.exerciseIconType({name}),type,name);
for(const ex of expansion){assert.notEqual(ctx.exerciseIconType(ex),'strength',ex.name);assert.match(ctx.exerciseVisual(ex),/<svg.*data-exercise-icon="[a-z-]+"/,ex.name)}
assert.equal(ctx.exerciseIconType({name:'Ejercicio personal',muscle_group:'Glúteos'}),'bridge');
assert.equal(ctx.exerciseIconType({name:'Ejercicio personalizado'}),'strength');
assert.doesNotMatch(ctx.exerciseThumbHtml({name:'<script>alert(1)</script>',image_url:'"><script>'}),/<script>/);
const library=process.env.VIC_EXERCISE_FIXTURE?JSON.parse(fs.readFileSync(process.env.VIC_EXERCISE_FIXTURE,'utf8')):expansion;
const types=new Set(library.map(ex=>ctx.exerciseIconType(ex)));
for(const ex of library){assert.notEqual(ctx.exerciseIconType(ex),'strength',ex.name);assert.match(ctx.exerciseVisual(ex),/<svg/,ex.name)}
(async()=>{
 const {Window}=await import('happy-dom');
 const dom=new Window({settings:{disableJavaScriptEvaluation:false}});
 try{
  dom.document.head.innerHTML='<style>'+html.match(/<style>([\s\S]*?)<\/style>/)[1]+'</style>';
  dom.document.body.innerHTML=library.map(ex=>ctx.exerciseThumbHtml(ex)).join('');
  assert.equal(dom.document.querySelectorAll('.exercise-thumb svg').length,library.length);
  for(const svg of dom.document.querySelectorAll('.exercise-pictogram')){assert.equal(svg.namespaceURI,'http://www.w3.org/2000/svg');assert(svg.querySelector('path,circle,rect'))}
  dom.document.body.innerHTML=ctx.exerciseThumbHtml({name:'Curl bayesiano',image_url:'https://vicbangfit.test/photo.png'});
  const img=dom.document.querySelector('img'),fallback=dom.document.querySelector('.exercise-icon');
  assert(img&&fallback.querySelector('svg'));assert(!img.classList.contains('is-ready'));
  // Verify the exact handlers without fetching a production image.
  dom.eval('(function(){'+img.getAttribute('onload')+'})').call(img);
  assert(img.classList.contains('is-ready'));
  dom.eval('(function(){'+img.getAttribute('onerror')+'})').call(img);
  assert(!img.classList.contains('is-ready')&&img.hidden);assert(!fallback.hidden);
  assert.match(html,/\.exercise-thumb-photo\{[^}]*opacity:0/);
  assert.match(html,/\.exercise-thumb-photo\.is-ready:not\(\[hidden\]\)\{opacity:1\}/);
 }finally{await dom.happyDOM.close()}
 console.log('PASS DOM: '+library.length+' exercises, '+types.size+' movement icon types, all SVGs, group/unknown fallbacks and photo state handlers.');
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
  assert.equal(await page.locator('#broken .exercise-pictogram').isVisible(),true);
  assert.equal(await page.locator('#slow .exercise-pictogram').isVisible(),true);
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
  console.log('PASS: '+library.length+' exercises, '+types.size+' movement icon types, group/unknown fallbacks, valid/missing/slow image, responsive thumbs.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
