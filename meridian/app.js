/* Meridian viewer. The world is z-up: plan coordinates are (x, y), heights are z.
 * All buildings are merged into one mesh; changing state only rewrites colours. */

const STATUS_COLOUR = {
  occupied:       0x7f5cd0,
  partial:        0x553f8c,
  largely_vacant: 0x372a58,
  vacant:         0x251d3a,
};

const TYPO_COLOUR = {
  podium_tower:     0x7c8cff,
  perimeter_block:  0x9a72ee,
  shophouse_lane:   0xe08ad0,
  souq_spine:       0xffc3e6,
  courtyard_low:    0xb9a6e8,
  commercial_strip: 0x4fb3e8,
  civic_open:       0x6fe0d0,
};

const ERA_COLOUR = { 1: 0xffc3e6, 2: 0xd07fd8, 3: 0x8f6cf0, 4: 0x5b7cff };

const REGIME_COLOUR = {
  standard:         0x43366a,
  opacity_reserve:  0xb48cff,
  apparition_venue: 0xff8fcf,
};

const VACANT_MIX = 0x241b38;

// The plant carries its OWN variable. Occupancy runs down across the states
// and utilisation runs up, so the plant is never coloured on the city's
// scale: a busy server hall painted "occupied" would make an emptying city
// look like a filling one.
const PLANT_COLD = 0x3d3458;
const PLANT_HOT = 0xff8fcf;

// Declared before init() runs.
const orbit = { target: null, theta: -2.2, phi: 0.95, r: 1400 };

let CITY = null;
let scene, camera, renderer, mesh, raycaster, ground;
let baseColour = null;      // Float32Array, per vertex
let vertStruct = null;      // Int32Array, per vertex -> structure index
let structVerts = [];       // structure index -> [start, count]
let plantMesh = null;
let vertPlant = null;       // Int32Array, per vertex -> plant index
let plantVerts = [];
let plantColour = null;
let state = { stage: 1, scenario: "baseline", colourBy: "occupancy",
              picked: null, pickedPlant: null, showPlant: true };

/* ---------------------------------------------------------------- geometry */

function shapeFor(poly) {
  const s = new THREE.Shape();
  poly.out.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  (poly.holes || []).forEach((h) => {
    const p = new THREE.Path();
    h.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    s.holes.push(p);
  });
  return s;
}

// Normals are recomputed over the merged result.
function mergePositions(parts) {
  let total = 0;
  const flat = parts.map((g) => {
    const p = (g.index ? g.toNonIndexed() : g).attributes.position.array;
    total += p.length;
    return p;
  });
  const out = new Float32Array(total);
  let at = 0;
  flat.forEach((p) => { out.set(p, at); at += p.length; });
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(out, 3));
  return geom;
}

function buildGeometry() {
  const parts = [];
  structVerts = new Array(CITY.structures.length);
  let cursor = 0;

  CITY.structures.forEach((s, si) => {
    let n = 0;
    s.polys.forEach((poly) => {
      if (!poly.out || poly.out.length < 3) return;
      const g = new THREE.ExtrudeGeometry(shapeFor(poly), {
        depth: Math.max(s.h, 0.5), bevelEnabled: false, curveSegments: 1,
      });
      const nonIndexed = g.index ? g.toNonIndexed() : g;
      parts.push(nonIndexed);
      n += nonIndexed.attributes.position.count;
    });
    structVerts[si] = [cursor, n];
    cursor += n;
  });

  const all = mergePositions(parts);
  const total = all.attributes.position.count;

  vertStruct = new Int32Array(total);
  structVerts.forEach(([start, count], si) => {
    for (let i = start; i < start + count; i++) vertStruct[i] = si;
  });

  baseColour = new Float32Array(total * 3);
  all.setAttribute("color", new THREE.BufferAttribute(baseColour, 3));
  all.computeVertexNormals();
  return all;
}

