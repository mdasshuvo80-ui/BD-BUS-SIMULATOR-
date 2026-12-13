/**
 * BD Bus Simulator — Reusable Three.js GLB Coach Asset Loader
 * Loads the real GLB 3D coach model via THREE.GLTFLoader, preserves embedded textures/maps
 * while applying the metallic clearcoat Deep Navy + Metallic Silver + Red livery,
 * black glass band, transparent Front Windshield, Setra 516 HDH Driver Side Window,
 * Front Bangladesh Number Plate, Left & Right Coach Side Mirrors, 2-Panel Glass Passenger
 * Entrance Door with stairwell steps, and RHD Interior Cockpit for Driver View.
 */
(function (global) {
  'use strict';

  var DEFAULT_GLB_URL =
    'https://cdn.mint.gg/owned-artifacts/cb30c12a64bee62d2b3ae7763b1aff64142e26140fd932b47b27c2c5741ef3ea';

  var cachedTemplates = Object.create(null);
  var inFlightCallbacks = Object.create(null);

  /**
   * Shared GLSL aperture SDFs in GLB object space:
   * 1) Front windshield opening (z > 0.79, nz > 0.28)
   * 2) Setra 516 HDH Driver Side Window opening (-X side, x < -0.155, nx < -0.28)
   * 3) Front Passenger Entrance Door opening (+X side, x > +0.155, nx > +0.28)
   * 4) Stubby GLB mirror ear blob removal (|x| > 0.2045, z > 0.76, y in [0.05, 0.195])
   */
  var COACH_APERTURES_GLSL = [
    'varying vec3 vObjPos;',
    'varying vec3 vObjNormal;',
    'float sdRoundedRect(vec2 p, vec2 b, float r) {',
    '  vec2 q = abs(p) - b + vec2(r);',
    '  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;',
    '}',
    'float windshieldApertureMask(vec3 p, vec3 n) {',
    '  if (p.z < 0.79 || n.z < 0.28) return 0.0;',
    '  vec2 center = vec2(0.0, 0.056);',
    '  vec2 halfSize = vec2(0.156, 0.132);',
    '  float topTaper = smoothstep(0.08, 0.20, p.y) * 0.012;',
    '  halfSize.x -= topTaper;',
    '  float d = sdRoundedRect(p.xy - center, halfSize, 0.020);',
    '  return 1.0 - smoothstep(-0.004, 0.002, d);',
    '}',
    'float driverWindowApertureMask(vec3 p, vec3 n) {',
    '  // Right-hand drive driver side window (-X flank) in Setra 516 HDH trapezoid silhouette',
    '  if (p.x > -0.155 || n.x > -0.28) return 0.0;',
    '  float zMin = 0.652;',
    '  float zMax = 0.812;',
    '  float u = clamp((p.z - zMin) / (zMax - zMin), 0.0, 1.0);',
    '  float yBot = mix(0.056, -0.014, smoothstep(0.06, 0.90, u));',
    '  float yTop = mix(0.204, 0.184, u * u);',
    '  float midY = 0.5 * (yBot + yTop);',
    '  float halfH = 0.5 * (yTop - yBot);',
    '  float d = sdRoundedRect(vec2(p.z - 0.732, p.y - midY), vec2(0.080, halfH), 0.015);',
    '  return 1.0 - smoothstep(-0.003, 0.002, d);',
    '}',
    'float passengerDoorApertureMask(vec3 p, vec3 n) {',
    '  // Curb-side passenger entrance door cutout (+X flank, z = 0.650..0.808, y = -0.282..0.198)',
    '  if (p.x < 0.155 || n.x < 0.28) return 0.0;',
    '  float d = sdRoundedRect(vec2(p.z - 0.729, p.y - (-0.042)), vec2(0.079, 0.240), 0.015);',
    '  return 1.0 - smoothstep(-0.003, 0.002, d);',
    '}',
    'float sidePassengerWindowApertureMask(vec3 p, vec3 n) {',
    '  float ax = abs(p.x);',
    '  float anx = abs(n.x);',
    '  if (ax < 0.145 || anx < 0.25) return 0.0;',
    '  if (p.z > 0.635) return 0.0;',
    '  float d = sdRoundedRect(vec2(p.z - (-0.115), p.y - 0.145), vec2(0.735, 0.071), 0.016);',
    '  return 1.0 - smoothstep(-0.003, 0.002, d);',
    '}',
    'float rearWindowApertureMask(vec3 p, vec3 n) {',
    '  if (p.z > -0.82 || n.z > -0.25) return 0.0;',
    '  float d = sdRoundedRect(vec2(p.x, p.y - 0.154), vec2(0.144, 0.061), 0.016);',
    '  return 1.0 - smoothstep(-0.003, 0.002, d);',
    '}',
    'float stubbyMirrorCutMask(vec3 p) {',
    '  // Remove low-res scan mirror protrusions so crisp articulated mirrors mount cleanly',
    '  float ax = abs(p.x);',
    '  if (ax > 0.2045 && p.z > 0.76 && p.y > 0.050 && p.y < 0.195) return 1.0;',
    '  return 0.0;',
    '}'
  ].join('\n');

  /**
   * Generates & asynchronously loads the exact 4-side uploaded Dola Paribahan (দোলা পরিবহন)
   * bus skin assets (`dola_front.jpg`, `dola_rear.jpg`, `dola_side_door.jpg`,
   * `dola_side_driver.jpg`, `dola_sunstrip.png`), backed by immediate CanvasTextures.
   */
  var cachedDolaTextures = null;

  function prepCanvasTexture(tex, isSrgb, aniso) {
    if (!tex) return tex;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (typeof THREE.sRGBEncoding !== 'undefined' && typeof THREE.LinearEncoding !== 'undefined') {
      tex.encoding = isSrgb ? THREE.sRGBEncoding : THREE.LinearEncoding;
    }
    if (aniso) tex.anisotropy = aniso;
    tex.needsUpdate = true;
    return tex;
  }

  function getDolaTextures(maxAnisotropy) {
    if (cachedDolaTextures) return cachedDolaTextures;
    if (typeof document === 'undefined') {
      cachedDolaTextures = {
        sideTex: null,
        sideDriverTex: null,
        frontTex: null,
        rearTex: null,
        sunstripTex: null,
        available: false
      };
      return cachedDolaTextures;
    }

    var aniso = Math.min(maxAnisotropy || 2, 2);

    function finalizeTex(canvas) {
      var tex = new THREE.CanvasTexture(canvas);
      return prepCanvasTexture(tex, false, aniso);
    }

    function drawSideFallback(canvas, flipHoriz) {
      var sctx = canvas.getContext('2d');
      if (!sctx) return;
      var w = canvas.width;
      var h = canvas.height;
      sctx.save();
      if (flipHoriz) {
        sctx.translate(w, 0);
        sctx.scale(-1, 1);
      }
      sctx.fillStyle = '#f8fafc';
      sctx.fillRect(0, 0, w, h);

      sctx.fillStyle = '#dc141c';
      sctx.fillRect(0, 0, w, 24);

      var blueGrad = sctx.createLinearGradient(340, 110, 960, 200);
      blueGrad.addColorStop(0.0, '#d8e6f7');
      blueGrad.addColorStop(0.5, '#9ab9e0');
      blueGrad.addColorStop(1.0, '#bfd6f2');
      sctx.fillStyle = blueGrad;
      sctx.beginPath();
      sctx.moveTo(220, 195);
      sctx.bezierCurveTo(460, 205, 670, 140, 960, 108);
      sctx.lineTo(1024, 118);
      sctx.lineTo(1024, 200);
      sctx.bezierCurveTo(740, 175, 510, 230, 220, 220);
      sctx.closePath();
      sctx.fill();

      var swooshGrad = sctx.createRadialGradient(485, 110, 30, 495, 150, 380);
      swooshGrad.addColorStop(0.0, '#050608');
      swooshGrad.addColorStop(0.45, '#0b0c10');
      swooshGrad.addColorStop(0.76, '#990c14');
      swooshGrad.addColorStop(1.0, '#e1151d');
      sctx.fillStyle = swooshGrad;
      sctx.beginPath();
      sctx.moveTo(155, 102);
      sctx.bezierCurveTo(330, 192, 650, 192, 855, 102);
      sctx.lineTo(915, 112);
      sctx.bezierCurveTo(705, 245, 305, 245, 115, 118);
      sctx.closePath();
      sctx.fill();

      var redSkirtGrad = sctx.createLinearGradient(0, 175, 0, h);
      redSkirtGrad.addColorStop(0.0, '#e51620');
      redSkirtGrad.addColorStop(0.65, '#d4121b');
      redSkirtGrad.addColorStop(1.0, '#a80c14');
      sctx.fillStyle = redSkirtGrad;
      sctx.beginPath();
      sctx.moveTo(0, 118);
      sctx.bezierCurveTo(95, 134, 130, 196, 250, 200);
      sctx.bezierCurveTo(460, 206, 670, 192, 845, 178);
      sctx.bezierCurveTo(935, 170, 985, 162, 1024, 156);
      sctx.lineTo(1024, h);
      sctx.lineTo(0, h);
      sctx.closePath();
      sctx.fill();
      sctx.restore();

      // Immediate "Dola" badge directly on fallback texture (left-to-right on both flanks)
      sctx.save();
      sctx.font = 'italic 900 36px Georgia, serif';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.strokeStyle = '#608bc4';
      sctx.lineWidth = 4;
      var logoX = flipHoriz ? w * 0.238 : w * 0.795;
      sctx.strokeText('Dola', logoX, h * 0.465);
      sctx.fillStyle = '#ffffff';
      sctx.fillText('Dola', logoX, h * 0.465);
      sctx.restore();
    }

    // 1A. DOOR-SIDE (+X) LIVERY TEXTURE (1024 x 284): u=0 Front (+Z) -> u=1 Rear (-Z)
    var sideDoorCanvas = document.createElement('canvas');
    sideDoorCanvas.width = 1024;
    sideDoorCanvas.height = 284;
    drawSideFallback(sideDoorCanvas, true);

    // 1B. DRIVER-SIDE (-X) LIVERY TEXTURE (1024 x 284): u=0 Rear (-Z) -> u=1 Front (+Z)
    var sideDriverCanvas = document.createElement('canvas');
    sideDriverCanvas.width = 1024;
    sideDriverCanvas.height = 284;
    drawSideFallback(sideDriverCanvas, false);

    // 3. FRONT FASCIA TEXTURE (512 x 512): Image 1
    var frontCanvas = document.createElement('canvas');
    frontCanvas.width = 512;
    frontCanvas.height = 512;
    var fctx = frontCanvas.getContext('2d');
    if (fctx) {
      fctx.fillStyle = '#de0c14';
      fctx.fillRect(0, 0, 512, 512);
      fctx.fillStyle = '#f8fafc';
      fctx.beginPath();
      fctx.moveTo(22, 338);
      fctx.lineTo(148, 368);
      fctx.lineTo(222, 434);
      fctx.lineTo(290, 434);
      fctx.lineTo(364, 368);
      fctx.lineTo(490, 338);
      fctx.lineTo(474, 396);
      fctx.lineTo(364, 422);
      fctx.lineTo(306, 464);
      fctx.lineTo(206, 464);
      fctx.lineTo(148, 422);
      fctx.lineTo(38, 396);
      fctx.closePath();
      fctx.fill();
      fctx.fillStyle = '#cbd5e1';
      fctx.fillRect(190, 378, 132, 46);
      fctx.fillStyle = '#111827';
      fctx.fillRect(156, 468, 200, 36);
    }

    // 4. REAR FASCIA TEXTURE (512 x 512): Image 2
    var rearCanvas = document.createElement('canvas');
    rearCanvas.width = 512;
    rearCanvas.height = 512;
    var rctx = rearCanvas.getContext('2d');
    if (rctx) {
      rctx.fillStyle = '#de0c14';
      rctx.fillRect(0, 0, 512, 512);
      rctx.fillStyle = '#070a10';
      rctx.fillRect(72, 46, 368, 128);
      rctx.fillStyle = '#facc15';
      rctx.font = 'bold 38px sans-serif';
      rctx.textAlign = 'center';
      rctx.textBaseline = 'middle';
      rctx.fillText('দোলা', 256, 92);
      rctx.fillStyle = '#ffffff';
      rctx.font = 'bold 20px sans-serif';
      rctx.fillText('ঢাকা খুলনা', 256, 130);
      rctx.fillStyle = '#1e293b';
      rctx.fillRect(88, 184, 336, 96);
      rctx.fillStyle = '#cbd5e1';
      for (var lv = 0; lv < 5; lv++) {
        rctx.fillRect(96, 194 + lv * 16, 320, 8);
      }
      rctx.fillStyle = '#f8fafc';
      rctx.fillRect(0, 386, 512, 34);
      rctx.fillStyle = '#0f172a';
      rctx.fillRect(0, 358, 512, 28);
    }

    // 5. FRONT WINDSHIELD SUNSTRIP STICKER (512 x 200): Image 1 header + mosque photo card
    var stripCanvas = document.createElement('canvas');
    stripCanvas.width = 512;
    stripCanvas.height = 200;
    var stctx = stripCanvas.getContext('2d');
    if (stctx) {
      var sg = stctx.createLinearGradient(0, 0, 0, 200);
      sg.addColorStop(0.0, 'rgba(5, 7, 12, 0.96)');
      sg.addColorStop(0.70, 'rgba(5, 7, 12, 0.88)');
      sg.addColorStop(0.95, 'rgba(5, 7, 12, 0.0)');
      stctx.fillStyle = sg;
      stctx.fillRect(0, 0, 512, 200);
      stctx.fillStyle = '#ffffff';
      stctx.font = 'italic 900 54px sans-serif';
      stctx.textAlign = 'center';
      stctx.textBaseline = 'middle';
      stctx.fillText('DOLA', 256, 46);
      stctx.fillStyle = '#facc15';
      stctx.font = 'bold 34px sans-serif';
      stctx.fillText('দোলা', 340, 102);
      stctx.fillStyle = '#ffffff';
      stctx.font = 'bold 18px sans-serif';
      stctx.fillText('ঢাকা খুলনা', 340, 134);
    }

    var sideDoorTex = finalizeTex(sideDoorCanvas);
    var sideDriverTex = finalizeTex(sideDriverCanvas);
    var frontTex = finalizeTex(frontCanvas);
    var rearTex = finalizeTex(rearCanvas);
    var sunstripTex = finalizeTex(stripCanvas);

    // Load exact cropped user-provided Dola skin image files from assets/showroom/
    if (typeof Image !== 'undefined') {
      function bindAssetImage(relUrl, targetCanvas, targetTex, sideFix) {
        var img = new Image();
        img.onload = function () {
          try {
            var c = targetCanvas.getContext('2d');
            if (c) {
              var cw = targetCanvas.width;
              var ch = targetCanvas.height;
              c.clearRect(0, 0, cw, ch);
              c.save();
              if (sideFix && sideFix.flipHoriz) {
                c.translate(cw, 0);
                c.scale(-1, 1);
              }
              c.drawImage(img, 0, 0, cw, ch);
              c.restore();

              if (sideFix && sideFix.fixDolaWord) {
                var x0 = Math.max(0, Math.floor(cw * sideFix.patchU0));
                var x1 = Math.min(cw - 1, Math.ceil(cw * sideFix.patchU1));
                var yTop = Math.floor(ch * 0.39);
                var yBot = Math.ceil(ch * 0.545);
                try {
                  var topStrip = c.getImageData(x0, yTop, Math.max(1, x1 - x0), 1).data;
                  var botStrip = c.getImageData(x0, yBot, Math.max(1, x1 - x0), 1).data;
                  for (var px = 0; px < (x1 - x0); px++) {
                    var idx = px * 4;
                    var g = c.createLinearGradient(0, yTop, 0, yBot);
                    g.addColorStop(0, 'rgb(' + topStrip[idx] + ',' + topStrip[idx + 1] + ',' + topStrip[idx + 2] + ')');
                    g.addColorStop(1, 'rgb(' + botStrip[idx] + ',' + botStrip[idx + 1] + ',' + botStrip[idx + 2] + ')');
                    c.fillStyle = g;
                    c.fillRect(x0 + px, yTop, 1, yBot - yTop);
                  }
                } catch (_imgErr) {
                  c.fillStyle = '#9bb9e0';
                  c.fillRect(x0, yTop, Math.max(1, x1 - x0), yBot - yTop);
                }
                c.save();
                c.font = 'italic 900 32px Georgia, serif';
                c.textAlign = 'center';
                c.textBaseline = 'middle';
                c.lineWidth = 2.5;
                c.strokeStyle = 'rgba(88, 128, 182, 0.72)';
                c.strokeText('Dola', cw * sideFix.textX, ch * 0.468);
                c.fillStyle = 'rgba(248, 251, 255, 0.96)';
                c.fillText('Dola', cw * sideFix.textX, ch * 0.468);
                c.restore();
              }

              targetTex.needsUpdate = true;
            }
          } catch (_e) {}
        };
        img.src = relUrl;
      }

      bindAssetImage('dola_side_door.jpg', sideDoorCanvas, sideDoorTex, {
        flipHoriz: true,
        fixDolaWord: true,
        patchU0: 0.16,
        patchU1: 0.315,
        textX: 0.238
      });
      bindAssetImage('dola_side_driver.jpg', sideDriverCanvas, sideDriverTex, {
        flipHoriz: true,
        fixDolaWord: true,
        patchU0: 0.735,
        patchU1: 0.895,
        textX: 0.815
      });
      bindAssetImage('dola_front.jpg', frontCanvas, frontTex, null);
      bindAssetImage('dola_rear.jpg', rearCanvas, rearTex, null);
      bindAssetImage('dola_sunstrip.png', stripCanvas, sunstripTex, null);
    }

    cachedDolaTextures = {
      sideTex: sideDoorTex,
      sideDriverTex: sideDriverTex,
      frontTex: frontTex,
      rearTex: rearTex,
      sunstripTex: sunstripTex,
      available: true
    };
    return cachedDolaTextures;
  }

  /**
   * Evaluates either the uploaded Dola Paribahan (দোলা পরিবহন) skin (bdLiveryMode >= 0.5)
   * or dynamic BusCatalog operator colors (bdLiveryMode < 0.5), while preserving
   * continuous black glass window bands, wheel tires/rims, headlights, and panel AO.
   */
  var LIVERY_EVAL_GLSL = [
    'uniform sampler2D bdSideTex;',
    'uniform sampler2D bdSideDriverTex;',
    'uniform sampler2D bdFrontTex;',
    'uniform sampler2D bdRearTex;',
    'uniform float bdHasDolaTex;',
    'uniform float bdLiveryMode;',
    'uniform vec3 bdBodyCol;',
    'uniform vec3 bdRoofCol;',
    'uniform vec3 bdSkirtCol;',
    'uniform vec3 bdAccentCol;',
    'struct LiverySample {',
    '  vec3 color;',
    '  float roughness;',
    '  float metalness;',
    '  float blendWeight;',
    '  float isGlassBand;',
    '};',
    'vec3 bdSrgbToLinear(vec3 c) {',
    '  return pow(max(c, vec3(0.0001)), vec3(2.2));',
    '}',
    'LiverySample evaluateCoachLivery(vec3 p, vec3 n, vec3 origRgb, float origMet) {',
    '  LiverySample outS;',
    '  outS.color = origRgb;',
    '  outS.roughness = 0.25;',
    '  outS.metalness = origMet;',
    '  outS.blendWeight = 0.0;',
    '  outS.isGlassBand = 0.0;',
    '',
    '  float x = p.x;',
    '  float y = p.y;',
    '  float z = p.z;',
    '  float ax = abs(x);',
    '  vec3 nn = normalize(n);',
    '  float tZ = clamp((z + 0.95) / 1.90, 0.0, 1.0);',
    '  float vY = clamp((y + 0.29) / 0.555, 0.0, 1.0);',
    '',
    '  // Preserve rubber tires & metallic alloy wheel rims inside wheel cylinders',
    '  float dFrontWheel = length(vec2(z - 0.51, y + 0.23));',
    '  float dRearWheel  = length(vec2(z + 0.46, y + 0.23));',
    '  if (ax > 0.115 && y < -0.075 && min(dFrontWheel, dRearWheel) < 0.146) {',
    '    return outS;',
    '  }',
    '',
    '  float origLuma = dot(origRgb, vec3(0.2126, 0.7152, 0.0722));',
    '  float origMax  = max(origRgb.r, max(origRgb.g, origRgb.b));',
    '  float origMin  = min(origRgb.r, min(origRgb.g, origRgb.b));',
    '  float origChroma = origMax - origMin;',
    '',
    '  vec3 colBlackGlass = vec3(0.003, 0.004, 0.007);',
    '',
    '  // 1) Side & Rear Window Band + Front Windshield Bottom Cowl ONLY (no top/left/right black border on front glass)',
    '  float sideDip = smoothstep(0.56, 0.79, z) * 0.078;',
    '  float sideWinBot = 0.064 - sideDip;',
    '  float sideWinTop = 0.226 - smoothstep(0.75, 0.90, z) * 0.018 - smoothstep(-0.78, -0.92, z) * 0.015;',
    '  float inSideBand = step(0.140, ax) * step(-0.87, z) * step(z, 0.81)',
    '                   * smoothstep(sideWinBot - 0.004, sideWinBot + 0.003, y)',
    '                   * (1.0 - smoothstep(sideWinTop - 0.003, sideWinTop + 0.004, y));',
    '  float isMirrorZone = step(0.205, ax) * step(0.74, z);',
    '  inSideBand *= (1.0 - isMirrorZone);',
    '',
    '  float inRearGlass = step(z, -0.82) * step(-0.20, nn.z * -1.0)',
    '                    * (1.0 - smoothstep(0.152, 0.162, ax))',
    '                    * smoothstep(0.082, 0.090, y) * (1.0 - smoothstep(0.218, 0.226, y));',
    '',
    '  // Front windshield black cowl trim ONLY at narrow bottom edge (y in [-0.088, -0.068]); top/left/right stay body paint!',
    '  float inFrontFrame = step(0.80, z) * step(0.32, nn.z)',
    '                     * (1.0 - smoothstep(0.140, 0.148, ax))',
    '                     * smoothstep(-0.088, -0.082, y) * (1.0 - smoothstep(-0.074, -0.068, y));',
    '',
    '  float inDoorJamb = step(0.155, x) * step(0.25, nn.x)',
    '                   * smoothstep(0.644, 0.650, z) * (1.0 - smoothstep(0.808, 0.814, z))',
    '                   * smoothstep(-0.290, -0.284, y) * (1.0 - smoothstep(0.202, 0.208, y));',
    '',
    '  float glassBand = clamp(max(max(inSideBand, inDoorJamb), max(inRearGlass, inFrontFrame)), 0.0, 1.0);',
    '  if (glassBand > 0.5) {',
    '    vec3 glassCol = colBlackGlass;',
    '    if (bdLiveryMode > 0.5 && bdHasDolaTex > 0.5 && inRearGlass > 0.5 && y > 0.145) {',
    '      float rearU = clamp((0.205 - x) / 0.410, 0.0, 1.0);',
    '      vec3 rTex = bdSrgbToLinear(texture2D(bdRearTex, vec2(rearU, vY)).rgb);',
    '      float rTextMask = smoothstep(0.08, 0.28, max(rTex.r, rTex.g) - rTex.b);',
    '      glassCol = mix(glassCol, rTex, rTextMask);',
    '    }',
    '    outS.color = glassCol;',
    '    outS.roughness = 0.045;',
    '    outS.metalness = 0.18;',
    '    outS.blendWeight = 0.95;',
    '    outS.isGlassBand = 1.0;',
    '    return outS;',
    '  }',
    '',
    '  // Preserve saturated emblems/tail lights/turn signals & dark grilles/headlight internals',
    '  float isHeadlightLens = step(0.81, z) * (1.0 - step(-0.135, y)) * step(0.095, ax) * step(0.29, origMet);',
    '  if (origChroma > 0.095 || origLuma < 0.042 || isHeadlightLens > 0.5) {',
    '    if (isHeadlightLens > 0.5) {',
    '      outS.roughness = 0.06;',
    '      outS.metalness = 0.72;',
    '    }',
    '    return outS;',
    '  }',
    '  if (z > 0.85 && y < -0.145 && ax < 0.11 && origLuma < 0.18) {',
    '    outS.roughness = 0.42;',
    '    outS.metalness = 0.22;',
    '    return outS;',
    '  }',
    '',
    '  float microShade = clamp(pow(max(origLuma / 0.62, 0.001), 0.36), 0.54, 1.06);',
    '  vec3 paintCol = vec3(0.92);',
    '  float paintRough = 0.13;',
    '  float paintMet = 0.18;',
    '',
    '  if (bdLiveryMode > 0.5) {',
    '    // === DOLA PARIBAHAN (দোলা পরিবহন) EXACT 4-SIDE UPLOADED SKIN ===',
    '    vec3 colDolaCrimson = vec3(0.76, 0.012, 0.018);',
    '    vec3 dolaSide = vec3(0.94);',
    '    vec3 dolaFront = colDolaCrimson;',
    '    vec3 dolaRear = colDolaCrimson;',
    '',
    '    if (bdHasDolaTex > 0.5) {',
    '      // Door side (+X): u=0 Front (+Z) -> u=1 Rear (-Z); Driver side (-X): u=0 Rear (-Z) -> u=1 Front (+Z)',
    '      if (x >= 0.0) {',
    '        dolaSide = bdSrgbToLinear(texture2D(bdSideTex, vec2(1.0 - tZ, vY)).rgb);',
    '      } else {',
    '        dolaSide = bdSrgbToLinear(texture2D(bdSideDriverTex, vec2(tZ, vY)).rgb);',
    '      }',
    '',
    '      // Front Fascia (Image 1) — clean crimson red around top/left/right A-pillars (no black border around top/sides of glass)',
    '      float frontU = clamp((x + 0.205) / 0.410, 0.0, 1.0);',
    '      dolaFront = bdSrgbToLinear(texture2D(bdFrontTex, vec2(frontU, vY)).rgb);',
    '      if (y > -0.072) {',
    '        float fLuma = dot(dolaFront, vec3(0.2126, 0.7152, 0.0722));',
    '        float isCornerAmber = smoothstep(0.10, 0.28, dolaFront.g) * step(0.20, y);',
    '        if (fLuma < 0.08 && isCornerAmber < 0.2) {',
    '          dolaFront = colDolaCrimson;',
    '        }',
    '      }',
    '',
    '      // Rear Fascia (Image 2)',
    '      float rearU = clamp((0.205 - x) / 0.410, 0.0, 1.0);',
    '      dolaRear = bdSrgbToLinear(texture2D(bdRearTex, vec2(rearU, vY)).rgb);',
    '    } else {',
    '      vec3 colDolaWhite = vec3(0.92, 0.94, 0.97);',
    '      vec3 colDolaRed   = colDolaCrimson;',
    '      vec3 colDolaGrey  = vec3(0.056, 0.061, 0.068);',
    '      vec3 colDolaBlack = vec3(0.008, 0.009, 0.012);',
    '      float skirtEdge = -0.105 + smoothstep(0.18, 0.0, tZ) * 0.095 + smoothstep(0.84, 1.0, tZ) * 0.045;',
    '      float isSkirt = 1.0 - smoothstep(skirtEdge - 0.006, skirtEdge + 0.006, y);',
    '      float arcY = 0.06 - 0.20 * sin(clamp((tZ - 0.12) / 0.74, 0.0, 1.0) * 3.14159);',
    '      float isSwoosh = (1.0 - smoothstep(0.028, 0.045, abs(y - arcY))) * step(0.10, tZ) * step(tZ, 0.88);',
    '      dolaSide = mix(colDolaWhite, colDolaBlack, isSwoosh * 0.88);',
    '      dolaSide = mix(dolaSide, colDolaRed, isSkirt);',
    '      dolaSide = mix(dolaSide, colDolaGrey, smoothstep(0.236, 0.252, y));',
    '    }',
    '',
    '    float frontBlend = smoothstep(0.70, 0.88, z) * smoothstep(0.12, 0.55, nn.z);',
    '    float rearBlend  = smoothstep(-0.70, -0.88, z) * smoothstep(0.12, 0.55, -nn.z);',
    '    paintCol = mix(dolaSide, dolaFront, frontBlend);',
    '    paintCol = mix(paintCol, dolaRear, rearBlend);',
    '',
    '    // Roof Crown: Crimson red front AC/brow section (z > 0.12) transitioning to sleek charcoal-grey rear roof (like Image 6)',
    '    float roofCrown = smoothstep(0.236, 0.254, y) * smoothstep(0.25, 0.65, nn.y);',
    '    vec3 roofTone = mix(vec3(0.095, 0.105, 0.118), colDolaCrimson, smoothstep(0.05, 0.35, z));',
    '    paintCol = mix(paintCol, roofTone, roofCrown);',
    '',
    '    paintRough = mix(0.12, 0.22, roofCrown);',
    '    paintMet = mix(0.20, 0.14, roofCrown);',
    '  } else {',
    '    // === DYNAMIC SHOP OPERATOR COLORS (Emad / Sakura / Eagle) ===',
    '    vec3 cBody = bdSrgbToLinear(bdBodyCol);',
    '    vec3 cRoof = bdSrgbToLinear(bdRoofCol);',
    '    vec3 cSkirt = bdSrgbToLinear(bdSkirtCol);',
    '    vec3 cAccent = bdSrgbToLinear(bdAccentCol);',
    '    float u = tZ;',
    '    float waveY = -0.095 + 0.045 * sin(u * 3.14159) + smoothstep(0.82, 1.0, u) * 0.035;',
    '    float lowerMask = 1.0 - smoothstep(waveY - 0.008, waveY + 0.008, y);',
    '    float stripeMask = 1.0 - smoothstep(0.012, 0.018, abs(y - (waveY + 0.022)));',
    '    float roofCrown = smoothstep(0.236, 0.254, y);',
    '    paintCol = mix(cBody, cSkirt, lowerMask);',
    '    paintCol = mix(paintCol, cAccent, stripeMask);',
    '    paintCol = mix(paintCol, cRoof, roofCrown);',
    '    paintRough = 0.15;',
    '    paintMet = 0.34;',
    '  }',
    '',
    '  outS.color = paintCol * microShade;',
    '  outS.roughness = paintRough;',
    '  outS.metalness = paintMet;',
    '  outS.blendWeight = smoothstep(0.042, 0.14, origLuma);',
    '  return outS;',
    '}'
  ].join('\n');

  function createLiveryPhysicalMaterial(origMat, maxAnisotropy, sharedUniforms, lowSpecGpu) {
    var aniso = Math.min(maxAnisotropy || 2, 2);
    ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'].forEach(function (slot) {
      var tex = origMat[slot];
      if (tex && tex.isTexture) {
        tex.anisotropy = aniso;
        tex.needsUpdate = true;
      }
    });

    var dolaTex = getDolaTextures(maxAnisotropy);
    var matParams = {
      name: (origMat.name || 'CoachBody') + '_ClearcoatLivery',
      color: 0xffffff,
      map: origMat.map || null,
      normalMap: lowSpecGpu ? null : (origMat.normalMap || null),
      normalScale: origMat.normalScale ? origMat.normalScale.clone() : new THREE.Vector2(1.0, 1.0),
      roughnessMap: origMat.roughnessMap || null,
      metalnessMap: origMat.metalnessMap || null,
      aoMap: origMat.aoMap || null,
      aoMapIntensity: 1.0,
      roughness: 0.18,
      metalness: 0.36,
      envMapIntensity: 1.55,
      side: THREE.FrontSide
    };
    if (!lowSpecGpu && typeof THREE.MeshPhysicalMaterial === 'function') {
      matParams.clearcoat = 1.0;
      matParams.clearcoatRoughness = 0.04;
      matParams.reflectivity = 0.96;
    }
    var phys = (!lowSpecGpu && typeof THREE.MeshPhysicalMaterial === 'function')
      ? new THREE.MeshPhysicalMaterial(matParams)
      : new THREE.MeshStandardMaterial(matParams);

    phys._bdUniforms = sharedUniforms;

    phys.customProgramCacheKey = function () {
      return lowSpecGpu ? 'bd_coach_livery_v8_std' : 'bd_coach_livery_v8_phys';
    };

    phys.onBeforeCompile = function (shader) {
      shader.uniforms.bdSideTex = { value: dolaTex.sideTex };
      shader.uniforms.bdSideDriverTex = { value: dolaTex.sideDriverTex };
      shader.uniforms.bdFrontTex = { value: dolaTex.frontTex };
      shader.uniforms.bdRearTex = { value: dolaTex.rearTex };
      shader.uniforms.bdHasDolaTex = { value: dolaTex.available ? 1.0 : 0.0 };
      shader.uniforms.bdLiveryMode = sharedUniforms.bdLiveryMode;
      shader.uniforms.bdBodyCol = sharedUniforms.bdBodyCol;
      shader.uniforms.bdRoofCol = sharedUniforms.bdRoofCol;
      shader.uniforms.bdSkirtCol = sharedUniforms.bdSkirtCol;
      shader.uniforms.bdAccentCol = sharedUniforms.bdAccentCol;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;'
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvObjPos = position;\nvObjNormal = normal;'
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\n' + COACH_APERTURES_GLSL + '\n' + LIVERY_EVAL_GLSL + '\nfloat bdCachedRough;\nfloat bdCachedMet;\nfloat bdCachedBlend;'
        )
        .replace(
          '#include <map_fragment>',
          [
            '#include <map_fragment>',
            'if (stubbyMirrorCutMask(vObjPos) > 0.5) { discard; }',
            'if (windshieldApertureMask(vObjPos, vObjNormal) > 0.55) { discard; }',
            'if (driverWindowApertureMask(vObjPos, vObjNormal) > 0.55) { discard; }',
            'if (passengerDoorApertureMask(vObjPos, vObjNormal) > 0.55) { discard; }',
            'if (sidePassengerWindowApertureMask(vObjPos, vObjNormal) > 0.55) { discard; }',
            'if (rearWindowApertureMask(vObjPos, vObjNormal) > 0.55) { discard; }',
            'float bdOrigMetSample = 0.0;',
            '#ifdef USE_METALNESSMAP',
            '  bdOrigMetSample = texture2D( metalnessMap, vUv ).b;',
            '#endif',
            'LiverySample bdLiv = evaluateCoachLivery(vObjPos, vObjNormal, diffuseColor.rgb, bdOrigMetSample);',
            'diffuseColor.rgb = mix(diffuseColor.rgb, bdLiv.color, bdLiv.blendWeight);',
            'bdCachedRough = bdLiv.roughness;',
            'bdCachedMet = bdLiv.metalness;',
            'bdCachedBlend = bdLiv.blendWeight;'
          ].join('\n')
        )
        .replace(
          '#include <roughnessmap_fragment>',
          [
            '#include <roughnessmap_fragment>',
            'roughnessFactor = mix(roughnessFactor, bdCachedRough, bdCachedBlend);'
          ].join('\n')
        )
        .replace(
          '#include <metalnessmap_fragment>',
          [
            '#include <metalnessmap_fragment>',
            'metalnessFactor = mix(metalnessFactor, bdCachedMet, bdCachedBlend);'
          ].join('\n')
        );
    };

    phys.needsUpdate = true;
    return phys;
  }

  /**
   * Builds smooth, glossy, physically reflective transparent 3D glass overlays
   * extracted directly from GLB triangles for Front Windshield, Driver Side Window,
   * Left/Right Passenger Side Windows, and Rear Window.
   */
  function buildGlbGlassOverlaySubMeshes(sourceMesh, sharedUniforms, lowSpecGpu) {
    var geom = sourceMesh.geometry;
    if (!geom || !geom.attributes || !geom.attributes.position || !geom.attributes.normal) {
      return [];
    }
    var usePhysGlass = !lowSpecGpu && typeof THREE.MeshPhysicalMaterial === 'function';
    function makeGlassMat(params) {
      if (usePhysGlass) {
        var p = Object.assign({}, params, {
          clearcoat: 1.0,
          clearcoatRoughness: 0.025,
          reflectivity: 0.96,
          roughness: 0.025
        });
        return new THREE.MeshPhysicalMaterial(p);
      }
      return new THREE.MeshStandardMaterial(params);
    }

    var pos = geom.attributes.position;
    var norm = geom.attributes.normal;
    var uv = geom.attributes.uv;
    var idx = geom.index;
    var triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);

    var wsPos = [], wsNorm = [], wsUv = [];
    var drvPos = [], drvNorm = [], drvUv = [];
    var sidePos = [], sideNorm = [], sideUv = [];
    var rearPos = [], rearNorm = [], rearUv = [];

    for (var t = 0; t < triCount; t++) {
      var i0 = idx ? idx.getX(t * 3) : t * 3;
      var i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      var i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

      var cx = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3.0;
      var cy = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3.0;
      var cz = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3.0;
      var cnx = (norm.getX(i0) + norm.getX(i1) + norm.getX(i2)) / 3.0;
      var cnz = (norm.getZ(i0) + norm.getZ(i1) + norm.getZ(i2)) / 3.0;

      var verts = [i0, i1, i2];
      var k, vi;

      if (cz > 0.78 && cnz > 0.25 && Math.abs(cx) < 0.185 && cy > -0.12 && cy < 0.225) {
        for (k = 0; k < 3; k++) {
          vi = verts[k];
          wsPos.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
          wsNorm.push(norm.getX(vi), norm.getY(vi), norm.getZ(vi));
          if (uv) wsUv.push(uv.getX(vi), uv.getY(vi));
        }
      }

      if (cx < -0.15 && cnx < -0.25 && cz > 0.62 && cz < 0.84 && cy > -0.04 && cy < 0.22) {
        for (k = 0; k < 3; k++) {
          vi = verts[k];
          drvPos.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
          drvNorm.push(norm.getX(vi), norm.getY(vi), norm.getZ(vi));
          if (uv) drvUv.push(uv.getX(vi), uv.getY(vi));
        }
      }

      if (Math.abs(cx) > 0.14 && Math.abs(cnx) > 0.22 && cz > -0.87 && cz < 0.645 && cy > 0.065 && cy < 0.228) {
        for (k = 0; k < 3; k++) {
          vi = verts[k];
          sidePos.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
          sideNorm.push(norm.getX(vi), norm.getY(vi), norm.getZ(vi));
          if (uv) sideUv.push(uv.getX(vi), uv.getY(vi));
        }
      }

      if (cz < -0.80 && cnz < -0.22 && Math.abs(cx) < 0.16 && cy > 0.08 && cy < 0.23) {
        for (k = 0; k < 3; k++) {
          vi = verts[k];
          rearPos.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
          rearNorm.push(norm.getX(vi), norm.getY(vi), norm.getZ(vi));
          if (uv) rearUv.push(uv.getX(vi), uv.getY(vi));
        }
      }
    }

    var overlays = [];
    var dolaTex = getDolaTextures(4);

    if (wsPos.length > 0) {
      var wsGeom = new THREE.BufferGeometry();
      wsGeom.setAttribute('position', new THREE.Float32BufferAttribute(wsPos, 3));
      wsGeom.setAttribute('normal', new THREE.Float32BufferAttribute(wsNorm, 3));
      if (wsUv.length > 0) wsGeom.setAttribute('uv', new THREE.Float32BufferAttribute(wsUv, 2));

      var wsMat = makeGlassMat({
        name: 'FrontWindshield_TransparentGlass',
        color: 0xc2e2fa,
        transparent: true,
        opacity: 0.13,
        roughness: 0.03,
        metalness: 0.14,
        envMapIntensity: 1.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        side: THREE.FrontSide
      });
      wsMat._bdUniforms = sharedUniforms;
      wsMat.customProgramCacheKey = function () { return usePhysGlass ? 'bd_windshield_glass_v9_phys' : 'bd_windshield_glass_v9_std'; };
      wsMat.onBeforeCompile = function (shader) {
        shader.uniforms.bdSunstripTex = { value: dolaTex.sunstripTex };
        shader.uniforms.bdHasDolaTex = { value: dolaTex.available ? 1.0 : 0.0 };
        shader.uniforms.bdLiveryMode = sharedUniforms ? sharedUniforms.bdLiveryMode : { value: 1.0 };

        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;\nvObjNormal = normal;');
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nuniform sampler2D bdSunstripTex;\nuniform float bdHasDolaTex;\nuniform float bdLiveryMode;\n' + COACH_APERTURES_GLSL
          )
          .replace(
            '#include <map_fragment>',
            [
              '#include <map_fragment>',
              'if (windshieldApertureMask(vObjPos, vObjNormal) < 0.45) { discard; }',
              'float bdFresnel = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.5);',
              'diffuseColor.a = clamp(diffuseColor.a + bdFresnel * 0.20, 0.10, 0.38);',
              'float sunStrip = smoothstep(0.145, 0.175, vObjPos.y);',
              'if (bdLiveryMode > 0.5 && bdHasDolaTex > 0.5 && vObjPos.y > 0.115) {',
              '  float su = clamp((vObjPos.x + 0.154) / 0.308, 0.0, 1.0);',
              '  float sv = clamp((vObjPos.y - 0.115) / 0.072, 0.0, 1.0);',
              '  vec4 st = texture2D(bdSunstripTex, vec2(su, sv));',
              '  vec3 stLin = pow(max(st.rgb, vec3(0.0001)), vec3(2.2));',
              '  diffuseColor.rgb = mix(diffuseColor.rgb, stLin, st.a);',
              '  diffuseColor.a = max(diffuseColor.a, st.a * 0.96);',
              '} else if (bdLiveryMode <= 0.5) {',
              '  diffuseColor.a *= mix(1.0, 2.25, sunStrip);',
              '  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.14, 0.10), sunStrip * 0.72);',
              '}'
            ].join('\n')
          );
      };
      var wsMesh = new THREE.Mesh(wsGeom, wsMat);
      wsMesh.name = 'bd_windshield_glass_overlay';
      wsMesh.renderOrder = 3;
      overlays.push(wsMesh);
    }

    if (drvPos.length > 0) {
      var drvGeom = new THREE.BufferGeometry();
      drvGeom.setAttribute('position', new THREE.Float32BufferAttribute(drvPos, 3));
      drvGeom.setAttribute('normal', new THREE.Float32BufferAttribute(drvNorm, 3));
      if (drvUv.length > 0) drvGeom.setAttribute('uv', new THREE.Float32BufferAttribute(drvUv, 2));

      var drvMat = makeGlassMat({
        name: 'DriverSideWindow_TransparentGlass',
        color: 0xb4dcf8,
        transparent: true,
        opacity: 0.16,
        roughness: 0.03,
        metalness: 0.15,
        envMapIntensity: 1.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        side: THREE.DoubleSide
      });
      drvMat.customProgramCacheKey = function () { return usePhysGlass ? 'bd_driver_window_glass_v9_phys' : 'bd_driver_window_glass_v9_std'; };
      drvMat.onBeforeCompile = function (shader) {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;\nvObjNormal = normal;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\n' + COACH_APERTURES_GLSL)
          .replace(
            '#include <map_fragment>',
            [
              '#include <map_fragment>',
              'if (driverWindowApertureMask(vObjPos, vObjNormal) < 0.45) { discard; }',
              'float bdFresnel = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.5);',
              'diffuseColor.a = clamp(diffuseColor.a + bdFresnel * 0.24, 0.14, 0.45);'
            ].join('\n')
          );
      };
      var drvMesh = new THREE.Mesh(drvGeom, drvMat);
      drvMesh.name = 'bd_driver_window_glass_overlay';
      drvMesh.renderOrder = 3;
      overlays.push(drvMesh);
    }

    if (sidePos.length > 0) {
      var sideGeom = new THREE.BufferGeometry();
      sideGeom.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
      sideGeom.setAttribute('normal', new THREE.Float32BufferAttribute(sideNorm, 3));
      if (sideUv.length > 0) sideGeom.setAttribute('uv', new THREE.Float32BufferAttribute(sideUv, 2));

      var sideWinMat = makeGlassMat({
        name: 'PassengerSideWindows_TransparentGlass',
        color: 0x5c8fb8,
        transparent: true,
        opacity: 0.20,
        roughness: 0.03,
        metalness: 0.16,
        envMapIntensity: 1.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        side: THREE.FrontSide
      });
      sideWinMat.customProgramCacheKey = function () { return usePhysGlass ? 'bd_side_passenger_glass_v9_phys' : 'bd_side_passenger_glass_v9_std'; };
      sideWinMat.onBeforeCompile = function (shader) {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;\nvObjNormal = normal;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\n' + COACH_APERTURES_GLSL)
          .replace(
            '#include <map_fragment>',
            [
              '#include <map_fragment>',
              'if (sidePassengerWindowApertureMask(vObjPos, vObjNormal) < 0.45) { discard; }',
              'float bdFresnel = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.4);',
              'diffuseColor.a = clamp(diffuseColor.a + bdFresnel * 0.25, 0.22, 0.52);'
            ].join('\n')
          );
      };
      var sideWinMesh = new THREE.Mesh(sideGeom, sideWinMat);
      sideWinMesh.name = 'bd_side_passenger_glass_overlay';
      sideWinMesh.renderOrder = 3;
      overlays.push(sideWinMesh);
    }

    if (rearPos.length > 0) {
      var rearGeom = new THREE.BufferGeometry();
      rearGeom.setAttribute('position', new THREE.Float32BufferAttribute(rearPos, 3));
      rearGeom.setAttribute('normal', new THREE.Float32BufferAttribute(rearNorm, 3));
      if (rearUv.length > 0) rearGeom.setAttribute('uv', new THREE.Float32BufferAttribute(rearUv, 2));

      var rearWinMat = makeGlassMat({
        name: 'RearWindow_TransparentGlass',
        color: 0x5c8fb8,
        transparent: true,
        opacity: 0.22,
        roughness: 0.03,
        metalness: 0.16,
        envMapIntensity: 1.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        side: THREE.FrontSide
      });
      rearWinMat._bdUniforms = sharedUniforms;
      rearWinMat.customProgramCacheKey = function () { return usePhysGlass ? 'bd_rear_window_glass_v9_phys' : 'bd_rear_window_glass_v9_std'; };
      rearWinMat.onBeforeCompile = function (shader) {
        shader.uniforms.bdRearTex = { value: dolaTex.rearTex };
        shader.uniforms.bdHasDolaTex = { value: dolaTex.available ? 1.0 : 0.0 };
        shader.uniforms.bdLiveryMode = sharedUniforms ? sharedUniforms.bdLiveryMode : { value: 1.0 };

        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;\nvObjNormal = normal;');
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nuniform sampler2D bdRearTex;\nuniform float bdHasDolaTex;\nuniform float bdLiveryMode;\n' + COACH_APERTURES_GLSL
          )
          .replace(
            '#include <map_fragment>',
            [
              '#include <map_fragment>',
              'if (rearWindowApertureMask(vObjPos, vObjNormal) < 0.45) { discard; }',
              'float bdFresnel = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.4);',
              'diffuseColor.a = clamp(diffuseColor.a + bdFresnel * 0.24, 0.22, 0.48);',
              'if (bdLiveryMode > 0.5 && bdHasDolaTex > 0.5 && vObjPos.y > 0.150) {',
              '  float ru = clamp((0.205 - vObjPos.x) / 0.410, 0.0, 1.0);',
              '  float rv = clamp((vObjPos.y + 0.29) / 0.555, 0.0, 1.0);',
              '  vec3 rt = pow(max(texture2D(bdRearTex, vec2(ru, rv)).rgb, vec3(0.0001)), vec3(2.2));',
              '  float rTextMask = smoothstep(0.08, 0.28, max(rt.r, rt.g) - rt.b);',
              '  diffuseColor.rgb = mix(diffuseColor.rgb, rt, rTextMask);',
              '  diffuseColor.a = max(diffuseColor.a, rTextMask * 0.96);',
              '}'
            ].join('\n')
          );
      };
      var rearWinMesh = new THREE.Mesh(rearGeom, rearWinMat);
      rearWinMesh.name = 'bd_rear_window_glass_overlay';
      rearWinMesh.renderOrder = 3;
      overlays.push(rearWinMesh);
    }

    return overlays;
  }

  var cachedDashGrainTex = null;
  function createDashGrainBumpTexture() {
    if (cachedDashGrainTex) return cachedDashGrainTex;
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    var ctx = c.getContext('2d');
    if (!ctx) return null;
    if (typeof ctx.createImageData === 'function') {
      var imgData = ctx.createImageData(64, 64);
      var d = imgData.data;
      for (var y = 0; y < 64; y++) {
        for (var x = 0; x < 64; x++) {
          var n = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1);
          var v = Math.floor(110 + Math.abs(n) * 45);
          var idx = (y * 64 + x) * 4;
          d[idx] = v;
          d[idx + 1] = v;
          d[idx + 2] = v;
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } else {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 64, 64);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 4);
    prepCanvasTexture(tex, false);
    cachedDashGrainTex = tex;
    return tex;
  }

  var cachedHinoWoodTex = null;
  function createHinoWoodTexture() {
    if (cachedHinoWoodTex) return cachedHinoWoodTex;
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    var ctx = c.getContext('2d');
    if (!ctx) return null;
    var g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#3b1c12');
    g.addColorStop(0.5, '#5b2b1a');
    g.addColorStop(1, '#32160e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = 'rgba(20, 8, 4, 0.38)';
    ctx.lineWidth = 2;
    for (var i = 0; i < 14; i++) {
      ctx.beginPath();
      var yy = 4 + i * 4.2;
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(85, yy + Math.sin(i) * 4, 170, yy - Math.cos(i) * 4, 256, yy);
      ctx.stroke();
    }
    cachedHinoWoodTex = prepCanvasTexture(new THREE.CanvasTexture(c), true);
    return cachedHinoWoodTex;
  }

  var cachedAftabQuiltTex = null;
  function createAftabQuiltTexture() {
    if (cachedAftabQuiltTex) return cachedAftabQuiltTex;
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    var ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#5c141d';
    ctx.fillRect(0, 0, 256, 256);
    // Cream center insert panel typical of Aftab / BD luxury coaches
    ctx.fillStyle = '#dfd1b8';
    ctx.fillRect(46, 14, 164, 228);
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 14, 164, 228);
    // Diamond quilt stitching
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.34)';
    ctx.lineWidth = 1.5;
    for (var d = -220; d <= 260; d += 24) {
      ctx.beginPath();
      ctx.moveTo(46, d);
      ctx.lineTo(210, d + 164);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(210, d);
      ctx.lineTo(46, d + 164);
      ctx.stroke();
    }
    cachedAftabQuiltTex = prepCanvasTexture(new THREE.CanvasTexture(c), true);
    return cachedAftabQuiltTex;
  }

  function createPlacardTexture() {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 384;
    c.height = 96;
    var ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, 384, 96);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 376, 88);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('সাবধানে চলুন  •  AFTAB HINO 1J', 192, 42);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('DHAKA  ↔  PADMA EXPRESS  ↔  KHULNA', 192, 74);
    return prepCanvasTexture(new THREE.CanvasTexture(c), true);
  }

  var cachedRadialGlows = Object.create(null);
  function createRadialGlowTexture(rgbCss) {
    if (cachedRadialGlows[rgbCss]) return cachedRadialGlows[rgbCss];
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    var ctx = c.getContext('2d');
    if (!ctx) return null;
    var g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.28, 'rgba(' + rgbCss + ',0.90)');
    g.addColorStop(0.65, 'rgba(' + rgbCss + ',0.28)');
    g.addColorStop(1.0, 'rgba(' + rgbCss + ',0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    var tex = prepCanvasTexture(new THREE.CanvasTexture(c), true);
    cachedRadialGlows[rgbCss] = tex;
    return tex;
  }

  function drawDialArcAndTicks(ctx, cx, cy, r, maxLabel, stepLabel, redFromFrac, labels, needleFrac, night, subTitle) {
    var startA = Math.PI * 0.78;
    var endA = Math.PI * 2.22;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#090e17';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#3b485b';
    ctx.stroke();

    // Subtle colored perimeter zone
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, startA, startA + (endA - startA) * redFromFrac);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, startA + (endA - startA) * redFromFrac, endA);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    var numTicks = (labels.length - 1) * 4;
    for (var i = 0; i <= numTicks; i++) {
      var f = i / numTicks;
      var a = startA + (endA - startA) * f;
      var maj = (i % 4 === 0);
      var rIn = r - (maj ? 15 : 10);
      var rOut = r - 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.strokeStyle = (f >= redFromFrac) ? '#ef4444' : '#e2e8f0';
      ctx.lineWidth = maj ? 2.2 : 1.0;
      ctx.stroke();
    }

    for (var li = 0; li < labels.length; li++) {
      var lf = li / (labels.length - 1);
      var la = startA + (endA - startA) * lf;
      var lr = r - 24;
      ctx.fillStyle = (lf >= redFromFrac) ? '#fca5a5' : '#f1f5f9';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[li], cx + Math.cos(la) * lr, cy + Math.sin(la) * lr);
    }

    if (subTitle) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(subTitle, cx, cy + 28);
    }

    // Crisp red-orange analog needle
    var na = startA + (endA - startA) * Math.max(0.0, Math.min(1.0, needleFrac));
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(na) * 10, cy - Math.sin(na) * 10);
    ctx.lineTo(cx + Math.cos(na) * (r - 11), cy + Math.sin(na) * (r - 11));
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#94a3b8';
    ctx.stroke();
    ctx.restore();
  }

  function drawMiniGauge(ctx, cx, cy, r, frac, labelText, warnLow) {
    var startA = Math.PI * 0.85;
    var endA = Math.PI * 2.15;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#090e17';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, startA, endA);
    ctx.strokeStyle = warnLow ? '#f97316' : '#64748b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    var na = startA + (endA - startA) * Math.max(0.05, Math.min(0.95, frac));
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * (r - 6), cy + Math.sin(na) * (r - 6));
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labelText, cx, cy + 12);
    ctx.restore();
  }

  function drawHinoCluster(canvas, state) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var st = state || {};
    var speed = Math.max(0, Math.min(120, Number(st.speedKmh) || 0));
    var rpm = Math.max(550, Math.min(3000, Number(st.rpm) || 720));
    var fuel = (typeof st.fuel === 'number') ? Math.max(0, Math.min(1, st.fuel)) : 0.78;
    var temp = (typeof st.temp === 'number') ? Math.max(0, Math.min(1, st.temp)) : 0.48;
    var night = st.parkingLights !== false;
    var blinkOn = !!st.blinkOn;
    var leftOn = (!!st.leftIndicator || !!st.hazard) && blinkOn;
    var rightOn = (!!st.rightIndicator || !!st.hazard) && blinkOn;
    var headsOn = !!st.headlights;
    var brakeOn = !!st.brake || speed < 1.2;
    var gearStr = st.gear || (speed < 1.5 ? 'N' : ('D' + Math.min(6, Math.max(1, Math.ceil(speed / 16)))));

    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Matte dark charcoal molded cluster housing matching Image 5
    ctx.fillStyle = '#0c111a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#293446';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    // Top warning strip icons
    // Left green arrow + Right green arrow + Headlight icon + Brake indicator
    ctx.fillStyle = leftOn ? '#22c55e' : '#132b1e';
    ctx.beginPath();
    ctx.moveTo(205, 22);
    ctx.lineTo(221, 13);
    ctx.lineTo(221, 31);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = rightOn ? '#22c55e' : '#132b1e';
    ctx.beginPath();
    ctx.moveTo(307, 22);
    ctx.lineTo(291, 13);
    ctx.lineTo(291, 31);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = headsOn ? '#38bdf8' : '#1b2838';
    ctx.fillRect(246, 15, 20, 13);

    if (brakeOn) {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PARK', 256, 44);
    }

    // 1. Left Analog Tachometer (0..30 x100 RPM) + Dual Sub-Gauges
    drawDialArcAndTicks(
      ctx, 118, 92, 68, 30, 5, 0.78,
      ['0', '5', '10', '15', '20', '25', '30'],
      rpm / 3000, night, 'RPM x100'
    );
    drawMiniGauge(ctx, 56, 204, 28, temp, 'TEMP', false);
    drawMiniGauge(ctx, 132, 204, 28, 0.74, 'AIR', false);

    // 2. Center Crisp Olive-Grey Digital Info Screen (like Image 5: time, gear, temp, km/h)
    ctx.fillStyle = '#73857c';
    ctx.fillRect(192, 110, 128, 122);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(192, 110, 128, 122);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('11:42', 202, 132);
    ctx.textAlign = 'right';
    ctx.fillText(gearStr, 310, 132);

    ctx.font = 'bold 14px monospace';
    ctx.fillText('72°C', 310, 168);

    ctx.font = '900 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(speed)) + ' km/h', 256, 208);

    // 3. Right Analog Speedometer (0..120 km/h) + Dual Sub-Gauges
    drawDialArcAndTicks(
      ctx, 394, 92, 68, 120, 20, 0.84,
      ['0', '20', '40', '60', '80', '100', '120'],
      speed / 120, night, 'KM/H'
    );
    drawMiniGauge(ctx, 380, 204, 28, fuel, 'FUEL', true);
    drawMiniGauge(ctx, 456, 204, 28, 0.65, 'VOLT', false);
  }

  function createDashboardScreenTexture(mode) {
    if (typeof document === 'undefined') return null;
    var canvas = document.createElement('canvas');
    if (mode === 'cluster') {
      canvas.width = 512;
      canvas.height = 256;
      drawHinoCluster(canvas, {
        speedKmh: 0,
        rpm: 750,
        fuel: 0.80,
        temp: 0.48,
        gear: 'N',
        parkingLights: true,
        brake: true
      });
    } else {
      canvas.width = 256;
      canvas.height = 128;
      var ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 256, 128);
      var tex = new THREE.CanvasTexture(canvas);
      return prepCanvasTexture(tex, true);
    }

    var tex = new THREE.CanvasTexture(canvas);
    return prepCanvasTexture(tex, true);
  }

  function createDestinationLedTexture(text) {
    if (typeof document === 'undefined') return null;
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 88);

    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text || 'BANGLADESH').toUpperCase().slice(0, 16), 256, 50);

    var tex = new THREE.CanvasTexture(canvas);
    return prepCanvasTexture(tex, true);
  }

  function createSunstripInteriorTexture(brandText) {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 1024;
    c.height = 200;
    var ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 0, 1024, 200);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 188, 1024, 12);

    // Exterior sunstrip text viewed backwards/mirrored from inside the driver cockpit
    ctx.save();
    ctx.translate(512, 104);
    ctx.scale(-1.05, 1.15);
    ctx.fillStyle = '#7de6c6';
    ctx.font = '900 132px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(brandText || 'DOLA').toUpperCase(), 0, 0);
    ctx.restore();

    var tex = new THREE.CanvasTexture(c);
    return prepCanvasTexture(tex, true);
  }

  function createPenguinStickerTexture() {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 140;
    var ctx = c.getContext('2d');
    if (!ctx) return null;

    var sky = ctx.createLinearGradient(0, 0, 0, 88);
    sky.addColorStop(0, '#6b8eb8');
    sky.addColorStop(1, '#c7d9ec');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 88);

    var snow = ctx.createLinearGradient(0, 84, 0, 140);
    snow.addColorStop(0, '#e8f1fa');
    snow.addColorStop(1, '#cbd8e8');
    ctx.fillStyle = snow;
    ctx.fillRect(0, 84, 256, 56);

    function drawPenguin(px, py, sc) {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 26, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18202c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(0, 3, 7, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18202c';
      ctx.beginPath();
      ctx.arc(0, -21, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(6, -22);
      ctx.lineTo(13, -19);
      ctx.lineTo(6, -17);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawPenguin(110, 86, 0.72);
    drawPenguin(134, 84, 1.05);
    drawPenguin(158, 86, 0.85);
    drawPenguin(176, 84, 1.08);

    var tex = new THREE.CanvasTexture(c);
    return prepCanvasTexture(tex, true);
  }

  function createKaabaStickerTexture() {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 140;
    var ctx = c.getContext('2d');
    if (!ctx) return null;

    var sky = ctx.createLinearGradient(0, 0, 0, 56);
    sky.addColorStop(0, '#5a7ea8');
    sky.addColorStop(1, '#d9d4cc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 62);

    // Masjid al-Haram colonnade arches & minarets
    ctx.fillStyle = '#d4c8b4';
    ctx.fillRect(0, 44, 256, 36);
    [32, 86, 178, 224].forEach(function (mx) {
      ctx.fillStyle = '#cbbba4';
      ctx.fillRect(mx - 3, 14, 6, 36);
      ctx.fillStyle = '#a18c6e';
      ctx.beginPath();
      ctx.moveTo(mx - 4, 14);
      ctx.lineTo(mx, 4);
      ctx.lineTo(mx + 4, 14);
      ctx.closePath();
      ctx.fill();
    });

    ctx.fillStyle = '#6b5e4c';
    for (var ax = 6; ax < 252; ax += 14) {
      ctx.fillRect(ax, 54, 8, 16);
    }

    // White marble courtyard & crowd speckling
    ctx.fillStyle = '#c8c4be';
    ctx.fillRect(0, 76, 256, 64);
    for (var py = 80; py < 136; py += 4) {
      for (var px = 4; px < 252; px += 6) {
        ctx.fillStyle = ((px + py) % 3 === 0) ? '#334155' : (((px * 7 + py) % 2 === 0) ? '#94a3b8' : '#f1f5f9');
        ctx.fillRect(px, py, 3, 3);
      }
    }

    // Holy Kaaba cube + gold Kiswah belt
    ctx.fillStyle = '#090b10';
    ctx.fillRect(108, 60, 40, 38);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(108, 68, 40, 4);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(108, 60, 40, 38);

    var tex = new THREE.CanvasTexture(c);
    return prepCanvasTexture(tex, true);
  }

  function createSwirlStickerTexture() {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    var ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, 256, 128);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(16, 72);
    ctx.bezierCurveTo(60, 28, 118, 92, 164, 48);
    ctx.bezierCurveTo(192, 22, 232, 52, 240, 82);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(82, 62, 16, 0.2, Math.PI * 1.65);
    ctx.stroke();
    var tex = new THREE.CanvasTexture(c);
    return prepCanvasTexture(tex, true);
  }

  function createMultiSwitchGridTexture() {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    var ctx = c.getContext('2d');
    if (!ctx) return null;

    // Dark sculpted European coach switch console base (matching Image 5)
    ctx.fillStyle = '#1c2026';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#0b0e13';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 92);

    var cols = 7;
    var swW = 28;
    var swH = 34;
    for (var row = 0; row < 2; row++) {
      for (var col = 0; col < cols; col++) {
        var tx = 14 + col * 33;
        var ty = 11 + row * 40;
        ctx.fillStyle = '#0a0d12';
        ctx.fillRect(tx - 1, ty - 1, swW + 2, swH + 2);
        var grad = ctx.createLinearGradient(tx, ty, tx, ty + swH);
        grad.addColorStop(0, '#363b42');
        grad.addColorStop(0.55, '#252930');
        grad.addColorStop(1, '#191c22');
        ctx.fillStyle = grad;
        ctx.fillRect(tx + 1, ty + 1, swW - 2, swH - 2);

        // Crisp miniature etched white/amber automotive switch symbol
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(tx + 9, ty + 9, 10, 8);
        ctx.fillStyle = (row === 1 && col < 3) ? '#f59e0b' : '#64748b';
        ctx.fillRect(tx + 8, ty + 24, 12, 3);
      }
    }

    var tex = new THREE.CanvasTexture(c);
    return prepCanvasTexture(tex, true);
  }

  function createReverseCamTexture() {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 176;
    var ctx = c.getContext('2d');
    if (!ctx) return null;

    // Sky horizon + greenery on sides + perspective asphalt highway
    var sky = ctx.createLinearGradient(0, 0, 0, 52);
    sky.addColorStop(0, '#8baac7');
    sky.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 52);

    ctx.fillStyle = '#4d5d44';
    ctx.fillRect(0, 42, 74, 134);
    ctx.fillRect(182, 42, 74, 134);

    // Asphalt road surface converging toward horizon
    ctx.fillStyle = '#62686e';
    ctx.beginPath();
    ctx.moveTo(92, 44);
    ctx.lineTo(164, 44);
    ctx.lineTo(246, 176);
    ctx.lineTo(10, 176);
    ctx.closePath();
    ctx.fill();

    // Dashed white lane line down center
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(128, 46);
    ctx.lineTo(128, 176);
    ctx.stroke();
    ctx.setLineDash([]);

    // Green, Yellow, Red reversing guide rails matching Image 5
    [
      { sX: 86, eX: 34, dir: 1 },
      { sX: 170, eX: 222, dir: -1 }
    ].forEach(function (side) {
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(side.sX, 66);
      ctx.lineTo((side.sX + side.eX) * 0.5, 114);
      ctx.stroke();

      ctx.strokeStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo((side.sX + side.eX) * 0.5, 114);
      ctx.lineTo(side.eX + side.dir * 8, 146);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(side.eX + side.dir * 8, 146);
      ctx.lineTo(side.eX, 168);
      ctx.stroke();
    });

    // Bottom monitor bezel strip with "MENU" & status dots
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 152, 256, 24);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MENU', 10, 167);
    for (var d = 0; d < 4; d++) {
      ctx.beginPath();
      ctx.arc(106 + d * 14, 164, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    var tex = new THREE.CanvasTexture(c);
    return prepCanvasTexture(tex, true);
  }

  function createAcDisplayTexture() {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 120;
    var ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#1f2329';
    ctx.fillRect(0, 0, 256, 120);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 8, 108, 48);
    ctx.strokeRect(10, 62, 54, 48);
    ctx.strokeRect(68, 62, 54, 48);
    ctx.strokeRect(126, 62, 54, 48);
    ctx.strokeRect(184, 62, 62, 48);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▲ ▼', 64, 32);
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('A/C', 37, 86);
    ctx.fillText('❄', 95, 86);
    ctx.fillText('FAN', 153, 86);
    ctx.fillText('18°', 215, 86);

    var tex = new THREE.CanvasTexture(c);
    return prepCanvasTexture(tex, true);
  }

  function createReservePlacardTexture() {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 320;
    c.height = 144;
    var ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 320, 144);

    // Top green strip with gold Bangla operator name (Image 5)
    ctx.fillStyle = '#06603b';
    ctx.fillRect(6, 6, 308, 52);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('দোলা পরিবহন', 160, 32);

    // Bottom crimson-red "রিজার্ভ" banner
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(6, 62, 308, 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px sans-serif';
    ctx.fillText('রিজার্ভ', 160, 102);

    var tex = new THREE.CanvasTexture(c);
    return prepCanvasTexture(tex, true);
  }

  function createDashTriangleTexture() {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    var ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 18;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 18);
    ctx.lineTo(112, 106);
    ctx.lineTo(16, 106);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 4;
    ctx.stroke();

    var tex = new THREE.CanvasTexture(c);
    return prepCanvasTexture(tex, true);
  }

  /**
   * Builds a high-resolution Bangladesh-style License Plate texture.
   * Defaults to the green BRTA commercial plate from the uploaded Dola skin (ঢাকা মেট্রো-ব / ১২-৪১১৬).
   */
  function createNumberPlateTexture(plateData) {
    if (typeof document === 'undefined') return null;
    var line1 = 'ঢাকা মেট্রো-ব';
    var line2 = '১২-৪১১৬';
    var bgMode = 'green';
    if (typeof plateData === 'string' && plateData.trim().length > 0) {
      var parts = plateData.trim().split('\n');
      if (parts.length >= 2) {
        line1 = parts[0].trim();
        line2 = parts[1].trim();
      } else {
        line2 = parts[0].trim();
      }
    } else if (plateData && typeof plateData === 'object') {
      if (plateData.line1) line1 = String(plateData.line1);
      if (plateData.line2) line2 = String(plateData.line2);
      if (plateData.bg) bgMode = String(plateData.bg);
    }

    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var grad = ctx.createLinearGradient(0, 0, 0, 160);
    if (bgMode === 'white') {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#e8edf4');
    } else {
      // Authentic Bangladesh BRTA Commercial Green Plate (from Dola skin)
      grad.addColorStop(0, '#36bd6a');
      grad.addColorStop(1, '#229652');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 160);

    // Outer embossed black border
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 144);

    if (bgMode === 'white') {
      ctx.fillStyle = '#047857';
      ctx.beginPath();
      ctx.arc(46, 80, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(46, 80, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top line: Bangla regional registration (e.g., ঢাকা মেট্রো-ব)
    ctx.fillStyle = '#090d14';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line1, bgMode === 'white' ? 272 : 256, 52);

    // Bottom line: Bold plate digits
    ctx.font = '900 50px sans-serif';
    ctx.fillText(line2, bgMode === 'white' ? 272 : 256, 114);

    var tex = new THREE.CanvasTexture(canvas);
    return prepCanvasTexture(tex, true);
  }

  function buildPlateAssembly(groupName, faceName, plateData, posX, posY, posZ, rotX, rotY) {
    var group = new THREE.Group();
    group.name = groupName;
    group.position.set(posX, posY, posZ);
    group.rotation.x = rotX;
    group.rotation.y = rotY;

    var frameMat = new THREE.MeshStandardMaterial({
      color: 0x161d29,
      roughness: 0.36,
      metalness: 0.72
    });
    var boltMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.22,
      metalness: 0.92
    });

    var frameMesh = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.175, 0.018), frameMat);
    group.add(frameMesh);

    var plateTex = createNumberPlateTexture(plateData);
    var plateMat = new THREE.MeshStandardMaterial({
      name: faceName + '_Mat',
      color: 0xffffff,
      map: plateTex,
      roughness: 0.22,
      metalness: 0.12
    });

    var plateFace = new THREE.Mesh(new THREE.BoxGeometry(0.535, 0.146, 0.012), plateMat);
    plateFace.name = faceName;
    plateFace.position.set(0, 0, 0.008);
    group.add(plateFace);

    var boltCoords = [
      [-0.245, 0.056],
      [0.245, 0.056],
      [-0.245, -0.056],
      [0.245, -0.056]
    ];
    boltCoords.forEach(function (pt) {
      var bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 6), boltMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(pt[0], pt[1], 0.014);
      group.add(bolt);
    });

    return group;
  }

  /**
   * 1. Front & Rear Bumper Number Plate Assemblies (green BRTA BD plate + black text + frame + bolts).
   */
  function buildFrontNumberPlate(plateData) {
    return buildPlateAssembly(
      'bd_front_number_plate',
      'bd_front_number_plate_face',
      plateData,
      0, 0.49, 5.848, -0.05, 0
    );
  }

  function buildRearNumberPlate(plateData) {
    return buildPlateAssembly(
      'bd_rear_number_plate',
      'bd_rear_number_plate_face',
      plateData,
      0, 0.56, -5.885, 0.04, Math.PI
    );
  }

  /**
   * 2. Setra 516 HDH Driver Side Window Frame, Rubber Gasket & Sliding Toll-Window Sash (-X flank).
   */
  function buildDriverSideWindowFrame() {
    var frameGroup = new THREE.Group();
    frameGroup.name = 'bd_driver_window_frame';

    var rubberMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      roughness: 0.72,
      metalness: 0.12
    });
    var aluSashMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.82
    });

    // Vertical rear mullion & forward A-pillar seal flush with -X GLB flank (~ -1.288m)
    var rearPillar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.96, 0.045), rubberMat);
    rearPillar.position.set(-1.285, 2.95, 4.16);
    frameGroup.add(rearPillar);

    var frontPillar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 1.24, 0.045), rubberMat);
    frontPillar.position.set(-1.275, 2.68, 5.18);
    frameGroup.add(frontPillar);

    // Setra slanted lower sill rubber seal & metallic belt trim
    var sillLen = 1.12;
    var sillSeal = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, sillLen), rubberMat);
    sillSeal.position.set(-1.285, 2.26, 4.67);
    sillSeal.rotation.x = 0.41; // Slopes downward forward (-0.014 vs +0.056 across 1.02m)
    frameGroup.add(sillSeal);

    var upperSeal = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 1.04), rubberMat);
    upperSeal.position.set(-1.255, 3.36, 4.67);
    upperSeal.rotation.x = 0.12;
    frameGroup.add(upperSeal);

    // Horizontal brushed aluminum sliding toll-booth sash bar + vertical split bar
    var midSash = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.56), aluSashMat);
    midSash.position.set(-1.282, 2.52, 4.44);
    midSash.rotation.x = 0.14;
    frameGroup.add(midSash);

    // Black vertical split bar dividing the driver side window
    var splitBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.90, 0.034), rubberMat);
    splitBar.position.set(-1.282, 2.86, 4.78);
    frameGroup.add(splitBar);

    return frameGroup;
  }

  /**
   * Flips horizontal UV coordinates (u -> 1 - u) on a PlaneGeometry so
   * WebGLRenderTarget rear-view mirror textures display physically accurate reflections.
   */
  function createFlippedMirrorPlane(width, height) {
    var geom = new THREE.PlaneGeometry(width, height);
    var uvAttr = geom.attributes && geom.attributes.uv;
    if (uvAttr) {
      for (var i = 0; i < uvAttr.count; i++) {
        uvAttr.setX(i, 1.0 - uvAttr.getX(i));
      }
      uvAttr.needsUpdate = true;
    }
    return geom;
  }

  function createArmSegment(p1, p2, rTop, rBot, mat) {
    var v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
    var v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
    var dir = new THREE.Vector3().subVectors(v2, v1);
    var len = Math.max(0.01, dir.length());
    var mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 10), mat);
    mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
    if (mesh.quaternion && typeof mesh.quaternion.setFromUnitVectors === 'function') {
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    return mesh;
  }

  /**
   * 3. Realistic Single Coach Side Mirrors (2 TOTAL: Left +X & Right -X, NOT 4!)
   * Matching Image 6 & Image 5:
   * - Curved white/silver upper mount arms + glossy crimson-red vertical mirror housings
   * - Single clean rectangular live mirror glass per side (zero extra spotter mirror)
   * - Glowing amber under-mirror indicator light pods + halos beneath each mirror housing
   */
  function buildSideMirrors() {
    var mirrorsGroup = new THREE.Group();
    mirrorsGroup.name = 'bd_coach_side_mirrors';

    var bezelMat = new THREE.MeshStandardMaterial({
      color: 0x11151d,
      roughness: 0.45,
      metalness: 0.45
    });
    var armWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf4f6f9,
      roughness: 0.16,
      metalness: 0.18
    });
    var shellRedMat = new THREE.MeshStandardMaterial({
      color: 0xdf1018,
      roughness: 0.14,
      metalness: 0.22
    });
    var amberIndGlowTex = createRadialGlowTexture('245, 158, 11');

    function createSideMirrorMaterial(sideTag) {
      return new THREE.MeshStandardMaterial({
        name: 'MirrorLiveSurface_' + sideTag,
        color: 0xdbeafe,
        roughness: 0.03,
        metalness: 0.90,
        envMapIntensity: 1.65
      });
    }

    var leftMirrorMat = createSideMirrorMaterial('left');
    var rightMirrorMat = createSideMirrorMaterial('right');

    function createMirrorHead(sideTag, indTag, heightMain, mirrorWidth, mirrorMat) {
      var head = new THREE.Group();
      head.name = 'bd_mirror_head_' + sideTag;

      // Aerodynamic crimson-red vertical mirror housing (single housing per side)
      var shell = new THREE.Mesh(new THREE.BoxGeometry(mirrorWidth, heightMain, 0.088), shellRedMat);
      head.add(shell);

      var frontCap = new THREE.Mesh(new THREE.CylinderGeometry(mirrorWidth * 0.48, mirrorWidth * 0.46, heightMain * 0.94, 10), shellRedMat);
      frontCap.scale.set(1.0, 1.0, 0.55);
      frontCap.position.set(0, 0, 0.036);
      head.add(frontCap);

      // Matte black slim mirror glass bezel on rear face (-Z)
      var bezel = new THREE.Mesh(new THREE.BoxGeometry(mirrorWidth * 0.92, heightMain * 0.92, 0.016), bezelMat);
      bezel.position.set(0, 0.0, -0.044);
      head.add(bezel);

      // ONE crisp rectangular reflective glass pane per mirror side
      var mainGlass = new THREE.Mesh(createFlippedMirrorPlane(mirrorWidth * 0.84, heightMain * 0.85), mirrorMat);
      mainGlass.name = 'bd_mirror_glass_' + sideTag;
      mainGlass.position.set(0, 0.0, -0.054);
      mainGlass.rotation.y = Math.PI;
      head.add(mainGlass);

      // Under-mirror glowing amber/orange indicator pod & halo (requested!)
      var indPod = new THREE.Mesh(
        new THREE.BoxGeometry(mirrorWidth * 0.64, 0.052, 0.072),
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.15,
          roughness: 0.16,
          metalness: 0.12
        })
      );
      indPod.name = 'bd_mirror_ind_' + indTag;
      indPod.position.set(0, -heightMain * 0.5 - 0.026, 0.008);
      head.add(indPod);

      var indHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: amberIndGlowTex,
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.25,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      indHalo.name = 'bd_mirror_ind_halo_' + indTag;
      indHalo.scale.set(0.32, 0.24, 1);
      indHalo.position.set(0, -heightMain * 0.5 - 0.035, 0.055);
      head.add(indHalo);

      return head;
    }

    // --- 1. LEFT SIDE MIRROR (+X, Curb Side): Curved white top mount arm + single red mirror + amber indicator ---
    var leftArm = new THREE.Group();
    var leftBase = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.12), armWhiteMat);
    leftBase.position.set(1.22, 2.94, 5.44);
    leftArm.add(leftBase);

    leftArm.add(createArmSegment([1.22, 2.96, 5.46], [1.38, 2.96, 5.82], 0.030, 0.026, armWhiteMat));
    leftArm.add(createArmSegment([1.38, 2.96, 5.82], [1.38, 2.84, 6.02], 0.026, 0.022, armWhiteMat));
    leftArm.add(createArmSegment([1.23, 2.82, 5.46], [1.37, 2.74, 5.96], 0.014, 0.014, bezelMat));

    var leftHead = createMirrorHead('left', 'l', 0.44, 0.21, leftMirrorMat);
    leftHead.position.set(1.38, 2.62, 6.02);
    leftHead.rotation.y = 0.54;
    leftArm.add(leftHead);
    mirrorsGroup.add(leftArm);

    // --- 2. RIGHT SIDE MIRROR (-X, Driver Side): Curved white top mount arm + single red mirror + amber indicator ---
    var rightArm = new THREE.Group();
    var rightBase = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.12), armWhiteMat);
    rightBase.position.set(-1.22, 2.94, 5.42);
    rightArm.add(rightBase);

    rightArm.add(createArmSegment([-1.22, 2.96, 5.44], [-1.36, 2.96, 5.74], 0.028, 0.024, armWhiteMat));
    rightArm.add(createArmSegment([-1.36, 2.96, 5.74], [-1.36, 2.84, 5.88], 0.024, 0.020, armWhiteMat));
    rightArm.add(createArmSegment([-1.23, 2.82, 5.44], [-1.35, 2.74, 5.84], 0.014, 0.014, bezelMat));

    var rightHead = createMirrorHead('right', 'r', 0.44, 0.21, rightMirrorMat);
    rightHead.position.set(-1.36, 2.62, 5.88);
    rightHead.rotation.y = -0.34;
    rightArm.add(rightHead);
    mirrorsGroup.add(rightArm);

    return mirrorsGroup;
  }

  /**
   * 4. Front Passenger Entrance Door (+X curb side, z = 4.15m..5.16m):
   * Recessed 3-step illuminated stairwell + safety handrail + 2-panel transparent glass door leaves
   * with hinges, rubber seals, aluminum sash, and smooth open/close pivot animation support.
   */
  function buildPassengerDoorAndStairwell() {
    var doorSystem = new THREE.Group();
    doorSystem.name = 'bd_passenger_door_system';

    var stepDarkMat = new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.78, metalness: 0.12 });
    var stepEdgeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 });
    var stepLedMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.2
    });
    var railYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.45 });
    var frameBlackMat = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.62, metalness: 0.18 });
    var aluMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d4, roughness: 0.25, metalness: 0.85 });
    var navyPanelMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.15,
      metalness: 0.20
    });
    var redAccentMat = new THREE.MeshStandardMaterial({
      color: 0xdc141c,
      roughness: 0.14,
      metalness: 0.24
    });
    var doorGlassMat = new THREE.MeshStandardMaterial({
      color: 0x9ec5e8,
      transparent: true,
      opacity: 0.24,
      roughness: 0.04,
      metalness: 0.16,
      envMapIntensity: 1.75,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    // --- Recessed Stairwell Bay inside +X opening (z = 4.15..5.16, x = 0.88..1.28) ---
    var stairwell = new THREE.Group();
    stairwell.name = 'bd_door_stairwell';

    // 3 ascending steps from y = 0.36m up to cabin floor y = 1.46m
    for (var s = 0; s < 3; s++) {
      var stepY = 0.44 + s * 0.34;
      var stepX = 1.18 - s * 0.12;
      var tread = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.96), stepDarkMat);
      tread.position.set(stepX, stepY, 4.65);
      stairwell.add(tread);

      var riser = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.96), stepDarkMat);
      riser.position.set(stepX - 0.10, stepY - 0.15, 4.65);
      stairwell.add(riser);

      var nosing = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 0.94), stepEdgeMat);
      nosing.position.set(stepX + 0.11, stepY + 0.02, 4.65);
      stairwell.add(nosing);

      var ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.86), stepLedMat);
      ledStrip.position.set(stepX + 0.122, stepY - 0.01, 4.65);
      stairwell.add(ledStrip);
    }

    // Stairwell cheek bulkheads + top header (prevents seeing gaps around steps)
    var cheekRear = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.04, 0.04), stepDarkMat);
    cheekRear.position.set(1.06, 1.84, 4.14);
    stairwell.add(cheekRear);

    var cheekFront = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.04, 0.04), stepDarkMat);
    cheekFront.position.set(1.06, 1.84, 5.17);
    stairwell.add(cheekFront);

    var cheekBack = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.24, 1.02), stepDarkMat);
    cheekBack.position.set(0.84, 0.88, 4.65);
    stairwell.add(cheekBack);

    // Yellow safety grab handrail at step entrance
    var railVert = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 8), railYellowMat);
    railVert.position.set(1.16, 1.48, 4.24);
    stairwell.add(railVert);

    var railDiag = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), railYellowMat);
    railDiag.position.set(1.04, 1.98, 4.24);
    railDiag.rotation.z = 0.72;
    stairwell.add(railDiag);

    // Outer black door frame surround flush with +X flank
    var doorJambRear = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.06, 0.045), frameBlackMat);
    doorJambRear.position.set(1.28, 1.85, 4.14);
    stairwell.add(doorJambRear);
    var doorJambFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.06, 0.045), frameBlackMat);
    doorJambFront.position.set(1.28, 1.85, 5.16);
    stairwell.add(doorJambFront);
    var doorHeader = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 1.05), frameBlackMat);
    doorHeader.position.set(1.275, 3.36, 4.65);
    stairwell.add(doorHeader);
    var doorSill = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 1.05), aluMat);
    doorSill.position.set(1.285, 0.34, 4.65);
    stairwell.add(doorSill);

    doorSystem.add(stairwell);

    // --- 2-Panel Glass Door Leaves (pivoted around front & rear vertical hinges) ---
    function createDoorLeaf(leafName, hingeDirection) {
      // Leaf width 0.495m, height 2.98m; local z spans [0 .. hingeDirection * 0.495]
      var pivot = new THREE.Group();
      pivot.name = leafName;
      var cz = hingeDirection * 0.246;
      var leafW = 0.490;

      // Hinge pins top & bottom
      [0.48, 3.16].forEach(function (hy) {
        var hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.11, 8), aluMat);
        hinge.position.set(0.012, hy, 0);
        pivot.add(hinge);
      });

      // Outer rubber perimeter seal + aluminum vertical stiles
      var outerStile = new THREE.Mesh(new THREE.BoxGeometry(0.036, 2.96, 0.036), frameBlackMat);
      outerStile.position.set(0, 1.85, hingeDirection * 0.02);
      pivot.add(outerStile);

      var meetStile = new THREE.Mesh(new THREE.BoxGeometry(0.038, 2.96, 0.042), frameBlackMat);
      meetStile.position.set(0, 1.85, hingeDirection * (leafW - 0.018));
      pivot.add(meetStile);

      var topRail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, leafW), aluMat);
      topRail.position.set(0, 3.31, cz);
      pivot.add(topRail);

      var botRail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.06, leafW), frameBlackMat);
      botRail.position.set(0, 0.39, cz);
      pivot.add(botRail);

      // Solid painted lower door panels (NO lower glass; transparent glass ONLY in upper half!)
      var lowerRedPanel = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.62, leafW - 0.035), redAccentMat);
      lowerRedPanel.name = leafName + '_lower_red';
      lowerRedPanel.position.set(0, 0.72, cz);
      pivot.add(lowerRedPanel);

      var lowerWhitePanel = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.94, leafW - 0.035), navyPanelMat);
      lowerWhitePanel.name = leafName + '_lower_white';
      lowerWhitePanel.position.set(0, 1.48, cz);
      pivot.add(lowerWhitePanel);

      var lowerTrimBar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.045, leafW), frameBlackMat);
      lowerTrimBar.position.set(0, 1.03, cz);
      pivot.add(lowerTrimBar);

      var silverTrim = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.045, leafW), aluMat);
      silverTrim.position.set(0, 1.92, cz);
      pivot.add(silverTrim);

      // Exterior chrome door handle latch on painted lower door panel
      var extHandle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.038, 0.10), aluMat);
      extHandle.position.set(0.024, 1.44, hingeDirection * (leafW - 0.11));
      pivot.add(extHandle);

      // Upper-half ONLY panoramic transparent door glass (y = 1.96..3.28)
      var upperGlass = new THREE.Mesh(new THREE.PlaneGeometry(leafW - 0.07, 1.30), doorGlassMat);
      upperGlass.name = leafName + '_upper_glass';
      upperGlass.rotation.y = Math.PI / 2;
      upperGlass.position.set(0.005, 2.62, cz);
      upperGlass.renderOrder = 4;
      pivot.add(upperGlass);

      // Interior chrome grab bar on door leaf
      var grab = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.44, 8), aluMat);
      grab.position.set(-0.035, 1.78, cz);
      pivot.add(grab);

      return pivot;
    }

    var leafRear = createDoorLeaf('bd_door_leaf_rear', 1);
    leafRear.position.set(1.286, 0, 4.16);
    doorSystem.add(leafRear);

    var leafFront = createDoorLeaf('bd_door_leaf_front', -1);
    leafFront.position.set(1.286, 0, 5.14);
    doorSystem.add(leafFront);

    doorSystem.userData = {
      openAmount: 0
    };

    return doorSystem;
  }

  /**
   * 5. Realistic Coach RHD Interior Cockpit (exact match to Image 5):
   * - Matte warm-grey/taupe swept fascia + charcoal rubber upper cowl hood
   * - Left reverse camera LCD + AC controller pad + 2 rows of dark tactile switches
   * - Dual analog + center digital cluster inside 4-spoke charcoal steering wheel
   * - Clean "দোলা পরিবহন / রিজার্ভ" corner placard + red cowl warning triangle
   * - Realistic low-profile opposing pantograph wipers resting along lower windshield cowl
   */
  function buildInteriorCockpit() {
    var cockpit = new THREE.Group();
    cockpit.name = 'bd_coach_interior_cockpit';

    var dashGrainBump = createDashGrainBumpTexture();
    var hinoWoodTex = createHinoWoodTexture();
    var aftabQuiltTex = createAftabQuiltTexture();

    var cabinInteriorMat = new THREE.MeshStandardMaterial({
      color: 0x161b23,
      roughness: 0.82,
      metalness: 0.08,
      side: THREE.DoubleSide
    });
    var pillarGreyMat = new THREE.MeshStandardMaterial({
      color: 0xa49e96,
      roughness: 0.62,
      metalness: 0.08,
      side: THREE.DoubleSide
    });
    var dashTaupeMat = new THREE.MeshStandardMaterial({
      color: 0x9b948b,
      bumpMap: dashGrainBump,
      bumpScale: 0.005,
      roughness: 0.64,
      metalness: 0.06
    });
    var dashCharcoalMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e25,
      bumpMap: dashGrainBump,
      bumpScale: 0.008,
      roughness: 0.72,
      metalness: 0.06
    });
    var dashCowlHoodMat = new THREE.MeshStandardMaterial({
      color: 0x262b33,
      bumpMap: dashGrainBump,
      bumpScale: 0.008,
      roughness: 0.78,
      metalness: 0.05
    });
    var hinoWoodMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hinoWoodTex,
      roughness: 0.20,
      metalness: 0.10
    });
    var brushedMetalMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c4, roughness: 0.26, metalness: 0.85 });
    var chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 });
    var rubberBootMat = new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.82, metalness: 0.08 });
    var wheelGripMat = new THREE.MeshStandardMaterial({
      color: 0x1f242c,
      bumpMap: dashGrainBump,
      bumpScale: 0.010,
      roughness: 0.50,
      metalness: 0.12
    });
    var seatQuiltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: aftabQuiltTex,
      roughness: 0.74,
      metalness: 0.05
    });
    var seatBolsterMat = new THREE.MeshStandardMaterial({ color: 0x5c141d, roughness: 0.72, metalness: 0.08 });
    var uniformNavyMat = new THREE.MeshStandardMaterial({ color: 0x152c56, roughness: 0.72, metalness: 0.08 });
    var uniformTieMat = new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.55, metalness: 0.1 });
    var skinMat = new THREE.MeshStandardMaterial({ color: 0xc68b63, roughness: 0.62, metalness: 0.02 });
    var hairCapMat = new THREE.MeshStandardMaterial({ color: 0x131822, roughness: 0.75, metalness: 0.05 });

    // 1. Sealed Interior Floor, Ceiling, Clean Light-Grey Right A-Pillar & Window Latch (Image 5)
    var cabinFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.10, 1.54), cabinInteriorMat);
    cabinFloor.rotation.x = -Math.PI / 2;
    cabinFloor.position.set(0, 1.46, 4.72);
    cockpit.add(cabinFloor);

    var cabinCeiling = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.38), pillarGreyMat);
    cabinCeiling.rotation.x = Math.PI / 2;
    cabinCeiling.position.set(0, 3.44, 4.64);
    cockpit.add(cabinCeiling);

    // Clean warm-grey/beige right A-pillar & driver-side window trim + black slider latch (Image 5 right edge)
    var rightAPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.52, 0.12), pillarGreyMat);
    rightAPillar.position.set(-1.21, 2.74, 5.20);
    rightAPillar.rotation.x = -0.10;
    cockpit.add(rightAPillar);

    var rightWindowHeader = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.20, 1.24), pillarGreyMat);
    rightWindowHeader.position.set(-1.21, 3.42, 4.62);
    rightWindowHeader.rotation.x = 0.08;
    cockpit.add(rightWindowHeader);

    var driverDoorCard = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.74, 1.18), dashCowlHoodMat);
    driverDoorCard.position.set(-1.20, 1.84, 4.64);
    cockpit.add(driverDoorCard);

    var rightRearPillar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.42, 0.14), pillarGreyMat);
    rightRearPillar.position.set(-1.21, 2.72, 4.10);
    cockpit.add(rightRearPillar);

    // Black window slider post & latch handle visible at right edge in Image 5
    var driverLatchPost = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.94, 0.036), rubberBootMat);
    driverLatchPost.position.set(-1.22, 2.72, 4.86);
    cockpit.add(driverLatchPost);

    var driverLatchLever = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.024), rubberBootMat);
    driverLatchLever.position.set(-1.19, 2.58, 4.86);
    cockpit.add(driverLatchLever);

    var leftAPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.48, 0.10), dashCowlHoodMat);
    leftAPillar.position.set(1.20, 2.74, 5.24);
    leftAPillar.rotation.x = -0.10;
    cockpit.add(leftAPillar);

    // Driver Partition behind seat
    var bulkhead = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.78, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x1c232d, roughness: 0.86, metalness: 0.06 })
    );
    bulkhead.position.set(-0.56, 1.85, 3.98);
    cockpit.add(bulkhead);

    var partitionGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.76),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.22,
        roughness: 0.04,
        metalness: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    partitionGlass.position.set(-0.56, 2.64, 3.98);
    cockpit.add(partitionGlass);

    var partitionRail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.88, 8), chromeMat);
    partitionRail.rotation.z = Math.PI / 2;
    partitionRail.position.set(-0.56, 3.04, 3.98);
    cockpit.add(partitionRail);

    // 2. Image-5 Swept Warm-Grey/Taupe Wraparound Coach Dashboard (z = 5.08..5.52)
    var dashBase = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.42, 0.44), dashTaupeMat);
    dashBase.position.set(-0.08, 1.72, 5.35);
    cockpit.add(dashBase);

    // Dark rubber upper cowl hood sweeping seamlessly across top of dash fascia
    var dashTopPad = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.075, 0.46), dashCowlHoodMat);
    dashTopPad.position.set(-0.08, 2.02, 5.32);
    dashTopPad.rotation.x = 0.08;
    cockpit.add(dashTopPad);

    // Main sculpted taupe faceplate tilted toward driver
    var driverFascia = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.36, 0.16), dashTaupeMat);
    driverFascia.position.set(-0.54, 1.98, 5.20);
    driverFascia.rotation.x = -0.18;
    cockpit.add(driverFascia);

    // Swept left wing console (+X side of wheel) tilted ergonomically toward driver
    var centerWing = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.38, 0.20), dashTaupeMat);
    centerWing.position.set(0.24, 1.93, 5.14);
    centerWing.rotation.y = -0.26;
    centerWing.rotation.x = -0.18;
    cockpit.add(centerWing);

    // Recessed Dark Cluster Bezel & Image-5 Dual-Dial + Center LCD Instrument Screen (x = -0.46)
    var binnacleBody = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.22, 0.10), dashCharcoalMat);
    binnacleBody.position.set(-0.46, 2.08, 5.24);
    binnacleBody.rotation.x = -0.18;
    cockpit.add(binnacleBody);

    var binnacleHood = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.18), dashCowlHoodMat);
    binnacleHood.position.set(-0.46, 2.21, 5.20);
    binnacleHood.rotation.x = 0.08;
    cockpit.add(binnacleHood);

    var clusterTex = createDashboardScreenTexture('cluster');
    var clusterMat = new THREE.MeshStandardMaterial({
      name: 'HinoClusterScreenMat',
      color: 0xffffff,
      map: clusterTex,
      emissive: 0xffffff,
      emissiveMap: clusterTex,
      emissiveIntensity: 1.05,
      roughness: 0.22
    });
    var clusterScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.19), clusterMat);
    clusterScreen.name = 'bd_cluster_screen';
    clusterScreen.position.set(-0.46, 2.08, 5.182);
    clusterScreen.rotation.y = Math.PI;
    clusterScreen.rotation.x = 0.18;
    cockpit.add(clusterScreen);

    // Left Console Reverse Camera LCD Screen (Image 5 center-left)
    var revCamTex = createReverseCamTexture();
    var revCamFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.025), dashCharcoalMat);
    revCamFrame.position.set(0.14, 1.98, 5.05);
    revCamFrame.rotation.y = -0.26;
    revCamFrame.rotation.x = 0.18;
    cockpit.add(revCamFrame);

    var revCamScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.215, 0.135),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: revCamTex,
        emissive: 0xffffff,
        emissiveMap: revCamTex,
        emissiveIntensity: 0.75,
        roughness: 0.18
      })
    );
    revCamScreen.name = 'bd_rear_cam_screen';
    revCamScreen.position.set(0.14, 1.98, 5.035);
    revCamScreen.rotation.y = Math.PI - 0.26;
    revCamScreen.rotation.x = 0.18;
    cockpit.add(revCamScreen);

    // AC Control Display Box immediately above Reverse Cam LCD (Image 5)
    var acTex = createAcDisplayTexture();
    var acPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.072, 0.020),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: acTex,
        emissive: 0xffffff,
        emissiveMap: acTex,
        emissiveIntensity: 0.55,
        roughness: 0.30
      })
    );
    acPad.position.set(0.12, 2.11, 5.09);
    acPad.rotation.y = -0.26;
    acPad.rotation.x = 0.18;
    cockpit.add(acPad);

    // Black knob next to AC display (between cluster & AC pad)
    var acKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, 0.022, 12), rubberBootMat);
    acKnob.rotation.x = Math.PI / 2;
    acKnob.rotation.z = -0.22;
    acKnob.position.set(-0.04, 2.09, 5.09);
    cockpit.add(acKnob);

    // Red emergency push button + 4-way mini rocker box to the left of Reverse Cam LCD
    var leftRedBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.018, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.45, roughness: 0.3 })
    );
    leftRedBtn.rotation.x = Math.PI / 2;
    leftRedBtn.position.set(0.30, 1.99, 5.09);
    cockpit.add(leftRedBtn);

    var miniKeypad = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.016), dashCharcoalMat);
    miniKeypad.position.set(0.37, 1.99, 5.11);
    miniKeypad.rotation.y = -0.26;
    cockpit.add(miniKeypad);

    // 2 Rows of Dark Matte Sculpted Tactile Rocker Switches (below Reverse Cam, matching Image 5)
    var switchGridTex = createMultiSwitchGridTexture();
    var switchGridPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.30, 0.11, 0.016),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: switchGridTex,
        emissive: 0xfef3c7,
        emissiveMap: switchGridTex,
        emissiveIntensity: 0.18,
        roughness: 0.42
      })
    );
    switchGridPanel.name = 'bd_multi_switch_matrix';
    switchGridPanel.position.set(0.24, 1.83, 5.04);
    switchGridPanel.rotation.y = -0.26;
    switchGridPanel.rotation.x = 0.22;
    cockpit.add(switchGridPanel);

    // Keep addressable rocker switch nodes for live headlight/hazard states (dark charcoal caps, subtle LED dot)
    var switchPanel = new THREE.Group();
    switchPanel.name = 'bd_rocker_switches';
    var swBaseColors = [0x38bdf8, 0xf59e0b, 0x22c55e, 0xef4444, 0x38bdf8, 0xf59e0b];
    for (var sw = 0; sw < 6; sw++) {
      var swLedMat = new THREE.MeshStandardMaterial({
        color: sw === 3 ? 0xb91c1c : 0x1e222a,
        emissive: swBaseColors[sw],
        emissiveIntensity: sw === 3 ? 0.42 : 0.22,
        roughness: 0.45
      });
      var swCap = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.020, 0.010), swLedMat);
      swCap.name = 'bd_dash_switch_' + sw;
      swCap.position.set(0.14 + sw * 0.036, 1.855, 5.015 + sw * 0.008);
      swCap.rotation.y = -0.26;
      switchPanel.add(swCap);
    }
    cockpit.add(switchPanel);

    // Right side of steering wheel (-X side): Black Trailer/Parking Brake Knob + Red Push Button (Image 5!)
    var rightKnobBase = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.025, 14), rubberBootMat);
    rightKnobBase.rotation.x = Math.PI / 2;
    rightKnobBase.position.set(-0.84, 2.02, 5.13);
    cockpit.add(rightKnobBase);

    var rightKnobCap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.026, 0.030, 14), dashCharcoalMat);
    rightKnobCap.rotation.x = Math.PI / 2;
    rightKnobCap.position.set(-0.84, 2.02, 5.105);
    cockpit.add(rightKnobCap);

    var rightRedBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.020, 0.020, 0.020, 14),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.45, roughness: 0.28 })
    );
    rightRedBtn.rotation.x = Math.PI / 2;
    rightRedBtn.position.set(-0.96, 1.84, 5.12);
    cockpit.add(rightRedBtn);

    // Left Windshield Corner "দোলা পরিবহন / রিজার্ভ" Placard (Image 5 bottom-left corner)
    var reserveTex = createReservePlacardTexture();
    var reservePlacard = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.145, 0.010),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: reserveTex,
        roughness: 0.35
      })
    );
    reservePlacard.name = 'bd_reserve_placard';
    reservePlacard.position.set(0.38, 2.13, 5.36);
    reservePlacard.rotation.y = Math.PI - 0.18;
    reservePlacard.rotation.x = 0.06;
    cockpit.add(reservePlacard);

    // Red Reflective Warning Triangle resting on top of front dash cowl (Image 5)
    var triTex = createDashTriangleTexture();
    var triMat = new THREE.MeshBasicMaterial({
      map: triTex,
      transparent: true,
      side: THREE.DoubleSide
    });
    var dashTriStand = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.13), triMat);
    dashTriStand.name = 'bd_dash_warning_triangle';
    dashTriStand.position.set(-0.08, 2.13, 5.42);
    dashTriStand.rotation.y = Math.PI;
    cockpit.add(dashTriStand);

    // Night cabin ambient dash-strip glow light (driven by parkingLights)
    if (typeof THREE.PointLight === 'function') {
      var dashNightGlow = new THREE.PointLight(0xfef3c7, 0.65, 1.8, 1.4);
      dashNightGlow.name = 'bd_dash_night_light';
      dashNightGlow.position.set(-0.36, 2.12, 5.00);
      cockpit.add(dashNightGlow);
    }

    // 3. Image-5 Ergonomic 4-Spoke Charcoal Steering Wheel + Silver Hub Emblem (x = -0.46, y = 2.02, z = 4.98)
    var wheelAssembly = new THREE.Group();
    wheelAssembly.name = 'bd_steering_wheel';
    wheelAssembly.position.set(-0.46, 2.02, 4.98);
    wheelAssembly.rotation.x = -0.50;

    var colTube = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.054, 0.34, 14), dashCharcoalMat);
    colTube.rotation.x = Math.PI / 2;
    colTube.position.set(0, 0, 0.19);
    wheelAssembly.add(colTube);

    for (var br = 0; br < 4; br++) {
      var bootRing = new THREE.Mesh(new THREE.TorusGeometry(0.054 + br * 0.003, 0.009, 8, 16), rubberBootMat);
      bootRing.position.set(0, 0, 0.25 + br * 0.025);
      wheelAssembly.add(bootRing);
    }

    // Left Turn Indicator / Headlight Stalk
    var leftStalkPivot = new THREE.Group();
    leftStalkPivot.name = 'bd_stalk_left';
    leftStalkPivot.position.set(0.045, 0.01, 0.08);
    var leftStalkBar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.16, 8), rubberBootMat);
    leftStalkBar.rotation.z = -Math.PI / 2;
    leftStalkBar.position.set(0.075, 0, 0);
    leftStalkPivot.add(leftStalkBar);
    var leftStalkTip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.036, 8), brushedMetalMat);
    leftStalkTip.rotation.z = -Math.PI / 2;
    leftStalkTip.position.set(0.155, 0, 0);
    leftStalkPivot.add(leftStalkTip);
    wheelAssembly.add(leftStalkPivot);

    // Right Wiper / Retarder Stalk
    var rightStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.15, 8), rubberBootMat);
    rightStalk.rotation.z = Math.PI / 2;
    rightStalk.position.set(-0.115, 0.01, 0.08);
    wheelAssembly.add(rightStalk);

    // Rotating 4-Spoke Charcoal Wheel Rotor with Silver Hub Ring (Image 5)
    var wheelRotor = new THREE.Group();
    wheelRotor.name = 'bd_steering_wheel_rotor';

    var rimMesh = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.024, 14, 42), wheelGripMat);
    wheelRotor.add(rimMesh);

    // 4 Sculpted Spokes (2 wider upper-horizontal with metallic rib + 2 lower angled)
    [-1, 1].forEach(function (side) {
      var hSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.038, 0.026), wheelGripMat);
      hSpoke.position.set(side * 0.125, -0.012, 0.010);
      hSpoke.rotation.z = side * -0.10;
      wheelRotor.add(hSpoke);

      var hRib = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.024, 0.008), dashCowlHoodMat);
      hRib.position.set(side * 0.145, -0.012, -0.004);
      hRib.rotation.z = side * -0.10;
      wheelRotor.add(hRib);

      var lowSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.175, 0.024), wheelGripMat);
      lowSpoke.position.set(side * 0.068, -0.115, 0.012);
      lowSpoke.rotation.z = side * 0.34;
      wheelRotor.add(lowSpoke);
    });

    // Wide Sculpted Center Hub Pad + Silver Circular Emblem Crest (matching Image 5)
    var hornHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.086, 0.044, 18), wheelGripMat);
    hornHousing.rotation.x = Math.PI / 2;
    hornHousing.position.set(0, -0.012, 0.016);
    wheelRotor.add(hornHousing);

    var hornPadFace = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.078, 0.022), dashCowlHoodMat);
    hornPadFace.position.set(0, -0.014, 0.002);
    wheelRotor.add(hornPadFace);

    var crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 8, 24), chromeMat);
    crestRing.position.set(0, -0.016, -0.011);
    wheelRotor.add(crestRing);

    var crestBar = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.007, 0.006), chromeMat);
    crestBar.position.set(0, -0.016, -0.011);
    crestBar.rotation.z = 0.62;
    wheelRotor.add(crestBar);

    wheelAssembly.add(wheelRotor);
    cockpit.add(wheelAssembly);

    // 4. Curved Coach Gear Shifter & Floor Pedals
    var gearGroup = new THREE.Group();
    gearGroup.name = 'bd_gear_lever';
    gearGroup.position.set(-0.20, 1.46, 4.96);

    var shifterBoot = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 12), rubberBootMat);
    shifterBoot.position.set(0, 0.07, 0);
    gearGroup.add(shifterBoot);

    var shifterShaftLow = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.28, 10), chromeMat);
    shifterShaftLow.position.set(0, 0.24, 0);
    shifterShaftLow.rotation.x = -0.14;
    gearGroup.add(shifterShaftLow);

    var shifterShaftHigh = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.010, 0.22, 10), chromeMat);
    shifterShaftHigh.position.set(-0.02, 0.45, -0.03);
    shifterShaftHigh.rotation.z = 0.18;
    gearGroup.add(shifterShaftHigh);

    var shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), hinoWoodMat);
    shiftKnob.scale.set(1.0, 1.25, 1.0);
    shiftKnob.position.set(-0.04, 0.57, -0.03);
    gearGroup.add(shiftKnob);
    cockpit.add(gearGroup);

    var pedalGas = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.016), rubberBootMat);
    pedalGas.name = 'bd_pedal_gas';
    pedalGas.position.set(-0.62, 1.56, 5.26);
    pedalGas.rotation.x = -0.58;
    cockpit.add(pedalGas);

    var pedalBrake = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.020), rubberBootMat);
    pedalBrake.name = 'bd_pedal_brake';
    pedalBrake.position.set(-0.48, 1.58, 5.24);
    pedalBrake.rotation.x = -0.45;
    cockpit.add(pedalBrake);

    // 5. Quilted Driver Seat (behind driver eye camera z=4.26)
    var seatGroup = new THREE.Group();
    seatGroup.name = 'bd_driver_seat';
    seatGroup.position.set(-0.48, 1.54, 4.26);

    var seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.12, 0.46), seatQuiltMat);
    seatCushion.position.set(0, 0.22, 0.06);
    seatGroup.add(seatCushion);

    var seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.10), seatQuiltMat);
    seatBack.position.set(0, 0.56, -0.15);
    seatBack.rotation.x = -0.10;
    seatGroup.add(seatBack);

    [-0.22, 0.22].forEach(function (bx) {
      var bolster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 0.12), seatBolsterMat);
      bolster.position.set(bx, 0.56, -0.13);
      bolster.rotation.x = -0.10;
      seatGroup.add(bolster);
    });

    var seatHeadrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.09), seatBolsterMat);
    seatHeadrest.position.set(0, 0.99, -0.19);
    seatGroup.add(seatHeadrest);

    cockpit.add(seatGroup);

    // 6. Coach Driver Avatar (auto-hidden during First-Person Driver View)
    var driverAvatar = new THREE.Group();
    driverAvatar.name = 'bd_driver_avatar';
    driverAvatar.position.set(-0.48, 1.54, 4.38);

    var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.48, 12), uniformNavyMat);
    torso.scale.set(1.18, 1.0, 0.72);
    torso.position.set(0, 0.56, 0.01);
    driverAvatar.add(torso);

    var tie = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.02), uniformTieMat);
    tie.position.set(0, 0.58, 0.115);
    driverAvatar.add(tie);

    var epauletL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.05), brushedMetalMat);
    epauletL.position.set(-0.14, 0.80, 0.0);
    driverAvatar.add(epauletL);
    var epauletR = epauletL.clone();
    epauletR.position.x = 0.14;
    driverAvatar.add(epauletR);

    var head = new THREE.Mesh(new THREE.SphereGeometry(0.110, 14, 12), skinMat);
    head.position.set(0, 0.94, 0.02);
    driverAvatar.add(head);

    var capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.120, 0.112, 0.075, 14), uniformNavyMat);
    capCrown.position.set(0, 1.02, 0.01);
    driverAvatar.add(capCrown);

    var capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.015, 12, 1, false, -0.9, 1.8), hairCapMat);
    capVisor.position.set(0, 0.99, 0.065);
    capVisor.rotation.x = 0.16;
    driverAvatar.add(capVisor);

    [-1, 1].forEach(function (side) {
      var upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.036, 0.28, 8), uniformNavyMat);
      upperArm.position.set(side * 0.185, 0.67, 0.14);
      upperArm.rotation.x = -1.02;
      upperArm.rotation.z = side * 0.15;
      driverAvatar.add(upperArm);

      var forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.030, 0.25, 8), uniformNavyMat);
      forearm.position.set(side * 0.195, 0.60, 0.34);
      forearm.rotation.x = -1.42;
      driverAvatar.add(forearm);

      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), skinMat);
      hand.position.set(side * 0.20, 0.59, 0.48);
      driverAvatar.add(hand);
    });

    cockpit.add(driverAvatar);

    // 7. Realistic Low-Profile Opposing Pantograph Wipers Resting Along Bottom Windshield Cowl (Images 5 & 6)
    var wipersGroup = new THREE.Group();
    wipersGroup.name = 'bd_windshield_wipers';

    [
      { baseX: 0.72, dir: -1 },
      { baseX: -0.72, dir: 1 }
    ].forEach(function (wp) {
      var wPivot = new THREE.Group();
      wPivot.position.set(wp.baseX, 2.02, 5.56);

      // Pivot cap boss flush on lower cowl
      var boss = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.032, 10), dashCharcoalMat);
      boss.rotation.x = Math.PI / 2;
      wPivot.add(boss);

      // Low-angled pantograph arm sweeping horizontally across lower cowl (NOT sticking straight up!)
      var armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.016, 0.014), dashCharcoalMat);
      armMesh.position.set(wp.dir * 0.27, 0.055, 0.016);
      armMesh.rotation.z = wp.dir * 0.20;
      wPivot.add(armMesh);

      // Sleek horizontal rubber wiper blade resting cleanly near lower black border
      var bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.020, 0.018), rubberBootMat);
      bladeMesh.position.set(wp.dir * 0.34, 0.098, 0.012);
      bladeMesh.rotation.z = wp.dir * 0.06;
      wPivot.add(bladeMesh);

      wipersGroup.add(wPivot);
    });
    cockpit.add(wipersGroup);

    // 8. Co-Driver / Guide Quilted Seat (+X side, x = +0.54)
    var guideSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.10), seatQuiltMat);
    guideSeat.position.set(0.54, 2.02, 4.72);
    guideSeat.rotation.x = -0.10;
    cockpit.add(guideSeat);

    // 9. Clean Slim Route LED Header (mounted neatly high on interior roof header so windshield is crystal clear)
    var ledTex = createDestinationLedTexture('BANGLADESH');
    var ledMat = new THREE.MeshStandardMaterial({
      name: 'InteriorDestinationLedMat',
      color: 0xffffff,
      map: ledTex,
      emissive: 0xf59e0b,
      emissiveMap: ledTex,
      emissiveIntensity: 1.35,
      roughness: 0.25
    });
    var ledBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.09), ledMat);
    ledBoard.name = 'interior_led_sign';
    ledBoard.position.set(0.12, 3.45, 5.10);
    ledBoard.rotation.y = Math.PI;
    ledBoard.rotation.x = 0.24;
    cockpit.add(ledBoard);

    if (typeof THREE.PointLight === 'function') {
      var domeLight = new THREE.PointLight(0xf1f5f9, 1.85, 3.8, 1.2);
      domeLight.position.set(-0.28, 3.16, 5.00);
      cockpit.add(domeLight);
    }

    return cockpit;
  }

  /**
   * 5B. Window Mullions & Rubber Seal Frames along Left/Right Passenger Bays & Rear Windshield.
   */
  function buildPassengerWindowFrames() {
    var group = new THREE.Group();
    group.name = 'bd_passenger_window_frames';

    var rubberMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      roughness: 0.65,
      metalness: 0.16
    });
    var trimMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.78
    });

    // Vertical structural mullions along both sides (-X and +X)
    var mullionZ = [3.98, 2.74, 1.50, 0.26, -0.98, -2.22, -3.46, -4.68];
    [-1, 1].forEach(function (sgn) {
      var wx = sgn * 1.272;
      mullionZ.forEach(function (pz) {
        var pillar = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.96, 0.048), rubberMat);
        pillar.position.set(wx, 2.80, pz);
        group.add(pillar);
      });

      var topSeal = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 9.48), rubberMat);
      topSeal.position.set(wx, 3.26, -0.74);
      group.add(topSeal);

      var botSeal = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 9.48), rubberMat);
      botSeal.position.set(wx, 2.34, -0.74);
      group.add(botSeal);

      var chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 9.48), trimMat);
      chromeTrim.position.set(sgn * 1.278, 2.31, -0.74);
      group.add(chromeTrim);
    });

    // Rear window perimeter seal
    var rearTopSeal = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.036, 0.036), rubberMat);
    rearTopSeal.position.set(0, 3.24, -5.78);
    group.add(rearTopSeal);
    var rearBotSeal = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.036, 0.036), rubberMat);
    rearBotSeal.position.set(0, 2.46, -5.78);
    group.add(rearBotSeal);

    return group;
  }

  /**
   * 5C. Full 40-Seat Luxury Bangladeshi Coach Passenger Cabin Interior
   * Clearly visible through the transparent Front Windshield, Driver Side Window,
   * Passenger Side Windows, and Rear Window without dragging Android frame rates.
   */
  function buildInteriorPassengerCabin() {
    var cabin = new THREE.Group();
    cabin.name = 'bd_coach_passenger_cabin';

    var aftabQuiltTex = createAftabQuiltTexture();
    var floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.08 });
    var aisleCarpetMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.90, metalness: 0.02 });
    var wallCreamMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.72, metalness: 0.05 });
    var ceilingMat = new THREE.MeshStandardMaterial({ color: 0xe2dfd7, roughness: 0.68, metalness: 0.06, side: THREE.DoubleSide });
    var rackMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 });
    var seatBackMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: aftabQuiltTex,
      roughness: 0.72,
      metalness: 0.06
    });
    var seatHeadMat = new THREE.MeshStandardMaterial({ color: 0xf1ebe0, roughness: 0.65, metalness: 0.04 });
    var seatFrameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.45 });
    var ledCoveMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.35,
      roughness: 0.25
    });

    // Main passenger deck floor + burgundy aisle carpet + rear engine bulkhead
    var deckFloor = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.06, 9.2), floorMat);
    deckFloor.position.set(0, 1.44, -0.62);
    cabin.add(deckFloor);

    var aisleRunner = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 9.1), aisleCarpetMat);
    aisleRunner.position.set(0, 1.474, -0.62);
    cabin.add(aisleRunner);

    var rearWall = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.05, 0.08), wallCreamMat);
    rearWall.position.set(0, 1.98, -5.22);
    cabin.add(rearWall);

    // Side lower wainscot interior panels & padded window ledges + roof liner
    [-1, 1].forEach(function (sgn) {
      var sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.86, 9.15), wallCreamMat);
      sideWall.position.set(sgn * 1.16, 1.90, -0.62);
      cabin.add(sideWall);

      var rackShelf = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 8.9), rackMat);
      rackShelf.position.set(sgn * 0.94, 3.04, -0.64);
      cabin.add(rackShelf);

      var coveLight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 8.7), ledCoveMat);
      coveLight.position.set(sgn * 0.64, 3.38, -0.64);
      cabin.add(coveLight);
    });

    var cabinCeiling = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 9.15), ceilingMat);
    cabinCeiling.rotation.x = Math.PI / 2;
    cabinCeiling.position.set(0, 3.42, -0.62);
    cabin.add(cabinCeiling);

    // 10 rows x 4 luxury 2+2 coach seats (z = +3.35 back to -4.65)
    var seatGroup = new THREE.Group();
    seatGroup.name = 'bd_passenger_seats';
    var seatXs = [0.90, 0.45, -0.45, -0.90];
    var cushionGeo = new THREE.BoxGeometry(0.39, 0.11, 0.44);
    var backrestGeo = new THREE.BoxGeometry(0.38, 0.72, 0.10);
    var headrestGeo = new THREE.BoxGeometry(0.28, 0.16, 0.11);
    var pedGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.34, 6);

    for (var row = 0; row < 10; row++) {
      var sz = 3.35 - row * 0.88;
      for (var col = 0; col < 4; col++) {
        var sx = seatXs[col];
        var seat = new THREE.Group();
        seat.position.set(sx, 1.48, sz);

        var ped = new THREE.Mesh(pedGeo, seatFrameMat);
        ped.position.set(0, 0.17, -0.04);
        seat.add(ped);

        var cushion = new THREE.Mesh(cushionGeo, seatBackMat);
        cushion.position.set(0, 0.34, 0.02);
        seat.add(cushion);

        var backrest = new THREE.Mesh(backrestGeo, seatBackMat);
        backrest.position.set(0, 0.74, -0.17);
        backrest.rotation.x = -0.14;
        seat.add(backrest);

        var headrest = new THREE.Mesh(headrestGeo, seatHeadMat);
        headrest.position.set(0, 1.14, -0.22);
        seat.add(headrest);

        seatGroup.add(seat);
      }
    }
    cabin.add(seatGroup);

    // Warm interior cabin lights so seats & dashboard read clearly through 3D glass from outside
    if (typeof THREE.PointLight === 'function') {
      var frontCabinLight = new THREE.PointLight(0xfff7ed, 1.45, 7.5, 1.2);
      frontCabinLight.position.set(0, 3.22, 1.65);
      cabin.add(frontCabinLight);

      var rearCabinLight = new THREE.PointLight(0xfff7ed, 1.35, 7.5, 1.2);
      rearCabinLight.position.set(0, 3.22, -2.35);
      cabin.add(rearCabinLight);
    }

    return cabin;
  }

  /**
   * 6. Working Exterior Lights Rig:
   * - Front, Side & Rear Left/Right Indicators (with glow halos)
   * - Headlight Lenses + Additive Road Beam Cones + SpotLight road projection
   * - Rear Tail/Brake Clusters + High Center Stop Bar
   * - Roof Clearance Parking Markers
   */
  function buildExteriorLightsRig() {
    var rig = new THREE.Group();
    rig.name = 'bd_coach_lights_rig';

    var amberGlowTex = createRadialGlowTexture('245, 158, 11');
    var headGlowTex = createRadialGlowTexture('240, 249, 255');
    var redGlowTex = createRadialGlowTexture('239, 68, 68');

    function makeEmissiveBox(name, w, h, d, colorHex, emissiveHex) {
      var mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: emissiveHex,
        emissiveIntensity: 0.0,
        roughness: 0.18,
        metalness: 0.15
      });
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.name = name;
      return m;
    }

    function makeHaloSprite(name, tex, scaleW, scaleH, colorHex) {
      var mat = new THREE.SpriteMaterial({
        map: tex,
        color: colorHex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      var sp = new THREE.Sprite(mat);
      sp.name = name;
      sp.scale.set(scaleW, scaleH, 1);
      return sp;
    }

    // Indicators: Front, Side Marker, Rear (Left = +X, Right = -X)
    [
      ['l', +1],
      ['r', -1]
    ].forEach(function (pair) {
      var tag = pair[0];
      var sgn = pair[1];

      // Front indicator
      var fInd = makeEmissiveBox('bd_ind_front_' + tag, 0.16, 0.09, 0.04, 0xb45309, 0xf59e0b);
      fInd.position.set(sgn * 1.05, 0.72, 5.69);
      rig.add(fInd);
      var fHalo = makeHaloSprite('bd_ind_front_halo_' + tag, amberGlowTex, 0.65, 0.65, 0xfbbf24);
      fHalo.position.set(sgn * 1.06, 0.72, 5.75);
      rig.add(fHalo);

      // Side repeater indicator ahead of front wheel arch
      var sInd = makeEmissiveBox('bd_ind_side_' + tag, 0.03, 0.06, 0.14, 0xb45309, 0xf59e0b);
      sInd.position.set(sgn * 1.29, 1.04, 3.85);
      rig.add(sInd);
      var sHalo = makeHaloSprite('bd_ind_side_halo_' + tag, amberGlowTex, 0.45, 0.45, 0xfbbf24);
      sHalo.position.set(sgn * 1.34, 1.04, 3.85);
      rig.add(sHalo);

      // Rear amber turn indicator
      var rInd = makeEmissiveBox('bd_ind_rear_' + tag, 0.18, 0.10, 0.04, 0xb45309, 0xf59e0b);
      rInd.position.set(sgn * 1.06, 1.20, -5.88);
      rig.add(rInd);
      var rHalo = makeHaloSprite('bd_ind_rear_halo_' + tag, amberGlowTex, 0.70, 0.70, 0xfbbf24);
      rHalo.position.set(sgn * 1.07, 1.20, -5.94);
      rig.add(rHalo);

      // Front Headlight Lens & Road Beam Halo
      var hLens = makeEmissiveBox('bd_headlight_lens_' + tag, 0.24, 0.12, 0.04, 0xcbd5e1, 0xf0f9ff);
      hLens.position.set(sgn * 0.84, 0.74, 5.72);
      rig.add(hLens);
      var hHalo = makeHaloSprite('bd_headlight_halo_' + tag, headGlowTex, 1.15, 0.90, 0xe0f2fe);
      hHalo.position.set(sgn * 0.84, 0.74, 5.80);
      rig.add(hHalo);

      // Soft translucent headlight road beam cone
      var beamGeo = new THREE.ConeGeometry(2.4, 24.0, 14, 1, true);
      beamGeo.translate(0, -12.0, 0);
      beamGeo.rotateX(-Math.PI / 2);
      var beamMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      var beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.name = 'bd_headlight_beam_' + tag;
      beamMesh.position.set(sgn * 0.84, 0.72, 5.82);
      beamMesh.rotation.x = 0.055;
      rig.add(beamMesh);

      // Real SpotLight casting highway pool ahead
      if (typeof THREE.SpotLight === 'function') {
        var spot = new THREE.SpotLight(0xf8fafc, 0.0, 52, 0.44, 0.55, 1.1);
        spot.name = 'bd_headlight_spot_' + tag;
        spot.position.set(sgn * 0.84, 0.78, 5.85);
        spot.target.position.set(sgn * 0.65, 0.0, 32.0);
        rig.add(spot);
        rig.add(spot.target);
      }

      // Rear Tail / Brake Clusters + Reverse White Lamps
      var bLens = makeEmissiveBox('bd_brake_rear_' + tag, 0.22, 0.16, 0.04, 0x7f1d1d, 0xef4444);
      bLens.position.set(sgn * 1.05, 1.02, -5.88);
      rig.add(bLens);
      var bHalo = makeHaloSprite('bd_brake_halo_' + tag, redGlowTex, 0.85, 0.85, 0xf87171);
      bHalo.position.set(sgn * 1.06, 1.02, -5.94);
      rig.add(bHalo);

      var revLens = makeEmissiveBox('bd_reverse_rear_' + tag, 0.15, 0.09, 0.04, 0xe2e8f0, 0xffffff);
      revLens.position.set(sgn * 0.86, 0.86, -5.88);
      rig.add(revLens);
      var revHalo = makeHaloSprite('bd_reverse_halo_' + tag, headGlowTex, 0.70, 0.65, 0xf8fafc);
      revHalo.position.set(sgn * 0.86, 0.86, -5.94);
      rig.add(revHalo);

      // Roof Clearance Parking Marker LEDs
      var mFront = makeEmissiveBox('bd_marker_front_' + tag, 0.09, 0.04, 0.05, 0xd97706, 0xfbbf24);
      mFront.position.set(sgn * 0.98, 4.02, 5.36);
      rig.add(mFront);

      var mRear = makeEmissiveBox('bd_marker_rear_' + tag, 0.09, 0.04, 0.05, 0x991b1b, 0xef4444);
      mRear.position.set(sgn * 0.98, 4.02, -5.78);
      rig.add(mRear);
    });

    // High-Mount Center Rear Stop Bar
    var highBrake = makeEmissiveBox('bd_brake_high', 0.62, 0.055, 0.04, 0x7f1d1d, 0xef4444);
    highBrake.position.set(0, 3.84, -5.86);
    rig.add(highBrake);

    return rig;
  }

  function applyClearcoatAndApertures(rootScene, maxAnisotropy, lowSpecGpu) {
    var meshCount = 0;
    var textureCount = 0;
    var seenTextures = [];
    var targetMeshes = [];

    var sharedUniforms = {
      bdLiveryMode: { value: 1.0 },
      bdBodyCol: { value: new THREE.Color(0xf8fafc) },
      bdRoofCol: { value: new THREE.Color(0x43464b) },
      bdSkirtCol: { value: new THREE.Color(0xdc141c) },
      bdAccentCol: { value: new THREE.Color(0x93b4dc) }
    };

    var wheelNodes = [];
    rootScene.traverse(function (node) {
      if (node.isMesh) {
        targetMeshes.push(node);
      }
      if (node.name && /wheel|tire|tyre|rim/i.test(node.name)) {
        wheelNodes.push(node);
      }
    });
    if (!rootScene.userData) rootScene.userData = {};
    rootScene.userData.wheelMeshes = wheelNodes;

    targetMeshes.forEach(function (node) {
      meshCount++;
      node.castShadow = true;
      node.receiveShadow = true;

      var mats = Array.isArray(node.material) ? node.material : [node.material];
      var upgradedMats = [];
      for (var i = 0; i < mats.length; i++) {
        var origMat = mats[i];
        if (!origMat) continue;

        ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'].forEach(function (slot) {
          var tex = origMat[slot];
          if (tex && tex.isTexture && seenTextures.indexOf(tex) === -1) {
            seenTextures.push(tex);
            textureCount++;
          }
        });

        upgradedMats.push(createLiveryPhysicalMaterial(origMat, maxAnisotropy, sharedUniforms, lowSpecGpu));
      }

      if (upgradedMats.length > 0) {
        node.material = Array.isArray(node.material) ? upgradedMats : upgradedMats[0];
      }

      var glassOverlays = buildGlbGlassOverlaySubMeshes(node, sharedUniforms, lowSpecGpu);
      if (node.parent) {
        for (var g = 0; g < glassOverlays.length; g++) {
          node.parent.add(glassOverlays[g]);
        }
      }
    });

    return { meshCount: meshCount, textureCount: textureCount };
  }

  function normalizeGlbCoach(rawScene, targetLengthMeters) {
    rawScene.updateMatrixWorld(true);
    var rawBox = new THREE.Box3().setFromObject(rawScene);
    var rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);

    var longestHoriz = Math.max(rawSize.z, rawSize.x, 0.001);
    var scaleFactor = (targetLengthMeters || 12.2) / longestHoriz;

    var wrapper = new THREE.Group();
    wrapper.name = 'bd_glb_coach_root';
    rawScene.scale.setScalar(scaleFactor);
    if (rawSize.x > rawSize.z) {
      rawScene.rotation.y = Math.PI / 2;
    }
    rawScene.updateMatrixWorld(true);

    var scaledBox = new THREE.Box3().setFromObject(rawScene);
    var scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);

    rawScene.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
    rawScene.updateMatrixWorld(true);

    wrapper.add(rawScene);
    wrapper.add(buildInteriorCockpit());
    wrapper.add(buildInteriorPassengerCabin());
    wrapper.add(buildDriverSideWindowFrame());
    wrapper.add(buildPassengerWindowFrames());
    wrapper.add(buildFrontNumberPlate(null));
    wrapper.add(buildRearNumberPlate(null));
    wrapper.add(buildSideMirrors());
    wrapper.add(buildPassengerDoorAndStairwell());
    wrapper.add(buildExteriorLightsRig());

    if (!wrapper.userData) wrapper.userData = {};
    wrapper.userData.wheelMeshes = (rawScene.userData && rawScene.userData.wheelMeshes) ? rawScene.userData.wheelMeshes : [];

    var finalBox = new THREE.Box3().setFromObject(wrapper);
    var finalSize = new THREE.Vector3();
    finalBox.getSize(finalSize);

    return {
      group: wrapper,
      bounds: finalBox,
      size: finalSize,
      scaleFactor: scaleFactor
    };
  }

  function updateDestinationBanner(coachGroup, bannerText) {
    if (!coachGroup || !bannerText) return;
    coachGroup.traverse(function (obj) {
      if (obj.isMesh && obj.name === 'interior_led_sign' && obj.material) {
        var nextTex = createDestinationLedTexture(bannerText);
        if (nextTex) {
          var prevMat = obj.material;
          var prevTex = prevMat.map;
          var mat = prevMat.clone();
          mat.map = nextTex;
          mat.emissiveMap = nextTex;
          mat.needsUpdate = true;
          obj.material = mat;
          if (prevTex && prevTex !== nextTex && typeof prevTex.dispose === 'function') prevTex.dispose();
          if (typeof prevMat.dispose === 'function') prevMat.dispose();
        }
      }
    });
  }

  function setLicensePlate(coachGroup, plateData) {
    if (!coachGroup) return;
    var nextTex = createNumberPlateTexture(plateData);
    if (!nextTex) return;
    coachGroup.traverse(function (obj) {
      if (
        obj.isMesh &&
        (obj.name === 'bd_front_number_plate_face' || obj.name === 'bd_rear_number_plate_face') &&
        obj.material
      ) {
        var prevMat = obj.material;
        var prevTex = prevMat.map;
        var mat = prevMat.clone();
        mat.map = nextTex;
        mat.needsUpdate = true;
        obj.material = mat;
        if (prevTex && prevTex !== nextTex && typeof prevTex.dispose === 'function') prevTex.dispose();
        if (typeof prevMat.dispose === 'function') prevMat.dispose();
      }
    });
  }

  function setLiveryConfig(coachGroup, cfg) {
    if (!coachGroup || !cfg) return;
    var busId = cfg.id ? String(cfg.id) : 'bd_coach_starter';
    var useDolaSkin = (busId === 'bd_coach_starter' || busId === 'dhola_paribahan');
    var brandLabel = 'DOLA';
    if (!useDolaSkin) {
      if (busId.indexOf('emad') !== -1) brandLabel = 'EMAD';
      else if (busId.indexOf('sakura') !== -1) brandLabel = 'SAKURA';
      else if (busId.indexOf('eagle') !== -1) brandLabel = 'EAGLE';
      else if (cfg.bannerText) brandLabel = String(cfg.bannerText).split(' ')[0].slice(0, 10);
    }
    coachGroup.traverse(function (obj) {
      if (obj.isMesh && obj.name === 'bd_interior_sunstrip' && obj.material) {
        var nextSunTex = createSunstripInteriorTexture(brandLabel);
        if (nextSunTex) {
          var prevSunMat = obj.material;
          var prevSunTex = prevSunMat.map;
          var sunMat = prevSunMat.clone();
          sunMat.map = nextSunTex;
          sunMat.needsUpdate = true;
          obj.material = sunMat;
          if (prevSunTex && prevSunTex !== nextSunTex && typeof prevSunTex.dispose === 'function') prevSunTex.dispose();
          if (typeof prevSunMat.dispose === 'function') prevSunMat.dispose();
        }
      }
      var mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
      for (var i = 0; i < mats.length; i++) {
        var m = mats[i];
        if (m && m._bdUniforms) {
          var u = m._bdUniforms;
          u.bdLiveryMode.value = useDolaSkin ? 1.0 : 0.0;
          if (!useDolaSkin) {
            if (cfg.bodyPrimary) u.bdBodyCol.value.set(cfg.bodyPrimary);
            if (cfg.roofAccent) u.bdRoofCol.value.set(cfg.roofAccent);
            if (cfg.lowerWave) u.bdSkirtCol.value.set(cfg.lowerWave);
            if (cfg.stripeAccent) u.bdAccentCol.value.set(cfg.stripeAccent);
          }
        }
      }
    });
  }

  /**
   * Future-ready Door Opening/Closing controller (0 = fully closed, 1 = fully swung open).
   * Resolves leaf nodes via getObjectByName so cached clones animate independently.
   */
  function setDoorOpen(coachGroup, openAmount) {
    if (!coachGroup) return;
    var amt = Math.max(0, Math.min(1, Number(openAmount) || 0));
    var doorSys = coachGroup.getObjectByName('bd_passenger_door_system');
    var leafRear = coachGroup.getObjectByName('bd_door_leaf_rear');
    var leafFront = coachGroup.getObjectByName('bd_door_leaf_front');
    if (doorSys && doorSys.userData) {
      doorSys.userData.openAmount = amt;
    }
    if (leafRear && leafRear.rotation && leafRear.position) {
      // Rear leaf pivots outward (+X) around rear hinge (z = 4.16)
      leafRear.rotation.y = amt * 1.42;
      leafRear.position.x = 1.286 + amt * 0.06;
    }
    if (leafFront && leafFront.rotation && leafFront.position) {
      // Front leaf pivots outward (+X) around front hinge (z = 5.14)
      leafFront.rotation.y = -amt * 1.42;
      leafFront.position.x = 1.286 + amt * 0.06;
    }
  }

  function setDriverAvatarVisible(coachGroup, visible) {
    if (!coachGroup) return;
    coachGroup.traverse(function (obj) {
      if (obj.name === 'bd_driver_avatar') {
        obj.visible = !!visible;
      }
    });
  }

  function bindMirrorTextures(coachGroup, leftTex, rightTex) {
    if (!coachGroup) return;
    var leftNames = { bd_mirror_glass_left: 1 };
    var rightNames = { bd_mirror_glass_right: 1 };

    coachGroup.traverse(function (obj) {
      if (!obj.isMesh) return;
      var tex = leftNames[obj.name] ? leftTex : (rightNames[obj.name] ? rightTex : null);
      if (!tex || !obj.material) return;
      var prevMat = obj.material;
      var mat = prevMat.clone();
      mat.color.setHex(0x283548);
      mat.map = tex;
      mat.emissive.setHex(0xffffff);
      mat.emissiveMap = tex;
      mat.emissiveIntensity = 0.96;
      mat.roughness = 0.03;
      mat.metalness = 0.08;
      mat.envMapIntensity = 0.65;
      mat.needsUpdate = true;
      obj.material = mat;
      if (typeof prevMat.dispose === 'function') prevMat.dispose();
    });
  }

  function updateDrivingState(coachGroup, state) {
    if (!coachGroup || !state) return;

    var steerNorm = Math.max(-1, Math.min(1, Number(state.steerNorm) || 0));
    var speedKmh = Math.max(0, Number(state.speedKmh) || 0);
    var rpm = Math.max(550, Number(state.rpm) || 750);
    var blinkOn = !!state.blinkOn;
    var leftActive = (!!state.leftIndicator || !!state.hazard) && blinkOn;
    var rightActive = (!!state.rightIndicator || !!state.hazard) && blinkOn;
    var beamMode = state.headlightMode || (state.headlights ? 'low' : 'off');
    var headsOn = beamMode !== 'off';
    var highBeamOn = beamMode === 'high';
    var parkOn = !!state.parkingLights;
    var reverseOn = !!state.reverseGear || String(state.gear || '').charAt(0) === 'R';
    var brakeActive = !!state.brake || (!reverseOn && speedKmh < 1.0 && String(state.gear || '') === 'N');

    // 1. Rotate Hino 1J Steering Wheel & Left Stalk + Wheel Meshes + Sway Tassel + Press Pedals
    var wheelRotor = coachGroup.getObjectByName('bd_steering_wheel_rotor');
    if (wheelRotor && wheelRotor.rotation) {
      wheelRotor.rotation.z = -steerNorm * 2.4;
    }

    var wheelSpin = Number(state.wheelSpinAngle) || 0;
    if (coachGroup.userData && Array.isArray(coachGroup.userData.wheelMeshes)) {
      for (var wm = 0; wm < coachGroup.userData.wheelMeshes.length; wm++) {
        var wNode = coachGroup.userData.wheelMeshes[wm];
        if (wNode && wNode.rotation) {
          wNode.rotation.x = wheelSpin;
        }
      }
    }

    var leftStalk = coachGroup.getObjectByName('bd_stalk_left');
    if (leftStalk && leftStalk.rotation) {
      leftStalk.rotation.z = state.leftIndicator ? 0.24 : (state.rightIndicator ? -0.24 : 0);
    }

    var tassel = coachGroup.getObjectByName('bd_cabin_tassel');
    if (tassel && tassel.rotation) {
      tassel.rotation.z = steerNorm * 0.16;
      tassel.rotation.x = state.brake ? 0.14 : (state.throttle ? -0.10 : 0);
    }

    var pedalGas = coachGroup.getObjectByName('bd_pedal_gas');
    if (pedalGas && pedalGas.rotation) {
      pedalGas.rotation.x = state.throttle ? -0.34 : -0.58;
    }
    var pedalBrake = coachGroup.getObjectByName('bd_pedal_brake');
    if (pedalBrake && pedalBrake.rotation) {
      pedalBrake.rotation.x = state.brake ? -0.25 : -0.45;
    }

    // 2. Live Instrument Cluster & Night Dash Illumination
    var clusterMesh = coachGroup.getObjectByName('bd_cluster_screen');
    if (clusterMesh && clusterMesh.material && clusterMesh.material.map) {
      var tex = clusterMesh.material.map;
      if (tex.image && state.redrawCluster !== false) {
        if (!clusterMesh.userData) clusterMesh.userData = {};
        var clusterKey = Math.round(speedKmh) + ':' + (Math.round(rpm / 25) * 25) + ':' +
          Math.round((Number(state.fuel) || 0) * 50) + ':' + Math.round((Number(state.temp) || 0) * 50) + ':' +
          (state.gear || 'N') + ':' + (leftActive ? 1 : 0) + ':' + (rightActive ? 1 : 0) + ':' +
          (headsOn ? 1 : 0) + ':' + (parkOn ? 1 : 0) + ':' + (brakeActive ? 1 : 0);
        if (clusterMesh.userData.lastClusterKey !== clusterKey) {
          clusterMesh.userData.lastClusterKey = clusterKey;
          drawHinoCluster(tex.image, {
            speedKmh: speedKmh,
            rpm: rpm,
            fuel: state.fuel,
            temp: state.temp,
            gear: state.gear,
            leftIndicator: state.leftIndicator,
            rightIndicator: state.rightIndicator,
            hazard: state.hazard,
            blinkOn: blinkOn,
            headlights: headsOn,
            parkingLights: parkOn,
            brake: brakeActive
          });
          tex.needsUpdate = true;
        }
      }
      clusterMesh.material.emissiveIntensity = parkOn ? 1.85 : 0.72;
    }

    var dashNightLight = coachGroup.getObjectByName('bd_dash_night_light');
    if (dashNightLight) {
      dashNightLight.intensity = parkOn ? 1.45 : 0.20;
    }

    // Backlit Dashboard Rocker Switches
    for (var s = 0; s < 6; s++) {
      var swObj = coachGroup.getObjectByName('bd_dash_switch_' + s);
      if (swObj && swObj.material) {
        var swLit = parkOn ? 0.85 : 0.18;
        if (s === 0 && headsOn) swLit = 2.0;
        if (s === 3 && state.hazard && blinkOn) swLit = 2.4;
        swObj.material.emissiveIntensity = swLit;
      }
    }

    // 3. Exterior Indicator Lights (Front, Side, Rear, Under-Mirror Pods + Halos)
    var indPairs = [
      { tag: 'l', on: leftActive },
      { tag: 'r', on: rightActive }
    ];
    indPairs.forEach(function (item) {
      var t = item.tag;
      var intensity = item.on ? 3.2 : 0.08;
      var haloOp = item.on ? 0.92 : 0.0;
      ['bd_ind_front_', 'bd_ind_side_', 'bd_ind_rear_'].forEach(function (prefix) {
        var m = coachGroup.getObjectByName(prefix + t);
        if (m && m.material) m.material.emissiveIntensity = intensity;
      });
      ['bd_ind_front_halo_', 'bd_ind_side_halo_', 'bd_ind_rear_halo_'].forEach(function (prefix) {
        var h = coachGroup.getObjectByName(prefix + t);
        if (h && h.material) h.material.opacity = haloOp;
      });

      // Under-mirror glowing amber indicator pods (lit softly as marker/DRL & flash bright on turn/hazard)
      var mirrorInd = coachGroup.getObjectByName('bd_mirror_ind_' + t);
      if (mirrorInd && mirrorInd.material) {
        mirrorInd.material.emissiveIntensity = item.on ? 3.8 : (parkOn ? 1.25 : 0.25);
      }
      var mirrorIndHalo = coachGroup.getObjectByName('bd_mirror_ind_halo_' + t);
      if (mirrorIndHalo && mirrorIndHalo.material) {
        mirrorIndHalo.material.opacity = item.on ? 0.95 : (parkOn ? 0.28 : 0.05);
      }

      // Headlights & Road Beams (OFF / LOW / HIGH)
      var hLens = coachGroup.getObjectByName('bd_headlight_lens_' + t);
      if (hLens && hLens.material) hLens.material.emissiveIntensity = highBeamOn ? 4.4 : (headsOn ? 2.8 : (parkOn ? 0.65 : 0.0));
      var hHalo = coachGroup.getObjectByName('bd_headlight_halo_' + t);
      if (hHalo && hHalo.material) hHalo.material.opacity = highBeamOn ? 1.0 : (headsOn ? 0.78 : (parkOn ? 0.25 : 0.0));
      var hBeam = coachGroup.getObjectByName('bd_headlight_beam_' + t);
      if (hBeam && hBeam.material) hBeam.material.opacity = highBeamOn ? 0.145 : (headsOn ? 0.075 : 0.0);
      var hSpot = coachGroup.getObjectByName('bd_headlight_spot_' + t);
      if (hSpot) {
        hSpot.intensity = highBeamOn ? 30.0 : (headsOn ? 16.0 : 0.0);
        hSpot.distance = highBeamOn ? 78 : 50;
        hSpot.angle = highBeamOn ? 0.54 : 0.42;
      }

      // Rear Tail / Brake Clusters & Reverse White Lamps
      var bLens = coachGroup.getObjectByName('bd_brake_rear_' + t);
      if (bLens && bLens.material) bLens.material.emissiveIntensity = brakeActive ? 3.4 : (parkOn ? 0.85 : 0.10);
      var bHalo = coachGroup.getObjectByName('bd_brake_halo_' + t);
      if (bHalo && bHalo.material) bHalo.material.opacity = brakeActive ? 0.92 : (parkOn ? 0.28 : 0.0);

      var revLens = coachGroup.getObjectByName('bd_reverse_rear_' + t);
      if (revLens && revLens.material) revLens.material.emissiveIntensity = reverseOn ? 3.2 : 0.05;
      var revHalo = coachGroup.getObjectByName('bd_reverse_halo_' + t);
      if (revHalo && revHalo.material) revHalo.material.opacity = reverseOn ? 0.85 : 0.0;

      // Roof Clearance Markers
      var mFront = coachGroup.getObjectByName('bd_marker_front_' + t);
      if (mFront && mFront.material) mFront.material.emissiveIntensity = parkOn ? 1.85 : 0.05;
      var mRear = coachGroup.getObjectByName('bd_marker_rear_' + t);
      if (mRear && mRear.material) mRear.material.emissiveIntensity = parkOn ? 1.85 : 0.05;
    });

    var highBrake = coachGroup.getObjectByName('bd_brake_high');
    if (highBrake && highBrake.material) {
      highBrake.material.emissiveIntensity = brakeActive ? 3.5 : 0.05;
    }
  }

  function formatLoadError(err, url) {
    var msg = '';
    if (err && err.message) {
      msg = err.message;
    } else if (err && err.target && typeof err.target.status === 'number') {
      msg = 'HTTP ' + err.target.status + ' (' + (err.target.statusText || 'Request failed') + ')';
    } else if (typeof err === 'string') {
      msg = err;
    } else {
      msg = 'Network or CORS error while fetching GLB';
    }
    return msg + ' [' + url + ']';
  }

  function loadCoachModel(options, onSuccess, onProgress, onError) {
    var opts = options || {};
    var url = opts.url || DEFAULT_GLB_URL;
    var targetLength = opts.targetLengthMeters || 12.2;
    var maxAnisotropy = opts.maxAnisotropy || 4;
    var lowSpecGpu = !!opts.lowSpecGpu;

    if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader !== 'function') {
      if (typeof onError === 'function') {
        onError(new Error('THREE.GLTFLoader is not loaded.'));
      }
      return;
    }

    var cacheKey = url + '@' + targetLength + '_livery_v9_dola_fixed' + (lowSpecGpu ? '_low' : '_std');
    if (cachedTemplates[cacheKey]) {
      var cached = cachedTemplates[cacheKey];
      if (typeof onSuccess === 'function') {
        onSuccess({
          group: cached.group.clone(true),
          size: cached.size.clone(),
          bounds: cached.bounds.clone(),
          meshCount: cached.meshCount,
          textureCount: cached.textureCount,
          fromCache: true
        });
      }
      return;
    }

    if (inFlightCallbacks[cacheKey]) {
      inFlightCallbacks[cacheKey].push({ onSuccess: onSuccess, onError: onError });
      return;
    }
    inFlightCallbacks[cacheKey] = [{ onSuccess: onSuccess, onError: onError }];

    var loader = new THREE.GLTFLoader();
    if (typeof loader.setCrossOrigin === 'function') {
      loader.setCrossOrigin('anonymous');
    }

    loader.load(
      url,
      function (gltf) {
        try {
          var rootScene = gltf && (gltf.scene || (gltf.scenes && gltf.scenes[0]));
          if (!rootScene) {
            throw new Error('GLB parsed without a valid scene.');
          }
          var pbrStats = applyClearcoatAndApertures(rootScene, maxAnisotropy, lowSpecGpu);
          var normalized = normalizeGlbCoach(rootScene, targetLength);

          cachedTemplates[cacheKey] = {
            group: normalized.group,
            size: normalized.size,
            bounds: normalized.bounds,
            meshCount: pbrStats.meshCount,
            textureCount: pbrStats.textureCount
          };

          var waiters = inFlightCallbacks[cacheKey] || [];
          delete inFlightCallbacks[cacheKey];
          waiters.forEach(function (w) {
            if (typeof w.onSuccess === 'function') {
              w.onSuccess({
                group: normalized.group.clone(true),
                size: normalized.size.clone(),
                bounds: normalized.bounds.clone(),
                meshCount: pbrStats.meshCount,
                textureCount: pbrStats.textureCount,
                fromCache: false
              });
            }
          });
        } catch (parseErr) {
          var parseMsg = formatLoadError(parseErr, url);
          var errWaiters = inFlightCallbacks[cacheKey] || [];
          delete inFlightCallbacks[cacheKey];
          errWaiters.forEach(function (w) {
            if (typeof w.onError === 'function') w.onError(new Error(parseMsg));
          });
        }
      },
      function (xhr) {
        if (typeof onProgress === 'function' && xhr && xhr.lengthComputable && xhr.total > 0) {
          onProgress(Math.min(100, Math.round((xhr.loaded / xhr.total) * 100)));
        }
      },
      function (err) {
        var errMsg = formatLoadError(err, url);
        var errWaiters = inFlightCallbacks[cacheKey] || [];
        delete inFlightCallbacks[cacheKey];
        errWaiters.forEach(function (w) {
          if (typeof w.onError === 'function') w.onError(new Error(errMsg));
        });
      }
    );
  }

  function preloadCoachModel(options) {
    loadCoachModel(options, function () {}, null, function () {});
  }

  global.BDCoachAsset = {
    GLB_URL: DEFAULT_GLB_URL,
    loadCoachModel: loadCoachModel,
    preload: preloadCoachModel,
    updateDestinationBanner: updateDestinationBanner,
    setLicensePlate: setLicensePlate,
    setLiveryConfig: setLiveryConfig,
    setDoorOpen: setDoorOpen,
    setDriverAvatarVisible: setDriverAvatarVisible,
    bindMirrorTextures: bindMirrorTextures,
    updateDrivingState: updateDrivingState
  };
})(typeof window !== 'undefined' ? window : globalThis);
