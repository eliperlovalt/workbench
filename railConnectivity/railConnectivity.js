/* railConnectivity.js
 * Plain ES2015, no dependencies. UMD-ish: attaches to globalThis.
 * Exposes RailConnectivity with one function: analyze(posts, walls, rails).
 */
(function (root) {
  'use strict';

  // ---------- helpers ----------

  function key(p) {
    return p[0] + ',' + p[1] + ',' + p[2];
  }

  function samePoint(a, b) {
    return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  }

  // Return true if integer point p is inside or on the closed box.
  // Assumes box = {min:[x,y,z], max:[x,y,z]}.
  function pointInBox(p, box) {
    return (
      p[0] >= box.min[0] && p[0] <= box.max[0] &&
      p[1] >= box.min[1] && p[1] <= box.max[1] &&
      p[2] >= box.min[2] && p[2] <= box.max[2]
    );
  }

  // ---------- algorithm 1: classify rail endpoints ----------
  // For every rail segment, test both endpoints against posts and walls.
  // An endpoint "is supported" if it coincides with a post or lies in a wall.
  // Time: O(R * (P + W)) where R=rails, P=posts, W=walls.
  // We build a post set for O(1) lookup and a wall list for linear scan.
  function classifyEndpoints(postSet, walls, rails) {
    var dangling = [];
    for (var i = 0; i < rails.length; i++) {
      var r = rails[i];
      var ends = [r.a, r.b];
      for (var e = 0; e < 2; e++) {
        var p = ends[e];
        var onPost = postSet.has(key(p));
        var inWall = false;
        for (var w = 0; w < walls.length; w++) {
          if (pointInBox(p, walls[w])) { inWall = true; break; }
        }
        if (!onPost && !inWall) {
          dangling.push({ railIndex: i, end: e, point: p.slice() });
        }
      }
    }
    return dangling;
  }

  // ---------- algorithm 2: posts with a single rail ----------
  // Count, for each post, how many rail endpoints equal it.
  // A "rail" touching a post at both ends (loop on one post) counts twice;
  // this is documented and the test data avoids ambiguity.
  // Time: O(P + R).
  function loneRails(postSet, rails) {
    var counts = Object.create(null);
    for (var i = 0; i < rails.length; i++) {
      var r = rails[i];
      [r.a, r.b].forEach(function (p) {
        var k = key(p);
        if (postSet.has(k)) {
          counts[k] = (counts[k] || 0) + 1;
        }
      });
    }
    var lone = [];
    postSet.forEach(function (k) {
      if ((counts[k] || 0) === 1) {
        var parts = k.split(',');
        lone.push([+parts[0], +parts[1], +parts[2]]);
      }
    });
    return lone;
  }

  // ---------- algorithm 3: corners without a post ----------
  // Group every rail endpoint by lattice point. A corner is any lattice
  // point touched by exactly two distinct rail segments, where the point is
  // not a post. We also require the two rails to be distinct indexes.
  // Time: O(R).
  function corners(rails, postSet) {
    var byPoint = Object.create(null);
    for (var i = 0; i < rails.length; i++) {
      var r = rails[i];
      [r.a, r.b].forEach(function (p) {
        var k = key(p);
        if (!byPoint[k]) { byPoint[k] = { point: p.slice(), rails: [] }; }
        if (byPoint[k].rails.indexOf(i) === -1) {
          byPoint[k].rails.push(i);
        }
      });
    }
    var out = [];
    Object.keys(byPoint).forEach(function (k) {
      var entry = byPoint[k];
      if (entry.rails.length === 2 && !postSet.has(k)) {
        out.push({ point: entry.point, rails: entry.rails.slice() });
      }
    });
    return out;
  }

  // ---------- public ----------
  function analyze(posts, walls, rails) {
    if (!Array.isArray(posts)) { posts = []; }
    if (!Array.isArray(walls)) { walls = []; }
    if (!Array.isArray(rails)) { rails = []; }

    var postSet = new Set();
    for (var i = 0; i < posts.length; i++) { postSet.add(key(posts[i])); }

    return {
      danglingEndpoints: classifyEndpoints(postSet, walls, rails),
      postsWithOneRail: loneRails(postSet, rails),
      cornersWithoutPost: corners(rails, postSet)
    };
  }

  root.RailConnectivity = { analyze: analyze };
})(typeof globalThis !== 'undefined' ? globalThis : this);
