// sky.test.js
// Run with: node sky.test.js
var S = require('./sky.js');
var pass = 0, fail = 0;
function check(name, cond) {
  console.assert(cond, name);
  cond ? pass++ : fail++;
}

// ---- declination ----
var dJune = S.declination(172);
var dDec = S.declination(355);
check('declination near +23.4 at June solstice', Math.abs(dJune - 23.44) < 0.5);
check('declination near -23.4 at December solstice', Math.abs(dDec + 23.44) < 0.5);
var dEquinox = S.declination(80);
check('declination near 0 near March equinox', Math.abs(dEquinox) < 5);
check('declination bounded', Math.abs(S.declination(1)) <= 23.44 + 0.01);

// ---- sun elevation at noon ----
// At latitude 51, June noon elevation should be roughly 90 - 51 + 23.4 = 62.4 degrees.
var juneNoon = S.sunAngles(12, 172);
check('June noon elevation near 62', Math.abs(juneNoon.elevation / Math.PI * 180 - 62.4) < 2);
var decNoon = S.sunAngles(12, 355);
check('December noon elevation near 15.6', Math.abs(decNoon.elevation / Math.PI * 180 - 15.6) < 2);
var equinoxNoon = S.sunAngles(12, 80);
check('equinox noon elevation near 39', Math.abs(equinoxNoon.elevation / Math.PI * 180 - 39) < 3);

// ---- midnight sun below horizon ----
var midnight = S.sunAngles(0, 172);
check('midnight June sun below horizon', midnight.elevation < 0);
var midnightDec = S.sunAngles(0, 355);
check('midnight December sun well below horizon', midnightDec.elevation < -40);

// ---- azimuth: morning east, afternoon west ----
var morning = S.sunAngles(6, 80);
var afternoon = S.sunAngles(18, 80);
check('morning azimuth less than 180', morning.azimuth / Math.PI * 180 < 180);
check('afternoon azimuth greater than 180', afternoon.azimuth / Math.PI * 180 > 180);

// ---- sun direction unit length ----
var dir = S.sunDirection(12, 172);
var len = Math.sqrt(dir.x * dir.x + dir.y * dir.y + dir.z * dir.z);
check('sun direction is unit length', Math.abs(len - 1) < 1e-9);
check('noon sun points up', dir.y > 0);

// ---- sun direction below horizon at night ----
var nightDir = S.sunDirection(1, 355);
check('night sun points down', nightDir.y < 0);

// ---- sky colour night ----
var night = S.skyColour(1, 355);
check('night horizon dark', night.horizon[0] < 0.1 && night.horizon[1] < 0.1);
check('night zenith dark', night.zenith[0] < 0.1 && night.zenith[2] < 0.15);

// ---- sky colour day ----
var day = S.skyColour(12, 172);
check('day horizon brighter than night', day.horizon[0] + day.horizon[1] + day.horizon[2] > night.horizon[0] + night.horizon[1] + night.horizon[2]);
check('day horizon blue dominant', day.horizon[2] > day.horizon[0]);

// ---- sky colour twilight warm ----
var twilight = S.skyColour(5, 80);
check('twilight has red component', twilight.horizon[0] > 0.2);

// ---- evaluate returns expected fields ----
var e = S.evaluate(12, 172);
check('evaluate has sunDirection', typeof e.sunDirection === 'object');
check('evaluate has elevationDeg', typeof e.elevationDeg === 'number');
check('evaluate has sky', typeof e.sky === 'object');
check('evaluate isDay true at noon', e.isDay === true);
var eNight = S.evaluate(1, 355);
check('evaluate isDay false at night', eNight.isDay === false);

// ---- hour wrap: 24 equals 0 ----
var h0 = S.sunAngles(0, 80);
var h24 = S.sunAngles(24, 80);
check('hour 24 equals hour 0', Math.abs(h0.elevation - h24.elevation) < 1e-9);

// ---- colour components in range ----
var any = S.skyColour(12, 172);
check('colour components in 0..1', any.horizon.every(function (v) { return v >= 0 && v <= 1; }));

// ---- elevation continuity near horizon ----
var before = S.skyColour(4, 80).horizon;
var after = S.skyColour(5, 80).horizon;
var jump = Math.abs(before[0] - after[0]) + Math.abs(before[1] - after[1]) + Math.abs(before[2] - after[2]);
check('no huge colour jump per hour', jump < 0.5);

console.log('SUMMARY pass=' + pass + ' fail=' + fail);
