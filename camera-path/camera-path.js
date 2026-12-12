// camera-path.js
// Plain ES2015. No dependencies. Browser script tag and Node.
// Key pose: { pos: {x,y,z}, look: {x,y,z}, time: number } with strictly increasing time.

(function (root) {
  'use strict';

  // ---- Catmull-Rom segment ----
  // For four control points p0..p3, the Catmull-Rom basis at local t in [0,1]
  // gives a smooth curve through p1 and p2. Tension 0.5 is the standard form.
  function catmullRom(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    var f0 = -0.5 * t3 + t2 - 0.5 * t;
    var f1 = 1.5 * t3 - 2.5 * t2 + 1;
    var f2 = -1.5 * t3 + 2 * t2 + 0.5 * t;
    var f3 = 0.5 * t3 - 0.5 * t2;
    return {
      x: f0 * p0.x + f1 * p1.x + f2 * p2.x + f3 * p3.x,
      y: f0 * p0.y + f1 * p1.y + f2 * p2.y + f3 * p3.y,
      z: f0 * p0.z + f1 * p1.z + f2 * p2.z + f3 * p3.z
    };
  }

  // ---- duplicate endpoints ----
  // Catmull-Rom needs one control point before the first segment and one after the
  // last. Duplicate the first and last positions so the curve clamps at the ends.
  function controlPoints(poses) {
    var pts = poses.map(function (p) { return p.pos; });
    if (pts.length === 0) return [];
    if (pts.length === 1) return [pts[0], pts[0], pts[0], pts[0]];
    return [pts[0]].concat(pts, [pts[pts.length - 1]]);
  }

  // ---- sample the curve ----
  // segments = poses.length - 1. Within each segment, local t in [0,1).
  // The global parameter u in [0,1] maps to segment floor(u*segments) and local
  // t = u*segments - segmentIndex.
  function sampleCurve(ctrl, u) {
    var segs = ctrl.length - 3;
    if (segs <= 0) return { x: ctrl[0].x, y: ctrl[0].y, z: ctrl[0].z };
    if (u <= 0) u = 0;
    if (u >= 1) u = 1;
    var scaled = u * segs;
    var seg = Math.min(Math.floor(scaled), segs - 1);
    var local = scaled - seg;
    return catmullRom(ctrl[seg], ctrl[seg + 1], ctrl[seg + 2], ctrl[seg + 3], local);
  }

  // ---- arc-length table ----
  // Sample the curve at samples+1 points, sum chord lengths to build cumulative
  // length, then normalize to [0,1]. This approximates the true arc length.
  function buildArcTable(ctrl, samples) {
    samples = samples || 256;
    var table = { u: [], s: [], total: 0 };
    var prev = sampleCurve(ctrl, 0);
    table.u.push(0);
    table.s.push(0);
    var acc = 0;
    for (var i = 1; i <= samples; i++) {
      var u = i / samples;
      var p = sampleCurve(ctrl, u);
      var dx = p.x - prev.x, dy = p.y - prev.y, dz = p.z - prev.z;
      acc += Math.sqrt(dx * dx + dy * dy + dz * dz);
      table.u.push(u);
      table.s.push(acc);
      prev = p;
    }
    table.total = acc;
    // Normalize s to [0,1].
    if (acc > 0) {
      for (var j = 0; j < table.s.length; j++) table.s[j] = table.s[j] / acc;
    }
    return table;
  }

  // ---- invert the table ----
  // Given a normalized arc length sTarget in [0,1], find the parameter u whose
  // tabulated s is closest by linear interpolation between the two bracketing samples.
  function uFromArcLength(table, sTarget) {
    if (sTarget <= 0) return 0;
    if (sTarget >= 1) return 1;
    var s = table.s;
    // Binary search for the first index whose s >= sTarget.
    var lo = 0, hi = s.length - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (s[mid] < sTarget) lo = mid + 1;
      else hi = mid;
    }
    if (lo === 0) return 0;
    var s0 = s[lo - 1], s1 = s[lo];
    var u0 = table.u[lo - 1], u1 = table.u[lo];
    if (s1 === s0) return u0;
    var f = (sTarget - s0) / (s1 - s0);
    return u0 + f * (u1 - u0);
  }

  // ---- ease in and out ----
  // Sine ease: starts at zero speed, peaks in the middle, ends at zero speed.
  // Input t in [0,1], output in [0,1]. Monotonic.
  function easeInOut(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return 0.5 * (Math.sin(Math.PI * t - Math.PI / 2) + 1);
  }

  // ---- look-at interpolation ----
  // Interpolate the look target linearly in parameter u, not by arc length, so the
  // camera aim stays tied to the key pose times rather than the spatial speed.
  function sampleLook(poses, u) {
    if (poses.length === 0) return { x: 0, y: 0, z: 0 };
    if (poses.length === 1) return poses[0].look;
    var segs = poses.length - 1;
    var scaled = Math.min(u * segs, segs - 1e-9);
    var seg = Math.floor(scaled);
    var local = scaled - seg;
    var a = poses[seg].look, b = poses[seg + 1].look;
    return {
      x: a.x + (b.x - a.x) * local,
      y: a.y + (b.y - a.y) * local,
      z: a.z + (b.z - a.z) * local
    };
  }

  // ---- build the path ----
  // Returns a function sampleAtTime(tSeconds) that returns {pos, look, u}.
  // Times outside the key pose range clamp to the ends.
  function buildPath(poses, options) {
    options = options || {};
    var samples = options.arcSamples || 256;
    var ctrl = controlPoints(poses);
    var table = buildArcTable(ctrl, samples);
    var startTime = poses.length ? poses[0].time : 0;
    var endTime = poses.length ? poses[poses.length - 1].time : 0;

    function sampleAtTime(t) {
      if (poses.length === 0) return null;
      var span = endTime - startTime;
      var raw = span > 0 ? (t - startTime) / span : 0;
      if (raw <= 0) return { pos: sampleCurve(ctrl, 0), look: sampleLook(poses, 0), u: 0 };
      if (raw >= 1) return { pos: sampleCurve(ctrl, 1), look: sampleLook(poses, 1), u: 1 };
      var eased = easeInOut(raw);
      var u = uFromArcLength(table, eased);
      return { pos: sampleCurve(ctrl, u), look: sampleLook(poses, u), u: u };
    }

    return { sampleAtTime: sampleAtTime, table: table, controlPoints: ctrl };
  }

  // ---- exact frame times ----
  // Produce an array of samples at t = startTime + i/fps for i = 0..frameCount-1,
  // which lands exactly on the requested frame boundaries.
  function sampleFrames(poses, fps, frameCount, options) {
    var path = buildPath(poses, options);
    var startTime = poses.length ? poses[0].time : 0;
    var out = [];
    for (var i = 0; i < frameCount; i++) {
      var t = startTime + i / fps;
      var s = path.sampleAtTime(t);
      if (s) out.push({ t: t, pos: s.pos, look: s.look, u: s.u });
    }
    return out;
  }

  var api = {
    buildPath: buildPath,
    sampleFrames: sampleFrames,
    catmullRom: catmullRom,
    easeInOut: easeInOut,
    buildArcTable: buildArcTable,
    uFromArcLength: uFromArcLength
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CameraPath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