function buildPlantGeometry() {
  const items = CITY.plant || [];
  if (!items.length) return null;
  const parts = [];
  plantVerts = new Array(items.length);
  let cursor = 0;
  items.forEach((p, pi) => {
    let n = 0;
    p.polys.forEach((poly) => {
      if (!poly.out || poly.out.length < 3) return;
      const g = new THREE.ExtrudeGeometry(shapeFor(poly), {
        depth: Math.max(p.h, 0.5), bevelEnabled: false, curveSegments: 1,
      });
      // Roof-mounted masts start at their host's parapet. Extrude always
      // builds from z=0, so the whole solid is lifted after the fact.
      if (p.z0) g.translate(0, 0, p.z0);
      const ni = g.index ? g.toNonIndexed() : g;
      parts.push(ni);
      n += ni.attributes.position.count;
    });
    plantVerts[pi] = [cursor, n];
    cursor += n;
  });
  const all = mergePositions(parts);
  const total = all.attributes.position.count;
  vertPlant = new Int32Array(total);
  plantVerts.forEach(([start, count], pi) => {
    for (let i = start; i < start + count; i++) vertPlant[i] = pi;
  });
  plantColour = new Float32Array(total * 3);
  all.setAttribute("color", new THREE.BufferAttribute(plantColour, 3));
  all.computeVertexNormals();
  return all;
}

/* ------------------------------------------------------------- colouring */

function mix(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return [
    (ar + (br - ar) * t) / 255,
    (ag + (bg - ag) * t) / 255,
    (ab + (bb - ab) * t) / 255,
  ];
}

function statusOf(occ) {
  for (const [cut, name] of CITY.status_bands) if (occ >= cut) return name;
  return "vacant";
}

function colourFor(s, si) {
  const occ = CITY.occupancy[state.scenario][state.stage][si];
  switch (state.colourBy) {
    case "typology":
      return mix(TYPO_COLOUR[s.typ] || 0x888888, VACANT_MIX, 1 - occ);
    case "era":
      return mix(ERA_COLOUR[s.era] || 0x888888, VACANT_MIX, 1 - occ);
    case "regime": {
      const r = regimeOf(s, si, occ);
      return mix(REGIME_COLOUR[r], 0xffffff, 0);
    }
    default:
      return mix(STATUS_COLOUR[statusOf(occ)], 0x000000, 0);
  }
}

// The viewer does not receive a regime column; it re-derives the two special
// cases from what it does have, so the data stays small and the rules stay
// in one place.
function regimeOf(s, si, occ) {
  const op = CITY.rules.opacity;
  const ap = CITY.rules.apparition;
  if (op && state.stage >= op.from_stage && op.eras.includes(s.era) && occ > 0.999)
    return "opacity_reserve";
  if (ap && CITY.venues[state.scenario] &&
      (CITY.venues[state.scenario][state.stage] || []).includes(si))
    return "apparition_venue";
  return "standard";
}

function plantUtil(pi) {
  const u = CITY.plant_utilisation || {};
  const a = (u[state.scenario] || {})[state.stage];
  return a ? a[pi] : 0;
}

function repaint() {
  CITY.structures.forEach((s, si) => {
    const [start, count] = structVerts[si];
    const [r, g, b] = colourFor(s, si);
    for (let i = start; i < start + count; i++) {
      baseColour[i * 3] = r;
      baseColour[i * 3 + 1] = g;
      baseColour[i * 3 + 2] = b;
    }
  });
  mesh.geometry.attributes.color.needsUpdate = true;

  if (plantMesh) {
    (CITY.plant || []).forEach((p, pi) => {
      const [start, count] = plantVerts[pi];
      const [r, g, b] = mix(PLANT_COLD, PLANT_HOT, plantUtil(pi));
      for (let i = start; i < start + count; i++) {
        plantColour[i * 3] = r;
        plantColour[i * 3 + 1] = g;
        plantColour[i * 3 + 2] = b;
      }
    });
    plantMesh.geometry.attributes.color.needsUpdate = true;
    plantMesh.visible = state.showPlant;
  }
  updateLedger();
  updateLegend();
}

