import type * as THREETypes from "three";

  const TIERS: Record<string, any> = {
    high:   { dpr: 2,   aa: true,  shadows: true,  env: true,  nodes: 85, dust: 220, fps30: false },
    medium: { dpr: 1.5, aa: true,  shadows: false, env: false, nodes: 50, dust: 110, fps30: false },
    low:    { dpr: 1,   aa: false, shadows: false, env: false, nodes: 24, dust: 50,  fps30: true },
    off:    null,
  };
  // Test with ?quality=high | medium | low | off in the address bar
  function perfTier(): string {
    const forced = new URLSearchParams(location.search).get('quality');
    if (forced && forced in TIERS) return forced;
    const nav = navigator as any;
    const mem = nav.deviceMemory ?? 8, cores = nav.hardwareConcurrency || 4;   // Firefox/Safari don't report memory
    const phone = innerWidth < 900 || matchMedia('(pointer: coarse)').matches;
    if (nav.connection?.saveData || mem <= 1) return 'off';
    if (phone || cores <= 2) return 'low';
    if (cores <= 4 || mem <= 4) return 'medium';
    return 'high';
  }
  const idle = (f: () => void) => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(f, { timeout: 1200 }) : setTimeout(f, 150));

  async function initScene() {
    const host = document.getElementById("scene");
    if (!host) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    try {
      const tier = perfTier(); const Q = TIERS[tier];
      if (import.meta.env.DEV) console.info('[hero 3D] quality tier:', tier, '(' + (navigator.hardwareConcurrency || '?') + ' cores, ' + ((navigator as any).deviceMemory ?? '?') + ' GB)');
      if (!Q) { host.classList.add('static'); return; }

      try {
        await document.fonts.ready;
      } catch (e) {}
      const THREE = await import("three");
      const { RoomEnvironment } =
        await import("three/examples/jsm/environments/RoomEnvironment.js");
      const { RoundedBoxGeometry } =
        await import("three/examples/jsm/geometries/RoundedBoxGeometry.js");

      // ---------- canvas helpers ----------
      const cv = (w: number, h: number) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        return c;
      };
      const rr = (
        g: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
      ) => {
        g.beginPath();
        g.moveTo(x + r, y);
        g.arcTo(x + w, y, x + w, y + h, r);
        g.arcTo(x + w, y + h, x, y + h, r);
        g.arcTo(x, y + h, x, y, r);
        g.arcTo(x, y, x + w, y, r);
        g.closePath();
      };
      const grad = (
        g: CanvasRenderingContext2D,
        x0: number,
        y0: number,
        x1: number,
        y1: number,
      ) => {
        const l = g.createLinearGradient(x0, y0, x1, y1);
        l.addColorStop(0, "#ff3d2e");
        l.addColorStop(1, "#ff8a1f");
        return l;
      };
      const tex = (c: HTMLCanvasElement) => {
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
      };

      // ---------- screen textures ----------
      function drawCodeScreen() {
        const c = cv(1024, 600),
          g = c.getContext("2d")!;
        g.fillStyle = "#0c0c10";
        g.fillRect(0, 0, 1024, 600);
        g.fillStyle = "#17171d";
        g.fillRect(0, 0, 1024, 44);
        ["#ff5f57", "#febc2e", "#28c840"].forEach((col, i) => {
          g.fillStyle = col;
          g.beginPath();
          g.arc(28 + i * 26, 22, 7, 0, 7);
          g.fill();
        });
        // code pane
        g.fillStyle = "#111116";
        g.fillRect(0, 44, 520, 556);
        const cols = ["#ff8a1f", "#ff3d2e", "#ececf2", "#6d6d7a", "#ffb066"];
        let seed = 11;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 19; i++) {
          const y = 68 + i * 28;
          g.fillStyle = "#3a3a45";
          rr(g, 22, y, 16, 9, 3);
          g.fill();
          let x = 62 + [0, 0, 30, 30, 60, 30, 0][i % 7];
          const n = 2 + Math.floor(rnd() * 3);
          for (let k = 0; k < n; k++) {
            const w = 36 + rnd() * 110;
            g.fillStyle = cols[Math.floor(rnd() * cols.length)];
            rr(g, x, y, w, 9, 4);
            g.fill();
            x += w + 12;
            if (x > 470) break;
          }
        }
        g.fillStyle = "#ff8a1f";
        g.fillRect(300, 68 + 12 * 28 - 3, 4, 16);
        // UI preview pane
        g.fillStyle = "#1b1b22";
        rr(g, 548, 66, 452, 38, 12);
        g.fill();
        g.fillStyle = grad(g, 560, 70, 600, 100);
        g.beginPath();
        g.arc(574, 85, 9, 0, 7);
        g.fill();
        g.fillStyle = "#4a4a56";
        [700, 770, 840].forEach((x) => {
          rr(g, x, 80, 50, 9, 4);
          g.fill();
        });
        g.fillStyle = grad(g, 548, 124, 1000, 280);
        rr(g, 548, 124, 452, 150, 18);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.95)";
        rr(g, 574, 152, 210, 18, 8);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.6)";
        rr(g, 574, 184, 290, 10, 5);
        g.fill();
        rr(g, 574, 204, 240, 10, 5);
        g.fill();
        g.fillStyle = "#140a05";
        rr(g, 574, 230, 100, 26, 13);
        g.fill();
        for (let i = 0; i < 3; i++) {
          g.fillStyle = "#1b1b22";
          rr(g, 548 + i * 154, 292, 144, 120, 14);
          g.fill();
          g.fillStyle = grad(g, 560 + i * 154, 304, 600 + i * 154, 344);
          rr(g, 562 + i * 154, 306, 36, 36, 10);
          g.fill();
          g.fillStyle = "#5a5a66";
          rr(g, 562 + i * 154, 358, 100, 8, 4);
          g.fill();
          rr(g, 562 + i * 154, 376, 70, 8, 4);
          g.fill();
        }
        [60, 95, 70, 120, 85, 140, 105, 130].forEach((h, i) => {
          g.fillStyle = grad(g, 0, 560 - h, 0, 560);
          rr(g, 560 + i * 54, 560 - h, 34, h, 6);
          g.fill();
        });
        return c;
      }

      function drawDesignScreen() {
        const c = cv(1024, 640);
        const g = c.getContext("2d");
        if (!g) return c;
        g.fillStyle = "#0f0f13";
        g.fillRect(0, 0, 1024, 640);
        g.fillStyle = "#17171d";
        g.fillRect(0, 0, 76, 640);
        g.fillRect(790, 0, 234, 640);
        for (let i = 0; i < 7; i++) {
          g.fillStyle = i === 1 ? grad(g, 20, 0, 56, 0) : "#34343e";
          rr(g, 20, 40 + i * 62, 36, 36, 10);
          g.fill();
        }
        g.fillStyle = "#1c1c23";
        g.fillRect(76, 0, 714, 640);
        // artboard
        g.fillStyle = "#f4f0ec";
        rr(g, 190, 80, 440, 480, 18);
        g.fill();
        g.fillStyle = grad(g, 230, 120, 470, 360);
        g.beginPath();
        g.arc(400, 250, 100, 0, 7);
        g.fill();
        g.fillStyle = "#17171d";
        rr(g, 230, 400, 250, 26, 10);
        g.fill();
        g.fillStyle = "#9a9aa6";
        rr(g, 230, 444, 340, 12, 6);
        g.fill();
        rr(g, 230, 468, 280, 12, 6);
        g.fill();
        // bezier + handles
        g.strokeStyle = "#2d7bff";
        g.lineWidth = 5;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(230, 330);
        g.bezierCurveTo(330, 90, 450, 560, 590, 200);
        g.stroke();
        g.lineWidth = 2;
        g.strokeStyle = "#2d7bff";
        g.beginPath();
        g.moveTo(230, 330);
        g.lineTo(330, 90);
        g.moveTo(590, 200);
        g.lineTo(450, 560);
        g.stroke();
        g.fillStyle = "#fff";
        g.strokeStyle = "#2d7bff";
        g.lineWidth = 3;
        [
          [230, 330],
          [590, 200],
        ].forEach(([x, y]) => {
          g.fillRect(x - 9, y - 9, 18, 18);
          g.strokeRect(x - 9, y - 9, 18, 18);
        });
        [
          [330, 90],
          [450, 560],
        ].forEach(([x, y]) => {
          g.beginPath();
          g.arc(x, y, 8, 0, 7);
          g.fill();
          g.stroke();
        });
        // layers panel
        for (let i = 0; i < 9; i++) {
          g.fillStyle = i === 2 ? "#2a2a33" : "#1f1f26";
          rr(g, 806, 44 + i * 56, 202, 44, 10);
          g.fill();
          g.fillStyle = i === 2 ? grad(g, 818, 0, 850, 0) : "#4a4a56";
          rr(g, 820, 56 + i * 56, 24, 20, 6);
          g.fill();
          g.fillStyle = "#6a6a76";
          rr(g, 858, 62 + i * 56, 100 - (i % 3) * 20, 8, 4);
          g.fill();
        }
        return c;
      }

      function drawKeyboard() {
        const c = cv(512, 300),
          g = c.getContext("2d");

        if (!g) return c;
        g.fillStyle = "#1b1b21";
        g.fillRect(0, 0, 512, 300);
        for (let r = 0; r < 5; r++)
          for (let k = 0; k < 14; k++) {
            g.fillStyle = r === 0 ? "#25252d" : "#2f2f38";
            rr(g, 10 + k * 35.5, 12 + r * 34, 31, 28, 5);
            g.fill();
          }
        g.fillStyle = "#24242c";
        rr(g, 176, 192, 160, 96, 12);
        g.fill();
        g.strokeStyle = "#3a3a44";
        g.lineWidth = 2;
        rr(g, 176, 192, 160, 96, 12);
        g.stroke();
        return c;
      }

      function drawPhone() {
        const c = cv(256, 512),
          g = c.getContext("2d");

        if (!g) return c;
        g.fillStyle = "#0e0e12";
        g.fillRect(0, 0, 256, 512);
        g.fillStyle = grad(g, 16, 28, 240, 190);
        rr(g, 16, 28, 224, 150, 20);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.95)";
        rr(g, 34, 56, 110, 14, 7);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.6)";
        rr(g, 34, 84, 150, 9, 4);
        g.fill();
        for (let i = 0; i < 3; i++) {
          g.fillStyle = "#1b1b22";
          rr(g, 16, 200 + i * 86, 224, 74, 16);
          g.fill();
          g.fillStyle = grad(g, 28, 212 + i * 86, 72, 256 + i * 86);
          rr(g, 28, 212 + i * 86, 44, 44, 12);
          g.fill();
          g.fillStyle = "#6a6a76";
          rr(g, 86, 220 + i * 86, 110, 9, 4);
          g.fill();
          rr(g, 86, 240 + i * 86, 76, 9, 4);
          g.fill();
        }
        return c;
      }

      function drawGrid() {
        const c = cv(512, 416),
          g = c.getContext("2d");

        if (!g) return c;
        g.strokeStyle = "rgba(255,138,31,0.16)";
        g.lineWidth = 1;
        for (let x = 0; x <= 512; x += 32) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, 416);
          g.stroke();
        }
        for (let y = 0; y <= 416; y += 32) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(512, y);
          g.stroke();
        }
        return c;
      }

      // ---------- renderer, scene, camera ----------
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.dpr));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = Q.shadows;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      if (Q.env) scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.6;

      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);

      const root = new THREE.Group();
      const rig = new THREE.Group(); // mouse parallax
      const bob = new THREE.Group(); // floating
      root.add(rig);
      rig.add(bob);
      scene.add(root);

      // ---------- helpers ----------
      const TOP = 0.175;
      const mesh = (
        geo: THREETypes.BufferGeometry,
        mat: THREETypes.Material,
        x = 0,
        y = 0,
        z = 0,
      ) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        return m;
      };
      const rbox = (w: number, h: number, d: number, r = 0.05) =>
        new RoundedBoxGeometry(w, h, d, 3, r);

      const M = {
        plat: new THREE.MeshStandardMaterial({
          color: 0x2a2a33,
          metalness: 0.4,
          roughness: 0.5,
        }),
        body: new THREE.MeshStandardMaterial({
          color: 0x2c2c36,
          metalness: 0.55,
          roughness: 0.4,
        }),
        dark: new THREE.MeshStandardMaterial({
          color: 0x17171c,
          metalness: 0.7,
          roughness: 0.35,
        }),
        cream: new THREE.MeshStandardMaterial({
          color: 0xf0e4dc,
          metalness: 0,
          roughness: 0.55,
        }),
        accent: new THREE.MeshStandardMaterial({
          color: 0xff6a2a,
          emissive: 0xff4a1a,
          emissiveIntensity: 1.3,
          roughness: 0.4,
        }),
      };

      // glow sprite texture
      const gc = cv(128, 128),
        gx = gc.getContext("2d");

      if (!gx) return gc;
      const gr = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      gx.fillStyle = gr;
      gx.fillRect(0, 0, 128, 128);
      const glowTex = new THREE.CanvasTexture(gc);
      const glow = (color: number, size: number, opacity: number) => {
        const s = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTex,
            color,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity,
            depthWrite: false,
          }),
        );
        s.scale.set(size, size, 1);
        return s;
      };

      // ---------- platform ----------
      bob.add(mesh(rbox(7, 0.35, 5.6, 0.12), M.plat));
      bob.add(
        mesh(
          rbox(6.7, 0.06, 5.3, 0.02),
          new THREE.MeshBasicMaterial({ color: 0xff6a2a }),
          0,
          -0.2,
          0,
        ),
      );
      const under = glow(0xff4a1a, 12, 0.5);
      under.position.y = -0.9;
      bob.add(under);
      const gridPlane = mesh(
        new THREE.PlaneGeometry(6.6, 5.2),
        new THREE.MeshBasicMaterial({
          map: tex(drawGrid()),
          transparent: true,
          toneMapped: false,
          depthWrite: false,
        }),
        0,
        TOP + 0.002,
        0,
      );
      gridPlane.rotation.x = -Math.PI / 2;
      bob.add(gridPlane);

      const screenMat = (c: HTMLCanvasElement) =>
        new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false });

      // ---------- monitor (frontend + UI/UX) ----------
      const monitor = new THREE.Group();
      monitor.position.set(-0.6, TOP, -1.75);
      monitor.rotation.y = 0.5;
      monitor.add(mesh(rbox(1.1, 0.06, 0.6, 0.03), M.body, 0, 0.03, 0));
      monitor.add(mesh(rbox(0.2, 0.6, 0.12, 0.04), M.body, 0, 0.33, -0.05));
      monitor.add(mesh(rbox(3.2, 1.95, 0.1, 0.07), M.dark, 0, 1.475, 0));
      monitor.add(
        mesh(
          new THREE.PlaneGeometry(3.0, 1.76),
          screenMat(drawCodeScreen()),
          0,
          1.475,
          0.052,
        ),
      );
      bob.add(monitor);

      // ---------- laptop (design) ----------
      const laptop = new THREE.Group();
      laptop.position.set(0.3, TOP, 0.5);
      laptop.rotation.y = 0.45;
      laptop.add(mesh(rbox(2.1, 0.07, 1.4, 0.035), M.body, 0, 0.035, 0));
      const kb = mesh(
        new THREE.PlaneGeometry(1.9, 1.11),
        new THREE.MeshBasicMaterial({
          map: tex(drawKeyboard()),
          toneMapped: false,
        }),
        0,
        0.0715,
        0.02,
      );
      kb.rotation.x = -Math.PI / 2;
      laptop.add(kb);
      const lid = new THREE.Group();
      lid.position.set(0, 0.07, -0.7);
      lid.rotation.x = -0.32;
      lid.add(mesh(rbox(2.1, 1.3, 0.05, 0.03), M.body, 0, 0.65, 0));
      lid.add(
        mesh(
          new THREE.PlaneGeometry(1.96, 1.22),
          screenMat(drawDesignScreen()),
          0,
          0.65,
          0.0265,
        ),
      );
      laptop.add(lid);
      bob.add(laptop);

      // ---------- server stack (backend) ----------
      const tower = new THREE.Group();
      tower.position.set(-2.5, TOP, 0.4);
      tower.rotation.y = 0.6;
      const ventMat = new THREE.MeshBasicMaterial({ color: 0x050506 });
      const leds: Array<{
        m: THREETypes.MeshBasicMaterial;
        sp: number;
        ph: number;
      }> = [];
      for (let i = 0; i < 4; i++) {
        const y = 0.18 + i * 0.42;
        const col = new THREE.Color(0xff3d2e).lerp(
          new THREE.Color(0xff8a1f),
          i / 3,
        );
        tower.add(mesh(rbox(1.05, 0.36, 0.95, 0.06), M.body, 0, y, 0));
        tower.add(
          mesh(
            new THREE.BoxGeometry(0.9, 0.03, 0.02),
            new THREE.MeshBasicMaterial({ color: col }),
            0,
            y + 0.1,
            0.48,
          ),
        );
        for (let v = 0; v < 6; v++)
          tower.add(
            mesh(
              new THREE.BoxGeometry(0.025, 0.12, 0.01),
              ventMat,
              -0.4 + v * 0.07,
              y - 0.05,
              0.477,
            ),
          );
        for (let k = 0; k < 3; k++) {
          const m = new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
          });
          tower.add(
            mesh(
              new THREE.SphereGeometry(0.028, 12, 12),
              m,
              0.12 + k * 0.12,
              y - 0.04,
              0.48,
            ),
          );
          leds.push({
            m,
            ph: Math.random() * 6.28,
            sp: 1.5 + Math.random() * 2.5,
          });
        }
      }
      bob.add(tower);

      // ---------- database discs (backend) ----------
      const db = new THREE.Group();
      db.position.set(-2.6, TOP, 2.0);
      for (let i = 0; i < 3; i++) {
        const y = 0.12 + i * 0.28;
        db.add(
          mesh(
            new THREE.CylinderGeometry(0.55, 0.55, 0.22, 40),
            M.body,
            0,
            y,
            0,
          ),
        );
        const ring = mesh(
          new THREE.TorusGeometry(0.556, 0.018, 8, 64),
          M.accent,
          0,
          y,
          0,
        );
        ring.rotation.x = Math.PI / 2;
        db.add(ring);
      }
      bob.add(db);

      // ---------- headphones on a stand (media) ----------
      const hpPos = new THREE.Vector3(2.4, TOP, -1.4);
      const stand = new THREE.Group();
      stand.position.copy(hpPos);
      stand.add(
        mesh(
          new THREE.CylinderGeometry(0.38, 0.38, 0.06, 32),
          M.dark,
          0,
          0.03,
          0,
        ),
      );
      stand.add(
        mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 1.47, 16),
          M.dark,
          0,
          0.735,
          0,
        ),
      );
      const hp = new THREE.Group();
      hp.position.y = 0.95;
      hp.rotation.y = 0.7;
      hp.add(
        mesh(new THREE.TorusGeometry(0.52, 0.06, 12, 48, Math.PI), M.dark),
      );
      [-1, 1].forEach((sx) => {
        const cup = mesh(
          new THREE.CylinderGeometry(0.3, 0.3, 0.24, 36),
          M.body,
          sx * 0.56,
          -0.08,
          0,
        );
        cup.rotation.z = Math.PI / 2;
        hp.add(cup);
        const pad = mesh(
          new THREE.CylinderGeometry(0.26, 0.26, 0.07, 36),
          M.cream,
          sx * 0.43,
          -0.08,
          0,
        );
        pad.rotation.z = Math.PI / 2;
        hp.add(pad);
        const ring = mesh(
          new THREE.TorusGeometry(0.3, 0.02, 8, 40),
          M.accent,
          sx * 0.69,
          -0.08,
          0,
        );
        ring.rotation.y = Math.PI / 2;
        hp.add(ring);
      });
      stand.add(hp);
      bob.add(stand);

      // ---------- phone (mobile UI) ----------
      const phone = new THREE.Group();
      phone.position.set(-0.7, TOP, 2.1);
      phone.rotation.y = 0.35;
      phone.add(mesh(rbox(0.62, 0.06, 1.2, 0.06), M.dark, 0, 0.03, 0));
      const pscreen = mesh(
        new THREE.PlaneGeometry(0.54, 1.12),
        screenMat(drawPhone()),
        0,
        0.062,
        0,
      );
      pscreen.rotation.x = -Math.PI / 2;
      phone.add(pscreen);
      bob.add(phone);

      // ---------- record button (video) ----------
      const puckMat = new THREE.MeshStandardMaterial({
        color: 0xff3d2e,
        emissive: 0xff2a1a,
        emissiveIntensity: 1.5,
        roughness: 0.3,
      });
      const puck = new THREE.Group();
      puck.position.set(1.5, TOP, 2.15);
      puck.add(
        mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.2, 40), M.dark, 0, 0.1, 0),
      );
      const pring = mesh(
        new THREE.TorusGeometry(0.34, 0.02, 8, 48),
        M.accent,
        0,
        0.2,
        0,
      );
      pring.rotation.x = Math.PI / 2;
      puck.add(pring);
      puck.add(
        mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.04, 36),
          puckMat,
          0,
          0.21,
          0,
        ),
      );
      bob.add(puck);

      // ---------- mug ----------
      const mug = new THREE.Group();
      mug.position.set(2.7, TOP, 0.6);
      mug.add(
        mesh(
          new THREE.CylinderGeometry(0.3, 0.27, 0.5, 36),
          M.cream,
          0,
          0.25,
          0,
        ),
      );
      mug.add(
        mesh(
          new THREE.CylinderGeometry(0.26, 0.26, 0.02, 36),
          new THREE.MeshStandardMaterial({ color: 0xc9772d, roughness: 0.4 }),
          0,
          0.49,
          0,
        ),
      );
      const handle = mesh(
        new THREE.TorusGeometry(0.17, 0.045, 10, 24, Math.PI),
        M.cream,
        0.3,
        0.26,
        0,
      );
      handle.rotation.z = -Math.PI / 2;
      mug.add(handle);
      bob.add(mug);

      // ---------- data cables with moving packets ----------
      const cables = [
        [
          [-2.1, 1.9],
          [-1.3, 1.5],
          [-0.9, 0.9],
        ],
        [
          [-1.95, 0.3],
          [-1.45, -0.5],
          [-1.0, -1.1],
        ],
        [
          [1.4, 0.2], [1.95, -0.55], [2.2, -1.02],
        ],
      ].map((pts) => {
        const curve = new THREE.CatmullRomCurve3(
          pts.map(([x, z]) => new THREE.Vector3(x, TOP + 0.02, z)),
        );
        bob.add(
          mesh(
            new THREE.TubeGeometry(curve, 48, 0.022, 6, false),
            new THREE.MeshBasicMaterial({
              color: 0xff7a2a,
              transparent: true,
              opacity: 0.75,
            }),
          ),
        );
        return curve;
      });
      const packets: Array<{
        s: THREETypes.Sprite;
        curve: THREETypes.CatmullRomCurve3;
        off: number;
      }> = [];
      cables.forEach((curve, ci) =>
        [0, 0.5].forEach((off) => {
          const s = glow(0xffa050, 0.4, 1);
          bob.add(s);
          packets.push({ s, curve, off: off + ci * 0.17 });
        }),
      );

      // ---------- floating glass icons ----------
      const floaters: Array<{
        s: THREETypes.Sprite;
        y: number;
        ph: number;
      }> = [];
      type IconOptions = {
        front?: boolean;
        size?: number;
        opacity?: number;
      };
      function icon(
        draw: (g: CanvasRenderingContext2D) => void,
        x: number,
        y: number,
        z: number,
        o: IconOptions = {},
      ) {
        const c = cv(256, 256),
          g = c.getContext("2d");
        if (!g) return;
        g.fillStyle = "rgba(12,12,16,0.94)";
        rr(g, 14, 14, 228, 228, 60);
        g.fill();
        g.lineWidth = 4;
        g.strokeStyle = grad(g, 14, 14, 242, 242);
        rr(g, 14, 14, 228, 228, 60);
        g.stroke();
        draw(g);
        const s = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: tex(c),
            transparent: true,
            depthWrite: false,
            depthTest: !o.front,
            opacity: o.opacity ?? 1,
            toneMapped: false,
          }),
        );
        const sz = o.size ?? 1.05;
        s.scale.set(sz, sz, 1);
        s.position.set(x, y, z);
        s.renderOrder = o.front ? 10 : 0;
        bob.add(s);
        floaters.push({ s, y, ph: Math.random() * 6.28 });
      }
      const label =
        (txt: string, size: number) => (g: CanvasRenderingContext2D) => {
          g.font = "700 " + size + "px 'Space Grotesk', monospace";
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillStyle = grad(g, 40, 40, 216, 216);
          g.fillText(txt, 128, 134);
        };
      const sparkle = (
        g: CanvasRenderingContext2D,
        cx: number,
        cy: number,
        r: number,
      ) => {
        g.beginPath();
        g.moveTo(cx, cy - r);
        g.quadraticCurveTo(cx, cy, cx + r, cy);
        g.quadraticCurveTo(cx, cy, cx, cy + r);
        g.quadraticCurveTo(cx, cy, cx - r, cy);
        g.quadraticCurveTo(cx, cy, cx, cy - r);
        g.fill();
      };
      const lockDraw = (g: CanvasRenderingContext2D) => {
        g.strokeStyle = grad(g, 40, 40, 216, 216);
        g.lineWidth = 16;
        g.lineCap = "round";
        g.beginPath();
        g.arc(128, 108, 36, Math.PI, Math.PI * 2);
        g.lineTo(164, 124);
        g.moveTo(92, 108);
        g.lineTo(92, 124);
        g.stroke();
        g.fillStyle = grad(g, 40, 40, 216, 216);
        rr(g, 76, 120, 104, 82, 16);
        g.fill();
        g.fillStyle = "#140a05";
        g.beginPath();
        g.arc(128, 154, 10, 0, 7);
        g.fill();
        g.fillRect(124, 154, 8, 24);
      };
      const playDraw = (g: CanvasRenderingContext2D) => {
        g.fillStyle = grad(g, 40, 40, 216, 216);
        g.beginPath();
        g.moveTo(98, 70);
        g.lineTo(98, 186);
        g.lineTo(190, 128);
        g.closePath();
        g.fill();
      };
      const aiDraw = (g: CanvasRenderingContext2D) => {
        g.fillStyle = grad(g, 40, 40, 216, 216);
        sparkle(g, 112, 138, 62);
        sparkle(g, 180, 82, 24);
      };

      // =====================================================
      //  ORBIT SETTINGS: edit the numbers in this block
      // =====================================================
      const nnDraw = (g: CanvasRenderingContext2D) => {
        const L = [
            [84, 128, 172],
            [66, 106, 150, 190],
            [100, 156],
          ],
          X = [58, 128, 198];
        g.strokeStyle = grad(g, 40, 40, 216, 216);
        g.lineWidth = 3;
        g.globalAlpha = 0.55;
        for (let l = 0; l < 2; l++)
          L[l].forEach((y1) =>
            L[l + 1].forEach((y2) => {
              g.beginPath();
              g.moveTo(X[l], y1);
              g.lineTo(X[l + 1], y2);
              g.stroke();
            }),
          );
        g.globalAlpha = 1;
        g.fillStyle = grad(g, 40, 40, 216, 216);
        L.forEach((ys, l) =>
          ys.forEach((y) => {
            g.beginPath();
            g.arc(X[l], y, 11, 0, 7);
            g.fill();
          }),
        );
      };

      const ORBIT = {
        radius: 4.6, // distance from the desk (bigger = wider)
        height: 1.8, // how high the ring floats above the desk
        tilt: 0.2, // base tilt of the ring (0 = flat)
        speed: 0.004, // laps per second (0.03 = one lap in ~33 s, 0 = stopped)
        eccentricity: 0.1, // 0 = perfect circle, higher = more oval (Earth is 0.017)
        wobble: 3, // degrees the ring leans back and forth
        wobbleSpeed: 0.05, // wobble cycles per second (0.05 = one cycle in 20 s)
        scale: 1.15, // makes every icon bigger or smaller
        depthScale: 0.22, // icons grow near the camera and shrink at the back
        dimBack: 0.5, // opacity at the very back (1 = no dimming)
        showRing: false,
        iconWiggle: 0.09, // how far each icon tilts back and forth (radians, 0 = off)       // faint line showing the orbit path
      };
      type IconConfig = {
        name: string;
        draw: (g: CanvasRenderingContext2D) => void;
        angle: number;
        size: number;
        bob: number;
      };
      const ICONS: IconConfig[] = [
        // angle: starting place on the orbit (0 to 360). 9 icons, so about 40 degrees apart.
        { name: "</>", draw: label("</>", 84), angle: 0, size: 1.0, bob: 0.1 },
        { name: "Py", draw: label("Py", 92), angle: 40, size: 1.0, bob: 0.12 },
        { name: "API", draw: label("API", 70), angle: 80, size: 1.0, bob: 0.1 },
        { name: "NN", draw: nnDraw, angle: 120, size: 1.0, bob: 0.12 },
        { name: "lock", draw: lockDraw, angle: 160, size: 0.95, bob: 0.12 },
        { name: "AI", draw: aiDraw, angle: 200, size: 0.95, bob: 0.1 },
        { name: "Aa", draw: label("Aa", 96), angle: 240, size: 0.95, bob: 0.1 },
        { name: "play", draw: playDraw, angle: 280, size: 0.95, bob: 0.12 },
        {
          name: "{ }",
          draw: label("{ }", 92),
          angle: 320,
          size: 1.0,
          bob: 0.1,
        },
      ];

      // Kepler orbit: the desk sits at the focus of an ellipse, so icons speed up when close and slow down when far
      const ECC = ORBIT.eccentricity;
      const OA = ORBIT.radius,
        OB = ORBIT.radius * Math.sqrt(1 - ECC * ECC);
      const kepler = (M: number) => {
        let E = M;
        for (let i = 0; i < 5; i++) E = M + ECC * Math.sin(E);
        return E;
      };

      const orbit = new THREE.Group();
      orbit.position.y = ORBIT.height;
      orbit.rotation.x = ORBIT.tilt;
      rig.add(orbit);

      if (ORBIT.showRing) {
        const pts = [];
        for (let i = 0; i < 180; i++) {
          const E = (i / 180) * Math.PI * 2;
          pts.push(
            new THREE.Vector3(OA * (Math.cos(E) - ECC), 0, OB * Math.sin(E)),
          );
        }
        orbit.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(
              new THREE.CatmullRomCurve3(pts, true),
              240,
              0.012,
              6,
              true,
            ),
            new THREE.MeshBasicMaterial({
              color: 0xff7a2a,
              transparent: true,
              opacity: 0.28,
              depthWrite: false,
            }),
          ),
        );
      }

      const orbiters = ICONS.map((cfg) => {
        const c = cv(256, 256),
          g = c.getContext("2d");
        if (!g) return null;
        g.fillStyle = "rgba(12,12,16,0.94)";
        rr(g, 14, 14, 228, 228, 60);
        g.fill();
        g.lineWidth = 4;
        g.strokeStyle = grad(g, 14, 14, 242, 242);
        rr(g, 14, 14, 228, 228, 60);
        g.stroke();
        cfg.draw(g);
        const mat = new THREE.SpriteMaterial({
          map: tex(c),
          transparent: true,
          depthTest: true,
          depthWrite: false,
          toneMapped: false,
        });
        const sp = new THREE.Sprite(mat);
        orbit.add(sp);
        return {
          sp,
          mat,
          a0: (cfg.angle * Math.PI) / 180,
          size: cfg.size,
          bob: cfg.bob,
          ph: Math.random() * 6.28,
          ws: 0.45 + Math.random() * 0.5,
        };
      }).filter((o): o is NonNullable<typeof o> => o !== null);

      const _wp = new THREE.Vector3(),
        _cd = new THREE.Vector3();
      function updateOrbit(t: number) {
        // the ring leans like a wobbling planet axis
        const w = (ORBIT.wobble * Math.PI) / 180,
          ws = ORBIT.wobbleSpeed * Math.PI * 2;
        orbit.rotation.x = ORBIT.tilt + Math.sin(t * ws) * w;
        orbit.rotation.z = Math.cos(t * ws * 0.7) * w;

        _cd.copy(camera.position);
        _cd.y = 0;
        _cd.normalize();
        orbiters.forEach((o) => {
          const E = kepler(o.a0 + t * ORBIT.speed * Math.PI * 2);
          o.sp.position.set(
            OA * (Math.cos(E) - ECC),
            Math.sin(t * 0.8 + o.ph) * o.bob,
            OB * Math.sin(E),
          );
          o.sp.getWorldPosition(_wp);
          _wp.y = 0;
          const near = Math.min(
            1,
            Math.max(0, (_wp.dot(_cd) / ORBIT.radius + 1) / 2),
          ); // 0 = far side, 1 = nearest the camera
          const sz =
            o.size *
            ORBIT.scale *
            (1 - ORBIT.depthScale / 2 + ORBIT.depthScale * near);
          o.sp.scale.set(sz, sz, 1);
          o.mat.rotation = Math.sin(t * o.ws + o.ph) * ORBIT.iconWiggle;
          o.mat.opacity = ORBIT.dimBack + (1 - ORBIT.dimBack) * near;
        });
      }

      // ---------- profile photo (a real HTML image, so it stays perfectly sharp) ----------
      const AVATAR = {
        x: -0.6,
        y: TOP + 3.9,
        z: -1.75, // 3D anchor above the monitor (bigger y = higher)
        wiggle: 0.2, // float up and down
        minTop: 96, // px: never closer than this to the top edge (keeps it clear of the navbar)
      };
      const avatarEl = document.getElementById("avatar");
      const _av = new THREE.Vector3();
      function placeAvatar(t: number) {
        if (!avatarEl) return;
        camera.updateMatrixWorld();
        bob.updateWorldMatrix(true, false);
        _av.set(
          AVATAR.x,
          AVATAR.y +
            (Math.sin(t * 1.3) + Math.sin(t * 0.55 + 1.2) * 0.5) *
              AVATAR.wiggle *
              0.8,
          AVATAR.z,
        );
        bob.localToWorld(_av);
        _av.project(camera);
        const size = avatarEl.offsetWidth;
        const x = (_av.x * 0.5 + 0.5) * host!.clientWidth;
        const y = Math.max(
          (-_av.y * 0.5 + 0.5) * host!.clientHeight,
          AVATAR.minTop + size / 2,
        );
        avatarEl.style.transform =
          "translate3d(" +
          (x - size / 2).toFixed(2) +
          "px," +
          (y - size / 2).toFixed(2) +
          "px,0)";
        avatarEl.classList.add("ready");
      }

      // ---------- dust ----------
      const count = Q.dust,
        pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const r = 5 + Math.random() * 5,
          t = Math.random() * Math.PI * 2,
          p = Math.acos(2 * Math.random() - 1);
        pos[i * 3] = r * Math.sin(p) * Math.cos(t);
        pos[i * 3 + 1] = r * Math.sin(p) * Math.sin(t);
        pos[i * 3 + 2] = r * Math.cos(p);
      }
      const pg = new THREE.BufferGeometry();
      pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const dust = new THREE.Points(
        pg,
        new THREE.PointsMaterial({
          color: 0xff8a1f,
          size: 0.07,
          transparent: true,
          opacity: 0.55,
        }),
      );
      root.add(dust);

      // ---------- network background (animated nodes + lines) ----------
      const net = new THREE.Group();
      root.add(net);
      const base: THREETypes.Vector3[] = [];
      while (base.length < Q.nodes) {
        const v = new THREE.Vector3(
          (Math.random() - 0.5) * 22 - 3,
          -3 + Math.random() * 11,
          (Math.random() - 0.5) * 22 - 3,
        );
        if (v.x + v.z < -2) base.push(v);
      }
      const N = base.length;
      const pairs: number[] = [];
      for (let i = 0; i < N; i++)
        for (let j = i + 1; j < N; j++) {
          if (base[i].distanceTo(base[j]) < 3.6) pairs.push(i, j);
        }
      // each node gets its own drift speed, size and phase
      const drift = base.map(() => ({
        sp: 0.25 + Math.random() * 0.6,
        amp: 0.3 + Math.random() * 0.6,
        ph: [Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28],
        tw: 0.6 + Math.random() * 1.6,
        tp: Math.random() * 6.28,
      }));
      const cur = base.map((v) => v.clone());
      const ptPos = new Float32Array(N * 3),
        ptCol = new Float32Array(N * 3);
      const linePos = new Float32Array(pairs.length * 3);
      const ptGeo = new THREE.BufferGeometry();
      ptGeo.setAttribute("position", new THREE.BufferAttribute(ptPos, 3));
      ptGeo.setAttribute("color", new THREE.BufferAttribute(ptCol, 3));
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3));
      const netMat = new THREE.LineBasicMaterial({
        color: 0xff7a2a,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      });
      const lines = new THREE.LineSegments(lineGeo, netMat);
      const pts = new THREE.Points(
        ptGeo,
        new THREE.PointsMaterial({
          size: 0.15,
          vertexColors: true,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        }),
      );
      lines.frustumCulled = false;
      pts.frustumCulled = false;
      net.add(lines, pts);

      function animateNet(t: number) {
        for (let i = 0; i < N; i++) {
          const d = drift[i],
            b = base[i],
            c = cur[i];
          c.set(
            b.x + Math.sin(t * d.sp + d.ph[0]) * d.amp,
            b.y + Math.sin(t * d.sp * 0.8 + d.ph[1]) * d.amp,
            b.z + Math.cos(t * d.sp * 0.9 + d.ph[2]) * d.amp,
          );
          ptPos[i * 3] = c.x;
          ptPos[i * 3 + 1] = c.y;
          ptPos[i * 3 + 2] = c.z;
          const k = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * d.tw + d.tp)); // twinkle
          ptCol[i * 3] = 1.0 * k;
          ptCol[i * 3 + 1] = 0.63 * k;
          ptCol[i * 3 + 2] = 0.31 * k;
        }
        for (let e = 0; e < pairs.length; e++) {
          const c = cur[pairs[e]];
          linePos[e * 3] = c.x;
          linePos[e * 3 + 1] = c.y;
          linePos[e * 3 + 2] = c.z;
        }
        ptGeo.attributes.position.needsUpdate = true;
        ptGeo.attributes.color.needsUpdate = true;
        lineGeo.attributes.position.needsUpdate = true;
      }

      // ---------- shadows + lights ----------
      bob.traverse((o) => {
        if (
          o instanceof THREE.Mesh &&
          o.material instanceof THREE.MeshStandardMaterial
        ) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      if (!Q.env) {   // without the reflection map, add simple light so the metal doesn't go dark
        scene.add(new THREE.HemisphereLight(0xffe9dc, 0x2a1a14, 1.6));
        scene.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) o.material.metalness = Math.min(o.material.metalness, 0.25); });
      }
      const key = new THREE.DirectionalLight(0xfff0e6, 2.4);
      key.position.set(6, 11, 7);
      key.castShadow = Q.shadows;
      key.shadow.mapSize.set(1024, 1024);
      Object.assign(key.shadow.camera, {
        left: -6,
        right: 6,
        top: 6,
        bottom: -6,
        near: 1,
        far: 30,
      });
      key.shadow.bias = -0.0004;
      key.shadow.radius = 4;
      scene.add(key);
      const l1 = new THREE.PointLight(0xff2e1f, 45, 0);
      l1.position.set(-5, 3, 4);
      scene.add(l1);
      const l2 = new THREE.PointLight(0xff9a2a, 45, 0);
      l2.position.set(6, 2, -3);
      scene.add(l2);

      // ---------- sizing: isometric camera ----------
      function resize() {
        const w = host!.clientWidth,
          h = host!.clientHeight;
        renderer.setSize(w, h, false);
        const aspect = w / h;
        const wide = w > 900;
        const dist = Math.max(24, 10.5 / (aspect * 0.4986));
        camera.aspect = aspect;
        camera.position.set(1, 0.85, 1).normalize().multiplyScalar(dist);
        camera.lookAt(0, 0.9, 0);
        camera.setViewOffset(w, h, wide ? -w * 0.2 : 0, 0, w, h);
      }
      new ResizeObserver(() => {
        resize();
        if (reduce) renderer.render(scene, camera);
      }).observe(host);
      resize();

      let tx = 0,
        ty = 0,
        cx = 0,
        cy = 0;
      window.addEventListener("pointermove", (e: PointerEvent) => {
        tx = (e.clientX / window.innerWidth - 0.5) * 2;
        ty = (e.clientY / window.innerHeight - 0.5) * 2;
      });

      let running = true;
      const t0 = performance.now();
      function update(t: number) {
        cx += (tx - cx) * 0.05;
        cy += (ty - cy) * 0.05;
        rig.rotation.y = Math.sin(t * 0.3) * 0.1 + cx * 0.25;
        rig.rotation.x = cy * 0.05;
        bob.position.y = Math.sin(t * 0.9) * 0.12;
        placeAvatar(t);
        floaters.forEach((f) => {
          f.s.position.y = f.y + Math.sin(t * 1.1 + f.ph) * 0.1;
        });
        packets.forEach((p) => {
          const u = (t * 0.15 + p.off) % 1; p.s.position.copy(p.curve.getPoint(u)); p.s.material.opacity = Math.sin(Math.PI * u);
        });
        leds.forEach((l) => {
          l.m.opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * l.sp + l.ph));
        });
        puckMat.emissiveIntensity = 1.2 + 0.8 * Math.sin(t * 3);
        dust.rotation.y = t * 0.02;
        updateOrbit(t);
        animateNet(t);
        net.rotation.y = Math.sin(t * 0.1) * 0.06;
        net.position.x = cx * 0.4;
        netMat.opacity = 0.22 + 0.1 * Math.sin(t * 0.8);
      }
      // adaptive quality: if the machine can't hold ~45 fps, turn shadows off first, then lower the resolution
      let dead = false, lastT = 0;
      // adaptive quality: waits 5 s after start, reacts only to a sustained slowdown, and can only LOWER quality (it never removes the scene)
      let fpsLast = 0, fpsAcc = 0, fpsN = 0, fpsStage = 0;
      const fpsWarm = performance.now() + 5000;
      function watchFps() {
        const now = performance.now();
        if (now > fpsWarm && fpsLast) {
          const d = now - fpsLast;
          if (d < 250) { fpsAcc += d; fpsN++; }
          if (fpsAcc > 4000) {
            const fps = fpsN / (fpsAcc / 1000); fpsAcc = 0; fpsN = 0;
            if (fps < (Q.fps30 ? 20 : 30) && fpsStage < 2) {
              fpsStage++;
              console.info('[hero 3D] running at ' + fps.toFixed(0) + ' fps, lowering quality (step ' + fpsStage + ')');
              if (fpsStage === 1) { key.castShadow = false; renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
              else { renderer.setPixelRatio(1); resize(); }
            }
          }
        }
        fpsLast = now;
      }
      function frame() {
        if (!host?.isConnected) {
          renderer.dispose();
          renderer.forceContextLoss();
          return;
        }
        requestAnimationFrame(frame);
        if (!running) return;
        const nowT = performance.now();
        if (Q.fps30 && nowT - lastT < 30) return;   // 30 fps cap on weak devices
        lastT = nowT;
        update((nowT - t0) / 1000);
        renderer.render(scene, camera);
        watchFps();
      }

      if (reduce) {
        update(0);
        renderer.render(scene, camera);
      } else {
        frame();
        new IntersectionObserver(([e]) => {
          running = !dead && e.isIntersecting;
        }).observe(host);
        document.addEventListener("visibilitychange", () => {
          running = !dead && !document.hidden;
        });
      }

      host.classList.add("ready");
    } catch (err) {
      console.warn(
        "3D scene unavailable, showing the gradient background only.",
        err,
      );
    }
  }
  let firstMount = true;
  function mountHero() {
    const host = document.getElementById("scene");
    if (host && !host.dataset.mounted) {
      host.dataset.mounted = "1";
      const delay = firstMount ? 0 : 900; // wait for the navbar bubble to finish before the heavy 3D work starts
      setTimeout(() => {
        if (host.isConnected) idle(initScene);
      }, delay);
    }
    firstMount = false;
    const hero = document.getElementById("hero");
    if (
      hero &&
      !hero.dataset.glow &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      hero.dataset.glow = "1";
      hero.addEventListener("pointermove", (e) => {
        const r = hero.getBoundingClientRect();
        hero.style.setProperty("--mx", e.clientX - r.left + "px");
        hero.style.setProperty("--my", e.clientY - r.top + "px");
      });
    }
  }
  document.addEventListener("astro:page-load", mountHero);
  mountHero();
