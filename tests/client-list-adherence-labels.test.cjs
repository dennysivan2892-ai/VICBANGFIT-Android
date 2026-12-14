const fs=require('fs');
const assert=require('assert');
const html=fs.readFileSync(new URL('../web/index.html',`file://${__filename}`).pathname,'utf8');

assert.match(html,/td:nth-child\(4\)::before\{content:"Adherencia de comida: "/);
assert.match(html,/td:nth-child\(5\)::before\{content:"Adherencia de entrenamiento: "/);
assert.match(html,/td:nth-child\(6\)::before\{content:"Check-in: "/);
assert.match(html,/c\.workoutAdherenceDone\}\/\$\{c\.workoutAdherenceTarget/);
assert.match(html,/c\.workoutAdherencePct\+'%'/);
console.log('PASS client list labels food, workout adherence and check-in in their correct columns');
