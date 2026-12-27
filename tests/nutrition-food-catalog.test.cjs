const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
(async()=>{
 const {Window}=await import('happy-dom');
 const win=new Window({url:'https://vicbangfit.test',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
 try{
 const html=fs.readFileSync('web/index.html','utf8');
 win.document.write(html.replace(/<script[^>]*>[\s\S]*?<\/script>/g,''));win.console=console;win.confirm=()=>true;win.scrollTo=()=>{};
 const ctx=vm.createContext(win),run=s=>vm.runInContext(s,ctx),json=s=>JSON.parse(run('JSON.stringify('+s+')'));
 run(`window.requests=[];window.saved={};let counter=0;
 window.supabase={createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){},startAutoRefresh(){},stopAutoRefresh(){}},
 functions:{invoke:async()=>({data:{}})},rpc:async(name,payload)=>{requests.push({name,payload});return {error:null}},channel(){return{on(){return this},subscribe(){return this}}},removeChannel(){},
 from(table){const q={table,action:'select',payload:null};return {select(){return this},insert(p){q.action='insert';q.payload=p;return this},update(p){q.action='update';q.payload=p;return this},upsert(p){q.action='upsert';q.payload=p;return this},eq(){return this},is(){return this},order(){return this},limit(){return this},in(){return this},maybeSingle(){return this.exec(true)},single(){return this.exec(true)},then(a,b){return this.exec(false).then(a,b)},async exec(single){requests.push(q);if(q.action==='insert'){const rows=(Array.isArray(q.payload)?q.payload:[q.payload]).map(p=>({...p,id:'row'+(++counter)}));(saved[table]||=[]).push(...rows);return {data:single?rows[0]:rows,error:null}}return {data:single?null:[],error:null}}}}
 }}};`);
 for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))if(!m[1].includes('module')&&m[2].trim())run(m[2]);
 run(`currentProfile={id:'coach',role:'trainer'};clients=[{id:'athlete',name:'Athlete',services:{nutrition:true}}];openNutritionBuilder('athlete');nutritionLoadSafetyProfile=async()=>nutritionProfileBlank();document.getElementById('nutritionMealEditors').innerHTML='';addNutritionMealEditor({id:'m1',name:'Comida',foods:[]});`);
 assert.equal(json('nutritionSubstitutionCatalog.length'),160);
 const stats=json(`nutritionSubstitutionCatalog.reduce((a,x)=>(a[x.cat]=(a[x.cat]||0)+1,a),{})`);
 assert.deepEqual(stats,{carb:36,protein:50,fat:16,fruit:30,veg:28});
 assert.equal(run('new Set(nutritionSubstitutionCatalog.map(x=>nutritionSwapNormalize(x.name))).size'),160);
 assert(run('nutritionSubstitutionCatalog.every(x=>nutritionSwapFindFood(x.name)===x&&nutritionFoodPhotoIndex.has(x.name)&&nutritionFoodThumbHtml(x.name).includes("food-photo"))'));
 assert.equal(run('nutritionFoodPhotoIndex.size'),160);
 for(let i=1;i<=10;i++)assert(fs.statSync('web/food-photos/atlas-'+String(i).padStart(2,'0')+'.webp').size>1000);
 assert.equal(run('nutritionSwapFindFood("arroz blanco").name'),'Arroz en crudo');
 assert.equal(run('nutritionSwapFindFood("Arroz basmati").name'),'Arroz basmati en crudo');
 assert.equal(run('nutritionSwapFindFood("ARROZ JAZMIN").name'),'Arroz jazmín en crudo');
 assert.equal(run('nutritionSwapFindFood("Arroz salvaje").p'),14.73);
 assert.equal(run('nutritionSwapFindFood("arroz cocido")'),null);
 assert.equal(run('nutritionSwapFindFood("Yuca cocida").c'),27.1);
 assert.equal(run('nutritionSwapFindFood("Ternera picada 5% grasa").f'),5);
 assert.equal(run('nutritionSwapFindFood("Ternera picada 10% grasa").f'),10);
 assert.equal(run('nutritionSwapFindFood("Fideos de arroz").p'),3.44);
 for(const name of ['Tortitas de arroz','Crema de arroz','Lentejas cocidas','Yuca cocida','Atún al natural'])assert.equal(run('nutritionPreparedFactor('+JSON.stringify(name)+')'),null,name);
 assert(run('nutritionPreparedFactor("Fideos de arroz")>1'));
 assert.equal(run('nutritionAutoLimits("fruit","Dátiles Medjool").max'),60);
 assert(run('nutritionAutoQualityOrder("protein").every(x=>x.auto!==false)'));
 for(const [name,allergy] of [['Bulgur en crudo','gluten'],['Queso cottage 1%','lácteos'],['Trucha','pescado'],['Gambas','marisco'],['Mejillones','marisco'],['Altramuces cocidos','altramuz'],['Proteína aislada de soja','soja'],['Tahini','sésamo'],['Apio','apio'],['Anacardos','frutos secos'],['Nueces de macadamia','frutos secos']])assert(run('!nutritionFoodAllowed('+JSON.stringify(name)+',{allergies:'+JSON.stringify(allergy)+'})'),name);
 for(const name of ['Trigo sarraceno en crudo','Fideos de arroz en crudo','Tortilla de maíz'])assert(run('nutritionFoodAllowed('+JSON.stringify(name)+',{allergies:"gluten"})'),name);
 assert(run('!nutritionFoodAllowed("Proteína whey",{diet_style:"Vegana"})'));
 assert(run('nutritionFoodAllowed("Bebida de soja sin azúcar",{diet_style:"Vegana"})'));
 const options=json('nutritionSwapOptions("Arroz basmati",80,nutritionProfileBlank())');
 assert(options.some(x=>x.food.name==='Arroz jazmín en crudo'));
 assert(!options.some(x=>x.food.name==='Arroz basmati en crudo'));
 assert(options.every(x=>Number.isFinite(x.g)&&Number.isFinite(x.macros.k)));
 // Search and add to selected meal, preserving meal ID and keeping the second destination separate.
 await run('openNutritionCatalog(document.querySelector(".nutrition-meal-foods"))');
 run('document.getElementById("nutritionCatalogSearch").value="arroz";renderNutritionCatalog()');
 assert.match(win.document.getElementById('nutritionCatalogList').textContent,/Arroz jazmín/);
 assert(!win.document.getElementById('nutritionCatalogList').textContent.includes('Trucha'));
 run('document.getElementById("nutritionCatalogGrams").value=80;nutritionCatalogAdd(nutritionSubstitutionCatalog.findIndex(x=>x.name==="Arroz jazmín en crudo"))');
 assert.equal(json('nutritionBuilderCollectMeals()[0].id'),'m1');
 assert.equal(json('nutritionBuilderCollectMeals()[0].foods[0].amount'),80);
 assert.equal(run('nutritionSwapFindFood(nutritionBuilderCollectMeals()[0].foods[0].food_name).name'),'Arroz jazmín en crudo');
 assert.equal(win.document.getElementById('nutritionPostFoods').value,'');
 run('nutritionLoadSafetyProfile=async()=>({...nutritionProfileBlank(),allergies:"soja"})');
 await run('openNutritionCatalog(document.getElementById("nutritionPostFoods"))');
 run('document.getElementById("nutritionCatalogSearch").value="soja";renderNutritionCatalog()');
 assert.match(win.document.getElementById('nutritionCatalogList').textContent,/No se encontraron/);
 run('document.getElementById("nutritionCatalogGrams").value=30;nutritionCatalogAdd(nutritionSubstitutionCatalog.findIndex(x=>x.name==="Proteína aislada de soja"))');
 assert.equal(win.document.getElementById('nutritionPostFoods').value,'');
 run('document.getElementById("nutritionCatalogSearch").value="crema de arroz";renderNutritionCatalog();nutritionCatalogAdd(nutritionSubstitutionCatalog.findIndex(x=>x.name==="Crema de arroz"))');
 assert.equal(win.document.getElementById('nutritionPostFoods').value,'Crema de arroz 30 g');
 // Exercise every template's ability to resolve all foods and maintain distinct primary choices.
 const templates=json(`(()=>{const date=Date.now;try{Date.now=()=>0;nutritionAutoVarietyCounter=0;return Array.from({length:10},()=>nutritionAutoMealTemplates(4)).concat(Array.from({length:5},()=>nutritionAutoMealTemplates(5)))}finally{Date.now=date}})()`);
 assert(templates.some(t=>t.some(m=>m.carb.name==='Arroz jazmín en crudo')));
 assert(templates.every(t=>t.every(m=>m.carb&&m.protein&&m.fat&&m.fixed.every(f=>f.name))));
 // End-to-end generation from targets, including the four new rotation templates.
 run('nutritionLoadSafetyProfile=async()=>nutritionProfileBlank();nutritionPostReset();nutritionQuickState=null;Date.now=()=>0');
 for(const [count,seed] of [[4,8],[4,9],[5,3],[5,4]]){
  run(`nutritionAutoVarietyCounter=${seed};document.getElementById('nutritionAutoMealCount').value='${count}';document.getElementById('nutritionCalories').value='2000';document.getElementById('nutritionProtein').value='150';document.getElementById('nutritionCarbs').value='215';document.getElementById('nutritionFat').value='60';document.getElementById('nutritionMealEditors').innerHTML='';document.getElementById('nutritionBuilderMsg').textContent=''`);
  await run('generateNutritionMealsFromTargets()');
  const generated=json('nutritionBuilderCollectMeals()');assert.equal(generated.length,count,win.document.getElementById('nutritionBuilderMsg').textContent);
  const totals=json('nutritionAdjustmentTotals(nutritionBuilderCollectMeals())');assert.equal(totals.unknown,0);assert(Math.abs(totals.k-2000)<20);assert(Math.abs(totals.p-150)<1);
 }
 console.log('OK: 160 foods, atlas coverage, exact lookups, weights, allergy exclusions, smart alternatives, editor and postworkout chooser, templates');
 }finally{await win.happyDOM.abort();await win.happyDOM.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
