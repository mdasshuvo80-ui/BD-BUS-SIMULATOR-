/**
 * BD Bus Simulator — Bangladesh AI Road Traffic System
 *
 * Implements 4 authentic Bangladeshi road vehicle classes inspired by local Dhaka/intercity
 * highways & bazars, built with pooled Three.js geometry and shared materials for smooth
 * Android WebGL performance:
 *   - 'bus'      : Intercity & Dhaka Metro Coaches (Alif, Akota, Grameen, Shohagh, Green Line)
 *   - 'truck'    : Decorated Bangladeshi Cargo Truck (Tata LPT style, floral crown, "আল্লাহর দয়া" & "বাংলাদেশ পরিবহন")
 *   - 'easybike' : 3-wheel Electric Easybike / Auto-Rickshaw with canopy, windshield & handlebars
 *   - 'rickshaw' : 3-wheel Traditional Pedal Cycle Rickshaw with spoked wheels, puller & pleated hood
 *
 * Strictly gated: inactive (zero vehicles visible or updating) in Main Menu, Shop, and Garage.
 * Activates ONLY when Driving Gameplay is explicitly started and clears cleanly on exit.
 */
(function (global) {
  'use strict';

  var LANE_CENTERS = [-3.35, 0.35, 4.25, 7.75];
  var LANE_DIRS = [1, 1, -1, -1]; // +1 = Player forward (+Z), -1 = Oncoming (-Z)

  var VEHICLE_SPECS = {
    bus: {
      type: 'bus',
      halfW: 1.24,
      halfL: 5.25,
      height: 3.55,
      mass: 11.5,
      minSpeed: 13.5,
      maxSpeed: 19.5,
      allowedLanes: [0, 1, 2, 3],
      canOvertake: true
    },
    truck: {
      type: 'truck',
      halfW: 1.18,
      halfL: 3.70,
      height: 3.25,
      mass: 9.0,
      minSpeed: 10.5,
      maxSpeed: 15.2,
      allowedLanes: [0, 1, 2, 3],
      canOvertake: true
    },
    easybike: {
      type: 'easybike',
      halfW: 0.66,
      halfL: 1.42,
      height: 1.88,
      mass: 1.2,
      minSpeed: 7.0,
      maxSpeed: 10.2,
      allowedLanes: [0, 3],
      canOvertake: true
    },
    rickshaw: {
      type: 'rickshaw',
      halfW: 0.56,
      halfL: 1.22,
      height: 1.82,
      mass: 0.45,
      minSpeed: 3.4,
      maxSpeed: 5.2,
      allowedLanes: [0, 3],
      canOvertake: false
    }
  };

  var PLAYER_HALF_W = 1.26;
  var PLAYER_HALF_L = 5.95;

  var DENSITY_TARGETS = {
    low: { highway: 7, bazar: 10 },
    medium: { highway: 12, bazar: 16 },
    high: { highway: 18, bazar: 22 }
  };

  var BUS_VARIANTS = [
    {
      name: 'আলিফ এন্টারপ্রাইজ',
      sub: 'DHAKA METRO',
      primary: '#7f1d1d',
      secondary: '#fef3c7',
      stripe: '#d97706',
      roof: '#f1f5f9',
      plate: 'ঢাকা মেট্রো-ব ১৪-২৮১১'
    },
    {
      name: 'গ্রামীণ ট্রাভেলস',
      sub: 'AC COACH',
      primary: '#f8fafc',
      secondary: '#1d4ed8',
      stripe: '#0284c7',
      roof: '#e2e8f0',
      plate: 'ঢাকা মেট্রো-ব ১৫-৪৪০২'
    },
    {
      name: 'একতা পরিবহন',
      sub: 'DHAKA → BOGURA',
      primary: '#065f46',
      secondary: '#f8fafc',
      stripe: '#dc2626',
      roof: '#cbd5e1',
      plate: 'ঢাকা মেট্রো-ব ১১-৭৩৯৫'
    },
    {
      name: 'সোহাগ এলিট',
      sub: 'NON-STOP',
      primary: '#ea580c',
      secondary: '#ffffff',
      stripe: '#1e293b',
      roof: '#f8fafc',
      plate: 'ঢাকা মেট্রো-ব ১৫-৬১৮০'
    },
    {
      name: 'গ্রিন লাইন',
      sub: 'EXPRESS',
      primary: '#15803d',
      secondary: '#facc15',
      stripe: '#fef08a',
      roof: '#e2e8f0',
      plate: 'ঢাকা মেট্রো-ব ১৫-৯১০৪'
    }
  ];

  var TRUCK_VARIANTS = [
    {
      cab: '#facc15',
      bed: '#1d4ed8',
      trim: '#fef08a',
      crownBg: '#38bdf8',
      plate: 'ঢাকা মেট্রো-ট ১৪-৭৩৫১'
    },
    {
      cab: '#f97316',
      bed: '#047857',
      trim: '#fde047',
      crownBg: '#f43f5e',
      plate: 'ঢাকা মেট্রো-ট ১১-৫৮২০'
    },
    {
      cab: '#ef4444',
      bed: '#1e3a8a',
      trim: '#f8fafc',
      crownBg: '#22c55e',
      plate: 'ঢাকা মেট্রো-ট ১৩-৯৯৪২'
    }
  ];

  var EASYBIKE_VARIANTS = [
    { body: '#15803d', canopy: '#14532d', trim: '#facc15' },
    { body: '#1d4ed8', canopy: '#1e3a8a', trim: '#e0f2fe' },
    { body: '#b91c1c', canopy: '#7f1d1d', trim: '#fef08a' },
    { body: '#ca8a04', canopy: '#422006', trim: '#fef9c3' }
  ];

  var RICKSHAW_VARIANTS = [
    { frame: '#14532d', seat: '#dc2626', hoodStripes: ['#dc2626', '#facc15', '#16a34a', '#2563eb'] },
    { frame: '#1e3a8a', seat: '#2563eb', hoodStripes: ['#ec4899', '#facc15', '#06b6d4', '#16a34a'] },
    { frame: '#7f1d1d', seat: '#15803d', hoodStripes: ['#ef4444', '#ffffff', '#15803d', '#f59e0b'] }
  ];

  function hasCanvasDocument() {
    return typeof document !== 'undefined' && typeof document.createElement === 'function';
  }

  function makeCanvasTexture(width, height, drawFn) {
    if (!hasCanvasDocument()) return null;
    var canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext('2d');
    if (ctx && drawFn) drawFn(ctx, width, height);
    var tex = new THREE.CanvasTexture(canvas);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function createSharedResources() {
    var mats = {
      tire: new THREE.MeshStandardMaterial({ color: 0x151922, roughness: 0.88, metalness: 0.08 }),
      rim: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 }),
      chassisDark: new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.75, metalness: 0.32 }),
      woodPlank: new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9, metalness: 0.02 }),
      glassDark: new THREE.MeshStandardMaterial({
        color: 0x0b1628,
        roughness: 0.08,
        metalness: 0.25,
        transparent: true,
        opacity: 0.82
      }),
      driverSkin: new THREE.MeshStandardMaterial({ color: 0xa1623b, roughness: 0.72 }),
      driverShirt: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 }),
      driverLungi: new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.85 }),
      headlightOn: new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
      headlightOff: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3 }),
      plateGreen: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 }),
      spokesDark: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.65 })
    };

    var geoms = {
      busWheel: new THREE.CylinderGeometry(0.49, 0.49, 0.30, 14),
      busRim: new THREE.CylinderGeometry(0.27, 0.27, 0.32, 10),
      truckWheel: new THREE.CylinderGeometry(0.46, 0.46, 0.28, 14),
      truckRim: new THREE.CylinderGeometry(0.25, 0.25, 0.30, 10),
      easyWheel: new THREE.CylinderGeometry(0.23, 0.23, 0.14, 12),
      easyRim: new THREE.CylinderGeometry(0.12, 0.12, 0.15, 8),
      rickshawTire: new THREE.TorusGeometry(0.32, 0.036, 7, 16),
      rickshawHub: new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8)
    };
    geoms.busWheel.rotateZ(Math.PI / 2);
    geoms.busRim.rotateZ(Math.PI / 2);
    geoms.truckWheel.rotateZ(Math.PI / 2);
    geoms.truckRim.rotateZ(Math.PI / 2);
    geoms.easyWheel.rotateZ(Math.PI / 2);
    geoms.easyRim.rotateZ(Math.PI / 2);
    geoms.rickshawTire.rotateY(Math.PI / 2);
    geoms.rickshawHub.rotateZ(Math.PI / 2);

    return { mats: mats, geoms: geoms };
  }

  function makeLightClusterMats() {
    return {
      tailMat: new THREE.MeshBasicMaterial({ color: 0xb91c1c }),
      brakeMat: new THREE.MeshBasicMaterial({ color: 0x991b1b }),
      leftIndMat: new THREE.MeshBasicMaterial({ color: 0x78350f }),
      rightIndMat: new THREE.MeshBasicMaterial({ color: 0x78350f })
    };
  }

  function addWheel(parent, wheelGeo, rimGeo, mats, x, y, z, wheelList) {
    var wg = new THREE.Group();
    wg.position.set(x, y, z);
    var tire = new THREE.Mesh(wheelGeo, mats.tire);
    var rim = new THREE.Mesh(rimGeo, mats.rim);
    wg.add(tire);
    wg.add(rim);
    parent.add(wg);
    if (wheelList) wheelList.push(wg);
    return wg;
  }

  function addSpokedWheel(parent, geoms, mats, x, y, z, wheelList) {
    var wg = new THREE.Group();
    wg.position.set(x, y, z);
    var tire = new THREE.Mesh(geoms.rickshawTire, mats.tire);
    var hub = new THREE.Mesh(geoms.rickshawHub, mats.chrome);
    wg.add(tire);
    wg.add(hub);
    for (var s = 0; s < 4; s++) {
      var spoke = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.60, 0.015), mats.spokesDark);
      spoke.rotation.x = (s * Math.PI) / 4;
      wg.add(spoke);
    }
    parent.add(wg);
    if (wheelList) wheelList.push(wg);
    return wg;
  }

  // ---------------------------------------------------------------------------
  // 1. BANGLADESH INTERCITY BUS BUILDER
  // ---------------------------------------------------------------------------
  function buildAiBus(variantIdx, shared) {
    var v = BUS_VARIANTS[variantIdx % BUS_VARIANTS.length];
    var mats = shared.mats;
    var geoms = shared.geoms;
    var lights = makeLightClusterMats();
    var wheels = [];

    var root = new THREE.Group();

    var sideTex = makeCanvasTexture(512, 192, function (ctx, w, h) {
      ctx.fillStyle = v.primary;
      ctx.fillRect(0, 0, w, h);

      // Sweeping secondary swoop along lower side
      ctx.fillStyle = v.secondary;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.52);
      ctx.bezierCurveTo(w * 0.35, h * 0.72, w * 0.68, h * 0.44, w, h * 0.62);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Dynamic accent ribbon
      ctx.fillStyle = v.stripe;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.68);
      ctx.bezierCurveTo(w * 0.40, h * 0.85, w * 0.70, h * 0.56, w, h * 0.74);
      ctx.lineTo(w, h * 0.84);
      ctx.bezierCurveTo(w * 0.70, h * 0.66, w * 0.40, h * 0.94, 0, h * 0.78);
      ctx.closePath();
      ctx.fill();

      // Luggage locker shutlines
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 2;
      for (var sx = 120; sx <= 390; sx += 66) {
        ctx.beginPath();
        ctx.moveTo(sx, h * 0.66);
        ctx.lineTo(sx, h - 8);
        ctx.stroke();
      }

      // Operator name banner along body waist
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.name, w * 0.52, h * 0.62);
    });

    var destTex = makeCanvasTexture(256, 48, function (ctx, w, h) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.name + ' • ' + v.sub, w / 2, 31);
    });

    var bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: sideTex,
      roughness: 0.24,
      metalness: 0.28,
      envMapIntensity: 1.25
    });
    var primaryMat = new THREE.MeshStandardMaterial({
      color: v.primary,
      roughness: 0.24,
      metalness: 0.30,
      envMapIntensity: 1.25
    });
    var roofMat = new THREE.MeshStandardMaterial({ color: v.roof, roughness: 0.42, metalness: 0.18 });

    // Lower skirt + wheel-arch belt
    var skirt = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.98, 10.38), primaryMat);
    skirt.position.set(0, 0.88, 0);
    root.add(skirt);

    // Main side-liveried coach body
    var mainBody = new THREE.Mesh(new THREE.BoxGeometry(2.46, 1.38, 10.42), bodyMat);
    mainBody.position.set(0, 1.56, 0);
    root.add(mainBody);

    // Upper window pillars & recessed window glazing band
    var upperFrame = new THREE.Mesh(new THREE.BoxGeometry(2.44, 1.24, 10.30), primaryMat);
    upperFrame.position.set(0, 2.74, -0.04);
    root.add(upperFrame);

    var sideGlass = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.98, 9.55), mats.glassDark);
    sideGlass.position.set(0, 2.74, -0.05);
    root.add(sideGlass);

    // Vertical window mullions so coach doesn't look like a solid block
    for (var wz = -4.2; wz <= 4.2; wz += 1.2) {
      var mullion = new THREE.Mesh(new THREE.BoxGeometry(2.50, 1.02, 0.08), mats.chassisDark);
      mullion.position.set(0, 2.74, wz);
      root.add(mullion);
    }

    // Sculpted chamfered roof + AC pod + roof hatches
    var roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.20, 10.12), roofMat);
    roofCap.position.set(0, 3.42, -0.06);
    root.add(roofCap);

    var acPod = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 3.6), roofMat);
    acPod.position.set(0, 3.60, -0.4);
    root.add(acPod);

    // Sculpted front nose, windshield, grille, bumper & LED destination board
    var frontWindshield = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.26, 0.14), mats.glassDark);
    frontWindshield.position.set(0, 2.58, 5.18);
    frontWindshield.rotation.x = -0.10;
    root.add(frontWindshield);

    var destBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.26),
      new THREE.MeshBasicMaterial({ map: destTex || null, color: 0xffffff })
    );
    destBoard.position.set(0, 3.10, 5.20);
    root.add(destBoard);

    var frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.44, 0.26), primaryMat);
    frontBumper.position.set(0, 0.62, 5.18);
    root.add(frontBumper);

    var grille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.34, 0.08), mats.chassisDark);
    grille.position.set(0, 1.02, 5.23);
    root.add(grille);

    // Side mirrors on slender arms
    [-1.34, 1.34].forEach(function (mx) {
      var arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.08), mats.chassisDark);
      arm.position.set(mx * 0.94, 2.65, 5.12);
      root.add(arm);
      var mir = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.16), mats.chassisDark);
      mir.position.set(mx, 2.48, 5.18);
      root.add(mir);
    });

    // Rear window, engine louver & Bangladeshi green plate
    var rearGlass = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.88, 0.08), mats.glassDark);
    rearGlass.position.set(0, 2.74, -5.22);
    root.add(rearGlass);

    var plateFront = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.04), mats.plateGreen);
    plateFront.position.set(0, 0.56, 5.32);
    root.add(plateFront);
    var plateRear = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.04), mats.plateGreen);
    plateRear.position.set(0, 0.64, -5.26);
    root.add(plateRear);

    // Headlights, Brake lights, Tail lights & Amber Left/Right Indicators
    [-0.92, 0.92].forEach(function (lx) {
      var head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), mats.headlightOn);
      head.position.set(lx, 0.96, 5.26);
      root.add(head);

      var tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.06), lights.tailMat);
      tail.position.set(lx, 1.02, -5.24);
      root.add(tail);

      var brake = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.06), lights.brakeMat);
      brake.position.set(lx, 1.32, -5.24);
      root.add(brake);
    });

    var indFL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), lights.leftIndMat);
    indFL.position.set(1.15, 0.96, 5.25);
    var indRL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.06), lights.leftIndMat);
    indRL.position.set(1.12, 1.02, -5.24);
    var indFR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), lights.rightIndMat);
    indFR.position.set(-1.15, 0.96, 5.25);
    var indRR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.06), lights.rightIndMat);
    indRR.position.set(-1.12, 1.02, -5.24);
    root.add(indFL, indRL, indFR, indRR);

    // 4 Coach Wheels
    addWheel(root, geoms.busWheel, geoms.busRim, mats, -1.10, 0.49, 3.15, wheels);
    addWheel(root, geoms.busWheel, geoms.busRim, mats, 1.10, 0.49, 3.15, wheels);
    addWheel(root, geoms.busWheel, geoms.busRim, mats, -1.10, 0.49, -2.95, wheels);
    addWheel(root, geoms.busWheel, geoms.busRim, mats, 1.10, 0.49, -2.95, wheels);

    return {
      group: root,
      wheels: wheels,
      lights: lights
    };
  }

  // ---------------------------------------------------------------------------
  // 2. BANGLADESH TATA-STYLE CARGO TRUCK BUILDER (matches reference photos!)
  // ---------------------------------------------------------------------------
  function buildAiTruck(variantIdx, shared) {
    var v = TRUCK_VARIANTS[variantIdx % TRUCK_VARIANTS.length];
    var mats = shared.mats;
    var geoms = shared.geoms;
    var lights = makeLightClusterMats();
    var wheels = [];

    var root = new THREE.Group();
    var cabMat = new THREE.MeshStandardMaterial({
      color: v.cab,
      roughness: 0.28,
      metalness: 0.25,
      envMapIntensity: 1.20
    });
    var bedMat = new THREE.MeshStandardMaterial({
      color: v.bed,
      roughness: 0.45,
      metalness: 0.25
    });

    // Decorative roof lotus crown texture ("FB_IMG_1796983310962.jpg")
    var crownTex = makeCanvasTexture(256, 64, function (ctx, w, h) {
      ctx.fillStyle = v.crownBg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      [48, 128, 208].forEach(function (cx) {
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.ellipse(cx, h * 0.72, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(cx, h * 0.45, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(cx, h * 0.48, 7, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // Windshield sunstrip texture: "আল্লাহর দয়া"
    var sunstripTex = makeCanvasTexture(256, 48, function (ctx, w, h) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('আল্লাহর দয়া', w / 2, 33);
    });

    // Rear tailgate texture: "বাংলাদেশ পরিবহন" + bright yellow double stripe
    var tailgateTex = makeCanvasTexture(256, 128, function (ctx, w, h) {
      ctx.fillStyle = v.bed;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 18, w, 12);
      ctx.fillRect(0, h - 28, w, 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('বাংলাদেশ পরিবহন', w / 2, 74);
    });

    // Steel chassis frame rails
    var chassis = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.24, 6.95), mats.chassisDark);
    chassis.position.set(0, 0.62, -0.05);
    root.add(chassis);

    // Lower Front Cab & Engine Nose (z = +1.35 .. +3.58)
    var cabLower = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.12, 2.15), cabMat);
    cabLower.position.set(0, 1.32, 2.48);
    root.add(cabLower);

    // Upper Cab Window House
    var cabUpper = new THREE.Mesh(new THREE.BoxGeometry(2.20, 0.92, 1.98), cabMat);
    cabUpper.position.set(0, 2.28, 2.40);
    root.add(cabUpper);

    // Clear-ish Dark Windshield + "আল্লাহর দয়া" Top Strip
    var windshield = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.72, 0.08), mats.glassDark);
    windshield.position.set(0, 2.26, 3.39);
    root.add(windshield);

    var sunstrip = new THREE.Mesh(
      new THREE.PlaneGeometry(1.96, 0.22),
      new THREE.MeshBasicMaterial({ map: sunstripTex || null, color: 0xffffff })
    );
    sunstrip.position.set(0, 2.53, 3.44);
    root.add(sunstrip);

    // Ornate Lotus Roof Crown above cab
    var crown = new THREE.Mesh(
      new THREE.BoxGeometry(2.22, 0.42, 1.25),
      new THREE.MeshStandardMaterial({ map: crownTex || null, color: 0xffffff, roughness: 0.4 })
    );
    crown.position.set(0, 2.94, 2.75);
    root.add(crown);

    // Front Radiator Grille (TATA horizontal slats) + Decorated Floral Front Bumper
    var grille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.46, 0.08), mats.chassisDark);
    grille.position.set(0, 1.26, 3.55);
    root.add(grille);

    var bumper = new THREE.Mesh(
      new THREE.BoxGeometry(2.34, 0.34, 0.22),
      new THREE.MeshStandardMaterial({ map: crownTex || null, color: 0xffffff, roughness: 0.38 })
    );
    bumper.position.set(0, 0.68, 3.54);
    root.add(bumper);

    var plateFront = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.04), mats.plateGreen);
    plateFront.position.set(0, 0.68, 3.66);
    root.add(plateFront);

    // Cab side mirrors
    [-1.22, 1.22].forEach(function (mx) {
      var mir = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.34, 0.14), mats.chassisDark);
      mir.position.set(mx, 2.22, 3.25);
      root.add(mir);
    });

    // Open-top Cargo Bed with wooden planks floor & ribbed slatted side walls
    var bedFloor = new THREE.Mesh(new THREE.BoxGeometry(2.30, 0.16, 4.90), mats.woodPlank);
    bedFloor.position.set(0, 0.94, -1.18);
    root.add(bedFloor);

    // Left & Right cargo walls + vertical steel ribs
    [-1.11, 1.11].forEach(function (wx) {
      var wall = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.26, 4.90), bedMat);
      wall.position.set(wx, 1.62, -1.18);
      root.add(wall);
      for (var rz = -3.3; rz <= 1.0; rz += 0.85) {
        var rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.30, 0.08), bedMat);
        rib.position.set(wx, 1.62, rz);
        root.add(rib);
      }
    });

    // Front headboard & Rear painted Tailgate ("বাংলাদেশ পরিবহন")
    var headboard = new THREE.Mesh(new THREE.BoxGeometry(2.30, 1.48, 0.12), bedMat);
    headboard.position.set(0, 1.72, 1.22);
    root.add(headboard);

    var tailgate = new THREE.Mesh(
      new THREE.BoxGeometry(2.30, 1.22, 0.12),
      new THREE.MeshStandardMaterial({ map: tailgateTex || null, color: 0xffffff, roughness: 0.45 })
    );
    tailgate.position.set(0, 1.58, -3.58);
    root.add(tailgate);

    var plateRear = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.04), mats.plateGreen);
    plateRear.position.set(0, 0.54, -3.65);
    root.add(plateRear);

    // Headlights, Brake lights, Tail lights, Indicators
    [-0.90, 0.90].forEach(function (lx) {
      var head = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.18, 0.08), mats.headlightOn);
      head.position.set(lx, 1.18, 3.56);
      root.add(head);

      var tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.06), lights.tailMat);
      tail.position.set(lx, 0.68, -3.58);
      root.add(tail);

      var brake = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.06), lights.brakeMat);
      brake.position.set(lx, 0.84, -3.58);
      root.add(brake);
    });

    var indFL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.08), lights.leftIndMat);
    indFL.position.set(1.09, 1.18, 3.55);
    var indRL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.06), lights.leftIndMat);
    indRL.position.set(1.08, 0.76, -3.58);
    var indFR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.08), lights.rightIndMat);
    indFR.position.set(-1.09, 1.18, 3.55);
    var indRR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.06), lights.rightIndMat);
    indRR.position.set(-1.08, 0.76, -3.58);
    root.add(indFL, indRL, indFR, indRR);

    // 6 Heavy Truck Wheels (2 front + 4 dual rear)
    addWheel(root, geoms.truckWheel, geoms.truckRim, mats, -1.04, 0.46, 2.38, wheels);
    addWheel(root, geoms.truckWheel, geoms.truckRim, mats, 1.04, 0.46, 2.38, wheels);
    addWheel(root, geoms.truckWheel, geoms.truckRim, mats, -1.04, 0.46, -1.45, wheels);
    addWheel(root, geoms.truckWheel, geoms.truckRim, mats, 1.04, 0.46, -1.45, wheels);
    addWheel(root, geoms.truckWheel, geoms.truckRim, mats, -1.04, 0.46, -2.55, wheels);
    addWheel(root, geoms.truckWheel, geoms.truckRim, mats, 1.04, 0.46, -2.55, wheels);

    return {
      group: root,
      wheels: wheels,
      lights: lights
    };
  }

  // ---------------------------------------------------------------------------
  // 3. BANGLADESH 3-WHEEL ELECTRIC EASYBIKE BUILDER
  // ---------------------------------------------------------------------------
  function buildAiEasybike(variantIdx, shared) {
    var v = EASYBIKE_VARIANTS[variantIdx % EASYBIKE_VARIANTS.length];
    var mats = shared.mats;
    var geoms = shared.geoms;
    var lights = makeLightClusterMats();
    var wheels = [];

    var root = new THREE.Group();
    var bodyMat = new THREE.MeshStandardMaterial({
      color: v.body,
      roughness: 0.30,
      metalness: 0.22,
      envMapIntensity: 1.15
    });
    var canopyMat = new THREE.MeshStandardMaterial({ color: v.canopy, roughness: 0.78 });
    var trimMat = new THREE.MeshStandardMaterial({ color: v.trim, roughness: 0.4 });

    // Under-floor chassis platform
    var floor = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 2.35), mats.chassisDark);
    floor.position.set(0, 0.34, -0.04);
    root.add(floor);

    // Front tapered Easybike nose cowling over single front wheel
    var frontNose = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.74, 0.86), bodyMat);
    frontNose.position.set(0, 0.72, 0.94);
    frontNose.rotation.x = 0.12;
    root.add(frontNose);

    // Front mudguard above single wheel
    var fender = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.48), bodyMat);
    fender.position.set(0, 0.48, 1.08);
    root.add(fender);

    // Sloped glass windshield & wiper
    var windshield = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.06), mats.glassDark);
    windshield.position.set(0, 1.34, 0.96);
    windshield.rotation.x = -0.24;
    root.add(windshield);

    // Handlebar & Driver figure inside front cabin
    var handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.06), mats.chrome);
    handlebar.position.set(0, 1.02, 0.66);
    root.add(handlebar);

    var driverTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.22), mats.driverShirt);
    driverTorso.position.set(0, 1.04, 0.30);
    root.add(driverTorso);
    var driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), mats.driverSkin);
    driverHead.position.set(0, 1.36, 0.32);
    root.add(driverHead);

    // Rear lower side body & passenger bench
    var rearBase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.62, 1.48), bodyMat);
    rearBase.position.set(0, 0.68, -0.58);
    root.add(rearBase);

    var rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.84, 0.12), bodyMat);
    rearBack.position.set(0, 1.24, -1.28);
    root.add(rearBack);

    // Side passenger seat cushions & metal grab rails
    var bench = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 1.15), trimMat);
    bench.position.set(0, 0.62, -0.58);
    root.add(bench);

    // 4 Canopy Pillars + Roof Canopy
    [
      [-0.56, 0.86], [0.56, 0.86],
      [-0.58, -1.24], [0.58, -1.24]
    ].forEach(function (pp) {
      var pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 6), mats.chassisDark);
      pillar.position.set(pp[0], 1.36, pp[1]);
      root.add(pillar);
    });

    var canopy = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 2.36), canopyMat);
    canopy.position.set(0, 1.82, -0.14);
    root.add(canopy);

    // Front Headlight, Rear Brake/Tail lights & Left/Right Indicators
    var head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.06), mats.headlightOn);
    head.position.set(0, 0.82, 1.39);
    root.add(head);

    [-0.46, 0.46].forEach(function (lx) {
      var tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.05), lights.tailMat);
      tail.position.set(lx, 0.72, -1.34);
      root.add(tail);

      var brake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.05), lights.brakeMat);
      brake.position.set(lx, 0.86, -1.34);
      root.add(brake);
    });

    var indFL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.06), lights.leftIndMat);
    indFL.position.set(0.38, 0.82, 1.36);
    var indRL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.05), lights.leftIndMat);
    indRL.position.set(0.56, 0.78, -1.34);
    var indFR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.06), lights.rightIndMat);
    indFR.position.set(-0.38, 0.82, 1.36);
    var indRR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.05), lights.rightIndMat);
    indRR.position.set(-0.56, 0.78, -1.34);
    root.add(indFL, indRL, indFR, indRR);

    // 3 Wheels: 1 Center Front + 2 Rear
    addWheel(root, geoms.easyWheel, geoms.easyRim, mats, 0.0, 0.23, 1.06, wheels);
    addWheel(root, geoms.easyWheel, geoms.easyRim, mats, -0.58, 0.23, -0.92, wheels);
    addWheel(root, geoms.easyWheel, geoms.easyRim, mats, 0.58, 0.23, -0.92, wheels);

    return {
      group: root,
      wheels: wheels,
      lights: lights
    };
  }

  // ---------------------------------------------------------------------------
  // 4. TRADITIONAL BANGLADESHI PEDAL RICKSHAW BUILDER
  // ---------------------------------------------------------------------------
  function buildAiRickshaw(variantIdx, shared) {
    var v = RICKSHAW_VARIANTS[variantIdx % RICKSHAW_VARIANTS.length];
    var mats = shared.mats;
    var geoms = shared.geoms;
    var lights = makeLightClusterMats();
    var wheels = [];

    var root = new THREE.Group();
    var frameMat = new THREE.MeshStandardMaterial({ color: v.frame, roughness: 0.45, metalness: 0.4 });
    var seatMat = new THREE.MeshStandardMaterial({ color: v.seat, roughness: 0.58 });

    // Pleated colorful hood canopy texture
    var hoodTex = makeCanvasTexture(256, 128, function (ctx, w, h) {
      var stripeCount = v.hoodStripes.length;
      var sw = w / stripeCount;
      for (var i = 0; i < stripeCount; i++) {
        ctx.fillStyle = v.hoodStripes[i];
        ctx.fillRect(i * sw, 0, sw + 1, h);
      }
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(0, h - 18, w, 18);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 3;
      for (var r = 1; r < 5; r++) {
        ctx.beginPath();
        ctx.moveTo(0, (h * r) / 5);
        ctx.lineTo(w, (h * r) / 5);
        ctx.stroke();
      }
    });

    // Front bicycle backbone, fork & handlebars
    var stem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 1.38), frameMat);
    stem.position.set(0, 0.52, 0.36);
    root.add(stem);

    var headTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.66, 8), frameMat);
    headTube.position.set(0, 0.68, 0.84);
    headTube.rotation.x = 0.25;
    root.add(headTube);

    var handle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.04), mats.chrome);
    handle.position.set(0, 0.98, 0.78);
    root.add(handle);

    // Puller saddle + animated puller figure
    var saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.24), mats.chassisDark);
    saddle.position.set(0, 0.82, 0.22);
    root.add(saddle);

    var pullerTorso = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.44, 0.20), mats.driverLungi);
    pullerTorso.position.set(0, 1.06, 0.28);
    pullerTorso.rotation.x = 0.22;
    root.add(pullerTorso);
    var pullerHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mats.driverSkin);
    pullerHead.position.set(0, 1.36, 0.35);
    root.add(pullerHead);

    var leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.36, 0.10), mats.driverSkin);
    leftLeg.position.set(-0.09, 0.64, 0.28);
    var rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.36, 0.10), mats.driverSkin);
    rightLeg.position.set(0.09, 0.64, 0.28);
    root.add(leftLeg, rightLeg);

    // Rear passenger carriage & elevated cushion seat + footrest
    var footrest = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.46), mats.woodPlank);
    footrest.position.set(0, 0.38, -0.22);
    root.add(footrest);

    var seatBox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.46, 0.56), seatMat);
    seatBox.position.set(0, 0.64, -0.68);
    root.add(seatBox);

    var backrest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.14), seatMat);
    backrest.position.set(0, 1.02, -0.96);
    root.add(backrest);

    // Rear colorful Dhaka rickshaw back art panel
    var artBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.56, 0.06),
      new THREE.MeshStandardMaterial({ map: hoodTex || null, color: 0xffffff, roughness: 0.5 })
    );
    artBack.position.set(0, 0.74, -1.04);
    root.add(artBack);

    // Traditional pleated arched hood canopy
    var hoodMat = new THREE.MeshStandardMaterial({
      map: hoodTex || null,
      color: 0xffffff,
      roughness: 0.72,
      side: THREE.DoubleSide
    });
    var hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.92), hoodMat);
    hoodTop.position.set(0, 1.72, -0.58);
    hoodTop.rotation.x = 0.08;
    root.add(hoodTop);

    [-0.46, 0.46].forEach(function (hx) {
      var sideCheek = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.72), hoodMat);
      sideCheek.position.set(hx, 1.36, -0.70);
      root.add(sideCheek);
    });

    // Small front battery lamp + rear red brake/reflector + indicator tips
    var head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 8), mats.headlightOn);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.88, 0.94);
    root.add(head);

    var tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.04), lights.brakeMat);
    tail.position.set(0, 0.48, -1.08);
    root.add(tail);

    var indRL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), lights.leftIndMat);
    indRL.position.set(0.40, 0.52, -1.08);
    var indRR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), lights.rightIndMat);
    indRR.position.set(-0.40, 0.52, -1.08);
    root.add(indRL, indRR);

    // 3 Thin Spoked Rickshaw Wheels
    addSpokedWheel(root, geoms, mats, 0, 0.34, 0.90, wheels);
    addSpokedWheel(root, geoms, mats, -0.51, 0.34, -0.66, wheels);
    addSpokedWheel(root, geoms, mats, 0.51, 0.34, -0.66, wheels);

    return {
      group: root,
      wheels: wheels,
      lights: lights,
      pullerLegs: [leftLeg, rightLeg]
    };
  }

  // ---------------------------------------------------------------------------
  // AI TRAFFIC MANAGER
  // ---------------------------------------------------------------------------
  function BDTrafficManager(parentScene, options) {
    this.scene = parentScene;
    this.options = options || {};
    this.shared = createSharedResources();

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'bd_ai_traffic_group';
    this.rootGroup.visible = false;
    if (this.scene && this.scene.add) {
      this.scene.add(this.rootGroup);
    }

    this.active = false;
    this.density = 'medium'; // 'low' | 'medium' | 'high'
    this.zone = 'highway';   // 'highway' | 'bazar'
    this.distanceMeters = 0;

    this.pool = [];
    this.activeVehicles = [];
    this.poolBuilt = false;

    this.collisionCount = 0;
    this.lastCollision = null;
    this.nextId = 1;
    this.rngState = 13379;
  }

  BDTrafficManager.prototype._rand = function () {
    // Deterministic fast LCG for repeatable simulation + variety
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  };

  BDTrafficManager.prototype._buildPool = function () {
    if (this.poolBuilt) return;
    var plan = [
      { type: 'bus', count: 7 },
      { type: 'truck', count: 7 },
      { type: 'easybike', count: 8 },
      { type: 'rickshaw', count: 8 }
    ];

    for (var p = 0; p < plan.length; p++) {
      var item = plan[p];
      for (var i = 0; i < item.count; i++) {
        var built;
        if (item.type === 'bus') built = buildAiBus(i, this.shared);
        else if (item.type === 'truck') built = buildAiTruck(i, this.shared);
        else if (item.type === 'easybike') built = buildAiEasybike(i, this.shared);
        else built = buildAiRickshaw(i, this.shared);

        built.group.visible = false;
        this.rootGroup.add(built.group);

        this.pool.push({
          id: this.nextId++,
          type: item.type,
          spec: VEHICLE_SPECS[item.type],
          mesh: built.group,
          wheels: built.wheels,
          lights: built.lights,
          pullerLegs: built.pullerLegs || null,
          inUse: false,
          laneIndex: 0,
          targetLane: 0,
          dir: 1,
          x: -3.35,
          z: 80,
          speed: 0,
          desiredSpeed: 10,
          braking: false,
          hazardTimer: 0,
          indicatorDir: 0,
          laneChangeCooldown: 0,
          collisionCooldown: 0,
          wheelAngle: 0,
          pedalPhase: 0
        });
      }
    }
    this.poolBuilt = true;
  };

  BDTrafficManager.prototype.setDensity = function (level) {
    var norm = String(level || 'medium').toLowerCase();
    if (norm !== 'low' && norm !== 'medium' && norm !== 'high') norm = 'medium';
    this.density = norm;
  };

  BDTrafficManager.prototype.setActive = function (enabled) {
    var shouldRun = !!enabled;
    if (shouldRun === this.active) {
      if (!shouldRun) this.clearAll();
      return;
    }
    this.active = shouldRun;
    if (shouldRun) {
      this._buildPool();
      this.rootGroup.visible = true;
      this.distanceMeters = 0;
      this.collisionCount = 0;
      this.lastCollision = null;
      this._seedInitialTraffic();
    } else {
      this.clearAll();
    }
  };

  BDTrafficManager.prototype.clearAll = function () {
    this.active = false;
    this.rootGroup.visible = false;
    for (var i = 0; i < this.pool.length; i++) {
      var v = this.pool[i];
      v.inUse = false;
      v.mesh.visible = false;
      v.hazardTimer = 0;
      v.collisionCooldown = 0;
      v.braking = false;
    }
    this.activeVehicles = [];
  };

  BDTrafficManager.prototype._pickVehicleType = function () {
    var r = this._rand();
    if (this.zone === 'bazar') {
      if (r < 0.34) return 'rickshaw';
      if (r < 0.66) return 'easybike';
      if (r < 0.84) return 'bus';
      return 'truck';
    }
    // Highway mix: all 4 types present, Buses & Trucks lead
    if (r < 0.34) return 'bus';
    if (r < 0.66) return 'truck';
    if (r < 0.84) return 'easybike';
    return 'rickshaw';
  };

  BDTrafficManager.prototype._acquirePooled = function (preferredType) {
    var fallback = null;
    for (var i = 0; i < this.pool.length; i++) {
      var cand = this.pool[i];
      if (!cand.inUse) {
        if (cand.type === preferredType) return cand;
        if (!fallback) fallback = cand;
      }
    }
    return fallback;
  };

  BDTrafficManager.prototype._hasMinimumTypeCoverage = function (type) {
    for (var i = 0; i < this.activeVehicles.length; i++) {
      if (this.activeVehicles[i].type === type) return true;
    }
    return false;
  };

  BDTrafficManager.prototype._isSlotClear = function (laneIdx, zPos, halfL, playerX) {
    var laneX = LANE_CENTERS[laneIdx];
    // Never spawn inside Player camera / safe bubble [-22 .. +34]
    if (Math.abs(laneX - playerX) < 2.8 && zPos > -24 && zPos < 34) {
      return false;
    }
    for (var i = 0; i < this.activeVehicles.length; i++) {
      var other = this.activeVehicles[i];
      var otherTargetX = LANE_CENTERS[other.targetLane];
      if (Math.abs(other.x - laneX) < 2.6 || Math.abs(otherTargetX - laneX) < 2.6) {
        var req = other.spec.halfL + halfL + 14.0;
        if (Math.abs(other.z - zPos) < req) return false;
      }
    }
    return true;
  };

  BDTrafficManager.prototype._spawnInHorizon = function (isAhead, playerX, forceType) {
    var desiredType = forceType || this._pickVehicleType();
    // Guarantee all 4 vehicle classes actively appear on road
    var types = ['bus', 'rickshaw', 'easybike', 'truck'];
    if (!forceType) {
      for (var t = 0; t < types.length; t++) {
        if (!this._hasMinimumTypeCoverage(types[t])) {
          desiredType = types[t];
          break;
        }
      }
    }

    var v = this._acquirePooled(desiredType);
    if (!v) return false;

    var allowed = v.spec.allowedLanes;
    var laneIdx = allowed[Math.floor(this._rand() * allowed.length)];
    var zPos = isAhead
      ? (52 + this._rand() * 92)
      : -(36 + this._rand() * 96);

    if (!this._isSlotClear(laneIdx, zPos, v.spec.halfL, playerX)) {
      // Try alternate allowed lane once
      laneIdx = allowed[(allowed.indexOf(laneIdx) + 1) % allowed.length];
      if (!this._isSlotClear(laneIdx, zPos, v.spec.halfL, playerX)) {
        return false;
      }
    }

    var zoneMult = this.zone === 'bazar' ? 0.78 : 1.04;
    var speedSpread = v.spec.minSpeed + this._rand() * (v.spec.maxSpeed - v.spec.minSpeed);

    v.inUse = true;
    v.laneIndex = laneIdx;
    v.targetLane = laneIdx;
    v.dir = LANE_DIRS[laneIdx];
    v.x = LANE_CENTERS[laneIdx];
    v.z = zPos;
    v.desiredSpeed = speedSpread * zoneMult;
    v.speed = v.desiredSpeed;
    v.braking = false;
    v.hazardTimer = 0;
    v.indicatorDir = 0;
    v.laneChangeCooldown = 1.5 + this._rand() * 2.5;
    v.collisionCooldown = 0;

    v.mesh.position.set(v.x, 0, v.z);
    v.mesh.rotation.set(0, v.dir === 1 ? 0 : Math.PI, 0);
    v.mesh.visible = true;

    this.activeVehicles.push(v);
    return true;
  };

  BDTrafficManager.prototype._seedInitialTraffic = function () {
    this.clearAll();
    this.active = true;
    this.rootGroup.visible = true;

    // Seed guaranteed visible ahead + mirror vehicles for all 4 BD classes immediately
    var seedSlots = [
      { type: 'rickshaw', lane: 0, z: 42 },
      { type: 'easybike', lane: 0, z: 66 },
      { type: 'truck', lane: 1, z: 86 },
      { type: 'bus', lane: 2, z: 98 },
      { type: 'easybike', lane: 3, z: 58 },
      { type: 'rickshaw', lane: 3, z: 118 },
      { type: 'truck', lane: 2, z: 132 },
      { type: 'bus', lane: 0, z: -38 },
      { type: 'easybike', lane: 3, z: -48 },
      { type: 'truck', lane: 0, z: -72 }
    ];

    for (var i = 0; i < seedSlots.length; i++) {
      var s = seedSlots[i];
      var v = this._acquirePooled(s.type);
      if (!v) continue;
      v.inUse = true;
      v.laneIndex = s.lane;
      v.targetLane = s.lane;
      v.dir = LANE_DIRS[s.lane];
      v.x = LANE_CENTERS[s.lane];
      v.z = s.z;
      v.desiredSpeed = (v.spec.minSpeed + v.spec.maxSpeed) * 0.5;
      v.speed = v.desiredSpeed;
      v.braking = false;
      v.hazardTimer = 0;
      v.indicatorDir = 0;
      v.laneChangeCooldown = 2.0 + i * 0.4;
      v.collisionCooldown = 0;
      v.mesh.position.set(v.x, 0, v.z);
      v.mesh.rotation.set(0, v.dir === 1 ? 0 : Math.PI, 0);
      v.mesh.visible = true;
      this.activeVehicles.push(v);
    }
  };

  BDTrafficManager.prototype._isAdjacentLaneClear = function (actor, candLane, playerX, playerSpeedMps) {
    var cx = LANE_CENTERS[candLane];
    if (actor.dir === 1 && Math.abs(playerX - cx) < (PLAYER_HALF_W + actor.spec.halfW + 0.75)) {
      var pGap = Math.abs(actor.z) - (PLAYER_HALF_L + actor.spec.halfL);
      if (pGap < 16.0) return false;
    }
    for (var i = 0; i < this.activeVehicles.length; i++) {
      var o = this.activeVehicles[i];
      if (o === actor || !o.inUse) continue;
      var oTargetX = LANE_CENTERS[o.targetLane];
      if (o.targetLane === candLane ||
          Math.abs(o.x - cx) < (o.spec.halfW + actor.spec.halfW + 0.85) ||
          Math.abs(oTargetX - cx) < (o.spec.halfW + actor.spec.halfW + 0.85)) {
        var gap = Math.abs(o.z - actor.z) - (o.spec.halfL + actor.spec.halfL);
        if (gap < 15.0) return false;
      }
    }
    return true;
  };

  BDTrafficManager.prototype._updateVehicleLights = function (v, blinkOn) {
    if (!v.lights) return;
    v.lights.brakeMat.color.setHex(v.braking ? 0xff2222 : 0x881313);
    v.lights.tailMat.color.setHex(0xdc2626);

    var leftOn = v.hazardTimer > 0 || v.indicatorDir > 0;
    var rightOn = v.hazardTimer > 0 || v.indicatorDir < 0;
    v.lights.leftIndMat.color.setHex((leftOn && blinkOn) ? 0xfbbf24 : 0x6b3a08);
    v.lights.rightIndMat.color.setHex((rightOn && blinkOn) ? 0xfbbf24 : 0x6b3a08);
  };

  BDTrafficManager.prototype.update = function (dt, nowMs, playerState) {
    if (!this.active) return { collided: false, collisionInfo: null };

    var pX = (playerState && typeof playerState.x === 'number') ? playerState.x : 0;
    var pSpeedMps = (playerState && typeof playerState.speedMps === 'number') ? playerState.speedMps : 0;

    // Update road zone dynamically with distance traveled
    this.distanceMeters += Math.max(0, pSpeedMps) * dt;
    var cycleDist = this.distanceMeters % 480;
    this.zone = cycleDist < 260 ? 'highway' : 'bazar';

    var targetCount = (DENSITY_TARGETS[this.density] || DENSITY_TARGETS.medium)[this.zone];
    var blinkOn = Math.floor((nowMs || 0) / 260) % 2 === 0;

    // Despawn out-of-range vehicles cleanly back into pool
    for (var r = this.activeVehicles.length - 1; r >= 0; r--) {
      var av = this.activeVehicles[r];
      if (av.z > 165 || av.z < -155) {
        av.inUse = false;
        av.mesh.visible = false;
        this.activeVehicles.splice(r, 1);
      }
    }

    // Spawn up to density target without popping in view
    var guard = 0;
    while (this.activeVehicles.length < targetCount && guard < 4) {
      guard++;
      var spawnAhead = this._rand() < 0.72;
      if (!this._spawnInHorizon(spawnAhead, pX, null)) break;
    }

    var collisionThisStep = null;

    // Step AI movement, lane following, braking, overtaking & collision resolution
    for (var i = 0; i < this.activeVehicles.length; i++) {
      var v = this.activeVehicles[i];
      if (!v.inUse) continue;

      if (v.laneChangeCooldown > 0) v.laneChangeCooldown -= dt;
      if (v.collisionCooldown > 0) v.collisionCooldown -= dt;
      if (v.hazardTimer > 0) v.hazardTimer = Math.max(0, v.hazardTimer - dt);

      // Find closest leader ahead in same direction & lateral corridor
      var minGap = 999;
      var leaderSpeed = v.desiredSpeed;
      var blockedByPlayer = false;

      if (v.dir === 1 && Math.abs(pX - v.x) < (PLAYER_HALF_W + v.spec.halfW + 0.45)) {
        var gapP = (0 - v.z) - (PLAYER_HALF_L + v.spec.halfL);
        if (gapP > -1.5 && gapP < minGap) {
          minGap = gapP;
          leaderSpeed = pSpeedMps;
          blockedByPlayer = true;
        }
      }

      for (var j = 0; j < this.activeVehicles.length; j++) {
        if (i === j) continue;
        var o = this.activeVehicles[j];
        if (!o.inUse || o.dir !== v.dir) continue;
        if (Math.abs(o.x - v.x) < (v.spec.halfW + o.spec.halfW + 0.42)) {
          var gapO = v.dir * (o.z - v.z) - (v.spec.halfL + o.spec.halfL);
          if (gapO > -1.5 && gapO < minGap) {
            minGap = gapO;
            leaderSpeed = o.speed;
          }
        }
      }

      // Safe headway braking & automatic overtaking with turn indicators
      var safeGap = 3.6 + v.speed * 0.65;
      var targetSpeed = v.desiredSpeed * (this.zone === 'bazar' ? 0.84 : 1.0);
      v.braking = false;

      if (v.hazardTimer > 0) {
        targetSpeed = 0;
        v.braking = true;
      } else if (minGap < safeGap * 1.45 && leaderSpeed < targetSpeed - 0.8) {
        // Attempt lane change to fast inner lane or return cleanly if safe
        if (v.spec.canOvertake && v.laneChangeCooldown <= 0 && v.laneIndex === v.targetLane) {
          var fastLane = v.dir === 1 ? 1 : 2;
          var slowLane = v.dir === 1 ? 0 : 3;
          var candLane = (v.laneIndex === slowLane) ? fastLane : slowLane;
          if (v.spec.allowedLanes.indexOf(candLane) !== -1 &&
              this._isAdjacentLaneClear(v, candLane, pX, pSpeedMps)) {
            v.targetLane = candLane;
            v.laneChangeCooldown = 4.2;
          }
        }
      }

      // Return fast buses/trucks/easybikes back toward slow lane after passing when clear
      if (v.hazardTimer <= 0 && v.laneChangeCooldown <= 0 && v.laneIndex === v.targetLane) {
        var homeLane = v.dir === 1 ? 0 : 3;
        if ((v.type === 'easybike' || v.type === 'truck') && v.laneIndex !== homeLane) {
          if (this._isAdjacentLaneClear(v, homeLane, pX, pSpeedMps)) {
            v.targetLane = homeLane;
            v.laneChangeCooldown = 5.0;
          }
        }
      }

      if (minGap < safeGap) {
        var ratio = Math.max(0, Math.min(1, (minGap - 1.5) / safeGap));
        var followCap = minGap <= 1.6 ? 0 : Math.max(0, leaderSpeed * ratio);
        if (followCap < v.speed - 0.35 || followCap < 0.5) v.braking = true;
        targetSpeed = Math.min(targetSpeed, followCap);
      }

      // Smooth acceleration / braking
      var accelRate = targetSpeed < v.speed ? 12.5 : 4.2;
      v.speed += (targetSpeed - v.speed) * Math.min(1, dt * accelRate);
      if (v.speed < 0.05 && targetSpeed === 0) v.speed = 0;

      // Lateral lane tracking + blinker + subtle yaw turn angle
      var targetX = LANE_CENTERS[v.targetLane];
      var dx = targetX - v.x;
      var yawOffset = 0;
      if (Math.abs(dx) > 0.06) {
        var maxLat = 2.6 * dt;
        var stepX = Math.max(-maxLat, Math.min(maxLat, dx));
        v.x += stepX;
        v.indicatorDir = dx > 0 ? 1 : -1;
        yawOffset = (stepX > 0 ? 1 : -1) * v.dir * 0.09;
      } else {
        v.x = targetX;
        v.laneIndex = v.targetLane;
        v.indicatorDir = 0;
      }

      // Advance relative to Player Bus along Z
      v.z += (v.dir * v.speed - pSpeedMps) * dt;

      // Strict road edge clamping (never leave asphalt road boundaries!)
      if (v.dir === 1) {
        v.x = Math.max(-3.95, Math.min(0.92, v.x));
      } else {
        v.x = Math.max(3.65, Math.min(8.35, v.x));
      }

      // Spin wheels & animate rickshaw puller pedaling
      var spinDelta = (v.speed * dt) / (v.type === 'rickshaw' ? 0.34 : (v.type === 'easybike' ? 0.23 : 0.48));
      v.wheelAngle += spinDelta;
      for (var wIdx = 0; wIdx < v.wheels.length; wIdx++) {
        v.wheels[wIdx].rotation.x = v.wheelAngle;
      }
      if (v.pullerLegs) {
        v.pedalPhase += spinDelta * 0.85;
        v.pullerLegs[0].rotation.x = Math.sin(v.pedalPhase) * 0.48;
        v.pullerLegs[1].rotation.x = -Math.sin(v.pedalPhase) * 0.48;
      }

      v.mesh.position.set(v.x, 0, v.z);
      v.mesh.rotation.y = (v.dir === 1 ? 0 : Math.PI) + yawOffset;
      this._updateVehicleLights(v, blinkOn);
    }

    // Player Bus <-> AI Vehicle Collision Detection (AABB / OBB)
    for (var cIdx = 0; cIdx < this.activeVehicles.length; cIdx++) {
      var cv = this.activeVehicles[cIdx];
      if (!cv.inUse) continue;
      var colX = (PLAYER_HALF_W + cv.spec.halfW) - Math.abs(pX - cv.x);
      var colZ = (PLAYER_HALF_L + cv.spec.halfL) - Math.abs(0 - cv.z);
      if (colX > 0 && colZ > 0) {
        var impactKmh = Math.round(Math.abs(pSpeedMps - cv.dir * cv.speed) * 3.6);
        if (colX < colZ * 0.72) {
          var pushSignX = cv.x >= pX ? 1 : -1;
          cv.x += pushSignX * (colX + 0.18);
          if (cv.dir === 1) cv.x = Math.max(-3.95, Math.min(0.92, cv.x));
          else cv.x = Math.max(3.65, Math.min(8.35, cv.x));
        } else {
          var pushSignZ = cv.z >= 0 ? 1 : -1;
          cv.z += pushSignZ * (colZ + 0.25);
        }
        cv.hazardTimer = 2.8;
        cv.braking = true;
        cv.speed = Math.max(0, cv.speed * 0.2);
        cv.mesh.position.set(cv.x, 0, cv.z);
        this._updateVehicleLights(cv, blinkOn);

        if (cv.collisionCooldown <= 0) {
          cv.collisionCooldown = 0.75;
          this.collisionCount++;
          var massRatio = Math.min(1.0, cv.spec.mass / 12.0);
          this.lastCollision = {
            vehicleType: cv.type,
            impactKmh: Math.max(8, impactKmh),
            speedDropKmh: Math.max(10, Math.round(impactKmh * (0.35 + 0.45 * massRatio))),
            bounceDirection: cv.z >= 0 ? -1 : 1,
            lateralPush: (pX >= cv.x ? 1 : -1) * (0.14 + 0.22 * massRatio)
          };
          collisionThisStep = this.lastCollision;
        }
      }
    }

    // 4-pass pairwise non-overlap separation so cascading vehicles never overlap
    for (var pass = 0; pass < 4; pass++) {
      var anyAdjusted = false;
      for (var aIdx = 0; aIdx < this.activeVehicles.length; aIdx++) {
        var va = this.activeVehicles[aIdx];
        if (!va.inUse) continue;
        for (var bIdx = aIdx + 1; bIdx < this.activeVehicles.length; bIdx++) {
          var vb = this.activeVehicles[bIdx];
          if (!vb.inUse) continue;
          var ox = (va.spec.halfW + vb.spec.halfW + 0.16) - Math.abs(va.x - vb.x);
          var oz = (va.spec.halfL + vb.spec.halfL + 0.85) - Math.abs(va.z - vb.z);
          if (ox > 0 && oz > 0) {
            anyAdjusted = true;
            if (va.dir === vb.dir) {
              var vaAhead = (va.dir * (va.z - vb.z)) >= 0;
              var leader = vaAhead ? va : vb;
              var trailer = vaAhead ? vb : va;
              trailer.z = leader.z - trailer.dir * (leader.spec.halfL + trailer.spec.halfL + 1.0);
              trailer.speed = Math.min(trailer.speed, leader.speed);
              trailer.braking = true;
            } else {
              var signSep = va.z >= vb.z ? 1 : -1;
              va.z += signSep * (oz * 0.52);
              vb.z -= signSep * (oz * 0.52);
            }
            va.mesh.position.z = va.z;
            vb.mesh.position.z = vb.z;
          }
        }
      }
      if (!anyAdjusted) break;
    }

    return {
      collided: !!collisionThisStep,
      collisionInfo: collisionThisStep
    };
  };

  BDTrafficManager.prototype.getDiagnostics = function () {
    var counts = { bus: 0, rickshaw: 0, easybike: 0, truck: 0 };
    var outOfRoad = 0;
    var overlaps = 0;
    var stuckCount = 0;

    for (var i = 0; i < this.activeVehicles.length; i++) {
      var v = this.activeVehicles[i];
      if (!v.inUse) continue;
      counts[v.type] = (counts[v.type] || 0) + 1;
      if (v.x < -4.2 || v.x > 8.6 || (v.x > 1.2 && v.x < 3.4)) outOfRoad++;
      if (v.speed < 0.15 && !v.braking && v.hazardTimer <= 0) stuckCount++;
      for (var j = i + 1; j < this.activeVehicles.length; j++) {
        var o = this.activeVehicles[j];
        if (!o.inUse) continue;
        var ox = (v.spec.halfW + o.spec.halfW) - Math.abs(v.x - o.x);
        var oz = (v.spec.halfL + o.spec.halfL) - Math.abs(v.z - o.z);
        if (ox > 0.05 && oz > 0.05) overlaps++;
      }
    }

    return {
      active: this.active,
      activeCount: this.activeVehicles.length,
      counts: counts,
      zone: this.zone,
      density: this.density,
      outOfRoadCount: outOfRoad,
      overlapCount: overlaps,
      stuckCount: stuckCount,
      collisionCount: this.collisionCount,
      lastCollision: this.lastCollision
    };
  };

  global.BDTrafficManager = {
    create: function (scene, opts) {
      return new BDTrafficManager(scene, opts);
    },
    LANE_CENTERS: LANE_CENTERS,
    VEHICLE_SPECS: VEHICLE_SPECS
  };
})(typeof window !== 'undefined' ? window : globalThis);
