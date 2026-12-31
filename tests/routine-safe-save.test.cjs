const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8');
const sql=fs.readFileSync('db/routine-safe-save.sql','utf8');
const block=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const controls={routineClient:{value:'client'},routineModalTitle:{},routineModalCopy:{},saveRoutineBtn:{},saveRoutineAsDraftBtn:{}};
const activation={};
const ctx=vm.createContext({
 document:{getElementById:id=>controls[id],querySelector:()=>activation,querySelectorAll:()=>[]}
});
vm.runInContext(`
 let trainerRoutines=[{id:'active',status:'active',client_id:'client'}],editingRoutineId='active',routineReplacementSourceId=null;
 const planningDraftState={training:null};
 let cleared=false;
 function routineClearEditorIds(){cleared=true;}
 ${block('function routineStartReplacement(', 'async function saveRoutineAsNewDraft(')}
 ${block('function routineEditingActivePlan(', 'function planningFields(')}
 ${block('function clientDayWorkouts(', 'function renderClientDayTraining(')}
 function nutritionDateISO(d){return d.toISOString().slice(0,10);}
`,ctx);
const run=s=>vm.runInContext(s,ctx);
run('routinePlanningSaveUI()');
assert.equal(controls.saveRoutineBtn.textContent,'Guardar cambios en activa');
assert.equal(activation.hidden,true);
assert.equal(run("routineStartReplacement('active')"),true);
assert.equal(run('editingRoutineId'),null);
assert.equal(run('routineReplacementSourceId'),'active');
assert.equal(run('cleared'),true);
assert.equal(controls.saveRoutineBtn.textContent,'Guardar borrador');
assert.equal(activation.hidden,false);
assert.equal(run("clientDayWorkouts([{status:'active',start_date:'2026-01-01',end_date:'2026-01-28',days:[{name:'Flexible'}]}],new Date('2026-12-31T12:00:00Z')).hasDays"),true);
const save=block('async function saveRoutine(activate=false)', 'function formatKgValue(');
assert.match(save,/if\(!activate&&!routineEditingActivePlan\(\)\).*savePlanningDraft\('training'\)/);
assert.match(save,/if\(!activate&&existingRoutine\?\.status==='active'&&!confirm\(/);
assert.match(save,/if\(wasEditing&&!activate&&existingRoutine\?\.status==='active'\)[\s\S]*?sb\.rpc\('save_active_routine_changes'[\s\S]*?createdInBulk=true;\s*\}else if\(wasEditing\)/);
const generate=block('function generateRoutineStructureFromBuilder(', 'function addRoutineDay(');
assert.match(generate,/if\(existing>0&&applyMode==='reorganize'\)[\s\S]*?routineStartReplacement\(source.id\)[\s\S]*?routineReorganizeCurrentExercises/);
assert.match(sql,/if not app_private\.routine_is_complete\(r.id\) then raise exception 'Borrador incompleto/);
assert.match(sql,/create trigger guard_active_routine_contents before insert or update or delete/);
assert.doesNotMatch(sql.slice(sql.indexOf('create or replace function app_private.process_routine_blocks'),sql.indexOf('create or replace function app_private.guard_active_routine_contents')),/update public.routines/);
console.log('PASS safe separation, explicit active confirmation, atomic RPC dispatch, expiry continuity and activation guard');
