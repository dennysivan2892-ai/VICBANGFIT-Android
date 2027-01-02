const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8');
function fn(name){const start=html.indexOf('function '+name+'(');assert.ok(start>=0,name);return html.slice(start,html.indexOf('\n}',start)+2)}
for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))if(!m[1].includes('module')&&m[2].trim())new vm.Script(m[2]);
const catalog=html.slice(html.indexOf('const nutritionSubstitutionCatalog='),html.indexOf('\n];',html.indexOf('const nutritionSubstitutionCatalog='))+3);
const ctx=vm.createContext({console,structuredClone}),run=s=>vm.runInContext(s,ctx),json=s=>JSON.parse(run('JSON.stringify('+s+')'));
run(catalog+'\n'+['nutritionSafetyNorm','nutritionSwapNormalize','nutritionSwapFindFood','nutritionSwapMacros','nutritionAutoLimits','nutritionAdjustmentTotals','nutritionQuickProportional','nutritionQuickTargets','nutritionPostMakeVariants','nutritionPostDateSchedule','nutritionRulesClean'].map(fn).join('\n')+'\nconst nutritionRuleGroups={};');
const food=(food_name,amount,prepared_amount=null)=>({food_name,amount,unit:'g',prepared_amount,prepared_unit:prepared_amount===null?null:'g'});
const meals=[
 {id:'a',name:'Desayuno',time:'08:00',notes:'No sustituir',foods:[food('Avena',65),food('Pechuga de pollo',100),food('Aceite de oliva virgen extra',10),food('Fresas',100)]},
 {id:'b',name:'Comida',time:'14:00',food_rules:{enabled:true,exclude_groups:['fruit']},foods:[food('Arroz',125,375),food('Pechuga de pollo',200,150),food('Aceite de oliva virgen extra',25),food('Brócoli',180)]},
 {id:'c',name:'Merienda pre-entreno',time:'17:00',foods:[food('Crema de arroz',35),food('Proteína whey',25)]},
 {id:'d',name:'Post entrenamiento',time:'20:00',foods:[food('Crema de arroz',35),food('Proteína whey',25)]},
 {id:'e',name:'Cena',time:'21:30',foods:[food('Arroz',100,300),food('Pechuga de pollo',150,112.5),food('Aceite de oliva virgen extra',15)]}
].map((m,i)=>({...m,order:i+1}));
ctx.source=meals;
run('const orig=JSON.stringify(source);const before=nutritionAdjustmentTotals(source);const deficit=nutritionQuickTargets(before,before.k*.9,true,"split");const lowered=nutritionQuickProportional(source,deficit);const gain=nutritionQuickTargets(before,before.k*1.05,true,"split");const raised=nutritionQuickProportional(source,gain)');
for(const [result,target] of [['lowered','deficit'],['raised','gain']]){
 const r=json(result),d=json(target),b=json('before');
 assert.equal(r.feasible,true,JSON.stringify({result,totals:r.totals,d,delta:r.delta}));
 assert.ok(Math.abs(r.totals.p-b.p)<1.5);
 assert.ok(Math.abs(r.totals.k-d.k)<15);
 assert.deepEqual(r.meals.map(m=>m.id),meals.map(m=>m.id));
 assert.deepEqual(r.meals.map(m=>m.time),meals.map(m=>m.time));
 assert.deepEqual(r.meals.map(m=>m.foods.map(f=>f.food_name)),meals.map(m=>m.foods.map(f=>f.food_name)));
 assert.deepEqual(r.meals[2],meals[2]);assert.deepEqual(r.meals[3],meals[3]);
 assert.equal(r.meals[0].foods[3].amount,100);
 assert.deepEqual(r.meals[1].food_rules,meals[1].food_rules);
 assert.ok(r.perMeal[1].p>r.perMeal[0].p*1.5,'unequal meal protein distribution stays unequal');
 assert.ok(r.perMeal[1].c>r.perMeal[0].c,'main meal remains the larger carb meal');
 assert.ok(Math.abs(r.meals[1].foods[0].prepared_amount/r.meals[1].foods[0].amount-3)<.005);
}
assert.equal(run('JSON.stringify(source)===orig'),true);
run('const idle=nutritionQuickProportional(source,before);const changed={...before,p:before.p+12,c:before.c-12};const manual=nutritionQuickProportional(source,changed)');
assert.deepEqual(json('idle.meals'),meals);
assert.equal(json('manual.feasible'),true);
assert.ok(Math.abs(json('manual.totals.p')-json('changed.p'))<1.5);
assert.ok(Math.abs(json('manual.totals.c')-json('changed.c'))<1.5);
const impossible=json('nutritionQuickProportional(source,{k:1400,p:5,c:300,f:20})');assert.equal(impossible.feasible,false);
assert.throws(()=>run('nutritionQuickProportional([{name:"Personalizado",foods:[{food_name:"Desconocido",amount:1,unit:"unidad"}]}],before)'),/gramos/);
assert.throws(()=>run('nutritionQuickProportional(source,{...before,k:before.k+100})'),/no coinciden/);
ctx.bad=[{name:'Desayuno',foods:[food('Fresas',900),food('Avena',2.9),food('Pechuga de pollo',3.3),food('Aceite de oliva virgen extra',.1)]}];
const fixed=json('nutritionQuickProportional(bad,{p:35,c:45,f:15,k:455})');
const portions=fixed.meals[0].foods;
assert.ok(portions[0].amount<=250);assert.ok(portions[1].amount>=20);assert.ok(portions[2].amount>=60);assert.ok(portions[3].amount>=5);
// Real UI handlers: manual g/kg values are independent, relative calories preserve
// selected protein, and a stale or infeasible preview cannot change any meal rows.
run(`let nutritionEditingPlanId='diet',nutritionSaving=false,nutritionQuickState={plan:{id:'diet'},preview:null},nutritionEnergyContext=null,stale='a',messages=[],review=0;
 const els=new Map(),get=id=>{if(!els.has(id))els.set(id,{value:'',checked:false,innerHTML:'',textContent:'',disabled:false});return els.get(id)};
 let editorMeals=structuredClone(source),edits=0;
 const editors=source.map(()=>({querySelector(){return {set value(v){edits++}}}}));
 const document={getElementById:get,querySelectorAll(){return editors}};
 const nutritionBuilderCollectMeals=()=>structuredClone(editorMeals),nutritionAdjustmentSnapshot=()=>stale,nutritionRuleReason=()=>'',nutritionRulesMerge=()=>({}),nutritionGlobalRules=()=>({}),nutritionQuickFormatNumber=v=>String(v),nutritionEsc=v=>String(v),nutritionFoodEditorLine=f=>f.food_name+' '+f.amount,toast=m=>messages.push(m),nutritionQuickSyncKg=()=>{},nutritionEditorReview=()=>{review++},scheduleNutritionBuilderSafety=()=>{};
 `+['nutritionQuickInvalidate','nutritionQuickKgChanged','nutritionQuickMacrosFromCalories','nutritionQuickCaloriesFromMacros','nutritionQuickSignature','nutritionQuickPreview','nutritionQuickApply','nutritionEditorRelative'].map(fn).join('\n')+`
 for(const [id,value] of Object.entries({nutritionQuickWeight:80,nutritionQuickMacroMode:'macros',nutritionQuickProtein:150,nutritionQuickCarbs:240,nutritionQuickFat:60,nutritionQuickCalories:2100,nutritionQuickDistribution:'split'}))get(id).value=value;
 get('nutritionQuickProteinKg').value=2;nutritionQuickKgChanged('Protein');
 if(Number(get('nutritionQuickCarbs').value)!==240||Number(get('nutritionQuickFat').value)!==60)throw new Error('manual protein changed other grams');
 get('nutritionQuickFatKg').value=.8;nutritionQuickKgChanged('Fat');
 if(Number(get('nutritionQuickProtein').value)!==160||Number(get('nutritionQuickCarbs').value)!==240)throw new Error('manual fat changed other grams');
 get('nutritionQuickCarbsKg').value=3.5;nutritionQuickKgChanged('Carbs');
 if(Number(get('nutritionQuickCalories').value)!==160*4+280*4+64*9)throw new Error('manual macros did not derive calories');
 for(const [id,key] of [['nutritionQuickProtein','p'],['nutritionQuickCarbs','c'],['nutritionQuickFat','f'],['nutritionQuickCalories','k']])get(id).value=before[key];
 nutritionEditorRelative(-10);
 if(Number(get('nutritionQuickProtein').value)!==Math.round(before.p*10)/10)throw new Error('relative adjustment changed protein');
 if(!nutritionQuickState.preview?.canApply)throw new Error('preview not feasible '+JSON.stringify(nutritionQuickState.preview));
 if(edits)throw new Error('preview mutated editor');
 stale='b';nutritionQuickApply();if(edits)throw new Error('stale preview applied');
 nutritionQuickPreview();nutritionQuickApply();if(edits!==source.length||review!==1)throw new Error('valid preview not applied');
 if(!messages.some(m=>/previsualizar/.test(m)))throw new Error('no stale warning');
 `);
assert.match(html,/confirm\('¿Activar este plan\?/);
console.log('PASS: proportional reductions/increases, protein target, independent manual macros, stable meal shares, protected pre/post, practical servings, raw/cooked, immutable previews, stale guard, activation confirmation and script syntax');