const hex = (n) => "#" + n.toString(16).padStart(6, "0");
function updateLegend() {
  const sets = {
    occupancy: STATUS_COLOUR, typology: TYPO_COLOUR, regime: REGIME_COLOUR,
    era: Object.fromEntries(Object.entries(ERA_COLOUR).map(([k, v]) =>
      [(CITY.structures.find((s) => s.era === +k) || {}).era_key || k, v])),
  };
  document.getElementById("legend").innerHTML = Object.entries(sets[state.colourBy])
    .map(([k, v]) => `<li><i style="background:${hex(v)}"></i>${k.replace(/_/g, " ")}</li>`).join("");
}

/* ------------------------------------------------------------------- init */

function init(data) {
  CITY = data;
  const [ex, ey] = CITY.extent;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0712);
  scene.fog = new THREE.Fog(0x0b0712, ex * 1.3, ex * 3.2);

  camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 1, ex * 8);
  camera.up.set(0, 0, 1);                 // Z-up: see the note at the top
  orbit.target = new THREE.Vector3(ex / 2, ey / 2, 0);
  orbit.r = Math.max(ex, ey) * (innerWidth < innerHeight ? 2.1 : 1.22);
  orbit.phi = 0.62;
  // Lift the city clear of the controls along the bottom edge.
  const lift = () => camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.05, innerWidth, innerHeight);
  lift(); addEventListener("resize", lift);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  document.getElementById("stage").appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.62));
  const key = new THREE.DirectionalLight(0xffffff, 0.75);
  key.position.set(ex * 0.8, -ey * 0.9, Math.max(ex, ey));
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.25);
  fill.position.set(-ex, ey * 0.4, ey * 0.5);
  scene.add(fill);

  // Large enough that its edge is always past the fog.
  ground = new THREE.Mesh(
    new THREE.PlaneGeometry(ex * 14, ey * 14),
    new THREE.MeshBasicMaterial({ color: 0x0f0a19 })
  );
  ground.position.set(ex / 2, ey / 2, -0.4);
  scene.add(ground);

  const streets = new THREE.Group();
  const smat = new THREE.LineBasicMaterial({ color: 0x2c2140 });
  CITY.streets.forEach((st) => {
    const pts = st.pts.map(([x, y]) => new THREE.Vector3(x, y, 0.2));
    streets.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), smat));
  });
  scene.add(streets);

  mesh = new THREE.Mesh(
    buildGeometry(),
    new THREE.MeshLambertMaterial({ vertexColors: true })
  );
  scene.add(mesh);

  const pg = buildPlantGeometry();
  if (pg) {
    plantMesh = new THREE.Mesh(
      pg, new THREE.MeshLambertMaterial({ vertexColors: true })
    );
    scene.add(plantMesh);
  }

  raycaster = new THREE.Raycaster();
  buildUI();
  repaint();
  bindControls();
  animate();
}

/* --------------------------------------------------------------- controls */

function bindControls() {
  const el = renderer.domElement;
  const held = new Map();
  let moved = 0, gap = 0;
  const zoom = (k) => { orbit.r = Math.max(60, Math.min(CITY.extent[0] * 4, orbit.r * k)); };
  const spread = () => { const [p, q] = [...held.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };

  el.addEventListener("pointerdown", (e) => {
    if (!held.size) moved = 0;
    held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (held.size === 2) gap = spread();
  });
  const drop = (e) => held.delete(e.pointerId);
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  addEventListener("pointermove", (e) => {
    const p = held.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (held.size === 2) { const g = spread(); if (g) zoom(gap / g); gap = g; return; }
    orbit.theta -= dx * 0.005;
    orbit.phi = Math.max(0.12, Math.min(1.52, orbit.phi + dy * 0.005));
  });
  el.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoom(1 + e.deltaY * 0.0012);
  }, { passive: false });

  el.addEventListener("click", (e) => {
    if (moved > 6) return;
    const r = el.getBoundingClientRect();
    const m = new THREE.Vector2(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1
    );
    raycaster.setFromCamera(m, camera);
    const targets = plantMesh && state.showPlant ? [mesh, plantMesh] : [mesh];
    const hit = raycaster.intersectObjects(targets, false)[0];
    state.picked = null;
    state.pickedPlant = null;
    if (hit && hit.object === plantMesh) state.pickedPlant = vertPlant[hit.face.a];
    else if (hit) state.picked = vertStruct[hit.face.a];
    updateInspector();
  });

  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
}

