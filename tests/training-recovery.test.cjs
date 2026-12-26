const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8');
const context=vm.createContext({smartNorm:s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),smartClamp:(n,a,b)=>Math.max(a,Math.min(b,n))});
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
vm.runInContext(section('function smartBaseSplit(','function smartLimitationsNote(')+section('const SMART_BIG_MUSCLES=','function smartRenderVolumeSummary(')+section('function smartExerciseSecondaryMuscles(','function routineEditorRecoveryDays(')+section('function smartMakeSetData(','async function smartPlanToRoutineBuilder('),context);
const run=s=>vm.runInContext(s,context);
const plain=x=>JSON.parse(JSON.stringify(x));
function assess(days,hours=72,expected={}){return plain(context.smartInspectRecovery(days,hours,expected));}
function plan(days,system='recommended',frequency=2,text='',hours=72){return context.smartSplit(days,system,[],'male',frequency,text,hours)}
function groupDays(split){return split.map(d=>({...d,exerciseCount:d.muscles.length,loads:context.smartRecoveryMuscleLoad(d.muscles)}))}
// Calendar gaps are circular; recovery uses actual weekday selection, not the ordinal session number.
assert.equal(context.smartRecoveryGap(1,7),24);
assert.equal(context.smartRecoveryGap(1,4),72);
assert.equal(context.smartRecoveryGap(1,5),72);
for(const system of ['recommended','upper_lower','ppl']){
 const n=system==='upper_lower'?4:system==='ppl'?6:5;
 const split=plan(n,system);
 assert.equal(new Set(split.map(d=>d.weekday)).size,n);
 assert.equal(assess(groupDays(split)).conflicts.length,0,system);
 assert.equal(Object.entries(split.requestedFrequency).filter(([m,t])=>split.filter(d=>d.muscles.includes(m)).length!==t).length,0,system);
}
const pinned=plan(2,'custom',2,'Lunes: Pecho, Tríceps, Bíceps\nMartes: Espalda, Bíceps');
assert.deepEqual(plain(pinned.map(d=>d.weekday)),[1,2]);
assert.deepEqual(plain(pinned.map(d=>d.muscles)),[['Pecho','Tríceps','Bíceps'],['Espalda','Bíceps']]);
assert.ok(assess(groupDays(pinned)).conflicts.some(c=>c.muscle==='Bíceps'&&c.direct&&c.gap===24));
const movable=plan(2,'custom',2,'Día 1: Pecho Tríceps\nDía 2: Pecho Tríceps');
assert.equal(context.smartRecoveryGap(movable[0].weekday,movable[1].weekday),72);
assert.equal(assess(groupDays(movable)).conflicts.length,0);
const weekend=plan(2,'custom',2,'Lunes: Bíceps\nDomingo: Bíceps');
assert.ok(assess(groupDays(weekend)).conflicts.some(c=>c.gap===24));
assert.equal(assess(groupDays(plan(3,'custom',3,'Día 1: Pecho\nDía 2: Pecho\nDía 3: Pecho',72)),72).conflicts.length,2);
assert.equal(assess(groupDays(plan(3,'custom',3,'Día 1: Pecho\nDía 2: Pecho\nDía 3: Pecho',48)),48).conflicts.length,0);
// An impossible PPL/F2 calendar must report legs instead of adding them to a push/pull day.
const five=plan(5,'ppl');
assert.equal(five.filter(d=>d.muscles.includes('Cuádriceps')).length,1);
assert.equal(five.requestedFrequency.Cuádriceps,2);
assert.ok(five.filter(d=>d.name.startsWith('Empuje')||d.name.startsWith('Tirón')).every(d=>!d.muscles.includes('Cuádriceps')));
assert.ok(assess(groupDays(five),72,{Cuádriceps:{frequency:2,sets:16}}).issues.some(i=>i.includes('1/2')));
// Antagonist automatic reordering preserves each group combination, without silently adding arms.
for(const d of plan(5,'antagonist'))if(d.name==='Pecho + bíceps')assert.deepEqual(plain(d.muscles.filter(m=>m!=='Abdominales')),['Pecho','Bíceps']);
// Actual exercise names resolve significant secondary work, except isolation movements.
const library=[{id:'p',name:'Press banca con barra',muscle_group:'Pecho'},{id:'a',name:'Aperturas en polea',muscle_group:'Pecho'},{id:'j',name:'Jalón al pecho',muscle_group:'Espalda'},{id:'pu',name:'Pullover en polea',muscle_group:'Espalda'},{id:'b',name:'Curl inclinado',muscle_group:'Bíceps'},{id:'t',name:'Extensión de tríceps en polea',muscle_group:'Tríceps'},{id:'s',name:'Sentadilla con barra',muscle_group:'Cuádriceps'},{id:'r',name:'Peso muerto rumano',muscle_group:'Femoral'}];
function real(day,ids,sets=4,rir=1){return {weekday:day,...context.smartRecoveryExerciseLoads(ids.map(exercise_id=>({exercise_id,sets,rir})),library)}}
const indirect=assess([real(1,['p']),real(2,['t'])]);
assert.ok(indirect.conflicts.some(c=>c.muscle==='Tríceps'&&!c.direct&&c.gap===24));
assert.equal(indirect.weekly.Tríceps.frequency,1);assert.equal(indirect.weekly.Tríceps.sets,4);assert.equal(indirect.weekly.Tríceps.indirect,2);
assert.equal(assess([real(1,['a']),real(2,['t'])]).conflicts.length,0);
assert.equal(assess([real(1,['p'],4,5),real(2,['t'])]).conflicts.length,0);
assert.ok(assess([real(1,['j']),real(2,['b'])]).conflicts.some(c=>c.muscle==='Bíceps'));
assert.equal(assess([real(1,['pu']),real(2,['b'])]).conflicts.length,0);
assert.ok(assess([real(1,['s']),real(2,['r'])]).conflicts.some(c=>c.muscle==='Glúteos'&&!c.direct));
assert.ok(assess([real(1,['b','b'])]).issues.some(x=>x.includes('duplicados')));
assert.equal(assess([real(1,['b']),real(1,['b'])]).weekly.Bíceps.frequency,1);
assert.ok(assess([real(null,['b']),real(1,['b'])]).missingSchedule);
assert.ok(assess([{weekday:1,exerciseCount:0,loads:{}}]).issues.some(i=>i.includes('sin ejercicios')));
// A complete library honors exact F1 weekly targets rather than capping every set at 3.
context.fixture=Array.from({length:5},(_,i)=>({id:'c'+i,name:'Pectoral '+i,muscle_group:'Pecho',equipment:'Máquina'}));
run('let routineExerciseLibrary=fixture');
const f1=plan(1,'custom',1,'Día 1: Pecho');context.f1=f1;
assert.equal(run("smartBuildDayExercises(f1[0],f1,'advanced',smartPrescription('muscle','advanced'),90,[],'male','standard',false).reduce((n,r)=>n+r.sets.length,0)"),16);
assert.equal(run("smartBuildDayExercises(f1[0],f1,'advanced',smartPrescription('muscle','advanced'),90,[{muscle:'Pecho',bonus:2}],'male','standard',true).reduce((n,r)=>n+r.sets.length,0)"),17);
console.log('PASS recovery: circular week, fixed and optimized days, F3 feasibility, separate systems, direct/indirect work, real series, frequency, duplicates, incomplete library and empty sessions.');
