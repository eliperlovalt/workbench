// camera-path.test.js
// Run with: node camera-path.test.js
var C = require('./camera-path.js');
var pass = 0, fail = 0;
function check(name, cond) {
  console.assert(cond, name);
  cond ? pass++ : fail++;
}
function P(x, y, z, t, lx, ly, lz) {
  return { pos: { x: x, y: y, z: z }, look: { x: lx === undefined ? 0 : lx, y: ly === undefined ? 0 : ly, z: lz === undefined ? 1 : lz }, time: t };
}

// ---- easeInOut ----
check('ease at 0', C.easeInOut(0) === 0);
check('ease at 1', C.easeInOut(1) === 1);
check('ease at 0.5', Math.abs(C.easeInOut(0.5) - 0.5) < 1e-9);
check('ease monotone', C.easeInOut(0.2) < C.easeInOut(0.4) && C.easeInOut(0.4) < C.easeInOut(0.6));
check('ease clamps below', C.easeInOut(-1) === 0);
check('ease clamps above', C.easeInOut(2) === 1);

// ---- catmullRom passes through control points ----
var p0 = {x:0,y:0,z:0}, p1 = {x:1,y:0,z:0}, p2 = {x:2,y:0,z:0}, p3 = {x:3,y:0,z:0};
var at0 = C.catmullRom(p0, p1, p2, p3, 0);
var at1 = C.catmullRom(p0, p1, p2, p3, 1);
check('catmull at 0 equals p1', Math.abs(at0.x - 1) < 1e-9);
check('catmull at 1 equals p2', Math.abs(at1.x - 2) < 1e-9);

// ---- buildPath with 3 poses ----
var poses3 = [P(0,0,0,0), P(10,0,0,1), P(20,0,0,2)];
var path3 = C.buildPath(poses3, { arcSamples: 128 });
check('buildPath returns sampleAtTime', typeof path3.sampleAtTime === 'function');
var s0 = path3.sampleAtTime(0);
var s1 = path3.sampleAtTime(1);
var s2 = path3.sampleAtTime(2);
check('start position matches first pose', Math.abs(s0.pos.x - 0) < 1e-6);
check('mid position near second pose', Math.abs(s1.pos.x - 10) < 0.5);
check('end position matches last pose', Math.abs(s2.pos.x - 20) < 1e-6);

// ---- clamping outside time range ----
var before = path3.sampleAtTime(-5);
var after = path3.sampleAtTime(99);
check('before clamps to start', Math.abs(before.pos.x) < 1e-6);
check('after clamps to end', Math.abs(after.pos.x - 20) < 1e-6);

// ---- single pose ----
var single = C.buildPath([P(5,5,5,0)]);
var ss = single.sampleAtTime(0);
check('single pose position', Math.abs(ss.pos.x - 5) < 1e-9 && Math.abs(ss.pos.z - 5) < 1e-9);

// ---- empty poses ----
var empty = C.buildPath([]);
check('empty path sample null', empty.sampleAtTime(0) === null);

// ---- arc table total is 1 ----
var tbl = C.buildArcTable(C.buildPath(poses3, {}).controlPoints, 64);
check('arc table ends at 1', Math.abs(tbl.s[tbl.s.length - 1] - 1) < 1e-9);
check('arc table monotone', tbl.s.every(function (v, i, a) { return i === 0 || v >= a[i - 1]; }));

// ---- uFromArcLength endpoints ----
check('u at s=0 is 0', C.uFromArcLength(tbl, 0) === 0);
check('u at s=1 is 1', C.uFromArcLength(tbl, 1) === 1);

// ---- uFromArcLength midpoint on a straight line ----
var straight = C.buildPath([P(0,0,0,0), P(10,0,0,1), P(20,0,0,2)], { arcSamples: 256 });
var mid = straight.sampleAtTime(1);
check('midpoint u near 0.5 on straight', Math.abs(mid.u - 0.5) < 0.05);

// ---- ease slows the ends ----
// On a straight line with ease, position at t=0.1 should be much less than 10% of the way.
var early = straight.sampleAtTime(0.2);
var linearExpect = 2; // 10% of 20
check('ease makes early progress slower than linear', early.pos.x < linearExpect);

// ---- frame sampling count ----
var frames = C.sampleFrames(poses3, 30, 61, { arcSamples: 128 });
check('frame count matches', frames.length === 61);
check('first frame t=0', Math.abs(frames[0].t - 0) < 1e-9);
check('last frame t=2', Math.abs(frames[60].t - 2) < 1e-6);
check('frames have pos and look', frames.every(function (f) { return f.pos && f.look; }));

// ---- constant speed check on a curved path ----
// With ease and arc reparametrisation, the middle frames should advance roughly equal
// distance. Compare three consecutive middle steps.
var midFrames = frames.slice(28, 33);
var steps = [];
for (var i = 1; i < midFrames.length; i++) {
  var a = midFrames[i - 1].pos, b = midFrames[i].pos;
  steps.push(Math.sqrt(Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2) + Math.pow(b.z - a.z, 2)));
}
var maxStep = Math.max.apply(null, steps);
var minStep = Math.min.apply(null, steps);
check('middle steps near equal', maxStep - minStep < maxStep * 0.5);

// ---- look interpolation ----
var lookPoses = [
  { pos: {x:0,y:0,z:0}, look: {x:0,y:0,z:1}, time: 0 },
  { pos: {x:10,y:0,z:0}, look: {x:10,y:0,z:1}, time: 1 }
];
var lp = C.buildPath(lookPoses, { arcSamples: 64 });
var midLook = lp.sampleAtTime(0.5);
check('look interpolates', midLook.look.x > 0 && midLook.look.x < 10);

console.log('SUMMARY pass=' + pass + ' fail=' + fail);
