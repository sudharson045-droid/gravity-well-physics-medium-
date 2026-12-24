const canvas = document.getElementById("spaceCanvas");
const ctx = canvas.getContext("2d");

const gravitySlider = document.getElementById("gravitySlider");
const gridToggle = document.getElementById("gridToggle");
const clearBtn = document.getElementById("clearBtn");
const energyText = document.getElementById("energyText");
const energyFill = document.getElementById("energyFill");
const scoreText = document.getElementById("scoreText");
const levelTitle = document.getElementById("levelTitle");
const levelObjective = document.getElementById("levelObjective");
const menuOverlay = document.getElementById("menuOverlay");
const menuTitle = document.getElementById("menuTitle");
const menuSubtitle = document.getElementById("menuSubtitle");
const instructionsBox = document.getElementById("instructionsBox");
const startBtn = document.getElementById("startBtn");
const resumeBtn = document.getElementById("resumeBtn");
const restartBtn = document.getElementById("restartBtn");
const instructionsBtn = document.getElementById("instructionsBtn");
const pauseBtn = document.getElementById("pauseBtn");
const soundBtn = document.getElementById("soundBtn");
const menuSoundBtn = document.getElementById("menuSoundBtn");

let width = 0;
let height = 0;
let time = 0;

const stars = [];
const planets = [];
const asteroids = [];
const obstacles = [];
const collectibles = [];

let score = 0;
let currentLevelIndex = 0;
let gameWon = false;
let isPaused = true;
let hasStarted = false;
let soundEnabled = true;
let audioCtx = null;

function playSound(type) {
  if (!soundEnabled) return;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === "collect") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.14);
  } else if (type === "pulse") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.22);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.start(now);
    osc.stop(now + 0.24);
  } else if (type === "hit") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.15);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.start(now);
    osc.stop(now + 0.16);
  } else if (type === "levelUp") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554, now + 0.08);
    osc.frequency.setValueAtTime(659, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}

const escapePortal = {
  x: 0,
  y: 0,
  radius: 26,
};

const levels = [
  {
    name: "Level 1: Gravity Basics",
    objective: "Collect 50 points. Use WASD/Arrows to fly, Space to Boost, E for Pulse.",
    targetScore: 50,
    levelReward: 50,
    gravityMass: 650,
    asteroidCount: 8,
    planetCount: 2,
  },
  {
    name: "Level 2: Planetary Attraction",
    objective: "Collect 120 points across overlapping planetary gravity fields!",
    targetScore: 120,
    levelReward: 100,
    gravityMass: 950,
    asteroidCount: 14,
    planetCount: 4,
  },
  {
    name: "Level 3: Asteroid Challenge",
    objective: "Collect 200 points while navigating dense, fast-moving asteroid swarms!",
    targetScore: 200,
    levelReward: 150,
    gravityMass: 1200,
    asteroidCount: 24,
    planetCount: 4,
    wellCount: 1,
  },
  {
    name: "Level 4: Multiple Gravity Wells",
    objective: "Collect 300 points while navigating twin black holes!",
    targetScore: 300,
    levelReward: 200,
    gravityMass: 1000,
    asteroidCount: 22,
    planetCount: 4,
    wellCount: 2,
  },
  {
    name: "Level 5: Black Hole Escape",
    objective: "Reach the glowing Escape Portal on the right while resisting the supermassive black hole!",
    targetScore: Infinity,
    levelReward: 500,
    gravityMass: 1750,
    asteroidCount: 28,
    planetCount: 4,
    wellCount: 1,
    isEscapeLevel: true,
  },
];

const keys = new Set();

const player = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  angle: -Math.PI / 2,
  radius: 12,
  mass: 2.5,
  thrust: 0.18,
  boostThrust: 0.42,
  turnSpeed: 0.065,
  friction: 0.985,
  thrusting: false,
  boosting: false,
  energy: 100,
  maxEnergy: 100,
};

const gravityWells = [];

const gravityWell = {
  x: 0,
  y: 0,
  radius: 34,
  fieldRadius: 360,
  mass: Number(gravitySlider.value),
};

let dragStart = null;
let dragCurrent = null;

