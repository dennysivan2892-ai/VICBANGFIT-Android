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

 run(`currentProfile={id:'coach',role:'trainer'};clients=[{id:'athlete',gender:'female'}];routineExerciseLibrary=[{id:'press',name:'Press hombros en máquina',muscle_group:'Hombros'},{id:'plate',name:'Elevación frontal con disco',muscle_group:'Hombros'},{id:'curl',name:'Curl bíceps',muscle_group:'Bíceps'},{id:'extension',name:'Extensión de tríceps',muscle_group:'Tríceps'}];document.getElementById('routineClient').innerHTML='<option value="athlete">Atleta</option>';document.getElementById('routineDays').innerHTML='';routineDayCounter=0;addRoutineDay();`);
 const rows=()=>[...win.document.querySelectorAll('.routine-exercise-row')];
 const field=(i,name)=>rows()[i].querySelector('.re-'+name);
 const set=(i,k,v)=>{field(i,k).value=String(v);field(i,k).dispatchEvent(new win.Event('change',{bubbles:true}))};
 const invoke=code=>run(code);
 set(0,'technique','biserie');assert.equal(one('.routine-biserie-panel').hidden,false);
 invoke("routineLinkBiserie(document.querySelector('.routine-exercise-row'),true)");
 assert.equal(rows().length,2);assert.equal(field(1,'exercise').value,'');
 assert.match(invoke("routineEditorBiserieProblem(document.querySelector('.routine-day-editor'))"),/Revisa la biserie/);
 set(1,'exercise','plate');set(0,'sets',4);set(1,'rest',120);
 assert.equal(field(0,'rest').value,'0');assert(field(0,'rest').disabled);assert(field(1,'sets').disabled);assert.equal(field(1,'sets').value,'4');
 assert.equal(invoke("routineEditorBiserieProblem(document.querySelector('.routine-day-editor'))"),'');
 invoke("addRoutineExercise(document.querySelector('.routine-day-editor'),{exercise_id:'curl'});addRoutineExercise(document.querySelector('.routine-day-editor'),{exercise_id:'extension'})");
 set(2,'technique','biserie');invoke("routineLinkBiserie(document.querySelectorAll('.routine-exercise-row')[2],false)");
 assert.equal(invoke("routineEditorBiserieProblem(document.querySelector('.routine-day-editor'))"),'');
 invoke("moveRoutineExercise(document.querySelector('.routine-exercise-row'),1)");
 assert.deepEqual(rows().map(r=>r.querySelector('.re-exercise').value),['curl','extension','press','plate']);
 invoke("moveRoutineExercise(document.querySelectorAll('.routine-exercise-row')[2],-1)");
 assert.deepEqual(rows().map(r=>r.querySelector('.re-exercise').value),['press','plate','curl','extension']);
 // Cloud and local draft controls are preserved and restored.
 invoke(`window.draft=collectPlanningSnapshot('training');window.fields=Array.from(document.querySelectorAll('.routine-exercise-row')).map(r=>routineRecoveryFields(r));document.querySelector('.routine-exercises').innerHTML='';for(const ex of draft.days[0].exercises){const r=addRoutineExercise(document.querySelector('.routine-day-editor'));planningApplyFields(r,ex.fields);syncRoutineIsometry(r);}refreshRoutineExerciseOrder(document.querySelector('.routine-exercises'));`);
 assert.equal(invoke("routineEditorBiserieProblem(document.querySelector('.routine-day-editor'))"),'');assert.equal(field(1,'sets').value,'4');assert.equal(field(0,'rest').value,'0');
 invoke(`document.querySelector('.routine-exercises').innerHTML='';for(const f of fields){const r=addRoutineExercise(document.querySelector('.routine-day-editor'));routineApplyRecoveryFields(r,f);syncRoutineIsometry(r);}refreshRoutineExerciseOrder(document.querySelector('.routine-exercises'));`);
 assert.equal(invoke("routineEditorBiserieProblem(document.querySelector('.routine-day-editor'))"),'');
 // Pair with an independently timed hold on the same exercise.
 set(1,'exercise','press');assert.match(invoke("routineEditorBiserieProblem(document.querySelector('.routine-day-editor'))"),/isometría/);
 set(1,'technique','isometric_timed');set(1,'iso-seconds',25);set(1,'iso-angle',90);set(1,'iso-joint','shoulder');
 assert.equal(invoke("routineEditorBiserieProblem(document.querySelector('.routine-day-editor'))"),'');
 // Persist both linked exercises and their individual workout sets with zero rest for A1.
 invoke("routineRequest=q=>q");await invoke("createRoutineContentsBulk('routine',[document.querySelector('.routine-day-editor')])");
 const written=win.saved.workout_exercises,sets=win.saved.workout_sets;
 assert.equal(written.length,4);assert.equal(written[0].rest_seconds,0);assert.equal(written[1].rest_seconds,120);
 const getNotes=i=>JSON.parse(invoke('JSON.stringify(parseExercisePrescription('+JSON.stringify(written[i].notes)+'))'));
 assert.equal(getNotes(0).biserie.key,getNotes(1).biserie.key);assert.equal(getNotes(1).biserie.role,'a2');assert.equal(getNotes(1).isometry.angle,90);
 assert.equal(sets.filter(s=>s.workout_exercise_id===written[0].id).length,4);assert.equal(sets.filter(s=>s.workout_exercise_id===written[1].id).length,4);
 win.routineRows=written.map((e,i)=>({...e,name:['Press','Isometría','Curl','Extensión'][i],sets:sets.filter(s=>s.workout_exercise_id===e.id)}));
 invoke(`currentProfile={id:'athlete',role:'client',exercisePhotoSex:'female'};activeWorkoutSession={id:'session',started_at:new Date().toISOString()};activeWorkoutDay={routine:{id:'routine',client_id:'athlete',trainer_id:'coach',name:'Biseries'},day:{exercises:routineRows}};renderWorkoutSession();`);
 assert.equal(win.document.querySelectorAll('.routine-biserie-group').length,2);
 assert.equal(win.document.querySelectorAll('.biserie-round').length,7);
 assert.equal(win.document.querySelectorAll('.iso-timer').length,4);
 const logs=[...win.document.querySelectorAll('.workout-log-row')];assert.equal(logs.length,14);
 assert.equal(logs[0].dataset.setId,win.routineRows[0].sets[0].id);assert.equal(logs[1].dataset.setId,win.routineRows[1].sets[0].id);assert.equal(logs[1].querySelector('.wl-reps').type,'hidden');
 logs[0].querySelector('.wl-done').checked=true;logs[1].querySelector('.wl-done').checked=true;await invoke('saveWorkoutProgress(false)');
 assert.equal(win.requests.filter(x=>x.action==='upsert').at(-1).payload.filter(x=>x.completed).length,2);
 invoke("currentProfile={id:'coach',role:'trainer'};routineUnlinkBiserie(document.querySelector('.routine-exercise-row'))");
 assert.equal(rows().length,4);assert.equal(field(0,'rest').value,'90');assert.equal(field(0,'technique').value,'normal');assert.equal(field(1,'sets').disabled,false);
 console.log('PASS real biserie linking, antagonists, ordering, drafts, independent isometry, bulk persistence and separate round logging');
 }finally{await win.happyDOM.abort();win.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
