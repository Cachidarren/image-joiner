(function () {
  "use strict";

  var computeLayout = window.JoinerLayout.computeLayout;

  var state = {
    items: [],
    direction: "horizontal",
    scale: "fit",
    gap: 0,
    padding: 0,
    background: "#ffffff",
    transparent: false,
    format: "png",
    quality: 0.92
  };

  var $ = function (id) { return document.getElementById(id); };
  var canvas = $("canvas");
  var ctx = canvas.getContext("2d", { alpha: true });
  var listEl = $("list");
  var emptyList = $("empty-list");
  var overlay = $("overlay");
  var dimsEl = $("dims");
  var noticeEl = $("notice");
  var downloadBtn = $("download");
  var shareBtn = $("share");
  var copyBtn = $("copy");
  var clearBtn = $("clear");
  var qualityRow = $("quality-row");
  var busyEl = $("busy");
  var toastEl = $("toast");

  var uid = 0;
  var toastTimer = 0;
  var raf = 0;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  function schedule() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  }

  /* ---------- Loading ---------- */

  var pending = 0;

  function setBusy(delta) {
    pending = Math.max(0, pending + delta);
    busyEl.hidden = pending === 0;
  }

  function loadBitmap(file) {
    if (typeof createImageBitmap === "function") {
      return createImageBitmap(file, { imageOrientation: "from-image" }).then(function (bmp) {
        return { bitmap: bmp, w: bmp.width, h: bmp.height };
      }).catch(function () {
        return loadViaImage(file);
      });
    }
    return loadViaImage(file);
  }

  function loadViaImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        resolve({ bitmap: img, w: img.naturalWidth, h: img.naturalHeight });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("Could not decode " + (file.name || "image")));
      };
      img.src = url;
    });
  }

  function addFiles(fileList) {
    var files = Array.prototype.slice.call(fileList).filter(function (f) {
      return f && (f.type ? f.type.indexOf("image/") === 0 : /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name || ""));
    });
    if (!files.length) {
      toast("Pick image files (PNG, JPEG, WebP…)");
      return;
    }

    setBusy(files.length);

    var chain = Promise.resolve();
    files.forEach(function (file) {
      chain = chain.then(function () {
        return loadBitmap(file).then(function (res) {
          state.items.push({
            id: ++uid,
            name: file.name || "image",
            w: res.w,
            h: res.h,
            bitmap: res.bitmap,
            thumb: URL.createObjectURL(file)
          });
          renderList();
          schedule();
        }).catch(function (err) {
          console.warn(err);
          toast("Skipped " + (file.name || "an image") + " — can't read it.");
        }).then(function () {
          setBusy(-1);
        });
      });
    });
  }

  /* ---------- List ---------- */

  function renderList() {
    listEl.textContent = "";
    emptyList.hidden = state.items.length > 0;
    $("count").textContent = String(state.items.length);

    state.items.forEach(function (item, i) {
      var li = document.createElement("li");
      li.className = "item";

      var img = document.createElement("img");
      img.className = "thumb";
      img.src = item.thumb;
      img.alt = "";
      img.loading = "lazy";

      var info = document.createElement("div");
      info.className = "item-info";
      var name = document.createElement("span");
      name.className = "item-name";
      name.textContent = item.name;
      name.title = item.name;
      var meta = document.createElement("span");
      meta.className = "item-meta";
      meta.textContent = item.w + " × " + item.h;
      info.appendChild(name);
      info.appendChild(meta);

      var actions = document.createElement("div");
      actions.className = "item-actions";
      actions.appendChild(iconButton("up", "Move up", "↑", i === 0));
      actions.appendChild(iconButton("down", "Move down", "↓", i === state.items.length - 1));
      actions.appendChild(iconButton("remove", "Remove", "✕", false, true));

      li.appendChild(img);
      li.appendChild(info);
      li.appendChild(actions);
      li.dataset.id = String(item.id);
      listEl.appendChild(li);
    });

    clearBtn.disabled = state.items.length === 0;
    syncOutputButtons();
  }

  function iconButton(act, label, glyph, disabled, danger) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "icon-btn" + (danger ? " danger" : "");
    b.dataset.act = act;
    b.setAttribute("aria-label", label);
    b.title = label;
    b.textContent = glyph;
    b.disabled = !!disabled;
    return b;
  }

  listEl.addEventListener("click", function (e) {
    var btn = e.target.closest("button[data-act]");
    if (!btn) return;
    var li = btn.closest(".item");
    if (!li) return;
    var id = Number(li.dataset.id);
    var idx = state.items.findIndex(function (it) { return it.id === id; });
    if (idx < 0) return;

    var act = btn.dataset.act;
    if (act === "remove") {
      URL.revokeObjectURL(state.items[idx].thumb);
      state.items.splice(idx, 1);
    }
    if (act === "up" && idx > 0) {
      state.items.splice(idx - 1, 0, state.items.splice(idx, 1)[0]);
    }
    if (act === "down" && idx < state.items.length - 1) {
      state.items.splice(idx + 1, 0, state.items.splice(idx, 1)[0]);
    }
    renderList();
    schedule();
  });

  /* ---------- Drawing ---------- */

  function draw() {
    var items = state.items;

    if (!items.length) {
      canvas.width = 0;
      canvas.height = 0;
      canvas.hidden = true;
      overlay.hidden = false;
      dimsEl.textContent = "No images yet";
      noticeEl.textContent = "";
      syncOutputButtons();
      return;
    }

    var layout = computeLayout(
      items.map(function (it) { return { w: it.w, h: it.h }; }),
      {
        direction: state.direction,
        scale: state.scale,
        gap: state.gap,
        padding: state.padding
      }
    );

    canvas.width = layout.width;
    canvas.height = layout.height;
    canvas.hidden = false;
    overlay.hidden = layout.width > 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!state.transparent || state.format === "jpeg") {
      ctx.fillStyle = state.transparent ? "#ffffff" : state.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    layout.pieces.forEach(function (p) {
      var item = items[p.index];
      try {
        ctx.drawImage(item.bitmap, p.x, p.y, p.w, p.h);
      } catch (err) {
        console.warn(err);
      }
    });

    dimsEl.textContent = layout.width + " × " + layout.height + " px";
    noticeEl.textContent = layout.scale < 1
      ? "Scaled down to " + (Math.round(layout.scale * 1000) / 10) + "% to stay within canvas limits."
      : "";
    syncOutputButtons();
  }

  /* ---------- Output ---------- */

  function mime() {
    return state.format === "jpeg" ? "image/jpeg" : "image/png";
  }

  function ext() {
    return state.format === "jpeg" ? "jpg" : "png";
  }

  function filename() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, "0"); };
    var stamp = d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
    return "joined-" + state.direction + "-" + stamp + "." + ext();
  }

  function hasOutput() {
    return state.items.length > 0 && canvas.width > 0;
  }

  function syncOutputButtons() {
    var ok = hasOutput();
    downloadBtn.disabled = !ok;
    copyBtn.disabled = !ok || !supportsCopy();
    shareBtn.disabled = !ok || !supportsShare();
  }

  function toBlob() {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error("Export failed"));
      }, mime(), state.quality);
    });
  }

  function download() {
    if (!hasOutput()) return;
    toBlob().then(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      toast("Saved " + filename());
    }).catch(function () {
      toast("Couldn't create the image.");
    });
  }

  function supportsShare() {
    return !!navigator.canShare && !!window.File;
  }

  function share() {
    if (!hasOutput()) return;
    toBlob().then(function (blob) {
      var file = new File([blob], filename(), { type: blob.type });
      if (!navigator.canShare || !navigator.canShare({ files: [file] })) {
        toast("Sharing isn't available — use Save image.");
        return;
      }
      navigator.share({ files: [file], title: "Joined image" }).catch(function () {});
    });
  }

  function supportsCopy() {
    return !!(navigator.clipboard && window.ClipboardItem);
  }

  function copy() {
    if (!hasOutput()) return;
    toBlob().then(function (blob) {
      var data = {};
      data[blob.type] = blob;
      return navigator.clipboard.write([new ClipboardItem(data)]);
    }).then(function () {
      toast("Copied to clipboard");
    }).catch(function () {
      toast("Copy isn't available — use Save image.");
    });
  }

  /* ---------- Controls ---------- */

  $("file-input").addEventListener("change", function (e) {
    addFiles(e.target.files);
    e.target.value = "";
  });

  var dropzone = $("dropzone");

  dropzone.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      $("file-input").click();
    }
  });

  ["dragenter", "dragover"].forEach(function (ev) {
    dropzone.addEventListener(ev, function (e) {
      e.preventDefault();
      dropzone.classList.add("over");
    });
  });

  ["dragleave", "dragend"].forEach(function (ev) {
    dropzone.addEventListener(ev, function (e) {
      if (!dropzone.contains(e.relatedTarget)) dropzone.classList.remove("over");
    });
  });

  dropzone.addEventListener("drop", function (e) {
    e.preventDefault();
    dropzone.classList.remove("over");
    if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  });

  document.addEventListener("paste", function (e) {
    if (!e.clipboardData) return;
    var files = Array.prototype.slice.call(e.clipboardData.files || []);
    if (files.length) addFiles(files);
  });

  document.querySelectorAll("[data-direction]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.direction = btn.dataset.direction;
      document.querySelectorAll("[data-direction]").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      schedule();
    });
  });

  document.querySelectorAll("[data-scale]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.scale = btn.dataset.scale;
      document.querySelectorAll("[data-scale]").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      schedule();
    });
  });

  function bindRange(id, outId, key) {
    var input = $(id);
    var out = $(outId);
    input.addEventListener("input", function () {
      state[key] = Number(input.value);
      out.textContent = input.value + " px";
      schedule();
    });
  }
  bindRange("gap", "gap-out", "gap");
  bindRange("pad", "pad-out", "padding");

  $("bg").addEventListener("input", function (e) {
    state.background = e.target.value;
    schedule();
  });

  $("transparent").addEventListener("change", function (e) {
    state.transparent = e.target.checked;
    $("bg").disabled = state.transparent;
    schedule();
  });

  $("format").addEventListener("change", function (e) {
    state.format = e.target.value;
    qualityRow.hidden = state.format !== "jpeg";
    schedule();
  });

  $("quality").addEventListener("input", function (e) {
    state.quality = Number(e.target.value) / 100;
    $("quality-out").textContent = e.target.value + "%";
    schedule();
  });

  downloadBtn.addEventListener("click", download);
  shareBtn.addEventListener("click", share);
  copyBtn.addEventListener("click", copy);

  clearBtn.addEventListener("click", function () {
    state.items.forEach(function (it) { URL.revokeObjectURL(it.thumb); });
    state.items = [];
    renderList();
    schedule();
    toast("Cleared");
  });

  /* ---------- Init ---------- */

  window.addEventListener("error", function (e) {
    console.error(e.error || e.message);
    toast("Something went wrong — try reloading.");
  });

  if (/; wv\)/i.test(navigator.userAgent)) {
    $("wx-hint").hidden = false;
  }

  renderList();
  syncOutputButtons();
  draw();
})();
