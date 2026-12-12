// furnisher.test.js
// Run with: node furnisher.test.js
var F = require('./furnisher.js');
var pass = 0, fail = 0;
function check(name, cond) {
  console.assert(cond, name);
  cond ? pass++ : fail++;
}

// Determinism of PRNG.
var r1 = F.mulberry32(42);
var r2 = F.mulberry32(42);
var seq1 = [], seq2 = [];
for (var i = 0; i < 5; i++) { seq1.push(r1()); seq2.push(r2()); }
check('prng deterministic same seed', JSON.stringify(seq1) === JSON.stringify(seq2));
check('prng in range', seq1.every(function (v) { return v >= 0 && v < 1; }));
var r3 = F.mulberry32(43);
check('prng different seed different output', r3() !== seq1[0]);

// rectsOverlap basics.
check('identical rects overlap', F.rectsOverlap({x0:0,z0:0,x1:1,z1:1}, {x0:0,z0:0,x1:1,z1:1}));
check('disjoint rects do not overlap', !F.rectsOverlap({x0:0,z0:0,x1:1,z1:1}, {x0:2,z0:2,x1:3,z1:3}));
check('shared edge not overlap', !F.rectsOverlap({x0:0,z0:0,x1:1,z1:1}, {x0:2,z0:0,x1:3,z1:1}));
check('shared corner not overlap', !F.rectsOverlap({x0:0,z0:0,x1:1,z1:1}, {x0:2,z0:2,x1:3,z1:3}));

// One box in a room.
var room = { x0: 0, z0: 0, x1: 9, z1: 9 };
var door = { x0: 0, z0: 4, x1: 0, z1: 5 };
var swing = { x0: 0, z0: 3, x1: 2, z1: 6 };
var res1 = F.placeFurniture(room, door, swing, [{ w: 2, d: 2 }], { seed: 1, wallClear: 0, clear: 1 });
check('one box placed', res1.placed.length === 1 && res1.missed.length === 0);
check('one box inside room', res1.placed[0].x0 >= 0 && res1.placed[0].x1 <= 9);
check('one box clears swing', !F.rectsOverlap(res1.placed[0], swing));

// Determinism end to end.
var res2 = F.placeFurniture(room, door, swing, [{ w: 2, d: 2 }], { seed: 1, wallClear: 0, clear: 1 });
check('placement deterministic same seed', JSON.stringify(res1) === JSON.stringify(res2));

// Different seed generally differs.
var res3 = F.placeFurniture(room, door, swing, [{ w: 2, d: 2 }], { seed: 2, wallClear: 0, clear: 1 });
check('placement different seed may differ', typeof res3.placed[0] === 'object');

// No overlaps in a filled room.
var many = [];
for (var b = 0; b < 8; b++) many.push({ w: 2, d: 2 });
var res4 = F.placeFurniture({x0:0,z0:0,x1:9,z1:9}, door, swing, many, { seed: 3, wallClear: 0, clear: 1 });
var noOverlap = true;
for (var p = 0; p < res4.placed.length; p++) {
  for (var q = p + 1; q < res4.placed.length; q++) {
    var a1 = res4.placed[p], a2 = res4.placed[q];
    var exp = { x0: a2.x0 - 1, z0: a2.z0 - 1, x1: a2.x1 + 1, z1: a2.z1 + 1 };
    if (F.rectsOverlap(a1, exp)) noOverlap = false;
  }
}
check('no placed boxes violate clearance', noOverlap);

// All placed respect swing.
var swingOk = res4.placed.every(function (b) { return !F.rectsOverlap(b, swing); });
check('all placed clear swing', swingOk);

// Box larger than room goes to missed.
var res5 = F.placeFurniture({x0:0,z0:0,x1:2,z1:2}, door, swing, [{ w: 5, d: 5 }], { seed: 1, wallClear: 0, clear: 0 });
check('oversize box missed', res5.placed.length === 0 && res5.missed.length === 1);

// Rotation used when needed.
// Room 4x2 inner, box 3x1 with allowRotate should fit as 1x3 only if room allows; here it fits as 3x1.
var res6 = F.placeFurniture({x0:0,z0:0,x1:4,z1:2}, {x0:0,z0:0,x1:0,z1:0}, {x0:99,z0:99,x1:99,z1:99}, [{ w: 3, d: 1, allowRotate: true }], { seed: 1, wallClear: 0, clear: 0 });
check('rotatable box placed', res6.placed.length === 1);

