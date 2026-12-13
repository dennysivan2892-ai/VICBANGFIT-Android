const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const html=fs.readFileSync(path.join(__dirname,'..','web','index.html'),'utf8');

test('trainer client profile exposes individual tracking overview',()=>{
 assert.match(html,/id="clientTodayWorkoutStatus"/);
 assert.match(html,/id="clientTrackWorkouts7"/);
 assert.match(html,/id="clientTrackWorkoutAdherence"/);
 assert.match(html,/id="clientTrackWorkoutAdherencePct"/);
 assert.match(html,/id="clientTrackWorkouts30"/);
 assert.match(html,/id="clientTrackLastWorkout"/);
 assert.match(html,/id="clientTrackLastCheckin"/);
 assert.match(html,/loadTrainerClientTracking\(c\.id\)/);
});

test('tracking overview reads existing workout sessions without changing persistence',()=>{
 const match=html.match(/async function loadTrainerClientTracking[\s\S]*?\n}\nasync function loadTrainerClientRealProfile/);
 assert.ok(match,'tracking loader should exist before the real profile loader');
 assert.match(match[0],/from\('workout_sessions'\)/);
 assert.match(match[0],/from\('checkins'\)/);
 assert.doesNotMatch(match[0],/\.insert\(|\.update\(|\.delete\(/);
 assert.match(match[0],/weeklyDone/);
 assert.match(match[0],/weeklyTarget/);
});

test('individual workout history remains available with sets, weight, reps and RIR',()=>{
 assert.match(html,/id="clientWorkoutHistoryCard"/);
 assert.match(html,/reps_completed,weight_kg,rir_actual/);
 assert.match(html,/scrollClientWorkoutHistory/);
 assert.match(html,/openTrainerCheckins\(activeTrainerClientId\)/);
});
