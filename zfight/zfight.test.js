// zfight.test.js
// Run with: node zfight.test.js
var Z = require('./zfight.js');
var pass = 0, fail = 0;
function check(name, cond) {
  console.assert(cond, name);
  cond ? pass++ : fail++;
}

// Helper: build a quad on axis 0 (x plane) at plane x=p, spanning y in [y0,y1], z in [z0,z1].
function qx(id, p, y0, y1, z0, z1) {
  return { id: id, axis: 0, plane: p, aMin: y0, aMax: y1, bMin: z0, bMax: z1, aAxis: 1, bAxis: 2 };
}
// Axis 1 (y plane) at plane y=p, spanning x in [x0,x1], z in [z0,z1].
function qy(id, p, x0, x1, z0, z1) {
  return { id: id, axis: 1, plane: p, aMin: x0, aMax: x1, bMin: z0, bMax: z1, aAxis: 0, bAxis: 2 };
}

// 1. empty input
check('empty yields empty', Z.findCoplanarOverlaps([]).length === 0);

// 2. one quad, no pair
check('one quad yields empty', Z.findCoplanarOverlaps([qx(1, 0, 0, 1, 0, 1)]).length === 0);

// 3. two quads on different planes: no pair
var r3 = Z.findCoplanarOverlaps([qx(1, 0, 0, 1, 0, 1), qx(2, 1, 0, 1, 0, 1)]);
check('different planes no pair', r3.length === 0);

// 4. two quads on different axes: no pair
var r4 = Z.findCoplanarOverlaps([qx(1, 0, 0, 1, 0, 1), qy(2, 0, 0, 1, 0, 1)]);
check('different axes no pair', r4.length === 0);

// 5. identical quads: overlap
var r5 = Z.findCoplanarOverlaps([qx(1, 0, 0, 1, 0, 1), qx(2, 0, 0, 1, 0, 1)]);
check('identical quads overlap', r5.length === 1 && r5[0].kind === 'overlap');

// 6. partial overlap
var r6 = Z.findCoplanarOverlaps([qx(1, 0, 0, 2, 0, 2), qx(2, 0, 1, 3, 1, 3)]);
check('partial overlap detected', r6.length === 1 && r6[0].kind === 'overlap');

// 7. shared edge, not overlap
var r7 = Z.findCoplanarOverlaps([qx(1, 0, 0, 1, 0, 1), qx(2, 0, 1, 2, 0, 1)]);
check('shared edge is touch not overlap', r7.length === 1 && r7[0].kind === 'touch');

// 8. shared corner
var r8 = Z.findCoplanarOverlaps([qx(1, 0, 0, 1, 0, 1), qx(2, 0, 1, 2, 1, 2)]);
check('shared corner not reported as overlap or touch', r8.length === 0);

// 9. disjoint
var r9 = Z.findCoplanarOverlaps([qx(1, 0, 0, 1, 0, 1), qx(2, 0, 5, 6, 5, 6)]);
check('disjoint no pair', r9.length === 0);

// 10. three quads, two overlap
var r10 = Z.findCoplanarOverlaps([qx(1, 0, 0, 2, 0, 2), qx(2, 0, 1, 3, 1, 3), qx(3, 0, 10, 11, 10, 11)]);
check('three quads two overlap', r10.length === 1);

// 11. three quads all overlap: three pairs
var r11 = Z.findCoplanarOverlaps([qx(1, 0, 0, 3, 0, 3), qx(2, 0, 1, 4, 1, 4), qx(3, 0, 2, 5, 2, 5)]);
check('three overlapping gives three pairs', r11.length === 3);

// 12. two planes, one pair each
var r12 = Z.findCoplanarOverlaps([
  qx(1, 0, 0, 1, 0, 1), qx(2, 0, 0, 1, 0, 1),
  qx(3, 5, 0, 1, 0, 1), qx(4, 5, 0, 1, 0, 1)
]);
check('two planes two pairs', r12.length === 2);

// 13. normalized corners form
var r13 = Z.findCoplanarOverlaps([
  { id: 1, corners: [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]] },
  { id: 2, corners: [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]] }
]);
check('corner form normalized and overlapped', r13.length === 1 && r13[0].kind === 'overlap');

// 14. non-axis-aligned corner quad is rejected
var r14 = Z.findCoplanarOverlaps([
  { id: 1, corners: [[0, 0, 0], [1, 1, 0], [1, 1, 1], [0, 0, 1]] }
]);
check('skewed quad rejected', r14.length === 0);

// 15. large batch, no overlaps, linear-ish
var many = [];
for (var i = 0; i < 500; i++) many.push(qx(i, 0, i * 2, i * 2 + 1, 0, 1));
var r15 = Z.findCoplanarOverlaps(many);
check('500 disjoint quads no pairs', r15.length === 0);

// 16. large batch, all overlapping at one point
var all = [];
for (var j = 0; j < 100; j++) all.push(qx(j, 0, 0, 1, 0, 1));
var r16 = Z.findCoplanarOverlaps(all);
check('100 identical quads give 4950 pairs', r16.length === 4950);

// 17. touching chains not reported as overlap
var chain = [qx(1, 0, 0, 1, 0, 1), qx(2, 0, 1, 2, 0, 1), qx(3, 0, 2, 3, 0, 1)];
var r17 = Z.findCoplanarOverlaps(chain);
check('chain of touches gives two touch pairs', r17.filter(function (p) { return p.kind === 'touch'; }).length === 2);

// 18. one inside another
var r18 = Z.findCoplanarOverlaps([qx(1, 0, 0, 10, 0, 10), qx(2, 0, 2, 3, 2, 3)]);
check('contained quad overlaps', r18.length === 1 && r18[0].kind === 'overlap');

// 19. same id repeated still reported as pair
var r19 = Z.findCoplanarOverlaps([qx(7, 0, 0, 1, 0, 1), qx(7, 0, 0, 1, 0, 1)]);
check('same id still a pair', r19.length === 1);

// 20. axis 1 quads
var r20 = Z.findCoplanarOverlaps([qy(1, 0, 0, 1, 0, 1), qy(2, 0, 0, 1, 0, 1)]);
check('axis 1 pair overlap', r20.length === 1 && r20[0].kind === 'overlap');

// 21. mixed axes mixed planes
var r21 = Z.findCoplanarOverlaps([
  qx(1, 0, 0, 1, 0, 1), qx(2, 0, 0, 1, 0, 1),
  qy(3, 0, 0, 1, 0, 1), qy(4, 0, 0, 1, 0, 1)
]);
check('mixed axes two independent pairs', r21.length === 2);

// 22. pair fields carry axis and plane
check('pair carries axis and plane', r5[0].axis === 0 && r5[0].plane === 0);

console.log('SUMMARY pass=' + pass + ' fail=' + fail);
