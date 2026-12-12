// greedy-mesher.test.js
// Run with: node greedy-mesher.test.js
var G = require('./greedy-mesher.js');
var pass = 0, fail = 0;
function check(name, cond) {
  console.assert(cond, name);
  cond ? pass++ : fail++;
}

function emptyChunk() { var c = new Array(4096); for (var i = 0; i < 4096; i++) c[i] = 0; return c; }
function setVox(c, x, y, z, id) { c[x + 16 * (y + 16 * z)] = id; }
function getVox(c, x, y, z) { return c[x + 16 * (y + 16 * z)]; }

// 1. empty chunk -> no quads
var e = emptyChunk();
check('empty chunk yields zero quads', G.greedyMesh(e).length === 0);

// 2. single solid voxel -> exactly 6 quads
var one = emptyChunk(); setVox(one, 5, 5, 5, 1);
var q1 = G.greedyMesh(one);
check('single voxel six faces', q1.length === 6);

// 3. all six quads have id 1
check('all quads carry id 1', q1.every(function (q) { return q.id === 1; }));

// 4. all six quads have distinct axis+dir pairs
var seen = {};
q1.forEach(function (q) { seen[q.axis + ':' + q.dir] = true; });
check('six distinct axis-dir pairs', Object.keys(seen).length === 6);

// 5. the +x face plane is at x=6
var px = q1.filter(function (q) { return q.axis === 0 && q.dir === 1; })[0];
check('+x face plane at 6', px.corners.every(function (c) { return c[0] === 6; }));

// 6. the -x face plane is at x=5
var nx = q1.filter(function (q) { return q.axis === 0 && q.dir === -1; })[0];
check('-x face plane at 5', nx.corners.every(function (c) { return c[0] === 5; }));

// 7. two adjacent solid voxels share a hidden face, so 10 quads not 12
var two = emptyChunk(); setVox(two, 5, 5, 5, 1); setVox(two, 6, 5, 5, 1);
var q2 = G.greedyMesh(two);
check('two adjacent voxels give 10 quads', q2.length === 10);

// 8. the shared face is culled: no -x face at x=6 and no +x face at x=5
var bad = q2.filter(function (q) {
  return (q.axis === 0 && q.dir === -1 && q.corners.every(function (c) { return c[0] === 6; })) ||
         (q.axis === 0 && q.dir === 1 && q.corners.every(function (c) { return c[0] === 5; }));
});
check('shared face culled', bad.length === 0);

// 9. two voxels in a row merge into one quad on the +x side of length 1 (only the end voxel)
// The +x face of a 2-long row is a 1x1 quad, not a 2x1, because it is a single end face.
var px2 = q2.filter(function (q) { return q.axis === 0 && q.dir === 1 && q.corners.every(function (c) { return c[0] === 7; }); });
check('end +x face is 1x1', px2.length === 1 && px2[0].corners.length === 4);

// 10. a 2x2x2 solid block yields 24 quads (6 faces x 4 cells, none merged across corners)
var blk = emptyChunk();
for (var x = 0; x < 2; x++) for (var y = 0; y < 2; y++) for (var z = 0; z < 2; z++) setVox(blk, x, y, z, 1);
var q3 = G.greedyMesh(blk);
check('2x2x2 block yields 24 quads', q3.length === 24);

// 11. a flat 16x16x1 slab merges to 6 quads, not 256
var slab = emptyChunk();
for (var x = 0; x < 16; x++) for (var z = 0; z < 16; z++) setVox(slab, x, 0, z, 2);
var q4 = G.greedyMesh(slab);
check('flat slab merges to 6 quads', q4.length === 6);

// 12. slab quads carry id 2
check('slab quads carry id 2', q4.every(function (q) { return q.id === 2; }));

// 13. the +y slab face is a single 16x16 quad
var py = q4.filter(function (q) { return q.axis === 1 && q.dir === 1; });
check('+y slab face is one quad', py.length === 1);
var pyW = py[0].corners[1][0] - py[0].corners[0][0];
var pyH = py[0].corners[2][2] - py[0].corners[0][2];
check('+y slab face spans 16x16', pyW === 16 && pyH === 16);

// 14. neighbour occlusion culls a face across the chunk boundary
var single = emptyChunk(); setVox(single, 0, 0, 0, 3);
var withNeighbour = G.greedyMesh(single, function (nx, ny, nz) {
  if (nx === -1 && ny === 0 && nz === 0) return 3; // solid neighbour to the -x
  return 0;
});
var noNeighbour = G.greedyMesh(single);
check('neighbour culls the -x face', withNeighbour.length === noNeighbour.length - 1);

// 15. no quad has a zero-width or zero-height side
var zero = q4.filter(function (q) {
  return q.min[0] === q.max[0] && q.min[1] === q.max[1] ||
         q.min[1] === q.max[1] && q.min[2] === q.max[2] ||
         q.min[0] === q.max[0] && q.min[2] === q.max[2];
});
check('no degenerate quads', zero.length === 0);

// 16. every quad has exactly four corners
check('every quad has four corners', q4.concat(q1).every(function (q) { return q.corners.length === 4; }));

// 17. face winding: +x normal quad has its cross product pointing +x
function normal(q) {
  var a = [q.corners[1][0] - q.corners[0][0], q.corners[1][1] - q.corners[0][1], q.corners[1][2] - q.corners[0][2]];
  var b = [q.corners[3][0] - q.corners[0][0], q.corners[3][1] - q.corners[0][1], q.corners[3][2] - q.corners[0][2]];
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
check('+x quad normal points +x', normal(px)[0] > 0);

// 18. -x quad normal points -x
check('-x quad normal points -x', normal(nx)[0] < 0);

// 19. all -1 direction quads have negative normal on their axis
var negOk = true;
q1.filter(function (q) { return q.dir === -1; }).forEach(function (q) {
  var n = normal(q);
  if (n[q.axis] >= 0) negOk = false;
});
check('all -1 dir quads point outward', negOk);

// 20. two colours never merge into one quad
var twoCol = emptyChunk();
setVox(twoCol, 0, 0, 0, 1); setVox(twoCol, 1, 0, 0, 2);
var q5 = G.greedyMesh(twoCol);
var mixed = q5.filter(function (q) { return q.id !== 1 && q.id !== 2; });
check('no mixed-colour quads', mixed.length === 0);

// 21. invalid chunk length yields empty array
check('bad chunk length yields empty array', G.greedyMesh(new Array(10)).length === 0);

// 22. null chunk yields empty array
check('null chunk yields empty array', G.greedyMesh(null).length === 0);

// 23. full 16x16x16 solid chunk yields exactly 6 quads (each outer face merges to one)
var full = new Array(4096); for (var i = 0; i < 4096; i++) full[i] = 1;
var q6 = G.greedyMesh(full);
check('full chunk merges to 6 quads', q6.length === 6);

// 24. full chunk with air only in one voxel: exactly 6 extra faces appear
var hole = full.slice(); hole[8 + 16 * 8 + 16 * 16 * 8] = 0;
var q7 = G.greedyMesh(hole);
check('one air hole adds six faces', q7.length === 12);

console.log('SUMMARY pass=' + pass + ' fail=' + fail);