// Forced rotation: room is tall and narrow.
var res7 = F.placeFurniture({x0:0,z0:0,x1:1,z1:5}, {x0:0,z0:0,x1:0,z1:0}, {x0:99,z0:99,x1:99,z1:99}, [{ w: 3, d: 1, allowRotate: true }], { seed: 1, wallClear: 0, clear: 0 });
check('forced rotation placed', res7.placed.length === 1 && res7.placed[0].w === 1 && res7.placed[0].d === 3);

// Rotation disallowed: same box fails.
var res8 = F.placeFurniture({x0:0,z0:0,x1:1,z1:5}, {x0:0,z0:0,x1:0,z1:0}, {x0:99,z0:99,x1:99,z1:99}, [{ w: 3, d: 1, allowRotate: false }], { seed: 1, wallClear: 0, clear: 0 });
check('no rotation fails in narrow room', res8.placed.length === 0 && res8.missed.length === 1);

// Wall clearance excludes border.
var res9 = F.placeFurniture({x0:0,z0:0,x1:9,z1:9}, {x0:0,z0:0,x1:0,z1:0}, {x0:99,z0:99,x1:99,z1:99}, [{ w: 1, d: 1 }], { seed: 1, wallClear: 2, clear: 0 });
check('wall clearance respected', res9.placed.length === 1 && res9.placed[0].x0 >= 2 && res9.placed[0].z0 >= 2 && res9.placed[0].x1 <= 7 && res9.placed[0].z1 <= 7);

// Swing blocks the only spot: box missed.
var tightRoom = { x0: 0, z0: 0, x1: 2, z1: 2 };
var tightSwing = { x0: 0, z0: 0, x1: 2, z1: 2 };
var res10 = F.placeFurniture(tightRoom, {x0:0,z0:0,x1:0,z1:0}, tightSwing, [{ w: 1, d: 1 }], { seed: 1, wallClear: 0, clear: 0 });
check('swing covering room leaves missed', res10.placed.length === 0 && res10.missed.length === 1);

// Empty box list.
var res11 = F.placeFurniture(room, door, swing, [], { seed: 1, wallClear: 0, clear: 0 });
check('empty box list', res11.placed.length === 0 && res11.missed.length === 0);

// Zero-size box is skipped (missed).
var res12 = F.placeFurniture(room, door, swing, [{ w: 0, d: 1 }], { seed: 1, wallClear: 0, clear: 0 });
check('zero width box missed', res12.placed.length === 0 && res12.missed.length === 1);

// Negative size box is skipped.
var res13 = F.placeFurniture(room, door, swing, [{ w: -1, d: 1 }], { seed: 1, wallClear: 0, clear: 0 });
check('negative box missed', res13.placed.length === 0 && res13.missed.length === 1);

// Step grid larger than 1 still places.
var res14 = F.placeFurniture({x0:0,z0:0,x1:9,z1:9}, door, swing, [{ w: 1, d: 1 }], { seed: 7, wallClear: 0, clear: 0, step: 3 });
check('step 3 places', res14.placed.length === 1);

// Many boxes in large room, likely all placed.
var big = [];
for (var n = 0; n < 10; n++) big.push({ w: 1, d: 1 });
var res15 = F.placeFurniture({x0:0,z0:0,x1:19,z1:19}, {x0:0,z0:0,x1:0,z1:0}, {x0:-1,z0:-1,x1:-1,z1:-1}, big, { seed: 9, wallClear: 1, clear: 1 });
check('ten small boxes placed', res15.placed.length === 10 && res15.missed.length === 0);

// Bounds: every placed box inside room minus wallClear.
var inBounds = res15.placed.every(function (b) { return b.x0 >= 1 && b.z0 >= 1 && b.x1 <= 18 && b.z1 <= 18; });
check('all placed in bounds', inBounds);

// Placed records original index.
var res16 = F.placeFurniture(room, door, swing, [{ w: 1, d: 1 }, { w: 99, d: 99 }, { w: 1, d: 1 }], { seed: 1, wallClear: 0, clear: 0 });
check('placed indices recorded', res16.placed.length === 2);
check('missed index is 1', res16.missed[0] === 1);

// PRNG uniform-ish sanity: 1000 draws within 0.3..0.7
var rr = F.mulberry32(123);
var mid = 0;
for (var t = 0; t < 1000; t++) { var v = rr(); if (v > 0.3 && v < 0.7) mid++; }
check('prng roughly uniform', mid > 300 && mid < 500);

console.log('SUMMARY pass=' + pass + ' fail=' + fail);
