/**
 * GOODYGUYS Cuttle-Style Parametric Keychain Blueprint & SVG Exporter
 * Inspired by Cuttle's Keychain Generator:
 * - Millimeter grid + top/left rulers
 * - Auto-offset cut contour + keyring hole boss (Hole Diameter, Hole Outline, Hole Position °)
 * - Purple engrave / cut-through fill + black/red laser cut outline
 * - Instant laser-ready SVG download (Glowforge / LightBurn / RDWorks compatible)
 */
(function initCuttleKeychainStudio() {
  const canvas = document.getElementById('cuttleBlueprintCanvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const isCutMode = canvas.getAttribute('data-cut-mode') === 'true';
  const defaultName = canvas.getAttribute('data-default-text') || 'ARJUN';

  const params = {
    text: defaultName,
    font: canvas.getAttribute('data-default-font') || 'Space Grotesk',
    letterSpacingPct: 0,
    thickenPct: 0,
    capitalize: isCutMode ? 'uppercase' : 'none',
    sizePt: 72,
    outlineMm: 3.0,
    holeDiameterMm: 4.5,
    holeOutlineMm: 3.0,
    holePositionDeg: 180
  };

  function getFormattedText() {
    let t = (params.text || defaultName).trim() || defaultName;
    if (params.capitalize === 'uppercase') t = t.toUpperCase();
    else if (params.capitalize === 'lowercase') t = t.toLowerCase();
    return t;
  }

  function computeGeometryMm() {
    const str = getFormattedText();
    const fontScale = params.sizePt / 72;
    const baseFontPx = 44 * fontScale;
    ctx.font = `800 ${baseFontPx}px "${params.font}", sans-serif`;

    const spacingFactor = 1 + (params.letterSpacingPct / 100);
    let rawTextW = 0;
    for (const ch of str) {
      rawTextW += ctx.measureText(ch).width * spacingFactor;
    }
    // Convert canvas px (1px ≈ 0.42mm at base) to mm, clamped to max 200mm x 30mm
    const textWmm = Math.max(18, rawTextW * 0.44);
    const textHmm = Math.max(10, 15 * fontScale);

    const rad = (params.holePositionDeg * Math.PI) / 180;
    const holeBossOuterR = (params.holeDiameterMm / 2) + params.holeOutlineMm;
    const holeDistX = (textWmm / 2 + params.outlineMm + holeBossOuterR * 0.55) * Math.cos(rad);
    const holeDistY = (textHmm / 2 + params.outlineMm * 0.4 + holeBossOuterR * 0.4) * Math.sin(rad);

    const bodyMinX = -textWmm / 2 - params.outlineMm;
    const bodyMaxX = textWmm / 2 + params.outlineMm;
    const bodyMinY = -textHmm / 2 - params.outlineMm;
    const bodyMaxY = textHmm / 2 + params.outlineMm;

    const minX = Math.min(bodyMinX, holeDistX - holeBossOuterR);
    const maxX = Math.max(bodyMaxX, holeDistX + holeBossOuterR);
    const minY = Math.min(bodyMinY, holeDistY - holeBossOuterR);
    const maxY = Math.max(bodyMaxY, holeDistY + holeBossOuterR);

    const totalW = Math.min(200, Math.max(35, Math.round(maxX - minX)));
    const totalH = Math.min(30, Math.max(15, Math.round(maxY - minY)));

    return {
      str,
      textWmm,
      textHmm,
      totalW,
      totalH,
      holeDistX,
      holeDistY,
      holeBossOuterR,
      holeR: params.holeDiameterMm / 2,
      centerXOffset: -(minX + maxX) / 2,
      centerYOffset: -(minY + maxY) / 2
    };
  }

  function drawTextWithSpacing(targetCtx, str, x, y, fontPx, spacingPx) {
    let totalW = 0;
    const chars = Array.from(str);
    const widths = chars.map((c) => targetCtx.measureText(c).width);
    totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * spacingPx;

    let curX = x - totalW / 2;
    targetCtx.textAlign = 'left';
    targetCtx.textBaseline = 'middle';
    chars.forEach((ch, idx) => {
      targetCtx.fillText(ch, curX, y);
      if (params.thickenPct > 0) {
        targetCtx.lineWidth = (params.thickenPct / 100) * fontPx * 0.14;
        targetCtx.strokeText(ch, curX, y);
      }
      curX += widths[idx] + spacingPx;
    });
  }

  function renderBlueprint() {
    const w = canvas.width;
    const h = canvas.height;
    const rulerSize = 26;
    const geom = computeGeometryMm();

    // Update dimension pill & hidden form fields
    const dimBadge = document.getElementById('cuttleDimReadout');
    if (dimBadge) dimBadge.textContent = `↔ ${geom.totalW} mm   ↕ ${geom.totalH} mm`;
    const wInput = document.getElementById('editWidthNum');
    const hInput = document.getElementById('editHeightNum');
    const wHidden = document.getElementById('editedWidthMmInput');
    const hHidden = document.getElementById('editedHeightMmInput');
    if (wInput) wInput.value = geom.totalW;
    if (hInput) hInput.value = geom.totalH;
    if (wHidden) wHidden.value = geom.totalW;
    if (hHidden) hHidden.value = geom.totalH;

    // White CAD Blueprint Ground
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    const drawW = w - rulerSize;
    const drawH = h - rulerSize;
    const pxPerMm = Math.min((drawW * 0.78) / geom.totalW, (drawH * 0.62) / geom.totalH, 5.2);
    const originX = rulerSize + drawW / 2;
    const originY = rulerSize + drawH / 2;

    // Grid lines every 5mm and major 10mm
    ctx.save();
    ctx.beginPath();
    ctx.rect(rulerSize, rulerSize, drawW, drawH);
    ctx.clip();

    const step5 = 5 * pxPerMm;
    for (let x = originX % step5; x < w; x += step5) {
      const isMajor = Math.abs((x - originX) % (10 * pxPerMm)) < 0.5;
      ctx.strokeStyle = isMajor ? '#cbd5e1' : '#e2e8f0';
      ctx.lineWidth = isMajor ? 1 : 0.6;
      ctx.beginPath();
      ctx.moveTo(x, rulerSize);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = originY % step5; y < h; y += step5) {
      const isMajor = Math.abs((y - originY) % (10 * pxPerMm)) < 0.5;
      ctx.strokeStyle = isMajor ? '#cbd5e1' : '#e2e8f0';
      ctx.lineWidth = isMajor ? 1 : 0.6;
      ctx.beginPath();
      ctx.moveTo(rulerSize, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Center Origin Axes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(originX, rulerSize);
    ctx.lineTo(originX, h);
    ctx.moveTo(rulerSize, originY);
    ctx.lineTo(w, originY);
    ctx.stroke();

    // Draw Keychain Contour (Cut Outline = Black/Red vector stroke)
    const cx = originX + geom.centerXOffset * pxPerMm;
    const cy = originY + geom.centerYOffset * pxPerMm;
    const bodyW = (geom.textWmm + params.outlineMm * 2) * pxPerMm;
    const bodyH = Math.min(30, geom.textHmm + params.outlineMm * 2) * pxPerMm;
    const cornerR = Math.min(bodyH / 2, (params.outlineMm + 2) * pxPerMm);

    const holeX = cx + geom.holeDistX * pxPerMm;
    const holeY = cy + geom.holeDistY * pxPerMm;
    const bossR = geom.holeBossOuterR * pxPerMm;
    const innerHoleR = geom.holeR * pxPerMm;

    // Solid white acrylic interior fill to unite body + hole boss cleanly
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;

    // Draw unified outer cut boundary (rounded rect + hole boss)
    ctx.beginPath();
    ctx.roundRect(cx - bodyW / 2, cy - bodyH / 2, bodyW, bodyH, cornerR);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(holeX, holeY, bossR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Re-fill interior white so inner seam disappears (Cuttle union look)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cx - bodyW / 2 + 1.2, cy - bodyH / 2 + 1.2, bodyW - 2.4, bodyH - 2.4, Math.max(1, cornerR - 1));
    ctx.fill();
    ctx.beginPath();
    ctx.arc(holeX, holeY, Math.max(1, bossR - 1.2), 0, Math.PI * 2);
    ctx.fill();

    // Punch Keyring Hole (Cut Outline)
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(holeX, holeY, innerHoleR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Draw Engrave / Cut-Through Text (Cuttle Purple Engrave Fill or Cut Stencil)
    const fontPx = (params.sizePt / 72) * 14 * pxPerMm;
    const spacingPx = (params.letterSpacingPct / 100) * fontPx * 0.6;
    ctx.font = `800 ${fontPx}px "${params.font}", sans-serif`;
    if (isCutMode) {
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.8;
      drawTextWithSpacing(ctx, geom.str, cx, cy, fontPx, spacingPx);
      // Red cut-through stroke
      let curX = cx - (Array.from(geom.str).reduce((a, c) => a + ctx.measureText(c).width, 0) + Math.max(0, geom.str.length - 1) * spacingPx) / 2;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (const ch of geom.str) {
        ctx.strokeText(ch, curX, cy);
        curX += ctx.measureText(ch).width + spacingPx;
      }
    } else {
      ctx.fillStyle = '#7c3aed';
      ctx.strokeStyle = '#7c3aed';
      drawTextWithSpacing(ctx, geom.str, cx, cy, fontPx, spacingPx);
    }

    ctx.restore();

    // Top & Left Millimeter Rulers
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, w, rulerSize);
    ctx.fillRect(0, 0, rulerSize, h);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, rulerSize);
    ctx.lineTo(w, rulerSize);
    ctx.moveTo(rulerSize, 0);
    ctx.lineTo(rulerSize, h);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = '600 10px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let mm = -100; mm <= 100; mm += 20) {
      const rx = originX + mm * pxPerMm;
      if (rx > rulerSize + 14 && rx < w - 14) {
        ctx.fillText(`${mm}mm`, rx, 5);
        ctx.beginPath();
        ctx.moveTo(rx, rulerSize - 6);
        ctx.lineTo(rx, rulerSize);
        ctx.stroke();
      }
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let mm = -20; mm <= 20; mm += 10) {
      const ry = originY + mm * pxPerMm;
      if (ry > rulerSize + 10 && ry < h - 10) {
        ctx.fillText(`${mm}`, rulerSize - 5, ry);
      }
    }

    // Sync to 3D Studio
    window.studio3D?.acrylicKeychain?.setCuttleParams?.({
      text: geom.str,
      font: params.font,
      widthMm: geom.totalW,
      heightMm: geom.totalH,
      holeDiameterMm: params.holeDiameterMm,
      holePositionDeg: params.holePositionDeg,
      letterSpacingPct: params.letterSpacingPct,
      thickenPct: params.thickenPct
    });
  }

  function downloadSVG() {
    const geom = computeGeometryMm();
    const pad = 4;
    const svgW = geom.totalW + pad * 2;
    const svgH = geom.totalH + pad * 2;
    const cx = svgW / 2 + geom.centerXOffset;
    const cy = svgH / 2 + geom.centerYOffset;
    const bodyW = geom.textWmm + params.outlineMm * 2;
    const bodyH = Math.min(30, geom.textHmm + params.outlineMm * 2);
    const rx = Math.min(bodyH / 2, params.outlineMm + 2);
    const holeX = cx + geom.holeDistX;
    const holeY = cy + geom.holeDistY;

    const escaped = geom.str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}mm" height="${svgH}mm" viewBox="0 0 ${svgW} ${svgH}">
  <!-- GOODYGUYS Studio Laser-Ready SVG (${geom.totalW}mm x ${geom.totalH}mm) -->
  <g id="cut" fill="none" stroke="#000000" stroke-width="0.2">
    <rect x="${(cx - bodyW / 2).toFixed(2)}" y="${(cy - bodyH / 2).toFixed(2)}" width="${bodyW.toFixed(2)}" height="${bodyH.toFixed(2)}" rx="${rx.toFixed(2)}" />
    <circle cx="${holeX.toFixed(2)}" cy="${holeY.toFixed(2)}" r="${geom.holeBossOuterR.toFixed(2)}" />
    <circle cx="${holeX.toFixed(2)}" cy="${holeY.toFixed(2)}" r="${geom.holeR.toFixed(2)}" />
  </g>
  <g id="${isCutMode ? 'cut-letters' : 'engrave'}">
    <text x="${cx.toFixed(2)}" y="${cy.toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-family="${params.font}, sans-serif" font-weight="800" font-size="${(geom.textHmm * 0.85).toFixed(2)}" letter-spacing="${(params.letterSpacingPct * 0.08).toFixed(2)}" fill="${isCutMode ? 'none' : '#7c3aed'}" stroke="${isCutMode ? '#ef4444' : 'none'}" stroke-width="0.2">${escaped}</text>
  </g>
</svg>`;

    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goodyguys-keychain-${geom.str.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  window.cuttleStudio = {
    setParam(key, val) {
      params[key] = val;
      renderBlueprint();
    },
    insertSymbol(sym) {
      const input = document.getElementById('laserNameInput') || document.getElementById('engraveInput');
      if (input) {
        input.value = (input.value || '') + sym;
        params.text = input.value;
      } else {
        params.text = (params.text || '') + sym;
      }
      renderBlueprint();
    },
    downloadSVG,
    render: renderBlueprint
  };

  renderBlueprint();
})();
