// greedy-mesher.js
// Plain ES2015. No dependencies. Works as a browser script tag and in Node.
// Palette id 0 is air. Any other id is solid.
// Chunk is 16x16x16, stored as a flat Uint8Array or plain array of length 4096.

(function (root) {
  'use strict';

  var SIZE = 16;

  // ---- index helper ----
  function idx(x, y, z) {
    return x + SIZE * (y + SIZE * z);
  }

  // ---- greedy meshing ----
  // For each of the six face directions, walk the 16 slices perpendicular to that axis.
  // On each slice build a 16x16 mask of {id, dir} where a solid voxel faces air, then
  // greedily merge rectangles of equal mask value, extending width then height.
  // Emit one quad per merged rectangle with explicit corner coordinates in voxel space.
  function greedyMesh(chunk, getNeighbour) {
    // chunk: array length 4096, palette ids. getNeighbour(x,y,z) returns id or 0 outside.
    if (!chunk || chunk.length !== SIZE * SIZE * SIZE) return [];
    getNeighbour = getNeighbour || function () { return 0; };
    var quads = [];

    // Axis 0 = x, 1 = y, 2 = z. Two directions per axis: -1 and +1.
    var axes = [0, 1, 2];
    var dirs = [-1, 1];

    for (var a = 0; a < axes.length; a++) {
      var axis = axes[a];
      var u = (axis + 1) % 3;
      var v = (axis + 2) % 3;

      for (var d = 0; d < dirs.length; d++) {
        var dir = dirs[d];

        for (var slice = 0; slice < SIZE; slice++) {
          // Build mask: mask[u + SIZE*v] = id or 0 (no face).
          var mask = new Array(SIZE * SIZE);
          for (var vv = 0; vv < SIZE; vv++) {
            for (var uu = 0; uu < SIZE; uu++) {
              // Coordinates of this voxel in chunk space.
              var c = [0, 0, 0];
              c[axis] = slice;
              c[u] = uu;
              c[v] = vv;
              var here = chunk[idx(c[0], c[1], c[2])];
              if (here === 0) { mask[uu + SIZE * vv] = 0; continue; }
              // Neighbour in the face direction, possibly outside the chunk.
              var n = [c[0], c[1], c[2]];
              n[axis] += dir;
              var nb;
              if (n[0] < 0 || n[0] >= SIZE || n[1] < 0 || n[1] >= SIZE || n[2] < 0 || n[2] >= SIZE) {
                nb = getNeighbour(n[0], n[1], n[2]);
              } else {
                nb = chunk[idx(n[0], n[1], n[2])];
              }
              // Face exists if this voxel is solid and neighbour is air.
              mask[uu + SIZE * vv] = (nb === 0) ? here : 0;
            }
          }

          // Greedy rectangle merge over mask.
          for (var y = 0; y < SIZE; y++) {
            for (var x = 0; x < SIZE; x++) {
              var id = mask[x + SIZE * y];
              if (id === 0) continue;
              // Extend width along u.
              var w = 1;
              while (x + w < SIZE && mask[(x + w) + SIZE * y] === id) w++;
              // Extend height along v, requiring the full width to match.
              var h = 1;
              var ok = true;
              while (y + h < SIZE && ok) {
                for (var k = 0; k < w; k++) {
                  if (mask[(x + k) + SIZE * (y + h)] !== id) { ok = false; break; }
                }
                if (ok) h++;
              }
              // Clear the merged region.
              for (var yy = 0; yy < h; yy++) {
                for (var xx = 0; xx < w; xx++) {
                  mask[(x + xx) + SIZE * (y + yy)] = 0;
                }
              }
              // Emit quad. Plane coordinate is slice + (dir > 0 ? 1 : 0).
              var planeCoord = slice + (dir > 0 ? 1 : 0);
              var p0 = [0, 0, 0], p1 = [0, 0, 0], p2 = [0, 0, 0], p3 = [0, 0, 0];
              // Corner offsets: (0,0), (w,0), (w,h), (0,h) in u,v.
              var corners = [[0, 0], [w, 0], [w, h], [0, h]];
              var out = [];
              for (var ci = 0; ci < 4; ci++) {
                var pt = [0, 0, 0];
                pt[axis] = planeCoord;
                pt[u] = x + corners[ci][0];
                pt[v] = y + corners[ci][1];
                out.push(pt);
              }
              // Winding: order corners so the normal points along dir.
              // For dir +1 on any axis, the (u,v) order (0,0)->(w,0)->(w,h)->(0,h) is CCW in (u,v).
              // For dir -1, reverse to keep outward normal.
              if (dir < 0) out = [out[0], out[3], out[2], out[1]];
              quads.push({
                id: id,
                axis: axis,
                dir: dir,
                corners: out,
                // AAB min/max in voxel units, useful to the caller.
                min: [Math.min(out[0][0], out[2][0]), Math.min(out[0][1], out[2][1]), Math.min(out[0][2], out[2][2])],
                max: [Math.max(out[0][0], out[2][0]), Math.max(out[0][1], out[2][1]), Math.max(out[0][2], out[2][2])]
              });
            }
          }
        }
      }
    }
    return quads;
  }

  var api = { greedyMesh: greedyMesh, SIZE: SIZE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GreedyMesher = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
