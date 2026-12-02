// The GPU renderer. It draws the sculpted layers with physically based
// materials under an environment and three lights, and hands finished
// frames to the 2D compositor: first the shadow the lettering casts on the
// board, then the lettering itself on a clear background.
const gl = (() => {
  let renderer, scene, root, board, keyLight, fillLight, rimLight, kickLight, pmrem, depthOnly, ball, sweepMap;
  const envs = new Map(),
    materials = new Map(),
    grains = new Map(),
    dome = { value: 0 },
    grade = { value: 0 },
    gloss = { value: 0 },
    size = { w: 0, h: 0 };
  const forget = new FinalizationRegistry((g) => g.dispose());

  // Sky colours (top, horizon, ground, nadir) then light panels as
  // [x, y, z, width, height, r, g, b]; all values are linear radiance.
  const envSpecs = {
    // Showroom: a bright horizon band for the classic chrome line, a lifted
    // floor so undersides never go black, a row of narrow strips that repeat
    // along every bevel, and warm and cool kickers from behind.
    softbox: [[0.5, 0.47, 0.58], [1.15, 1.08, 1.0], [0.2, 0.15, 0.25], [0.07, 0.05, 0.09], [
      [0, 16, 10, 26, 8, 4.6, 4.4, 4.1], [-19, 3, 9, 1.1, 15, 5.5, 5.5, 6], [-10, 5, 13, 0.9, 14, 4.5, 4.5, 4.5],
      [10, 5, 13, 0.9, 14, 4.5, 4.5, 4.5], [19, 3, 9, 1.1, 15, 6, 5.6, 5.2],
      [-18, 4, -5, 5, 14, 6.5, 4.2, 2], [18, 2, -5, 5, 14, 2.6, 3.2, 6.5], [0, -14, 8, 20, 5, 1.7, 1.4, 2],
    ]],
    skyline: [[0.05, 0.2, 0.75], [1.6, 1.7, 1.9], [0.55, 0.33, 0.16], [0.03, 0.015, 0.01], [
      [8, 10, 12, 3, 3, 30, 28, 22],
    ]],
    sunset: [[0.06, 0.04, 0.22], [1.5, 0.5, 0.14], [0.12, 0.03, 0.06], [0, 0, 0], [
      [-10, 3, 12, 4, 4, 40, 18, 5], [14, 6, 4, 5, 14, 0.6, 1.6, 3],
    ]],
    night: [[0, 0.01, 0.05], [0.03, 0.06, 0.22], [0.01, 0, 0.03], [0, 0, 0], [
      [-14, 4, 7, 2.5, 18, 0, 14, 18], [14, 2, 7, 2.5, 18, 18, 1, 12], [0, 15, 8, 10, 4, 5, 5, 6],
    ]],
    stage: [[0, 0, 0], [0.02, 0.02, 0.025], [0.01, 0.01, 0.01], [0, 0, 0], [
      [-9, 13, 10, 5, 5, 28, 22, 14], [9, 13, 10, 5, 5, 28, 22, 14], [0, 4, 16, 14, 3, 3, 3, 3.4],
      [-15, 6, -10, 4, 12, 10, 8, 6], [15, 6, -10, 4, 12, 10, 8, 6],
    ]],
  };
  const environments = {
    softbox: "Showroom studio", studio: "Bright room", skyline: "Sky and ground",
    sunset: "Sunset", night: "Neon night", stage: "Stage spots",
  };

  // Bright reflections roll off along a soft shoulder by their brightest
  // channel, so gold stays gold and pink stays pink right up to the peak;
  // only the very hottest glints bleach toward white.
  const shoulder = `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure;
    float peak = max( color.r, max( color.g, color.b ) );
    float knee = 0.5;
    float mapped = peak < knee ? peak : knee + ( 1.0 - knee ) * ( 1.0 - exp( - ( peak - knee ) / ( 1.0 - knee ) * 0.8 ) );
    vec3 kept = color * ( mapped / max( peak, 1e-4 ) );
    kept = max( mix( vec3( dot( kept, vec3( 0.2126, 0.7152, 0.0722 ) ) ), kept, 1.14 ), 0.0 );
    return mix( kept, vec3( mapped ), 0.7 * smoothstep( 2.5, 12.0, peak ) );
  }`;
  function init() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({
      antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
      "vec3 CustomToneMapping( vec3 color ) { return color; }",
      shoulder,
    );
    renderer.toneMapping = THREE.CustomToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    root = new THREE.Group();
    board = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 4, H * 4),
      new THREE.ShadowMaterial({ color: 0x000000 }),
    );
    board.receiveShadow = true;
    keyLight = new THREE.DirectionalLight(0xffffff, 1);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    Object.assign(keyLight.shadow.camera, {
      left: -W * 0.8, right: W * 0.8, top: H * 0.85, bottom: -H * 0.85, near: 200, far: 4200,
    });
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 1.5;
    keyLight.shadow.radius = 4;
    fillLight = new THREE.DirectionalLight(0xdfe8ff, 1);
    rimLight = new THREE.DirectionalLight(0xfff1e0, 1);
    // A warm kicker from below and behind, opposite the rim, edges the
    // undersides the way a poster retoucher would.
    kickLight = new THREE.DirectionalLight(0xffb057, 1);
    scene.add(root, board, keyLight, keyLight.target, fillLight, rimLight, kickLight);
    pmrem = new THREE.PMREMGenerator(renderer);
    depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  }

  function environment(name) {
    if (envs.has(name)) return envs.get(name);
    let s;
    if (name === "studio") s = new THREE.RoomEnvironment();
    else {
      const [top, mid, ground, low, panels] = envSpecs[name] || envSpecs.softbox;
      s = new THREE.Scene();
      s.add(new THREE.Mesh(
        new THREE.SphereGeometry(60, 48, 24),
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          uniforms: Object.fromEntries(
            Object.entries({ top, mid, ground, low }).map(([k, v]) => [k, { value: new THREE.Vector3(...v) }]),
          ),
          vertexShader:
            "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader:
            "uniform vec3 top, mid, ground, low; varying vec3 d; void main(){ float y = normalize(d).y;" +
            " gl_FragColor = vec4(y > 0.0 ? mix(mid, top, pow(y, 0.55)) : mix(ground, low, pow(-y, 0.45)), 1.0); }",
        }),
      ));
      for (const [x, y, z, w, h, r, g, b] of panels) {
        const p = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide }),
        );
        p.position.set(x, y, z);
        p.lookAt(0, 0, 0);
        s.add(p);
      }
    }
    const texture = pmrem.fromScene(s, 0.03).texture;
    envs.set(name, texture);
    return texture;
  }

  function geometry(solid) {
    if (solid.geometry) return solid.geometry;
    const b = sculpt.buffers(solid),
      g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(b.position, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(b.normal, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(b.uv, 2));
    g.setAttribute("tone", new THREE.BufferAttribute(b.tone, 2));
    for (const group of b.groups) g.addGroup(group.start, group.count, group.role);
    forget.register(solid, g);
    return (solid.geometry = g);
  }

  function tiled(canvas, srgb) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  // Bake a procedural grain into tiling maps: albedo, height and, for lava,
  // the glow in its cracks.
  function grain(kind, amount) {
    const level = Math.max(1, Math.round(amount / 10)) / 10,
      key = kind + level;
    if (grains.has(key)) return grains.get(key);
    const n = 256,
      draw = () => canvasOf(n, n).getContext("2d"),
      out = {};
    if (kind === "facets") {
      // Random flat-shaded triangles read as cut stone.
      const c = draw(), cells = 7, step = n / cells, rand = (i, j, k) => hash2(i * 7.3 + k, j * 3.1 - k);
      const at = (i, j) => [
        (i + (i % cells ? 0.15 + 0.7 * rand(i % cells, j % cells, 1) : 0)) * step,
        (j + (j % cells ? 0.15 + 0.7 * rand(i % cells, j % cells, 2) : 0)) * step,
      ];
      const tri = (pts, seed) => {
        const tilt = 0.5 * level, a = seed * TAU, r = 0.45 + 0.55 * hash2(seed * 91, 5);
        c.fillStyle = "rgb(" + [Math.cos(a) * r * tilt, Math.sin(a) * r * tilt, 1]
          .map((v, i) => Math.round((i < 2 ? v * 0.5 + 0.5 : 1) * 255)).join(",") + ")";
        c.strokeStyle = c.fillStyle;
        c.beginPath();
        pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
        c.closePath();
        c.fill();
        c.stroke();
      };
      for (let j = 0; j < cells; j++)
        for (let i = 0; i < cells; i++) {
          const p = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
            flip = rand(i, j, 3) > 0.5;
          tri(flip ? [p[0], p[1], p[2]] : [p[0], p[1], p[3]], rand(i, j, 4));
          tri(flip ? [p[0], p[2], p[3]] : [p[1], p[2], p[3]], rand(i, j, 5));
        }
      out.normal = tiled(c.canvas);
    } else {
      const map = draw(), bump = draw(), glow = draw(),
        mi = map.createImageData(n, n), bi = bump.createImageData(n, n), gi = glow.createImageData(n, n),
        px = [0, 0, 0];
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const i = (y * n + x) * 4;
          px[0] = px[1] = px[2] = 205;
          applyTexture(kind, (x / n) * 7, (y / n) * 7, level, px);
          const lum = 0.3 * px[0] + 0.6 * px[1] + 0.1 * px[2],
            heat = clamp((px[0] - px[2] - 70) / 110);
          for (let k = 0; k < 3; k++) {
            mi.data[i + k] = clamp(px[k] * 1.24, 0, 255);
            bi.data[i + k] = lum;
            gi.data[i + k] = px[k] * heat;
          }
          mi.data[i + 3] = bi.data[i + 3] = gi.data[i + 3] = 255;
        }
      map.putImageData(mi, 0, 0);
      bump.putImageData(bi, 0, 0);
      out.map = tiled(map.canvas, true);
      out.bump = tiled(bump.canvas);
      if (kind === "lava") {
        glow.putImageData(gi, 0, 0);
        out.glow = tiled(glow.canvas, true);
      }
    }
    if (grains.size >= 24) {
      const [old, maps] = grains.entries().next().value;
      Object.values(maps).forEach((t) => t.dispose());
      grains.delete(old);
    }
    grains.set(key, out);
    return out;
  }
  // Film thickness that drifts across a surface, so iridescent foils show
  // bands of colour on flat faces instead of a single hue.
  function sweep() {
    if (sweepMap) return sweepMap;
    const n = 128, c = canvasOf(n, n).getContext("2d"), im = c.createImageData(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = x / n, v = y / n,
          t = 0.5 + 0.3 * Math.sin(TAU * (u + v)) + 0.2 * Math.sin(TAU * (2 * u - v) + 1.3);
        im.data.set([0, t * 255, 0, 255], (y * n + x) * 4);
      }
    c.putImageData(im, 0, 0);
    sweepMap = new THREE.CanvasTexture(c.canvas);
    sweepMap.wrapS = sweepMap.wrapT = THREE.RepeatWrapping;
    sweepMap.repeat.set(0.45, 0.45);
    return sweepMap;
  }
  function matcap(preset, m) {
    const { pixels, n } = captureMap(preset, matPalette(m), m.sphere)[0],
      data = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const s = (j * n + i) * 3, d = ((n - 1 - j) * n + i) * 4;
        data[d] = pixels[s];
        data[d + 1] = pixels[s + 1];
        data[d + 2] = pixels[s + 2];
        data[d + 3] = 255;
      }
    const t = new THREE.DataTexture(data, n, n);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  // A custom look is written in GLSL as the body of
  //   void look(inout vec3 col, inout vec3 glow, vec2 p, float facing, vec3 pos)
  // col is the surface colour (linear RGB), glow is light the surface gives
  // off, p runs -1..1 across the line (x left to right, y foot to top),
  // facing is 1 on faces and 0 on walls, pos is the point in type units.
  const lookHelpers = [
    "float hash( vec2 v ) { return fract( sin( dot( v, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }",
    "float noise( vec2 v ) { vec2 i = floor( v ), f = fract( v ); f = f * f * ( 3.0 - 2.0 * f );" +
      " return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0 ) ), f.x ), f.y ); }",
    "float fbm( vec2 v ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 5; i ++ ) { s += a * noise( v ); v *= 2.03; a *= 0.5; } return s; }",
  ].join("\n");
  const lookFn = (code) =>
    lookHelpers + "\nvoid look( inout vec3 col, inout vec3 glow, vec2 p, float facing, vec3 pos ) {\n" + code + "\n}\n";
  const lookErrors = new Map();
  // Compile the snippet on its own first: a mistake then comes back as a
  // message with the agent's own line numbers, and the surface renders
  // without the look instead of vanishing.
  function checkLook(code) {
    if (lookErrors.has(code)) return lookErrors.get(code);
    init();
    const g = renderer.getContext(), sh = g.createShader(g.FRAGMENT_SHADER),
      head = "#version 300 es\nprecision highp float;\nout vec4 tfOut;\n" + lookHelpers +
        "\nvoid look( inout vec3 col, inout vec3 glow, vec2 p, float facing, vec3 pos ) {\n",
      lines = head.split("\n").length - 1;
    g.shaderSource(sh, head + code +
      "\n}\nvoid main() { vec3 c = vec3( 1.0 ), g = vec3( 0.0 ); look( c, g, vec2( 0.0 ), 1.0, vec3( 0.0 ) ); tfOut = vec4( c + g, 1.0 ); }");
    g.compileShader(sh);
    const error = g.getShaderParameter(sh, g.COMPILE_STATUS) ? "" :
      (g.getShaderInfoLog(sh) || "GLSL did not compile").replace(/\0/g, "").trim()
        .replace(/ERROR: 0:(\d+)/g, (_, n) => "line " + (n - lines));
    g.deleteShader(sh);
    if (lookErrors.size > 200) lookErrors.clear();
    lookErrors.set(code, error);
    return error;
  }
  function material(m) {
    const key = JSON.stringify([m.id, m.color, m.metal, m.rough, m.texture, m.grain, m.fade, m.ramp, m.rampAngle, m.look, m.sphere?.slice(-48)]);
    let made = materials.get(key);
    if (made) {
      materials.delete(key);
      materials.set(key, made);
      return made;
    }
    // A look overrides what the preset decides: coat, foil, glass, glow.
    const look = (!bymat[m.id].finish && m.look) || {},
      p = { ...bymat[m.id], ...Object.fromEntries(["coat", "irid", "glass", "emit"].filter((k) => k in look).map((k) => [k, look[k]])) },
      code = look.glsl && !checkLook(look.glsl) ? look.glsl : "",
      tex = m.texture !== "none" && m.grain ? grain(m.texture, m.grain) : null,
      relief = (1.6 * m.grain) / 100;
    if (p.finish) {
      made = new THREE.MeshMatcapMaterial({ matcap: matcap(p, m), toneMapped: false });
      made.userData.own = made.matcap;
    } else {
      made = new THREE.MeshPhysicalMaterial({
        color: m.color,
        metalness: m.metal / 100,
        roughness: Math.max(0.03, m.rough / 100),
        clearcoat: p.coat,
        clearcoatRoughness: 0.07,
        iridescence: p.irid,
        iridescenceIOR: 1.9,
        iridescenceThicknessMinimum: 140,
        iridescenceThicknessMaximum: 760,
        emissive: p.emit ? look.emitColor || m.color : "#000000",
        emissiveIntensity: p.emit,
      });
      if (look.sheen) {
        made.sheen = look.sheen;
        made.sheenRoughness = 0.5;
        made.sheenColor.set(look.sheenColor || "#ffffff");
      }
      if ("reflect" in look) made.envMapIntensity = look.reflect;
      if (p.irid) made.iridescenceThicknessMap = sweep();
      if (p.glass) {
        made.transparent = true;
        made.opacity = Math.max(0.04, 1 - p.glass * 0.72);
        if (!("coat" in look)) made.clearcoat = 1;
        if (!("reflect" in look)) made.envMapIntensity = 1.8;
      }
      if (tex?.glow) {
        made.emissiveMap = tex.glow;
        made.emissive.set("#ffffff");
        made.emissiveIntensity = 1.5;
      }
    }
    if (tex?.map) made.map = tex.map;
    if (tex?.bump) {
      made.bumpMap = tex.bump;
      made.bumpScale = relief;
    }
    if (tex?.normal) {
      made.normalMap = tex.normal;
      made.normalScale = new THREE.Vector2(1, 1);
    }
    // Faces are flat, so a mirror would show one patch of the room. Leaning
    // the normals outward from the view axis sweeps the reflection across.
    // Programs are shared by source, and each look has its own.
    made.customProgramCacheKey = () => code;
    made.onBeforeCompile = (shader) => {
      shader.uniforms.dome = dome;
      shader.uniforms.grade = grade;
      shader.uniforms.gloss = gloss;
      // The painted gloss belongs on polished finishes; on matte ones it
      // would read as a stripe.
      shader.uniforms.glossy = { value: p.finish ? 1 : 1 - smooth(45, 62, m.rough) };
      shader.uniforms.tube = { value: p.emit && !tex?.glow ? 1 : 0 };
      // A gradient runs from the material colour at the top of the
      // lettering to the fade colour at its foot.
      const fades = !p.finish && !!m.fade;
      shader.uniforms.fade = { value: new THREE.Color(fades ? m.fade : "#000000") };
      shader.uniforms.fadeOn = { value: fades ? 1 : 0 };
      // A ramp is a run of evenly spaced colours across the lettering, at
      // any angle: 0 runs top to foot, 90 left to right.
      const ramp = (!p.finish && m.ramp) || [], turn = rad(m.rampAngle || 0);
      shader.uniforms.ramp = { value: Array.from({ length: 6 }, (_, i) => new THREE.Color(ramp[Math.min(i, ramp.length - 1)] || "#000000")) };
      shader.uniforms.rampN = { value: ramp.length };
      shader.uniforms.rampDir = { value: new THREE.Vector2(Math.sin(turn), -Math.cos(turn)) };
      // Poster shading: every surface runs lighter at the top of the
      // lettering and richer at its foot, whatever the light is doing.
      shader.fragmentShader =
        "uniform float grade;\nuniform float gloss;\nuniform float glossy;\nuniform float tube;\nuniform vec3 fade;\nuniform float fadeOn;\nuniform vec3 ramp[ 6 ];\nuniform float rampN;\nuniform vec2 rampDir;\nvarying vec2 vTone;\nvarying float vFacing;\nvarying vec3 vObj;\n" +
        (code ? lookFn(code) : "") +
        shader.fragmentShader.replace("void main() {", "vec3 lookGlow = vec3( 0.0 );\nfloat lookDense = 0.0;\nvoid main() {").replace(
          // On glass a look paints with density: what it darkens blocks the
          // view behind and what it lights shows at full strength.
          "#include <premultiplied_alpha_fragment>",
          (code
            ? "#ifndef OPAQUE\ngl_FragColor.rgb *= pow( 1.0 - lookDense, 4.0 );\n" +
              "gl_FragColor.a = clamp( gl_FragColor.a + lookDense + dot( lookGlow, vec3( 0.4 ) ), 0.0, 1.0 );\n#endif\n"
            : "") +
            "#include <premultiplied_alpha_fragment>",
        ).replace(
          // A lit tube is white-hot along its face and runs to its pure
          // colour at the bevel and down the sides, where the room's light
          // can still model it. A flat glow would hide the whole form.
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n" +
            "float tubeFace = smoothstep( 0.35, 0.95, vFacing );\n" +
            "float tubeTop = smoothstep( -0.9, 0.9, vTone.y );\n" +
            "totalEmissiveRadiance = mix( totalEmissiveRadiance, totalEmissiveRadiance * mix( 0.22, 1.0, tubeFace ) * mix( 0.6, 1.0, tubeTop )" +
            " + vec3( 0.75 ) * tubeFace * tubeTop * tubeTop, tube );\n" +
            "totalEmissiveRadiance += lookGlow;",
        ).replace(
          "#include <color_fragment>",
          "#include <color_fragment>\n" +
            "diffuseColor.rgb = mix( diffuseColor.rgb, fade, fadeOn * ( 1.0 - smoothstep( -0.8, 0.8, vTone.y ) ) );\n" +
            "if ( rampN > 1.5 ) {\n" +
            "  float rampAt = clamp( dot( vTone, rampDir ) * 0.55 + 0.5, 0.0, 1.0 ) * ( rampN - 1.0 );\n" +
            "  int rampI = int( min( floor( rampAt ), rampN - 2.0 ) );\n" +
            "  vec3 rampCol = mix( ramp[ rampI ], ramp[ rampI + 1 ], smoothstep( 0.0, 1.0, rampAt - float( rampI ) ) );\n" +
            "  diffuseColor.rgb = diffuseColor.rgb / max( diffuse, vec3( 0.004 ) ) * rampCol;\n" +
            "}\n" +
            (code
              ? "float lookWas = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) );\n" +
                "look( diffuseColor.rgb, lookGlow, vTone, vFacing, vObj );\n" +
                "lookDense = clamp( 1.0 - max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) / max( lookWas, 0.004 ), 0.0, 1.0 );\n"
              : "") +
            "diffuseColor.rgb *= 1.0 + grade * ( vTone.y > 0.0 ? 0.28 : 0.58 ) * vTone.y;\n" +
            // Gloss: a crisp arched horizon across the word, lit above and
            // deeper below, and one soft diagonal streak of shine.
            "float glossFace = gloss * glossy * smoothstep( 0.55, 0.9, vFacing );\n" +
            "float glossLit = smoothstep( -0.02, 0.02, vTone.y + 0.3 * vTone.x * vTone.x - 0.16 );\n" +
            // Below the horizon the colour deepens along its own hue (gold
            // toward amber, cyan toward blue) instead of greying to mud.
            "vec3 glossDeep = pow( diffuseColor.rgb, vec3( 1.55 ) ) * 0.9;\n" +
            "diffuseColor.rgb = mix( diffuseColor.rgb * ( 1.0 + glossFace * glossLit * 0.42 ), glossDeep, glossFace * ( 1.0 - glossLit ) * 0.8 );\n" +
            "float glossStreak = ( vTone.x * 0.6 + vTone.y * 0.3 + 0.28 ) / 0.07;\n" +
            "diffuseColor.rgb += glossFace * 0.3 * exp( - glossStreak * glossStreak );",
        );
      shader.vertexShader =
        "uniform float dome;\nattribute vec2 tone;\nvarying vec2 vTone;\nvarying float vFacing;\nvarying vec3 vObj;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvTone = tone;\nvFacing = normal.z;\nvObj = position;").replace(
          "#include <defaultnormal_vertex>",
          "#include <defaultnormal_vertex>\n" +
            "vec3 domeAt = (modelViewMatrix * vec4(position, 1.0)).xyz;\n" +
            "transformedNormal = normalize(transformedNormal + dome * max(transformedNormal.z, 0.0) * vec3(domeAt.xy, 0.0));",
        );
    };
    if (materials.size >= 90) {
      const [old, gone] = materials.entries().next().value;
      gone.userData.own?.dispose();
      gone.dispose();
      materials.delete(old);
    }
    materials.set(key, made);
    return made;
  }
  function slots(l) {
    const list = [];
    l.stack.forEach((s, k) => {
      list[k * 3] = material(s.front);
      list[k * 3 + 1] = material(s.bevelMat || s.front);
      list[k * 3 + 2] = material(s.side || s.front);
    });
    return list;
  }
  // Studs are small parts set along the outline: marquee bulbs, rivets and
  // stitches. They sit on the lettering face, a fixed distance in from its
  // edge, or along the middle of the strokes when the inset is 0.
  const studKinds = { bulb: "Light bulbs", rivet: "Rivets", stitch: "Stitching" };
  let studShapes;
  function studPoints(shape, st) {
    const u = sculpt.unit, size = shape.size / 224, gap = Math.max(2, st.gap) * size * u,
      area = (rings) => rings.reduce((sum, r) => sum + r.reduce((a, p, i) => {
        const q = r[(i + 1) % r.length];
        return a + (p.X / u) * (q.Y / u) - (q.X / u) * (p.Y / u);
      }, 0), 0) / 2;
    let rings;
    if (st.inset > 0) rings = sculpt.carve(shape, { offset: -st.inset });
    else {
      // The middle of the strokes: inset until little of the letter is left.
      const whole = Math.abs(area(sculpt.carve(shape, { offset: 0 }))) || 1;
      let lo = 0, hi = shape.faceHeight * 0.5 / size;
      for (let i = 0; i < 7; i++) {
        const mid = Math.round((lo + hi) * 5) / 10;
        if (Math.abs(area(sculpt.carve(shape, { offset: -mid }))) > whole * 0.16) lo = mid;
        else hi = mid;
      }
      rings = sculpt.carve(shape, { offset: -lo });
    }
    const out = [], keep = (gap * 0.62) ** 2;
    for (const r of [...rings].sort((a, b) => b.length - a.length)) {
      const lens = r.map((p, i) => Math.hypot(r[(i + 1) % r.length].X - p.X, r[(i + 1) % r.length].Y - p.Y)),
        total = lens.reduce((a, b) => a + b, 0),
        n = Math.max(1, Math.round(total / gap)), step = total / n;
      let seg = 0, walked = 0;
      for (let k = 0; k < n && out.length < 900; k++) {
        const want = (k + 0.5) * step;
        while (seg < r.length - 1 && walked + lens[seg] < want) walked += lens[seg++];
        const a = r[seg], b = r[(seg + 1) % r.length], t = lens[seg] ? (want - walked) / lens[seg] : 0,
          x = a.X + (b.X - a.X) * t, y = a.Y + (b.Y - a.Y) * t;
        if (out.some((o) => (o.X - x) ** 2 + (o.Y - y) ** 2 < keep)) continue;
        out.push({ X: x, Y: y, turn: Math.atan2(-(b.Y - a.Y), b.X - a.X) });
      }
    }
    return out.map((o) => [o.X / u, -o.Y / u, o.turn]);
  }
  function studs(layer, mesh) {
    const st = layer.studs, shape = mesh.shape, size = shape.size / 224,
      face = sculpt.faceIndex(layer),
      z = -layer.stack.slice(0, face).reduce((sum, s) => sum + s.depth, 0),
      key = JSON.stringify([layer.id, st.kind, st.inset, st.gap, st.size, z]);
    studShapes ??= {
      bulb: new THREE.SphereGeometry(0.5, 20, 14).scale(1, 1, 0.82),
      rivet: new THREE.SphereGeometry(0.5, 18, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.7),
      stitch: new THREE.SphereGeometry(0.5, 12, 8),
    };
    shape.studs ??= new Map();
    let made = shape.studs.get(key);
    if (!made) {
      const points = studPoints(shape, st), d = st.size * size,
        m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1),
        scale = st.kind === "stitch" ? new THREE.Vector3(Math.max(d, st.gap * size * 0.6), d * 0.5, d * 0.4) : new THREE.Vector3(d, d, d);
      made = new THREE.InstancedMesh(studShapes[st.kind], null, Math.max(1, points.length));
      made.count = points.length;
      points.forEach(([x, y, turn], i) =>
        made.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z + (st.kind === "bulb" ? d * 0.12 : 0)), q.setFromAxisAngle(up, turn), scale)));
      made.matrixAutoUpdate = false;
      made.frustumCulled = false;
      made.userData.sharedGeometry = made.geometry;
      if (shape.studs.size >= 6) {
        const [old, gone] = shape.studs.entries().next().value;
        gone.dispose();
        shape.studs.delete(old);
      }
      shape.studs.set(key, made);
    }
    const lit = st.kind === "bulb";
    made.material = material(validMat({
      ...matOf(lit ? "neon" : st.kind === "rivet" ? "chrome" : "matte", st.color),
      ...(lit ? {} : { rough: st.kind === "rivet" ? 14 : 70 }),
    }));
    made.castShadow = !lit;
    made.receiveShadow = !lit;
    made.matrix.copy(mesh.world);
    made.matrixWorldNeedsUpdate = true;
    return made;
  }
  function resize(w, h) {
    if (size.w === w && size.h === h) return;
    renderer.setSize(w, h, false);
    size.w = w;
    size.h = h;
  }
  function light(doc) {
    const l = { ...defaultLight, ...doc.light },
      env = { ...defaultEnv, ...doc.env },
      a = rad(l.angle),
      el = rad(l.elevation),
      x = Math.cos(a) * Math.cos(el),
      y = -Math.sin(a) * Math.cos(el);
    keyLight.position.set(x, y, Math.sin(el)).multiplyScalar(2200);
    keyLight.color.set(l.keyColor);
    keyLight.intensity = (l.key / 100) * 2.4;
    // Shadows stay translucent: the room still fills them.
    keyLight.shadow.intensity = (l.shadow / 100) * 0.68;
    fillLight.position.set(-x * 0.8, -y * 0.35, 0.7);
    fillLight.intensity = (l.fill / 100) * 1.1;
    rimLight.position.set(-x, -y, -0.3);
    rimLight.color.set(l.rimColor);
    rimLight.intensity = (l.rim / 100) * 4.4;
    kickLight.position.set(x * 0.6, -Math.abs(y) - 0.6, -0.15);
    kickLight.intensity = (l.rim / 100) * 2.6;
    board.material.opacity = (l.shadow / 100) * 0.5;
    scene.environment = environment(env.preset);
    // The room is authored bright for crisp reflections; scaled here so
    // matte and lacquered faces land in the mid-tones instead of clipping.
    scene.environmentIntensity = (env.level / 100) * 0.55;
    scene.environmentRotation.set(0, rad(env.turn), 0);
    dome.value = (env.dome / 100) * 0.0011;
    grade.value = env.grade / 100;
    gloss.value = env.gloss / 100;
  }
  // A project script models the scene directly with three.js. It runs after
  // the layers are built and before they are drawn, as the body of
  // function (s, THREE), where s is the stage described in AGENT-GUIDE.md.
  const scripts = new Map();
  let scriptError = "";
  function runScript(doc, items, view) {
    scriptError = "";
    if (!doc.script || !scriptAllowed(doc.script)) return;
    const temp = [];
    try {
      let fn = scripts.get(doc.script);
      if (!fn) {
        if (scripts.size > 20) scripts.clear();
        scripts.set(doc.script, (fn = new Function("s", "THREE", doc.script)));
      }
      const layers = {};
      items.forEach(({ layer, mesh }, i) => {
        const object = root.children[i];
        layers[layer.id] = {
          layer, mesh: object, scale: mesh.scale,
          // Slab k uses material slots 3k (front), 3k + 1 (bevel), 3k + 2 (side).
          setMaterial(slab, part, made) {
            if (object.material === object.userData.shared) object.material = object.material.slice();
            object.material[slab * 3 + { front: 0, bevel: 1, side: 2 }[part]] = made;
          },
          // The cached geometry is shared between frames: deform a copy.
          editable() {
            if (object.geometry === object.userData.sharedGeometry) temp.push((object.geometry = object.geometry.clone()));
            return object.geometry;
          },
          // The outline as THREE.Shape objects in type units, y up, centred
          // like the layer, for ExtrudeGeometry, LatheGeometry and the rest.
          shapes() {
            const path = new THREE.ShapePath();
            for (const ring of outlineOf(layer).rings) {
              ring.forEach((q, j) => path[j ? "lineTo" : "moveTo"](q.X / 65536, -q.Y / 65536));
              path.currentPath.closePath();
            }
            return path.toShapes(true);
          },
        };
      });
      fn({
        THREE, doc, layers, root, scene, camera: view.camera, W, H,
        lights: { key: keyLight, fill: fillLight, rim: rimLight, kick: kickLight },
        // An engine material from a project material record, looks included.
        material: (m) => material(validMat({ ...matOf(m.id || "matte"), ...m })),
        // Give custom geometry the `tone` the gradients and looks read.
        tone(g) {
          g.computeBoundingBox();
          const b = g.boundingBox, pos = g.attributes.position, t = new Float32Array(pos.count * 2),
            cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2,
            rx = Math.max(1e-6, (b.max.x - b.min.x) / 2), ry = Math.max(1e-6, (b.max.y - b.min.y) / 2);
          for (let i = 0; i < pos.count; i++) t.set([(pos.getX(i) - cx) / rx, (pos.getY(i) - cy) / ry], i * 2);
          g.setAttribute("tone", new THREE.BufferAttribute(t, 2));
          return g;
        },
        // Artboard pixels (x right, y down) and height above the board to
        // a scene position.
        at: (x, y, z = 0) => new THREE.Vector3(x - W / 2, H / 2 - y, z),
      }, THREE);
    } catch (e) {
      scriptError = String(e?.message || e);
    }
    // Whatever the script made lives for this frame only.
    const cached = new Set(materials.values());
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.sharedGeometry) temp.push(o.geometry);
      for (const m of [].concat(o.material)) if (m && !cached.has(m)) temp.push(m);
    });
    return temp;
  }
  // items: [{ layer, mesh }] from projectLayer. o.shadow and o.art receive
  // the canvas after each pass and must copy it before returning.
  function render(doc, items, o) {
    init();
    const view = viewOf(doc),
      k = Math.min(1, (o.interactive ? 1700 : 4096) / Math.max(o.width, o.height));
    resize(Math.max(2, Math.round(o.width * k)), Math.max(2, Math.round(o.height * k)));
    root.clear();
    for (const { layer, mesh } of items) {
      const m = new THREE.Mesh(geometry(mesh.solid), slots(layer));
      m.matrixAutoUpdate = false;
      m.matrix.copy(mesh.world);
      m.matrixWorldNeedsUpdate = true;
      m.receiveShadow = true;
      m.castShadow = !seeThrough(layer);
      m.userData = { shared: m.material, sharedGeometry: m.geometry };
      root.add(m);
    }
    for (const item of items) if (item.layer.studs) root.add(studs(item.layer, item.mesh));
    light(doc);
    const temp = runScript(doc, items, view);
    keyLight.shadow.mapSize.setScalar(o.interactive ? 1024 : 2048);
    if (keyLight.shadow.map && keyLight.shadow.map.width !== keyLight.shadow.mapSize.x) {
      keyLight.shadow.map.dispose();
      keyLight.shadow.map = null;
    }
    renderer.shadowMap.needsUpdate = true;
    scene.overrideMaterial = null;
    root.visible = true;
    if (o.board) {
      // Lettering only writes depth here, so the board shows its shadow
      // wherever the letters do not cover it.
      renderer.autoClear = false;
      renderer.clear();
      board.visible = false;
      scene.overrideMaterial = depthOnly;
      renderer.render(scene, view.camera);
      scene.overrideMaterial = null;
      root.visible = false;
      board.visible = true;
      renderer.render(scene, view.camera);
      root.visible = true;
      renderer.autoClear = true;
      o.shadow(renderer.domElement);
    }
    board.visible = false;
    if (o.mirror) {
      // The lettering again, turned over about the line it stands on, for
      // a polished floor. Its shadows belong to the upright copy, so the
      // key light does not cast here.
      const box = new THREE.Box3(), part = new THREE.Box3();
      for (const child of root.children) {
        if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
        box.union(part.copy(child.geometry.boundingBox).applyMatrix4(child.matrix));
      }
      const floor = box.min.y;
      root.scale.y = -1;
      root.position.y = 2 * floor;
      keyLight.castShadow = false;
      renderer.render(scene, view.camera);
      keyLight.castShadow = true;
      root.scale.y = 1;
      root.position.y = 0;
      root.updateMatrixWorld(true);
      o.mirror(renderer.domElement, toArtboard(view, 0, floor, 0)[1]);
    }
    renderer.render(scene, view.camera);
    o.art(renderer.domElement);
    if (temp) {
      for (const t of new Set(temp)) t.dispose();
      // Lights and objects a script added outside the layer group go too.
      for (const child of scene.children.slice())
        if (![root, board, keyLight, keyLight.target, fillLight, rimLight, kickLight].includes(child)) scene.remove(child);
    }
  }
  // A lit ball of the material for the library tiles.
  function swatch(m) {
    init();
    if (!ball) {
      ball = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(24, 260 / 164, 1, 50) };
      ball.camera.position.set(0, 0, 9);
      ball.mesh = new THREE.Mesh(new THREE.SphereGeometry(1.45, 64, 40));
      ball.mesh.geometry.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 3));
      const key = new THREE.DirectionalLight(0xffffff, 2.4);
      key.position.set(-3, 4, 5);
      ball.scene.add(ball.mesh, key);
      ball.scene.environment = environment("softbox");
    }
    dome.value = 0;
    grade.value = 0;
    gloss.value = 0;
    resize(260, 164);
    ball.mesh.material = material(m);
    renderer.render(ball.scene, ball.camera);
    return renderer.domElement.toDataURL("image/png");
  }
  return { render, swatch, environments, checkLook, studKinds, get scriptError() { return scriptError; } };
})();
