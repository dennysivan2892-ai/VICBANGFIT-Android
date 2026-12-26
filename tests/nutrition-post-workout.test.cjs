const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
(async()=>{
 const {Window}=await import('happy-dom');
 const win=new Window({url:'https://vicbangfit.test',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
 try{
 const html=fs.readFileSync('web/index.html','utf8');
 win.document.write(html.replace(/<script[^>]*>[\s\S]*?<\/script>/g,''));win.confirm=()=>true;win.scrollTo=()=>{};
 const ctx=vm.createContext(win),run=s=>vm.runInContext(s,ctx),json=s=>JSON.parse(run('JSON.stringify('+s+')'));
 run(`window.requests=[];window.saved={};let counter=0;
 window.supabase={createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){},startAutoRefresh(){},stopAutoRefresh(){}},
 functions:{invoke:async()=>({data:{}})},rpc:async(name,payload)=>{requests.push({name,payload});return {error:null}},channel(){return{on(){return this},subscribe(){return this}}},removeChannel(){},
 from(table){const q={table,action:'select',payload:null};return {select(){return this},insert(p){q.action='insert';q.payload=p;return this},update(p){q.action='update';q.payload=p;return this},upsert(p){q.action='upsert';q.payload=p;return this},eq(){return this},is(){return this},order(){return this},limit(){return this},in(){return this},maybeSingle(){return this.exec(true)},single(){return this.exec(true)},then(a,b){return this.exec(false).then(a,b)},async exec(single){requests.push(q);if(q.action==='insert'){const rows=(Array.isArray(q.payload)?q.payload:[q.payload]).map(p=>({...p,id:'row'+(++counter)}));(saved[table]||=[]).push(...rows);return {data:single?rows[0]:rows,error:null}}return {data:single?null:[],error:null}}}}
 }}};`);
 for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))if(!m[1].includes('module')&&m[2].trim())run(m[2]);
 run(`currentProfile={id:'coach',role:'trainer'};clients=[{id:'athlete',name:'Athlete',services:{nutrition:true}}];openNutritionBuilder('athlete');document.getElementById('nutritionMealEditors').innerHTML='';
 const rows=Array.from({length:5},(_,i)=>({id:'m'+i,name:['Desayuno','Media mañana','Comida','Merienda','Cena'][i],foods:['Pechuga de pollo 110 g','Arroz 50 g crudo / 180 g elaborado','Aceite de oliva virgen extra 7.8 g','Brócoli 80 g'].map(nutritionParseFoodLine)}));
 rows.forEach(m=>addNutritionMealEditor(m));
 const actual=nutritionAdjustmentTotals(rows);let desired={...actual,k:2000};
 for(const [id,key] of [['nutritionCalories','k'],['nutritionProtein','p'],['nutritionCarbs','c'],['nutritionFat','f']])document.getElementById(id).value=desired[key];
 document.getElementById('nutritionPostEnabled').checked=true;document.getElementById('nutritionPostDay1').checked=true;document.getElementById('nutritionPostDay3').checked=true;document.getElementById('nutritionPostDay5').checked=true;nutritionPostExample();document.getElementById('nutritionPostPosition').value='4';
 let cfg={...nutritionPostReadConfig(),date:'2026-12-21',id:'post'};
 let result=nutritionPostMakeVariants(rows,nutritionPostFoodLines(),desired,cfg);`);
 const result=json('result');assert.equal(result.meals.length,6);assert.deepEqual(result.meals.map(m=>m.id),['m0','m1','m2','m3','post','m4']);
 assert(Math.abs(result.rest.k-2000)<=15);assert(Math.abs(result.training.k-2000)<=15);assert(Math.abs(result.rest.k-result.training.k)<=5);for(const k of ['p','c','f'])assert(Math.abs(result.rest[k]-result.training[k])<=.6);
 assert(result.post.k<result.rest.k/5);assert.equal(json('rows[0].foods[1].amount'),50);
 const compare=json(`(()=>{const meals=result.meals.map(m=>({...m,meal_order:m.order})),foods=meals.flatMap(m=>m.foods.map((f,i)=>({...f,id:m.id+'-'+i,meal_id:m.id,food_order:i+1})));return {train:nutritionPostForDate(meals,foods,'2026-12-21'),rest:nutritionPostForDate(meals,foods,'2026-12-22'),old:nutritionPostForDate(meals,foods,'2026-12-20'),expect:nutritionExpectedMeals(meals,'2026-12-21','2026-12-27'),done:nutritionCompletedMeals(meals,[{meal_id:'post',log_date:'2026-12-21'},{meal_id:'post',log_date:'2026-12-22'},{meal_id:'m0',log_date:'2026-12-22'}])}})()`);
 assert.equal(compare.train.meals.length,6);assert.equal(compare.rest.meals.length,5);assert.equal(compare.old.meals.length,5);assert.equal(compare.expect,38);assert.equal(compare.done,2);
 assert.equal(compare.rest.foods.find(f=>f.id==='m0-1').amount,50);assert.equal(compare.rest.foods.find(f=>f.id==='m0-1').prepared_amount,180);assert(compare.train.foods.find(f=>f.id==='m0-1').amount<50);
 assert.equal(json('nutritionPostOrdinaryMeals(result.meals)[0].foods[1].amount'),50);
 assert.equal(json('nutritionMealsForDate(rows,"2026-12-22").length'),5);
 const snapshots=json(`(()=>{nutritionPostPreview();const snapshot=planningFields(document.getElementById('nutritionBuilderModal'),true);nutritionPostReset();planningApplyFields(document.getElementById('nutritionBuilderModal'),snapshot,true);nutritionPostSync();return {enabled:nutritionPostEnabled(),days:nutritionPostReadConfig().days,foods:nutritionPostFoodLines()}})()`);
 assert(snapshots.enabled);assert.deepEqual(snapshots.days,[1,3,5]);assert.equal(snapshots.foods.length,2);
 assert.throws(()=>run('nutritionPostMakeVariants(rows,nutritionPostFoodLines(),{...desired,k:desired.k+200},cfg)'),/calorías y macros/);
 assert.throws(()=>run('nutritionPostMakeVariants(rows,nutritionPostFoodLines(),desired,{...cfg,days:[]})'),/días/);
 assert.throws(()=>run('nutritionPostMakeVariants(rows,[nutritionParseFoodLine("Desconocido 40 g")],desired,cfg)'),/catálogo/);
 assert.throws(()=>run('nutritionPostMakeVariants(rows,[nutritionParseFoodLine("Proteína whey 200 g")],desired,cfg)'),/ligero/);
 assert(json("nutritionFoodSafetyMeta('Proteína whey').allergens").includes('dairy'));
 run("nutritionPostRestore(result.meals);nutritionPostPreview()");assert.equal(win.document.getElementById('nutritionPostMealId').value,'post');assert.match(win.document.getElementById('nutritionPostPreview').textContent,/Dos días equilibrados/);
 // Real save function uses one revision RPC, preserving ordinary IDs and the physical post meal.
 run(`nutritionEditingPlanId='existing-plan';nutritionQuickState=null;nutritionLoadSafetyProfile=async()=>nutritionProfileBlank();loadTrainerNutrition=async()=>{};nutritionNotifyAfterSave=async()=>{};document.getElementById('nutritionPostMealId').value='post';document.getElementById('nutritionClient').value='athlete';requests.length=0;`);
 await run('saveNutritionPlan(true)');
 const revision=json("requests.find(r=>r.name==='save_nutrition_revision')");
 assert.equal(revision.payload.p_plan_id,'existing-plan');assert.equal(revision.payload.p_plan.target_calories,2000);assert.equal(revision.payload.p_meals.length,6);
 assert.equal(revision.payload.p_meals[4].id,'post');assert.equal(revision.payload.p_meals[0].id,'m0');
 assert.equal(revision.payload.p_meals[0].food_rules.post_workout_rest[1].amount,50);
 console.log('OK: postentreno, reparto de macros, días, historial, raciones, borrador, restauración y alérgenos');
 }finally{await win.happyDOM.abort();await win.happyDOM.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
