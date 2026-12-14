const fs=require('fs');
const assert=require('assert');
const html=fs.readFileSync(new URL('../web/index.html',`file://${__filename}`).pathname,'utf8');

assert.match(html,/id="clientHomeAvatar" class="client-home-avatar"/);
assert.match(html,/id="clientHomeGoal"/);
assert.match(html,/id="clientMotivationMessage"/);
assert.match(html,/loadClientMotivation\(clientId\)/);
assert.match(html,/workout_sessions.*completed_at/);
assert.match(html,/nutrition_meal_logs.*log_date,completed_at/);
assert.match(html,/Tu plan está preparado para ti/);
assert.match(html,/Cada registro ayuda a tu entrenador a personalizar y ajustar mejor tu plan/);
assert.match(html,/applyProfileAvatar\(document\.getElementById\('clientHomeAvatar'\)/);
console.log('PASS personalized client home, profile photo, daily motivation and activity streak');
