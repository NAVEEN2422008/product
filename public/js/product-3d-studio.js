import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * GOODYGUYS Unified 3D Product Customizer Studio (WebGL / Three.js)
 * Supports all 8 product customizer types with real-time dynamic textures,
 * interactive OrbitControls, and auto-sizing acrylic geometry.
 */
(function initProduct3DStudio() {
  const container = document.getElementById('product3DCanvasWrap');
  if (!container) return;

  const productType = container.getAttribute('data-customizer-type') || 'default';
  const productId = parseInt(container.getAttribute('data-product-id') || '0', 10);
  const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    console.warn('[3D Studio] WebGL unavailable:', err.message);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || 480, container.clientHeight || 360);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.replaceChildren();
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(
    36,
    (container.clientWidth || 480) / (container.clientHeight || 360),
    0.1,
    100
  );
  camera.position.set(0, 0.45, 4.4);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 2.1;
  controls.maxDistance = 7.2;
  controls.maxPolarAngle = Math.PI * 0.72;
  controls.minPolarAngle = Math.PI * 0.18;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 2.4;

  // Studio Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
  keyLight.position.set(3.2, 5.0, 4.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  const rimLight = new THREE.DirectionalLight(0xff4d6d, 0.7);
  rimLight.position.set(-4.0, 2.5, -3.5);
  const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
  fillLight.position.set(-3.0, 1.5, 3.0);
  scene.add(ambientLight, keyLight, rimLight, fillLight);

  // Subtle Studio Floor Shadow Disc
  const shadowFloor = new THREE.Mesh(
    new THREE.CircleGeometry(2.2, 48),
    new THREE.ShadowMaterial({ opacity: 0.28 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.y = -1.18;
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);

  const productRoot = new THREE.Group();
  scene.add(productRoot);

  // Smooth camera transition target
  let cameraTargetPos = null;
  function flyCameraTo(x, y, z) {
    cameraTargetPos = new THREE.Vector3(x, y, z);
  }

  // Helper: Rounded Rectangle Shape
  function createRoundedRectShape(w, h, r) {
    const shape = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    const radius = Math.min(r, w / 2, h / 2);
    shape.moveTo(x + radius, y);
    shape.lineTo(x + w - radius, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + radius);
    shape.lineTo(x + w, y + h - radius);
    shape.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    shape.lineTo(x + radius, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - radius);
    shape.lineTo(x, y + radius);
    shape.quadraticCurveTo(x, y, x + radius, y);
    return shape;
  }

  function createHeartShape(size) {
    const s = new THREE.Shape();
    const k = size / 2.2;
    s.moveTo(0, -k * 0.9);
    s.bezierCurveTo(k * 1.1, -k * 0.2, k * 1.15, k * 0.85, 0, k * 0.45);
    s.bezierCurveTo(-k * 1.15, k * 0.85, -k * 1.1, -k * 0.2, 0, -k * 0.9);
    return s;
  }

  // Helper: Measure text for auto-sizing acrylic
  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  function measureTextAspect(text, fontFamily) {
    const clean = (text || 'ARJUN').trim() || 'ARJUN';
    measureCtx.font = `800 64px "${fontFamily || 'Space Grotesk'}", sans-serif`;
    const metrics = measureCtx.measureText(clean);
    const pxWidth = Math.max(metrics.width, 90);
    return { clean, pxWidth };
  }

  function updateAutoSizeReadout(mmW, mmH) {
    const badge = document.getElementById('acrylicAutoSizeBadge');
    if (badge) {
      badge.textContent = `${Math.round(mmW)}mm × ${Math.round(mmH)}mm (Auto-Sized)`;
    }
  }

  // Optical Acrylic PBR Material
  const acrylicMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xeef6ff,
    metalness: 0.02,
    roughness: 0.06,
    transmission: 0.86,
    transparent: true,
    opacity: 0.95,
    ior: 1.49,
    thickness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05
  });

  const steelMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8dee9,
    metalness: 0.92,
    roughness: 0.2
  });

  const woodMaterial = new THREE.MeshStandardMaterial({
    color: 0x8d5524,
    roughness: 0.65,
    metalness: 0.05
  });

  // Shared state for active product updates
  const state = {
    text: '',
    textBack: '',
    font: productType === 'acrylic-cut' || productId === 10 ? 'Space Grotesk' : 'Dancing Script',
    colorName: 'Pure White',
    shapeName: '',
    lampMode: 'warm',
    lampOn: true,
    mugSides: 1,
    artworkScale: 1,
    artworkRotation: 0,
    offsetX: 0,
    offsetY: 0,
    manualWidthMm: null,
    manualHeightMm: null,
    activeTool: 'orbit',
    brushColor: '#FF1E42',
    brushSize: 12,
    images: { front: null, back: null, left: null, center: null, right: null }
  };

  // Paint Layer Canvas (MS Paint / Blender Texture Paint style, composited onto 3D textures)
  const paintCanvas = document.createElement('canvas');
  paintCanvas.width = 512;
  paintCanvas.height = 512;
  const paintCtx = paintCanvas.getContext('2d');
  const paintUndoStack = [];

  function savePaintSnapshot() {
    try {
      if (paintUndoStack.length >= 20) paintUndoStack.shift();
      paintUndoStack.push(paintCtx.getImageData(0, 0, paintCanvas.width, paintCanvas.height));
    } catch (_) {}
  }

  function compositePaintLayer(targetCtx, w, h) {
    targetCtx.drawImage(paintCanvas, 0, 0, w, h);
  }

  function updateTransformHud() {
    const hud = document.getElementById('studioTransformHud');
    if (!hud) return;
    const toolNames = {
      orbit: 'Orbit (V)',
      move: 'Grab/Move (G)',
      scale: 'Scale (S)',
      rotate: 'Rotate (R)',
      dimensions: 'Resize Box (D)',
      brush: 'Paint Brush (B)',
      eraser: 'Eraser (E)'
    };
    const wMm = document.getElementById('editedWidthMmInput')?.value || '--';
    const hMm = document.getElementById('editedHeightMmInput')?.value || '--';
    hud.textContent = `${toolNames[state.activeTool] || state.activeTool} • ${Math.round(state.artworkScale * 100)}% • ${Math.round(state.artworkRotation)}° • ${wMm}×${hMm}mm`;
  }

  function syncEditInputs(wMm, hMm) {
    const badge = document.getElementById('acrylicAutoSizeBadge');
    if (badge) badge.textContent = `${Math.round(wMm)}mm × ${Math.round(hMm)}mm`;
    const wRange = document.getElementById('editWidthRange');
    const wNum = document.getElementById('editWidthNum');
    const hRange = document.getElementById('editHeightRange');
    const hNum = document.getElementById('editHeightNum');
    const wHidden = document.getElementById('editedWidthMmInput');
    const hHidden = document.getElementById('editedHeightMmInput');
    if (wRange && !state.manualWidthMm) wRange.value = Math.round(wMm);
    if (wNum && !state.manualWidthMm) wNum.value = Math.round(wMm);
    if (hRange && !state.manualHeightMm) hRange.value = Math.round(hMm);
    if (hNum && !state.manualHeightMm) hNum.value = Math.round(hMm);
    if (wHidden) wHidden.value = Math.round(wMm);
    if (hHidden) hHidden.value = Math.round(hMm);
  }

  function loadImgObj(dataUrl, cb) {
    if (!dataUrl) return cb(null);
    const img = new Image();
    img.onload = () => cb(img);
    img.src = dataUrl;
  }

  // =========================================================================
  // 1. 3D CERAMIC MUG (LatheGeometry + Handle + Inner Rim Color + Dynamic Wrap)
  // =========================================================================
  let mugApi = null;
  if (productType === 'mug') {
    const MUG_COLORS = {
      'Pure White': 0xf8fafc,
      'Inner Light Pink': 0xf9a8d4,
      'Inner Sky Blue': 0x7dd3fc,
      'Inner Yellow': 0xfde047
    };

    const outerMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.02,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08
    });
    const innerMat = new THREE.MeshPhysicalMaterial({
      color: MUG_COLORS['Pure White'],
      roughness: 0.16,
      clearcoat: 0.85
    });

    // Outer cylinder sleeve for artwork wrap
    const wrapCanvas = document.createElement('canvas');
    wrapCanvas.width = 1024;
    wrapCanvas.height = 512;
    const wrapCtx = wrapCanvas.getContext('2d');
    const wrapTex = new THREE.CanvasTexture(wrapCanvas);
    wrapTex.colorSpace = THREE.SRGBColorSpace;
    wrapTex.anisotropy = 4;

    const wrapMat = new THREE.MeshPhysicalMaterial({
      map: wrapTex,
      roughness: 0.15,
      clearcoat: 0.85,
      transparent: true
    });

    // Outer body (Lathe)
    const outerPoints = [
      new THREE.Vector2(0.0, -0.82),
      new THREE.Vector2(0.68, -0.82),
      new THREE.Vector2(0.74, -0.75),
      new THREE.Vector2(0.75, 0.78),
      new THREE.Vector2(0.72, 0.82),
      new THREE.Vector2(0.66, 0.82)
    ];
    const outerMug = new THREE.Mesh(new THREE.LatheGeometry(outerPoints, 64), outerMat);
    outerMug.castShadow = true;

    // Inner hollow cavity + colored rim
    const innerPoints = [
      new THREE.Vector2(0.66, 0.82),
      new THREE.Vector2(0.64, 0.78),
      new THREE.Vector2(0.63, -0.70),
      new THREE.Vector2(0.0, -0.70)
    ];
    const innerMug = new THREE.Mesh(new THREE.LatheGeometry(innerPoints, 64), innerMat);

    // Artwork wrap cylinder (open-ended, facing camera at z+)
    const wrapGeo = new THREE.CylinderGeometry(0.756, 0.754, 1.38, 64, 1, true);
    const wrapMesh = new THREE.Mesh(wrapGeo, wrapMat);
    wrapMesh.position.y = 0.02;
    wrapMesh.rotation.y = -Math.PI / 2;

    // Curved Ceramic Handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.72, 0.48, 0),
      new THREE.Vector3(1.18, 0.45, 0),
      new THREE.Vector3(1.24, 0.0, 0),
      new THREE.Vector3(1.16, -0.45, 0),
      new THREE.Vector3(0.72, -0.50, 0)
    ]);
    const handleMesh = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 36, 0.085, 20, false), innerMat);
    handleMesh.castShadow = true;

    productRoot.add(outerMug, innerMug, wrapMesh, handleMesh);
    shadowFloor.position.y = -0.86;
    camera.position.set(0.2, 0.55, 3.8);

    function redrawMugTexture() {
      wrapCtx.clearRect(0, 0, wrapCanvas.width, wrapCanvas.height);
      wrapCtx.fillStyle = '#ffffff';
      wrapCtx.fillRect(0, 0, wrapCanvas.width, wrapCanvas.height);

      // Draw Center / Left / Right slots across the 1024x512 panoramic canvas
      // Note: cylinder UV 0.5 faces +Z (front), 0.25 faces -X (left), 0.75 faces +X (right)
      const drawSlot = (img, cx, cy, maxW, maxH) => {
        if (!img) return;
        const ratio = Math.min(maxW / img.width, maxH / img.height) * state.artworkScale;
        const w = img.width * ratio;
        const h = img.height * ratio;
        wrapCtx.drawImage(img, cx + (state.offsetX * 2.5) - w / 2, cy + (state.offsetY * 2.5) - h / 2, w, h);
      };

      if (state.images.center) {
        drawSlot(state.images.center, 512, 235, 300, 300);
      }
      if (state.images.left) {
        drawSlot(state.images.left, 220, 250, 240, 280);
      }
      if (state.images.right) {
        drawSlot(state.images.right, 804, 250, 240, 280);
      }

      if (!state.images.center && !state.text.trim()) {
        wrapCtx.fillStyle = 'rgba(100, 116, 139, 0.28)';
        wrapCtx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
        wrapCtx.lineWidth = 3;
        wrapCtx.setLineDash([10, 8]);
        wrapCtx.strokeRect(362, 116, 300, 280);
        wrapCtx.setLineDash([]);
        wrapCtx.font = '700 24px "Space Grotesk", sans-serif';
        wrapCtx.textAlign = 'center';
        wrapCtx.fillStyle = '#64748b';
        wrapCtx.fillText('YOUR DESIGN HERE', 512, 256);
      }

      if (state.text.trim()) {
        wrapCtx.textAlign = 'center';
        wrapCtx.fillStyle = '#111827';
        wrapCtx.font = `800 ${Math.round(34 * state.artworkScale)}px "Space Grotesk", sans-serif`;
        const textY = (state.images.center ? 430 : 265) + (state.offsetY * 2.5);
        wrapCtx.fillText(state.text.trim().slice(0, 32), 512 + (state.offsetX * 2.5), textY);
      }

      compositePaintLayer(wrapCtx, wrapCanvas.width, wrapCanvas.height);
      wrapTex.needsUpdate = true;
    }

    redrawMugTexture();

    mugApi = {
      setView(dir) {
        controls.autoRotate = false;
        if (dir === 'left') flyCameraTo(-2.6, 0.55, 2.7);
        else if (dir === 'right') flyCameraTo(2.6, 0.55, 2.7);
        else flyCameraTo(0.2, 0.55, 3.8);
      },
      setStyle(name) {
        innerMat.color.setHex(MUG_COLORS[name] || MUG_COLORS['Pure White']);
      },
      setText(val) {
        state.text = val || '';
        redrawMugTexture();
      },
      setImage(slot, dataUrl) {
        loadImgObj(dataUrl, (img) => {
          state.images[slot] = img;
          redrawMugTexture();
        });
      }
    };
  }

  // =========================================================================
  // 2. 3D CREW-NECK T-SHIRT
  // =========================================================================
  let tshirtApi = null;
  if (productType === 'tshirt') {
    const SHIRT_HEX = {
      'Pure White': 0xf8fafc,
      'Off-White / Cream': 0xfef3c7,
      'Sky Blue': 0xbae6fd,
      'Pastel Yellow': 0xfef08a,
      'Light Lavender': 0xe9d5ff,
      'Baby Pink': 0xfbcfe8
    };

    const fabricMat = new THREE.MeshStandardMaterial({
      color: SHIRT_HEX['Pure White'],
      roughness: 0.88,
      metalness: 0.02
    });

    // Sculpted T-Shirt Silhouette Extrude
    const shirtShape = new THREE.Shape();
    shirtShape.moveTo(-0.72, -1.15);
    shirtShape.lineTo(0.72, -1.15);
    shirtShape.lineTo(0.74, 0.25);
    shirtShape.lineTo(1.22, 0.08);
    shirtShape.lineTo(1.38, 0.58);
    shirtShape.lineTo(0.78, 0.96);
    shirtShape.lineTo(0.32, 1.08);
    shirtShape.quadraticCurveTo(0, 0.88, -0.32, 1.08);
    shirtShape.lineTo(-0.78, 0.96);
    shirtShape.lineTo(-1.38, 0.58);
    shirtShape.lineTo(-1.22, 0.08);
    shirtShape.lineTo(-0.74, 0.25);
    shirtShape.closePath();

    const shirtGeo = new THREE.ExtrudeGeometry(shirtShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
      bevelSegments: 5
    });
    shirtGeo.center();
    const shirtMesh = new THREE.Mesh(shirtGeo, fabricMat);
    shirtMesh.castShadow = true;

    const makePrintPlane = (zPos, rotY) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true })
      );
      plane.position.set(0, 0.06, zPos);
      plane.rotation.y = rotY;
      return { plane, c, ctx, tex };
    };

    const frontPrint = makePrintPlane(0.245, 0);
    const backPrint = makePrintPlane(-0.245, Math.PI);
    productRoot.add(shirtMesh, frontPrint.plane, backPrint.plane);
    shadowFloor.position.y = -1.25;
    camera.position.set(0, 0.2, 4.1);

    function drawShirtSide(target, img, text, label) {
      const { ctx, c, tex } = target;
      ctx.clearRect(0, 0, c.width, c.height);
      if (img) {
        const maxS = (text.trim() ? 330 : 420) * state.artworkScale;
        const ratio = Math.min(maxS / img.width, maxS / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        ctx.drawImage(img, 256 + (state.offsetX * 2.5) - w / 2, (text.trim() ? 200 : 256) + (state.offsetY * 2.5) - h / 2, w, h);
      }
      if (text.trim()) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#111827';
        ctx.font = `900 ${Math.round(42 * state.artworkScale)}px "Space Grotesk", sans-serif`;
        ctx.fillText(text.trim().toUpperCase().slice(0, 22), 256 + (state.offsetX * 2.5), (img ? 430 : 256) + (state.offsetY * 2.5));
      }
      if (!img && !text.trim()) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.strokeRect(46, 46, 420, 420);
        ctx.setLineDash([]);
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.font = '800 24px "Space Grotesk", sans-serif';
        ctx.fillText(label, 256, 256);
      }
      compositePaintLayer(ctx, c.width, c.height);
      tex.needsUpdate = true;
    }

    drawShirtSide(frontPrint, null, '', 'FRONT PRINT AREA');
    drawShirtSide(backPrint, null, '', 'BACK PRINT AREA');

    tshirtApi = {
      setSide(side) {
        controls.autoRotate = false;
        if (side === 'back') flyCameraTo(0, 0.2, -4.1);
        else flyCameraTo(0, 0.2, 4.1);
      },
      setColor(name) {
        fabricMat.color.setHex(SHIRT_HEX[name] || SHIRT_HEX['Pure White']);
      },
      setFrontText(val) {
        state.text = val || '';
        drawShirtSide(frontPrint, state.images.front, state.text, 'FRONT PRINT AREA');
      },
      setBackText(val) {
        state.textBack = val || '';
        drawShirtSide(backPrint, state.images.back, state.textBack, 'BACK PRINT AREA');
      },
      setImage(side, dataUrl) {
        loadImgObj(dataUrl, (img) => {
          state.images[side] = img;
          if (side === 'back') drawShirtSide(backPrint, img, state.textBack, 'BACK PRINT AREA');
          else drawShirtSide(frontPrint, img, state.text, 'FRONT PRINT AREA');
        });
      }
    };
  }

  // =========================================================================
  // 3. AUTO-SIZING 3D ACRYLIC KEYCHAINS (/products/4, /products/5, /products/10)
  // =========================================================================
  let acrylicKeychainApi = null;
  if (productType === 'acrylic-cut' || productType === 'name-engraved-keychain' || productType === 'acrylic-engrave') {
    const isCut = productType === 'acrylic-cut';
    const isBar = productId === 10;
    const defaultText = isCut ? 'ARJUN' : isBar ? 'GOODYGUYS' : 'Alex';
    state.text = defaultText;

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 1024;
    labelCanvas.height = 320;
    const labelCtx = labelCanvas.getContext('2d');
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true });

    let slabMesh = null;
    let frontLabel = null;
    let backLabel = null;

    shadowFloor.position.y = -0.95;
    camera.position.set(0.35, 0.35, 3.8);

    function rebuildAutoSizedAcrylic() {
      const { clean, pxWidth } = measureTextAspect(isCut ? state.text.toUpperCase() : state.text, state.font);
      // Keychain physical limits: Max Width = 200mm, Max Height = 30mm (1 world unit = 40mm)
      const autoWidthMm = Math.min(200, Math.max(52, Math.round((pxWidth / 190) * 40 + 30)));
      const defaultHeightMm = isBar ? 20 : 28;
      const widthMm = state.manualWidthMm !== null ? Math.min(200, Math.max(40, state.manualWidthMm)) : autoWidthMm;
      const heightMm = state.manualHeightMm !== null ? Math.min(30, Math.max(15, state.manualHeightMm)) : defaultHeightMm;

      const worldWidth = widthMm / 40;
      const worldHeight = heightMm / 40;
      const radius = productType === 'name-engraved-keychain' && !isBar ? worldHeight * 0.42 : 0.1;

      syncEditInputs(widthMm, heightMm);
      if (worldWidth > 3.2 && !cameraTargetPos) {
        camera.position.z = Math.max(3.8, worldWidth * 1.15);
      }

      if (slabMesh) {
        productRoot.remove(slabMesh, frontLabel, backLabel);
        slabMesh.geometry.dispose();
        frontLabel.geometry.dispose();
        backLabel.geometry.dispose();
      }

      const slabShape = createRoundedRectShape(worldWidth, worldHeight, radius);
      const holeR = Math.min(0.12, Math.max(0.035, ((state.holeDiameterMm || 4.5) / 2) / 40));
      const holeAngle = ((state.holePositionDeg ?? 180) * Math.PI) / 180;
      const hx = (worldWidth / 2 - 0.16) * Math.cos(holeAngle);
      const hy = (worldHeight / 2 - 0.14) * Math.sin(holeAngle);
      const holePath = new THREE.Path();
      holePath.absarc(hx, hy, holeR, 0, Math.PI * 2, true);
      slabShape.holes.push(holePath);

      const extrudeGeo = new THREE.ExtrudeGeometry(slabShape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.018,
        bevelSegments: 4
      });
      extrudeGeo.center();

      slabMesh = new THREE.Mesh(extrudeGeo, acrylicMaterial);
      slabMesh.castShadow = true;

      // Draw crisp cut-through or frosted engraved lettering onto front/back planes
      labelCtx.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
      labelCtx.textAlign = 'center';
      labelCtx.textBaseline = 'middle';
      const displayStr = isCut ? clean.toUpperCase() : clean;
      let fontSize = Math.round(140 * state.artworkScale);
      labelCtx.font = `800 ${fontSize}px "${state.font}", sans-serif`;
      while (labelCtx.measureText(displayStr).width > 820 && fontSize > 42) {
        fontSize -= 6;
        labelCtx.font = `800 ${fontSize}px "${state.font}", sans-serif`;
      }

      const textCenterX = 540 + (state.offsetX * 4);
      const textCenterY = 162 + (state.offsetY * 2.5);

      if (isCut) {
        labelCtx.lineWidth = 8;
        labelCtx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        labelCtx.strokeText(displayStr, textCenterX, textCenterY);
        labelCtx.fillStyle = 'rgba(11, 13, 20, 0.82)';
        labelCtx.fillText(displayStr, textCenterX, textCenterY);
      } else {
        labelCtx.shadowColor = 'rgba(255, 255, 255, 0.65)';
        labelCtx.shadowBlur = 12;
        labelCtx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        labelCtx.fillText(displayStr, textCenterX, textCenterY);
        labelCtx.shadowBlur = 0;
      }
      compositePaintLayer(labelCtx, labelCanvas.width, labelCanvas.height);
      labelTex.needsUpdate = true;

      const planeGeo = new THREE.PlaneGeometry(worldWidth * 0.84, worldHeight * 0.78);
      frontLabel = new THREE.Mesh(planeGeo, labelMat);
      frontLabel.position.set(0.08, 0, 0.085);
      backLabel = new THREE.Mesh(planeGeo, labelMat);
      backLabel.position.set(0.08, 0, -0.085);
      backLabel.rotation.y = Math.PI;

      productRoot.add(slabMesh, frontLabel, backLabel);
    }

    rebuildAutoSizedAcrylic();

    acrylicKeychainApi = {
      setText(val) {
        state.text = val && val.trim() ? val : defaultText;
        rebuildAutoSizedAcrylic();
      },
      setFont(font) {
        state.font = font || 'Space Grotesk';
        rebuildAutoSizedAcrylic();
      },
      setCuttleParams(p) {
        if (!p) return;
        if (p.text !== undefined) state.text = p.text;
        if (p.font !== undefined) state.font = p.font;
        if (p.widthMm !== undefined) state.manualWidthMm = p.widthMm;
        if (p.heightMm !== undefined) state.manualHeightMm = p.heightMm;
        if (p.holeDiameterMm !== undefined) state.holeDiameterMm = p.holeDiameterMm;
        if (p.holePositionDeg !== undefined) state.holePositionDeg = p.holePositionDeg;
        rebuildAutoSizedAcrylic();
      },
      refresh: rebuildAutoSizedAcrylic
    };
  }

  // =========================================================================
  // 4. 3D IMAGE ENGRAVED KEYCHAIN (/products/6)
  // =========================================================================
  let imageKeychainApi = null;
  if (productType === 'image-engraved-keychain') {
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 512;
    texCanvas.height = 512;
    const texCtx = texCanvas.getContext('2d');
    const tex = new THREE.CanvasTexture(texCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const texMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });

    let plateMesh = null;
    let frontPlane = null;
    let backPlane = null;
    state.shapeName = 'heart';

    function redrawImageKeychainTex() {
      texCtx.clearRect(0, 0, 512, 512);
      if (state.images.front) {
        const img = state.images.front;
        const maxS = (state.text.trim() ? 300 : 350) * state.artworkScale;
        const r = Math.min(maxS / img.width, maxS / img.height);
        const w = img.width * r;
        const h = img.height * r;
        const cx = 256 + (state.offsetX * 2.5);
        const cy = (state.text.trim() ? 225 : 265) + (state.offsetY * 2.5);
        texCtx.save();
        texCtx.filter = 'grayscale(100%) contrast(1.3) brightness(1.15)';
        texCtx.globalAlpha = 0.88;
        texCtx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
        texCtx.restore();
      } else {
        texCtx.textAlign = 'center';
        texCtx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        texCtx.font = '800 26px "Space Grotesk", sans-serif';
        texCtx.fillText('PHOTO LASER ETCH', 256, 255);
        texCtx.font = '600 18px "Inter", sans-serif';
        texCtx.fillStyle = 'rgba(203, 213, 225, 0.75)';
        texCtx.fillText('Upload photo to preview', 256, 292);
      }

      if (state.text.trim()) {
        texCtx.textAlign = 'center';
        texCtx.fillStyle = '#ffffff';
        texCtx.font = `800 ${Math.round(32 * state.artworkScale)}px "Space Grotesk", sans-serif`;
        texCtx.fillText(state.text.trim().slice(0, 20), 256 + (state.offsetX * 2), 430 + (state.offsetY * 2));
      }
      compositePaintLayer(texCtx, texCanvas.width, texCanvas.height);
      tex.needsUpdate = true;
    }

    function rebuildPhotoKeychainShape(shapeType) {
      if (plateMesh) {
        productRoot.remove(plateMesh, frontPlane, backPlane);
        plateMesh.geometry.dispose();
        frontPlane.geometry.dispose();
        backPlane.geometry.dispose();
      }

      let shape;
      let holeY = 0.62;
      if (shapeType === 'circle') {
        shape = new THREE.Shape();
        shape.absarc(0, 0, 0.86, 0, Math.PI * 2, false);
        holeY = 0.68;
      } else if (shapeType === 'square') {
        shape = createRoundedRectShape(1.58, 1.58, 0.14);
        holeY = 0.62;
      } else if (shapeType === 'rectangle') {
        shape = createRoundedRectShape(1.88, 1.32, 0.1);
        holeY = 0.5;
      } else if (shapeType === 'rounded') {
        shape = createRoundedRectShape(1.92, 1.16, 0.56);
        holeY = 0.42;
      } else {
        shape = createHeartShape(1.85);
        holeY = 0.34;
      }

      // Top mounting hole for keychain ring
      const holePath = new THREE.Path();
      holePath.absarc(0, holeY, 0.065, 0, Math.PI * 2, true);
      shape.holes.push(holePath);

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.13,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 4
      });
      geo.center();
      plateMesh = new THREE.Mesh(geo, acrylicMaterial);
      plateMesh.castShadow = true;

      if (state.manualWidthMm !== null && state.manualHeightMm !== null) {
        const sx = Math.min(200, Math.max(40, state.manualWidthMm)) / 90;
        const sy = Math.min(30, Math.max(15, state.manualHeightMm)) / 30;
        plateMesh.scale.set(sx, sy, 1);
      }

      const pGeo = new THREE.PlaneGeometry(1.2, 1.2);
      frontPlane = new THREE.Mesh(pGeo, texMat);
      frontPlane.position.z = 0.095;
      backPlane = new THREE.Mesh(pGeo, texMat);
      backPlane.position.z = -0.095;
      backPlane.rotation.y = Math.PI;
      productRoot.add(plateMesh, frontPlane, backPlane);
    }

    redrawImageKeychainTex();
    rebuildPhotoKeychainShape('heart');
    shadowFloor.position.y = -1.1;
    camera.position.set(0.25, 0.35, 3.8);

    imageKeychainApi = {
      setShape(shapeName) {
        const lower = (shapeName || '').toLowerCase();
        const key = lower.includes('circle') ? 'circle'
          : lower.includes('square') ? 'square'
          : lower.includes('rounded') ? 'rounded'
          : lower.includes('rectangle') ? 'rectangle'
          : 'heart';
        state.shapeName = key;
        rebuildPhotoKeychainShape(key);
      },
      setText(val) {
        state.text = val || '';
        redrawImageKeychainTex();
      },
      setImage(dataUrl) {
        loadImgObj(dataUrl, (img) => {
          state.images.front = img;
          redrawImageKeychainTex();
        });
      }
    };
  }

  // =========================================================================
  // 5. 3D MOUSEPAD (/products/2)
  // =========================================================================
  let mousepadApi = null;
  if (productType === 'mousepad') {
    const padCanvas = document.createElement('canvas');
    padCanvas.width = 1024;
    padCanvas.height = 820;
    const padCtx = padCanvas.getContext('2d');
    const padTex = new THREE.CanvasTexture(padCanvas);
    padTex.colorSpace = THREE.SRGBColorSpace;

    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x18181f, roughness: 0.85 });
    const topMat = new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.65 });
    let padBase = null;
    let padTop = null;

    function drawPadTex() {
      padCtx.fillStyle = '#181822';
      padCtx.fillRect(0, 0, padCanvas.width, padCanvas.height);
      if (state.images.front) {
        const img = state.images.front;
        const r = Math.max(padCanvas.width / img.width, padCanvas.height / img.height);
        const w = img.width * r;
        const h = img.height * r;
        padCtx.drawImage(img, (padCanvas.width - w) / 2, (padCanvas.height - h) / 2, w, h);
      } else {
        padCtx.strokeStyle = 'rgba(255, 30, 66, 0.45)';
        padCtx.lineWidth = 10;
        padCtx.strokeRect(24, 24, padCanvas.width - 48, padCanvas.height - 48);
        padCtx.textAlign = 'center';
        padCtx.fillStyle = '#e2e8f0';
        padCtx.font = '800 44px "Space Grotesk", sans-serif';
        padCtx.fillText('FULL-BLEED DESK MAT', 512, 390);
        padCtx.fillStyle = '#94a3b8';
        padCtx.font = '600 26px "Inter", sans-serif';
        padCtx.fillText('Upload artwork to preview surface', 512, 445);
      }
      compositePaintLayer(padCtx, padCanvas.width, padCanvas.height);
      padTex.needsUpdate = true;
    }

    function buildPad(isRound) {
      if (padBase) {
        productRoot.remove(padBase, padTop);
        padBase.geometry.dispose();
        padTop.geometry.dispose();
      }
      if (isRound) {
        padBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.08, 64), rubberMat);
        padTop = new THREE.Mesh(new THREE.CircleGeometry(1.12, 64), topMat);
        padTop.rotation.x = -Math.PI / 2;
        padTop.position.y = 0.042;
      } else {
        const shape = createRoundedRectShape(2.4, 1.95, 0.14);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 });
        geo.center();
        geo.rotateX(-Math.PI / 2);
        padBase = new THREE.Mesh(geo, rubberMat);
        padTop = new THREE.Mesh(new THREE.PlaneGeometry(2.32, 1.88), topMat);
        padTop.rotation.x = -Math.PI / 2;
        padTop.position.y = 0.052;
      }
      padBase.castShadow = true;
      productRoot.add(padBase, padTop);
    }

    drawPadTex();
    buildPad(false);
    shadowFloor.position.y = -0.25;
    camera.position.set(0, 2.3, 3.1);

    mousepadApi = {
      setShape(shapeName) {
        buildPad((shapeName || '').toLowerCase().includes('round'));
      },
      setImage(dataUrl) {
        loadImgObj(dataUrl, (img) => {
          state.images.front = img;
          drawPadTex();
        });
      }
    };
  }

  // =========================================================================
  // 6. 3D DESK PLAQUE + WOODEN STAND (/products/8)
  // =========================================================================
  let plaqueApi = null;
  if (productType === 'desk-plaque') {
    const pqCanvas = document.createElement('canvas');
    pqCanvas.width = 512;
    pqCanvas.height = 640;
    const pqCtx = pqCanvas.getContext('2d');
    const pqTex = new THREE.CanvasTexture(pqCanvas);
    pqTex.colorSpace = THREE.SRGBColorSpace;
    const pqMat = new THREE.MeshBasicMaterial({ map: pqTex, transparent: true });

    const standGeo = new THREE.BoxGeometry(1.75, 0.24, 0.48);
    const standMesh = new THREE.Mesh(standGeo, woodMaterial);
    standMesh.position.y = -0.92;
    standMesh.castShadow = true;

    const sheetShape = createRoundedRectShape(1.5, 1.85, 0.08);
    const sheetGeo = new THREE.ExtrudeGeometry(sheetShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 });
    sheetGeo.center();
    const sheetMesh = new THREE.Mesh(sheetGeo, acrylicMaterial);
    sheetMesh.position.y = 0.06;
    sheetMesh.castShadow = true;

    const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.72), pqMat);
    frontFace.position.set(0, 0.06, 0.062);

    productRoot.add(standMesh, sheetMesh, frontFace);
    shadowFloor.position.y = -1.06;
    camera.position.set(0.45, 0.4, 4.0);

    function drawPlaqueTex() {
      pqCtx.clearRect(0, 0, 512, 640);
      if (state.images.front) {
        const img = state.images.front;
        const r = Math.min(400 / img.width, 390 / img.height);
        const w = img.width * r;
        const h = img.height * r;
        pqCtx.save();
        pqCtx.filter = 'grayscale(100%) contrast(1.22) brightness(1.12)';
        pqCtx.drawImage(img, 256 - w / 2, 240 - h / 2, w, h);
        pqCtx.restore();
      } else {
        pqCtx.textAlign = 'center';
        pqCtx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        pqCtx.font = '800 28px "Space Grotesk", sans-serif';
        pqCtx.fillText('PHOTO / SPOTIFY ART', 256, 240);
      }

      const caption = (state.text || 'Starboy • The Weeknd').trim();
      pqCtx.textAlign = 'center';
      pqCtx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      pqCtx.font = '800 30px "Space Grotesk", sans-serif';
      pqCtx.fillText(caption.slice(0, 26), 256, 545);
      compositePaintLayer(pqCtx, pqCanvas.width, pqCanvas.height);
      pqTex.needsUpdate = true;
    }

    drawPlaqueTex();

    plaqueApi = {
      setScale(price) {
        const s = price <= 250 ? 0.84 : price >= 700 ? 1.12 : 1.0;
        productRoot.scale.set(s, s, s);
      },
      setText(val) {
        state.text = val || '';
        drawPlaqueTex();
      },
      setImage(dataUrl) {
        loadImgObj(dataUrl, (img) => {
          state.images.front = img;
          drawPlaqueTex();
        });
      }
    };
  }

  // =========================================================================
  // 7. 3D ILLUSION LED LAMPS (/products/9 & /products/11, auto-sizing for Name Lamp)
  // =========================================================================
  let lampApi = null;
  if (productType === 'engraved-lamp' || productType === 'name-lamp') {
    const isNameLamp = productType === 'name-lamp';
    state.text = isNameLamp ? 'Sanjay' : '';

    const lpCanvas = document.createElement('canvas');
    lpCanvas.width = 768;
    lpCanvas.height = 512;
    const lpCtx = lpCanvas.getContext('2d');
    const lpTex = new THREE.CanvasTexture(lpCanvas);
    lpTex.colorSpace = THREE.SRGBColorSpace;
    const lpMat = new THREE.MeshBasicMaterial({ map: lpTex, transparent: true });

    const baseGeo = new THREE.CylinderGeometry(0.95, 1.02, 0.28, 48);
    const baseMesh = new THREE.Mesh(baseGeo, woodMaterial);
    baseMesh.position.y = -0.92;
    baseMesh.castShadow = true;

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2
    });
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.05, 0.14), ledMat);
    ledStrip.position.y = -0.77;

    const glowLight = new THREE.PointLight(0xfbbf24, 2.2, 5);
    glowLight.position.set(0, -0.45, 0.4);
    scene.add(glowLight);

    let plateMesh = null;
    let frontFace = null;
    let backFace = null;
    productRoot.add(baseMesh, ledStrip);
    shadowFloor.position.y = -1.08;
    camera.position.set(0.35, 0.35, 4.0);

    function rebuildLampPlate() {
      const { clean, pxWidth } = measureTextAspect(state.text || 'Sanjay', state.font);
      const plateW = isNameLamp ? Math.min(2.6, Math.max(1.55, (pxWidth / 220) + 0.65)) : 1.65;
      const plateH = 1.62;
      if (isNameLamp) updateAutoSizeReadout(plateW * 85, plateH * 85);

      if (plateMesh) {
        productRoot.remove(plateMesh, frontFace, backFace);
        plateMesh.geometry.dispose();
        frontFace.geometry.dispose();
        backFace.geometry.dispose();
      }

      const shape = createRoundedRectShape(plateW, plateH, 0.14);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 });
      geo.center();
      plateMesh = new THREE.Mesh(geo, acrylicMaterial);
      plateMesh.position.y = 0.06;

      lpCtx.clearRect(0, 0, lpCanvas.width, lpCanvas.height);
      const glowHex = !state.lampOn ? 'rgba(255,255,255,0.45)' : state.lampMode === 'rgb' ? '#7dd3fc' : '#fde68a';
      const shadowHex = state.lampMode === 'rgb' ? '#a855f7' : '#f59e0b';

      if (isNameLamp) {
        lpCtx.textAlign = 'center';
        lpCtx.textBaseline = 'middle';
        let fs = 140;
        lpCtx.font = `700 ${fs}px "${state.font}", cursive, sans-serif`;
        while (lpCtx.measureText(clean).width > 660 && fs > 48) {
          fs -= 6;
          lpCtx.font = `700 ${fs}px "${state.font}", cursive, sans-serif`;
        }
        lpCtx.shadowColor = state.lampOn ? shadowHex : 'transparent';
        lpCtx.shadowBlur = state.lampOn ? 24 : 0;
        lpCtx.fillStyle = glowHex;
        lpCtx.fillText(clean, 384, 256);
      } else {
        if (state.images.front) {
          const img = state.images.front;
          const maxH = state.text.trim() ? 330 : 410;
          const r = Math.min(540 / img.width, maxH / img.height);
          const w = img.width * r;
          const h = img.height * r;
          lpCtx.save();
          lpCtx.filter = 'grayscale(100%) contrast(1.4) brightness(1.25)';
          lpCtx.shadowColor = state.lampOn ? shadowHex : 'transparent';
          lpCtx.shadowBlur = state.lampOn ? 18 : 0;
          lpCtx.drawImage(img, 384 - w / 2, (state.text.trim() ? 205 : 256) - h / 2, w, h);
          lpCtx.restore();
        } else {
          lpCtx.textAlign = 'center';
          lpCtx.fillStyle = glowHex;
          lpCtx.font = '800 34px "Space Grotesk", sans-serif';
          lpCtx.fillText('LINE-ART LED GLOW', 384, 240);
        }
        if (state.text.trim()) {
          lpCtx.textAlign = 'center';
          lpCtx.fillStyle = glowHex;
          lpCtx.font = '800 36px "Space Grotesk", sans-serif';
          lpCtx.fillText(state.text.trim().slice(0, 24), 384, 445);
        }
      }
      compositePaintLayer(lpCtx, lpCanvas.width, lpCanvas.height);
      lpTex.needsUpdate = true;

      const pGeo = new THREE.PlaneGeometry(plateW * 0.9, plateH * 0.88);
      frontFace = new THREE.Mesh(pGeo, lpMat);
      frontFace.position.set(0, 0.06, 0.058);
      backFace = new THREE.Mesh(pGeo, lpMat);
      backFace.position.set(0, 0.06, -0.058);
      backFace.rotation.y = Math.PI;
      productRoot.add(plateMesh, frontFace, backFace);

      // Update LED color & intensity
      if (!state.lampOn) {
        ledMat.emissiveIntensity = 0;
        glowLight.intensity = 0;
      } else if (state.lampMode === 'rgb') {
        ledMat.color.setHex(0x38bdf8);
        ledMat.emissive.setHex(0xa855f7);
        ledMat.emissiveIntensity = 2.4;
        glowLight.color.setHex(0x38bdf8);
        glowLight.intensity = 2.6;
      } else {
        ledMat.color.setHex(0xfbbf24);
        ledMat.emissive.setHex(0xf59e0b);
        ledMat.emissiveIntensity = 2.2;
        glowLight.color.setHex(0xfbbf24);
        glowLight.intensity = 2.2;
      }
    }

    rebuildLampPlate();

    lampApi = {
      setMode(mode) {
        state.lampMode = mode === 'rgb' ? 'rgb' : 'warm';
        rebuildLampPlate();
      },
      setOn(isOn) {
        state.lampOn = Boolean(isOn);
        rebuildLampPlate();
      },
      setText(val) {
        state.text = val || (isNameLamp ? 'Sanjay' : '');
        rebuildLampPlate();
      },
      setFont(font) {
        state.font = font || 'Dancing Script';
        rebuildLampPlate();
      },
      setImage(dataUrl) {
        loadImgObj(dataUrl, (img) => {
          state.images.front = img;
          rebuildLampPlate();
        });
      }
    };
  }

  function refreshActiveProductTexture() {
    if (acrylicKeychainApi?.refresh) acrylicKeychainApi.refresh();
    if (imageKeychainApi) imageKeychainApi.setText(state.text);
    if (mugApi) mugApi.setText(state.text);
    if (tshirtApi) {
      tshirtApi.setFrontText(state.text);
      tshirtApi.setBackText(state.textBack);
    }
    if (mousepadApi) mousepadApi.setShape(state.shapeName || 'rect');
    if (plaqueApi) plaqueApi.setText(state.text);
    if (lampApi) lampApi.setText(state.text);
  }

  function setStudioTool(tool) {
    state.activeTool = tool || 'orbit';
    controls.enabled = state.activeTool === 'orbit';
    const cursorMap = {
      orbit: 'grab',
      move: 'move',
      scale: 'ns-resize',
      rotate: 'ew-resize',
      dimensions: 'nwse-resize',
      brush: 'crosshair',
      eraser: 'cell'
    };
    container.style.cursor = cursorMap[state.activeTool] || 'grab';

    document.querySelectorAll('.tool-dock-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tool') === state.activeTool);
    });
    const paintSubbar = document.getElementById('studioPaintSubbar');
    if (paintSubbar) {
      paintSubbar.style.display = (state.activeTool === 'brush' || state.activeTool === 'eraser') ? 'flex' : 'none';
    }
    updateTransformHud();
  }

  // Direct Canvas Pointer Interaction (Blender Grab/Scale/Rotate/Resize + MS Paint Brush/Eraser)
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let isDraggingTool = false;
  let lastPointer = { x: 0, y: 0 };
  let lastPaintPt = null;

  function getPaintCoords(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    pointerNdc.set(nx * 2 - 1, -ny * 2 + 1);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(productRoot, true);
    if (hits.length > 0 && hits[0].uv) {
      return {
        x: hits[0].uv.x * paintCanvas.width,
        y: (1 - hits[0].uv.y) * paintCanvas.height
      };
    }
    return {
      x: Math.max(0, Math.min(paintCanvas.width, nx * paintCanvas.width)),
      y: Math.max(0, Math.min(paintCanvas.height, ny * paintCanvas.height))
    };
  }

  function strokePaint(ptA, ptB) {
    paintCtx.save();
    paintCtx.lineCap = 'round';
    paintCtx.lineJoin = 'round';
    paintCtx.lineWidth = state.brushSize;
    if (state.activeTool === 'eraser') {
      paintCtx.globalCompositeOperation = 'destination-out';
      paintCtx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      paintCtx.globalCompositeOperation = 'source-over';
      paintCtx.strokeStyle = state.brushColor;
    }
    paintCtx.beginPath();
    paintCtx.moveTo(ptA.x, ptA.y);
    paintCtx.lineTo(ptB.x, ptB.y);
    paintCtx.stroke();
    paintCtx.restore();
    refreshActiveProductTexture();
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (state.activeTool === 'orbit') return;
    isDraggingTool = true;
    lastPointer = { x: e.clientX, y: e.clientY };
    renderer.domElement.setPointerCapture(e.pointerId);
    if (state.activeTool === 'brush' || state.activeTool === 'eraser') {
      savePaintSnapshot();
      lastPaintPt = getPaintCoords(e);
      strokePaint(lastPaintPt, { x: lastPaintPt.x + 0.1, y: lastPaintPt.y + 0.1 });
    }
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!isDraggingTool || state.activeTool === 'orbit') return;
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    lastPointer = { x: e.clientX, y: e.clientY };

    if (state.activeTool === 'move') {
      state.offsetX = Math.max(-35, Math.min(35, state.offsetX + dx * 0.25));
      state.offsetY = Math.max(-35, Math.min(35, state.offsetY + dy * 0.25));
      refreshActiveProductTexture();
      updateTransformHud();
    } else if (state.activeTool === 'scale') {
      state.artworkScale = Math.max(0.35, Math.min(1.8, state.artworkScale - dy * 0.005));
      const scaleInput = document.getElementById('imageScalePctInput');
      if (scaleInput) scaleInput.value = Math.round(state.artworkScale * 100);
      refreshActiveProductTexture();
      updateTransformHud();
    } else if (state.activeTool === 'rotate') {
      state.artworkRotation = Math.max(-180, Math.min(180, state.artworkRotation + dx * 0.7));
      productRoot.rotation.z = THREE.MathUtils.degToRad(-state.artworkRotation);
      updateTransformHud();
    } else if (state.activeTool === 'dimensions') {
      const wEl = document.getElementById('editWidthNum');
      const hEl = document.getElementById('editHeightNum');
      if (wEl && hEl) {
        const minW = parseFloat(wEl.min || '40');
        const maxW = parseFloat(wEl.max || '200');
        const minH = parseFloat(hEl.min || '15');
        const maxH = parseFloat(hEl.max || '30');
        const nextW = Math.min(maxW, Math.max(minW, (parseFloat(wEl.value) || minW) + dx * 0.45));
        const nextH = Math.min(maxH, Math.max(minH, (parseFloat(hEl.value) || minH) - dy * 0.2));
        wEl.value = Math.round(nextW);
        hEl.value = Math.round(nextH);
        const wHidden = document.getElementById('editedWidthMmInput');
        const hHidden = document.getElementById('editedHeightMmInput');
        if (wHidden) wHidden.value = Math.round(nextW);
        if (hHidden) hHidden.value = Math.round(nextH);
        window.studio3D.setDimensions(nextW, nextH);
        updateTransformHud();
      }
    } else if (state.activeTool === 'brush' || state.activeTool === 'eraser') {
      const nextPt = getPaintCoords(e);
      if (lastPaintPt) strokePaint(lastPaintPt, nextPt);
      lastPaintPt = nextPt;
    }
  });

  window.addEventListener('pointerup', () => {
    isDraggingTool = false;
    lastPaintPt = null;
  });

  // Blender-style Keyboard Shortcuts (V, G, S, R, D, B, E, Ctrl+Z)
  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      window.studio3D?.undoPaint?.();
      return;
    }
    const keyMap = { v: 'orbit', g: 'move', s: 'scale', r: 'rotate', d: 'dimensions', b: 'brush', e: 'eraser' };
    const mapped = keyMap[e.key.toLowerCase()];
    if (mapped) setStudioTool(mapped);
  });

  // Expose unified global API for product-detail.ejs handlers
  window.studio3D = {
    setTool: setStudioTool,
    setBrushColor(hex) {
      state.brushColor = hex || '#FF1E42';
      if (state.activeTool !== 'brush') setStudioTool('brush');
    },
    setBrushSize(px) {
      state.brushSize = Math.max(2, Math.min(48, parseInt(px, 10) || 12));
    },
    undoPaint() {
      if (paintUndoStack.length === 0) return;
      const prev = paintUndoStack.pop();
      paintCtx.putImageData(prev, 0, 0);
      refreshActiveProductTexture();
    },
    clearPaint() {
      savePaintSnapshot();
      paintCtx.clearRect(0, 0, paintCanvas.width, paintCanvas.height);
      refreshActiveProductTexture();
    },
    resetView() {
      controls.autoRotate = false;
      productRoot.rotation.set(0, 0, 0);
      state.artworkRotation = 0;
      flyCameraTo(productType === 'mousepad' ? 0 : 0.25, productType === 'mousepad' ? 2.3 : 0.45, productType === 'mousepad' ? 3.1 : 4.0);
      updateTransformHud();
    },
    toggleAutoSpin() {
      if (isReduced) return false;
      controls.autoRotate = !controls.autoRotate;
      return controls.autoRotate;
    },
    setDimensions(wMm, hMm) {
      state.manualWidthMm = wMm;
      state.manualHeightMm = hMm;
      if (acrylicKeychainApi?.refresh) {
        acrylicKeychainApi.refresh();
      } else if (imageKeychainApi) {
        imageKeychainApi.setShape(state.shapeName || 'heart');
      } else if (productType === 'desk-plaque') {
        const s = Math.min(1.35, Math.max(0.65, Math.max(wMm, hMm) / 240));
        productRoot.scale.set(s, s, s);
      } else if (productType === 'name-lamp' || productType === 'engraved-lamp') {
        const sx = Math.min(1.35, Math.max(0.65, wMm / 160));
        const sy = Math.min(1.35, Math.max(0.65, hMm / 160));
        productRoot.scale.set(sx, sy, 1);
      } else if (productType === 'mousepad') {
        const sx = Math.min(1.15, Math.max(0.7, wMm / 240));
        const sz = Math.min(1.15, Math.max(0.7, hMm / 200));
        productRoot.scale.set(sx, 1, sz);
      }
    },
    resetDimensions() {
      state.manualWidthMm = null;
      state.manualHeightMm = null;
      productRoot.scale.set(1, 1, 1);
      if (acrylicKeychainApi?.refresh) acrylicKeychainApi.refresh();
      else if (imageKeychainApi) imageKeychainApi.setShape(state.shapeName || 'heart');
    },
    setArtworkTransform({ scale, offsetX, offsetY }) {
      state.artworkScale = scale || 1;
      state.offsetX = offsetX || 0;
      state.offsetY = offsetY || 0;
      if (acrylicKeychainApi?.refresh) acrylicKeychainApi.refresh();
      if (imageKeychainApi) imageKeychainApi.setText(state.text);
      if (mugApi) mugApi.setText(state.text);
      if (tshirtApi) {
        tshirtApi.setFrontText(state.text);
        tshirtApi.setBackText(state.textBack);
      }
      if (plaqueApi) plaqueApi.setText(state.text);
      if (lampApi) lampApi.setText(state.text);
    },
    mug: mugApi,
    tshirt: tshirtApi,
    acrylicKeychain: acrylicKeychainApi,
    imageKeychain: imageKeychainApi,
    mousepad: mousepadApi,
    plaque: plaqueApi,
    lamp: lampApi
  };

  // ResizeObserver for crisp responsive WebGL viewport
  const resizeObserver = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resizeObserver.observe(container);

  // Render Loop
  function animate() {
    if (cameraTargetPos) {
      camera.position.lerp(cameraTargetPos, 0.12);
      if (camera.position.distanceTo(cameraTargetPos) < 0.03) {
        camera.position.copy(cameraTargetPos);
        cameraTargetPos = null;
      }
    }
    controls.update();
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(animate);
})();
