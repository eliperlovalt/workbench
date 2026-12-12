// zfight.js
// Plain ES2015. No dependencies. Browser script tag and Node.
// Quad form: { id, axis (0..2), plane (number), aMin, aMax, bMin, bMax, aAxis, bAxis }
// where aAxis and bAxis are the two remaining axes in sorted order.
// Coplanar means same axis and same plane. Overlap means positive-area intersection.

(function (root) {
  'use strict';

  // ---- normalize a quad into the canonical form ----
  // Given corners [p0,p1,p2,p3] in voxel space and an id, derive axis, plane,
  // and the min/max rectangle in the two remaining axes.
  function normalizeQuad(id, corners) {
    if (!corners || corners.length !== 4) return null;
    // Find the axis on which all four corners agree.
    var axis = -1;
    for (var ax = 0; ax < 3; ax++) {
      var first = corners[0][ax];
      var same = true;
      for (var i = 1; i < 4; i++) if (corners[i][ax] !== first) { same = false; break; }
      if (same) { axis = ax; break; }
    }
    if (axis === -1) return null; // not axis-aligned
    var aAxis = (axis + 1) % 3;
    var bAxis = (axis + 2) % 3;
    var plane = corners[0][axis];
    var aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
    for (var j = 0; j < 4; j++) {
      var a = corners[j][aAxis], b = corners[j][bAxis];
      if (a < aMin) aMin = a;
      if (a > aMax) aMax = a;
      if (b < bMin) bMin = b;
      if (b > bMax) bMax = b;
    }
    return { id: id, axis: axis, plane: plane, aMin: aMin, aMax: aMax, bMin: bMin, bMax: bMax, aAxis: aAxis, bAxis: bAxis };
  }

  // ---- group by (axis, plane) ----
  // Two quads can only be coplanar if they share both. Sort by axis, then plane,
  // then walk equal runs. That is the first sweep and gives O(n log n).
  function groupCoplanar(quads) {
    var arr = quads.slice();
    arr.sort(function (x, y) {
      if (x.axis !== y.axis) return x.axis - y.axis;
      if (x.plane !== y.plane) return x.plane - y.plane;
      if (x.aMin !== y.aMin) return x.aMin - y.aMin;
      return x.bMin - y.bMin;
    });
    var groups = [];
    var i = 0;
    while (i < arr.length) {
      var j = i + 1;
      while (j < arr.length && arr[j].axis === arr[i].axis && arr[j].plane === arr[i].plane) j++;
      groups.push(arr.slice(i, j));
      i = j;
    }
    return groups;
  }

  // ---- overlap test in the 2D rectangle ----
  // Positive-area intersection: aMin < otherMax AND otherMin < aMax on both axes.
  // Touching edges are reported separately.
  function rectRelation(p, q) {
    var aOverlap = Math.min(p.aMax, q.aMax) - Math.max(p.aMin, q.aMin);
    var bOverlap = Math.min(p.bMax, q.bMax) - Math.max(p.bMin, q.bMin);
    if (aOverlap > 0 && bOverlap > 0) return 'overlap';
    if (aOverlap === 0 && bOverlap > 0) return 'touch';
    if (bOverlap === 0 && aOverlap > 0) return 'touch';
    if (aOverlap === 0 && bOverlap === 0) return 'corner';
    return 'none';
  }

  // ---- find coplanar overlapping pairs ----
  // For each group, sort by aMin and sweep. For each quad, scan forward while
  // the next aMin is less than the current aMax (so a-ranges can overlap), test
  // the b-range, and stop when aMin >= current aMax. That gives O(g log g + k)
  // per group, with k the number of a-overlapping candidates tested.
  function findCoplanarOverlaps(quads) {
    var norm = [];
    for (var i = 0; i < quads.length; i++) {
      var q = quads[i].corners ? normalizeQuad(quads[i].id, quads[i].corners) : quads[i];
      if (q) norm.push(q);
    }
    var groups = groupCoplanar(norm);
    var pairs = [];
    for (var gi = 0; gi < groups.length; gi++) {
      var g = groups[gi];
      // g is already sorted by aMin. Sweep.
      for (var x = 0; x < g.length; x++) {
        var p = g[x];
        for (var y = x + 1; y < g.length; y++) {
          var r = g[y];
          // Since g is sorted by aMin, once r.aMin >= p.aMax, no later quad can overlap p on a.
          if (r.aMin >= p.aMax) break;
          var rel = rectRelation(p, r);
          if (rel === 'overlap') {
            pairs.push({ a: p.id, b: r.id, axis: p.axis, plane: p.plane, kind: 'overlap' });
          } else if (rel === 'touch') {
            pairs.push({ a: p.id, b: r.id, axis: p.axis, plane: p.plane, kind: 'touch' });
          }
        }
      }
    }
    return pairs;
  }

  var api = { findCoplanarOverlaps: findCoplanarOverlaps, normalizeQuad: normalizeQuad };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZFight = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
