const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8');
// Production normalization must recognize the accented names used by the real
// exercise library. A missing accent fold made several groups compare as null
// and allowed unrelated exercises to be selected.
{
 const canonicalCtx=vm.createContext({});
 const normStart=html.indexOf('function smartNorm(');
 const normEnd=html.indexOf('function smartMissingCustomMuscles(',normStart);
 vm.runInContext(html.slice(normStart,normEnd),canonicalCtx);
 for(const [input,expected] of Object.entries({
  'Pectoral':'Pecho','Tríceps':'Tríceps','Bíceps':'Bíceps',
  'Cuádriceps':'Cuádriceps','Glúteos':'Glúteos','Abducción':'Abductores'
 }))assert.equal(vm.runInContext(`smartCanonicalMuscle(${JSON.stringify(input)})`,canonicalCtx),expected,input);
}
const start=html.indexOf('const SMART_BIG_MUSCLES=');
const end=html.indexOf('function smartSetDistribution',start);
assert.ok(end>start);
const ctx=vm.createContext({smartClamp:(n,min,max)=>Math.max(min,Math.min(max,n))});
vm.runInContext(html.slice(start,end),ctx);
vm.runInContext(html.slice(html.indexOf('function smartExerciseSlots('),html.indexOf('function smartPlannedExerciseCount(')),ctx);
for(const level of ['beginner','intermediate','advanced']){
 for(const profile of ['male','female_lower','female_balanced']){
  for(const muscle of ['Pecho','Espalda','Cuádriceps','Femoral','Glúteos','Bíceps','Tríceps','Hombros','Gemelos','Abdominales']){
   const big=['Pecho','Espalda','Cuádriceps','Femoral','Glúteos'].includes(muscle);
   const weekly=muscle==='Abdominales'?4:big?(level==='beginner'?12:level==='intermediate'?14:16):(level==='beginner'?6:8);
   for(const frequency of [1,2,3]){
    Object.assign(ctx,{muscle,profile,level,frequency,days:Array.from({length:frequency},(_,i)=>({day:i+1,muscles:[muscle]}))});
    assert.equal(vm.runInContext('smartWeeklySeries(muscle,[],profile,level,frequency)',ctx),weekly);
    assert.equal(vm.runInContext('days.reduce((sum,day)=>sum+smartSessionSeries(muscle,day,days,[],profile,level),0)',ctx),weekly);
    assert.equal(vm.runInContext("days.reduce((sum,day)=>sum+smartSessionSeries(muscle,day,days,[{muscle,bonus:2}],profile,level),0)",ctx),weekly+2);
   }
  }
 }
}
assert.equal((html.match(/id="routineAutoLevel"/g)||[]).length,1);
assert.ok(html.indexOf('id="routineAutoLevel"')<html.indexOf('id="routineSystemBox"'));
assert.ok(html.includes("routineReorganizeCurrentExercises(split,level,customLimits,prescription,priorities,volumeProfile,exerciseStyle)"));
assert.ok(html.includes("const limit=enforceCustomLimits?smartCustomExerciseSlots(muscle,split,level):smartExerciseSlots"));
assert.ok(html.includes("ejercicios sobrantes retirados"));
assert.ok(html.includes("const customLimits=system==='custom'"));
console.log('PASS: all levels and profiles, exact weekly totals across sessions, editable priorities, prominent level selector.');
// Exercise selection must never fall back to complex lifts for a beginner.
const selection=html.slice(html.indexOf('const smartExercisePriority='),html.indexOf('async function smartPlanToRoutineBuilder'));
vm.runInContext("const smartNorm=s=>String(s||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();var smartCanonicalMuscle=v=>{const n=smartNorm(v);return n.includes('pectoral')||n.includes('pecho')?'Pecho':n.includes('espalda')?'Espalda':n.includes('hombro')||n.includes('deltoide')?'Hombros':n.includes('cuadriceps')?'Cuádriceps':n.includes('femoral')?'Femoral':n.includes('gluteo')?'Glúteos':n.includes('biceps')?'Bíceps':n.includes('triceps')?'Tríceps':n.includes('gemelo')?'Gemelos':n.includes('aductor')||n.includes('aduccion')?'Aductores':n.includes('abdom')?'Abdominales':null};var smartExerciseCanonicalMuscle=e=>{const n=smartCanonicalMuscle(e?.name),g=smartCanonicalMuscle(e?.muscle_group);return ['Abductores','Aductores','Gemelos','Abdominales'].includes(n)?n:g||n};let routineExerciseLibrary=[];"+selection,ctx);
const run=s=>vm.runInContext(s,ctx);
run(`routineExerciseLibrary=[
 {id:'rdl',name:'Peso muerto rumano',muscle_group:'Femoral',equipment:'Barra'},
 {id:'curl',name:'Curl femoral sentado',muscle_group:'Femoral',equipment:'Máquina'},
 {id:'squat',name:'Sentadilla con barra',muscle_group:'Cuádriceps',equipment:'Barra'},
 {id:'press',name:'Prensa de piernas',muscle_group:'Cuádriceps',equipment:'Máquina'},
 {id:'advanced',name:'Prensa unilateral',muscle_group:'Cuádriceps',equipment:'Máquina'}];`);
