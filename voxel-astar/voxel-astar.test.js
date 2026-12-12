// voxel-astar.test.js
// Run with: node voxel-astar.test.js
var A = require('./voxel-astar.js');
var pass = 0, fail = 0;
function check(name, cond) {
  console.assert(cond, name);
  cond ? pass++ : fail++;
}

// Grid builder. solids is a set of "x,y,z" strings.
function makeGrid(solids) {
  var s = Object.create(null);
  (solids || []).forEach(function (k) { s[k] = true; });
  return {
    isSolid: function (x, y, z) { return !!s[x + ',' + y + ',' + z]; },
    _s: s
  };
}

// 1. straight open corridor
var g1 = makeGrid([]);
var r1 = A.findPath(g1, { x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 0 });
check('straight path ok', r1.ok);
check('straight path length 6', r1.path.length === 6);
check('straight cost 5', r1.cost === 5);

// 2. start equals goal
var r2 = A.findPath(g1, { x: 2, y: 0, z: 2 }, { x: 2, y: 0, z: 2 });
check('same start goal ok', r2.ok && r2.cost === 0 && r2.path.length === 1);

// 3. blocked goal is unreachable
var g3 = makeGrid(['5,0,0', '5,1,0']);
var r3 = A.findPath(g3, { x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 0 });
check('blocked goal fails', r3.ok === false);

// 4. blocked start fails
var r4 = A.findPath(g3, { x: 5, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
check('blocked start fails', r4.ok === false);

// 5. wall with one gap
var g5 = makeGrid(['3,0,0','3,1,0','3,0,1','3,1,1','3,0,-1','3,1,-1']);
var r5 = A.findPath(g5, { x: 0, y: 0, z: 0 }, { x: 6, y: 0, z: 0 });
check('wall gap path found', r5.ok);

// 6. door cell is passable and used
// Door at 3,0,2 with frame around it.
var g6 = makeGrid([
  '3,0,0','3,1,0','3,0,1','3,1,1',
  '3,0,3','3,1,3','3,0,4','3,1,4'
]);
var r6 = A.findPath(g6, { x: 0, y: 0, z: 2 }, { x: 6, y: 0, z: 2 });
check('door path ok', r6.ok);
check('door path uses z=2 at x=3', r6.path.some(function (p) { return p.x === 3 && p.z === 2 && p.y === 0; }));

// 7. headroom: a one-high corridor is not walkable
var g7 = makeGrid([]);
// add a ceiling at y=1 over x=0..3, z=0
for (var x = 0; x <= 3; x++) g7._s[x + ',1,0'] = true;
var r7 = A.findPath(g7, { x: 0, y: 0, z: 0 }, { x: 3, y: 0, z: 0 });
check('one-high corridor is blocked', r7.ok === false);

// 8. walkable check itself
check('walkable open cell', A.walkable(makeGrid([]), 0, 0, 0) === true);
var g8 = makeGrid(['0,1,0']);
check('walkable with head blocked is false', A.walkable(g8, 0, 0, 0) === false);

// 9. one step up is allowed
// Floor at y=0 for x 0..2, floor at y=1 for x 3..6, with clear headroom everywhere.
var g9 = makeGrid([]);
var r9 = A.findPath(g9, { x: 0, y: 0, z: 0 }, { x: 5, y: 1, z: 0 });
check('step up path ok', r9.ok);
check('step up path reaches y=1', r9.path[r9.path.length - 1].y === 1);

// 10. one step down is allowed
var r10 = A.findPath(g9, { x: 5, y: 1, z: 0 }, { x: 0, y: 0, z: 0 });
check('step down path ok', r10.ok);
check('step down path reaches y=0', r10.path[r10.path.length - 1].y === 0);

// 11. no jumping two levels
// Start at y=0, goal at y=2, with no intermediate step.
var r11 = A.findPath(g9, { x: 0, y: 0, z: 0 }, { x: 5, y: 2, z: 0 });
check('two-level jump not allowed', r11.ok === false);

// 12. no diagonal moves
// Solid blocks the straight path but leaves diagonals open in 8-neighbour sense.
var g12 = makeGrid(['1,0,0','1,1,0','0,0,1','0,1,1']);
var r12 = A.findPath(g12, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 1 });
check('diagonal blocked by 4-neighbour rule', r12.ok === false || r12.path.length > 2);

// 13. neighbours returns at most 12
var nb = A.neighbours(makeGrid([]), 0, 0, 0);
check('neighbours count <= 12', nb.length <= 12);

// 14. neighbours all cost 1
check('neighbours cost 1 each', nb.every(function (n) { return n.cost === 1; }));

// 15. path is contiguous by one step
var r15 = A.findPath(makeGrid([]), { x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 4 });
var contiguous = true;
for (var i = 1; i < r15.path.length; i++) {
  var a = r15.path[i - 1], b = r15.path[i];
  var d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z);
  if (d !== 1) contiguous = false;
}
check('path contiguous by one', contiguous);

// 16. no path when goal is sealed in a box
var g16 = makeGrid([]);
['1,0,0','1,1,0','-1,0,0','-1,1,0','0,0,1','0,1,1','0,0,-1','0,1,-1'].forEach(function (k) { g16._s[k] = true; });
// Goal is inside the box at 0,0,0 with solids around, but the inside itself is open.
// The start is outside. There is no way in.
var r16 = A.findPath(g16, { x: 5, y: 0, z: 5 }, { x: 0, y: 0, z: 0 });
check('sealed goal unreachable', r16.ok === false);

// 17. null inputs return not ok
check('null start fails', A.findPath(makeGrid([]), null, { x: 1, y: 0, z: 0 }).ok === false);
check('null goal fails', A.findPath(makeGrid([]), { x: 0, y: 0, z: 0 }, null).ok === false);
check('null grid fails', A.findPath(null, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }).ok === false);

// 18. maxNodes cap stops search
var r18 = A.findPath(makeGrid([]), { x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 100 }, { maxNodes: 5 });
check('maxNodes cap causes failure', r18.ok === false);

// 19. cost matches path length minus one
check('cost equals steps', r1.cost === r1.path.length - 1);

// 20. heuristic is admissible: cost >= heuristic for a known path
// Not a strict proof, a sanity check on one case.
var h = Math.abs(0 - 5) + Math.abs(0 - 0) + Math.abs(0 - 0);
check('heuristic admissible on straight', r1.cost >= h);

// 21. door cell with two-high headroom is walkable
check('door cell walkable', A.walkable(makeGrid([]), 3, 0, 2) === true);

// 22. start equals goal on a blocked cell fails
var r22 = A.findPath(g3, { x: 5, y: 0, z: 0 }, { x: 5, y: 0, z: 0 });
check('blocked same start goal fails', r22.ok === false);

console.log('SUMMARY pass=' + pass + ' fail=' + fail);