function animate() {
  requestAnimationFrame(animate);
  camera.position.set(
    orbit.target.x + orbit.r * Math.cos(orbit.phi) * Math.cos(orbit.theta),
    orbit.target.y + orbit.r * Math.cos(orbit.phi) * Math.sin(orbit.theta),
    orbit.target.z + orbit.r * Math.sin(orbit.phi)
  );
  camera.lookAt(orbit.target);
  renderer.render(scene, camera);
}

/* --------------------------------------------------------------------- UI */

function buildUI() {
  const tabs = document.getElementById("stages");
  CITY.stages.forEach((st) => {
    const b = document.createElement("button");
    b.textContent = st.name.replace(/ City$/, "").replace(/ \/ .*/, "");
    b.setAttribute("aria-pressed", st.id === state.stage);
    b.dataset.stage = st.id;
    b.onclick = () => {
      state.stage = st.id;
      [...tabs.children].forEach((c) => c.setAttribute("aria-pressed", +c.dataset.stage === st.id));
      repaint(); updateInspector();
    };
    tabs.appendChild(b);
  });

  const sc = document.getElementById("scenario");
  Object.entries(CITY.scenarios).forEach(([k, label]) => {
    const o = document.createElement("option");
    o.value = k; o.textContent = label;
    if (k === state.scenario) o.selected = true;
    sc.appendChild(o);
  });
  sc.onchange = () => { state.scenario = sc.value; repaint(); updateInspector(); };

  const cb = document.getElementById("colourby");
  cb.onchange = () => { state.colourBy = cb.value; repaint(); };

  const pl = document.getElementById("showplant");
  if (pl) {
    pl.disabled = !(CITY.plant || []).length;
    pl.onchange = () => {
      state.showPlant = pl.checked;
      if (plantMesh) plantMesh.visible = pl.checked;
      if (!pl.checked) { state.pickedPlant = null; updateInspector(); }
    };
  }
}

function fmt(n, d = 0) {
  return n == null ? "—" : Number(n).toLocaleString(undefined,
    { minimumFractionDigits: d, maximumFractionDigits: d });
}

function prov(field) {
  const p = CITY.provenance[field];
  if (!p) return "";
  const tip = { specified: "we chose this", derived: "computed from geometry",
                scenario: "an assumption, not a forecast" }[p];
  return `<span class="p ${p}" title="${tip}">${p}</span>`;
}

function updateLedger() {
  const row = CITY.ledger.find(
    (r) => r.scenario === state.scenario && r.stage === state.stage);
  if (!row) return;
  document.getElementById("occupied").textContent = `${(row.occupancy * 100).toFixed(0)}% occupied`;
  document.getElementById("ledger").innerHTML = `
    <table>
      <tr><td>floorspace</td><td>${fmt(row.floorspace_total_m2)} m²</td><td>${prov("floorspace_total_m2")}</td></tr>
      <tr><td>active</td><td>${fmt(row.active_m2)} m²</td><td>${prov("active_m2")}</td></tr>
      <tr><td>vacant</td><td>${fmt(row.vacant_m2)} m²</td><td>${prov("vacant_m2")}</td></tr>
      <tr><td>standing</td><td>${fmt(row.structures_standing)}</td><td>${prov("structures_standing")}</td></tr>
      <tr><td>apparition venues</td><td>${fmt(row.apparition_venues)}</td><td>${prov("apparition_venues")}</td></tr>
      <tr><td>in opacity reserve</td><td>${fmt(row.opacity_reserve_structures)}</td><td>${prov("opacity_reserve_structures")}</td></tr>
      ${plantRow()}
    </table>`;
}

// The plant is deliberately NOT part of the occupancy figures above it — it
// is infrastructure, not lettable floorspace — so it is reported on its own
// line, in its own units.
function plantRow() {
  const items = CITY.plant || [];
  if (!items.length) return "";
  let cap = 0, use = 0;
  items.forEach((p, pi) => { cap += p.fs; use += p.fs * plantUtil(pi); });
  if (!cap) return "";
  return `<tr class="hl"><td>plant in use</td><td>${(use / cap * 100).toFixed(0)}% of ` +
         `${fmt(cap)} m²</td><td>${prov("utilisation")}</td></tr>`;
}

