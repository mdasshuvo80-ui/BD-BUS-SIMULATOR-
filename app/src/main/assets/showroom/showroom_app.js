/**
 * BD Bus Simulator — Three.js 3D GLB Showroom & First-Person Driver View Runtime
 * Loads the real GLB bus model via THREE.GLTFLoader with clearcoat Deep Navy + Silver + Red livery,
 * transparent Front Windshield & Setra Driver Side Window, Bangladesh Front Number Plate,
 * Left & Right Side Mirrors, 2-Panel Glass Passenger Door (with smooth open/close),
 * grounded Bangladesh Highway + Traffic environment, 360° Exterior Orbit, and
 * dedicated First-Person Driver Camera (FOV 80° at driver's eye position).
 */
(function (global) {
  'use strict';

  var container = document.getElementById('canvas-host');
  var statusBanner = document.getElementById('status-banner');

  var renderer = null;
  var scene = null;
  var camera = null;
  var controls = null;
  var activeCoachGroup = null;
  var activeCoachSize = new THREE.Vector3(2.65, 4.26, 12.2);
  var animFrameId = null;
  var isPaused = false;
  var isDisposed = false;
  var contextLost = false;
  var isSoftwareRenderer = false;
  var resizeObserver = null;
  var visibilityHandler = null;
  var driverMoveHandler = null;
  var driverUpHandler = null;
  var contextLostHandler = null;
  var contextRestoredHandler = null;
  var cameraTransition = null;
  var loadState = 'loading'; // 'loading' | 'loaded' | 'error'
  var loadErrorMessage = '';
  var glbMeta = { meshCount: 0, textureCount: 0, triangleCount: 0 };

  var DEFAULT_TARGET = new THREE.Vector3(0, 1.85, 0);
  var EXTERIOR_FOV = 44;
  var DRIVER_FOV = 85;
  var DRIVER_EYE_BASE = new THREE.Vector3(-0.46, 2.41, 4.38);
  var DEFAULT_DRIVER_YAW = 0.045;
  var DEFAULT_DRIVER_PITCH = -0.115;
  var MAX_DRIVER_YAW_OFFSET = (100 * Math.PI) / 180; // Bounded [-100 deg, +100 deg]

  var sceneMode = 'showroom'; // 'showroom' | 'garage' | 'gameplay'
  var cameraMode = 'three_quarter'; // 'front' | 'three_quarter' | 'left' | 'side' | 'right' | 'rear' | 'driver' | 'chase'
  var driverYaw = DEFAULT_DRIVER_YAW;
  var driverPitch = DEFAULT_DRIVER_PITCH;
  var driverDragActive = false;
  var activeDriverPointerId = null;
  var driverLastX = 0;
  var driverLastY = 0;

  var doorTarget = 0.0;
  var doorCurrent = 0.0;
  var pendingBannerText = null;
  var pendingPlateData = null;
  var pendingCoachConfig = null;

  var showroomEnvGroup = null;
  var garageEnvGroup = null;
  var gameplayEnvGroup = null;

  var trafficManager = null;
  var gameplayTrafficActive = false;
  var requestedTrafficDensity = 'medium';
  var bazarPropGroups = [];
  var scrollableWorldProps = []; // { mesh, baseZ, wrapMin, wrapMax }
  var highwayScrollOffset = 0.0;
  var impactShakeTimer = 0.0;

  // Dual Real-Time Rear-View Mirror RenderTargets & Cameras
  var leftMirrorRT = null;
  var rightMirrorRT = null;
  var leftMirrorCam = null;
  var rightMirrorCam = null;
  var mirrorRenderFrame = 0;
  var mirrorsNeedWarmup = 2;

  // Live ETS2 / Hino 1J Driving & Lighting State (active ONLY in sceneMode === 'gameplay')
  var driveState = {
    steerInput: 0.0,     // -1 (Right) .. +1 (Left)
    steerNorm: 0.0,
    throttle: false,
    brake: false,
    speedKmh: 0.0,
    wheelSpinAngle: 0.0,
    rpm: 750.0,
    fuel: 0.82,
    temp: 0.48,
    gearSelector: 'D',   // 'R' | 'N' | 'D'
    gear: 'D',
    reverseGear: false,
    laneOffset: 0.0,
    leftIndicator: false,
    rightIndicator: false,
    hazard: false,
    headlightMode: 'low', // 'off' | 'low' | 'high'
    headlights: true,
    parkingLights: true,
    blinkOn: false,
    roadZone: 'highway',
    trafficDensity: 'medium',
    collisionCount: 0,
    lastCollision: null
  };

  var lastClusterRedrawMs = 0;
  var lastHudPushMs = 0;

  var OPERATOR_PLATES = {
    bd_coach_starter: { line1: 'ঢাকা মেট্রো-ব', line2: '১২-৪১১৬', bg: 'green' },
    dhola_paribahan: { line1: 'ঢাকা মেট্রো-ব', line2: '১২-৪১১৬', bg: 'green' },
    emad_paribahan: { line1: 'ঢাকা মেট্রো-ব', line2: '১৫-৭৭৩১', bg: 'green' },
    sakura_paribahan: { line1: 'ঢাকা মেট্রো-ব', line2: '১৫-৮৯১২', bg: 'green' },
    eagle_paribahan: { line1: 'ঢাকা মেট্রো-ব', line2: '১৫-৯৯৫০', bg: 'green' }
  };

  function setStatus(message, isError) {
    if (!statusBanner) return;
    // Never show non-error loading overlay banners over the 3D canvas
    if (!message || !isError) {
      statusBanner.style.display = 'none';
      statusBanner.classList.remove('error');
      statusBanner.textContent = '';
      return;
    }
    statusBanner.textContent = message;
    statusBanner.style.display = 'block';
    statusBanner.classList.add('error');
  }

  function createStudioReflectionTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var bg = ctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0.00, '#2b4f82');
    bg.addColorStop(0.28, '#64748b');
    bg.addColorStop(0.47, '#e2e8f0');
    bg.addColorStop(0.50, '#1e293b');
    bg.addColorStop(0.75, '#0b1424');
    bg.addColorStop(1.00, '#040812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(36, 22, 196, 20);
    ctx.fillRect(280, 22, 196, 20);
    ctx.fillStyle = 'rgba(240, 249, 255, 0.92)';
    ctx.fillRect(18, 66, 476, 12);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)';
    ctx.fillRect(72, 98, 140, 8);
    ctx.fillRect(300, 98, 140, 8);

    var tex = new THREE.CanvasTexture(canvas);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function createGantrySignTexture() {
    if (typeof document === 'undefined') return null;
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#065f46';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ঢাকা  →  খুলনা   (N8)', 256, 54);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('PADMA BRIDGE EXPRESSWAY  •  NEXT 12 KM', 256, 96);

    var tex = new THREE.CanvasTexture(canvas);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function registerScrollProp(mesh, wrapMin, wrapMax) {
    scrollableWorldProps.push({
      mesh: mesh,
      baseZ: mesh.position.z,
      wrapMin: wrapMin,
      wrapMax: wrapMax
    });
  }

  function createSafiyanGarageSignTexture() {
    if (typeof document === 'undefined') return null;
    var canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var bgGrad = ctx.createLinearGradient(0, 0, 1024, 256);
    bgGrad.addColorStop(0.0, '#0b1628');
    bgGrad.addColorStop(0.5, '#132642');
    bgGrad.addColorStop(1.0, '#0b1628');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 256);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 236);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, 980, 212);

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SAFIYAN CREATION', 512, 104);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('COACH WORKSHOP  •  SERVICE & FLEET BAY', 512, 178);

    var tex = new THREE.CanvasTexture(canvas);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * 1) Dedicated Realistic Bus Depot Forecourt Stage (Shop Mode ONLY):
   * Grounded flat brushed concrete yard + rectangular illuminated plinth curb (zero circles!),
   * glass-and-steel terminal facade + red steel canopy trusses. Zero road traffic.
   */
  function buildShowroomStage() {
    var env = new THREE.Group();
    env.name = 'showroom_hall_environment';

    // Flat brushed concrete forecourt (top surface at y = 0.00 so bus tires sit solidly grounded)
    var concreteFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshStandardMaterial({ color: 0x676d75, roughness: 0.90, metalness: 0.06 })
    );
    concreteFloor.rotation.x = -Math.PI / 2;
    concreteFloor.position.y = -0.004;
    concreteFloor.receiveShadow = true;
    env.add(concreteFloor);

    // Sleek rectangular chamfered showroom display plinth border (flush with tire plane y=0.00)
    var plinthPad = new THREE.Mesh(
      new THREE.PlaneGeometry(3.55, 13.4),
      new THREE.MeshStandardMaterial({ color: 0x323a46, roughness: 0.42, metalness: 0.24 })
    );
    plinthPad.rotation.x = -Math.PI / 2;
    plinthPad.position.y = 0.0005;
    plinthPad.receiveShadow = true;
    env.add(plinthPad);

    var plinthTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    [-1.80, 1.80].forEach(function (px) {
      var trimBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 13.5), plinthTrimMat);
      trimBar.position.set(px, 0.012, 0);
      env.add(trimBar);
    });
    [-6.75, 6.75].forEach(function (pz) {
      var endBar = new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.025, 0.06), plinthTrimMat);
      endBar.position.set(0, 0.012, pz);
      env.add(endBar);
    });

    // Rectangular ground shadow catcher (no circular shapes anywhere under the bus)
    var shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 20),
      new THREE.ShadowMaterial({ opacity: 0.56 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.002;
    shadowPlane.receiveShadow = true;
    env.add(shadowPlane);

    // Subtle straight concrete expansion joint lines
    var seamMat = new THREE.MeshBasicMaterial({ color: 0x525860 });
    for (var sz = -24; sz <= 24; sz += 6) {
      var seamX = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.05), seamMat);
      seamX.rotation.x = -Math.PI / 2;
      seamX.position.set(0, 0.001, sz);
      env.add(seamX);
    }
    for (var sx = -24; sx <= 24; sx += 6) {
      var seamZ = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 60), seamMat);
      seamZ.rotation.x = -Math.PI / 2;
      seamZ.position.set(sx, 0.001, 0);
      env.add(seamZ);
    }

    // Raised black/yellow concrete curb edging along rear & side terminal apron
    var curbDarkMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.8 });
    var curbYellowMat = new THREE.MeshStandardMaterial({ color: 0xd4a72c, roughness: 0.72 });
    var frameSteelMat = new THREE.MeshStandardMaterial({ color: 0x3a2f2a, roughness: 0.52, metalness: 0.55 });
    var redTrussMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, roughness: 0.42, metalness: 0.52 });
    var glassFacadeMat = new THREE.MeshStandardMaterial({
      color: 0x4b5c6b,
      roughness: 0.16,
      metalness: 0.28,
      envMapIntensity: 1.45
    });
    var frostedBandMat = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, roughness: 0.45, metalness: 0.12 });

    function addDepotFacadeWall(wallW, posX, posZ, rotY) {
      var wall = new THREE.Group();
      wall.position.set(posX, 0, posZ);
      wall.rotation.y = rotY;

      // Yellow/black striped sidewalk curb in front of building
      var segCount = Math.floor(wallW / 2.4);
      var startX = -((segCount - 1) * 2.4) * 0.5;
      for (var c = 0; c < segCount; c++) {
        var cx = startX + c * 2.4;
        var curbSeg = new THREE.Mesh(
          new THREE.BoxGeometry(2.38, 0.24, 0.7),
          c % 2 === 0 ? curbYellowMat : curbDarkMat
        );
        curbSeg.position.set(cx, 0.12, 1.35);
        wall.add(curbSeg);
      }

      // Main glass curtain wall + light frosted mid-band
      var glassWall = new THREE.Mesh(new THREE.BoxGeometry(wallW, 9.2, 0.3), glassFacadeMat);
      glassWall.position.set(0, 4.6, 0);
      wall.add(glassWall);

      var frostedBand = new THREE.Mesh(new THREE.BoxGeometry(wallW, 2.2, 0.34), frostedBandMat);
      frostedBand.position.set(0, 2.9, 0);
      wall.add(frostedBand);

      var parapet = new THREE.Mesh(new THREE.BoxGeometry(wallW, 1.1, 0.45), frameSteelMat);
      parapet.position.set(0, 8.8, 0.05);
      wall.add(parapet);

      // Vertical mullions & red diagonal steel roof braces
      for (var mx = -wallW * 0.46; mx <= wallW * 0.46 + 0.1; mx += 3.8) {
        var mullion = new THREE.Mesh(new THREE.BoxGeometry(0.24, 9.2, 0.42), frameSteelMat);
        mullion.position.set(mx, 4.6, 0.04);
        wall.add(mullion);
      }
      for (var rx = -wallW * 0.36; rx <= wallW * 0.36 + 0.1; rx += 7.6) {
        var brace = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.2, 0.18), redTrussMat);
        brace.position.set(rx, 6.9, 1.45);
        brace.rotation.x = 0.68;
        wall.add(brace);
      }

      env.add(wall);
    }

    // Main terminal facade behind + angled wing bay on -X / +X so 360° orbit stays grounded
    addDepotFacadeWall(44, 0, -17.5, 0);
    addDepotFacadeWall(36, -21.5, 0, Math.PI / 2);
    addDepotFacadeWall(36, 21.5, 0, -Math.PI / 2);

    return env;
  }

  /**
   * 2) Dedicated Parked Bus Workshop Garage Bay Stage (Garage Mode ONLY):
   * Enclosed industrial workshop bay with prominent illuminated "SAFIYAN CREATION" signage,
   * center hydraulic service pit & steel safety grate, mechanic workbenches, red tool cabinets,
   * wall pegboards, blue air compressor, spare tyres + alloy rims, and bright LED bay lighting.
   */
  function buildGarageStage() {
    var env = new THREE.Group();
    env.name = 'garage_bay_environment';

    var concreteFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(96, 96),
      new THREE.MeshStandardMaterial({ color: 0x202731, roughness: 0.88, metalness: 0.08 })
    );
    concreteFloor.rotation.x = -Math.PI / 2;
    concreteFloor.position.y = -0.004;
    concreteFloor.receiveShadow = true;
    env.add(concreteFloor);

    var shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 20),
      new THREE.ShadowMaterial({ opacity: 0.56 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.002;
    shadowPlane.receiveShadow = true;
    env.add(shadowPlane);

    // Parking bay epoxy pad + crisp yellow safety boundary lines
    var bayPad = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 14.2),
      new THREE.MeshStandardMaterial({ color: 0x2a3544, roughness: 0.66, metalness: 0.12 })
    );
    bayPad.rotation.x = -Math.PI / 2;
    bayPad.position.y = 0.001;
    bayPad.receiveShadow = true;
    env.add(bayPad);

    var yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    [-2.15, 2.15].forEach(function (bx) {
      var sideLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 14.2), yellowMat);
      sideLine.rotation.x = -Math.PI / 2;
      sideLine.position.set(bx, 0.004, 0);
      env.add(sideLine);
    });
    [-7.05, 7.05].forEach(function (bz) {
      var endLine = new THREE.Mesh(new THREE.PlaneGeometry(4.44, 0.14), yellowMat);
      endLine.rotation.x = -Math.PI / 2;
      endLine.position.set(0, 0.004, bz);
      env.add(endLine);
    });

    // Center Inspection Service Pit & Steel Grating flush at y = 0.003
    var pitTrough = new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 8.2),
      new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.96, metalness: 0.05 })
    );
    pitTrough.rotation.x = -Math.PI / 2;
    pitTrough.position.set(0, 0.0025, -0.2);
    env.add(pitTrough);

    var pitSteelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.78 });
    [-0.56, 0.56].forEach(function (px) {
      var pitRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 8.3), pitSteelMat);
      pitRail.position.set(px, 0.005, -0.2);
      env.add(pitRail);
    });
    for (var gz = -4.0; gz <= 3.6; gz += 0.35) {
      var grateBar = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.008, 0.04), pitSteelMat);
      grateBar.position.set(0, 0.004, gz);
      env.add(grateBar);
    }

    // Rubber/yellow wheel-stop chocks cleanly positioned at front bay
    var chockMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65, metalness: 0.15 });
    [-0.95, 0.95].forEach(function (cx) {
      var chock = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.22), chockMat);
      chock.position.set(cx, 0.06, 6.28);
      env.add(chock);
    });

    // Enclosed Industrial Workshop Bay Walls, Pillars, Trusses & Bright Overhead Lights
    var steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.68 });
    var wallPanelMat = new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.82, metalness: 0.16 });
    var upperWallMat = new THREE.MeshStandardMaterial({ color: 0x344254, roughness: 0.76, metalness: 0.18 });
    var roofDeckMat = new THREE.MeshStandardMaterial({ color: 0x1a2330, roughness: 0.85, metalness: 0.25 });
    var cabinetRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.45 });
    var chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.22, metalness: 0.85 });
    var blueTankMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.34, metalness: 0.55 });
    var tyreRubberMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.88, metalness: 0.04 });
    var tubeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

    // Rear bay wall & corrugated side walls
    var rearWall = new THREE.Mesh(new THREE.BoxGeometry(13.2, 6.9, 0.32), wallPanelMat);
    rearWall.position.set(0, 3.45, -10.8);
    env.add(rearWall);

    var rearStripe = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.22, 0.34), chockMat);
    rearStripe.position.set(0, 1.35, -10.78);
    env.add(rearStripe);

    [-6.5, 6.5].forEach(function (wx) {
      var sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.9, 24.4), upperWallMat);
      sideWall.position.set(wx, 3.45, 1.2);
      env.add(sideWall);

      var sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.20, 24.2), chockMat);
      sideStripe.position.set(wx, 1.35, 1.2);
      env.add(sideStripe);
    });

    // Overhead Workshop Ceiling Roof & Steel Trusses
    var ceilingDeck = new THREE.Mesh(new THREE.PlaneGeometry(13.4, 24.6), roofDeckMat);
    ceilingDeck.rotation.x = Math.PI / 2;
    ceilingDeck.position.set(0, 6.85, 1.2);
    env.add(ceilingDeck);

    // Prominent Illuminated "SAFIYAN CREATION" Wall Signage (rear wall + left side header banner)
    var safiyanTex = createSafiyanGarageSignTexture();
    var signMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: safiyanTex,
      emissive: 0xffffff,
      emissiveMap: safiyanTex,
      emissiveIntensity: 0.88,
      roughness: 0.28,
      metalness: 0.15
    });
    var signFrame = new THREE.Mesh(new THREE.BoxGeometry(7.9, 2.08, 0.16), steelMat);
    signFrame.position.set(0, 4.35, -10.56);
    env.add(signFrame);

    var rearSignBoard = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.9), signMat);
    rearSignBoard.position.set(0, 4.35, -10.46);
    env.add(rearSignBoard);

    // Secondary side wall "SAFIYAN CREATION" sign so Front & 3/4 angles also read it clearly
    var sideSignFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.66, 6.2), steelMat);
    sideSignFrame.position.set(-6.26, 4.35, -1.6);
    env.add(sideSignFrame);

    var sideSignBoard = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 1.5), signMat);
    sideSignBoard.position.set(-6.18, 4.35, -1.6);
    sideSignBoard.rotation.y = Math.PI / 2;
    env.add(sideSignBoard);

    [-8.4, -2.8, 2.8, 8.4].forEach(function (pz) {
      [-6.05, 6.05].forEach(function (px) {
        var pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.8, 0.42), steelMat);
        pillar.position.set(px, 3.4, pz);
        env.add(pillar);

        var collar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.85, 0.48), chockMat);
        collar.position.set(px, 0.42, pz);
        env.add(collar);
      });

      var truss = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.28, 0.28), steelMat);
      truss.position.set(0, 6.65, pz);
      env.add(truss);

      var lampBar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.09, 0.22), tubeMat);
      lampBar.position.set(0, 6.46, pz);
      env.add(lampBar);
    });

    // Dedicated warm/neutral Garage Workshop Fill Lights (only active when garageEnvGroup is visible)
    var bayCenterLight = new THREE.PointLight(0xfffbeb, 26.0, 28, 1.4);
    bayCenterLight.position.set(0, 6.1, -0.5);
    env.add(bayCenterLight);
    var signLight = new THREE.PointLight(0xfef3c7, 14.0, 18, 1.5);
    signLight.position.set(0, 5.2, -7.8);
    env.add(signLight);

    // Corner yellow safety bollards around parking bay
    [
      [-2.4, -7.3], [2.4, -7.3], [-2.4, 7.3], [2.4, 7.3]
    ].forEach(function (pt) {
      var bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.92, 10), chockMat);
      bollard.position.set(pt[0], 0.46, pt[1]);
      env.add(bollard);
    });

    // Mechanic Workbenches + Red Steel Tool Cabinets + Wall Pegboards along Left & Right Bays
    [-5.4, 5.4].forEach(function (cx) {
      var signX = cx < 0 ? 1 : -1;
      var cab = new THREE.Mesh(new THREE.BoxGeometry(0.90, 1.15, 3.0), cabinetRedMat);
      cab.position.set(cx, 0.58, -2.0);
      env.add(cab);
      var workTop = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 3.08), steelMat);
      workTop.position.set(cx, 1.18, -2.0);
      env.add(workTop);

      // Drawer handles facing inward toward bus bay
      for (var d = 0; d < 4; d++) {
        var handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.15), chromeMat);
        handle.position.set(cx + signX * 0.47, 0.28 + d * 0.24, -2.7);
        env.add(handle);
        var handle2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.15), chromeMat);
        handle2.position.set(cx + signX * 0.47, 0.28 + d * 0.24, -1.3);
        env.add(handle2);
      }

      // Wall-mounted tool pegboard with wrench silhouettes
      var pegboard = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 1.05, 2.6),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 })
      );
      pegboard.position.set(cx + signX * -0.52, 2.25, -2.0);
      env.add(pegboard);

      for (var t = -0.9; t <= 0.91; t += 0.36) {
        var wrench = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.07), chromeMat);
        wrench.position.set(cx + signX * -0.46, 2.26, -2.0 + t);
        env.add(wrench);
      }
    });

    // Blue Cylindrical Twin-Tank Air Compressor (rear-right bay)
    var compGroup = new THREE.Group();
    compGroup.position.set(5.1, 0, -8.3);
    var tank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.25, 14), blueTankMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.y = 0.42;
    compGroup.add(tank);
    var motorBlock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.36), steelMat);
    motorBlock.position.set(-0.15, 0.85, 0);
    compGroup.add(motorBlock);
    var gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), chromeMat);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(0.28, 0.92, 0.16);
    compGroup.add(gauge);
    env.add(compGroup);

    // Stacked Spare Bus Tyres & Alloy Rims (rear-left + front-right)
    [
      [-5.1, -8.5, 3],
      [5.2, 4.4, 2]
    ].forEach(function (stackCfg) {
      for (var ti = 0; ti < stackCfg[2]; ti++) {
        var tyre = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.16, 10, 18), tyreRubberMat);
        tyre.rotation.x = Math.PI / 2;
        tyre.position.set(stackCfg[0], 0.18 + ti * 0.32, stackCfg[1]);
        env.add(tyre);
        var rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12), chromeMat);
        rim.position.set(stackCfg[0], 0.18 + ti * 0.32, stackCfg[1]);
        env.add(rim);
      }
    });

    // Mobile Diagnostic Trolley Cart (front-left)
    var diagCart = new THREE.Group();
    diagCart.position.set(-5.0, 0, 3.6);
    var cartBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.05, 0.62), cabinetRedMat);
    cartBody.position.y = 0.62;
    diagCart.add(cartBody);
    var diagScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.36, 0.48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    diagScreen.position.set(0.18, 1.32, 0);
    diagCart.add(diagScreen);
    env.add(diagCart);

    env.visible = false;
    return env;
  }

  /**
   * 3) Grounded Bangladesh Highway + Bazar Roadside Environment (Driving Gameplay ONLY)
   * extending seamlessly BOTH ahead (+Z) AND behind (-Z) so live Left & Right Rear-View Mirrors
   * genuinely reflect road markings, streetlights, trees, and trailing vehicles!
   */
  function buildHighwayGameplayStage() {
    var env = new THREE.Group();
    env.name = 'gameplay_highway_environment';
    scrollableWorldProps = [];
    bazarPropGroups = [];

    var shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 38),
      new THREE.ShadowMaterial({ opacity: 0.52 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.002;
    shadowPlane.receiveShadow = true;
    env.add(shadowPlane);

    // Wide Asphalt Highway extending from z = -180m to +190m
    var roadMat = new THREE.MeshStandardMaterial({
      color: 0x1b2230,
      roughness: 0.86,
      metalness: 0.06
    });
    var roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 380), roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(2.2, -0.004, 10);
    roadMesh.receiveShadow = true;
    env.add(roadMesh);

    var grassMat = new THREE.MeshStandardMaterial({ color: 0x132c22, roughness: 0.95, metalness: 0.0 });
    var grassLeft = new THREE.Mesh(new THREE.PlaneGeometry(80, 380), grassMat);
    grassLeft.rotation.x = -Math.PI / 2;
    grassLeft.position.set(-46.5, -0.02, 10);
    env.add(grassLeft);

    var grassRight = new THREE.Mesh(new THREE.PlaneGeometry(80, 380), grassMat);
    grassRight.rotation.x = -Math.PI / 2;
    grassRight.position.set(50.9, -0.02, 10);
    env.add(grassRight);

    var yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    var whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    var medianMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 });

    [-5.2, 9.6].forEach(function (lx) {
      var shoulder = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 360), yellowLineMat);
      shoulder.rotation.x = -Math.PI / 2;
      shoulder.position.set(lx, 0.003, 10);
      env.add(shoulder);
    });

    // Concrete center divider both ahead (z=+10..+185) and behind (z=-170..-10)
    var medianAhead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 175), medianMat);
    medianAhead.position.set(2.4, 0.21, 98);
    env.add(medianAhead);

    var medianBehind = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 155), medianMat);
    medianBehind.position.set(2.4, 0.21, -88);
    env.add(medianBehind);

    // Dashed white lane lines ahead & behind (scroll smoothly when driving!)
    for (var dz = -150; dz <= 165; dz += 7.5) {
      [-1.5, 5.9].forEach(function (lx) {
        var dash = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 3.2), whiteLineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(lx, 0.005, dz);
        env.add(dash);
        registerScrollProp(dash, -150, 165);
      });
    }

    // Highway Overhead Green Gantry Sign at z = +42m
    var gantryGroup = new THREE.Group();
    gantryGroup.position.set(0, 0, 42);
    var gantryPillarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.72 });
    [-6.2, 10.6].forEach(function (px) {
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.8, 10), gantryPillarMat);
      pole.position.set(px, 3.4, 0);
      gantryGroup.add(pole);
    });
    var crossBeam = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.28, 0.28), gantryPillarMat);
    crossBeam.position.set(2.2, 6.4, 0);
    gantryGroup.add(crossBeam);

    var signTex = createGantrySignTexture();
    var signMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: signTex,
      emissive: 0x064e3b,
      emissiveMap: signTex,
      emissiveIntensity: 0.65,
      roughness: 0.3
    });
    var signBoard = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 1.7), signMat);
    signBoard.position.set(-1.4, 5.95, -0.18);
    signBoard.rotation.y = Math.PI;
    gantryGroup.add(signBoard);
    env.add(gantryGroup);
    registerScrollProp(gantryGroup, -140, 160);

    // Roadside Trees & Highway Street Lamps BOTH behind (-144..-18) and ahead (+18..+162)
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 });
    var foliageMat = new THREE.MeshStandardMaterial({ color: 0x1e6b3a, roughness: 0.85 });
    var lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.75 });
    var lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    for (var rz = -144; rz <= 162; rz += 18) {
      if (Math.abs(rz) < 12) continue;
      [-7.6, 11.8].forEach(function (tx) {
        var tree = new THREE.Group();
        tree.position.set(tx, 0, rz);
        var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.8, 7), trunkMat);
        trunk.position.y = 1.4;
        tree.add(trunk);
        var crown = new THREE.Mesh(new THREE.SphereGeometry(1.75, 9, 8), foliageMat);
        crown.position.y = 3.6;
        tree.add(crown);
        env.add(tree);
        registerScrollProp(tree, -150, 165);
      });

      var lampUnit = new THREE.Group();
      lampUnit.position.set(2.4, 0, rz + 4);
      var lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.5, 8), lampPoleMat);
      lampPole.position.y = 3.25;
      lampUnit.add(lampPole);
      var bulbL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.10, 0.18), lampBulbMat);
      bulbL.position.set(-0.55, 6.45, 0);
      lampUnit.add(bulbL);
      var bulbR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.10, 0.18), lampBulbMat);
      bulbR.position.set(0.55, 6.45, 0);
      lampUnit.add(bulbR);
      env.add(lampUnit);
      registerScrollProp(lampUnit, -150, 165);
    }

    // Subtle Bazar roadside shop awnings (toggled visible only when gameplay enters Bazar Zone)
    var awningColors = [0x1d4ed8, 0xdc2626, 0x059669, 0xd97706];
    var stallWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
    for (var bz = -135; bz <= 155; bz += 24) {
      if (Math.abs(bz) < 16) continue;
      [-9.8, 14.0].forEach(function (bx, sideIdx) {
        var stall = new THREE.Group();
        stall.position.set(bx, 0, bz);
        var shopBox = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 5.4), stallWallMat);
        shopBox.position.y = 1.5;
        stall.add(shopBox);
        var awningMat = new THREE.MeshStandardMaterial({
          color: awningColors[(Math.abs(bz) + sideIdx) % awningColors.length],
          roughness: 0.72
        });
        var awning = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 5.4), awningMat);
        awning.position.set(bx < 0 ? 1.8 : -1.8, 2.35, 0);
        awning.rotation.z = bx < 0 ? -0.22 : 0.22;
        stall.add(awning);
        stall.visible = false;
        env.add(stall);
        bazarPropGroups.push(stall);
        registerScrollProp(stall, -150, 165);
      });
    }

    env.visible = false;
    return env;
  }

  function setupMirrorRenderTargets() {
    if (typeof THREE.WebGLRenderTarget !== 'function') return;
    var rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: false,
      depthBuffer: true,
      stencilBuffer: false
    };
    leftMirrorRT = new THREE.WebGLRenderTarget(192, 256, rtOpts);
    rightMirrorRT = new THREE.WebGLRenderTarget(192, 256, rtOpts);
    leftMirrorCam = new THREE.PerspectiveCamera(42, 192 / 256, 0.16, 150);
    rightMirrorCam = new THREE.PerspectiveCamera(42, 192 / 256, 0.16, 150);
  }

  function updateMirrorRenderPass(side) {
    if (!renderer || !scene || !activeCoachGroup) return;
    var coachX = activeCoachGroup.position ? activeCoachGroup.position.x : 0;
    var coachY = activeCoachGroup.position ? activeCoachGroup.position.y : 0;
    var prevShadow = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false;

    if (side === 'left' && leftMirrorRT && leftMirrorCam) {
      // Positioned cleanly behind left mirror head (z=5.84 < 6.02) looking rearward along +X coach flank
      leftMirrorCam.position.set(coachX + 1.36, coachY + 2.62, 5.84);
      leftMirrorCam.lookAt(coachX + 1.02, coachY + 2.02, -28.0);
      leftMirrorCam.updateMatrixWorld();
      renderer.setRenderTarget(leftMirrorRT);
      renderer.clear();
      renderer.render(scene, leftMirrorCam);
    } else if (side === 'right' && rightMirrorRT && rightMirrorCam) {
      // Positioned cleanly behind right mirror head (z=5.70 < 5.88) looking rearward along -X driver flank
      rightMirrorCam.position.set(coachX - 1.34, coachY + 2.62, 5.70);
      rightMirrorCam.lookAt(coachX - 1.02, coachY + 2.02, -28.0);
      rightMirrorCam.updateMatrixWorld();
      renderer.setRenderTarget(rightMirrorRT);
      renderer.clear();
      renderer.render(scene, rightMirrorCam);
    }

    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled = prevShadow;
  }

  function loadRealGlbCoach() {
    if (!global.BDCoachAsset || typeof THREE.GLTFLoader !== 'function') {
      loadState = 'error';
      loadErrorMessage = 'GLTFLoader or BDCoachAsset is unavailable.';
      setStatus('GLB Load Failed: ' + loadErrorMessage, true);
      return;
    }

    loadState = 'loading';
    loadErrorMessage = '';
    setStatus(null, false);

    var maxAniso = renderer ? Math.min(renderer.capabilities.getMaxAnisotropy(), isSoftwareRenderer ? 1 : 4) : 2;
    global.BDCoachAsset.loadCoachModel(
      {
        url: global.BDCoachAsset.GLB_URL,
        targetLengthMeters: 12.2,
        maxAnisotropy: maxAniso,
        lowSpecGpu: isSoftwareRenderer
      },
      function (result) {
        if (isDisposed || !scene) return;
        if (activeCoachGroup) {
          scene.remove(activeCoachGroup);
        }
        activeCoachGroup = result.group;
        activeCoachSize.copy(result.size);

        var triCount = 0;
        activeCoachGroup.traverse(function (obj) {
          if (obj.isMesh && obj.geometry) {
            var idx = obj.geometry.index;
            var pos = obj.geometry.attributes && obj.geometry.attributes.position;
            triCount += idx ? Math.floor(idx.count / 3) : (pos ? Math.floor(pos.count / 3) : 0);
          }
        });

        glbMeta = {
          meshCount: result.meshCount,
          textureCount: result.textureCount,
          triangleCount: triCount
        };

        DEFAULT_TARGET.set(0, Math.max(1.2, result.size.y * 0.46), 0);
        if (controls && cameraMode !== 'driver') {
          controls.target.copy(DEFAULT_TARGET);
          controls.update();
        }

        if (pendingCoachConfig && global.BDCoachAsset.setLiveryConfig) {
          global.BDCoachAsset.setLiveryConfig(activeCoachGroup, pendingCoachConfig);
        }
        if (pendingBannerText && global.BDCoachAsset.updateDestinationBanner) {
          global.BDCoachAsset.updateDestinationBanner(activeCoachGroup, pendingBannerText);
        }
        if (pendingPlateData && global.BDCoachAsset.setLicensePlate) {
          global.BDCoachAsset.setLicensePlate(activeCoachGroup, pendingPlateData);
        }
        if (global.BDCoachAsset.setDoorOpen) {
          global.BDCoachAsset.setDoorOpen(activeCoachGroup, doorCurrent);
        }
        if (global.BDCoachAsset.setDriverAvatarVisible) {
          global.BDCoachAsset.setDriverAvatarVisible(activeCoachGroup, cameraMode !== 'driver');
        }
        if (global.BDCoachAsset.bindMirrorTextures && leftMirrorRT && rightMirrorRT) {
          global.BDCoachAsset.bindMirrorTextures(activeCoachGroup, leftMirrorRT.texture, rightMirrorRT.texture);
        }
        if (global.BDCoachAsset.updateDrivingState) {
          global.BDCoachAsset.updateDrivingState(activeCoachGroup, driveState);
        }

        scene.add(activeCoachGroup);
        mirrorsNeedWarmup = 2;
        loadState = 'loaded';
        setStatus(null, false);
      },
      null,
      function (err) {
        loadState = 'error';
        loadErrorMessage = err && err.message ? err.message : String(err);
        setStatus('GLB Load Failed (Network / CORS): ' + loadErrorMessage, true);
      }
    );
  }

  function clampDriverAngles() {
    driverYaw = Math.max(
      DEFAULT_DRIVER_YAW - MAX_DRIVER_YAW_OFFSET,
      Math.min(DEFAULT_DRIVER_YAW + MAX_DRIVER_YAW_OFFSET, driverYaw)
    );
    driverPitch = Math.max(-0.32, Math.min(0.22, driverPitch));
  }

  function applyDriverViewGaze(timeSec) {
    if (!camera || sceneMode !== 'gameplay' || cameraMode !== 'driver') return;
    clampDriverAngles();
    var coachX = activeCoachGroup && activeCoachGroup.position ? activeCoachGroup.position.x : 0;
    var coachY = activeCoachGroup && activeCoachGroup.position ? activeCoachGroup.position.y : 0;
    var speedFactor = Math.min(1, driveState.speedKmh / 90.0);
    var microVib = speedFactor * Math.sin((timeSec || 0) * 18.0) * 0.0025;
    var pitchDyn = (driveState.brake && driveState.speedKmh > 1.0) ? -0.014 : (driveState.throttle ? 0.010 : 0.0);
    var steerPeekX = driveState.steerNorm * 0.045;

    var ex = coachX + DRIVER_EYE_BASE.x - steerPeekX;
    var ey = coachY + DRIVER_EYE_BASE.y + microVib;
    var ez = DRIVER_EYE_BASE.z;

    if (camera.up && typeof camera.up.set === 'function') {
      camera.up.set(0, 1, 0);
    }
    camera.position.set(ex, ey, ez);

    var dist = 16.0;
    var totalPitch = driverPitch + pitchDyn;
    var cosP = Math.cos(totalPitch);
    var lx = ex - Math.sin(driverYaw) * cosP * dist;
    var ly = ey + Math.sin(totalPitch) * dist;
    var lz = ez + Math.cos(driverYaw) * cosP * dist;
    camera.lookAt(lx, ly, lz);
  }

  function bindDriverLookHandlers(domElement) {
    if (!domElement) return;
    domElement.addEventListener('pointerdown', function (ev) {
      if (sceneMode !== 'gameplay' || cameraMode !== 'driver') return;
      if (activeDriverPointerId !== null) return;
      activeDriverPointerId = ev.pointerId !== undefined ? ev.pointerId : 'mouse';
      driverDragActive = true;
      driverLastX = ev.clientX;
      driverLastY = ev.clientY;
    });
    driverMoveHandler = function (ev) {
      if (!driverDragActive || sceneMode !== 'gameplay' || cameraMode !== 'driver') return;
      var pid = ev.pointerId !== undefined ? ev.pointerId : 'mouse';
      if (pid !== activeDriverPointerId) return;
      var dx = ev.clientX - driverLastX;
      var dy = ev.clientY - driverLastY;
      driverLastX = ev.clientX;
      driverLastY = ev.clientY;
      driverYaw += dx * 0.0055;
      driverPitch -= dy * 0.0045;
      clampDriverAngles();
      applyDriverViewGaze(0);
    };
    window.addEventListener('pointermove', driverMoveHandler);
    driverUpHandler = function (ev) {
      var pid = (ev && ev.pointerId !== undefined) ? ev.pointerId : 'mouse';
      if (!ev || activeDriverPointerId === null || pid === activeDriverPointerId) {
        driverDragActive = false;
        activeDriverPointerId = null;
      }
    };
    window.addEventListener('pointerup', driverUpHandler);
    window.addEventListener('pointercancel', driverUpHandler);
  }

  function stepDrivingSimulation(dt, nowMs) {
    // Strictly stationary zero-motion state in Showroom (Shop) & Garage!
    if (sceneMode !== 'gameplay') {
      driveState.speedKmh = 0;
      driveState.wheelSpinAngle = 0;
      driveState.steerInput = 0;
      driveState.steerNorm = 0;
      driveState.throttle = false;
      driveState.brake = false;
      driveState.laneOffset = 0;
      driveState.rpm = 750;
      driveState.gear = 'N';
      driveState.reverseGear = false;
      driveState.blinkOn = false;
      impactShakeTimer = 0;
      if (activeCoachGroup) {
        activeCoachGroup.position.set(0, 0, 0);
        activeCoachGroup.rotation.set(0, 0, 0);
        if (global.BDCoachAsset && global.BDCoachAsset.updateDrivingState) {
          global.BDCoachAsset.updateDrivingState(activeCoachGroup, {
            steerNorm: 0,
            throttle: false,
            brake: false,
            speedKmh: 0,
            wheelSpinAngle: 0,
            rpm: 750,
            fuel: driveState.fuel,
            temp: driveState.temp,
            gear: 'N',
            reverseGear: false,
            leftIndicator: false,
            rightIndicator: false,
            hazard: false,
            headlightMode: driveState.headlightMode,
            headlights: driveState.headlights,
            parkingLights: driveState.parkingLights,
            blinkOn: false,
            redrawCluster: false
          });
        }
      }
      return;
    }

    // Smooth auto-center Driver View forward when player releases look-around drag (prevents drift/360 spin)
    if (cameraMode === 'driver' && !driverDragActive) {
      driverYaw += (DEFAULT_DRIVER_YAW - driverYaw) * Math.min(1, dt * 3.8);
      driverPitch += (DEFAULT_DRIVER_PITCH - driverPitch) * Math.min(1, dt * 3.8);
      if (Math.abs(driverYaw - DEFAULT_DRIVER_YAW) < 0.001) driverYaw = DEFAULT_DRIVER_YAW;
      if (Math.abs(driverPitch - DEFAULT_DRIVER_PITCH) < 0.001) driverPitch = DEFAULT_DRIVER_PITCH;
    }

    // Blinker pulse (~1.8 Hz)
    var hasBlink = driveState.leftIndicator || driveState.rightIndicator || driveState.hazard;
    driveState.blinkOn = hasBlink ? (Math.floor(nowMs / 280) % 2 === 0) : false;

    if (impactShakeTimer > 0) {
      impactShakeTimer = Math.max(0, impactShakeTimer - dt);
    }

    // Smooth steering wheel deflection & auto-center
    var steerTarget = Math.max(-1, Math.min(1, Number(driveState.steerInput) || 0));
    driveState.steerNorm += (steerTarget - driveState.steerNorm) * Math.min(1, dt * 6.5);
    if (Math.abs(driveState.steerNorm) < 0.002 && steerTarget === 0) {
      driveState.steerNorm = 0;
    }

    var isDrivingView = (cameraMode === 'driver' || cameraMode === 'chase');
    var gearSel = driveState.gearSelector || 'D';
    driveState.reverseGear = (gearSel === 'R');

    if (isDrivingView) {
      if (gearSel === 'N') {
        driveState.speedKmh = Math.max(0, driveState.speedKmh - (driveState.brake ? 44.0 : 8.0) * dt);
      } else if (gearSel === 'R') {
        if (driveState.throttle && !driveState.brake) {
          driveState.speedKmh = Math.min(24, driveState.speedKmh + 14.0 * dt);
        } else if (driveState.brake) {
          driveState.speedKmh = Math.max(0, driveState.speedKmh - 42.0 * dt);
        } else {
          driveState.speedKmh = Math.max(0, driveState.speedKmh - 7.5 * dt);
        }
      } else {
        if (driveState.throttle && !driveState.brake) {
          driveState.speedKmh = Math.min(108, driveState.speedKmh + 22.0 * dt);
        } else if (driveState.brake) {
          driveState.speedKmh = Math.max(0, driveState.speedKmh - 42.0 * dt);
        } else {
          driveState.speedKmh = Math.max(0, driveState.speedKmh - 6.0 * dt);
        }
      }

      var minLaneX = gameplayTrafficActive ? -3.55 : -2.1;
      var maxLaneX = gameplayTrafficActive ? 0.68 : 1.0;
      var dirSign = driveState.reverseGear ? -1 : 1;
      var latVel = -driveState.steerNorm * dirSign * (0.65 + 1.85 * Math.min(1, driveState.speedKmh / 40.0));
      if (gearSel === 'N' && driveState.speedKmh < 0.5) latVel = 0;
      driveState.laneOffset = Math.max(minLaneX, Math.min(maxLaneX, driveState.laneOffset + latVel * dt));
    } else {
      driveState.speedKmh = Math.max(0, driveState.speedKmh - 60.0 * dt);
      driveState.laneOffset += (0.0 - driveState.laneOffset) * Math.min(1, dt * 8.0);
    }

    // RPM & Hino 6-Speed / R / N Gearbox curve
    if (gearSel === 'N') {
      driveState.gear = 'N';
      var neutralRpm = driveState.throttle ? 2400 : 750;
      driveState.rpm += (neutralRpm - driveState.rpm) * Math.min(1, dt * 8.0);
    } else if (gearSel === 'R') {
      driveState.gear = 'R';
      var revRpm = 800 + Math.min(1, driveState.speedKmh / 24.0) * 1450 + (driveState.throttle ? 280 : 0);
      driveState.rpm += (revRpm - driveState.rpm) * Math.min(1, dt * 7.0);
    } else if (driveState.speedKmh < 1.2) {
      driveState.gear = 'D1';
      var idleTargetRpm = driveState.throttle ? 1850 : 780;
      driveState.rpm += (idleTargetRpm - driveState.rpm) * Math.min(1, dt * 7.0);
    } else {
      var gearIdx = Math.min(6, Math.max(1, Math.ceil(driveState.speedKmh / 16.0)));
      driveState.gear = 'D' + gearIdx;
      var gearSpan = 16.0;
      var inGearFrac = (driveState.speedKmh - (gearIdx - 1) * gearSpan) / gearSpan;
      var targetRpm = 1050 + Math.max(0, Math.min(1.15, inGearFrac)) * 1450 + (driveState.throttle ? 320 : 0);
      driveState.rpm += (targetRpm - driveState.rpm) * Math.min(1, dt * 7.0);
    }

    var busSpeedMps = (driveState.reverseGear ? -1 : 1) * (driveState.speedKmh / 3.6);

    // Strictly gated AI Traffic update (ONLY during Active Driving Gameplay!)
    if (trafficManager && gameplayTrafficActive) {
      var trafficRes = trafficManager.update(dt, nowMs, {
        x: driveState.laneOffset,
        speedMps: busSpeedMps
      });
      var diag = trafficManager.getDiagnostics();
      driveState.roadZone = diag.zone;
      driveState.trafficDensity = diag.density;
      driveState.collisionCount = diag.collisionCount;

      var isBazar = diag.zone === 'bazar';
      for (var bp = 0; bp < bazarPropGroups.length; bp++) {
        bazarPropGroups[bp].visible = isBazar;
      }

      if (trafficRes && trafficRes.collided && trafficRes.collisionInfo) {
        var col = trafficRes.collisionInfo;
        driveState.speedKmh = Math.max(0, driveState.speedKmh - col.speedDropKmh);
        driveState.laneOffset = Math.max(-3.55, Math.min(0.68, driveState.laneOffset + col.lateralPush));
        driveState.lastCollision = col;
        impactShakeTimer = 0.42;
        busSpeedMps = (driveState.reverseGear ? -1 : 1) * (driveState.speedKmh / 3.6);
      }
    } else {
      for (var bpOff = 0; bpOff < bazarPropGroups.length; bpOff++) {
        if (bazarPropGroups[bpOff].visible) bazarPropGroups[bpOff].visible = false;
      }
    }

    // Apply subtle coach lane shift, suspension pitch/roll & impact jolt
    if (activeCoachGroup) {
      var joltX = impactShakeTimer > 0 ? Math.sin(nowMs * 0.055) * 0.06 * (impactShakeTimer / 0.42) : 0;
      activeCoachGroup.position.x = driveState.laneOffset + joltX;
      activeCoachGroup.rotation.z = driveState.steerNorm * Math.min(1, driveState.speedKmh / 65.0) * 0.016;
      activeCoachGroup.rotation.x = (driveState.brake && driveState.speedKmh > 1.0)
        ? 0.008
        : (driveState.throttle && gearSel !== 'N' ? (driveState.reverseGear ? 0.005 : -0.006) : 0.0);
    }

    // Scroll world road markings, trees, streetlights & rotate wheels relative to signed coach speed
    if (Math.abs(busSpeedMps) > 0.05) {
      driveState.wheelSpinAngle = (driveState.wheelSpinAngle + (busSpeedMps / 0.52) * dt) % (Math.PI * 200);
      highwayScrollOffset += busSpeedMps * dt;
      for (var s = 0; s < scrollableWorldProps.length; s++) {
        var prop = scrollableWorldProps[s];
        var span = prop.wrapMax - prop.wrapMin;
        var mod = ((highwayScrollOffset % span) + span) % span;
        var shifted = prop.baseZ - mod;
        while (shifted < prop.wrapMin) shifted += span;
        while (shifted > prop.wrapMax) shifted -= span;
        prop.mesh.position.z = shifted;
      }
    }

    // Push live telemetry to Android Driving HUD (throttled ~10 Hz)
    if (gameplayTrafficActive && global.BDAndroidHud && typeof global.BDAndroidHud.onTelemetry === 'function') {
      if ((nowMs - lastHudPushMs) >= 100) {
        lastHudPushMs = nowMs;
        try {
          global.BDAndroidHud.onTelemetry(JSON.stringify({
            speedKmh: Math.round(driveState.speedKmh),
            gear: driveState.gear,
            roadZone: driveState.roadZone,
            trafficDensity: driveState.trafficDensity,
            collisionCount: driveState.collisionCount,
            lastCollisionType: driveState.lastCollision ? driveState.lastCollision.vehicleType : '',
            activeTrafficCount: trafficManager ? trafficManager.activeVehicles.length : 0
          }));
        } catch (_hudErr) {}
      }
    }

    // Update steering wheel, stalks, cluster needles, wheel spin, & lights on coach
    if (activeCoachGroup && global.BDCoachAsset && global.BDCoachAsset.updateDrivingState) {
      var redrawCluster = (nowMs - lastClusterRedrawMs) >= 120;
      if (redrawCluster) lastClusterRedrawMs = nowMs;
      global.BDCoachAsset.updateDrivingState(activeCoachGroup, {
        steerNorm: driveState.steerNorm,
        throttle: driveState.throttle,
        brake: driveState.brake,
        speedKmh: driveState.speedKmh,
        wheelSpinAngle: driveState.wheelSpinAngle,
        rpm: driveState.rpm,
        fuel: driveState.fuel,
        temp: driveState.temp,
        gear: driveState.gear,
        reverseGear: driveState.reverseGear,
        leftIndicator: driveState.leftIndicator,
        rightIndicator: driveState.rightIndicator,
        hazard: driveState.hazard,
        headlightMode: driveState.headlightMode,
        headlights: driveState.headlights,
        parkingLights: driveState.parkingLights,
        blinkOn: driveState.blinkOn,
        redrawCluster: redrawCluster
      });
    }
  }

  function initShowroom() {
    try {
      if (typeof THREE === 'undefined') {
        loadState = 'error';
        loadErrorMessage = 'Three.js engine failed to load.';
        setStatus(loadErrorMessage, true);
        return;
      }

      var width = Math.max(container.clientWidth || window.innerWidth || 800, 1);
      var height = Math.max(container.clientHeight || window.innerHeight || 400, 1);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        stencil: false,
        powerPreference: 'high-performance'
      });

      try {
        var glCtx = renderer.getContext();
        if (glCtx) {
          var dbgExt = glCtx.getExtension('WEBGL_debug_renderer_info');
          var rawRendererName = dbgExt
            ? String(glCtx.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || '')
            : String(glCtx.getParameter(glCtx.RENDERER) || '');
          isSoftwareRenderer = /swiftshader|llvmpipe|softpipe|software|mesa offscreen/i.test(rawRendererName);
        }
      } catch (_gpuProbeErr) {
        isSoftwareRenderer = false;
      }

      var maxDpr = isSoftwareRenderer ? 1.0 : 1.5;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(width, height, false);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = isSoftwareRenderer ? THREE.BasicShadowMap : THREE.PCFShadowMap;
      renderer.physicallyCorrectLights = true;

      contextLostHandler = function (ev) {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        contextLost = true;
        if (animFrameId !== null) {
          cancelAnimationFrame(animFrameId);
          animFrameId = null;
        }
        setStatus('Restoring 3D graphics context...', false);
      };
      contextRestoredHandler = function () {
        contextLost = false;
        setStatus(null, false);
        mirrorsNeedWarmup = 2;
        if (!isPaused && !isDisposed && animFrameId === null) {
          startLoop();
        }
      };
      renderer.domElement.addEventListener('webglcontextlost', contextLostHandler, false);
      renderer.domElement.addEventListener('webglcontextrestored', contextRestoredHandler, false);

      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0f2544);
      scene.fog = new THREE.FogExp2(0x132d52, 0.0048);

      var pmrem = new THREE.PMREMGenerator(renderer);
      var studioEquirect = createStudioReflectionTexture();
      if (studioEquirect) {
        pmrem.compileEquirectangularShader();
        scene.environment = pmrem.fromEquirectangular(studioEquirect).texture;
        studioEquirect.dispose();
        pmrem.dispose();
      } else if (typeof THREE.RoomEnvironment === 'function') {
        pmrem.compileEquirectangularShader();
        scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      } else {
        pmrem.dispose();
      }

      camera = new THREE.PerspectiveCamera(EXTERIOR_FOV, width / height, 0.25, 240);
      camera.position.set(7.6, 3.2, 8.8);

      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.target.copy(DEFAULT_TARGET);
      controls.enableDamping = true;
      controls.dampingFactor = 0.075;
      controls.enablePan = false;
      controls.enableZoom = true;
      controls.rotateSpeed = 0.78;
      controls.zoomSpeed = 0.85;
      controls.minDistance = 4.2;
      controls.maxDistance = 20.0;
      controls.minPolarAngle = 0.14;
      controls.maxPolarAngle = Math.PI * 0.485;
      controls.update();

      bindDriverLookHandlers(renderer.domElement);
      setupMirrorRenderTargets();

      // Balanced Sky + Studio 3-Point PBR Lighting Rig
      var hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x162238, 1.30);
      scene.add(hemiLight);

      var shadowMapRes = isSoftwareRenderer ? 512 : 1024;
      var keyLight = new THREE.DirectionalLight(0xfffbeb, 2.85);
      keyLight.position.set(11, 16, 13);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = shadowMapRes;
      keyLight.shadow.mapSize.height = shadowMapRes;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 48;
      keyLight.shadow.camera.left = -10;
      keyLight.shadow.camera.right = 10;
      keyLight.shadow.camera.top = 10;
      keyLight.shadow.camera.bottom = -10;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      scene.add(keyLight);

      var rimLight = new THREE.DirectionalLight(0x60a5fa, 1.50);
      rimLight.position.set(-12, 8, -13);
      scene.add(rimLight);

      var frontFill = new THREE.DirectionalLight(0xe0f2fe, 0.95);
      frontFill.position.set(-6, 3.8, 11);
      scene.add(frontFill);

      showroomEnvGroup = buildShowroomStage();
      garageEnvGroup = buildGarageStage();
      gameplayEnvGroup = buildHighwayGameplayStage();
      scene.add(showroomEnvGroup);
      scene.add(garageEnvGroup);
      scene.add(gameplayEnvGroup);

      trafficManager = global.BDTrafficManager ? global.BDTrafficManager.create(scene) : null;
      if (trafficManager) {
        trafficManager.setDensity(requestedTrafficDensity);
        trafficManager.setActive(false);
      }
      setSceneMode(sceneMode);
      loadRealGlbCoach();

      window.addEventListener('resize', handleResize);
      if (typeof ResizeObserver === 'function' && container) {
        resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(container);
      }
      visibilityHandler = function () {
        setPaused(document.hidden);
      };
      document.addEventListener('visibilitychange', visibilityHandler);

      startLoop();
    } catch (err) {
      loadState = 'error';
      loadErrorMessage = err && err.message ? err.message : String(err);
      setStatus('3D Showroom Error: ' + loadErrorMessage, true);
    }
  }

  function handleResize() {
    if (!renderer || !camera || !container || isDisposed) return;
    var w = Math.max(container.clientWidth || window.innerWidth, 1);
    var h = Math.max(container.clientHeight || window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function startLoop() {
    if (isDisposed || isPaused || contextLost || animFrameId !== null) return;
    var lastTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

    function tick() {
      if (isPaused || isDisposed || contextLost) {
        animFrameId = null;
        return;
      }
      animFrameId = requestAnimationFrame(tick);

      try {
        var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        // Smooth passenger door animation
        if (activeCoachGroup && Math.abs(doorTarget - doorCurrent) > 0.002) {
          doorCurrent += (doorTarget - doorCurrent) * Math.min(1, dt * 8.0);
          if (Math.abs(doorTarget - doorCurrent) <= 0.002) doorCurrent = doorTarget;
          if (global.BDCoachAsset && global.BDCoachAsset.setDoorOpen) {
            global.BDCoachAsset.setDoorOpen(activeCoachGroup, doorCurrent);
          }
        }

        stepDrivingSimulation(dt, now);

        if (cameraMode === 'driver') {
          applyDriverViewGaze(now * 0.001);
        } else if (cameraMode === 'chase' && camera) {
          var chaseCoachX = activeCoachGroup && activeCoachGroup.position ? activeCoachGroup.position.x : 0;
          var chaseShake = impactShakeTimer > 0 ? Math.sin(now * 0.07) * 0.14 : 0;
          camera.position.set(chaseCoachX * 0.85 + chaseShake, 4.95, -13.2);
          camera.lookAt(chaseCoachX * 0.92, 2.05, 28.0);
        } else {
          if (cameraTransition && camera && controls) {
            cameraTransition.progress = Math.min(1, cameraTransition.progress + 0.065);
            var t = 1 - Math.pow(1 - cameraTransition.progress, 3);
            camera.position.lerpVectors(cameraTransition.startPos, cameraTransition.endPos, t);
            controls.target.lerpVectors(cameraTransition.startTarget, cameraTransition.endTarget, t);
            if (cameraTransition.progress >= 1) {
              cameraTransition = null;
            }
          }
          if (controls) controls.update();
        }

        if (renderer && scene && camera) {
          // Staggered Mirror RenderTarget Pass (strictly max 1 mirror pass per frame; active continuously ONLY in Driver View)
          if (activeCoachGroup && leftMirrorRT && rightMirrorRT) {
            if (mirrorsNeedWarmup > 0) {
              updateMirrorRenderPass(mirrorsNeedWarmup === 2 ? 'left' : 'right');
              mirrorsNeedWarmup--;
            } else if (sceneMode === 'gameplay' && cameraMode === 'driver') {
              mirrorRenderFrame = (mirrorRenderFrame + 1) % 2;
              updateMirrorRenderPass(mirrorRenderFrame === 0 ? 'left' : 'right');
            }
          }
          renderer.render(scene, camera);
        }
      } catch (_tickErr) {}
    }
    tick();
  }

  function animateCameraTo(posVec, targetVec) {
    if (!camera || !controls) return;
    cameraTransition = {
      startPos: camera.position.clone(),
      endPos: posVec.clone(),
      startTarget: controls.target.clone(),
      endTarget: (targetVec || DEFAULT_TARGET).clone(),
      progress: 0
    };
  }

  function setSceneMode(mode) {
    var m = String(mode || 'showroom').toLowerCase();
    if (m !== 'showroom' && m !== 'garage' && m !== 'gameplay') {
      m = 'showroom';
    }
    sceneMode = m;

    if (showroomEnvGroup) showroomEnvGroup.visible = (m === 'showroom');
    if (garageEnvGroup) garageEnvGroup.visible = (m === 'garage');
    if (gameplayEnvGroup) gameplayEnvGroup.visible = (m === 'gameplay');

    if (scene) {
      if (m === 'showroom') {
        scene.background = new THREE.Color(0x9eb4c8);
        scene.fog = new THREE.FogExp2(0x9eb4c8, 0.0045);
      } else if (m === 'garage') {
        scene.background = new THREE.Color(0x111822);
        scene.fog = new THREE.FogExp2(0x111822, 0.0085);
      } else {
        scene.background = new THREE.Color(0x0f2544);
        scene.fog = new THREE.FogExp2(0x132d52, 0.0048);
      }
    }

    if (m !== 'gameplay') {
      setGameplayTrafficActive(false);
      highwayScrollOffset = 0;
      driveState.wheelSpinAngle = 0;
      for (var sp = 0; sp < scrollableWorldProps.length; sp++) {
        scrollableWorldProps[sp].mesh.position.z = scrollableWorldProps[sp].baseZ;
      }
      if (activeCoachGroup) {
        activeCoachGroup.position.set(0, 0, 0);
        activeCoachGroup.rotation.set(0, 0, 0);
      }
      if (cameraMode === 'driver' || cameraMode === 'chase') {
        setCameraAngle('three_quarter');
      }
    }
    return sceneMode;
  }

  function enterDriverCamera() {
    if (sceneMode !== 'gameplay') return;
    cameraMode = 'driver';
    cameraTransition = null;
    driverDragActive = false;
    activeDriverPointerId = null;
    driverYaw = DEFAULT_DRIVER_YAW;
    driverPitch = DEFAULT_DRIVER_PITCH;
    mirrorsNeedWarmup = 2;
    if (controls) {
      controls.enabled = false;
      controls.autoRotate = false;
    }
    if (camera) {
      camera.fov = DRIVER_FOV;
      camera.near = 0.08;
      camera.updateProjectionMatrix();
      applyDriverViewGaze(0);
    }
    if (activeCoachGroup && global.BDCoachAsset && global.BDCoachAsset.setDriverAvatarVisible) {
      global.BDCoachAsset.setDriverAvatarVisible(activeCoachGroup, false);
    }
  }

  function getResponsiveCameraPos(basePos) {
    if (!camera || !camera.aspect || camera.aspect >= 1.35) {
      return basePos.clone();
    }
    var scale = Math.min(1.26, 1.35 / Math.max(0.65, camera.aspect));
    var offset = basePos.clone().sub(DEFAULT_TARGET);
    offset.x *= scale;
    offset.z *= scale;
    return DEFAULT_TARGET.clone().add(offset);
  }

  function exitDriverCameraToExterior() {
    driverDragActive = false;
    activeDriverPointerId = null;
    driveState.throttle = false;
    driveState.brake = false;
    driveState.steerInput = 0;
    if ((cameraMode === 'driver' || cameraMode === 'chase') && camera) {
      camera.fov = EXTERIOR_FOV;
      camera.near = 0.25;
      camera.updateProjectionMatrix();
      var extPos = getResponsiveCameraPos(new THREE.Vector3(7.6, 3.2, 8.8));
      camera.position.copy(extPos);
    }
    if (controls) {
      controls.enabled = true;
      controls.autoRotate = false;
    }
    if (activeCoachGroup && global.BDCoachAsset && global.BDCoachAsset.setDriverAvatarVisible) {
      global.BDCoachAsset.setDriverAvatarVisible(activeCoachGroup, true);
    }
  }

  function setCameraAngle(preset) {
    var key = String(preset || '').toLowerCase();
    var cy = DEFAULT_TARGET.y;
    var isDrivingCamRequest = (
      key === 'driver' || key === 'interior' || key === 'cockpit' ||
      key === 'driver_view' || key === 'chase' || key === 'driving_chase'
    );

    // Strictly block Driver/Chase driving views inside Shop (Showroom) & Garage!
    if (isDrivingCamRequest && sceneMode !== 'gameplay') {
      key = 'three_quarter';
      isDrivingCamRequest = false;
    }

    if (key === 'driver' || key === 'interior' || key === 'cockpit' || key === 'driver_view') {
      enterDriverCamera();
      return;
    }

    if (key === 'chase' || key === 'driving_chase') {
      cameraMode = 'chase';
      cameraTransition = null;
      driverDragActive = false;
      activeDriverPointerId = null;
      if (controls) {
        controls.enabled = false;
        controls.autoRotate = false;
      }
      if (camera) {
        camera.fov = 56;
        camera.near = 0.25;
        camera.updateProjectionMatrix();
        var cx = activeCoachGroup && activeCoachGroup.position ? activeCoachGroup.position.x : 0;
        camera.position.set(cx * 0.85, 4.95, -13.2);
        camera.lookAt(cx * 0.92, 2.05, 28.0);
      }
      if (activeCoachGroup && global.BDCoachAsset && global.BDCoachAsset.setDriverAvatarVisible) {
        global.BDCoachAsset.setDriverAvatarVisible(activeCoachGroup, true);
      }
      return;
    }

    exitDriverCameraToExterior();

    if (key === 'front') {
      cameraMode = 'front';
      animateCameraTo(getResponsiveCameraPos(new THREE.Vector3(0.0, cy + 0.45, 10.6)), DEFAULT_TARGET);
    } else if (key === 'left' || key === 'side') {
      cameraMode = 'left';
      animateCameraTo(getResponsiveCameraPos(new THREE.Vector3(11.6, cy + 0.55, 0.9)), DEFAULT_TARGET);
    } else if (key === 'right') {
      cameraMode = 'right';
      animateCameraTo(getResponsiveCameraPos(new THREE.Vector3(-11.6, cy + 0.55, 0.9)), DEFAULT_TARGET);
    } else if (key === 'rear') {
      cameraMode = 'rear';
      animateCameraTo(getResponsiveCameraPos(new THREE.Vector3(0.0, cy + 0.68, -10.8)), DEFAULT_TARGET);
    } else {
      cameraMode = 'three_quarter';
      animateCameraTo(getResponsiveCameraPos(new THREE.Vector3(7.6, cy + 1.35, 8.8)), DEFAULT_TARGET);
    }
  }

  function zoomBy(factor) {
    if (!camera) return;
    if (cameraMode === 'driver') {
      camera.fov = Math.max(75, Math.min(88, camera.fov * factor));
      camera.updateProjectionMatrix();
      return;
    }
    if (!controls) return;
    cameraTransition = null;
    var offset = camera.position.clone().sub(controls.target);
    var nextDist = Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor));
    offset.setLength(nextDist);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }

  function setDoorOpen(open) {
    doorTarget = (typeof open === 'boolean') ? (open ? 1.0 : 0.0) : Math.max(0, Math.min(1, Number(open) || 0));
    return doorTarget > 0.5;
  }

  function toggleDoor() {
    return setDoorOpen(doorTarget < 0.5);
  }

  function setLicensePlate(plateData) {
    pendingPlateData = plateData;
    if (activeCoachGroup && global.BDCoachAsset && global.BDCoachAsset.setLicensePlate) {
      global.BDCoachAsset.setLicensePlate(activeCoachGroup, plateData);
    }
  }

  function setCoachConfig(cfgInput) {
    if (!cfgInput) return;
    var cfg = cfgInput;
    if (typeof cfgInput === 'string') {
      try {
        cfg = JSON.parse(cfgInput);
      } catch (_e) {
        return;
      }
    }
    pendingCoachConfig = cfg;
    if (activeCoachGroup && global.BDCoachAsset && global.BDCoachAsset.setLiveryConfig) {
      global.BDCoachAsset.setLiveryConfig(activeCoachGroup, cfg);
    }
    if (cfg && cfg.bannerText) {
      pendingBannerText = String(cfg.bannerText);
      if (activeCoachGroup && global.BDCoachAsset && global.BDCoachAsset.updateDestinationBanner) {
        global.BDCoachAsset.updateDestinationBanner(activeCoachGroup, pendingBannerText);
      }
    }
    if (cfg && cfg.licensePlate) {
      setLicensePlate(cfg.licensePlate);
    } else if (cfg && cfg.id && OPERATOR_PLATES[cfg.id]) {
      setLicensePlate(OPERATOR_PLATES[cfg.id]);
    }
  }

  function setSteering(value) {
    if (sceneMode !== 'gameplay') return 0;
    driveState.steerInput = Math.max(-1, Math.min(1, Number(value) || 0));
    return driveState.steerInput;
  }

  function setThrottle(active) {
    if (sceneMode !== 'gameplay') return false;
    driveState.throttle = !!active;
    if (driveState.throttle) driveState.brake = false;
    return driveState.throttle;
  }

  function setBrake(active) {
    if (sceneMode !== 'gameplay') return false;
    driveState.brake = !!active;
    if (driveState.brake) driveState.throttle = false;
    return driveState.brake;
  }

  function toggleLeftIndicator(explicit) {
    driveState.leftIndicator = (typeof explicit === 'boolean') ? explicit : !driveState.leftIndicator;
    if (driveState.leftIndicator) {
      driveState.rightIndicator = false;
      driveState.hazard = false;
    }
    return driveState.leftIndicator;
  }

  function toggleRightIndicator(explicit) {
    driveState.rightIndicator = (typeof explicit === 'boolean') ? explicit : !driveState.rightIndicator;
    if (driveState.rightIndicator) {
      driveState.leftIndicator = false;
      driveState.hazard = false;
    }
    return driveState.rightIndicator;
  }

  function toggleHazard(explicit) {
    driveState.hazard = (typeof explicit === 'boolean') ? explicit : !driveState.hazard;
    if (driveState.hazard) {
      driveState.leftIndicator = false;
      driveState.rightIndicator = false;
    }
    return driveState.hazard;
  }

  function setGear(gear) {
    var g = String(gear || 'D').toUpperCase();
    if (g !== 'R' && g !== 'N' && g !== 'D') {
      g = 'D';
    }
    driveState.gearSelector = g;
    driveState.reverseGear = (g === 'R');
    if (g === 'N') {
      driveState.gear = 'N';
    } else if (g === 'R') {
      driveState.gear = 'R';
    } else if (driveState.speedKmh < 1.2) {
      driveState.gear = 'D1';
    }
    return driveState.gearSelector;
  }

  function setHeadlightMode(mode) {
    var m = String(mode || 'low').toLowerCase();
    if (m !== 'off' && m !== 'low' && m !== 'high') {
      m = 'low';
    }
    driveState.headlightMode = m;
    driveState.headlights = (m !== 'off');
    return driveState.headlightMode;
  }

  function toggleHeadlights(explicit) {
    var nextOn = (typeof explicit === 'boolean') ? explicit : !driveState.headlights;
    driveState.headlights = nextOn;
    driveState.headlightMode = nextOn ? (driveState.headlightMode === 'high' ? 'high' : 'low') : 'off';
    return driveState.headlights;
  }

  function toggleParkingLights(explicit) {
    driveState.parkingLights = (typeof explicit === 'boolean') ? explicit : !driveState.parkingLights;
    return driveState.parkingLights;
  }

  function setGameplayTrafficActive(enabled) {
    gameplayTrafficActive = (sceneMode === 'gameplay') && !!enabled;
    if (!gameplayTrafficActive) {
      driveState.speedKmh = 0;
      driveState.wheelSpinAngle = 0;
      driveState.throttle = false;
      driveState.brake = false;
      driveState.steerInput = 0;
      driveState.steerNorm = 0;
      driveState.laneOffset = 0;
      driveState.reverseGear = (driveState.gearSelector === 'R');
      driveState.collisionCount = 0;
      driveState.lastCollision = null;
      impactShakeTimer = 0;
    }
    if (trafficManager) {
      trafficManager.setDensity(requestedTrafficDensity);
      trafficManager.setActive(gameplayTrafficActive);
    }
    return gameplayTrafficActive;
  }

  function setTrafficDensity(level) {
    requestedTrafficDensity = String(level || 'medium').toLowerCase();
    driveState.trafficDensity = requestedTrafficDensity;
    if (trafficManager) {
      trafficManager.setDensity(requestedTrafficDensity);
    }
    return requestedTrafficDensity;
  }

  function getTrafficDiagnostics() {
    if (!trafficManager) {
      return {
        active: false,
        gameplayTrafficActive: gameplayTrafficActive,
        activeCount: 0,
        counts: { bus: 0, rickshaw: 0, easybike: 0, truck: 0 },
        zone: 'highway',
        density: requestedTrafficDensity,
        outOfRoadCount: 0,
        overlapCount: 0,
        stuckCount: 0,
        collisionCount: 0
      };
    }
    var diag = trafficManager.getDiagnostics();
    diag.gameplayTrafficActive = gameplayTrafficActive;
    return diag;
  }

  function getDrivingState() {
    return {
      sceneMode: sceneMode,
      steerInput: driveState.steerInput,
      steerNorm: +driveState.steerNorm.toFixed(2),
      throttle: driveState.throttle,
      brake: driveState.brake,
      speedKmh: Math.round(driveState.speedKmh),
      speedMps: +(((driveState.reverseGear ? -1 : 1) * (driveState.speedKmh / 3.6)).toFixed(2)),
      wheelSpinAngle: +driveState.wheelSpinAngle.toFixed(3),
      rpm: Math.round(driveState.rpm),
      gearSelector: driveState.gearSelector,
      gear: driveState.gear,
      reverseGear: driveState.reverseGear,
      leftIndicator: driveState.leftIndicator,
      rightIndicator: driveState.rightIndicator,
      hazard: driveState.hazard,
      headlightMode: driveState.headlightMode,
      headlights: driveState.headlights,
      parkingLights: driveState.parkingLights,
      mirrorsActive: !!(leftMirrorRT && rightMirrorRT),
      gameplayTrafficActive: gameplayTrafficActive,
      roadZone: driveState.roadZone,
      trafficDensity: driveState.trafficDensity,
      collisionCount: driveState.collisionCount,
      driverYawDeg: Math.round((driverYaw * 180) / Math.PI)
    };
  }

  function getStatus() {
    var camPos = camera ? { x: +camera.position.x.toFixed(2), y: +camera.position.y.toFixed(2), z: +camera.position.z.toFixed(2) } : null;
    return {
      ready: loadState === 'loaded' && !!activeCoachGroup,
      sceneMode: sceneMode,
      loadState: loadState,
      error: loadErrorMessage,
      meshCount: glbMeta.meshCount,
      textureCount: glbMeta.textureCount,
      triangleCount: glbMeta.triangleCount,
      cameraMode: cameraMode,
      fov: camera ? camera.fov : null,
      cameraPosition: camPos,
      doorOpen: doorTarget > 0.5,
      stageVisibility: {
        showroom: !!(showroomEnvGroup && showroomEnvGroup.visible),
        garage: !!(garageEnvGroup && garageEnvGroup.visible),
        gameplay: !!(gameplayEnvGroup && gameplayEnvGroup.visible)
      },
      driving: getDrivingState(),
      traffic: getTrafficDiagnostics()
    };
  }

  function setPaused(paused) {
    if (isDisposed) return false;
    isPaused = !!paused || (typeof document !== 'undefined' && !!document.hidden);
    if (isPaused) {
      if (animFrameId !== null) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
    } else if (!contextLost && animFrameId === null) {
      startLoop();
    }
    return isPaused;
  }

  function disposeMaterialResource(mat) {
    if (!mat) return;
    var slots = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap'];
    for (var s = 0; s < slots.length; s++) {
      var tex = mat[slots[s]];
      if (tex && typeof tex.dispose === 'function' && tex !== (leftMirrorRT && leftMirrorRT.texture) && tex !== (rightMirrorRT && rightMirrorRT.texture)) {
        tex.dispose();
      }
    }
    if (typeof mat.dispose === 'function') {
      mat.dispose();
    }
  }

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    isPaused = true;
    if (animFrameId !== null) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    try {
      window.removeEventListener('resize', handleResize);
      if (driverMoveHandler) window.removeEventListener('pointermove', driverMoveHandler);
      if (driverUpHandler) {
        window.removeEventListener('pointerup', driverUpHandler);
        window.removeEventListener('pointercancel', driverUpHandler);
      }
      if (visibilityHandler && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', visibilityHandler);
      }
      if (resizeObserver && typeof resizeObserver.disconnect === 'function') {
        resizeObserver.disconnect();
      }
    } catch (_evErr) {}

    try {
      if (trafficManager && typeof trafficManager.setActive === 'function') {
        trafficManager.setActive(false);
      }
    } catch (_tmErr) {}

    if (leftMirrorRT && typeof leftMirrorRT.dispose === 'function') {
      leftMirrorRT.dispose();
    }
    if (rightMirrorRT && typeof rightMirrorRT.dispose === 'function') {
      rightMirrorRT.dispose();
    }
    leftMirrorRT = null;
    rightMirrorRT = null;

    if (scene) {
      try {
        scene.traverse(function (obj) {
          if (obj.geometry && typeof obj.geometry.dispose === 'function') {
            obj.geometry.dispose();
          }
          if (obj.material) {
            if (Array.isArray(obj.material)) {
              for (var i = 0; i < obj.material.length; i++) {
                disposeMaterialResource(obj.material[i]);
              }
            } else {
              disposeMaterialResource(obj.material);
            }
          }
        });
        if (scene.environment && typeof scene.environment.dispose === 'function') {
          scene.environment.dispose();
        }
      } catch (_scErr) {}
    }

    if (controls && typeof controls.dispose === 'function') {
      controls.dispose();
    }
    controls = null;

    if (renderer) {
      try {
        if (renderer.domElement) {
          if (contextLostHandler) renderer.domElement.removeEventListener('webglcontextlost', contextLostHandler);
          if (contextRestoredHandler) renderer.domElement.removeEventListener('webglcontextrestored', contextRestoredHandler);
        }
        var glCtx = renderer.getContext ? renderer.getContext() : null;
        renderer.dispose();
        if (glCtx) {
          var loseExt = glCtx.getExtension('WEBGL_lose_context');
          if (loseExt && typeof loseExt.loseContext === 'function') {
            loseExt.loseContext();
          }
        }
      } catch (_glErr) {}
    }
    renderer = null;
    scene = null;
    camera = null;
    activeCoachGroup = null;
  }

  function resetCamera() {
    if (sceneMode === 'gameplay') {
      if (cameraMode === 'chase') {
        setCameraAngle('chase');
      } else {
        enterDriverCamera();
      }
      return;
    }
    setCameraAngle('three_quarter');
  }

  global.BDShowroom = {
    setSceneMode: setSceneMode,
    getSceneMode: function () { return sceneMode; },
    setCoachConfig: setCoachConfig,
    setCameraAngle: setCameraAngle,
    setDoorOpen: setDoorOpen,
    toggleDoor: toggleDoor,
    setLicensePlate: setLicensePlate,
    setSteering: setSteering,
    setThrottle: setThrottle,
    setBrake: setBrake,
    setGear: setGear,
    setHeadlightMode: setHeadlightMode,
    toggleLeftIndicator: toggleLeftIndicator,
    toggleRightIndicator: toggleRightIndicator,
    toggleHazard: toggleHazard,
    toggleHeadlights: toggleHeadlights,
    toggleParkingLights: toggleParkingLights,
    setGameplayTrafficActive: setGameplayTrafficActive,
    setTrafficDensity: setTrafficDensity,
    getTrafficDiagnostics: getTrafficDiagnostics,
    getDrivingState: getDrivingState,
    zoomIn: function () { zoomBy(0.78); },
    zoomOut: function () { zoomBy(1.25); },
    resetCamera: resetCamera,
    setPaused: setPaused,
    dispose: dispose,
    getStatus: getStatus
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initShowroom);
  } else {
    initShowroom();
  }
})(window);
