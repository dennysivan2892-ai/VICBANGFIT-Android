const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8');
const start=html.indexOf('function routineNextBlockOrderedEntries(');
const end=html.indexOf('async function routineProgressionMap(',start);
const ctx=vm.createContext({Map,String,Number,smartNorm:x=>String(x||'').toLowerCase()});
vm.runInContext(html.slice(start,end),ctx);

const library=[
 {id:'press',name:'Press inclinado',muscle_group:'Pecho'},
 {id:'cruce',name:'Cruce en polea',muscle_group:'Pecho'},
 {id:'triceps',name:'Extension de triceps',muscle_group:'Triceps'},
 {id:'curl',name:'Curl',muscle_group:'Biceps'}
];
const day=[
 {id:'a',exercise_id:'press',exercise_order:1},
 {id:'b',exercise_id:'cruce',exercise_order:2},
 {id:'c',exercise_id:'triceps',exercise_order:3}
];
const aperture={id:'apertura',name:'Apertura en maquina',muscle_group:'Pecho'};
let ordered=ctx.routineNextBlockOrderedEntries(day,aperture,library,new Map());
assert.deepEqual([...ordered].map(x=>x.extra?.id||x.source.exercise_id),['press','cruce','apertura','triceps']);

const bicepsExtra={id:'curl2',name:'Curl inclinado',muscle_group:'Biceps'};
ordered=ctx.routineNextBlockOrderedEntries(day,bicepsExtra,library,new Map());
assert.deepEqual([...ordered].map(x=>x.extra?.id||x.source.exercise_id),['press','cruce','triceps','curl2']);
console.log('PASS new block accessories stay with their muscle group before the next group starts');
