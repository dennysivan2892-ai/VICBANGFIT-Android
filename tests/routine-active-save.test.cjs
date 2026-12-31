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
 // A never-activated diet resumes in the full editor and saves to the same draft.
 run(`openNutritionBuilder('laura');document.getElementById('nutritionPlanName').value='Guadalupe draft';
 document.getElementById('nutritionCalories').value='1800';document.getElementById('nutritionProtein').value='120';
 document.getElementById('nutritionCarbs').value='240';document.getElementById('nutritionFat').value='40';
 document.querySelectorAll('.nutrition-meal-foods').forEach(el=>el.value='Arroz 80 g\\nPechuga de pollo 100 g\\nAceite de oliva 15 g');`);
 // Slow connections show progress, preserve disabled fields, and reject duplicate saves.
 const originalDisabled=el('nutritionClient').disabled;
 el('nutritionClient').disabled=true;
 let releaseWrite;window.writeGate=new Promise(resolve=>{releaseWrite=resolve});
 const pendingSave=run('saveNutritionPlan()');
 assert.equal(el('nutritionBuilderModal').inert,true);
 assert.equal(el('saveNutritionBtn').textContent,'Guardando…');
 assert.match(el('nutritionBuilderMsg').textContent,/Guardando borrador/);
 await run('saveNutritionPlan()');
 releaseWrite();await pendingSave;window.writeGate=null;
 assert.equal(el('nutritionBuilderModal').inert,false);
 assert.equal(el('nutritionBuilderModal').hasAttribute('aria-busy'),false);
 assert.equal(el('nutritionClient').disabled,true);
 el('nutritionClient').disabled=originalDisabled;
 assert.equal(window.rows.length,1);
 const editableDraft=window.rows[0].id;
 await run(`closeNutritionBuilder();openPlanningDraft('nutrition','${editableDraft}')`);
 assert.equal(el('nutritionCurrentAdjustment').hidden,false);assert.equal(el('nutritionCurrentAdjustment').open,true);
 assert.equal(el('nutritionEditorReview').hidden,false);assert.equal(run('nutritionEditingPlanId'),null);
 assert.match(el('nutritionModalTitle').textContent,/Editar dieta.*borrador/);
 assert.ok(one('.nutrition-editor-food-tools button'));assert.equal(el('nutritionQuickProtein').value,'120');
 run(`document.getElementById('nutritionQuickWeight').value='60';nutritionQuickSyncKg();document.getElementById('nutritionQuickProteinKg').value='2.5';nutritionQuickKgChanged('Protein');nutritionQuickPreview();nutritionQuickApply();`);
 assert.ok(Number(el('nutritionProtein').value)>120);const changed=one('.nutrition-meal-foods').value;
 await run('saveNutritionPlan()');assert.equal(window.rows.length,1);assert.equal(window.rows[0].id,editableDraft);
 await run(`closeNutritionBuilder();openPlanningDraft('nutrition','${editableDraft}')`);
 assert.equal(one('.nutrition-meal-foods').value,changed);assert.ok(Number(el('nutritionQuickProtein').value)>120);
 assert.equal(window.requests.some(q=>q.action!=='select'&&q.table!=='planning_drafts'),false);
 run('closeNutritionBuilder()');window.rows=[];window.requests=[];
 // Unfinished raw food lines and empty meals persist, without live-plan writes.
 run(`openNutritionBuilder('laura');document.getElementById('nutritionPlanName').value='Laura · en preparación';document.querySelector('.nutrition-meal-foods').value='Arroz pendiente de cantidad';document.querySelector('#nutritionGlobalRules .nutrition-rules-enabled').checked=true;document.querySelector('#nutritionGlobalRules [data-nutrition-group="fruit"]').checked=true;`);
 await run('saveNutritionPlan()');assert.equal(window.rows.length,1);assert.equal(window.requests.some(q=>q.action!=='select'&&q.table!=='planning_drafts'),false);
 const dietId=window.rows[0].id;
 await run(`closeNutritionBuilder();openPlanningDraft('nutrition','${dietId}')`);
 assert.equal(one('.nutrition-meal-foods').value,'Arroz pendiente de cantidad');assert.equal(el('nutritionPlanName').value,'Laura · en preparación');assert.equal(window.document.querySelectorAll('#nutritionMealEditors .nutrition-meal-editor').length,3);assert.equal(one('#nutritionGlobalRules [data-nutrition-group="fruit"]').checked,true);
 await run('saveNutritionPlan()');window.fail=true;await run('saveNutritionPlan()');window.fail=false;
 assert.equal(window.rows.length,1);assert.match(el('nutritionBuilderMsg').textContent,/Sin conexión/);
 window.rows[0].version++;await run('saveNutritionPlan()');assert.match(el('nutritionBuilderMsg').textContent,/otro dispositivo/);run('closeNutritionBuilder()');
 // Half-written supplement rows and notes survive even without a name or dose.
 await run('openSupplementBuilder()');el('suppClient').value='laura';one('.supp-trainer-notes').value='Revisar mañana';await run('saveSupplementPlan()');
 const suppId=window.rows.find(r=>r.kind==='supplements').id;
 await run(`closeSupplementBuilder();openPlanningDraft('supplements','${suppId}')`);assert.equal(one('.supp-trainer-notes').value,'Revisar mañana');assert.equal(one('.supp-name').value,'');run('closeSupplementBuilder()');
 // Unnamed routines preserve set counts, technical notes and cardio.
 await run('openRoutineBuilder(true)');el('routineClient').value='laura';el('routineName').value='';one('.re-sets').value='4';one('.re-notes').value='Revisar técnica';run("setRoutineCardioEnabled(document.querySelector('.routine-day-editor'),true)");one('.routine-cardio-minutes').value='23';await run('saveRoutine()');
 one('.re-exercise').value='press';one('.re-exercise').dispatchEvent(new window.Event('change',{bubbles:true}));await run('saveRoutine()');
 const trainingId=window.rows.find(r=>r.kind==='training').id;
 await run(`closeRoutineBuilder();openPlanningDraft('training','${trainingId}')`);assert.equal(one('.re-sets').value,'4');assert.equal(one('.re-notes').value,'Revisar técnica');assert.equal(one('.routine-cardio-minutes').value,'23');
 assert.equal(one('.re-exercise').value,'press');assert.equal(one('.re-thumb img').getAttribute('src'),'https://vicbangfit.test/incline.jpg');assert.equal(one('.re-thumb img').getAttribute('alt'),'Press inclinado con mancuernas');
 assert.equal(window.requests.some(q=>q.action!=='select'&&q.table!=='planning_drafts'),false);
 // Activation validates completeness, leaving an incomplete draft private.
 await run(`openPlanningDraft('nutrition','${dietId}')`);await run("publishPlanningDraft('nutrition')");
 assert.equal(window.requests.some(q=>q.action!=='select'&&q.table!=='planning_drafts'),false);assert.equal(window.rows.some(r=>r.id===dietId),true);
 // Complete plans activate through the real saver and only then retire the private draft.
 run('closeRoutineBuilder();closeNutritionBuilder();loadTrainerNutrition=async()=>{};loadTrainerSupplements=async()=>{};openNutritionBuilder("laura")');
 el('nutritionPlanName').value='Dieta completa';for(const meal of window.document.querySelectorAll('.nutrition-meal-foods'))meal.value='Arroz 80 g';
 await run('publishPlanningDraft("nutrition")');
 assert.equal(window.live.nutrition_plans[0].status,'active');assert.equal(window.live.nutrition_meals.length,3);assert.equal(window.live.nutrition_foods.length,3);
 assert.equal(window.rows.some(r=>r.name==='Dieta completa'),false);assert.equal(el('nutritionBuilderModal').style.display,'none');
 run('vicDataMutationDepth=0');await run(`openPlanningDraft('supplements','${suppId}')`);one('.supp-name').value='Creatina';one('.supp-dose').value='5 g';await run('publishPlanningDraft("supplements")');
 assert.equal(window.live.supplement_plans[0].status,'active');assert.equal(window.live.supplement_items[0].supplement_name,'Creatina');assert.equal(window.rows.some(r=>r.id===suppId),false);
 run('vicDataMutationDepth=0');

 // An active routine uses the live save path without activation or notification.
 window.live.routines=[{id:'active',client_id:'laura',trainer_id:'trainer',name:'Activa',goal:null,status:'active',updated_at:'2026-12-30T00:00:00Z'}];
 window.calls=[];
 run(`trainerRoutines=[{...live.routines[0],days:[]}];editingRoutineId='active';planningResetDraft('training');
 document.getElementById('routineName').value='Activa';document.getElementById('routineGoal').value='';
 document.getElementById('routineClient').value='laura';
 routinePlanningSaveUI();
 routineRequest=q=>q;routineWritePool=async()=>{};verifyRoutineSavedState=async()=>{calls.push('verified')};
 confirmSharedRoutineSave=async()=>true;loadTrainerRoutines=async()=>{};
 sb.rpc=async(name,args)=>{calls.push(name);return {data:name==='save_active_routine_changes'?args.p_routine_id:null,error:null}};
 sb.functions={invoke:async()=>{calls.push('notification');return {data:{},error:null}}};`);
 assert.equal(el('saveRoutineBtn').textContent,'Guardar cambios en activa');
 assert.equal(one('#routineBuilderModal .planning-activate').hidden,true);
 const draftsBefore=window.rows.length;
 await run('saveRoutine()');await Promise.resolve();
 assert.equal(window.rows.length,draftsBefore);
 assert.equal(window.live.routines[0].status,'active');
 assert.ok(window.calls.includes('verified'));assert.ok(window.calls.includes('save_active_routine_changes'));
 assert.equal(window.calls.includes('activate_routine_block'),false);
 assert.equal(window.calls.includes('notification'),false);
 // A recovered local copy may contain IDs from a partial save. IDs that are
 // no longer active in the current day must be cleared so the retry inserts
 // the complete exercise instead of silently updating zero rows.
 const recoveryRow=one('.routine-exercise-row');
 recoveryRow.dataset.weId='stale-exercise';recoveryRow.dataset.setIds='["stale-set"]';
 run('reconcileRoutineRecoveryRowIds([document.querySelector(".routine-exercise-row")],[{id:"another-active-exercise"}])');
 assert.equal(recoveryRow.dataset.weId,'');assert.equal(recoveryRow.dataset.setIds,'[]');
 recoveryRow.dataset.weId='active-exercise';recoveryRow.dataset.setIds='["active-set"]';
 run('reconcileRoutineRecoveryRowIds([document.querySelector(".routine-exercise-row")],[{id:"active-exercise"}])');
 assert.equal(recoveryRow.dataset.weId,'active-exercise');assert.equal(recoveryRow.dataset.setIds,'["active-set"]');
 run(`editingRoutineId='active';planningDraftState.training={id:'private',version:1};routinePlanningSaveUI()`);
 assert.equal(el('saveRoutineBtn').textContent,'Guardar borrador');
 assert.equal(one('#routineBuilderModal .planning-activate').hidden,false);
 // Regression: opening an active routine and using 'Generar una rutina nueva'
 // must construct an independent private draft, not archive its current days.
 const original={id:'active',client_id:'laura',trainer_id:'trainer',name:'Activa',goal:null,status:'active',block_number:1};
 const originalDay={id:'old-day',routine_id:'active',day_number:1,name:'Pecho',is_archived:false};
 const originalExercise={id:'old-ex',workout_day_id:'old-day',exercise_id:'press',name:'Press inclinado con mancuernas',exercise_order:1,rest_seconds:90,is_archived:false};
 const originalSet={id:'old-set',workout_exercise_id:'old-ex',set_number:1,target_reps_min:8,target_reps_max:12,target_rir:2,is_archived:false};
 window.live.routines=[original];window.live.workout_days=[originalDay];window.live.workout_exercises=[originalExercise];window.live.workout_sets=[originalSet];
 window.rows=[];window.requests=[];window.calls=[];
 run("vicDataMutationDepth=0;localStorage.clear();trainerRoutines=[{...live.routines[0],days:[{...live.workout_days[0],exercises:[{...live.workout_exercises[0],sets:[live.workout_sets[0]]}]}]}];planningResetDraft('training')");
 await run("openEditRoutine('active',true)");
 assert.equal(one('.routine-day-editor').dataset.dayId,'old-day');
 assert.equal(el('saveRoutineBtn').textContent,'Guardar cambios en activa');
 assert.equal(el('saveRoutineAsDraftBtn').hidden,false);
 // A manual adjustment can also be saved as a new independent draft.
 one('.re-notes').value='Pendiente de revisar';
 await run('saveRoutineAsNewDraft()');
 assert.equal(window.rows.length,1);assert.equal(window.rows[0].snapshot.replacementSourceId,'active');
 assert.equal(window.rows[0].snapshot.days[0].id,null);
 assert.equal(window.rows[0].snapshot.days[0].exercises[0].dataset.weId||'','');
 assert.equal(original.status,'active');
 assert.equal(window.requests.some(q=>q.action!=='select'&&q.table!=='planning_drafts'),false);
 // Older cloud drafts can still contain the active ID and its exercise IDs.
 // Opening one must detach those IDs before any save or activation.
 const legacy=window.rows[0];
 legacy.source_id='active';legacy.snapshot.sourceId='active';delete legacy.snapshot.replacementSourceId;
 legacy.snapshot.days[0].id='old-day';legacy.snapshot.days[0].exercises[0].dataset.weId='old-ex';legacy.snapshot.days[0].exercises[0].dataset.setIds='["old-set"]';
 await run("closeRoutineBuilder();localStorage.clear();openPlanningDraft('training','"+legacy.id+"')");
 assert.equal(run('editingRoutineId'),null);assert.equal(run('routineReplacementSourceId'),'active');
 assert.equal(one('.routine-day-editor').dataset.dayId,'');assert.equal(one('.routine-exercise-row').dataset.weId,'');
 await run('saveRoutine()');assert.equal(legacy.source_id,null);assert.equal(legacy.snapshot.replacementSourceId,'active');
 // Start another independent test from the active editor.
 await run("closeRoutineBuilder();localStorage.clear();openEditRoutine('active',true)");
 window.rows=[];window.requests=[];
 el('routineAutoApplyMode').value='replace';el('routineAutoSystem').value='custom';
 el('routineAutoDays').value='1';el('routineAutoFrequency').value='1';el('routineAutoLevel').value='advanced';el('routineAutoExerciseStyle').value='standard';el('routineCustomSplit').value='Día 1: Pecho';
 let confirmation='';window.confirm=msg=>{confirmation=msg;return false};
 run('generateRoutineStructureFromBuilder()');
 assert.match(confirmation,/borrador separado/);assert.equal(run('editingRoutineId'),'active');assert.equal(one('.routine-day-editor').dataset.dayId,'old-day');
 window.confirm=()=>true;run('generateRoutineStructureFromBuilder()');
 assert.equal(run('editingRoutineId'),null);assert.equal(run('routineReplacementSourceId'),'active');
 assert.equal(el('saveRoutineBtn').textContent,'Guardar borrador');
 assert.equal(el('saveRoutineAsDraftBtn').hidden,true);
 assert.equal(one('#routineBuilderModal .planning-activate').hidden,false);
 assert.equal(el('routineClient').disabled,true);
 assert.match(el('routineModalCopy').textContent,/anterior sigue activa/);
 assert.ok([...window.document.querySelectorAll('.routine-day-editor')].every(d=>!d.dataset.dayId));
 assert.ok([...window.document.querySelectorAll('.routine-exercise-row')].every(r=>!r.dataset.weId&&JSON.parse(r.dataset.setIds||'[]').length===0));
 const generatedCount=window.document.querySelectorAll('#routineDays .routine-exercise-row').length;assert.ok(generatedCount>0);
 const oldData=JSON.stringify([originalDay,originalExercise,originalSet]);
 await run('saveRoutine()');
 assert.equal(window.rows.length,1);const replacementId=window.rows[0].id;
 assert.equal(window.rows[0].source_id,null);assert.equal(window.rows[0].snapshot.replacementSourceId,'active');
 assert.equal(window.requests.some(q=>q.action!=='select'&&q.table!=='planning_drafts'),false);
 assert.equal(original.status,'active');
 // Local recovery from the original routine must resume the replacement as
 // private, and repeated saving reuses the same draft identity.
 await run("closeRoutineBuilder();openEditRoutine('active')");
 assert.equal(run('editingRoutineId'),null);assert.equal(run('routineReplacementSourceId'),'active');
 await run('saveRoutine()');assert.equal(window.rows.length,1);assert.equal(window.rows[0].id,replacementId);
 // The server draft can be reopened on another device without local state.
 await run("closeRoutineBuilder();localStorage.clear();openPlanningDraft('training','"+replacementId+"')");
 assert.equal(run('editingRoutineId'),null);assert.equal(run('routineReplacementSourceId'),'active');
 assert.equal(window.document.querySelectorAll('#routineDays .routine-exercise-row').length,generatedCount);
 assert.equal(JSON.stringify([originalDay,originalExercise,originalSet]),oldData);
 // Run the real bulk-create path, simulate a failed verification, and assert
 // that the previous routine remains untouched and no activation is called.
 run(`routineConfirmRecovery=()=>true;window.rejectVerify=true;verifyRoutineSavedState=async(id,expected)=>{
  const days=live.workout_days.filter(d=>d.routine_id===id);
  if(!days.length)throw new Error('Días no guardados');
  if(live.workout_exercises.filter(e=>days.some(d=>d.id===e.workout_day_id)).length!==expected.reduce((n,d)=>n+d.exercises.length,0))throw new Error('Ejercicios incompletos');
  calls.push('verified');if(rejectVerify)throw new Error('Verificación interrumpida');
 };
 sb.rpc=async(name,args)=>{calls.push(name);if(name==='activate_routine_block'){
  const target=live.routines.find(r=>r.id===args.p_routine_id);
  if(!target||target.status!=='draft')throw new Error('Intento de activar una rutina incorrecta');
  for(const r of live.routines)if(r.client_id===target.client_id&&r.status==='active')r.status='completed';
  target.status='active';
 }return {error:null}};`);
 await run("publishPlanningDraft('training')");
 assert.equal(window.live.routines.length,2);
 const staged=window.live.routines.find(r=>r.id!=='active');assert.equal(staged.status,'draft');assert.equal(staged.previous_routine_id,'active');assert.equal(staged.block_number,2);
 assert.equal(original.status,'active');assert.equal(JSON.stringify([originalDay,originalExercise,originalSet]),oldData);
 assert.equal(window.calls.includes('activate_routine_block'),false);
 // Retry the same draft, not a second parent; activate only after verification.
 window.rejectVerify=false;run("vicDataMutationDepth=0");await run("publishPlanningDraft('training')");await Promise.resolve();
 assert.equal(window.live.routines.length,2);assert.equal(original.status,'completed');assert.equal(staged.status,'active');
 assert.equal(JSON.stringify([originalDay,originalExercise,originalSet]),oldData);
 assert.equal(window.calls.filter(c=>c==='activate_routine_block').length,1);assert.equal(window.calls.filter(c=>c==='notification').length,1);
 // A stale client cache cannot write active changes to a now-inactive block.
 run("vicDataMutationDepth=0;trainerRoutines=[{...live.routines[0],status:'active',days:[]}];editingRoutineId='active';planningResetDraft('training');document.getElementById('routineClient').value='laura';document.getElementById('routineName').value='No sobrescribir'");
 const writesBefore=window.requests.filter(q=>q.action!=='select').length;
 await run('saveRoutine()');assert.equal(window.requests.filter(q=>q.action!=='select').length,writesBefore);
 assert.match(el('routineMsg').textContent,/cambió de estado/);
 await window.happyDOM.abort();window.close();console.log('PASS active edits, independent replacement drafts, local/cloud recovery, failed verification, safe activation, stale-state guard');
})().catch(e=>{console.error(e);process.exitCode=1});
