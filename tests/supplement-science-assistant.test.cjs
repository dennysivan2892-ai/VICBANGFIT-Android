const fs=require('fs');
const assert=require('assert');
const html=fs.readFileSync(new URL('../web/index.html',`file://${__filename}`).pathname,'utf8');

assert.match(html,/Magnesio bisglicinato/);
assert.match(html,/100–200 mg\/día de magnesio elemental/);
assert.match(html,/Math\.min\(200,Math\.round\(c\.weight\*3\/5\)\*5\)/);
assert.match(html,/3–5 g\/día \(mantenimiento; no se calcula como 0,1 g\/kg\)/);
assert.match(html,/rule:'potassium'/);
assert.match(html,/science_status==='blocked'/);
assert.match(html,/Ingrediente activo por cápsula\/servicio/);
assert.match(html,/client_onboarding_assessments.*weight_kg,age_years,sex/);
console.log('PASS scientific supplement proposals, profile linkage, label conversion and safety gates');