function initGravityWells() {
  gravityWells.length = 0;
  const wellCount = levels[currentLevelIndex].wellCount || 1;
  const mass = Number(gravitySlider.value);

  if (wellCount === 1) {
    const isEscape = Boolean(levels[currentLevelIndex].isEscapeLevel);
    gravityWells.push({
      x: width * 0.5,
      y: height * 0.5,
      radius: isEscape ? 42 : 34,
      fieldRadius: isEscape ? 460 : 360,
      mass,
    });
  } else {
    gravityWells.push(
      {
        x: width * 0.36,
        y: height * 0.45,
        radius: 30,
        fieldRadius: 310,
        mass,
      },
      {
        x: width * 0.64,
        y: height * 0.55,
        radius: 30,
        fieldRadius: 310,
        mass,
      }
    );
  }

  gravityWell.x = gravityWells[0].x;
  gravityWell.y = gravityWells[0].y;
  gravityWell.mass = mass;
}

function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
  initGravityWells();
  escapePortal.x = width * 0.88;
  escapePortal.y = height * 0.5;
  if (player.x === 0 && player.y === 0) {
    resetPlayer();
  }
  initStars();
  initPlanets();
  initObstacles();
  initCollectibles();
}

function initStars() {
  stars.length = 0;
  const count = Math.floor((width * height) / 4200);
  const colors = ["#ffffff", "#e0f2fe", "#fef3c7", "#ddd6fe", "#bae6fd"];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.6 + 0.3,
      alpha: Math.random() * 0.7 + 0.25,
      twinkleSpeed: Math.random() * 0.03 + 0.01,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

function initPlanets() {
  planets.length = 0;
  const allPlanets = [
    {
      x: width * 0.18,
      y: height * 0.26,
      radius: 46,
      mass: 260,
      fieldRadius: 170,
      baseColor: "#3b82f6",
      shadeColor: "#1e3a8a",
      atmosphere: "rgba(96, 165, 250, 0.28)",
      hasRing: false,
      bands: ["#60a5fa", "#2563eb", "#1d4ed8"],
    },
    {
      x: width * 0.82,
      y: height * 0.24,
      radius: 62,
      mass: 420,
      fieldRadius: 220,
      baseColor: "#f59e0b",
      shadeColor: "#78350f",
      atmosphere: "rgba(251, 191, 36, 0.22)",
      hasRing: true,
      ringColor: "rgba(253, 230, 138, 0.45)",
      ringTilt: -0.35,
      bands: ["#fbbf24", "#d97706", "#b45309"],
    },
    {
      x: width * 0.78,
      y: height * 0.78,
      radius: 30,
      mass: 140,
      fieldRadius: 120,
      baseColor: "#ec4899",
      shadeColor: "#831843",
      atmosphere: "rgba(244, 114, 182, 0.25)",
      hasRing: false,
      bands: ["#f472b6", "#db2777"],
    },
    {
      x: width * 0.26,
      y: height * 0.76,
      radius: 52,
      mass: 340,
      fieldRadius: 195,
      baseColor: "#10b981",
      shadeColor: "#064e3b",
      atmosphere: "rgba(52, 211, 153, 0.26)",
      hasRing: false,
      bands: ["#34d399", "#059669", "#047857"],
    },
  ];

  const count = levels[currentLevelIndex].planetCount;
  for (let i = 0; i < Math.min(count, allPlanets.length); i++) {
    planets.push(allPlanets[i]);
  }
}

function createAsteroid(x, y, vx, vy, radius, color) {
  const sides = 7 + Math.floor(Math.random() * 4);
  const vertices = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2;
    const r = radius * (0.7 + Math.random() * 0.5);
    vertices.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  }
  return {
    x,
    y,
    vx,
    vy,
    radius,
    mass: radius * 0.8,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.05,
    vertices,
    trail: [],
    color,
  };
}

function spawnCollectible(forcedType) {
  const types = ["star", "star", "crystal", "crystal", "bonus"];
  const type = forcedType || types[Math.floor(Math.random() * types.length)];
  const margin = 60;
  let x = margin + Math.random() * (width - margin * 2);
  let y = margin + Math.random() * (height - margin * 2);

  // Keep away from the central gravity well
  const dx = x - gravityWell.x;
  const dy = y - gravityWell.y;
  if (Math.hypot(dx, dy) < gravityWell.radius + 70) {
    x = gravityWell.x + (dx >= 0 ? 110 : -110);
    y = gravityWell.y + (dy >= 0 ? 110 : -110);
  }

  collectibles.push({
    x,
    y,
    type,
    radius: type === "bonus" ? 11 : 9,
    phase: Math.random() * Math.PI * 2,
  });
}

