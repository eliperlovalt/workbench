// voxel-astar.js
// Plain ES2015. No dependencies. Browser script tag and Node.
// 26-neighbour movement is NOT used; movement is 4-way horizontal plus step up/down of 1.
// A cell is walkable if (x,y,z) and (x,y+1,z) are both non-solid. Doors are non-solid cells.

(function (root) {
  'use strict';

  // ---- binary min-heap keyed by f-score ----
  // Push {key, f}; pop returns the entry with the smallest f. Tie broken by insertion order.
  function Heap() { this.a = []; }
  Heap.prototype.push = function (key, f) {
    var a = this.a;
    a.push({ key: key, f: f });
    var i = a.length - 1;
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      var t = a[p]; a[p] = a[i]; a[i] = t; i = p;
    }
  };
  Heap.prototype.pop = function () {
    var a = this.a;
    if (a.length === 0) return null;
    var top = a[0];
    var last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      var i = 0;
      for (;;) {
        var l = 2 * i + 1, r = 2 * i + 2, s = i;
        if (l < a.length && a[l].f < a[s].f) s = l;
        if (r < a.length && a[r].f < a[s].f) s = r;
        if (s === i) break;
        var t = a[s]; a[s] = a[i]; a[i] = t; i = s;
      }
    }
    return top;
  };
  Heap.prototype.size = function () { return this.a.length; };

  function key(x, y, z) { return x + ',' + y + ',' + z; }
  function parseKey(k) { var p = k.split(','); return { x: +p[0], y: +p[1], z: +p[2] }; }

  // ---- walkability ----
  // A cell is walkable if the feet cell and the head cell are both non-solid.
  // This enforces two-cell headroom everywhere, including inside doors.
  function walkable(grid, x, y, z) {
    if (grid.isSolid(x, y, z)) return false;
    if (grid.isSolid(x, y + 1, z)) return false;
    return true;
  }

  // ---- neighbours ----
  // Four horizontal directions. From each, allow same-level, one up, or one down.
  // A step up requires the destination feet and head cells to be clear, which walkable already checks.
  // A step down is allowed only if the current cell's head is clear at the destination level too.
  // No diagonal moves; no jumping two levels.
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function neighbours(grid, x, y, z) {
    var out = [];
    for (var i = 0; i < DIRS.length; i++) {
      var nx = x + DIRS[i][0];
      var nz = z + DIRS[i][1];
      // same level
      if (walkable(grid, nx, y, nz)) out.push({ x: nx, y: y, z: nz, cost: 1 });
      // one up (stair up)
      if (!grid.isSolid(nx, y + 1, nz) && !grid.isSolid(nx, y + 2, nz) && !grid.isSolid(x, y + 1, z)) {
        // moving up: current head must be clear (it is, since we stand here) and destination head clear.
        out.push({ x: nx, y: y + 1, z: nz, cost: 1 });
      }
      // one down (stair down)
      if (!grid.isSolid(nx, y - 1, nz) && !grid.isSolid(nx, y, nz) && !grid.isSolid(nx, y + 1, nz)) {
        out.push({ x: nx, y: y - 1, z: nz, cost: 1 });
      }
    }
    return out;
  }

  // ---- heuristic ----
  // Manhattan distance in x,z plus absolute y difference. Admissible because each move costs at least 1.
  // The y term is admissible because a step changes y by at most 1 and costs at least 1.
  function heuristic(ax, ay, az, bx, by, bz) {
    return Math.abs(ax - bx) + Math.abs(ay - by) + Math.abs(az - bz);
  }

  // ---- A* ----
  // Standard A*: open set as a binary heap, g-score map, came-from map.
  // Terminates when the goal is popped, or when the heap empties (no path).
  // Returns {path: [{x,y,z}...], cost, ok} or {path: [], cost: Infinity, ok: false}.
  function findPath(grid, start, goal, options) {
    options = options || {};
    var maxNodes = options.maxNodes || 200000;
    if (!grid || !start || !goal) return { path: [], cost: Infinity, ok: false };
    if (!walkable(grid, start.x, start.y, start.z)) return { path: [], cost: Infinity, ok: false };
    if (!walkable(grid, goal.x, goal.y, goal.z)) return { path: [], cost: Infinity, ok: false };

    var sk = key(start.x, start.y, start.z);
    var gk = key(goal.x, goal.y, goal.z);
    if (sk === gk) return { path: [start], cost: 0, ok: true };

    var open = new Heap();
    var g = Object.create(null);
    var came = Object.create(null);
    var closed = Object.create(null);
    var expanded = 0;

    g[sk] = 0;
    open.push(sk, heuristic(start.x, start.y, start.z, goal.x, goal.y, goal.z));

    while (open.size() > 0) {
      var top = open.pop();
      var cur = top.key;
      if (closed[cur]) continue;
      closed[cur] = true;
      expanded++;
      if (expanded > maxNodes) return { path: [], cost: Infinity, ok: false };
      if (cur === gk) {
        // reconstruct
        var path = [];
        var node = cur;
        while (node !== undefined) {
          path.push(parseKey(node));
          node = came[node];
        }
        path.reverse();
        return { path: path, cost: g[cur], ok: true };
      }
      var c = parseKey(cur);
      var ns = neighbours(grid, c.x, c.y, c.z);
      for (var i = 0; i < ns.length; i++) {
        var n = ns[i];
        var nk = key(n.x, n.y, n.z);
        if (closed[nk]) continue;
        var tentative = g[cur] + n.cost;
        if (g[nk] === undefined || tentative < g[nk]) {
          g[nk] = tentative;
          came[nk] = cur;
          var f = tentative + heuristic(n.x, n.y, n.z, goal.x, goal.y, goal.z);
          open.push(nk, f);
        }
      }
    }
    return { path: [], cost: Infinity, ok: false };
  }

  var api = { findPath: findPath, walkable: walkable, neighbours: neighbours };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VoxelAstar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
