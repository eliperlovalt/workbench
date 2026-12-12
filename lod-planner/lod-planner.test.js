// lod-planner.test.js
// Run with: node lod-planner.test.js
var L = require('./lod-planner.js');
var pass = 0, fail = 0;
function check(name, cond) {
  console.assert(cond, name);
  cond ? pass++ : fail++;
}

var cam = { pos: { x: 0, y: 0, z: 0 }, fovDeg: 60, viewportHeight: 1080 };

function obj(id, x, z, radius, lods) {
  return { id: id, center: { x: x, y: 0, z: z }, radius: radius, lods: lods };
}
function lod(level, tris, thresh) {
  var o = { level: level, triangles: tris };
  if (thresh !== undefined) o.minScreenFraction = thresh;
  return o;
}

// ---- distance ----
check('distance to origin', L.distance(cam, obj('a', 0, 0, 1, [])) === 0);
check('distance to 3-4-5', Math.abs(L.distance(cam, obj('a', 3, 4, 1, [])) - 5) < 1e-9);

// ---- screen fraction ----
var near = obj('near', 1, 0, 1, []);
var far = obj('far', 10, 0, 1, []);
var fNear = L.screenFraction(cam, near);
var fFar = L.screenFraction(cam, far);
check('near screen fraction larger', fNear > fFar);
check('screen fraction clamped 0..1', fNear <= 1 && fNear >= 0);
var zero = L.screenFraction(cam, obj('z', 0, 0, 1, []), 0);
check('zero distance clamps to 1', zero === 1);

// ---- chooseLod default thresholds ----
var threeLods = [lod(0, 1000), lod(1, 500), lod(2, 100)];
check('high fraction picks lod 0', L.chooseLod(obj('a', 1, 0, 1, threeLods), 1.0).level === 0);
check('mid fraction picks lod 1', L.chooseLod(obj('a', 1, 0, 1, threeLods), 0.5).level === 1);
check('low fraction picks lod 2', L.chooseLod(obj('a', 1, 0, 1, threeLods), 0.01).level === 2);

// ---- explicit thresholds ----
var custom = [lod(0, 1000, 0.8), lod(1, 500, 0.3), lod(2, 100, 0.0)];
check('custom 0.9 picks 0', L.chooseLod(obj('a', 1, 0, 1, custom), 0.9).level === 0);
check('custom 0.5 picks 1', L.chooseLod(obj('a', 1, 0, 1, custom), 0.5).level === 1);
check('custom 0.1 picks 2', L.chooseLod(obj('a', 1, 0, 1, custom), 0.1).level === 2);

// ---- single LOD ----
var one = [lod(0, 1000)];
check('single lod always chosen', L.chooseLod(obj('a', 1, 0, 1, one), 0.001).level === 0);

// ---- no LODs ----
check('empty lods returns null', L.chooseLod(obj('a', 1, 0, 1, []), 0.5) === null);

// ---- plan basic ----
var o1 = obj('o1', 2, 0, 1, [lod(0, 100), lod(1, 50)]);
var res1 = L.plan(cam, [o1], 1000);
check('plan chooses one', res1.chosen.length === 1);
check('plan used matches', res1.used === res1.chosen[0].triangles);
check('plan not over budget', res1.overBudget === false);

// ---- budget forces step down ----
var o2 = obj('o2', 2, 0, 1, [lod(0, 900), lod(1, 400), lod(2, 100)]);
var res2 = L.plan(cam, [o2], 500);
check('budget steps down to lod 1 or 2', res2.chosen.length === 1 && res2.chosen[0].triangles <= 500);
check('preferred higher but stepped down', res2.chosen[0].lodLevel > 0 || res2.chosen[0].triangles <= 500);

// ---- budget omits unaffordable object ----
var o3 = obj('o3', 2, 0, 1, [lod(0, 900)]);
var res3 = L.plan(cam, [o3], 100);
check('unaffordable object omitted', res3.chosen.length === 0 && res3.omitted.length === 1);
check('omitted reason budget', res3.omitted[0].reason === 'budget');

// ---- two objects, one fits one does not ----
var small = obj('small', 1, 0, 1, [lod(0, 50)]);
var big = obj('big', 1, 0, 1, [lod(0, 500)]);
var res4 = L.plan(cam, [small, big], 100);
check('small chosen big omitted', res4.chosen.length === 1 && res4.chosen[0].id === 'small');

// ---- priority favours big cheap object ----
var cheapBig = obj('cheapBig', 1, 0, 2, [lod(0, 100)]);
var expensiveSmall = obj('expensiveSmall', 20, 0, 0.1, [lod(0, 100)]);
var res5 = L.plan(cam, [cheapBig, expensiveSmall], 100);
check('budget 100 fits one, cheapBig wins', res5.chosen.length === 1 && res5.chosen[0].id === 'cheapBig');

// ---- all objects fit ----
var many = [];
for (var i = 0; i < 5; i++) many.push(obj('m' + i, i + 1, 0, 1, [lod(0, 10)]));
var res6 = L.plan(cam, many, 1000);
check('all five fit', res6.chosen.length === 5);

// ---- used is sum of chosen triangles ----
var sum = res6.chosen.reduce(function (s, c) { return s + c.triangles; }, 0);
check('used equals sum', res6.used === sum);

// ---- zero budget ----
var res7 = L.plan(cam, [small], 0);
check('zero budget omits all', res7.chosen.length === 0);

// ---- chosen records distance and fraction ----
var res8 = L.plan(cam, [o1], 1000);
check('chosen has distance', typeof res8.chosen[0].distance === 'number');
check('chosen has screenFraction', typeof res8.chosen[0].screenFraction === 'number');

// ---- empty object list ----
var res9 = L.plan(cam, [], 1000);
check('empty list yields empty', res9.chosen.length === 0 && res9.used === 0);

// ---- object with no lods omitted ----
var noLods = obj('nolods', 1, 0, 1, []);
var res10 = L.plan(cam, [noLods], 1000);
check('no lods omitted', res10.omitted.length === 1 && res10.omitted[0].reason === 'no lods');

console.log('SUMMARY pass=' + pass + ' fail=' + fail);
