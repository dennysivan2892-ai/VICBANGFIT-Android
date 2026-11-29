const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');

(async()=>{
 const {Window}=await import('happy-dom');
 const window=new Window({url:'https://vicbangfit.test',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
 const html=fs.readFileSync('web/index.html','utf8');
 const scripts=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(m=>!m[1].includes('module')&&m[2].trim());
 window.document.write(html.replace(/<script[^>]*>[\s\S]*?<\/script>/g,''));
 window.scrollTo=()=>{};window.confirm=()=>true;
 const ctx=vm.createContext(window),run=s=>vm.runInContext(s,ctx);
 run(`window.supabase={createClient(){return {
  auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){},startAutoRefresh(){},stopAutoRefresh(){}},
  functions:{invoke:async()=>({data:{},error:null})},rpc:async()=>({data:null,error:null}),
  channel(){return {on(){return this},subscribe(){return this}}},removeChannel(){},
  from(){return {select(){return this},insert(){return this},update(){return this},delete(){return this},eq(){return this},order(){return this},limit(){return this},in(){return this},is(){return this},maybeSingle:async()=>({data:null,error:null}),single:async()=>({data:null,error:null}),then(resolve){return Promise.resolve({data:[],error:null}).then(resolve)}}}
 }}};`);
 for(const script of scripts)run(script[2]);
 run(`routineExerciseLibrary=[{id:'press',name:'Press inclinado',muscle_group:'Pecho'}];routineDayCounter=0;document.getElementById('routineDays').innerHTML='';addRoutineDay();`);
 const row=window.document.querySelector('.routine-exercise-row');
 const technique=row.querySelector('.re-technique'),detail=row.querySelector('.re-technique-detail');

 technique.value='dropset';technique.dispatchEvent(new window.Event('change',{bubbles:true}));
 assert.match(detail.value,/última serie/i);assert.match(detail.value,/20%/);assert.match(detail.value,/3 bajadas/i);

 technique.value='rest_pause';technique.dispatchEvent(new window.Event('change',{bubbles:true}));
 assert.match(detail.value,/15 segundos/i);assert.match(detail.value,/fallo técnico/i);

 detail.value='Pauta personalizada del entrenador';detail.dispatchEvent(new window.Event('input',{bubbles:true}));
 assert.equal(detail.value,'Pauta personalizada del entrenador');

 technique.value='triset';technique.dispatchEvent(new window.Event('change',{bubbles:true}));
 assert.match(detail.value,/dos siguientes/i);assert.match(detail.value,/tres ejercicios/i);

 const saved=run(`buildExercisePrescription('triset',document.querySelector('.re-technique-detail').value,'Cuidar la postura')`);
 const parsed=run(`parseExercisePrescription(${JSON.stringify(saved)})`);
 assert.equal(parsed.technique,'triset');assert.match(parsed.detail,/tres ejercicios/i);assert.equal(parsed.notes,'Cuidar la postura');

 await window.happyDOM.abort();window.close();
 console.log('PASS technique selection adds editable client instructions and persists them');
})().catch(error=>{console.error(error);process.exitCode=1});