for(const day of [1,3,6]){
 assert.equal(run(`smartFindExerciseByMuscle('Femoral',new Set(),'beginner',${day}).id`),'curl');
 assert.equal(run(`smartFindExerciseByMuscle('Cuádriceps',new Set(),'beginner',${day}).id`),'press');
}
assert.equal(run("smartFindExerciseByMuscle('Femoral',new Set(['curl']),'beginner')"),null);
assert.equal(run("smartFindExerciseByMuscle('Cuádriceps',new Set(['press']),'beginner')"),null);
assert.equal(run("smartFindExerciseByMuscle('Femoral',new Set(),'intermediate').id"),'rdl');
assert.equal(run("smartFindExerciseByMuscle('Cuádriceps',new Set(),'advanced').id"),'squat');
const prescription=html.slice(html.indexOf('function smartPrescription('),html.indexOf('function smartLimitationsNote',html.indexOf('function smartPrescription(')));
// Read only the function, avoiding unrelated UI dependencies.
const match=prescription.match(/function smartPrescription[\s\S]*?\n}/);
vm.runInContext(match[0],ctx);
for(const goal of ['strength','muscle','fatloss','general'])assert.equal(run(`smartPrescription('${goal}','beginner').rir`),3);
const build=html.slice(html.indexOf('function smartSetDistribution('),html.indexOf('function smartRenderVolumeSummary('));
vm.runInContext(build+html.slice(html.indexOf('function smartMakeSetData('),html.indexOf('const smartExercisePriority=')),ctx);
// A short library keeps three sets per available exercise; unsafe alternatives stay out.
ctx.day={day:1,muscles:['Femoral']};
assert.equal(run("smartBuildDayExercises(day,[day],'beginner',smartPrescription('muscle','beginner'),90)[0].sets.length"),3);
assert.equal(run("smartBuildDayExercises(day,[day],'beginner',smartPrescription('muscle','beginner'),90).length"),1);
run("routineExerciseLibrary=routineExerciseLibrary.filter(e=>e.id!=='curl')");
assert.equal(run("smartBuildDayExercises(day,[day],'beginner',smartPrescription('muscle','beginner'),90).length"),0);
console.log('PASS: guided beginner exercises, no unsafe fallback, intermediate/advanced progression, RIR and complete set allocation.');

vm.runInContext(html.slice(html.indexOf('function smartBaseSplit('),html.indexOf('function smartPrescription(')),ctx);
for(const count of [3,4,5,6]){
 ctx.count=count;
 const split=run("smartSplit(count,'recommended',[{muscle:'Glúteos',frequency:2,bonus:1}],'female_lower')");
 for(const muscle of ['Glúteos','Cuádriceps','Femoral'])assert.equal(split.filter(d=>d.muscles.includes(muscle)).length,2);
 const core=split.filter(d=>d.muscles.includes('Abdominales'));
 assert.equal(core.length,2);
 if(count>=4)assert.ok(core.every(d=>!d.muscles.some(m=>['Glúteos','Cuádriceps','Femoral'].includes(m))));
 ctx.split=split;
 // A seven-exercise pull session is preferable to adding shoulders the day after push.
 assert.ok(run("split.every(d=>smartPlannedExerciseCount(d,split,[],'female_lower','advanced')===d.muscles.reduce((n,m)=>n+(m==='Abdominales'?1:SMART_BIG_MUSCLES.has(m)?4:2),0))"));
}
console.log('PASS: exact frequency two, core exercises away from leg days, complete lower-profile exercise counts.');

