// lod-planner.js
// Plain ES2015. No dependencies. Browser script tag and Node.
// Objects: { id, center:{x,y,z}, radius, lods:[{level, triangles}] } from high to low detail.
// Camera: { pos:{x,y,z}, fovDeg, viewportHeight }.

(function (root) {
  'use strict';

  var DEG = Math.PI / 180;

  // ---- distance ----
  // Euclidean distance from camera to object centre. No occlusion, no frustum test.
  function distance(cam, obj) {
    var dx = obj.center.x - cam.pos.x;
    var dy = obj.center.y - cam.pos.y;
    var dz = obj.center.z - cam.pos.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  // ---- screen fraction ----
  // Projected diameter of the bounding sphere as a fraction of the viewport height.
  // Derived from the small-angle relation: angular radius ~ radius / distance,
  // and the viewport half-height subtends tan(fov/2).
  function screenFraction(cam, obj, dist) {
    var d = dist === undefined ? distance(cam, obj) : dist;
    if (d <= 1e-6) return 1;
    var halfFov = (cam.fovDeg / 2) * DEG;
    var frac = (obj.radius / d) / Math.tan(halfFov);
    return Math.max(0, Math.min(1, frac));
  }

  // ---- choose LOD for one object ----
  // Given a screen fraction, pick the coarsest LOD whose screenFraction threshold is met.
  // Thresholds are supplied per object as lod.minScreenFraction, defaulting to a simple
  // geometric series: 1.0 for highest, 0.4 for next, 0.15, 0.05, 0.02.
  // If the object is off screen (fraction near 0) the lowest LOD is chosen.
  function chooseLod(obj, fraction) {
    var lods = obj.lods;
    if (!lods || lods.length === 0) return null;
    if (lods.length === 1) return lods[0];
    for (var i = 0; i < lods.length; i++) {
      var threshold = lods[i].minScreenFraction;
      if (threshold === undefined) {
        // Default geometric series.
        threshold = i === 0 ? 1.0 : 0.4 * Math.pow(0.4, i - 1);
      }
      if (fraction >= threshold) return lods[i];
    }
    return lods[lods.length - 1];
  }

  // ---- priority score ----
  // Higher score means "more worth showing at a higher LOD".
  // Score combines screen fraction and triangle count: a big object that covers many
  // pixels and costs few triangles is a good buy. The exponent is a tuning knob.
  function priority(obj, fraction, lod) {
    if (!lod) return 0;
    var visual = Math.pow(fraction, 1.5);
    var cost = Math.max(1, lod.triangles);
    return visual / cost;
  }

  // ---- plan ----
  // For each object, compute distance, screen fraction, and the LOD that fraction implies.
  // Then sort all object/LOD candidates by priority descending and add each if its triangle
  // count fits the remaining budget. If not, try the next lower LOD for that object.
  // Objects that cannot fit even their lowest LOD are omitted.
  function plan(camera, objects, triangleBudget, options) {
    options = options || {};
    var budget = triangleBudget;
    var chosen = [];
    var omitted = [];
    var used = 0;

    // Build candidate list: one entry per object, with its preferred LOD.
    var candidates = [];
    for (var i = 0; i < objects.length; i++) {
      var obj = objects[i];
      var d = distance(camera, obj);
      var f = screenFraction(camera, obj, d);
      var lod = chooseLod(obj, f);
      if (!lod) { omitted.push({ id: obj.id, reason: 'no lods' }); continue; }
      candidates.push({ obj: obj, dist: d, fraction: f, lod: lod, score: priority(obj, f, lod) });
    }

    // Sort by score descending. Tie-break by larger screen fraction.
    candidates.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return b.fraction - a.fraction;
    });

    // Greedy fill. If an object's preferred LOD does not fit, step down its LODs.
    for (var c = 0; c < candidates.length; c++) {
      var cand = candidates[c];
      var lods = cand.obj.lods;
      var startIdx = lods.indexOf(cand.lod);
      var placed = false;
      for (var li = startIdx; li < lods.length; li++) {
        var tryLod = lods[li];
        if (used + tryLod.triangles <= budget) {
          chosen.push({
            id: cand.obj.id,
            lodLevel: tryLod.level,
            triangles: tryLod.triangles,
            distance: cand.dist,
            screenFraction: cand.fraction
          });
          used += tryLod.triangles;
          placed = true;
          break;
        }
      }
      if (!placed) {
        omitted.push({ id: cand.obj.id, reason: 'budget', preferred: cand.lod.level });
      }
    }

    return { chosen: chosen, omitted: omitted, used: used, budget: budget, overBudget: used > budget };
  }

  var api = {
    plan: plan,
    distance: distance,
    screenFraction: screenFraction,
    chooseLod: chooseLod
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LodPlanner = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