function updateInspector() {
  const box = document.getElementById("inspector");
  box.parentNode.hidden = false;
  if (state.picked != null || state.pickedPlant != null) document.querySelector("details").open = false;
  if (state.pickedPlant != null) {
    const p = CITY.plant[state.pickedPlant];
    const u = plantUtil(state.pickedPlant);
    box.innerHTML = `
      <h3>${p.id}</h3>
      <p class="sub">${p.kind.replace(/_/g, " ")} · the plant</p>
      <table>
        <tr><td>height</td><td>${fmt(p.h, 1)} m</td><td>${prov("height_m")}</td></tr>
        <tr><td>floorspace</td><td>${fmt(p.fs)} m²</td><td>${prov("floorspace_m2")}</td></tr>
        <tr><td>footprint</td><td>${fmt(p.fp)} m²</td><td>${prov("footprint_m2")}</td></tr>
        <tr><td>floors</td><td>${fmt(p.floors)}</td><td>${prov("floors")}</td></tr>
        <tr><td>mounting</td><td>${p.mount === "roof"
          ? "roof of " + p.host : "ground"}</td><td>${prov("mounts_on")}</td></tr>
        <tr class="hl"><td>utilisation</td><td>${(u * 100).toFixed(0)}%</td><td>${prov("utilisation")}</td></tr>
        <tr><td>in use</td><td>${fmt(p.fs * u)} m²</td><td>${prov("in_use_m2")}</td></tr>
        <tr><td>idle</td><td>${fmt(p.fs * (1 - u))} m²</td><td>${prov("idle_m2")}</td></tr>
      </table>
      <p class="hint">Outside the city's occupancy ledger: infrastructure,
      not lettable floorspace.</p>`;
    return;
  }
  if (state.picked == null) {
    box.parentNode.hidden = true;
    return;
  }
  const si = state.picked;
  const s = CITY.structures[si];
  const occ = CITY.occupancy[state.scenario][state.stage][si];
  const reg = regimeOf(s, si, occ);
  box.innerHTML = `
    <h3>${s.id}</h3>
    <p class="sub">${s.typ.replace(/_/g, " ")} · ${s.form.replace(/_/g, " ")}</p>
    <table>
      <tr><td>era</td><td>${s.era} · ${s.era_key}</td><td>${prov("era")}</td></tr>
      ${s.transition ? `<tr><td>seam</td><td>${s.grain.replace(/_/g, " ")} grain</td><td>${prov("transition")}</td></tr>` : ""}
      <tr><td>height</td><td>${fmt(s.h, 1)} m</td><td>${prov("height_m")}</td></tr>
      <tr><td>floorspace</td><td>${fmt(s.fs)} m²</td><td>${prov("floorspace_m2")}</td></tr>
      <tr><td>footprint</td><td>${fmt(s.fp)} m²</td><td>${prov("footprint_m2")}</td></tr>
      <tr><td>units</td><td>${fmt(s.nu)}</td><td>${prov("n_units")}</td></tr>
      <tr><td>FAR</td><td>${fmt(s.far, 2)}</td><td>${prov("far")}</td></tr>
      <tr class="hl"><td>occupancy</td><td>${(occ * 100).toFixed(1)}%</td><td>${prov("occupancy")}</td></tr>
      <tr><td>status</td><td>${statusOf(occ).replace(/_/g, " ")}</td><td>${prov("status")}</td></tr>
      <tr><td>regime</td><td>${reg.replace(/_/g, " ")}</td><td>${prov("regime")}</td></tr>
    </table>`;
}



document.getElementById("close").onclick = () => {
  state.picked = state.pickedPlant = null; updateInspector();
};
document.querySelector("details").addEventListener("toggle", (e) => {
  if (e.target.open) { state.picked = state.pickedPlant = null; updateInspector(); }
});
fetch("city.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((d) => { init(d); document.getElementById("loading").remove(); })
  .catch((e) => { console.error(e); document.getElementById("loading").textContent = "The model could not load. Please refresh the page."; });
