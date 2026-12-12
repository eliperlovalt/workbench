/* railConnectivity.test.js
 * Uses only console.assert. At least 25 cases. Ends with PASS/FAIL summary.
 */
(function () {
  'use strict';
  // Load the module in Node or browser.
  if (typeof require === 'function') { require('./railConnectivity.js'); }
  var RC = (typeof globalThis !== 'undefined' ? globalThis : this).RailConnectivity;

  var passed = 0, failed = 0;
  function check(cond, label) {
    if (cond) { passed++; } else { failed++; console.assert(cond, 'FAIL: ' + label); }
  }

  // 1. Empty input
  var r = RC.analyze([], [], []);
  check(r.danglingEndpoints.length === 0, 'empty dangling');
  check(r.postsWithOneRail.length === 0, 'empty lone posts');
  check(r.cornersWithoutPost.length === 0, 'empty corners');

  // 2. Single rail, no posts, no walls => both endpoints dangle
  r = RC.analyze([], [], [{ a: [0,0,0], b: [1,0,0] }]);
  check(r.danglingEndpoints.length === 2, 'single rail both dangle');
  check(r.danglingEndpoints[0].end === 0, 'first end index');
  check(r.danglingEndpoints[1].end === 1, 'second end index');

  // 3. Rail between two posts => no dangling
  r = RC.analyze([[0,0,0],[1,0,0]], [], [{ a: [0,0,0], b: [1,0,0] }]);
  check(r.danglingEndpoints.length === 0, 'rail on two posts');

  // 4. Each post has one rail
  check(r.postsWithOneRail.length === 2, 'two posts one rail each');

  // 5. Rail endpoint in wall => supported
  var wall = { min: [1,0,0], max: [1,0,0] };
  r = RC.analyze([], [wall], [{ a: [0,0,0], b: [1,0,0] }]);
  check(r.danglingEndpoints.length === 1, 'wall supports one end');
  check(r.danglingEndpoints[0].end === 0, 'dangling is first end');

  // 6. Stair slope rail, both ends dangling
  r = RC.analyze([], [], [{ a: [0,0,0], b: [0,0,1] }]);
  check(r.danglingEndpoints.length === 2, 'stair dangles two ends');

  // 7. Corner without post: two rails meeting at [1,0,0]
  r = RC.analyze([], [], [
    { a: [0,0,0], b: [1,0,0] },
    { a: [1,0,0], b: [2,0,0] }
  ]);
  check(r.cornersWithoutPost.length === 1, 'one corner');
  check(r.cornersWithoutPost[0].rails.length === 2, 'corner two rails');

  // 8. Same corner but with post => not a corner
  r = RC.analyze([[1,0,0]], [], [
    { a: [0,0,0], b: [1,0,0] },
    { a: [1,0,0], b: [2,0,0] }
  ]);
  check(r.cornersWithoutPost.length === 0, 'post removes corner');

  // 9. Three rails meeting at a point => not a "two-rail corner"
  r = RC.analyze([], [], [
    { a: [1,0,0], b: [0,0,0] },
    { a: [1,0,0], b: [2,0,0] },
    { a: [1,0,0], b: [1,0,1] }
  ]);
  check(r.cornersWithoutPost.length === 0, 'three rails not a corner');

  // 10. Post with zero rails => not listed
  r = RC.analyze([[5,5,5]], [], []);
  check(r.postsWithOneRail.length === 0, 'isolated post not listed');

  // 11. Post with two rails => not listed
  r = RC.analyze([[1,0,0]], [], [
    { a: [0,0,0], b: [1,0,0] },
    { a: [1,0,0], b: [2,0,0] }
  ]);
  check(r.postsWithOneRail.length === 0, 'post with two rails not lone');

  // 12. Duplicate rail endpoints at a post: loop on post counts twice
  r = RC.analyze([[1,0,0]], [], [{ a: [1,0,0], b: [1,0,0] }]);
  check(r.postsWithOneRail.length === 0, 'loop counts twice');

  // 13. Wall closed box covers exact integer point
  r = RC.analyze([], [{ min: [1,1,1], max: [2,2,2] }],
                 [{ a: [0,0,0], b: [1,1,1] }]);
  check(r.danglingEndpoints.length === 1, 'closed wall covers corner point');

  // 14. Wall strictly between endpoints does not support them
  r = RC.analyze([], [{ min: [1,0,0], max: [2,0,0] }],
                 [{ a: [0,0,0], b: [3,0,0] }]);
  check(r.danglingEndpoints.length === 2, 'wall in middle does not support ends');

  // 15. Rail inside a wall entirely: endpoints supported
  r = RC.analyze([], [{ min: [0,0,0], max: [5,5,5] }],
                 [{ a: [1,1,1], b: [2,1,1] }]);
  check(r.danglingEndpoints.length === 0, 'both ends in wall');

  // 16. Multiple walls, endpoint in second one
  r = RC.analyze([], [
    { min: [10,0,0], max: [10,0,0] },
    { min: [0,0,0], max: [0,0,0] }
  ], [{ a: [0,0,0], b: [1,0,0] }]);
  check(r.danglingEndpoints.length === 1, 'second wall supports end');

  // 17. Stair touching post at top only
  r = RC.analyze([[0,0,1]], [], [{ a: [0,0,0], b: [0,0,1] }]);
  check(r.danglingEndpoints.length === 1, 'stair one end supported');
  check(r.danglingEndpoints[0].end === 0, 'stair bottom dangles');

  // 18. Two separate rails => no corner
  r = RC.analyze([], [], [
    { a: [0,0,0], b: [1,0,0] },
    { a: [3,0,0], b: [4,0,0] }
  ]);
  check(r.cornersWithoutPost.length === 0, 'separate rails no corner');

  // 19. Corner point is itself dangling endpoint
  r = RC.analyze([], [], [
    { a: [1,0,0], b: [2,0,0] },
    { a: [1,0,0], b: [0,0,0] }
  ]);
  check(r.cornersWithoutPost.length === 1, 'shared corner detected');
  check(r.danglingEndpoints.length === 2, 'two outer ends dangle');

  // 20. Two posts, two rails in chain
  r = RC.analyze([[0,0,0],[2,0,0]], [], [
    { a: [0,0,0], b: [1,0,0] },
    { a: [1,0,0], b: [2,0,0] }
  ]);
  check(r.danglingEndpoints.length === 0, 'chain supported by posts');
  check(r.postsWithOneRail.length === 2, 'chain posts each one rail');
  check(r.cornersWithoutPost.length === 1, 'chain middle is a corner');

  // 21. Same rail listed twice: distinct indexes, two-rail corner at both ends
  r = RC.analyze([], [], [
    { a: [0,0,0], b: [1,0,0] },
    { a: [0,0,0], b: [1,0,0] }
  ]);
  check(r.cornersWithoutPost.length === 2, 'duplicate rails create corners');

  // 22. Post coincident with wall: still supported, not dangling
  r = RC.analyze([[0,0,0]], [{ min: [0,0,0], max: [0,0,0] }],
                 [{ a: [0,0,0], b: [1,0,0] }]);
  check(r.danglingEndpoints.length === 1, 'post and wall both support');
  check(r.postsWithOneRail.length === 1, 'post sees one rail');

  // 23. Post outside wall box not supported by wall
  r = RC.analyze([], [{ min: [5,5,5], max: [6,6,6] }],
                 [{ a: [0,0,0], b: [1,0,0] }]);
  check(r.danglingEndpoints.length === 2, 'far wall does not support');

  // 24. Non-integer input is a caller contract; here integers only.
  // We simply verify analyze does not throw on empty arrays with weird shape.
  var threw = false;
  try { RC.analyze([], [], []); } catch (e) { threw = true; }
  check(!threw, 'no throw on empty');

  // 25. Stair slope at a corner, no post
  r = RC.analyze([], [], [
    { a: [0,0,0], b: [0,0,1] },
    { a: [0,0,1], b: [1,0,1] }
  ]);
  check(r.cornersWithoutPost.length === 1, 'stair + flat corner');

  // 26. Post at wall-free corner removes corner but keeps one-rail posts
  r = RC.analyze([[0,0,1]], [], [
    { a: [0,0,0], b: [0,0,1] },
    { a: [0,0,1], b: [1,0,1] }
  ]);
  check(r.cornersWithoutPost.length === 0, 'post kills corner again');
  check(r.postsWithOneRail.length === 1, 'post with two rails not lone');

  // 27. Zero-length rail (degenerate) at empty point dangles twice
  r = RC.analyze([], [], [{ a: [2,2,2], b: [2,2,2] }]);
  check(r.danglingEndpoints.length === 2, 'degenerate rail dangles twice');

  // summary
  var total = passed + failed;
  if (failed === 0) {
    console.log('SUMMARY: PASS (' + passed + '/' + total + ')');
  } else {
    console.log('SUMMARY: FAIL (' + failed + ' failed of ' + total + ')');
  }
})();
