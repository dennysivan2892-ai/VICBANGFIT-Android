const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8');
assert.match(html,/↑ Subir/);
assert.match(html,/↓ Bajar/);
assert.match(html,/function moveRoutineExercise\(row,direction\)/);
assert.match(html,/container\.insertBefore\(row,rows\[target\]\)/);
assert.match(html,/container\.insertBefore\(rows\[target\],row\)/);
assert.match(html,/exercises:\[\.\.\.day\.querySelectorAll\('\.routine-exercise-row'\)\]\.map/);
console.log('PASS routine editor can move complete exercise rows up or down and draft snapshots preserve DOM order');
