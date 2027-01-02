const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
(async()=>{
 const {Window}=await import('happy-dom');
 const win=new Window({url:'https://vicbangfit.test',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
 try{
 const html=fs.readFileSync('web/index.html','utf8');const scripts=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(m=>!m[1].includes('module')&&m[2].trim());
 win.document.write(html.replace(/<script[^>]*>[\s\S]*?<\/script>/g,''));win.confirm=()=>true;win.scrollTo=()=>{};
 const ctx=vm.createContext(win),run=s=>vm.runInContext(s,ctx),one=s=>win.document.querySelector(s);
 run(`window.requests=[];window.saved={};let counter=0;
 window.supabase={createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){},startAutoRefresh(){},stopAutoRefresh(){}},
 functions:{invoke:async()=>({data:{}})},rpc:async()=>({error:null}),channel(){return{on(){return this},subscribe(){return this}}},removeChannel(){},
 from(table){const q={table,action:'select',payload:null};return {select(){return this},insert(p){q.action='insert';q.payload=p;return this},update(p){q.action='update';q.payload=p;return this},upsert(p){q.action='upsert';q.payload=p;return this},eq(){return this},is(){return this},order(){return this},limit(){return this},in(){return this},maybeSingle(){return this.exec(true)},single(){return this.exec(true)},then(a,b){return this.exec(false).then(a,b)},async exec(single){requests.push(q);if(q.action==='insert'){const rows=(Array.isArray(q.payload)?q.payload:[q.payload]).map(p=>({...p,id:'row'+(++counter)}));(saved[table]||=[]).push(...rows);return {data:single?rows[0]:rows,error:null}}return {data:single?null:[],error:null}}}}
 }}};`);
 for(const m of scripts)run(m[2]);


 run(`currentProfile={id:'coach',role:'trainer'};clients=[{id:'athlete',gender:'female'}];routineExerciseLibrary=[{id:'press',name:'Press hombros en máquina',muscle_group:'Hombros',equipment:'Máquina',image_url:VIC_EXERCISE_BASE_PHOTOS+'vic-new-7ca2e364-0d93-4c31-a7a5-33c1a6424b06.jpg'},{id:'plate',name:'Elevación frontal con disco',muscle_group:'Hombros',equipment:'Disco',image_url:'https://vicbangfit.test/plate.jpg'},{id:'curl',name:'Curl bíceps',muscle_group:'Bíceps',equipment:'Polea'},{id:'squat',name:'Sentadilla multipower',muscle_group:'Cuádriceps',equipment:'Multipower'},...Array.from({length:60},(_,i)=>({id:'extra-'+i,name:'Variante '+i,muscle_group:'Core',equipment:'Peso corporal'}))];document.getElementById('routineClient').innerHTML='<option value="athlete">Atleta</option>';document.getElementById('routineDays').innerHTML='';routineDayCounter=0;addRoutineDay();document.getElementById('routineBuilderModal').classList.add('open');`);
 const modal=one('#routineExercisePicker'),search=one('#routineExercisePickerSearch'),muscle=one('#routineExercisePickerMuscle'),row=one('.routine-exercise-row'),trigger=row.querySelector('.routine-picker-trigger'),select=row.querySelector('.re-exercise'),sets=row.querySelector('.re-sets');
 sets.value='5';row.querySelector('.re-rir').value='1';row.querySelector('.re-notes').value='Control técnico';
 run("openRoutineExercisePicker(document.querySelector('.routine-picker-trigger'))");
 assert(modal.classList.contains('open'));assert.equal(one('#routineBuilderModal').inert,true);
 assert.equal(win.document.querySelectorAll('.routine-picker-option').length,48);
 run('routineExercisePickerMore()');assert.equal(win.document.querySelectorAll('.routine-picker-option').length,64);
 search.value='press maquina';search.dispatchEvent(new win.Event('input',{bubbles:true}));run('routineExercisePickerReset()');
 assert.equal(win.document.querySelectorAll('.routine-picker-option').length,1);
 assert.match(one('.routine-picker-option').textContent,/Press hombros en máquina/);
 assert.equal(one('.routine-picker-option img').getAttribute('src'),run("VIC_EXERCISE_OTHER_PHOTOS+'vic-new-7ca2e364-0d93-4c31-a7a5-33c1a6424b06.jpg'"));
 search.value='';muscle.value='Bíceps';run('routineExercisePickerReset()');assert.equal(win.document.querySelectorAll('.routine-picker-option').length,1);assert.match(one('.routine-picker-option').textContent,/Curl bíceps/);assert.match(one('.routine-picker-option').textContent,/Sin foto/);
 run("chooseRoutineExercise('curl')");assert.equal(select.value,'curl');assert.equal(sets.value,'5');assert.equal(row.querySelector('.re-rir').value,'1');assert.equal(row.querySelector('.re-notes').value,'Control técnico');assert.equal(row.querySelector('.routine-picker-name').textContent,'Curl bíceps');assert.equal(one('#routineBuilderModal').inert,false);assert(!modal.classList.contains('open'));
 // Cancel without changing the selection.
 run("openRoutineExercisePicker(document.querySelector('.routine-picker-trigger'));closeRoutineExercisePicker()");assert.equal(select.value,'curl');
 // A2 is the same visual selector and changes the underlying exercise only.
 row.querySelector('.re-technique').value='biserie';row.querySelector('.re-technique').dispatchEvent(new win.Event('change',{bubbles:true}));
 run("routineLinkBiserie(document.querySelector('.routine-exercise-row'),true);openRoutineExercisePicker(document.querySelectorAll('.routine-exercise-row')[1].querySelector('.routine-picker-trigger'))");run("chooseRoutineExercise('plate')");
 assert.equal(win.document.querySelectorAll('.re-exercise')[1].value,'plate');assert.equal(win.document.querySelectorAll('.re-sets')[1].value,'5');
 // Legacy embedded isometry A2 also uses a visual picker.
 run("addRoutineExercise(document.querySelector('.routine-day-editor'))");
 const r3=win.document.querySelectorAll('.routine-exercise-row')[2];r3.querySelector('.re-technique').value='isometric_timed';r3.querySelector('.re-technique').dispatchEvent(new win.Event('change',{bubbles:true}));r3.querySelector('.re-iso-mode').value='biserie';r3.querySelector('.re-iso-mode').dispatchEvent(new win.Event('change',{bubbles:true}));
 win.third=r3;run("openRoutineExercisePicker(third.querySelector('.routine-iso-picker-trigger'),'re-iso-pair');chooseRoutineExercise('squat')");
 assert.equal(r3.querySelector('.re-iso-pair').value,'squat');assert.match(r3.querySelector('.routine-iso-picker-trigger').textContent,/Sentadilla multipower/);
 // Keep private draft indexes and local values stable.
 run("window.snap=collectPlanningSnapshot('training');window.fields=routineRecoveryFields(document.querySelector('.routine-exercise-row'));document.querySelector('.routine-exercises').innerHTML='';for(const data of snap.days[0].exercises){const r=addRoutineExercise(document.querySelector('.routine-day-editor'));planningApplyFields(r,data.fields);r.querySelector('.re-exercise').dispatchEvent(new Event('change'));syncRoutineIsometry(r);}refreshRoutineExerciseOrder(document.querySelector('.routine-exercises'));");
 assert.equal(one('.re-exercise').value,'curl');assert.equal(one('.routine-picker-name').textContent,'Curl bíceps');assert.equal(one('.re-sets').value,'5');assert.equal(win.document.querySelectorAll('.re-exercise')[1].value,'plate');
 console.log('PASS photo selector: gender photos, accent-insensitive search, muscle filter, pagination, missing photos, A2, cancellation, draft compatibility and preserved prescriptions');
 }finally{await win.happyDOM.abort();win.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