assert.ok(html.includes("select.value=data?.sex==='female'?'female_balanced':'male'"));
assert.ok(html.includes("const volumeProfile=o.sex==='female'?'female_balanced':'male'"));

// The automatic five-day option remains balanced at F2.
for(const system of ['recommended']){
 ctx.system=system;
 const split=run("smartSplit(5,system,[],'female_balanced',2)");
 for(const muscle of ['Pecho','Espalda','Hombros','Bíceps','Tríceps','Cuádriceps','Femoral','Glúteos','Gemelos','Aductores','Abdominales'])assert.equal(split.filter(d=>d.muscles.includes(muscle)).length,2,system+' '+muscle);
 ctx.split=split;
 assert.ok(run("split.every(d=>smartPlannedExerciseCount(d,split,[],'female_balanced','advanced')>=6&&smartPlannedExerciseCount(d,split,[],'female_balanced','advanced')<=18)"));
 assert.equal(run("split.reduce((n,d)=>n+smartSessionSeries('Abdominales',d,split,[],'female_balanced','advanced')*(d.muscles.includes('Abdominales')?1:0),0)"),4);
}
// Explicit systems must retain their selected identity instead of being
// replaced by the generic balanced five-day template.
const explicitFive={
 upper_lower:['Torso A','Pierna A','Torso B','Pierna B','Torso A 2'],
 ppl:['Empuje','Tirón','Pierna','Empuje 2','Tirón 2'],
 fullbody:['Full Body A','Full Body B','Full Body C','Full Body A 2','Full Body B 2'],
 antagonist:['Pecho + bíceps','Espalda + tríceps','Cuádriceps + femoral','Hombros + glúteos','Pecho + espalda'],
 bodypart:['Pecho + tríceps','Espalda + bíceps','Pierna completa','Hombros + abdomen','Torso mixto']
};
for(const [system,names] of Object.entries(explicitFive)){
 ctx.system=system;
 assert.deepEqual(Array.from(run("smartSplit(5,system,[],'female_balanced',2)").map(d=>d.name)).sort(),[...names].sort(),system);
}
// A custom split is literal: the number of appearances is the chosen frequency.
const custom=run("smartSplit(4,'custom',[],'male',2,'Día 1: Pecho + Bíceps\\nDía 2: Cuádriceps\\nDía 3: Espalda + Femoral\\nDía 4: Pecho + Glúteos')");
assert.deepEqual(Array.from(custom.map(d=>d.name)),['Pecho + Bíceps','Cuádriceps','Espalda + Femoral','Pecho + Glúteos']);
assert.equal(custom.filter(d=>d.muscles.includes('Pecho')).length,2);
assert.equal(custom.filter(d=>d.muscles.includes('Femoral')).length,1);
assert.equal(custom.filter(d=>d.muscles.includes('Cuádriceps')).length,1);
const noSeparator=run("smartSplit(2,'custom',[],'male',2,'Día 1: Pecho Tríceps\\nDía 2: Espalda Bíceps')");
assert.deepEqual(Array.from(noSeparator.map(d=>d.name)),['Pecho + Tríceps','Espalda + Bíceps']);
const aliases=run("smartSplit(3,'custom',[],'male',2,'Día 1: Tríceps Pectoral\\nDía 2: Deltoides anterior Femoral\\nDía 3: Torso')");
assert.deepEqual(Array.from(aliases.map(d=>d.name)),['Tríceps + Pecho','Hombros + Femoral','Pecho + Espalda + Hombros + Bíceps + Tríceps']);
assert.ok(html.includes("if(!candidates.length){omitted.push"));
// Explicit priorities override the general frequency without multiplying weekly sets.
for(const frequency of [1,2,3]){
 ctx.frequency=frequency;
 const split=run("smartSplit(5,'recommended',[{muscle:'Espalda',frequency:1,bonus:2}],'female_balanced',frequency)");
 assert.equal(split.filter(d=>d.muscles.includes('Espalda')).length,1);
 assert.equal(split.filter(d=>d.muscles.includes('Pecho')).length,frequency);
}
// Exercise style is independent of volume profile and retains the beginner filter.
run(`routineExerciseLibrary=[
 {id:'flat',name:'Press banca con barra',muscle_group:'Pecho'},
 {id:'incline',name:'Press inclinado con mancuernas',muscle_group:'Pecho'},
 {id:'machine',name:'Press en máquina',muscle_group:'Pecho'},
 {id:'pull',name:'Jalón al pecho',muscle_group:'Espalda'},
 {id:'row',name:'Remo con barra',muscle_group:'Espalda'}];`);
