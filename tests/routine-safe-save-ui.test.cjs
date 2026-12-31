const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
(async()=>{
 const {Window}=await import('happy-dom');const window=new Window({url:'https://vicbangfit.test',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
 const html=fs.readFileSync('web/index.html','utf8'),scripts=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(m=>!m[1].includes('module')&&m[2].trim());
 window.document.write(html.replace(/<script[^>]*>[\s\S]*?<\/script>/g,''));window.scrollTo=()=>{};window.confirm=()=>true;
 const ctx=vm.createContext(window),run=s=>vm.runInContext(s,ctx);const el=id=>window.document.getElementById(id),one=s=>window.document.querySelector(s);
 run(`window.requests=[];window.rows=[];window.live={};window.fail=false;window.supabase={createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){},startAutoRefresh(){},stopAutoRefresh(){}},
 functions:{invoke:async()=>({data:{}})},rpc:async(name,args)=>{requests.push({rpc:name,args});if(name==='activate_private_plan'){const table=args.p_kind==='nutrition'?'nutrition_plans':'supplement_plans';for(const row of live[table]||[])row.status=row.id===args.p_plan_id?'active':'archived';}return {error:null};},channel(){return {on(){return this},subscribe(){return this}}},removeChannel(){},
 from(table){const q={table,action:'select',filters:[]};return {
 select(){return this},insert(payload){q.action='insert';q.payload=payload;return this},update(payload){q.action='update';q.payload=payload;return this},delete(){q.action='delete';return this},eq(k,v){q.filters.push([k,v]);return this},order(){return this},limit(){return this},in(){return this},is(){return this},
 maybeSingle(){return this.execute(true)},single(){return this.execute(true)},then(resolve,reject){return this.execute(false).then(resolve,reject)},
 async execute(single){if(window.writeGate&&q.action!=='select')await window.writeGate;window.requests.push(q);if(window.fail&&q.action!=='select')return {error:{message:'Sin conexión'}};const storage=table==='planning_drafts'?window.rows:(window.live[table]||=[]);let matches=storage.filter(r=>q.filters.every(([k,v])=>r[k]===v));
 if(q.action==='insert'){matches=(Array.isArray(q.payload)?q.payload:[q.payload]).map(payload=>({id:crypto.randomUUID(),...payload}));storage.push(...matches)}
 if(q.action==='update')matches.forEach(r=>Object.assign(r,q.payload));
 if(q.action==='delete')window.rows=window.rows.filter(r=>!matches.includes(r));
 return {data:JSON.parse(JSON.stringify(single?(matches[0]||null):matches)),error:null};}
 }}
 }}};`);
 for(const s of scripts)run(s[2]);
 run(`currentProfile={id:'trainer',role:'trainer'};clients=[{id:'laura',name:'Laura',full_name:'Laura',services:{nutrition:true}}];trainerContentClientId='laura';
 nutritionLoadSafetyProfile=async()=>nutritionProfileBlank();loadRoutineExerciseLibrary=async()=>{};routineSyncVolumeProfileForClient=async()=>{};
 routineExerciseLibrary=[{id:'squat',name:'Sentadilla',muscle_group:'Cuádriceps',image_url:'https://vicbangfit.test/squat.jpg'},{id:'press',name:'Press inclinado con mancuernas',muscle_group:'Pecho',image_url:'https://vicbangfit.test/incline.jpg'}];`);

 window.live.routines=[{id:'active',client_id:'laura',trainer_id:'trainer',name:'Original',goal:null,status:'active',block_number:1,updated_at:'2026-12-30T00:00:00Z'}];
 const day={id:'d1',routine_id:'active',day_number:1,name:'Pecho',is_archived:false};
 const exercise={id:'e1',workout_day_id:'d1',exercise_id:'press',name:'Press inclinado con mancuernas',exercise_order:1,rest_seconds:90,is_archived:false};
 const set={id:'s1',workout_exercise_id:'e1',set_number:1,target_reps_min:8,target_reps_max:12,target_rir:2,is_archived:false};
 window.live.workout_days=[day];window.live.workout_exercises=[exercise];window.live.workout_sets=[set];
 run(`trainerRoutines=[{...live.routines[0],days:[{...live.workout_days[0],exercises:[{...live.workout_exercises[0],sets:[live.workout_sets[0]]}]}]}];
 routineRequest=q=>q;verifyRoutineSavedState=async()=>{};confirmSharedRoutineSave=async()=>true;loadTrainerRoutines=async()=>{};
 routineConfirmRecovery=()=>true;routineRenderRecoveryReview=()=>null;
 sb.rpc=async(name,args)=>{requests.push({rpc:name,args});return {data:args.p_routine_id,error:null}};`);
 await run("openEditRoutine('active',true)");
 assert.equal(el('saveRoutineBtn').textContent,'Guardar cambios en activa');
 // Declining the active-edit confirmation must not write anything.
 window.confirm=()=>false;window.requests=[];await run('saveRoutine()');
 assert.equal(window.requests.some(q=>q.rpc||(q.action&&q.action!=='select')),false);
 // Confirming a live change sends a single RPC, with the original IDs.
 window.confirm=()=>true;window.requests=[];one('.re-sets').value='2';await run('saveRoutine()');
 const calls=window.requests.filter(q=>q.rpc==='save_active_routine_changes');
 assert.equal(calls.length,1);
 assert.equal(calls[0].args.p_routine_id,'active');
 assert.equal(calls[0].args.p_days[0].id,'d1');assert.equal(calls[0].args.p_days[0].exercises[0].id,'e1');
 assert.equal(calls[0].args.p_days[0].exercises[0].sets,2);
 assert.equal(window.requests.some(q=>q.action&&q.action!=='select'),false);
 // Wait for the realtime mutation debounce to finish, just as the real UI does.
 await new Promise(resolve=>setTimeout(resolve,1300));
 // A separate draft keeps existing rows completely untouched.
 await run("openEditRoutine('active',true)");window.requests=[];window.rows=[];
 await run('saveRoutineAsNewDraft()');
 assert.equal(window.rows.length,1);assert.equal(window.rows[0].snapshot.replacementSourceId,'active');
 assert.equal(window.rows[0].snapshot.days[0].id,null);
 assert.equal(window.rows[0].snapshot.days[0].exercises[0].dataset.weId||'','');
 assert.equal(window.live.routines[0].status,'active');
 assert.equal(window.requests.some(q=>q.action&&q.action!=='select'&&q.table!=='planning_drafts'),false);
 assert.equal(el('saveRoutineBtn').textContent,'Guardar borrador');
 console.log('PASS routine UI: cancel, explicit atomic edit, private separate draft, original assignment unchanged');
 await window.happyDOM.abort();
})().catch(err=>{console.error(err);process.exit(1)});
