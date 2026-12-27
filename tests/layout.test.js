var assert = require("assert");
var L = require("../layout.js");

function near(a, b, msg) {
  assert(Math.abs(a - b) < 1e-9, (msg || "expected close") + ": " + a + " vs " + b);
}

function insideBase(r) {
  assert(r.x >= -1e-9 && r.y >= -1e-9, "inside base origin: " + JSON.stringify(r));
  assert(r.x + r.w <= 1 + 1e-9 && r.y + r.h <= 1 + 1e-9, "inside base extent: " + JSON.stringify(r));
  assert(r.w > 0 && r.h > 0, "positive size: " + JSON.stringify(r));
}

/* ---------- join layout (unchanged behaviour) ---------- */

var r = L.computeLayout([{ w: 100, h: 50 }, { w: 200, h: 100 }], { direction: "horizontal", scale: "fit" });
assert.deepStrictEqual([r.width, r.height], [400, 100]);
assert.deepStrictEqual(r.pieces.map(function (p) { return [p.x, p.y, p.w, p.h]; }), [[0, 0, 200, 100], [200, 0, 200, 100]]);

r = L.computeLayout([{ w: 100, h: 50 }, { w: 200, h: 100 }], { direction: "vertical", scale: "fit" });
assert.deepStrictEqual([r.width, r.height], [200, 200]);
assert.deepStrictEqual(r.pieces.map(function (p) { return [p.x, p.y, p.w, p.h]; }), [[0, 0, 200, 100], [0, 100, 200, 100]]);

r = L.computeLayout([{ w: 100, h: 50 }, { w: 200, h: 100 }], { direction: "horizontal", scale: "original", gap: 10 });
assert.deepStrictEqual([r.width, r.height], [310, 100]);
assert.deepStrictEqual(r.pieces.map(function (p) { return [p.x, p.y]; }), [[0, 25], [110, 0]]);

r = L.computeLayout([{ w: 100, h: 50 }, { w: 100, h: 100 }], { direction: "horizontal", scale: "original", padding: 20, gap: 5 });
assert.deepStrictEqual([r.width, r.height], [245, 140]);
assert.deepStrictEqual(r.pieces.map(function (p) { return [p.x, p.y]; }), [[20, 45], [125, 20]]);

r = L.computeLayout([{ w: 64, h: 32 }], { direction: "vertical", scale: "fit" });
assert.deepStrictEqual([r.width, r.height], [64, 32]);

r = L.computeLayout([], {});
assert.deepStrictEqual([r.width, r.height, r.pieces.length], [0, 0, 0]);

r = L.computeLayout([{ w: 40000, h: 1000 }, { w: 40000, h: 1000 }], { direction: "horizontal", scale: "original" });
assert(r.width <= 16384 && r.height <= 16384 && r.scale < 1);

r = L.computeLayout([{ w: 3, h: 2 }, { w: 101, h: 100 }], { direction: "vertical", scale: "fit" });
assert.strictEqual(r.width, 101);

/* ---------- fitBase ---------- */

var b = L.fitBase(800, 600);
assert.deepStrictEqual([b.w, b.h, b.scale], [800, 600, 1]);

b = L.fitBase(40000, 1000);
assert(b.w <= 16384 && b.h <= 16384 && b.scale < 1);
assert(b.w * b.h <= 80e6 + 1e4);

b = L.fitBase(9000, 9000);
assert(b.w <= 16384 && b.w * b.h <= 80e6 + 1e4 && b.scale < 1);

/* ---------- overlay aspect ---------- */

near(L.overlayAspect(200, 100, 1000, 1000), 2);
near(L.overlayAspect(200, 100, 1000, 500), 1);
near(L.overlayAspect(100, 200, 1000, 500), 0.25);

/* ---------- newOverlayRect ---------- */

var rect = L.newOverlayRect(1, 0);
near(rect.w, 0.32);
near(rect.h, 0.32);
near(rect.x, 0.34);
near(rect.y, 0.34);
insideBase(rect);

rect = L.newOverlayRect(0.25, 3); // tall image
near(rect.h, 0.7);
near(rect.w, 0.175);
insideBase(rect);

rect = L.newOverlayRect(10, 1); // very wide image
near(rect.w, 0.32);
near(rect.h, 0.032);
insideBase(rect);

for (var i = 0; i < 8; i++) insideBase(L.newOverlayRect(1.5, i));

/* ---------- fitOverlay ---------- */

var f = L.fitOverlay({ x: 0.4, y: 0.4, w: 0.5, h: 0.1 }, 2);
near(f.w, 0.5); near(f.h, 0.25); near(f.x, 0.4); near(f.y, 0.4);
insideBase(f);

f = L.fitOverlay({ x: 0.9, y: 0, w: 0.5, h: 0.5 }, 2);
assert(f.x + f.w <= 1 + 1e-9);
near(f.h, 0.25);

f = L.fitOverlay({ x: 0, y: 0, w: 0.9, h: 0.9 }, 0.25);
near(f.h, 1); near(f.w, 0.25);
insideBase(f);

/* ---------- moveOverlay ---------- */

var m = L.moveOverlay({ x: 0.1, y: 0.1, w: 0.3, h: 0.2 }, 0.05, 0.05);
near(m.x, 0.15); near(m.y, 0.15);