assert.equal(run("smartFindExerciseByMuscle('Pecho',new Set(),'advanced',1,'incline_pulldown',0).id"),'incline');
assert.equal(run("smartFindExerciseByMuscle('Pecho',new Set(),'advanced',5,'incline_pulldown',1).id"),'machine');
assert.equal(run("smartFindExerciseByMuscle('Espalda',new Set(),'advanced',1,'incline_pulldown',0).id"),'pull');
assert.equal(run("smartFindExerciseByMuscle('Pecho',new Set(['incline','machine']),'advanced',1,'incline_pulldown')"),null);
assert.equal(run("smartFindExerciseByMuscle('Pecho',new Set(),'beginner',1,'incline_pulldown').id"),'machine');
run("routineExerciseLibrary=[{id:'lateral',name:'Elevaciones laterales',muscle_group:'Deltoides lateral',equipment:'Mancuernas'}]");
assert.equal(run("smartFindExerciseByMuscle('Hombros',new Set(),'advanced').id"),'lateral');
console.log('PASS: balanced five-day F2 across every muscle, useful session lengths, exercise based weekly totals, global frequency and separate exercise style.');

// Full libraries generate distinct exercises on both F2 days and distribute the
// weekly target without exceeding it.
for(const muscle of ['Pecho','Espalda','Cuádriceps','Femoral','Glúteos','Bíceps','Tríceps','Gemelos']){
 const big=['Pecho','Espalda','Cuádriceps','Femoral','Glúteos'].includes(muscle);
 ctx.muscle=muscle;
 ctx.library=Array.from({length:8},(_,i)=>({id:muscle+i,name:'Máquina '+i,muscle_group:muscle,equipment:'Máquina'}));
 run('routineExerciseLibrary=library');
 for(const profile of ['male','female_lower','female_balanced'])for(const level of ['beginner','intermediate','advanced']){
  const count=level==='beginner'?(big?2:1):level==='intermediate'?(big?3:2):(big?4:2);
  Object.assign(ctx,{profile,level,days:[1,2].map(day=>({day,muscles:[muscle]}))});
  const results=run("days.map(day=>smartBuildDayExercises(day,days,level,smartPrescription('muscle',level),90,[],profile))");
  for(const rows of results){assert.equal(rows.length,count);assert.equal(new Set(rows.map(x=>x.exercise_id)).size,count);}
  const expected=big?(level==='beginner'?12:level==='intermediate'?14:16):(level==='beginner'?6:8);
  assert.equal(results.flat().reduce((sum,row)=>sum+row.sets.length,0),expected);
 }
}
console.log('PASS: weekly volume targets are distributed across F2 sessions without exceeding the cap.');

