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
 run(`currentProfile={id:'coach',role:'trainer'};clients=[{id:'athlete-a',gender:'male'},{id:'athlete-b',gender:'female'}];routineExerciseLibrary=[{id:'hack',name:'Sentadilla hack',muscle_group:'Cuádriceps',image_url:VIC_EXERCISE_BASE_PHOTOS+'sentadilla-hack.svg'},{id:'squat',name:'Sentadilla trasera',muscle_group:'Cuádriceps',image_url:VIC_EXERCISE_BASE_PHOTOS+'sentadilla-trasera.svg'},{id:'curl',name:'Curl femoral',muscle_group:'Isquiotibiales'}];document.getElementById('routineClient').innerHTML='<option value="athlete-a">Atleta A</option><option value="athlete-b">Atleta B</option>';document.getElementById('routineDays').innerHTML='';routineDayCounter=0;addRoutineDay();`);
 let row=one('.routine-exercise-row');
 const field=n=>row.querySelector('.re-'+n);const set=(key,v)=>{field(key).value=String(v);field(key).dispatchEvent(new win.Event('change',{bubbles:true}))};
 const getNotes=()=>run('routinePrescriptionForRow(document.querySelector(".routine-exercise-row"))');
 const parse=notes=>JSON.parse(run(`JSON.stringify(parseExercisePrescription(${JSON.stringify(notes)}))`));
 assert(row.querySelector('.routine-isometry').hidden);assert.equal(field('min').disabled,false);
 set('technique','isometric_timed');assert(!row.querySelector('.routine-isometry').hidden);assert(field('min').disabled);assert.equal(field('sets').value,'3');
 set('sets',4);set('iso-mode','biserie');assert(!field('min').disabled);assert(!row.querySelector('.iso-pair-field').hidden);assert.equal(run('routineIsometryFromRow(document.querySelector(".routine-exercise-row"))'),null);
 set('exercise','hack');set('iso-pair','squat');set('iso-angle',90);set('iso-joint','knee');set('iso-position','Espalda apoyada en la pared');set('iso-seconds',30);set('min',12);set('max',12);set('rest',120);set('notes','Mantener control');
 const biserie=getNotes(),parsed=parse(biserie);assert.equal(parsed.isometry.mode,'biserie');assert.equal(parsed.isometry.pair.id,'squat');assert.equal(parsed.isometry.angle,90);assert.equal(parsed.notes,'Mantener control');assert.match(parsed.detail,/Sin descanso.*Sentadilla trasera.*30 segundos.*90° de rodilla/);assert.match(parsed.detail,/Descansa al terminar ambos ejercicios/);
 assert.equal(row.querySelector('.iso-pair-preview img').getAttribute('src'),run("resolveExercisePhotoUrl(routineExerciseLibrary[1],'male')"));
 run("document.getElementById('routineClient').value='athlete-b';refreshRoutineExercisePhotos()");assert.equal(row.querySelector('.iso-pair-preview img').getAttribute('src'),run("resolveExercisePhotoUrl(routineExerciseLibrary[1],'female')"));
 for(const mode of ['last','each','rep','independent']){set('iso-mode',mode);set('iso-seconds',mode==='rep'?3:30);const p=parse(getNotes());assert.equal(p.isometry.mode,mode);assert.equal('pair' in p.isometry,false);assert.equal(field('min').disabled,mode==='independent');assert.match(p.detail,mode==='last'?/última serie/:mode==='each'?/cada serie/:mode==='rep'?/cada repetición/:/En cada serie/)}
 set('iso-seconds',0);assert.equal(run('routineIsometryFromRow(document.querySelector(".routine-exercise-row"))'),null);set('iso-seconds',30);set('iso-angle',181);assert.equal(run('routineIsometryFromRow(document.querySelector(".routine-exercise-row"))'),null);set('iso-angle',90);
 set('iso-load','machine');set('iso-kg',22.5);assert.match(parse(getNotes()).detail,/22.5 kg/);set('iso-load','body');assert.equal(parse(getNotes()).isometry.kg,null);
 const hold=getNotes();assert.equal(parse(hold).isometry.mode,'independent');
 // Legacy technique and notes parse and render without migration or timer.
 const legacy=run("buildExercisePrescription('isometric','10 segundos a mi manera','nota anterior')");assert.equal(parse(legacy).detail,'10 segundos a mi manera');assert.equal(parse(legacy).isometry,undefined);
 set('technique','isometric');assert(!field('min').disabled&&row.querySelector('.routine-isometry').hidden);assert.match(field('technique-detail').value,/10 segundos/);
 // Reopen an assigned exercise: exact notes, details, pair, reps, series and rest survive.
 run(`document.querySelector('.routine-exercises').innerHTML='';addRoutineExercise(document.querySelector('.routine-day-editor'),{exercise_id:'hack',notes:${JSON.stringify(biserie)},rest_seconds:120,sets:Array.from({length:4},()=>({target_reps_min:12,target_reps_max:12,target_rir:2}))})`);
 row=one('.routine-exercise-row');assert.equal(getNotes(),biserie);assert.equal(field('sets').value,'4');assert.equal(field('rest').value,'120');assert.equal(field('min').value,'12');
 // Indexed cloud-draft fields and class-keyed local recovery copies both round-trip.
 run(`window.draft=collectPlanningSnapshot('training');window.recovery=routineRecoveryFields(document.querySelector('.routine-exercise-row'));document.querySelector('.routine-exercises').innerHTML='';addRoutineExercise(document.querySelector('.routine-day-editor'));planningApplyFields(document.querySelector('.routine-exercise-row'),draft.days[0].exercises[0].fields);syncRoutineIsometry(document.querySelector('.routine-exercise-row'))`);
 row=one('.routine-exercise-row');assert.equal(getNotes(),biserie);assert(!row.querySelector('.iso-pair-field').hidden);
 run(`document.querySelector('.routine-exercises').innerHTML='';addRoutineExercise(document.querySelector('.routine-day-editor'));routineApplyRecoveryFields(document.querySelector('.routine-exercise-row'),recovery);syncRoutineIsometry(document.querySelector('.routine-exercise-row'))`);
 row=one('.routine-exercise-row');assert.equal(getNotes(),biserie);
 // Add an independent exercise and persist through the actual bulk saver.
 run(`addRoutineExercise(document.querySelector('.routine-day-editor'),{exercise_id:'squat',notes:${JSON.stringify(hold)},sets:[{target_reps_min:null,target_reps_max:null,target_rir:null},{target_reps_min:null,target_reps_max:null,target_rir:null}]});routineRequest=q=>q`);
 await run("createRoutineContentsBulk('routine',[document.querySelector('.routine-day-editor')])");
 const writes=win.saved.workout_exercises,sets=win.saved.workout_sets;assert.equal(writes.length,2);assert.equal(writes[0].notes,biserie);assert.equal(parse(writes[1].notes).isometry.mode,'independent');
 assert(sets.filter(s=>s.workout_exercise_id===writes[0].id).every(s=>s.target_reps_min===12&&s.target_reps_max===12));assert(sets.filter(s=>s.workout_exercise_id===writes[1].id).every(s=>s.target_reps_min===null&&s.target_reps_max===null&&s.target_rir===null));
 assert.equal(run(`formatRoutineSetMeta([{set_number:1},{set_number:2}],${JSON.stringify(hold)})`),'2 × 30 s de isometría');
 // Actual client session: pair photo and live countdown, no phantom reps or auto completion.
 run(`currentProfile={id:'athlete-b',role:'client',exercisePhotoSex:'female'};activeWorkoutSession={id:'session',started_at:new Date().toISOString()};activeWorkoutDay={routine:{id:'routine',client_id:'athlete-b',trainer_id:'coach',name:'Piernas'},day:{exercises:[{id:'first',exercise_id:'hack',name:'Sentadilla hack',notes:${JSON.stringify(biserie)},rest_seconds:120,sets:[{id:'dynamic',set_number:1,target_reps_min:12,target_reps_max:12}]},{id:'second',exercise_id:'squat',name:'Sentadilla',notes:${JSON.stringify(hold)},sets:[{id:'static',set_number:1,target_reps_min:null,target_reps_max:null}]}]}};document.getElementById('workoutSessionModal').classList.add('open');renderWorkoutSession()`);
 const timers=[...win.document.querySelectorAll('.iso-timer')];assert.equal(timers.length,2);assert.equal(timers[0].querySelector('.iso-timer-output').textContent,'00:30');assert.match(one('#workoutSessionBody .iso-pair-card').textContent,/A2.*Sentadilla trasera/);
 const staticRow=one('[data-set-id="static"]'),dynamicRow=one('[data-set-id="dynamic"]');assert.equal(staticRow.querySelector('.wl-reps').type,'hidden');assert.equal(dynamicRow.querySelector('.wl-reps').type,'number');assert.match(staticRow.textContent,/30 s.*90°/);
 win.timers=timers;run('toggleIsometryTimer(timers[0])');assert.equal(timers[0].querySelector('.iso-timer-toggle').textContent,'Pausar');run('toggleIsometryTimer(timers[1])');assert.match(timers[0].querySelector('.iso-timer-status').textContent,/pausa/i);assert.equal(run('activeIsometryTimer.el===timers[1]'),true);
 run('resetIsometryTimer(timers[1]);timers[1].dataset.remaining="50";toggleIsometryTimer(timers[1])');await new Promise(r=>setTimeout(r,200));assert.equal(timers[1].querySelector('.iso-timer-output').textContent,'00:00');assert.match(timers[1].querySelector('.iso-timer-status').textContent,/completado/);assert(!staticRow.querySelector('.wl-done').checked);
 staticRow.querySelector('.wl-done').checked=true;await run('saveWorkoutProgress(false)');const log=win.requests.filter(x=>x.action==='upsert').at(-1).payload.find(x=>x.workout_set_id==='static');assert.equal(log.reps_completed,null);assert.equal(log.rir_actual,null);assert.equal(log.completed,true);
 run('toggleIsometryTimer(timers[1]);closeWorkoutSession()');assert.equal(run('activeIsometryTimer'),null);
 console.log('PASS configurable isometry: 5 modes, validation, 90° and 30 s, paired profile photos, legacy compatibility, active/draft recovery, real bulk persistence, timers and completion without fictitious reps');
 }finally{await win.happyDOM.abort();win.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
