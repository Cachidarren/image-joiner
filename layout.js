(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.JoinerLayout = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var MAX_SIDE = 16384;
  var MAX_PIXELS = 80e6;

  function computeLayout(items, opts) {
    opts = opts || {};
    var horizontal = (opts.direction || "horizontal") === "horizontal";
    var gap = Math.max(0, Math.round(Number(opts.gap) || 0));
    var pad = Math.max(0, Math.round(Number(opts.padding) || 0));
    var fit = opts.scale !== "original";
    var n = items.length;

    if (!n) return { width: 0, height: 0, scale: 1, pieces: [] };

    var sizes = items.map(function (it) {
      return { w: Math.max(1, it.w), h: Math.max(1, it.h) };
    });

    if (fit) {
      if (horizontal) {
        var H = Math.max.apply(null, sizes.map(function (s) { return s.h; }));
        sizes = sizes.map(function (s) {
          return { w: Math.max(1, Math.round((s.w * H) / s.h)), h: H };
        });
      } else {
        var W = Math.max.apply(null, sizes.map(function (s) { return s.w; }));
        sizes = sizes.map(function (s) {
          return { w: W, h: Math.max(1, Math.round((s.h * W) / s.w)) };
        });
      }
    }

    var along = sizes.reduce(function (a, s) {
      return a + (horizontal ? s.w : s.h);
    }, 0) + gap * (n - 1);
    var cross = Math.max.apply(null, sizes.map(function (s) {
      return horizontal ? s.h : s.w;
    }));

    var rawW = horizontal ? along + pad * 2 : cross + pad * 2;
    var rawH = horizontal ? cross + pad * 2 : along + pad * 2;

    var k = 1;
    if (rawW > MAX_SIDE) k = Math.min(k, MAX_SIDE / rawW);
    if (rawH > MAX_SIDE) k = Math.min(k, MAX_SIDE / rawH);
    var px = rawW * rawH;
    if (px > MAX_PIXELS) k = Math.min(k, Math.sqrt(MAX_PIXELS / px));

    var g = Math.round(gap * k);
    var p = Math.round(pad * k);
    var scaled = sizes.map(function (s) {
      return { w: Math.max(1, Math.round(s.w * k)), h: Math.max(1, Math.round(s.h * k)) };
    });

    var totalAlong = scaled.reduce(function (a, s) {
      return a + (horizontal ? s.w : s.h);
    }, 0) + g * (n - 1);
    var totalCross = Math.max.apply(null, scaled.map(function (s) {
      return horizontal ? s.h : s.w;
    }));

    var width = horizontal ? totalAlong + p * 2 : totalCross + p * 2;
    var height = horizontal ? totalCross + p * 2 : totalAlong + p * 2;

    var pieces = [];
    var cursor = p;
    for (var i = 0; i < n; i++) {
      var s = scaled[i];
      var x = horizontal ? cursor : Math.round((width - s.w) / 2);
      var y = horizontal ? Math.round((height - s.h) / 2) : cursor;
      pieces.push({ index: i, x: x, y: y, w: s.w, h: s.h });
      cursor += (horizontal ? s.w : s.h) + g;
    }

    return { width: width, height: height, scale: k, pieces: pieces, fitted: fit };
  }

  return { computeLayout: computeLayout, MAX_SIDE: MAX_SIDE, MAX_PIXELS: MAX_PIXELS };
});