// Custom F1 is mandatory, ordered and allows five advanced exercises for a large muscle.
run(`routineExerciseLibrary=[
 ...Array.from({length:5},(_,i)=>({id:'chest'+i,name:'Pectoral '+i,muscle_group:'Pectoral',equipment:'Máquina'})),
 {id:'tri1',name:'Extensión de tríceps en polea',muscle_group:'Tríceps',equipment:'Polea'},
 {id:'tri2',name:'Press francés',muscle_group:'Tríceps',equipment:'Barra'},
 {id:'quad1',name:'Prensa de piernas',muscle_group:'Cuádriceps',equipment:'Máquina'},
 {id:'add1',name:'Aducción de cadera en máquina',muscle_group:'Pierna',equipment:'Máquina'},
 {id:'calf1',name:'Elevación de gemelos de pie',muscle_group:'Pierna',equipment:'Máquina'}
];`);
const mandatorySplit=run("smartSplit(2,'custom',[],'male',2,'Día 1: Pectoral Tríceps\\nDía 2: Cuádriceps Aductores Gemelos')");
ctx.mandatorySplit=mandatorySplit;
assert.equal(run("smartCustomExerciseSlots('Pecho',mandatorySplit,'advanced')"),5);
assert.equal(run("smartCustomSessionSeries('Pecho',mandatorySplit[0],mandatorySplit,[],'advanced')"),15);
const mandatoryRows=run("mandatorySplit.map(day=>smartBuildDayExercises(day,mandatorySplit,'advanced',smartPrescription('muscle','advanced'),90,[],'male','standard',true))");
assert.equal(mandatoryRows[0].filter(x=>x.exercise_id.startsWith('chest')).length,5);
assert.deepEqual(Array.from(mandatoryRows[0].slice(0,5),x=>x.exercise_id),['chest0','chest1','chest2','chest3','chest4']);
assert.ok(mandatoryRows[0].some(x=>x.exercise_id.startsWith('tri')));
assert.ok(mandatoryRows[1].some(x=>x.exercise_id==='quad1'));
assert.ok(mandatoryRows[1].some(x=>x.exercise_id==='add1'));
assert.ok(mandatoryRows[1].some(x=>x.exercise_id==='calf1'));
console.log('PASS: custom F1 keeps every requested muscle, exact order and five advanced exercises for large muscles.');

run(`routineExerciseLibrary=[
 {id:'chest',name:'Press inclinado',muscle_group:'Pecho',equipment:'Máquina'},
 {id:'tri',name:'Extensión de tríceps',muscle_group:'Brazos',equipment:'Polea'},
 {id:'quad',name:'Prensa',muscle_group:'Cuádriceps',equipment:'Máquina'},
 {id:'abductor',name:'Abducción de cadera',muscle_group:'Glúteos',equipment:'Máquina'},
 {id:'calf',name:'Elevación de gemelos',muscle_group:'Pierna',equipment:'Máquina'},
 {id:'back',name:'Jalón al pecho',muscle_group:'Espalda',equipment:'Polea'},
 {id:'biceps',name:'Curl de bíceps',muscle_group:'Brazos',equipment:'Polea'},
 {id:'shoulder',name:'Elevación lateral',muscle_group:'Deltoides lateral',equipment:'Mancuernas'},
 {id:'femoral',name:'Curl femoral',muscle_group:'Femoral',equipment:'Máquina'},
 {id:'abs',name:'Crunch abdominal',muscle_group:'General',equipment:'Máquina'}
];`);
const exactFive=run("smartSplit(5,'custom',[],'male',2,'Dia 1 Pecho y Tríceps\\nDia 2 Cuádriceps Abductores y Gemelos\\nDia 3 Espalda y Bíceps\\nDia 4 Hombro y Femoral\\nDia 5 Pecho y Abdomen')");
assert.deepEqual(Array.from(exactFive,d=>d.name),['Pecho + Tríceps','Cuádriceps + Abductores + Gemelos','Espalda + Bíceps','Hombros + Femoral','Pecho + Abdominales']);
ctx.exactFive=exactFive;
const exactRows=run("exactFive.map(day=>smartBuildDayExercises(day,exactFive,'advanced',smartPrescription('muscle','advanced'),90,[],'male','standard',true))");
ctx.exactRows=exactRows;
assert.deepEqual(Array.from(run("exactFive.flatMap((day,i)=>smartMissingCustomMuscles(day,exactRows[i]))")),[]);
for(let i=0;i<exactFive.length;i++){
 const actual=Array.from(exactRows[i],row=>run(`smartExerciseCanonicalMuscle(routineExerciseLibrary.find(e=>e.id==='${row.exercise_id}'))`));
 const requested=Array.from(exactFive[i].muscles);
 assert.ok(requested.every(m=>actual.includes(m)),`day ${i+1}: ${requested} vs ${actual}`);
}
console.log('PASS: exact Paul five-day text includes every requested muscle, including abductors, triceps and abdomen.');

// Included in the existing CI workflow that runs this file.
require('./training-recovery.test.cjs');
