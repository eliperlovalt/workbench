// furnisher.js
// Plain ES2015. No dependencies. Browser script tag and Node.
// Room: {x0, z0, x1, z1} inclusive integer rectangle on the floor.
// Door: {x0, z0, x1, z1} inclusive integer rectangle of the opening.
// Swing: {x0, z0, x1, z1} inclusive integer rectangle that must stay free.
// Box: {w, d, allowRotate?} in integer cells.

(function (root) {
  'use strict';

  // ---- seeded PRNG ----
  // mulberry32 is a small 32-bit generator with a full-period state.
  // Seeded by a single integer, returns a function that yields a float in [0,1).
  // Not cryptographic. Deterministic for the same seed on any platform.
  function mulberry32(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- rectangle overlap ----
  // Two inclusive integer rectangles overlap if x ranges and z ranges both intersect.
  // Touching edges (shared border with zero interior) count as non-overlap.
  function rectsOverlap(a, b) {
    return a.x0 <= b.x1 && b.x0 <= a.x1 && a.z0 <= b.z1 && b.z0 <= a.z1;
  }

  // ---- keep-out test ----
  // A box footprint must not overlap the swing rectangle, and must keep the given
  // clear gap from every other placed box (expanded by clear cells on each side).
  function conflicts(box, placed, swing, clear) {
    if (rectsOverlap(box, swing)) return true;
    for (var i = 0; i < placed.length; i++) {
      var p = placed[i];
      var expanded = { x0: p.x0 - clear, z0: p.z0 - clear, x1: p.x1 + clear, z1: p.z1 + clear };
      if (rectsOverlap(box, expanded)) return true;
    }
    return false;
  }

  // ---- placement ----
  // For each box, generate candidate positions on a coarse grid inside the room minus
  // wall clearance, in a deterministic order derived from the seeded generator.
  // First candidate that fits without conflict is taken. If none fits, the box is
  // marked placed:false and its index is recorded in misses.
  function placeFurniture(room, door, swing, boxes, options) {
    options = options || {};
    var seed = options.seed === undefined ? 1 : options.seed;
    var clear = options.clear === undefined ? 1 : options.clear;
    var step = options.step === undefined ? 1 : options.step;
    var rng = mulberry32(seed);

    var inner = {
      x0: room.x0 + options.wallClear,
      z0: room.z0 + options.wallClear,
      x1: room.x1 - options.wallClear,
      z1: room.z1 - options.wallClear
    };
    // Default wall clearance 0 if not supplied, so the caller decides.
    if (options.wallClear === undefined) {
      inner = { x0: room.x0, z0: room.z0, x1: room.x1, z1: room.z1 };
    }

    var placed = [];
    var missed = [];

    for (var i = 0; i < boxes.length; i++) {
      var src = boxes[i];
      var orientations = [{ w: src.w, d: src.d }];
      if (src.allowRotate) orientations.push({ w: src.d, d: src.w });

      var chosen = null;
      // Try each orientation. For each, try a deterministic shuffled scan of
      // candidate top-left cells on the step grid.
      for (var oi = 0; oi < orientations.length && !chosen; oi++) {
        var o = orientations[oi];
        if (o.w <= 0 || o.d <= 0) continue;
        var maxX = inner.x1 - o.w + 1;
        var maxZ = inner.z1 - o.d + 1;
        if (maxX < inner.x0 || maxZ < inner.z0) continue;

        // Build candidate list in step increments, then shuffle with the seeded rng
        // so the order is deterministic but not row-major.
        var xs = [], zs = [];
        for (var x = inner.x0; x <= maxX; x += step) xs.push(x);
        for (var z = inner.z0; z <= maxZ; z += step) zs.push(z);
        // Fisher-Yates shuffle of the combined order.
        var cells = [];
        for (var xi = 0; xi < xs.length; xi++) for (var zi = 0; zi < zs.length; zi++) cells.push([xs[xi], zs[zi]]);
        for (var s = cells.length - 1; s > 0; s--) {
          var r = Math.floor(rng() * (s + 1));
          var t = cells[s]; cells[s] = cells[r]; cells[r] = t;
        }

        for (var c = 0; c < cells.length; c++) {
          var cand = { x0: cells[c][0], z0: cells[c][1], x1: cells[c][0] + o.w - 1, z1: cells[c][1] + o.d - 1 };
          if (!conflicts(cand, placed, swing, clear)) {
            chosen = { x0: cand.x0, z0: cand.z0, x1: cand.x1, z1: cand.z1, w: o.w, d: o.d, index: i };
            break;
          }
        }
      }

      if (chosen) placed.push(chosen);
      else missed.push(i);
    }

    return { placed: placed, missed: missed };
  }

  var api = { mulberry32: mulberry32, placeFurniture: placeFurniture, rectsOverlap: rectsOverlap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Furnisher = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