m = L.moveOverlay({ x: 0.1, y: 0.1, w: 0.3, h: 0.2 }, 5, -5);
near(m.x, 0.7); near(m.y, 0); near(m.w, 0.3); near(m.h, 0.2);

/* ---------- snapOverlay ---------- */

assert.deepStrictEqual(L.snapOverlay({ x: 0.4, y: 0.4, w: 0.3, h: 0.2 }, "tl"), { x: 0, y: 0, w: 0.3, h: 0.2 });
assert.deepStrictEqual(L.snapOverlay({ x: 0.4, y: 0.4, w: 0.3, h: 0.2 }, "tr"), { x: 1 - 0.3, y: 0, w: 0.3, h: 0.2 });
assert.deepStrictEqual(L.snapOverlay({ x: 0.4, y: 0.4, w: 0.3, h: 0.2 }, "bl"), { x: 0, y: 1 - 0.2, w: 0.3, h: 0.2 });
assert.deepStrictEqual(L.snapOverlay({ x: 0.4, y: 0.4, w: 0.3, h: 0.2 }, "br"), { x: 1 - 0.3, y: 1 - 0.2, w: 0.3, h: 0.2 });
var c = L.snapOverlay({ x: 0.4, y: 0.4, w: 0.3, h: 0.2 }, "center");
near(c.x, 0.35); near(c.y, 0.4);

/* ---------- resizeOverlay ---------- */

var start = { x: 0.2, y: 0.2, w: 0.3, h: 0.3 };

// se, locked: horizontal drag
var q = L.resizeOverlay(start, "se", 0.1, 0, 1, true);
near(q.w, 0.4); near(q.h, 0.4); near(q.x, 0.2); near(q.y, 0.2);
insideBase(q);

// se, locked: vertical drag
q = L.resizeOverlay(start, "se", 0, 0.15, 1, true);
near(q.w, 0.45); near(q.h, 0.45);
insideBase(q);

// nw, locked: anchor is bottom-right
q = L.resizeOverlay(start, "nw", -0.05, -0.05, 1, true);
near(q.x, 0.15); near(q.y, 0.15); near(q.w, 0.35); near(q.h, 0.35);
near(q.x + q.w, 0.5); near(q.y + q.h, 0.5);

// nw dragging past the base edge clamps at 0
q = L.resizeOverlay(start, "nw", -0.5, -0.5, 1, true);
near(q.x, 0); near(q.y, 0); near(q.w, 0.5); near(q.h, 0.5);
insideBase(q);

// sw: anchor top-right
q = L.resizeOverlay(start, "sw", -0.05, 0.05, 1, true);
near(q.x, 0.15); near(q.y, 0.2); near(q.w, 0.35); near(q.h, 0.35);
near(q.x + q.w, 0.5); near(q.y, 0.2);

// ne: anchor bottom-left
q = L.resizeOverlay(start, "ne", 0.05, -0.05, 1, true);
near(q.x, 0.2); near(q.y, 0.15); near(q.w, 0.35); near(q.h, 0.35);
near(q.x, 0.2); near(q.y + q.h, 0.5);

// se locked clamping at base edge
q = L.resizeOverlay(start, "se", 5, 5, 1, true);
near(q.x, 0.2); near(q.y, 0.2); near(q.w, 0.8); near(q.h, 0.8);
insideBase(q);

// se locked shrinking stops at minimum
q = L.resizeOverlay(start, "se", -5, -5, 1, true);
near(q.w, 0.02); near(q.h, 0.02);
near(q.x, 0.2); near(q.y, 0.2);

// wide aspect keeps ratio
q = L.resizeOverlay({ x: 0.2, y: 0.2, w: 0.4, h: 0.2 }, "se", 0.1, 0, 2, true);
near(q.w, 0.5); near(q.h, 0.25);
near(q.w / q.h, 2);

// unlocked: free resize, independent axes
q = L.resizeOverlay(start, "se", 0.1, -0.05, 1, false);
near(q.w, 0.4); near(q.h, 0.25); near(q.x, 0.2); near(q.y, 0.2);
insideBase(q);

// unlocked clamp bounds
q = L.resizeOverlay(start, "se", 5, -5, 1, false);
near(q.w, 0.8); near(q.h, 0.02);
insideBase(q);

// locked tall aspect on wide drag does not exceed base
q = L.resizeOverlay({ x: 0.1, y: 0.1, w: 0.2, h: 0.4 }, "se", 0.5, 0, 0.5, true);
assert(q.w / q.h === 0.5 || Math.abs(q.w / q.h - 0.5) < 1e-9);
insideBase(q);

// all handles with random-ish input stay inside base
["nw", "ne", "sw", "se"].forEach(function (h) {
  [-0.4, -0.05, 0, 0.05, 0.4].forEach(function (dx) {
    [-0.4, 0, 0.4].forEach(function (dy) {
      [true, false].forEach(function (locked) {
        var out = L.resizeOverlay({ x: 0.3, y: 0.3, w: 0.2, h: 0.25 }, h, dx, dy, 1.5, locked);
        insideBase(out);
      });
    });
  });
});

console.log("layout tests passed");
