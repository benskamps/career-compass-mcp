// The print shop. A plain line of five stops, left to right, and the openings really move along it:
// tubes drop them in, the desk marks them, the press prints a résumé, the line by the door holds the finished ones.
// Every moving thing here reports something true: a capsule is an opening found, a card's colour is its fit, the sheet shows the real words.
import * as T from "./three.module.min.js"; // three.js, MIT license

export const STOPS = [
  {id: "history", name: "History", x: -7.8}, {id: "find", name: "Find", x: -3.9}, {id: "fit", name: "Fit", x: 0},
  {id: "tailor", name: "Tailor", x: 3.9}, {id: "yours", name: "Yours", x: 7.8},
];
const X = Object.fromEntries(STOPS.map(s => [s.id, s.x]));
const TUBES = [["email", "Email"], ["indeed", "Indeed"], ["dice", "Dice"], ["zip", "Zip"], ["web", "Web"], ["paste", "Added"]];
const MARK = {surefire: "#d99a1c", strong: "#2f7d4f", stretch: "#2f6f8f", "long shot": "#8a8478"};
const WALL = -2.6, TITLE = "Bevan, Rockwell, Georgia, serif", BODY = "'Schibsted Grotesk', 'Segoe UI', Arial, sans-serif";
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function createRoom(canvas, {onStop, onCard, onSheet, reduced = () => false} = {}){
  const small = Math.min(screen.width, screen.height) < 700, gl = new T.WebGLRenderer({canvas, antialias: true, powerPreference: "high-performance"});
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75)); gl.toneMapping = T.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .1, 60), pickables = [], painted = [], rand = rng(7);

  // ---- materials and painted textures ----
  const std = (color, roughness = .8, metalness = 0, extra) => new T.MeshStandardMaterial({color, roughness, metalness, ...extra});
  function tex(w, h, paint, repeat){ const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); paint(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); } t.repaint = p => { g.clearRect(0, 0, w, h); (p || paint)(g, w, h); t.needsUpdate = true; }; return t; }
  const shade = (hex, k) => "#" + new T.Color(hex).multiplyScalar(k).getHexString();
  const wood = (base, boards, repeat) => tex(512, 512, (g, w, h) => { const bw = w / boards; for (let i = 0; i < boards; i++) { g.fillStyle = shade(base, .82 + rand() * .3); g.fillRect(i * bw, 0, bw, h); g.lineWidth = 1; for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(40,20,5,${.05 + rand() * .1})`; const x = i * bw + rand() * bw; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rand() * 8 - 4, h * .3, x + rand() * 8 - 4, h * .7, x, h); g.stroke(); } g.fillStyle = "rgba(20,10,0,.5)"; g.fillRect(i * bw, 0, 1.5, h); g.fillRect(i * bw, rand() * h, bw, 1.5); } }, repeat);
  const M = {
    oak: std("#ffffff", .62, 0, {map: wood("#a9703c", 6, [6, 2.4])}), wood: std("#ffffff", .7, 0, {map: wood("#8a5a30", 2, [1, 1])}), dark: std("#5a3820", .7), pale: std("#d9b98a", .75),
    wall: std("#2a7376", .95), dado: std("#174a50", .8), trim: std("#e9dfc8", .7), beam: std("#4b3020", .8), brass: std("#c99a45", .28, .9), iron: std("#2a2e30", .5, .6), red: std("#c23a22", .42, .15), redDark: std("#8e2817", .5, .15),
    steel: std("#c9cdcc", .25, .9), paper: std("#f7f1e2", .9), clay: std("#d27a55", .75), ink: std("#17262a", .6), rubber: std("#3d3a38", .9),
    glass: new T.MeshPhysicalMaterial({color: "#dff3ee", roughness: .08, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide}), glow: new T.MeshBasicMaterial({color: "#fff3d2"}), felt: std("#31584a", .95),
  };

  // ---- static geometry, merged by material so a phone draws a few dozen things ----
  const bucket = new Map(), mtx = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  function put(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0){ const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(mtx.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new T.Vector3(1, 1, 1))); if (!bucket.has(mat)) bucket.set(mat, []); bucket.get(mat).push(g); }
  const box = (mat, w, h, d, x, y, z, rx, ry, rz) => put(new T.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const rod = (mat, r, len, x, y, z, rx = 0, ry = 0, rz = 0, seg = 14, r2 = r) => put(new T.CylinderGeometry(r, r2, len, seg), mat, x, y, z, rx, ry, rz);
  function flush(parent){ for (const [mat, list] of bucket) { const n = list.reduce((a, g) => a + g.attributes.position.count, 0), out = new T.BufferGeometry(); for (const [k, s] of [["position", 3], ["normal", 3], ["uv", 2]]) { const a = new Float32Array(n * s); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(a, s)); } const m = new T.Mesh(out, mat); m.castShadow = ![M.wall, M.glass, M.glow, M.beam].includes(mat); m.receiveShadow = mat !== M.glow; parent.add(m); } bucket.clear(); }
  const group = (parent = scene) => { const g = new T.Group(); parent.add(g); return g; };
  function panel(w, h, px, paint, x, y, z, parent = scene, opts = {}){ const t = tex(Math.round(w * px), Math.round(h * px), paint), m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({map: t, emissive: "#fff", emissiveMap: t, emissiveIntensity: .22, roughness: .9, transparent: !!opts.clear})); m.position.set(x, y, z); parent.add(m); m.receiveShadow = true; painted.push(() => t.repaint(m.userData.paint)); m.userData.draw = p => { m.userData.paint = p; t.repaint(p); wake(); }; return m; }
  const pick = (m, data) => { m.userData.hit = data; pickables.push(m); return m; };
  function hotspot(id, w, h, d, x, y, z){ const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({visible: false})); m.position.set(x, y, z); scene.add(m); pick(m, {stop: id}); }
  function fit(g, text, x, y, max, size, face, weight = ""){ g.font = `${weight} ${size}px ${face}`; while (g.measureText(text).width > max && size > 8) { size -= 1; g.font = `${weight} ${size}px ${face}`; } g.fillText(text, x, y); }
  function wrap(g, text, x, y, max, lh, limit){ const out = []; let l = ""; for (const w of String(text).split(/\s+/)) { const n = l ? l + " " + w : w; if (g.measureText(n).width > max && l) { out.push(l); l = w; } else l = n; } if (l) out.push(l); const cut = out.slice(0, limit); if (out.length > limit) cut[limit - 1] = cut[limit - 1].replace(/.{1,2}$/, "…"); cut.forEach((s, i) => g.fillText(s, x, y + i * lh)); return cut.length; }

  // ---- shell ----
  box(M.oak, 27, .1, 9, 0, -.05, 1.4); box(M.wall, 27, 4.6, .1, 0, 2.3, WALL - .05); box(M.wall, .1, 4.6, 9, -11.6, 2.3, 1.4); box(M.wall, .1, 4.6, 9, 11.6, 2.3, 1.4);
  box(M.dado, 27, 1, .06, 0, .5, WALL + .03); box(M.trim, 27, .07, .1, 0, 1.03, WALL + .05); box(M.dado, 27, .16, .09, 0, .08, WALL + .05);
  for (let i = -22; i <= 22; i++) box(M.wall, .025, .74, .02, i * .5, .56, WALL + .065);
  for (const x of [-9.8, -5.85, -1.95, 1.95, 5.85, 9.8]) box(M.beam, .22, .26, 8, x, 4.02, 1.2);
  box(M.beam, 27, .2, .24, 0, 4.22, WALL + .12);
  const sky = tex(256, 512, () => {}), skyMat = new T.MeshBasicMaterial({map: sky});
  for (const x of [-5.85, -1.95, 1.95, 5.85]) { const p = new T.Mesh(new T.PlaneGeometry(.92, 1.9), skyMat); p.position.set(x, 2.35, WALL + .02); scene.add(p); for (const dx of [-.5, 0, .5]) box(M.trim, dx ? .09 : .035, 2, .09, x + dx, 2.35, WALL + .05); for (const dy of [-1, -.33, .33, 1]) box(M.trim, 1.06, Math.abs(dy) === 1 ? .09 : .035, .09, x, 2.35 + dy, WALL + .05); box(M.trim, 1.2, .05, .2, x, 1.32, WALL + .1); }
  const paintSky = dark => (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); for (const [o, c] of dark ? [[0, "#0d1b33"], [.7, "#1f3553"], [1, "#35506b"]] : [[0, "#9fd0e6"], [.6, "#e4f0e6"], [1, "#ffe9bf"]]) a.addColorStop(o, c); g.fillStyle = a; g.fillRect(0, 0, w, h); const r = rng(3); if (dark) { g.fillStyle = "#fff"; for (let i = 0; i < 40; i++) g.fillRect(r() * w, r() * h * .6, 2, 2); } for (const [y, c] of dark ? [[.72, "#16283c"], [.84, "#0e1c2b"]] : [[.72, "#8fb79b"], [.84, "#5d8f73"]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * y + Math.sin(x / 38 + y * 20) * 16 + Math.sin(x / 90) * 12); g.lineTo(w, h); g.fill(); } if (dark) { g.fillStyle = "#ffd98a"; for (let i = 0; i < 9; i++) g.fillRect(r() * w, h * (.84 + r() * .12), 5, 6); } };
  const signs = STOPS.map(s => panel(2.3, .44, 220, (g, w, h) => { g.fillStyle = "#f4ead2"; g.textAlign = "center"; g.textBaseline = "middle"; fit(g, s.name, w / 2, h / 2 + 4, w - 20, h * .72, TITLE); }, s.x, 3.6, WALL + .015, scene, {clear: true}));

  // ---- 1. type cabinet ----
  { const x = X.history; box(M.wood, 2.3, 1.05, .8, x, .55, -2.05); box(M.dark, 2.4, .06, .9, x, 1.1, -2.05); box(M.dark, 2.36, .08, .84, x, .04, -2.05);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) { const dx = x - .56 + c * 1.12, y = .2 + r * .185; box(M.pale, 1.04, .155, .03, dx, y, -1.64); box(M.brass, .2, .035, .03, dx, y, -1.61); }
    box(M.dark, 2.2, .05, .34, x, 1.62, -2.42); for (const dx of [-1, 1]) box(M.dark, .05, .5, .3, x + dx, 1.37, -2.42);
    box(M.wood, 1.7, .05, .5, x, 1.24, -1.95, .5); for (let i = 0; i < 9; i++) box(M.dark, .02, .05, .48, x - .8 + i * .2, 1.27, -1.95, .5);
    for (let i = 0; i < 40; i++) box(i % 7 ? M.steel : M.pale, .035, .06, .035, x - .74 + (i % 8) * .2 + rand() * .07, 1.29 + (rand() - .5) * .02 + (2 - Math.floor(i / 8)) * -.045 + .02, -1.95 + (Math.floor(i / 8) - 2) * .08, .5);
    rod(M.iron, .05, .5, x + 1.35, .25, -1.7); rod(M.wood, .2, .06, x + 1.35, .53, -1.7, 0, 0, 0, 20); hotspot("history", 2.8, 2.4, 1.1, x, 1.2, -2); }
  const letters = group(); letters.position.set(X.history, 1.65, -2.36);

  // ---- 2. tubes ----
  const tubes = {}; { const x = X.find; box(M.wood, 3.1, .08, .8, x, .86, -2.05); for (const dx of [-1.45, 1.45]) for (const dz of [-.3, .3]) box(M.dark, .09, .84, .09, x + dx, .42, -2.05 + dz); box(M.felt, 2.9, .02, .6, x, .91, -2.05); box(M.dark, 3.1, .06, .05, x, .93, -1.67);
    TUBES.forEach(([id, name], i) => { const tx = x - 1.225 + i * .49; rod(M.glass, .13, 2.5, tx, 2.75, -2.2, 0, 0, 0, 20); for (const y of [1.55, 2.5, 3.3, 3.95]) rod(M.brass, .15, .07, tx, y, -2.2, 0, 0, 0, 20); rod(M.brass, .14, .18, tx, 1.46, -2.2, 0, 0, 0, 20, .19); box(M.brass, .05, .05, .32, tx, 3.0, -2.42);
      const lamp = new T.Mesh(new T.SphereGeometry(.035, 12, 8), new T.MeshStandardMaterial({color: "#5b6a66", emissive: "#ffb43a", emissiveIntensity: 0})); lamp.position.set(tx, 1.56, -2.03); scene.add(lamp);
      const plate = panel(.45, .27, 260, (g, w, h) => {}, tx, 1.18, -2.02); tubes[id] = {x: tx, lamp, plate, name, n: 0, on: true}; pick(plate, {stop: "find"}); }); hotspot("find", 3.3, 3, .9, x, 1.7, -2.15); }
  function paintTube(id){ const t = tubes[id]; t.plate.userData.draw((g, w, h) => { g.fillStyle = t.on ? "#f6efdf" : "#b9b7a8"; g.fillRect(0, 0, w, h); g.strokeStyle = "#8a6a2c"; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4); g.fillStyle = "#17262a"; g.textAlign = "center"; g.textBaseline = "alphabetic"; fit(g, t.name, w / 2, h * .45, w - 16, 26, BODY, "700"); fit(g, t.n ? t.n + " found" : t.on ? "ready" : "off", w / 2, h * .82, w - 14, 21, BODY, "500"); }); t.lamp.material.emissiveIntensity = t.n ? 2.4 : 0; }

  // ---- 3. sorting desk ----
  { const x = X.fit; box(M.wood, 2.7, .1, 1, x, .92, -1.95); box(M.glow, 1.5, .02, .6, x, .985, -1.85); box(M.brass, 1.6, .03, .05, x, .985, -1.53); for (const dx of [-1.2, 1.2]) box(M.dark, .34, .88, .8, x + dx, .44, -1.95); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { box(M.pale, .28, .22, .03, x + s * 1.2, .2 + i * .27, -1.54); box(M.brass, .08, .025, .03, x + s * 1.2, .2 + i * .27, -1.515); }
    box(M.dark, 2.5, 1.02, .05, x, 1.86, WALL + .05); rod(M.brass, .025, .3, x + 1.05, 1.1, -2.1); rod(M.brass, .02, .3, x + .93, 1.26, -2.03, 0, 0, 1.3); rod(M.iron, .13, .11, x + .78, 1.25, -1.98, 0, 0, .3, 20, .06); hotspot("fit", 2.9, 2.5, 1.2, x, 1.2, -2); }
  const board = panel(2.4, .92, 400, () => {}, X.fit, 1.86, WALL + .09);
  let counts = {found: 0, fit: {}, line: ""};
  const paintBoard = () => board.userData.draw((g, w, h) => { g.fillStyle = "#1d2b2b"; g.fillRect(0, 0, w, h); g.textBaseline = "alphabetic"; g.textAlign = "center"; const cols = [["Sure hit", "surefire"], ["Strong", "strong"], ["Stretch", "stretch"], ["Long shot", "long shot"]]; cols.forEach(([n, k], i) => { const x = w * (i + .5) / 4; g.fillStyle = k === "surefire" ? "#ffcf5c" : "#f4ead2"; g.font = `${h * .4}px ${TITLE}`; g.fillText(String(counts.fit[k] || 0), x, h * .5); g.font = `600 ${h * .095}px ${BODY}`; g.fillText(n, x, h * .66); if (i) { g.fillStyle = "rgba(244,234,210,.22)"; g.fillRect(w * i / 4, h * .14, 2, h * .56); } }); g.fillStyle = "#a9c4bd"; fit(g, counts.line, w / 2, h * .88, w - 30, h * .095, BODY, "500"); });

  // ---- 4. press ----
  const press = {spin: 0, speed: 0}; { const x = X.tailor;
    box(M.redDark, 2, .16, 1, x, .08, -1.9); for (const dz of [-2.3, -1.5]) { box(M.red, 1.7, .62, .14, x, .46, dz); box(M.red, 1.3, .36, .13, x, .9, dz); rod(M.red, .36, .13, x - .3, 1.0, dz, Math.PI / 2, 0, 0, 28); }
    box(M.iron, 1.55, .08, .66, x + .1, .98, -1.9); box(M.brass, .7, .13, .012, x + .34, .52, -1.424); box(M.wood, .62, .05, .72, x + 1.22, .98, -1.9, 0, 0, -.12); box(M.dark, .06, .9, .5, x + 1.42, .47, -1.9); box(M.iron, .5, .06, .05, x - 1.05, .74, -1.4, 0, 0, .35); rod(M.wood, .035, .2, x - 1.28, .66, -1.32, Math.PI / 2);
    box(M.redDark, 1.5, .12, .1, x, 1.16, -1.62); box(M.brass, 1.5, .03, .11, x, 1.23, -1.62); for (const dx of [-.72, .72]) { box(M.iron, .05, 1.5, .05, x + dx, 1.9, -1.98); rod(M.brass, .045, .05, x + dx, 2.67, -1.98); } box(M.iron, 1.5, .04, .04, x, 2.62, -1.98); hotspot("tailor", 2.6, 1.3, 1.2, x, .65, -1.9);
    flush(scene);
    const cyl = group(); cyl.position.set(x - .3, 1.02, -1.9); rod(M.steel, .29, .62, 0, 0, 0, Math.PI / 2, 0, 0, 30); for (let i = 0; i < 6; i++) box(M.iron, .03, .02, .6, Math.cos(i) * .295, Math.sin(i) * .295, 0, 0, 0, i); flush(cyl); press.cyl = cyl;
    const fly = group(); fly.position.set(x - .92, .82, -1.32); put(new T.TorusGeometry(.56, .055, 12, 48), M.redDark, 0, 0, 0); rod(M.brass, .09, .14, 0, 0, 0, Math.PI / 2, 0, 0, 20); for (let i = 0; i < 6; i++) box(M.red, .5, .05, .04, Math.cos(i * Math.PI / 3) * .28, Math.sin(i * Math.PI / 3) * .28, 0, 0, 0, i * Math.PI / 3); flush(fly); press.fly = fly;
    const gear = group(); gear.position.set(x + .34, .92, -1.4); rod(M.brass, .19, .04, 0, 0, 0, Math.PI / 2, 0, 0, 24); for (let i = 0; i < 14; i++) box(M.brass, .05, .045, .04, Math.cos(i * Math.PI / 7) * .2, Math.sin(i * Math.PI / 7) * .2, 0, 0, 0, i * Math.PI / 7); flush(gear); press.gear = gear; }
  const plate = panel(.66, .1, 500, (g, w, h) => { g.fillStyle = "#c99a45"; g.fillRect(0, 0, w, h); g.fillStyle = "#3b2708"; g.textAlign = "center"; g.textBaseline = "middle"; fit(g, "Only what's true", w / 2, h / 2 + 2, w - 12, h * .66, TITLE); }, X.tailor + .34, .52, -1.415);
  // The bell only rings for a surefire hit.
  const bell = group(); bell.position.set(X.tailor + 1.2, 3.1, -2); { put(new T.LatheGeometry([[.0, .0], [.06, 0], [.1, -.05], [.12, -.16], [.15, -.25], [.21, -.31], [.2, -.33], [.0, -.3]].map(p => new T.Vector2(...p)), 30), M.brass, 0, 0, 0); rod(M.iron, .035, .1, 0, -.35, 0); rod(M.iron, .012, .5, 0, -.62, 0); put(new T.SphereGeometry(.035, 12, 10), M.red, 0, -.88, 0); flush(bell); box(M.iron, .04, .04, .62, X.tailor + 1.2, 3.12, -2.3); }
  const glowLight = new T.PointLight("#ffcf6a", 0, 6, 1.6); glowLight.position.set(X.tailor + .5, 2.7, -.6); scene.add(glowLight);

  // The sheet: real words, painted as they are written.
  const SW = 1.12, SH = 1.45, sheetTex = tex(small ? 620 : 850, small ? 802 : 1100, () => {}); sheetTex.anisotropy = gl.capabilities.getMaxAnisotropy();
  const sheet = new T.Mesh(new T.PlaneGeometry(SW, SH), new T.MeshStandardMaterial({map: sheetTex, emissive: "#fff", emissiveMap: sheetTex, emissiveIntensity: .3, roughness: .95, side: T.DoubleSide})); sheet.castShadow = true; sheet.visible = false; scene.add(sheet); pick(sheet, {sheet: true});
  const paintRows = (rows, soft) => (g, w, h) => { let y = h; for (const k of soft ? [1.18] : [1.45, 1.32, 1.18, 1.08, 1]) { y = setRows(rows, soft, w / 850 * k)(g, w, h); if (y < h * .95) break; } };
  const setRows = (rows, soft, u) => (g, w, h) => { g.fillStyle = "#fffdf6"; g.fillRect(0, 0, w, h); let y = 74 * u; const L = 62 * u, W = w - 2 * L; g.textAlign = "left"; g.textBaseline = "alphabetic";
    for (const [k, t, d] of rows) { if (y > h - 34 * u) break; const line = (size, weight, color, lh, face = BODY, x = L, max = W) => { g.font = `${weight} ${size * u}px ${face}`; g.fillStyle = color; const n = wrap(g, t, x, y, max, lh * u, 6); y += n * lh * u; };
      if (k === "name") { g.fillStyle = "#17262a"; fit(g, t, L, y, W, 46 * u, TITLE); y += 34 * u; } else if (k === "head") line(20, 600, "#a2301b", 26); else if (k === "contact") { line(16, 400, "#4a585a", 24); g.fillStyle = "#17262a"; g.fillRect(L, y - 8 * u, W, 2 * u); y += 22 * u; }
      else if (k === "h") { y += 14 * u; line(21, 700, "#a2301b", 28); } else if (k === "role") { y += 5 * u; if (d) { g.font = `400 ${16 * u}px ${BODY}`; g.fillStyle = "#4a585a"; g.textAlign = "right"; g.fillText(d, w - L, y); g.textAlign = "left"; } line(18, 700, "#17262a", 25, BODY, L, W - 170 * u); } else if (k === "li") { g.fillStyle = "#a2301b"; g.fillRect(L + 4 * u, y - 9 * u, 6 * u, 6 * u); line(17, 500, "#1d2e32", 23, BODY, L + 22 * u, W - 22 * u); } else line(17, 500, "#1d2e32", 24); }
    if (soft) { g.fillStyle = "rgba(23,38,42,.8)"; g.fillRect(L, y - 14 * u, 9 * u, 18 * u); } return y; };

  // ---- the surefire moment: the opening comes off the rail, the person's own words fly in to meet it, and all of it goes into the press ----
  const TZ = -.6, TICKET = new T.Vector3(X.fit, 2.38, TZ), special = (w, h, y) => { const m = panel(w, h, small ? 340 : 440, () => {}, X.fit, y, TZ); m.visible = m.receiveShadow = false; m.material.emissiveIntensity = .62; return m; };
  const ticket = special(2.1, .5, 2.38), slips = [0, 1, 2, 3].map(i => special(2.1, .33, 1.93 - i * .37)); let star = null, matching = [], dim = 0, dark = false;
  const bits = new T.InstancedMesh(new T.BoxGeometry(.05, .07, .014), new T.MeshStandardMaterial({roughness: .45, metalness: .25, emissive: "#fff", emissiveIntensity: .06}), 90), fall = []; bits.visible = false; bits.frustumCulled = false; scene.add(bits);
  for (let i = 0; i < 90; i++) { bits.setColorAt(i, new T.Color(["#e8b84a", "#f7f1e2", "#c23a22", "#e8b84a"][i % 4])); const a = rand() * Math.PI * 2, v = .7 + rand() * 1.5; fall.push({x: Math.cos(a) * v * 1.25, y: 1.3 + rand() * 2.1, z: rand() * 1.1, r: rand() * 9, s: rand() * 6}); }
  const paintTicket = (j, gold) => (g, w, h) => { g.fillStyle = gold ? "#f0b93c" : "#fffaf0"; g.fillRect(0, 0, w, h); g.strokeStyle = gold ? "#7a4b06" : "#c99a45"; g.lineWidth = w * .008; g.strokeRect(w * .012, w * .012, w * .976, h - w * .024); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = gold ? "#7a2412" : "#8a5d06"; fit(g, gold ? "Sure hit" : [j.company, j.place].filter(Boolean).join(", ") || "This one", w / 2, h * (gold ? .4 : .32), w * .9, h * (gold ? .33 : .15), gold ? TITLE : BODY, gold ? "" : "600"); g.fillStyle = "#17262a"; fit(g, j.title, w / 2, h * (gold ? .65 : .68), w * .9, h * (gold ? .17 : .3), gold ? BODY : TITLE, gold ? "700" : ""); if (gold) fit(g, gold, w / 2, h * .86, w * .9, h * .13, BODY, "500"); };
  const paintSlip = (need, words) => (g, w, h) => { g.fillStyle = "#fffdf6"; g.fillRect(0, 0, w, h); g.fillStyle = "#24683f"; g.fillRect(0, 0, h * .3, h); g.strokeStyle = "#fff"; g.lineWidth = h * .06; g.lineCap = "round"; g.beginPath(); g.moveTo(h * .08, h * .52); g.lineTo(h * .13, h * .6); g.lineTo(h * .22, h * .4); g.stroke(); g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#a2301b"; fit(g, need, h * .42, h * .28, w - h * .55, h * .19, BODY, "700"); g.fillStyle = "#17262a"; g.font = `500 ${h * .22}px ${BODY}`; const s = "“" + words + "”", one = g.measureText(s).width <= w - h * .55; wrap(g, s, h * .42, h * (one ? .66 : .56), w - h * .55, h * .28, 2); };

  // ---- 5. line and door ----
  { const x = X.yours; for (const dx of [-1.9, 1.05]) { rod(M.dark, .045, 2.7, x + dx, 1.35, -2.1); box(M.dark, .5, .06, .4, x + dx, .03, -2.1); } rod(M.trim, .008, 2.95, x - .42, 2.5, -2.1, 0, 0, Math.PI / 2, 6);
    box(M.trim, 1.18, 2.5, .08, x + 2, 1.25, WALL + .05); box(M.red, 1, 2.36, .07, x + 2, 1.2, WALL + .09); box(M.redDark, .74, .7, .03, x + 2, .5, WALL + .14); rod(M.brass, .045, .06, x + 1.6, 1.12, WALL + .17, Math.PI / 2); box(M.brass, .36, .07, .02, x + 2, 1.05, WALL + .14); const g = new T.Mesh(new T.PlaneGeometry(.7, .92), skyMat); g.position.set(x + 2, 1.72, WALL + .135); scene.add(g); box(M.redDark, .035, .92, .02, x + 2, 1.72, WALL + .145); box(M.redDark, .7, .035, .02, x + 2, 1.72, WALL + .145);
    box(M.rubber, 1.2, .02, .6, x + 2, .01, -1.9); box(M.wood, 1.1, .5, .5, x - .4, .25, -2.2); box(M.dark, 1.16, .05, .56, x - .4, .52, -2.2); hotspot("yours", 4.6, 2.8, .8, x + .4, 1.4, -2.3); }
  // ---- rail, crates, lamps ----
  rod(M.brass, .022, 7.9, -1.95, 2.92, -1.15, 0, 0, Math.PI / 2, 12); for (const x of [-5.85, -1.95, 1.95]) rod(M.brass, .012, 1, x, 3.42, -1.15, 0, 0, 0, 8);
  const lamps = STOPS.map(s => { rod(M.iron, .008, .55, s.x, 3.9, -.7, 0, 0, 0, 6); rod(M.dado, .05, .16, s.x, 3.6, -.7, 0, 0, 0, 24, .26); const b = new T.Mesh(new T.SphereGeometry(.07, 14, 10), new T.MeshBasicMaterial({color: "#ffe3a6"})); b.position.set(s.x, 3.5, -.7); scene.add(b); const l = new T.PointLight("#ffd08a", 0, 7, 1.5); l.position.set(s.x, 3.2, -.2); scene.add(l); return {b, l}; });
  for (const [x, y, s] of [[-10.4, .25, .5], [-10.3, .7, .4], [-9.9, .2, .4]]) { box(M.pale, s, s, s, x, y, -2.1, 0, .2); box(M.dark, s + .02, .05, s + .02, x, y, -2.1, 0, .2); }
  for (const x of [1.95, -5.85]) { rod(M.redDark, .15, .22, x, .14, -2.2, 0, 0, 0, 18, .11); for (let i = 0; i < 9; i++) put(new T.ConeGeometry(.05, .5 + rand() * .3, 6), M.felt, x + (rand() - .5) * .2, .5, -2.2 + (rand() - .5) * .2, (rand() - .5) * .8, 0, (rand() - .5) * .9); }
  flush(scene);

  // ---- helper ----
  const helper = group(); { const b = group(helper); put(new T.CapsuleGeometry(.17, .16, 8, 20), M.clay, 0, .36, 0); for (const s of [-1, 1]) { put(new T.SphereGeometry(.026, 12, 10), M.ink, s * .065, .44, .155); rod(M.clay, .042, .15, s * .07, .08, 0); rod(M.clay, .034, .18, s * .2, .32, .03, .4, 0, s * .5); } box(M.felt, .25, .19, .02, 0, .27, .172, -.1); box(M.trim, .1, .06, .012, .03, .27, .186, -.1); flush(b); put(new T.SphereGeometry(.186, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.felt, 0, .52, 0); put(new T.CylinderGeometry(.19, .19, .014, 24), M.felt, 0, .55, .06, .06); put(new T.SphereGeometry(.022, 10, 8), M.felt, 0, .71, 0); flush(b); }
  helper.position.set(X.history + 1.25, 0, -.75);

  // ---- cards and finished sheets ----
  const cards = new Map(), finished = new Map(), cardGeo = new T.PlaneGeometry(.44, .58), miniGeo = new T.PlaneGeometry(.58, .75);
  function paintCard(j){ return (g, w, h) => { g.fillStyle = "#fbf5e4"; g.fillRect(0, 0, w, h); const c = j.fit && MARK[j.fit.call]; g.fillStyle = c || "#c9bfa6"; g.fillRect(0, 0, w, h * .17); g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "alphabetic"; fit(g, j.fit ? j.fit.label : tubes[j.source]?.name || "", 14, h * .12, w - 28, 27, BODY, "700"); g.fillStyle = "#17262a"; g.font = `700 27px ${BODY}`; const n = wrap(g, j.title, 14, h * .29, w - 26, 31, 4); g.fillStyle = "#4a585a"; g.font = `500 22px ${BODY}`; wrap(g, j.company || j.place || "", 14, h * .29 + n * 31 + 8, w - 26, 26, 2); }; }
  function makeCard(j){ const t = tex(228, 300, paintCard(j)), m = new T.Mesh(cardGeo, new T.MeshStandardMaterial({map: t, emissive: "#fff", emissiveMap: t, emissiveIntensity: .25, roughness: .9, side: T.DoubleSide})), g = group(); m.position.y = -.33; m.castShadow = true; g.add(m); const clip = new T.Mesh(new T.BoxGeometry(.06, .09, .04), M.brass); clip.position.y = -.03; g.add(clip); pick(m, {job: j.id}); return {g, m, t, key: "", phase: rand() * 6}; }
  const drop = (o, map, id) => { scene.remove(o.g); const i = pickables.indexOf(o.m); if (i >= 0) pickables.splice(i, 1); o.t.dispose(); o.m.material.dispose(); map.delete(id); };

  // ---- time ----
  const tweens = new Set(); let live = 0, raf = 0, last = 0, dirty = true, dead = false; const cap = [];
  function wake(ms = 60){ live = Math.max(live, performance.now() + ms); if (!raf && !dead && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function tween(ms, step, done, delay = 0){ if (reduced()) { step(1); done?.(); shadow(); wake(); return {}; } const t = {at: performance.now() + delay, ms, step, done}; tweens.add(t); wake(); return t; }
  const shadow = () => { gl.shadowMap.needsUpdate = true; }, move = (o, to, ms = 900, arc = 0, delay = 0, done) => { const a = o.position.clone(); return tween(ms, k => { const v = ease(k); o.position.lerpVectors(a, to, v); o.position.y += Math.sin(v * Math.PI) * arc; dirty = true; }, done, delay); };
  const view = {x: X.history, z: 3.5, y: 1.78, ty: 1.72, yaw: 0}, want = {...view}; let base = 3.5, low = 1.72, focus = null;
  function frame(now){ raf = 0; if (dead) return; const dt = Math.min(.05, (now - last) / 1000); last = now; let busy = false;
    for (const t of tweens) { if (now < t.at) { busy = true; continue; } const k = Math.min(1, (now - t.at) / t.ms); t.step(k); shadow(); if (k >= 1) { tweens.delete(t); t.done?.(); } busy = true; }
    if (keys.size) { want.x = clamp(want.x + ((keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0)) * dt * 5, -9.2, 9.6); want.z = clamp(want.z + ((keys.has("b") ? 1 : 0) - (keys.has("f") ? 1 : 0)) * dt * 3, 1.2, 5.4); busy = true; }
    const s = reduced() ? 1 : 1 - Math.exp(-dt * 4.2); for (const k in want) { const d = want[k] - view[k]; if (Math.abs(d) > .0008) { view[k] += d * s; busy = true; } else view[k] = want[k]; }
    if (press.on || press.speed > .02) { press.speed += ((press.on ? 5.5 : 0) - press.speed) * Math.min(1, dt * 1.6); press.spin += press.speed * dt; press.cyl.rotation.z = press.spin; press.fly.rotation.z = -press.spin * .7; press.gear.rotation.z = -press.spin * 1.5; busy = true; }
    if (busy && !reduced()) for (const c of cards.values()) c.g.rotation.z = Math.sin(now / 700 + c.phase) * .025;
    cam.position.set(view.x, view.y, view.z); cam.rotation.set(0, 0, 0); cam.lookAt(view.x + view.yaw, view.ty, view.z - 5); gl.render(scene, cam); placeSay(); if (busy || now < live) raf = requestAnimationFrame(frame); }

  // ---- looking and walking ----
  const keys = new Set(); let down = null; const ray = new T.Raycaster(), v2 = new T.Vector2();
  function hit(ev){ const r = canvas.getBoundingClientRect(); v2.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(v2, cam); return ray.intersectObjects(pickables.filter(p => p.visible), false).map(h => h.object.userData.hit).sort((a, b) => !!a.stop - !!b.stop)[0]; }
  canvas.addEventListener("pointerdown", ev => { down = {x: ev.clientX, y: ev.clientY, vx: want.x, far: 0}; canvas.setPointerCapture(ev.pointerId); });
  canvas.addEventListener("pointermove", ev => { if (!down) { if (ev.pointerType === "mouse") canvas.style.cursor = hit(ev) ? "pointer" : "grab"; return; } const dx = ev.clientX - down.x; down.far = Math.max(down.far, Math.hypot(dx, ev.clientY - down.y)); if (down.far > 7) { want.x = clamp(down.vx - dx * 6.4 / canvas.clientWidth, -9.2, 9.6); wake(); } });
  const up = ev => { if (!down) return; const tap = down.far <= 7 && ev.type === "pointerup"; down = null; if (!tap) return; const h = hit(ev); if (h?.sheet) onSheet?.(); else if (h?.job) onCard?.(h.job); else if (h?.stop) onStop?.(h.stop); };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  const KEY = {ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r", ArrowUp: "f", w: "f", W: "f", ArrowDown: "b", s: "b", S: "b"};
  canvas.addEventListener("keydown", ev => { const k = KEY[ev.key]; if (k && !ev.metaKey && !ev.ctrlKey) { keys.add(k); wake(); ev.preventDefault(); } }); canvas.addEventListener("keyup", ev => keys.delete(KEY[ev.key])); canvas.addEventListener("blur", () => keys.clear());

  // ---- speech ----
  const bubble = document.getElementById("say"); let sayT = 0; const p3 = new T.Vector3(), one3 = new T.Vector3(1, 1, 1);
  function placeSay(){ if (!bubble || bubble.hidden) return; p3.set(helper.position.x, helper.position.y + .78, helper.position.z).project(cam); const w = canvas.clientWidth, h = canvas.clientHeight, bw = bubble.offsetWidth; const off = p3.x < -1.15 || p3.x > 1.15; bubble.style.opacity = off ? 0 : 1; bubble.style.transform = `translate(${clamp((p3.x + 1) / 2 * w - bw / 2, 8, Math.max(8, w - bw - 8))}px, ${Math.max(8, (1 - p3.y) / 2 * h - bubble.offsetHeight - 6)}px)`; }

  // ---- size, theme ----
  function size(){ const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = clamp(50 + (1.25 - cam.aspect) * 16, 46, 66); cam.updateProjectionMatrix(); base = cam.aspect < .8 ? 3.9 : 3.4; low = w < 560 ? 1.42 : 1.72; if (!focus) want.ty = low; if (!focus) want.z = base; else focus(); wake(); }
  const ro = new ResizeObserver(size); ro.observe(canvas);
  const hemi = new T.HemisphereLight("#fff", "#6b4a2c", 1), sun = new T.DirectionalLight("#fff", 1); sun.position.set(-5, 8, 7); sun.castShadow = true; Object.assign(sun.shadow.camera, {left: -12, right: 12, top: 6, bottom: -6, near: 1, far: 24}); sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 3; scene.add(hemi, sun, sun.target);
  { const env = new T.Scene(), b = (c, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: c, side: T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); }; env.background = new T.Color("#4c5a55"); b("#fff6df", 0, 5, 0, 8, 8); b("#ffffff", -5, 2, 3, 3, 5); b("#ffe2ae", 5, 1, 4, 3, 4); b("#fff1d6", .5, 1, 6, 5, 3); b("#7a4d28", 0, -4, 0, 12, 12); const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(env, .03).texture; pm.dispose(); }
  function lights(){ const k = 1 - dim * .74; hemi.intensity = (dark ? .5 : 1.25) * k; sun.intensity = (dark ? .55 : 2.5) * k; scene.environmentIntensity = (dark ? .28 : .5) * k; lamps.forEach(l => { l.l.intensity = (dark ? 9 : 1.2) * k; }); wake(); }
  function theme(night){ dark = night; scene.background = new T.Color(dark ? "#0e2226" : "#2a7376"); hemi.color.set(dark ? "#8fb0c8" : "#fffaf0"); sun.color.set(dark ? "#9db9dc" : "#fff0d2"); gl.toneMappingExposure = dark ? 1.05 : 1; lights(); lamps.forEach(l => { l.b.material.color.set(dark ? "#ffe7b0" : "#fff6e2"); }); sky.repaint(paintSky(dark)); shadow(); wake(); }

  const flips = {sheet: null}; let printing = false, sheetHome = new T.Vector3(X.tailor, 1.32 + SH / 2, -1.74);
  function look(){ focus = look; want.x = X.tailor; want.ty = want.y = 1.99; const t = Math.tan(cam.fov * Math.PI / 360); want.z = -1.6 + Math.max(.82 / t, .66 / (t * cam.aspect)); wake(); }
  function lookMatch(){ focus = lookMatch; want.x = X.fit; want.ty = want.y = 1.58; const t = Math.tan(cam.fov * Math.PI / 360); want.z = TZ + Math.max(1.22 / t, 1.17 / (t * cam.aspect)); wake(); }
  const mt = (...a) => { const t = tween(...a); matching.push(t); return t; }, fade = (to, ms) => { const a = dim; mt(ms, k => { dim = a + (to - a) * k; lights(); }); };
  const api = {
    /** The lights go down and one opening comes forward. */
    match(j){ api.unmatch(); star = cards.get(j.id) || null; const from = star ? star.g.position.clone().add(new T.Vector3(0, -.33, 0)) : new T.Vector3(X.fit, 2.6, -1.1); if (star) star.g.visible = false; ticket.userData.draw(paintTicket(j)); ticket.userData.job = j; ticket.visible = true; lookMatch(); fade(1, 900); glowLight.position.set(X.fit, 2.3, 1); mt(950, k => { const v = ease(k); ticket.position.lerpVectors(from, TICKET, v); ticket.scale.setScalar(.22 + .78 * v); ticket.rotation.y = (1 - v) * Math.PI * 2; glowLight.intensity = 5 * k; }); },
    /** One thing it asks for, met by the person's own words, which fly over from the history end of the shop. */
    proof(i, need, words){ const s = slips[i]; if (!s) return; s.userData.draw(paintSlip(need, words)); s.visible = true; const y = 1.93 - i * .37; mt(620, k => { const v = ease(k); s.position.set(X.fit - 4.6 * (1 - v), y + Math.sin(v * Math.PI) * .25, TZ + (1 - v) * .5); s.rotation.z = (1 - v) * .5; s.scale.setScalar(1); }, () => mt(260, k => { s.scale.setScalar(1 + Math.sin(k * Math.PI) * .05); })); },
    crown(line){ ticket.userData.draw(paintTicket(ticket.userData.job, line)); fade(0, 500); mt(420, k => { ticket.scale.setScalar(1 + .3 * (1 - ease(k))); }); mt(2400, k => { glowLight.intensity = 5 + 26 * (1 - k); }); if (reduced()) return; const hy = helper.position.y; mt(1300, k => { helper.position.y = hy + Math.abs(Math.sin(k * Math.PI * 3)) * .3 * (1 - k * .4); });
      bits.visible = true; mt(2900, k => { const t = k * 2.9; fall.forEach((f, i) => { bits.setMatrixAt(i, mtx.compose(p3.set(X.fit + f.x * t, Math.max(.02, 2.4 + f.y * t - 2.5 * t * t), TZ + .1 + f.z * t), q.setFromEuler(e.set(f.r + t * f.s, f.r * 2 + t * 3, f.s)), one3)); }); bits.instanceMatrix.needsUpdate = true; }, () => { bits.visible = false; }); },
    /** The opening and the words go into the press. What comes out is made of them. */
    feed(){ api.go("tailor"); const to = new T.Vector3(X.tailor - .1, 1.2, -1.75); [ticket, ...slips].filter(m => m.visible).forEach((m, i) => { const a = m.position.clone(); mt(720, k => { const v = ease(k); m.position.lerpVectors(a, to, v); m.position.y += Math.sin(v * Math.PI) * .5; m.rotation.x = -v * 1.2; m.scale.setScalar(1 - .88 * v); }, () => { m.visible = false; }, i * 70); }); },
    unmatch(){ for (const t of matching) tweens.delete(t); matching = []; for (const m of [ticket, ...slips]) { m.visible = false; m.rotation.set(0, 0, 0); m.scale.setScalar(1); } bits.visible = false; helper.position.y = 0; dim = 0; lights(); glowLight.intensity = 0; if (star) star.g.visible = true; star = null; if (focus === lookMatch) { focus = null; Object.assign(want, {z: base, y: 1.78, ty: low}); } shadow(); wake(); },
    go(id){ focus = null; Object.assign(want, {x: X[id], z: base, y: 1.78, ty: low}); wake(); api.walk(id); },
    look,
    /** Move the helper to a stop. */
    walk(id){ const to = new T.Vector3(X[id] + (id === "yours" ? .2 : 1.25), 0, id === "tailor" ? -.95 : -.75), a = helper.position.clone(), d = a.distanceTo(to); if (d < .1) return; const hops = Math.max(2, Math.round(d / .7)); helper.rotation.y = to.x > a.x ? .7 : -.7; if (helper.tw) tweens.delete(helper.tw); helper.tw = tween(300 + d * 230, k => { helper.position.lerpVectors(a, to, k); helper.position.y = Math.abs(Math.sin(k * Math.PI * hops)) * .13; if (k === 1) helper.rotation.y = -.12; }); },
    say(text, ms = 7000){ if (!bubble) return; clearTimeout(sayT); bubble.textContent = text; bubble.hidden = !text; placeSay(); wake(80); if (text && ms) sayT = setTimeout(() => { bubble.hidden = true; }, ms); },
    history(name){ for (const c of [...letters.children]) { letters.remove(c); c.material[4].map.dispose(); } const word = String(name || "").trim().split(/\s+/)[0].slice(0, 9).toUpperCase(); const w = .21; [...word].forEach((ch, i) => { const t = tex(96, 128, (g, W, H) => { g.fillStyle = ["#e4c391", "#d8b27a", "#e9cda0"][i % 3]; g.fillRect(0, 0, W, H); g.fillStyle = "#a2301b"; g.textAlign = "center"; g.textBaseline = "middle"; fit(g, ch, W / 2, H / 2 + 6, W - 12, 98, TITLE); }); const front = std("#fff", .7, 0, {map: t}), m = new T.Mesh(new T.BoxGeometry(.19, .26, .12), [M.pale, M.pale, M.pale, M.pale, front, M.pale]); m.castShadow = true; m.position.set((i - (word.length - 1) / 2) * w, .13, 0); m.rotation.y = (rand() - .5) * .16; letters.add(m); const y = m.position.y; if (!reduced()) { m.visible = false; tween(480, k => { m.visible = true; m.position.y = y + (1 - k) * (1 - k) * 1.4; }, null, i * 90); } }); shadow(); wake(); },
    sources(on){ for (const id in tubes) { tubes[id].on = id === "paste" || !!on[id]; paintTube(id); } },
    /** Openings, best first. Each hangs where it is in the pipeline. */
    jobs(list, opts = {}){
      const cnt = {}; counts = {found: list.length, fit: {}, line: opts.line || ""}; for (const j of list) { cnt[j.source] = (cnt[j.source] || 0) + 1; if (j.fit) counts.fit[j.fit.call] = (counts.fit[j.fit.call] || 0) + 1; } for (const id in tubes) if (tubes[id].n !== (cnt[id] || 0)) { tubes[id].n = cnt[id] || 0; paintTube(id); } paintBoard();
      const open = list.filter(j => !["ready", "applied", "interview", "closed"].includes(j.stage)), raw = open.filter(j => !j.fit).slice(0, 7), done = open.filter(j => j.fit).slice(0, 7), spot = new Map();
      raw.forEach((j, i) => spot.set(j.id, X.find + 1.45 - i * .49)); done.forEach((j, i) => spot.set(j.id, X.fit - (done.length - 1) * .245 + i * .49));
      for (const [id, c] of cards) if (!spot.has(id)) drop(c, cards, id); let fresh = 0;
      for (const j of open) { if (!spot.has(j.id)) continue; let c = cards.get(j.id); const to = new T.Vector3(spot.get(j.id), 2.9, -1.12), key = (j.fit?.label || "") + j.title; if (!c) { c = makeCard(j); cards.set(j.id, c); c.key = key; if (opts.still) c.g.position.copy(to); else { const tu = tubes[j.source] || tubes.paste; c.g.position.set(tu.x, 3.6, -2.2); c.g.scale.setScalar(.3); const d = fresh++ * 200; tween(520, k => { c.g.position.y = 3.6 - k * k * 2.1; }, () => { tween(700, k => c.g.scale.setScalar(.3 + .7 * k)); move(c.g, to, 800, .1); }, d); } c.to = to; continue; } if (c.key !== key) { c.key = key; c.t.repaint(paintCard(j)); } if (!c.to || !c.to.equals(to)) { c.to = to; if (opts.still) c.g.position.copy(to); else move(c.g, to, 900, .12); } }
      const fin = list.filter(j => j.resume && ["ready", "applied", "interview"].includes(j.stage)).slice(0, 5); for (const [id, f] of finished) if (!fin.some(j => j.id === id)) drop(f, finished, id);
      fin.forEach((j, i) => { let f = finished.get(j.id); const key = j.stage + j.title + (j.resume.at || ""), draw = (g, w, h) => { g.fillStyle = "#fffdf6"; g.fillRect(0, 0, w, h); g.fillStyle = "#17262a"; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = `700 30px ${BODY}`; const n = wrap(g, j.title, 22, 58, w - 44, 34, 3); g.fillStyle = "#a2301b"; g.font = `600 24px ${BODY}`; wrap(g, j.company || "", 22, 66 + n * 34, w - 44, 28, 1); g.fillStyle = "#c9c4b4"; for (let y = 112 + n * 34; y < h - 34; y += 17) g.fillRect(22, y, (w - 44) * (.6 + ((y * 7) % 40) / 100), 5); if (j.stage !== "ready") { g.save(); g.translate(w / 2, h * .66); g.rotate(-.18); g.fillStyle = "rgba(255,253,246,.9)"; g.fillRect(-118, -34, 236, 62); g.strokeStyle = g.fillStyle = "#c23a22"; g.lineWidth = 5; g.strokeRect(-118, -34, 236, 62); g.textAlign = "center"; g.font = `36px ${TITLE}`; g.fillText(j.stage === "applied" ? "Applied" : "Interview", 0, 11); g.restore(); } };
        const at = new T.Vector3(X.yours - 1.55 + i * .64, 2.5, -2.05); if (!f) { const t = tex(300, 388, draw), m = new T.Mesh(miniGeo, new T.MeshStandardMaterial({map: t, emissive: "#fff", emissiveMap: t, emissiveIntensity: .25, roughness: .95, side: T.DoubleSide})), g = group(); m.position.y = -.4; m.castShadow = true; g.add(m); for (const dx of [-.2, .2]) { const c = new T.Mesh(new T.BoxGeometry(.035, .11, .03), M.pale); c.position.set(dx, -.02, 0); g.add(c); } pick(m, {job: j.id}); f = {g, m, t, key}; finished.set(j.id, f); if (opts.still) g.position.copy(at); else { g.position.set(X.tailor + .6, 2.4, -1.4); move(g, at, 1500, .35); } } else { if (f.key !== key) { f.key = key; f.t.repaint(draw); } if (!f.g.position.equals(at)) move(f.g, at, 500); } });
      shadow(); wake(400);
    },
    ring(){ if (reduced()) return; glowLight.position.set(X.tailor + .5, 2.7, -.6); glowLight.intensity = 0; tween(2600, k => { bell.rotation.z = Math.sin(k * 34) * .55 * (1 - k); glowLight.intensity = Math.sin(Math.min(1, k * 2.2) * Math.PI / 2) * (1 - k) * 34; }, () => { bell.rotation.z = 0; glowLight.intensity = 0; }); },
    /** The press turns while Claude writes. The sheet rises as far as the writing has got. */
    start(){ press.on = true; printing = true; sheet.visible = true; sheet.position.set(sheetHome.x, sheetHome.y - SH + .06, -1.74); sheet.rotation.set(0, 0, 0); sheetTex.repaint(paintRows([], true)); wake(); },
    write(rows, k){ sheetTex.repaint(paintRows(rows, true)); const y = sheetHome.y - SH + .06 + (SH - .06) * clamp(k, 0, 1); if (reduced()) sheet.position.y = y; else { const a = sheet.position.y; if (flips.sheet) tweens.delete(flips.sheet); flips.sheet = tween(500, t => { sheet.position.y = a + (y - a) * t; }); } wake(); },
    finish(rows){ press.on = false; printing = false; sheet.visible = true; if (flips.sheet) tweens.delete(flips.sheet); sheetTex.repaint(paintRows(rows)); const a = sheet.position.y; if (reduced()) { press.speed = 0; sheet.position.set(sheetHome.x, sheetHome.y, -1.6); } else tween(700, k => { sheet.position.y = a + (sheetHome.y - a) * ease(k); sheet.position.z = -1.74 + .14 * k; }); shadow(); wake(); },
    show(rows){ if (printing) return; sheet.visible = true; sheetTex.repaint(paintRows(rows)); sheet.position.set(sheetHome.x, sheetHome.y, -1.6); shadow(); wake(); },
    clear(){ press.on = false; printing = false; sheet.visible = false; shadow(); wake(); },
    theme, size, repaint(){ painted.forEach(f => f()); for (const c of cards.values()) c.t.repaint(); wake(); },
    dispose(){ dead = true; ro.disconnect(); cancelAnimationFrame(raf); gl.dispose(); },
    probe: () => ({calls: gl.info.render.calls, tris: gl.info.render.triangles, cards: cards.size, finished: finished.size, sheet: sheet.visible, ticket: ticket.visible, slips: slips.filter(s => s.visible).length, dim: +dim.toFixed(2), x: +want.x.toFixed(2), idle: !raf, pressing: !!press.on, tubes: Object.fromEntries(Object.entries(tubes).map(([k, t]) => [k, t.n]))}),
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  for (const id in tubes) paintTube(id); paintBoard(); size(); return api;
}
