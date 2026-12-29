(() => {
  'use strict';

  const cfg = window.KEYCHAIN_STUDIO_CONFIG;
  if (!cfg) return;

  const FONT_CATALOG = {
    greatvibes: { name: 'Great Vibes', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/greatvibes/GreatVibes-Regular.ttf' },
    pacifico: { name: 'Pacifico', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/pacifico/Pacifico-Regular.ttf' },
    lobster: { name: 'Lobster', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/lobster/Lobster-Regular.ttf' },
    bebas: { name: 'Bebas Neue', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/bebasneue/BebasNeue-Regular.ttf' },
    archivo: { name: 'Archivo Black', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/archivoblack/ArchivoBlack-Regular.ttf' },
    anton: { name: 'Anton', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/anton/Anton-Regular.ttf' },
    bungee: { name: 'Bungee', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/bungee/Bungee-Regular.ttf' },
    permanent: { name: 'Permanent Marker', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/apache/permanentmarker/PermanentMarker-Regular.ttf' },
    playfair: { name: 'Playfair Display', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/playfairdisplay/PlayfairDisplay%5Bwght%5D.ttf' },
    pressstart: { name: 'Press Start 2P', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/pressstart2p/PressStart2P-Regular.ttf' },
    righteous: { name: 'Righteous', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/righteous/Righteous-Regular.ttf' },
    oswald: { name: 'Oswald', url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/oswald/Oswald%5Bwght%5D.ttf' }
  };

  const el = {
    form: document.getElementById('customizerForm'),
    textInput: document.getElementById('kcTextInput'),
    caseSelect: document.getElementById('kcCaseSelect'),
    textMode: document.getElementById('kcTextMode'),
    fontSelect: document.getElementById('kcFontSelect'),
    customFontInput: document.getElementById('kcCustomFontInput'),
    fontStatus: document.getElementById('kcFontStatus'),
    // Image-to-DXF controls
    imageInput: document.getElementById('kcImageInput'),
    imageLabel: document.getElementById('kcImageLabel'),
    imageModeSelect: document.getElementById('kcImageModeSelect'),
    imageThresholdInput: document.getElementById('kcImageThresholdInput'),
    imageThresholdVal: document.getElementById('kcImageThresholdVal'),
    imageDetailInput: document.getElementById('kcImageDetailInput'),
    imageDetailVal: document.getElementById('kcImageDetailVal'),
    imageInvertInput: document.getElementById('kcImageInvertInput'),
    imageSizeInput: document.getElementById('kcImageSizeInput'),
    // Shape & sizing
    shapeSelect: document.getElementById('kcShapeSelect'),
    silhouetteControls: document.getElementById('kcSilhouetteControls'),
    contourOffsetInput: document.getElementById('kcContourOffsetInput'),
    tabWallInput: document.getElementById('kcTabWallInput'),
    fillInnerHolesInput: document.getElementById('kcFillInnerHolesInput'),
    shapePaddingControls: document.getElementById('kcShapePaddingControls'),
    padXInput: document.getElementById('kcPadXInput'),
    padYInput: document.getElementById('kcPadYInput'),
    radiusField: document.getElementById('kcRadiusField'),
    radiusInput: document.getElementById('kcRadiusInput'),
    shapeAutoSizeInput: document.getElementById('kcShapeAutoSizeInput'),
    shapeCustomSizeRow: document.getElementById('kcShapeCustomSizeRow'),
    shapeWidthInput: document.getElementById('kcShapeWidthInput'),
    shapeHeightInput: document.getElementById('kcShapeHeightInput'),
    textWidthInput: document.getElementById('kcTextWidthInput'),
    textHeightInput: document.getElementById('kcTextHeightInput'),
    lockRatioInput: document.getElementById('kcLockRatioInput'),
    spacingInput: document.getElementById('kcSpacingInput'),
    smoothnessInput: document.getElementById('kcSmoothnessInput'),
    smoothnessVal: document.getElementById('kcSmoothnessVal'),
    showNodesInput: document.getElementById('kcShowNodesInput'),
    mirrorInput: document.getElementById('kcMirrorInput'),
    holeEnabled: document.getElementById('kcHoleEnabled'),
    holeControls: document.getElementById('kcHoleControls'),
    holeDiaInput: document.getElementById('kcHoleDiaInput'),
    holeOffsetInput: document.getElementById('kcHoleOffsetInput'),
    holePosSelect: document.getElementById('kcHolePosSelect'),
    holeXInput: document.getElementById('kcHoleXInput'),
    holeYInput: document.getElementById('kcHoleYInput'),
    previewSvg: document.getElementById('kcPreviewSvg'),
    emptyHint: document.getElementById('kcEmptyHint'),
    dimReadout: document.getElementById('kcDimReadout'),
    pathReadout: document.getElementById('kcPathReadout'),
    saveBtn: document.getElementById('btnSaveKeychainDesign'),
    saveStatus: document.getElementById('kcSaveStatus'),
    hiddenDxfContent: document.getElementById('hiddenDxfContent'),
    hiddenSvgPreview: document.getElementById('hiddenSvgPreview'),
    hiddenDxfFilename: document.getElementById('hiddenDxfFilename'),
    hiddenKeychainSpecs: document.getElementById('hiddenKeychainSpecs'),
    hiddenShapeInput: document.getElementById('hiddenKcShape'),
    hiddenSizeInput: document.getElementById('hiddenKcSize'),
    hiddenFontStyleInput: document.getElementById('hiddenKcFontStyle')
  };

  if (!el.previewSvg) return;

  const isImageMode = cfg.customizerType === 'image-engraved-keychain';
  const fontCache = new Map();
  let activeFont = null;
  let activeFontName = 'Great Vibes';
  let loadedImage = null;
  let loadedImageName = '';
  let currentGeometry = null;
  let lastTextDimEdited = 'height';
  let textAspectRatio = 2.7;
  let customHolePos = { x: 0, y: 0 };
  let isDraggingHole = false;
  let lastShift = { minX: 0, minY: 0, totalWidth: 0, mirror: false };

  function applyInitialPreset() {
    const p = cfg.prefillSpecs;
    if (p) {
      if (p.text && el.textInput) el.textInput.value = p.text;
      if (p.fontKey && FONT_CATALOG[p.fontKey] && el.fontSelect) el.fontSelect.value = p.fontKey;
      if (p.shape && el.shapeSelect) el.shapeSelect.value = p.shape;
      if (p.textMode && el.textMode) el.textMode.value = p.textMode;
      if (p.textHeight && el.textHeightInput) el.textHeightInput.value = p.textHeight;
      if (p.textWidth && el.textWidthInput) el.textWidthInput.value = p.textWidth;
      if (typeof p.shapeAutoSize === 'boolean' && el.shapeAutoSizeInput) el.shapeAutoSizeInput.checked = p.shapeAutoSize;
      if (p.shapeWidth && el.shapeWidthInput) el.shapeWidthInput.value = p.shapeWidth;
      if (p.shapeHeight && el.shapeHeightInput) el.shapeHeightInput.value = p.shapeHeight;
      if (p.holePos && el.holePosSelect) el.holePosSelect.value = p.holePos;
      if (p.holeX !== undefined) customHolePos.x = parseFloat(p.holeX) || 0;
      if (p.holeY !== undefined) customHolePos.y = parseFloat(p.holeY) || 0;
      if (p.holeDia && el.holeDiaInput) el.holeDiaInput.value = p.holeDia;
      if (typeof p.mirror === 'boolean' && el.mirrorInput) el.mirrorInput.checked = p.mirror;
      if (p.smoothness && el.smoothnessInput) el.smoothnessInput.value = p.smoothness;
      return;
    }

    if (isImageMode) {
      el.shapeSelect.value = 'heart';
      el.shapeAutoSizeInput.checked = true;
      el.fontSelect.value = 'greatvibes';
      if (el.textInput) el.textInput.value = '';
      if (el.textHeightInput) el.textHeightInput.value = '7';
      el.holePosSelect.value = 'top-center';
      el.holeOffsetInput.value = '4';
    } else if (cfg.customizerType === 'acrylic-cut') {
      el.textInput.value = 'ARJUN';
      el.fontSelect.value = 'bebas';
      el.textMode.value = 'CUT';
      el.shapeSelect.value = 'rect';
      el.shapeAutoSizeInput.checked = true;
      el.textHeightInput.value = '18';
      el.holePosSelect.value = 'left';
      el.holeOffsetInput.value = '5';
    } else if (cfg.productId === 10) {
      el.textInput.value = 'ALEX';
      el.fontSelect.value = 'bebas';
      el.textMode.value = 'ENGRAVE';
      el.shapeSelect.value = 'rect';
      el.shapeAutoSizeInput.checked = false;
      el.shapeWidthInput.value = '80';
      el.shapeHeightInput.value = '20';
      el.textHeightInput.value = '12';
      el.holePosSelect.value = 'left';
      el.holeOffsetInput.value = '6';
    } else {
      el.textInput.value = 'Eleanor';
      el.fontSelect.value = 'greatvibes';
      el.textMode.value = 'ENGRAVE';
      el.shapeSelect.value = 'silhouette';
      el.shapeAutoSizeInput.checked = true;
      el.textHeightInput.value = '22';
      el.holePosSelect.value = 'top-left';
      el.holeOffsetInput.value = '4';
    }
  }

  async function loadBuiltInFont(key) {
    const entry = FONT_CATALOG[key];
    if (!entry) return;
    if (fontCache.has(key)) {
      activeFont = fontCache.get(key);
      activeFontName = entry.name;
      if (el.fontStatus) el.fontStatus.textContent = `Loaded: ${entry.name}`;
      render();
      return;
    }
    if (el.fontStatus) el.fontStatus.textContent = `Loading ${entry.name}...`;
    try {
      const res = await fetch(entry.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      const parsed = window.opentype.parse(buf);
      fontCache.set(key, parsed);
      activeFont = parsed;
      activeFontName = entry.name;
      if (el.fontStatus) el.fontStatus.textContent = `Loaded: ${entry.name}`;
      render();
    } catch (err) {
      if (el.fontStatus) el.fontStatus.textContent = `Font load error (${err.message})`;
    }
  }

  function handleCustomFontUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = window.opentype.parse(e.target.result);
        const cleanName = file.name.replace(/\.(ttf|otf|woff)$/i, '');
        activeFont = parsed;
        activeFontName = cleanName;
        if (el.fontStatus) el.fontStatus.textContent = `Custom: ${cleanName}`;
        render();
      } catch (err) {
        if (el.fontStatus) el.fontStatus.textContent = `Invalid font file: ${err.message}`;
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function handleImageFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        loadedImage = img;
        loadedImageName = file.name;
        if (el.imageLabel) el.imageLabel.textContent = `✓ ${file.name} (${img.width}×${img.height})`;
        render();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  // --- Bezier & Geometry Helpers ---
  function quadBezier(p0, p1, p2, t) {
    const mt = 1 - t;
    return { x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x, y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y };
  }

  function cubicBezier(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    return {
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y
    };
  }

  function pathToPolylines(path, segmentsPerCurve) {
    const segs = Math.max(2, Math.round(segmentsPerCurve));
    const polylines = [];
    let current = null;
    let last = { x: 0, y: 0 };
    for (const cmd of path.commands) {
      if (cmd.type === 'M') {
        if (current && current.points.length > 1) polylines.push(current);
        current = { points: [{ x: cmd.x, y: cmd.y }], closed: false };
        last = { x: cmd.x, y: cmd.y };
      } else if (cmd.type === 'L') {
        if (!current) current = { points: [last], closed: false };
        current.points.push({ x: cmd.x, y: cmd.y });
        last = { x: cmd.x, y: cmd.y };
      } else if (cmd.type === 'Q') {
        if (!current) current = { points: [last], closed: false };
        const p1 = { x: cmd.x1, y: cmd.y1 }, p2 = { x: cmd.x, y: cmd.y };
        for (let i = 1; i <= segs; i++) current.points.push(quadBezier(last, p1, p2, i / segs));
        last = p2;
      } else if (cmd.type === 'C') {
        if (!current) current = { points: [last], closed: false };
        const p1 = { x: cmd.x1, y: cmd.y1 }, p2 = { x: cmd.x2, y: cmd.y2 }, p3 = { x: cmd.x, y: cmd.y };
        for (let i = 1; i <= segs; i++) current.points.push(cubicBezier(last, p1, p2, p3, i / segs));
        last = p3;
      } else if (cmd.type === 'Z') {
        if (current && current.points.length > 1) { current.closed = true; polylines.push(current); }
        current = null;
      }
    }
    if (current && current.points.length > 1) polylines.push(current);
    return polylines;
  }

  function computeBounds(polylines) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const pl of polylines) {
      for (const p of pl.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }

  function buildRoundedRect(cx, cy, w, h, r, segsPerCorner) {
    const x = cx - w / 2, y = cy - h / 2;
    const cr = Math.max(0, Math.min(r, w / 2, h / 2));
    const segs = Math.max(2, Math.round(segsPerCorner));
    const pts = [];
    if (cr === 0) {
      pts.push({ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h });
      return { points: pts, closed: true };
    }
    const corners = [
      { cx: x + w - cr, cy: y + cr, start: -Math.PI / 2, end: 0 },
      { cx: x + w - cr, cy: y + h - cr, start: 0, end: Math.PI / 2 },
      { cx: x + cr, cy: y + h - cr, start: Math.PI / 2, end: Math.PI },
      { cx: x + cr, cy: y + cr, start: Math.PI, end: 1.5 * Math.PI }
    ];
    for (const c of corners) {
      for (let i = 0; i <= segs; i++) {
        const a = c.start + ((c.end - c.start) * i) / segs;
        pts.push({ x: c.cx + Math.cos(a) * cr, y: c.cy + Math.sin(a) * cr });
      }
    }
    return { points: pts, closed: true };
  }

  function buildEllipse(cx, cy, rx, ry, segs) {
    const n = Math.max(6, Math.round(segs));
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
    }
    return { points: pts, closed: true };
  }

  function buildHeart(cx, cy, w, h, segs) {
    const n = Math.max(16, Math.round(segs));
    const raw = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      raw.push({
        x: 16 * Math.pow(Math.sin(t), 3),
        y: 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
      });
    }
    const b = computeBounds([{ points: raw }]);
    const sx = w / b.width, sy = h / b.height;
    const midX = (b.minX + b.maxX) / 2, midY = (b.minY + b.maxY) / 2;
    return { points: raw.map((p) => ({ x: cx + (p.x - midX) * sx, y: cy + (p.y - midY) * sy })), closed: true };
  }

  function buildHexagon(cx, cy, w, h) {
    const hw = w / 2, hh = h / 2, inset = w * 0.22;
    return {
      points: [
        { x: cx - hw + inset, y: cy - hh }, { x: cx + hw - inset, y: cy - hh },
        { x: cx + hw, y: cy }, { x: cx + hw - inset, y: cy + hh },
        { x: cx - hw + inset, y: cy + hh }, { x: cx - hw, y: cy }
      ],
      closed: true
    };
  }

  function buildArch(cx, cy, w, h, segs) {
    const hw = w / 2, hh = h / 2;
    const archR = Math.min(hw, h * 0.65);
    const arcY = cy + hh - archR;
    const n = Math.max(6, Math.round(segs));
    const pts = [{ x: cx - hw, y: cy - hh }, { x: cx + hw, y: cy - hh }];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI;
      pts.push({ x: cx + Math.cos(a) * hw, y: arcY + Math.sin(a) * archR });
    }
    return { points: pts, closed: true };
  }

  function buildStar(cx, cy, w, h) {
    const raw = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 1 : 0.44;
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      raw.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    const b = computeBounds([{ points: raw }]);
    const sx = w / b.width, sy = h / b.height;
    const midX = (b.minX + b.maxX) / 2, midY = (b.minY + b.maxY) / 2;
    return { points: raw.map((p) => ({ x: cx + (p.x - midX) * sx, y: cy + (p.y - midY) * sy })), closed: true };
  }

  // --- Marching Squares & Contour Utilities ---
  function smoothClosedLoop(pts, iterations) {
    let out = pts;
    if (out.length < 6) return out;
    for (let it = 0; it < iterations; it++) {
      const next = new Array(out.length);
      for (let i = 0; i < out.length; i++) {
        const prev = out[(i - 1 + out.length) % out.length];
        const curr = out[i];
        const nxt = out[(i + 1) % out.length];
        next[i] = { x: prev.x * 0.25 + curr.x * 0.5 + nxt.x * 0.25, y: prev.y * 0.25 + curr.y * 0.5 + nxt.y * 0.25 };
      }
      out = next;
    }
    return out;
  }

  function simplifyClosedLoop(pts, tolerance) {
    if (pts.length < 8 || tolerance <= 0) return pts;
    const out = [pts[0]];
    const tolSq = tolerance * tolerance;
    for (let i = 1; i < pts.length; i++) {
      const last = out[out.length - 1];
      const dx = pts[i].x - last.x, dy = pts[i].y - last.y;
      if (dx * dx + dy * dy >= tolSq) out.push(pts[i]);
    }
    return out.length >= 3 ? out : pts;
  }

  function fillInteriorHoles(binary, w, h) {
    const outside = new Uint8Array(w * h);
    const stack = [];
    const pushIfZero = (x, y) => {
      const idx = y * w + x;
      if (binary[idx] === 0 && outside[idx] === 0) { outside[idx] = 1; stack.push(idx); }
    };
    for (let x = 0; x < w; x++) { pushIfZero(x, 0); pushIfZero(x, h - 1); }
    for (let y = 0; y < h; y++) { pushIfZero(0, y); pushIfZero(w - 1, y); }
    while (stack.length > 0) {
      const idx = stack.pop();
      const x = idx % w, y = (idx - x) / w;
      if (x > 0) pushIfZero(x - 1, y);
      if (x < w - 1) pushIfZero(x + 1, y);
      if (y > 0) pushIfZero(x, y - 1);
      if (y < h - 1) pushIfZero(x, y + 1);
    }
    const filled = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) filled[i] = outside[i] === 1 ? 0 : 1;
    return filled;
  }

  function extractMarchingSquaresContours(grid, w, h) {
    const TABLE = {
      1: [[3, 2]], 2: [[2, 1]], 3: [[3, 1]], 4: [[1, 0]],
      5: [[3, 0], [1, 2]], 6: [[2, 0]], 7: [[3, 0]], 8: [[0, 3]],
      9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[0, 1]], 12: [[1, 3]],
      13: [[1, 2]], 14: [[2, 3]]
    };
    const edgeMid = (x, y, e) => {
      if (e === 0) return [x + 0.5, y];
      if (e === 1) return [x + 1, y + 0.5];
      if (e === 2) return [x + 0.5, y + 1];
      return [x, y + 0.5];
    };
    const key = (pt) => `${Math.round(pt[0] * 2)},${Math.round(pt[1] * 2)}`;
    const adj = new Map();
    const segments = [];

    for (let y = 0; y < h - 1; y++) {
      for (let x = 0; x < w - 1; x++) {
        const state = (grid[y * w + x] << 3) | (grid[y * w + x + 1] << 2) | (grid[(y + 1) * w + x + 1] << 1) | grid[(y + 1) * w + x];
        const pairs = TABLE[state];
        if (!pairs) continue;
        for (const [e0, e1] of pairs) {
          const p0 = edgeMid(x, y, e0), p1 = edgeMid(x, y, e1);
          const k0 = key(p0), k1 = key(p1);
          const segIdx = segments.length;
          segments.push({ p0, p1, k0, k1, used: false });
          if (!adj.has(k0)) adj.set(k0, []);
          adj.get(k0).push(segIdx);
        }
      }
    }

    const loops = [];
    for (let i = 0; i < segments.length; i++) {
      if (segments[i].used) continue;
      const loop = [];
      let cur = segments[i];
      const startKey = cur.k0;
      let guard = 0;
      while (cur && !cur.used && guard++ < segments.length + 5) {
        cur.used = true;
        loop.push({ x: cur.p0[0], y: cur.p0[1] });
        if (cur.k1 === startKey) break;
        const nextList = adj.get(cur.k1);
        cur = nextList ? segments[nextList.find((idx) => !segments[idx].used)] : null;
      }
      if (loop.length >= 6) loops.push(loop);
    }
    return loops;
  }

  // --- Image-to-Laser-DXF Engine (Scanline Hatch + Vector Contour) ---
  function vectorizeUploadedImage(img, targetMaxMm, mode, threshold, detail, invert, centerY) {
    const aspect = img.width / Math.max(1, img.height);
    let wMm = targetMaxMm;
    let hMm = targetMaxMm / aspect;
    if (hMm > targetMaxMm) {
      hMm = targetMaxMm;
      wMm = targetMaxMm * aspect;
    }

    // Resolution scaled by detail (40..130 rows)
    const rows = Math.round(45 + detail * 2.2);
    const cols = Math.max(20, Math.round(rows * aspect));

    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cols, rows);
    ctx.drawImage(img, 0, 0, cols, rows);
    const rgba = ctx.getImageData(0, 0, cols, rows).data;

    // Luminance + binary mask
    const lum = new Float32Array(cols * rows);
    const binary = new Uint8Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2], a = rgba[i * 4 + 3] / 255;
      const gray = (0.299 * r + 0.587 * g + 0.114 * b) * a + 255 * (1 - a);
      lum[i] = invert ? 255 - gray : gray;
      binary[i] = lum[i] < threshold ? 1 : 0;
    }

    const polylines = [];
    const x0 = -wMm / 2;
    const yTop = centerY + hMm / 2;
    const pxW = wMm / cols;
    const pxH = hMm / rows;

    if (mode === 'contour') {
      // Vector contour extraction (great for logos, silhouettes, line art, sketches)
      const loops = extractMarchingSquaresContours(binary, cols, rows);
      for (const lp of loops) {
        const mmLoop = lp.map((p) => ({
          x: x0 + p.x * pxW,
          y: yTop - p.y * pxH
        }));
        const smoothed = smoothClosedLoop(mmLoop, 1);
        const simplified = simplifyClosedLoop(smoothed, 0.14);
        if (simplified.length >= 4) {
          polylines.push({ points: simplified, closed: true });
        }
      }
    } else {
      // Photo Laser Scanline Hatch + Floyd-Steinberg Dithering (great for portraits, pets, cars)
      const dither = new Float32Array(lum);
      for (let y = 0; y < rows; y++) {
        let runStart = -1;
        for (let x = 0; x < cols; x++) {
          const idx = y * cols + x;
          const oldVal = dither[idx];
          const newVal = oldVal < threshold ? 0 : 255;
          const err = oldVal - newVal;
          if (x + 1 < cols) dither[idx + 1] += err * (7 / 16);
          if (y + 1 < rows) {
            if (x > 0) dither[(y + 1) * cols + x - 1] += err * (3 / 16);
            dither[(y + 1) * cols + x] += err * (5 / 16);
            if (x + 1 < cols) dither[(y + 1) * cols + x + 1] += err * (1 / 16);
          }

          const isEngrave = newVal === 0;
          if (isEngrave && runStart === -1) {
            runStart = x;
          } else if (!isEngrave && runStart !== -1) {
            const wy = yTop - (y + 0.5) * pxH;
            polylines.push({
              points: [
                { x: x0 + runStart * pxW, y: wy },
                { x: x0 + x * pxW, y: wy }
              ],
              closed: false
            });
            runStart = -1;
          }
        }
        if (runStart !== -1) {
          const wy = yTop - (y + 0.5) * pxH;
          polylines.push({
            points: [
              { x: x0 + runStart * pxW, y: wy },
              { x: x0 + cols * pxW, y: wy }
            ],
            closed: false
          });
        }
      }
    }

    return {
      polylines,
      bounds: { minX: -wMm / 2, maxX: wMm / 2, minY: centerY - hMm / 2, maxY: centerY + hMm / 2, width: wMm, height: hMm }
    };
  }

  function buildSilhouettePolylines(subjectPolylines, subjectBounds, offsetMm, holeSpec, fillHoles, smoothness) {
    const margin = offsetMm + (holeSpec ? holeSpec.tabRadius + 4 : 4);
    let minX = subjectBounds.minX - margin, maxX = subjectBounds.maxX + margin;
    let minY = subjectBounds.minY - margin, maxY = subjectBounds.maxY + margin;
    if (holeSpec) {
      minX = Math.min(minX, holeSpec.x - holeSpec.tabRadius - 3);
      maxX = Math.max(maxX, holeSpec.x + holeSpec.tabRadius + 3);
      minY = Math.min(minY, holeSpec.y - holeSpec.tabRadius - 3);
      maxY = Math.max(maxY, holeSpec.y + holeSpec.tabRadius + 3);
    }
    const worldW = Math.max(10, maxX - minX), worldH = Math.max(10, maxY - minY);
    const ppm = Math.min(8, 680 / Math.max(worldW, worldH));
    const cw = Math.ceil(worldW * ppm), ch = Math.ceil(worldH * ppm);

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const toPx = (p) => ({ x: (p.x - minX) * ppm, y: (maxY - p.y) * ppm });

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, offsetMm * 2 * ppm);

    ctx.beginPath();
    for (const pl of subjectPolylines) {
      if (pl.points.length < 2) continue;
      const p0 = toPx(pl.points[0]);
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < pl.points.length; i++) {
        const pi = toPx(pl.points[i]);
        ctx.lineTo(pi.x, pi.y);
      }
      if (pl.closed) ctx.closePath();
    }
    ctx.fill('nonzero');
    ctx.stroke();

    if (holeSpec) {
      const hp = toPx({ x: holeSpec.x, y: holeSpec.y });
      const tr = holeSpec.tabRadius * ppm;
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, tr, 0, Math.PI * 2);
      ctx.fill();

      let nearest = null, minDistSq = Infinity;
      for (const pl of subjectPolylines) {
        for (const p of pl.points) {
          const dx = p.x - holeSpec.x, dy = p.y - holeSpec.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < minDistSq) { minDistSq = dSq; nearest = p; }
        }
      }
      if (nearest && Math.sqrt(minDistSq) > offsetMm + holeSpec.tabRadius * 0.4) {
        const np = toPx(nearest);
        ctx.beginPath();
        ctx.moveTo(hp.x, hp.y);
        ctx.lineTo(np.x, np.y);
        ctx.lineWidth = Math.max(tr * 1.15, offsetMm * 1.5 * ppm);
        ctx.stroke();
      }
    }

    const imgData = ctx.getImageData(0, 0, cw, ch).data;
    let binary = new Uint8Array(cw * ch);
    for (let i = 0; i < cw * ch; i++) binary[i] = imgData[i * 4 + 3] > 90 ? 1 : 0;
    if (fillHoles) binary = fillInteriorHoles(binary, cw, ch);

    const rawLoops = extractMarchingSquaresContours(binary, cw, ch);
    const smoothIters = Math.max(0, Math.round(smoothness * 0.55));
    const simpTol = Math.max(0.18, (38 - smoothness) * 0.045);

    const out = [];
    for (const loop of rawLoops) {
      const mmLoop = loop.map((p) => ({ x: minX + p.x / ppm, y: maxY - p.y / ppm }));
      const smoothed = smoothClosedLoop(mmLoop, smoothIters);
      const simplified = simplifyClosedLoop(smoothed, simpTol);
      if (simplified.length >= 6) out.push({ points: simplified, closed: true });
    }
    return out;
  }

  function computeHolePosition(preset, bounds, holeOffset, shape) {
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    if (shape === 'silhouette') {
      switch (preset) {
        case 'top-left': return { x: bounds.minX + holeOffset * 0.2, y: bounds.maxY - holeOffset * 0.45 };
        case 'top-center': return { x: cx, y: bounds.maxY + holeOffset * 0.45 };
        case 'top-right': return { x: bounds.maxX - holeOffset * 0.2, y: bounds.maxY - holeOffset * 0.45 };
        case 'left': return { x: bounds.minX - holeOffset * 0.55, y: cy };
        case 'right': return { x: bounds.maxX + holeOffset * 0.55, y: cy };
        case 'bottom-left': return { x: bounds.minX + holeOffset * 0.2, y: bounds.minY + holeOffset * 0.45 };
        case 'bottom-center': return { x: cx, y: bounds.minY - holeOffset * 0.45 };
        case 'bottom-right': return { x: bounds.maxX - holeOffset * 0.2, y: bounds.minY + holeOffset * 0.45 };
        default: return customHolePos;
      }
    }
    switch (preset) {
      case 'top-left': return { x: bounds.minX + holeOffset, y: bounds.maxY - holeOffset };
      case 'top-center': return { x: cx, y: bounds.maxY - holeOffset };
      case 'top-right': return { x: bounds.maxX - holeOffset, y: bounds.maxY - holeOffset };
      case 'left': return { x: bounds.minX + holeOffset, y: cy };
      case 'right': return { x: bounds.maxX - holeOffset, y: cy };
      case 'bottom-left': return { x: bounds.minX + holeOffset, y: bounds.minY + holeOffset };
      case 'bottom-center': return { x: cx, y: bounds.minY + holeOffset };
      case 'bottom-right': return { x: bounds.maxX - holeOffset, y: bounds.minY + holeOffset };
      default: return customHolePos;
    }
  }

  function getFormattedText() {
    let text = el.textInput ? (el.textInput.value || '') : '';
    const mode = el.caseSelect ? el.caseSelect.value : 'as-is';
    if (mode === 'upper') text = text.toUpperCase();
    else if (mode === 'lower') text = text.toLowerCase();
    return text.trim();
  }

  function generateGeometry() {
    const text = getFormattedText();
    if (isImageMode && !loadedImage && !text) return null;
    if (!isImageMode && (!activeFont || !text)) return null;

    const smoothness = parseInt(el.smoothnessInput.value, 10) || 12;
    const letterSpacing = el.spacingInput ? (parseFloat(el.spacingInput.value) || 0) : 0;
    const mirror = el.mirrorInput.checked;
    const textMode = el.textMode ? el.textMode.value : 'ENGRAVE';
    const shape = el.shapeSelect.value;
    const holeEnabled = el.holeEnabled.checked;
    const holeDia = Math.max(1, parseFloat(el.holeDiaInput.value) || 4);
    const holeOffset = Math.max(0, parseFloat(el.holeOffsetInput.value) || 4);
    const holePreset = el.holePosSelect.value;
    const tabWall = Math.max(0.5, parseFloat(el.tabWallInput.value) || 2.5);
    const contourOffset = Math.max(0.5, parseFloat(el.contourOffsetInput.value) || 3.5);
    const fillInnerHoles = el.fillInnerHolesInput.checked;

    const items = [];
    const subjectPolylines = [];

    // 1. Vectorize Image (when in Image Keychain Mode & image uploaded)
    let imgBounds = null;
    if (isImageMode && loadedImage) {
      const imgMaxMm = Math.max(10, parseFloat(el.imageSizeInput.value) || 34);
      const imgMode = el.imageModeSelect ? el.imageModeSelect.value : 'hatch';
      const threshold = el.imageThresholdInput ? (parseInt(el.imageThresholdInput.value, 10) || 135) : 135;
      const detail = el.imageDetailInput ? (parseInt(el.imageDetailInput.value, 10) || 24) : 24;
      const invert = el.imageInvertInput ? el.imageInvertInput.checked : false;
      const imgCenterY = text ? 4 : 0;
      const vec = vectorizeUploadedImage(loadedImage, imgMaxMm, imgMode, threshold, detail, invert, imgCenterY);
      imgBounds = vec.bounds;
      for (const pl of vec.polylines) {
        items.push({ layer: 'IMAGE_ENGRAVE', aci: 5, color: '#60a5fa', polyline: pl });
        subjectPolylines.push(pl);
      }
    }

    // 2. Build Text Polylines (if text present)
    let textPolylines = [];
    if (activeFont && text) {
      const unitsPerEm = activeFont.unitsPerEm || 1000;
      const baseSize = 100;
      const rawPolylines = [];
      let cursorX = 0;
      const glyphs = activeFont.stringToGlyphs(text);

      for (let i = 0; i < glyphs.length; i++) {
        const g = glyphs[i];
        rawPolylines.push(...pathToPolylines(g.getPath(cursorX, 0, baseSize), smoothness));
        const advance = ((g.advanceWidth || unitsPerEm * 0.5) / unitsPerEm) * baseSize;
        let kerning = 0;
        if (i < glyphs.length - 1) kerning = (activeFont.getKerningValue(g, glyphs[i + 1]) / unitsPerEm) * baseSize;
        cursorX += advance + kerning + letterSpacing * 2.2;
      }

      if (rawPolylines.length > 0) {
        const rawFlipped = rawPolylines.map((pl) => ({
          closed: pl.closed,
          points: pl.points.map((p) => ({ x: p.x, y: -p.y }))
        }));
        const rawBounds = computeBounds(rawFlipped);
        if (rawBounds.height > 0 && rawBounds.width > 0) {
          textAspectRatio = rawBounds.width / rawBounds.height;
          let targetW = Math.max(2, parseFloat(el.textWidthInput.value) || 40);
          let targetH = Math.max(2, parseFloat(el.textHeightInput.value) || (isImageMode ? 7 : 22));
          if (el.lockRatioInput.checked) {
            if (lastTextDimEdited === 'width') {
              targetH = targetW / textAspectRatio;
              el.textHeightInput.value = targetH.toFixed(1);
            } else {
              targetW = targetH * textAspectRatio;
              el.textWidthInput.value = targetW.toFixed(1);
            }
          }
          const scaleX = targetW / rawBounds.width;
          const scaleY = targetH / rawBounds.height;
          const rawMidX = (rawBounds.minX + rawBounds.maxX) / 2;
          const rawMidY = (rawBounds.minY + rawBounds.maxY) / 2;
          const textOffsetY = imgBounds ? (imgBounds.minY - targetH / 2 - 3) : 0;

          textPolylines = rawFlipped.map((pl) => ({
            closed: pl.closed,
            points: pl.points.map((p) => ({
              x: (p.x - rawMidX) * scaleX,
              y: (p.y - rawMidY) * scaleY + textOffsetY
            }))
          }));
          subjectPolylines.push(...textPolylines);
        }
      }
    }

    if (subjectPolylines.length === 0) return null;
    const subjectBounds = computeBounds(subjectPolylines);

    // 3. Backing Shape
    let outerBounds = subjectBounds;
    const curveSegsCircle = Math.max(12, Math.round(smoothness * 2.5));
    const curveSegsCorner = Math.max(2, Math.round(smoothness * 0.75));
    const subMidX = (subjectBounds.minX + subjectBounds.maxX) / 2;
    const subMidY = (subjectBounds.minY + subjectBounds.maxY) / 2;

    if (shape !== 'none' && shape !== 'silhouette') {
      const padX = Math.max(0, parseFloat(el.padXInput.value) || 8);
      const padY = Math.max(0, parseFloat(el.padYInput.value) || 6);
      const autoFit = el.shapeAutoSizeInput.checked;

      let shapeW, shapeH;
      if (autoFit) {
        shapeW = subjectBounds.width + padX * 2;
        shapeH = subjectBounds.height + padY * 2;
        if (shape === 'heart') {
          shapeW = Math.max(shapeW * 1.28, shapeH * 1.22);
          shapeH = shapeW * 0.92;
        } else if (shape === 'star') {
          shapeW = Math.max(shapeW * 1.55, shapeH * 1.6);
          shapeH = shapeW * 0.96;
        } else if (shape === 'circle') {
          shapeW = subjectBounds.width + padX * 2.6;
          shapeH = subjectBounds.height + padY * 2.6;
        } else if (shape === 'hexagon') {
          shapeW = subjectBounds.width + padX * 3.0;
          shapeH = subjectBounds.height + padY * 2.2;
        }
        el.shapeWidthInput.value = shapeW.toFixed(1);
        el.shapeHeightInput.value = shapeH.toFixed(1);
      } else {
        shapeW = Math.max(5, parseFloat(el.shapeWidthInput.value) || 80);
        shapeH = Math.max(5, parseFloat(el.shapeHeightInput.value) || 40);
      }

      let shapePoly;
      if (shape === 'rect') shapePoly = buildRoundedRect(subMidX, subMidY, shapeW, shapeH, Math.max(0, parseFloat(el.radiusInput.value) || 5), curveSegsCorner);
      else if (shape === 'pill') shapePoly = buildRoundedRect(subMidX, subMidY, shapeW, shapeH, Math.min(shapeW, shapeH) / 2, curveSegsCorner);
      else if (shape === 'circle') shapePoly = buildEllipse(subMidX, subMidY, shapeW / 2, shapeH / 2, curveSegsCircle);
      else if (shape === 'heart') shapePoly = buildHeart(subMidX, subMidY, shapeW, shapeH, curveSegsCircle * 2);
      else if (shape === 'hexagon') shapePoly = buildHexagon(subMidX, subMidY, shapeW, shapeH);
      else if (shape === 'arch') shapePoly = buildArch(subMidX, subMidY, shapeW, shapeH, curveSegsCircle);
      else if (shape === 'star') shapePoly = buildStar(subMidX, subMidY, shapeW, shapeH);

      if (shapePoly) {
        items.push({ layer: 'OUTER_CUT', aci: 1, color: '#ff3b4e', polyline: shapePoly });
        outerBounds = computeBounds([shapePoly]);
      }
    }

    // 4. Keyring Hole
    let holePosWorld = null;
    if (holeEnabled) {
      if (holePreset === 'custom') {
        holePosWorld = { x: customHolePos.x, y: customHolePos.y };
      } else {
        holePosWorld = computeHolePosition(holePreset, shape === 'silhouette' ? subjectBounds : outerBounds, holeOffset, shape);
        customHolePos = { ...holePosWorld };
      }
      if (!isDraggingHole) {
        el.holeXInput.value = holePosWorld.x.toFixed(1);
        el.holeYInput.value = holePosWorld.y.toFixed(1);
      }
    }

    // 5. Silhouette Contour
    if (shape === 'silhouette') {
      const holeSpec = holeEnabled ? { x: holePosWorld.x, y: holePosWorld.y, tabRadius: holeDia / 2 + tabWall } : null;
      const silLoops = buildSilhouettePolylines(subjectPolylines, subjectBounds, contourOffset, holeSpec, fillInnerHoles, smoothness);
      for (const lp of silLoops) items.push({ layer: 'OUTER_CUT', aci: 1, color: '#ff3b4e', polyline: lp });
      if (silLoops.length > 0) outerBounds = computeBounds(silLoops);
    }

    if (holeEnabled && holePosWorld) {
      items.push({
        layer: 'HOLE_CUT',
        aci: 1,
        color: '#ff3b4e',
        polyline: buildEllipse(holePosWorld.x, holePosWorld.y, holeDia / 2, holeDia / 2, Math.max(12, Math.round(smoothness * 2))),
        isHole: true
      });
    }

    // 6. Add Text Polylines
    const textLayer = textMode === 'ENGRAVE' ? 'TEXT_ENGRAVE' : 'TEXT_CUT';
    const textAci = textMode === 'ENGRAVE' ? 5 : 1;
    const textColor = textMode === 'ENGRAVE' ? '#60a5fa' : '#ff3b4e';
    for (const pl of textPolylines) {
      items.push({ layer: textLayer, aci: textAci, color: textColor, polyline: pl });
    }

    // 7. Re-origin cleanly to (0, 0) bottom-left
    const totalBounds = computeBounds(items.map((it) => it.polyline));
    lastShift = { minX: totalBounds.minX, minY: totalBounds.minY, totalWidth: totalBounds.width, mirror };

    for (const it of items) {
      it.polyline.points = it.polyline.points.map((p) => {
        const nx = p.x - totalBounds.minX;
        const ny = p.y - totalBounds.minY;
        return { x: mirror ? totalBounds.width - nx : nx, y: ny };
      });
    }

    let finalHole = null;
    if (holeEnabled && holePosWorld) {
      const hx = holePosWorld.x - totalBounds.minX;
      const hy = holePosWorld.y - totalBounds.minY;
      finalHole = { x: mirror ? totalBounds.width - hx : hx, y: hy, r: holeDia / 2 };
    }

    const finalBounds = computeBounds(items.map((it) => it.polyline));
    const totalPoints = items.reduce((sum, it) => sum + it.polyline.points.length, 0);

    return { items, bounds: finalBounds, totalPoints, text: text || loadedImageName || 'keychain', hole: finalHole };
  }

  function buildDxfR12(geom) {
    const lines = [];
    const push = (...vals) => { for (const v of vals) lines.push(String(v)); };
    const layers = new Map();
    for (const it of geom.items) if (!layers.has(it.layer)) layers.set(it.layer, it.aci);

    push(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4);
    push(9, '$EXTMIN', 10, geom.bounds.minX.toFixed(4), 20, geom.bounds.minY.toFixed(4), 30, '0.0');
    push(9, '$EXTMAX', 10, geom.bounds.maxX.toFixed(4), 20, geom.bounds.maxY.toFixed(4), 30, '0.0', 0, 'ENDSEC');
    push(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, layers.size);
    for (const [name, aci] of layers.entries()) push(0, 'LAYER', 2, name, 70, 0, 62, aci, 6, 'CONTINUOUS');
    push(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    for (const it of geom.items) {
      const pts = it.polyline.points;
      if (pts.length < 2) continue;
      push(0, 'POLYLINE', 8, it.layer, 62, it.aci, 66, 1, 70, it.polyline.closed ? 1 : 0, 10, '0.0', 20, '0.0', 30, '0.0');
      for (const p of pts) push(0, 'VERTEX', 8, it.layer, 10, p.x.toFixed(4), 20, p.y.toFixed(4), 30, '0.0');
      push(0, 'SEQEND', 8, it.layer);
    }
    push(0, 'ENDSEC', 0, 'EOF');
    return lines.join('\r\n') + '\r\n';
  }

  function buildSvgExport(geom) {
    const { items, bounds } = geom;
    const w = bounds.width.toFixed(3), h = bounds.height.toFixed(3), pad = 2;
    const paths = items.map((it) => {
      const d = it.polyline.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(3)} ${(bounds.height - p.y).toFixed(3)}`).join(' ') + (it.polyline.closed ? ' Z' : '');
      const stroke = it.aci === 5 ? '#3b82f6' : '#ff3b4e';
      const sw = it.layer === 'IMAGE_ENGRAVE' ? '0.25' : '0.45';
      return `  <path data-layer="${it.layer}" d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
    }).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${-pad} ${-pad} ${(bounds.width + pad * 2).toFixed(3)} ${(bounds.height + pad * 2).toFixed(3)}">\n${paths}\n</svg>\n`;
  }

  function render() {
    if (el.smoothnessVal) el.smoothnessVal.textContent = el.smoothnessInput.value;
    if (el.imageThresholdVal && el.imageThresholdInput) el.imageThresholdVal.textContent = el.imageThresholdInput.value;
    if (el.imageDetailVal && el.imageDetailInput) el.imageDetailVal.textContent = el.imageDetailInput.value;

    const shape = el.shapeSelect.value;
    el.silhouetteControls.hidden = shape !== 'silhouette';
    el.shapePaddingControls.hidden = shape === 'none' || shape === 'silhouette';
    el.radiusField.hidden = shape !== 'rect';
    el.shapeCustomSizeRow.hidden = el.shapeAutoSizeInput.checked;
    el.holeControls.classList.toggle('is-disabled', !el.holeEnabled.checked);

    const geom = generateGeometry();
    currentGeometry = geom;

    if (!geom) {
      el.previewSvg.replaceChildren();
      if (el.emptyHint) el.emptyHint.hidden = false;
      el.dimReadout.textContent = 'W: — mm × H: — mm';
      el.pathReadout.textContent = '0 paths';
      return;
    }

    if (el.emptyHint) el.emptyHint.hidden = true;
    const { items, bounds, totalPoints, hole } = geom;
    const pad = Math.max(bounds.width, bounds.height) * 0.12 + 3;
    const vbX = -pad, vbY = -(bounds.height + pad);
    const vbW = bounds.width + pad * 2, vbH = bounds.height + pad * 2;
    const strokeW = Math.max(bounds.width, bounds.height) * 0.0052;

    el.previewSvg.setAttribute('viewBox', `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`);

    const pathsHtml = items.map((it) => {
      const pts = it.polyline.points;
      const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(2)} ${(-p.y).toFixed(2)}`).join(' ') + (it.polyline.closed ? ' Z' : '');
      const sw = it.layer === 'IMAGE_ENGRAVE' ? strokeW * 0.65 : strokeW;
      return `<path d="${d}" fill="none" stroke="${it.color}" stroke-width="${sw.toFixed(3)}" stroke-linejoin="round" stroke-linecap="round"/>`;
    }).join('');

    let nodesHtml = '';
    if (el.showNodesInput && el.showNodesInput.checked) {
      const nr = strokeW * 0.9;
      nodesHtml = items.filter((it) => it.layer !== 'IMAGE_ENGRAVE').map((it) =>
        it.polyline.points.map((p) => `<circle cx="${p.x.toFixed(2)}" cy="${(-p.y).toFixed(2)}" r="${nr.toFixed(3)}" fill="${it.color}" opacity="0.85"/>`).join('')
      ).join('');
    }

    let handleHtml = '';
    if (hole) {
      const hr = Math.max(hole.r * 1.5, strokeW * 4.5);
      handleHtml = `
        <g id="kcHoleDragHandle" class="kc-hole-handle" style="cursor: grab;">
          <circle cx="${hole.x.toFixed(3)}" cy="${(-hole.y).toFixed(3)}" r="${hr.toFixed(3)}" fill="rgba(245,158,11,0.16)" stroke="#f59e0b" stroke-width="${(strokeW * 0.85).toFixed(3)}" stroke-dasharray="${(strokeW * 2).toFixed(3)} ${(strokeW * 1.5).toFixed(3)}"/>
          <circle cx="${hole.x.toFixed(3)}" cy="${(-hole.y).toFixed(3)}" r="${(strokeW * 1.3).toFixed(3)}" fill="#f59e0b"/>
        </g>`;
    }

    el.previewSvg.innerHTML = pathsHtml + nodesHtml + handleHtml;
    el.dimReadout.textContent = `${bounds.width.toFixed(1)} × ${bounds.height.toFixed(1)} mm`;
    el.pathReadout.textContent = `${items.length} paths • ${totalPoints} pts`;
  }

  function syncHiddenFields() {
    if (!currentGeometry) return false;
    const shapeLabelMap = {
      silhouette: 'Contour Silhouette',
      rect: 'Rounded Rectangle',
      circle: 'Circle / Oval',
      heart: 'Heart',
      pill: 'Pill / Capsule',
      hexagon: 'Hexagon',
      arch: 'Arch / Badge',
      star: 'Star (5-Point)',
      none: 'No Backing'
    };
    const shapeKey = el.shapeSelect.value;
    const specs = {
      text: getFormattedText(),
      imageName: loadedImageName || '',
      imageMode: el.imageModeSelect ? el.imageModeSelect.value : '',
      fontKey: el.fontSelect ? el.fontSelect.value : '',
      fontName: activeFontName,
      textMode: el.textMode ? el.textMode.value : 'ENGRAVE',
      shape: shapeKey,
      shapeLabel: shapeLabelMap[shapeKey] || shapeKey,
      textWidth: el.textWidthInput ? (parseFloat(el.textWidthInput.value) || 0) : 0,
      textHeight: el.textHeightInput ? (parseFloat(el.textHeightInput.value) || 0) : 0,
      shapeAutoSize: el.shapeAutoSizeInput.checked,
      shapeWidth: parseFloat(currentGeometry.bounds.width.toFixed(1)),
      shapeHeight: parseFloat(currentGeometry.bounds.height.toFixed(1)),
      holeEnabled: el.holeEnabled.checked,
      holePos: el.holePosSelect.value,
      holeX: parseFloat(el.holeXInput.value) || 0,
      holeY: parseFloat(el.holeYInput.value) || 0,
      holeDia: parseFloat(el.holeDiaInput.value) || 4,
      mirror: el.mirrorInput.checked,
      smoothness: parseInt(el.smoothnessInput.value, 10) || 12
    };

    const baseName = (specs.text || loadedImageName || 'keychain').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'keychain';
    const dxfFilename = `${baseName}_${shapeKey}${specs.mirror ? '_MIRRORED' : ''}.dxf`;

    el.hiddenDxfContent.value = buildDxfR12(currentGeometry);
    el.hiddenSvgPreview.value = buildSvgExport(currentGeometry);
    el.hiddenDxfFilename.value = dxfFilename;
    el.hiddenKeychainSpecs.value = JSON.stringify(specs);
    el.hiddenShapeInput.value = specs.shapeLabel;
    el.hiddenSizeInput.value = `${specs.shapeWidth}mm × ${specs.shapeHeight}mm`;
    el.hiddenFontStyleInput.value = specs.text ? activeFontName : (loadedImageName ? `Laser Image (${specs.imageMode})` : '');
    return true;
  }

  function clientToWorldMm(clientX, clientY) {
    const pt = el.previewSvg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = el.previewSvg.getScreenCTM();
    if (!ctm) return null;
    const svgPt = pt.matrixTransform(ctm.inverse());
    const displayX = svgPt.x, displayY = -svgPt.y;
    const unMirroredX = lastShift.mirror ? lastShift.totalWidth - displayX : displayX;
    return { x: unMirroredX + lastShift.minX, y: displayY + lastShift.minY };
  }

  el.previewSvg.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#kcHoleDragHandle') || !el.holeEnabled.checked) return;
    isDraggingHole = true;
    el.holePosSelect.value = 'custom';
    el.previewSvg.setPointerCapture(e.pointerId);
    e.preventDefault();
  });

  el.previewSvg.addEventListener('pointermove', (e) => {
    if (!isDraggingHole) return;
    const world = clientToWorldMm(e.clientX, e.clientY);
    if (!world) return;
    customHolePos = { x: world.x, y: world.y };
    el.holeXInput.value = world.x.toFixed(1);
    el.holeYInput.value = world.y.toFixed(1);
    render();
  });

  const endDrag = (e) => {
    if (!isDraggingHole) return;
    isDraggingHole = false;
    if (e && el.previewSvg.hasPointerCapture(e.pointerId)) el.previewSvg.releasePointerCapture(e.pointerId);
  };
  el.previewSvg.addEventListener('pointerup', endDrag);
  el.previewSvg.addEventListener('pointercancel', endDrag);

  if (el.textWidthInput) el.textWidthInput.addEventListener('input', () => { lastTextDimEdited = 'width'; render(); });
  if (el.textHeightInput) el.textHeightInput.addEventListener('input', () => { lastTextDimEdited = 'height'; render(); });
  el.holeXInput.addEventListener('input', () => {
    el.holePosSelect.value = 'custom';
    customHolePos.x = parseFloat(el.holeXInput.value) || 0;
    render();
  });
  el.holeYInput.addEventListener('input', () => {
    el.holePosSelect.value = 'custom';
    customHolePos.y = parseFloat(el.holeYInput.value) || 0;
    render();
  });

  [
    el.textInput, el.caseSelect, el.textMode, el.shapeSelect,
    el.imageModeSelect, el.imageThresholdInput, el.imageDetailInput, el.imageInvertInput, el.imageSizeInput,
    el.contourOffsetInput, el.tabWallInput, el.fillInnerHolesInput,
    el.padXInput, el.padYInput, el.radiusInput, el.shapeAutoSizeInput,
    el.shapeWidthInput, el.shapeHeightInput, el.lockRatioInput,
    el.spacingInput, el.smoothnessInput, el.showNodesInput, el.mirrorInput,
    el.holeEnabled, el.holeDiaInput, el.holeOffsetInput, el.holePosSelect
  ].forEach((node) => {
    if (!node) return;
    node.addEventListener('input', render);
    node.addEventListener('change', render);
  });

  if (el.fontSelect) el.fontSelect.addEventListener('change', () => loadBuiltInFont(el.fontSelect.value));
  if (el.customFontInput) {
    el.customFontInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) handleCustomFontUpload(e.target.files[0]);
    });
  }
  if (el.imageInput) {
    el.imageInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) handleImageFile(e.target.files[0]);
    });
  }

  if (el.form) {
    el.form.addEventListener('submit', (e) => {
      if (!syncHiddenFields()) {
        e.preventDefault();
        alert(isImageMode ? 'Please upload an image first to generate your laser keychain.' : 'Please enter a name/text and wait for the font to load.');
      }
    });
  }

  if (el.saveBtn) {
    el.saveBtn.addEventListener('click', async () => {
      if (!syncHiddenFields()) {
        el.saveStatus.textContent = isImageMode ? 'Please upload an image first.' : 'Please enter a name first.';
        el.saveStatus.style.color = '#f87171';
        return;
      }
      el.saveBtn.disabled = true;
      el.saveStatus.textContent = 'Saving design to your account...';
      el.saveStatus.style.color = '#9ca3af';

      try {
        const specs = JSON.parse(el.hiddenKeychainSpecs.value || '{}');
        const res = await fetch('/account/save-design', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: cfg.productId,
            customText: specs.text || loadedImageName || 'Image Keychain',
            fontStyle: el.hiddenFontStyleInput.value,
            shape: el.hiddenShapeInput.value,
            size: el.hiddenSizeInput.value,
            dxfContent: el.hiddenDxfContent.value,
            svgPreview: el.hiddenSvgPreview.value,
            dxfFilename: el.hiddenDxfFilename.value,
            keychainSpecsJson: el.hiddenKeychainSpecs.value
          })
        });
        const data = await res.json();
        if (data.requiresAuth && data.redirectUrl) {
          window.location.href = data.redirectUrl;
          return;
        }
        if (data.ok) {
          el.saveStatus.innerHTML = '✅ Design saved to your account! <a href="/account?tab=designs" style="color:#60a5fa; text-decoration:underline;">View in My Saved Designs →</a>';
          el.saveStatus.style.color = '#4ade80';
        } else {
          el.saveStatus.textContent = data.error || 'Could not save design.';
          el.saveStatus.style.color = '#f87171';
        }
      } catch (err) {
        el.saveStatus.textContent = 'Network error while saving design.';
        el.saveStatus.style.color = '#f87171';
      } finally {
        el.saveBtn.disabled = false;
      }
    });
  }

  applyInitialPreset();
  if (el.fontSelect) loadBuiltInFont(el.fontSelect.value);
  else render();
})();