function initCollectibles() {
  collectibles.length = 0;
  for (let i = 0; i < 8; i++) {
    spawnCollectible();
  }
}

function drawCollectibles() {
  for (const c of collectibles) {
    const bob = Math.sin(time * 0.05 + c.phase) * 3;
    ctx.save();
    ctx.translate(c.x, c.y + bob);

    if (c.type === "star") {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? c.radius : c.radius * 0.45;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else if (c.type === "crystal") {
      ctx.fillStyle = "#22d3ee";
      ctx.strokeStyle = "#cffafe";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -c.radius);
      ctx.lineTo(c.radius * 0.7, 0);
      ctx.lineTo(0, c.radius);
      ctx.lineTo(-c.radius * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = "#e879f9";
      ctx.beginPath();
      ctx.arc(0, 0, c.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(232, 121, 249, 0.6)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, c.radius * 1.15, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function initObstacles() {
  obstacles.length = 0;
  const positions = [
    { x: width * 0.35, y: height * 0.72, radius: 26 },
    { x: width * 0.62, y: height * 0.22, radius: 22 },
    { x: width * 0.14, y: height * 0.62, radius: 30 },
    { x: width * 0.88, y: height * 0.52, radius: 24 },
  ];

  for (const pos of positions) {
    const sides = 9;
    const vertices = [];
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2;
      const r = pos.radius * (0.78 + Math.random() * 0.34);
      vertices.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
    }
    obstacles.push({
      x: pos.x,
      y: pos.y,
      radius: pos.radius,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.006,
      vertices,
    });
  }
}

function drawObstacles() {
  for (const obs of obstacles) {
    obs.rot += obs.rotSpeed;
    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.rotate(obs.rot);

    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    obs.vertices.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}

function spawnInitialAsteroids() {
  asteroids.length = 0;
  const count = levels[currentLevelIndex].asteroidCount;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const dist = 140 + Math.random() * 170;
    const speed = Math.sqrt(gravityWell.mass / dist) * 1.15;
    const radius = Math.random() * 3.5 + 2.5;
    asteroids.push(
      createAsteroid(
        gravityWell.x + Math.cos(angle) * dist,
        gravityWell.y + Math.sin(angle) * dist,
        -Math.sin(angle) * speed,
        Math.cos(angle) * speed,
        radius,
        `hsl(${190 + Math.random() * 60}, 85%, 72%)`
      )
    );
  }
}

function spawnPlanetaryOrbiters() {
  for (const p of planets) {
    const orbiterCount = 3;
    for (let i = 0; i < orbiterCount; i++) {
      const angle = (i / orbiterCount) * Math.PI * 2 + Math.random() * 0.5;
      const dist = p.radius + 26 + i * 16;
      const speed = Math.sqrt(p.mass / dist);
      const radius = 2.5 + Math.random() * 1.5;
      asteroids.push(
        createAsteroid(
          p.x + Math.cos(angle) * dist,
          p.y + Math.sin(angle) * dist,
          -Math.sin(angle) * speed,
          Math.cos(angle) * speed,
          radius,
          p.bands[0] || "#e2e8f0"
        )
      );
    }
  }
}

function drawBackground() {
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    40,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.75
  );
  bgGrad.addColorStop(0, "#0b1124");
  bgGrad.addColorStop(0.5, "#060916");
  bgGrad.addColorStop(1, "#020308");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle nebula clouds
  const nebulae = [
    { x: width * 0.25, y: height * 0.3, r: 280, color: "rgba(56, 189, 248, 0.06)" },
    { x: width * 0.75, y: height * 0.68, r: 320, color: "rgba(168, 85, 247, 0.06)" },
  ];
  for (const n of nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars() {
  for (const s of stars) {
    const twinkle = Math.sin(time * s.twinkleSpeed + s.phase) * 0.3 + 0.7;
    ctx.globalAlpha = s.alpha * twinkle;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGravityZone(x, y, innerRadius, fieldRadius, colorRgb, pulseSpeed) {
  // Soft radial gravity zone fill
  const zoneGrad = ctx.createRadialGradient(x, y, innerRadius, x, y, fieldRadius);
  zoneGrad.addColorStop(0, `rgba(${colorRgb}, 0.22)`);
  zoneGrad.addColorStop(0.6, `rgba(${colorRgb}, 0.07)`);
  zoneGrad.addColorStop(1, "transparent");
  ctx.fillStyle = zoneGrad;
  ctx.beginPath();
  ctx.arc(x, y, fieldRadius, 0, Math.PI * 2);
  ctx.fill();

  // Inward-pulsing concentric gravity wave rings
  const ringCount = 3;
  for (let i = 0; i < ringCount; i++) {
    const progress = ((time * pulseSpeed + i / ringCount) % 1);
    const r = fieldRadius - progress * (fieldRadius - innerRadius);
    ctx.strokeStyle = `rgba(${colorRgb}, ${(1 - progress) * 0.28})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer gravity field boundary
  ctx.save();
  ctx.strokeStyle = `rgba(${colorRgb}, 0.28)`;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(x, y, fieldRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPlanets() {
  for (const p of planets) {
    drawGravityZone(p.x, p.y, p.radius, p.fieldRadius, "96, 165, 250", 0.004);

    // Atmosphere glow
    const atmo = ctx.createRadialGradient(
      p.x,
      p.y,
      p.radius * 0.85,
      p.x,
      p.y,
      p.radius * 1.45
    );
    atmo.addColorStop(0, p.atmosphere);
    atmo.addColorStop(1, "transparent");
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Planet body
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.clip();

    const bodyGrad = ctx.createLinearGradient(
      p.x - p.radius,
      p.y - p.radius,
      p.x + p.radius,
      p.y + p.radius
    );
    bodyGrad.addColorStop(0, p.baseColor);
    bodyGrad.addColorStop(1, p.shadeColor);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);

    // Surface bands
    ctx.globalAlpha = 0.25;
    p.bands.forEach((bandColor, idx) => {
      ctx.fillStyle = bandColor;
      const bandY = p.y - p.radius * 0.6 + idx * (p.radius * 0.45);
      ctx.fillRect(p.x - p.radius, bandY, p.radius * 2, p.radius * 0.22);
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    // Planetary ring
    if (p.hasRing) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ringTilt);
      ctx.strokeStyle = p.ringColor;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.85, p.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function applyGravityFrom(source, obj, multiplier = 1) {
  const dx = source.x - obj.x;
  const dy = source.y - obj.y;
  const distSq = dx * dx + dy * dy;
  const dist = Math.sqrt(distSq);

  if (dist < source.radius + (obj.radius || 0) * 0.5) {
    return "absorbed";
  }

  if (dist <= source.fieldRadius) {
    const objMass = obj.mass || 1;
    const falloff = 1 - dist / source.fieldRadius;
    const gravitationalForce =
      ((source.mass * objMass * multiplier) / Math.max(distSq, 600)) *
      (0.4 + 0.6 * falloff);
    const accel = gravitationalForce / objMass;

    obj.vx += (dx / dist) * accel;
    obj.vy += (dy / dist) * accel;
  }

  return "active";
}
function warpPoint(px, py) {
  let outX = px;
  let outY = py;
  for (const well of gravityWells) {
    const dx = outX - well.x;
    const dy = outY - well.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;
    const pull = Math.min(34, (well.mass * 0.04) / (dist * 0.12 + 12));
    outX -= (dx / dist) * pull;
    outY -= (dy / dist) * pull;
  }
  return { x: outX, y: outY };
}

function drawSpacetimeGrid() {
  if (!gridToggle.checked) return;

  const spacing = 44;
  ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= width; x += spacing) {
    ctx.beginPath();
    for (let y = 0; y <= height; y += 16) {
      const p = warpPoint(x, y);
      if (y === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += spacing) {
    ctx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const p = warpPoint(x, y);
      if (x === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
}

function drawEscapePortal() {
  if (!levels[currentLevelIndex].isEscapeLevel) return;
  const { x, y, radius } = escapePortal;
  const pulse = 1 + Math.sin(time * 0.08) * 0.12;

  ctx.save();
  const grad = ctx.createRadialGradient(x, y, 4, x, y, radius * 1.8);
  grad.addColorStop(0, "rgba(52, 211, 153, 0.9)");
  grad.addColorStop(0.5, "rgba(16, 185, 129, 0.35)");
  grad.addColorStop(1, "transparent");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#6ee7b7";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, radius * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawGravityWell() {
  for (const well of gravityWells) {
    const { x, y, radius, fieldRadius } = well;

    drawGravityZone(x, y, radius, fieldRadius, "168, 85, 247", 0.006);

    // Outer gravitational lensing / accretion glow
    const glow = ctx.createRadialGradient(x, y, radius * 0.7, x, y, radius * 3.8);
    glow.addColorStop(0, "rgba(168, 85, 247, 0.75)");
    glow.addColorStop(0.35, "rgba(56, 189, 248, 0.35)");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Rotating accretion ring
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.02);
    ctx.strokeStyle = "rgba(192, 132, 252, 0.65)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Event horizon
    ctx.fillStyle = "#020205";
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(224, 242, 254, 0.8)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function updateAndDrawAsteroids() {
  for (let i = asteroids.length - 1; i >= 0; i--) {
    const a = asteroids[i];
    let absorbed = false;
    for (const well of gravityWells) {
      if (applyGravityFrom(well, a, 1) === "absorbed") {
        absorbed = true;
        break;
      }
    }
    if (absorbed) {
      asteroids.splice(i, 1);
      continue;
    }

    let hitPlanet = false;
    for (const p of planets) {
      if (applyGravityFrom(p, a, 1) === "absorbed") {
        hitPlanet = true;
        break;
      }
    }
    if (hitPlanet) {
      asteroids.splice(i, 1);
      continue;
    }

    a.x += a.vx;
    a.y += a.vy;
    a.rot += a.rotSpeed;

    a.trail.push({ x: a.x, y: a.y });
    if (a.trail.length > 24) a.trail.shift();

    // Draw trail
    if (a.trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(a.trail[0].x, a.trail[0].y);
      for (let t = 1; t < a.trail.length; t++) {
        ctx.lineTo(a.trail[t].x, a.trail[t].y);
      }
      ctx.strokeStyle = a.color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Draw rocky asteroid polygon
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = a.color;
    ctx.beginPath();
    a.vertices.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function circlesCollide(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const minDist = (a.radius || 0) + (b.radius || 0);
  return dx * dx + dy * dy < minDist * minDist;
}

function handleCollisions() {
  // Asteroid vs Asteroid collisions
  for (let i = 0; i < asteroids.length; i++) {
    for (let j = i + 1; j < asteroids.length; j++) {
      const a = asteroids[i];
      const b = asteroids[j];
      if (!circlesCollide(a, b)) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;

      // Separate overlapping asteroids
      const overlap = a.radius + b.radius - dist;
      a.x -= nx * overlap * 0.5;
      a.y -= ny * overlap * 0.5;
      b.x += nx * overlap * 0.5;
      b.y += ny * overlap * 0.5;

      // Elastic velocity exchange along collision normal
      const dvx = a.vx - b.vx;
      const dvy = a.vy - b.vy;
      const dot = dvx * nx + dvy * ny;
      if (dot > 0) {
        a.vx -= dot * nx;
        a.vy -= dot * ny;
        b.vx += dot * nx;
        b.vy += dot * ny;
      }
    }
  }

  // Player vs Asteroid collisions
  for (let i = asteroids.length - 1; i >= 0; i--) {
    const a = asteroids[i];
    if (circlesCollide(player, a)) {
      const dx = player.x - a.x;
      const dy = player.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      player.vx += (dx / dist) * 2.5;
      player.vy += (dy / dist) * 2.5;
      asteroids.splice(i, 1);
      playSound("hit");
    }
  }

  // Player & Asteroid vs Space Obstacles
  for (const obs of obstacles) {
    if (circlesCollide(player, obs)) {
      const dx = player.x - obs.x;
      const dy = player.y - obs.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      player.x = obs.x + nx * (obs.radius + player.radius + 1);
      player.y = obs.y + ny * (obs.radius + player.radius + 1);
      player.vx = nx * 2.8;
      player.vy = ny * 2.8;
    }

  // Player vs Collectibles
  for (let i = collectibles.length - 1; i >= 0; i--) {
    const c = collectibles[i];
    if (circlesCollide(player, c)) {
      if (c.type === "star") {
        score += 10;
      } else if (c.type === "crystal") {
        score += 5;
        player.energy = Math.min(player.maxEnergy, player.energy + 30);
      } else {
        score += 25;
        player.energy = player.maxEnergy;
      }
  // Player vs Collectibles
  for (let i = collectibles.length - 1; i >= 0; i--) {
    const c = collectibles[i];
    if (circlesCollide(player, c)) {
      if (c.type === "star") {
        score += 10;
      } else if (c.type === "crystal") {
        score += 5;
        player.energy = Math.min(player.maxEnergy, player.energy + 30);
      } else {
        score += 25;
        player.energy = player.maxEnergy;
      }
      scoreText.textContent = String(score);
      playSound("collect");
      const activeLevel = levels[currentLevelIndex];
      if (score >= activeLevel.targetScore) {
        score += activeLevel.levelReward || 0;
        scoreText.textContent = String(score);
        playSound("levelUp");
        if (currentLevelIndex < levels.length - 1) {
          loadLevel(currentLevelIndex + 1);
          return;
        }
        levelTitle.textContent = `${activeLevel.name} — Complete!`;
        levelObjective.textContent = `All levels cleared! (+${activeLevel.levelReward} bonus)`;
      }
      collectibles.splice(i, 1);
      spawnCollectible();
    }
  }

  // Player vs Escape Portal (Level 5)
  if (levels[currentLevelIndex].isEscapeLevel && !gameWon && circlesCollide(player, escapePortal)) {
    gameWon = true;
    const reward = levels[currentLevelIndex].levelReward || 500;
    score += reward;
    scoreText.textContent = String(score);
    playSound("levelUp");
    levelTitle.textContent = "Level 5: Black Hole Escape — Escaped!";
    levelObjective.textContent = `Victory! +${reward} escape bonus awarded!`;
  }
}

function drawLaunchLine() {
  if (!dragStart || !dragCurrent) return;
  ctx.save();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.8)";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(dragStart.x, dragStart.y);
  ctx.lineTo(dragCurrent.x, dragCurrent.y);
  ctx.stroke();
  ctx.restore();
}

function resetPlayer() {
  player.x = width * 0.28;
  player.y = height * 0.5;
  player.vx = 0;
  player.vy = 0;
  player.angle = -Math.PI / 2;
  player.energy = player.maxEnergy;
}

function updateEnergyHUD() {
  const pct = Math.max(0, Math.min(100, (player.energy / player.maxEnergy) * 100));
  energyFill.style.width = `${pct}%`;
  energyText.textContent = `${Math.round(player.energy)} / ${player.maxEnergy}`;
}

function triggerGravityPulse() {
  const cost = 25;
  if (player.energy < cost) return;
  player.energy -= cost;
  playSound("pulse");

  const pulseRadius = 150;
  for (const a of asteroids) {
    const dx = a.x - player.x;
    const dy = a.y - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < pulseRadius) {
      const push = (1 - dist / pulseRadius) * 6;
      a.vx += (dx / dist) * push;
      a.vy += (dy / dist) * push;
    }
  }
}

function updatePlayer() {
  const left = keys.has("ArrowLeft") || keys.has("KeyA");
  const right = keys.has("ArrowRight") || keys.has("KeyD");
  const up = keys.has("ArrowUp") || keys.has("KeyW");
  const down = keys.has("ArrowDown") || keys.has("KeyS");
  const boostKey = keys.has("Space");

  if (left) player.angle -= player.turnSpeed;
  if (right) player.angle += player.turnSpeed;

  player.boosting = boostKey && player.energy > 1;
  player.thrusting = up || player.boosting;

  if (player.boosting) {
    player.vx += Math.cos(player.angle) * player.boostThrust;
    player.vy += Math.sin(player.angle) * player.boostThrust;
    player.energy = Math.max(0, player.energy - 0.8);
  } else {
    player.energy = Math.min(player.maxEnergy, player.energy + 0.18);
  }

  if (up && !player.boosting) {
    player.vx += Math.cos(player.angle) * player.thrust;
    player.vy += Math.sin(player.angle) * player.thrust;
  }
  if (down) {
    player.vx -= Math.cos(player.angle) * (player.thrust * 0.6);
    player.vy -= Math.sin(player.angle) * (player.thrust * 0.6);
  }

  updateEnergyHUD();

  // Gravitational pull from all gravity wells and nearby planets
  for (const well of gravityWells) {
    if (applyGravityFrom(well, player, 0.35) === "absorbed") {
      resetPlayer();
      return;
    }
  }
  for (const p of planets) {
    if (applyGravityFrom(p, player, 0.35) === "absorbed") {
      resetPlayer();
      return;
    }
  }

  // Smooth damping
  player.vx *= player.friction;
  player.vy *= player.friction;

  player.x += player.vx;
  player.y += player.vy;

  // Screen wraparound
  if (player.x < -player.radius) player.x = width + player.radius;
  if (player.x > width + player.radius) player.x = -player.radius;
  if (player.y < -player.radius) player.y = height + player.radius;
  if (player.y > height + player.radius) player.y = -player.radius;
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  // Thruster flame
  if (player.thrusting) {
    const flameLen = 12 + Math.random() * 8;
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.lineTo(-10 - flameLen, 0);
    ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Ship hull
  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-10, -8);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function animate() {
  if (!isPaused) {
    time += 1;
    drawBackground();
    drawStars();
    drawSpacetimeGrid();
    drawPlanets();
    drawObstacles();
    drawCollectibles();
    drawEscapePortal();
    drawGravityWell();
    updateAndDrawAsteroids();
    updatePlayer();
    handleCollisions();
    drawPlayer();
    drawLaunchLine();
  }
  requestAnimationFrame(animate);
}

canvas.addEventListener("mousedown", (e) => {
  dragStart = { x: e.clientX, y: e.clientY };
  dragCurrent = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener("mousemove", (e) => {
  if (dragStart) {
    dragCurrent = { x: e.clientX, y: e.clientY };
  }
});

canvas.addEventListener("mouseup", (e) => {
  if (!dragStart) return;
  const vx = (dragStart.x - e.clientX) * 0.05;
  const vy = (dragStart.y - e.clientY) * 0.05;
  if (asteroids.length > 60) {
    asteroids.shift();
  }
  const radius = Math.random() * 3.5 + 3;
  asteroids.push(
    createAsteroid(dragStart.x, dragStart.y, vx, vy, radius, "#38bdf8")
  );
  dragStart = null;
  dragCurrent = null;
});

gravitySlider.addEventListener("input", (e) => {
  const newMass = Number(e.target.value);
  gravityWell.mass = newMass;
  for (const well of gravityWells) {
    well.mass = newMass;
  }
});

clearBtn.addEventListener("click", () => {
  asteroids.length = 0;
});

function toggleSound() {
  soundEnabled = !soundEnabled;
  const label = `Sound: ${soundEnabled ? "On" : "Off"}`;
  soundBtn.textContent = label;
  menuSoundBtn.textContent = label;
}

function showPauseMenu() {
  if (!hasStarted) return;
  isPaused = true;
  menuTitle.textContent = "Game Paused";
  menuSubtitle.textContent = levels[currentLevelIndex].name;
  startBtn.classList.add("hidden");
  resumeBtn.classList.remove("hidden");
  restartBtn.classList.remove("hidden");
  menuOverlay.classList.remove("hidden");
}

function resumeGame() {
  isPaused = false;
  menuOverlay.classList.add("hidden");
}

function restartGame() {
  score = 0;
  gameWon = false;
  scoreText.textContent = "0";
  loadLevel(0);
  isPaused = false;
  menuOverlay.classList.add("hidden");
}

startBtn.addEventListener("click", () => {
  hasStarted = true;
  isPaused = false;
  menuOverlay.classList.add("hidden");
});

resumeBtn.addEventListener("click", resumeGame);
restartBtn.addEventListener("click", restartGame);
pauseBtn.addEventListener("click", showPauseMenu);
soundBtn.addEventListener("click", toggleSound);
menuSoundBtn.addEventListener("click", toggleSound);

instructionsBtn.addEventListener("click", () => {
  instructionsBox.classList.toggle("hidden");
});

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyP" || e.code === "Escape") {
    if (hasStarted) {
      if (isPaused) resumeGame();
      else showPauseMenu();
    }
    return;
  }
  if (e.code === "KeyE" && !e.repeat && !isPaused) {
    triggerGravityPulse();
  }
  keys.add(e.code);
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
});

window.addEventListener("resize", resize);

function loadLevel(index) {
  currentLevelIndex = index;
  const lvl = levels[currentLevelIndex];
  levelTitle.textContent = lvl.name;
  levelObjective.textContent = lvl.objective;
  gravityWell.mass = lvl.gravityMass;
  gravitySlider.value = String(lvl.gravityMass);

  resetPlayer();
  initGravityWells();
  initPlanets();
  initObstacles();
  initCollectibles();
  spawnInitialAsteroids();
  spawnPlanetaryOrbiters();
}

width = canvas.width = window.innerWidth;
height = canvas.height = window.innerHeight;
loadLevel(0);
initStars();
escapePortal.x = width * 0.88;
escapePortal.y = height * 0.5;
animate();
