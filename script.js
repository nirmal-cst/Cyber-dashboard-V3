// =======================
// GLOBAL STATE
// =======================
let mode = "SIMULATED";
let currentFilter = "ALL";
let running = true;
let realSource = null;
let realMarker = null;

let attackCount = 0;
let countryStats = {};
let heatPoints = [];
let geoLayer;
// ===== TIMELINE DATA =====
let timelineLabels = [];
let timelineData = [];
let attackChart = null;

// ===== THREAT SCORE =====
let threatScore = 0;

// ===== ATTACKER STATS =====
let attackerStats = {};
let targetStats = {};
// ===== ANOMALY TRACKING =====
let recentAttacks = [];

const attackTypes = ["DDoS", "Malware", "Phishing"];

const attackColors = {
  DDoS: "red",
  Malware: "orange",
  Phishing: "yellow"
};

// =======================
// MAP SETUP
// =======================
let map;
let heatLayer;

window.addEventListener("load", () => {
  try {
    map = L.map("map").setView([20, 0], 2);

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap &copy; CARTO"
    }).addTo(map);

    heatLayer = L.heatLayer([], {
      radius: 30,
      blur: 20,
      maxZoom: 5
    }).addTo(map);
fetch("https://raw.githubusercontent.com/johan/world.geo.json/master/countries.geo.json")
  .then(res => res.json())
  .then(data => {

    geoLayer = L.geoJSON(data, {
      style: {
        color: "#00ffff",
        weight: 1,
        fillColor: "#111",
        fillOpacity: 0.3
      },

      onEachFeature: function (feature, layer) {
        const countryName = feature.properties.name;

        layer.bindPopup(`<b>${countryName}</b>`);
layer.on("click", () => {
  showCountryDetails(countryName);
});
        layer.on({
          mouseover: (e) => {
            e.target.setStyle({
              fillColor: "#00ffff",
              fillOpacity: 0.6
            });
          },
          mouseout: (e) => {
            geoLayer.resetStyle(e.target);
          }
        });
      }

    }).addTo(map);

  });
    console.log("✅ Map loaded successfully");
  } catch (err) {
    console.error("❌ Map failed:", err);
  }
});

// =======================
// REAL LOCATION
// =======================
async function initRealSource() {
  try {
    const res = await fetch("https://ipapi.co/json/");
    const data = await res.json();

    realSource = {
      country: data.country_name,
      coords: [data.latitude, data.longitude]
    };

    realMarker = L.circleMarker(realSource.coords, {
      color: "cyan",
      radius: 10,
      fillColor: "cyan",
      fillOpacity: 0.8
    }).addTo(map).bindPopup("YOU (Real Source)");

    map.setView(realSource.coords, 3);
  } catch {
    realSource = null;
  }
}

initRealSource();

// =======================
// TARGETS & SOURCES
// =======================
const targets = [
  { name: "India", coords: [28.6, 77.2] },
  { name: "USA", coords: [37.77, -122.42] },
  { name: "Germany", coords: [52.52, 13.40] },
  { name: "UK", coords: [51.50, -0.12] },
  { name: "France", coords: [48.85, 2.35] },
  { name: "Japan", coords: [35.68, 139.69] },
  { name: "China", coords: [39.90, 116.40] },
  { name: "Russia", coords: [55.75, 37.61] },
  { name: "Brazil", coords: [-23.55, -46.63] },
  { name: "Canada", coords: [43.65, -79.38] },
  { name: "Australia", coords: [-33.87, 151.21] },
  { name: "South Africa", coords: [-26.20, 28.04] },
  { name: "Italy", coords: [41.90, 12.49] },
  { name: "Spain", coords: [40.42, -3.70] },
  { name: "Mexico", coords: [19.43, -99.13] },
  { name: "South Korea", coords: [37.56, 126.97] },
  { name: "Indonesia", coords: [-6.21, 106.85] },
  { name: "Saudi Arabia", coords: [24.71, 46.68] },
  { name: "Turkey", coords: [39.93, 32.85] },
  { name: "UAE", coords: [25.20, 55.27] },

  { name: "Pakistan", coords: [33.68, 73.05] },
  { name: "Bangladesh", coords: [23.81, 90.41] },
  { name: "Sri Lanka", coords: [6.93, 79.85] },
  { name: "Nepal", coords: [27.71, 85.32] },
  { name: "Afghanistan", coords: [34.55, 69.21] },

  { name: "Argentina", coords: [-34.60, -58.38] },
  { name: "Chile", coords: [-33.45, -70.66] },
  { name: "Peru", coords: [-12.04, -77.03] },
  { name: "Colombia", coords: [4.71, -74.07] },

  { name: "Egypt", coords: [30.04, 31.23] },
  { name: "Nigeria", coords: [9.08, 7.49] },
  { name: "Kenya", coords: [-1.29, 36.82] },
  { name: "Morocco", coords: [33.97, -6.85] },

  { name: "Sweden", coords: [59.33, 18.06] },
  { name: "Norway", coords: [59.91, 10.75] },
  { name: "Finland", coords: [60.17, 24.94] },
  { name: "Netherlands", coords: [52.37, 4.90] },
  { name: "Belgium", coords: [50.85, 4.35] },

  { name: "Poland", coords: [52.23, 21.01] },
  { name: "Ukraine", coords: [50.45, 30.52] },
  { name: "Czech Republic", coords: [50.08, 14.43] },
  { name: "Austria", coords: [48.21, 16.37] },

  { name: "Thailand", coords: [13.75, 100.50] },
  { name: "Vietnam", coords: [21.02, 105.84] },
  { name: "Philippines", coords: [14.60, 120.98] },
  { name: "Malaysia", coords: [3.14, 101.69] },
  { name: "Singapore", coords: [1.35, 103.82] }
];

const globalSources = [...targets];

// =======================
// BURST
// =======================
function generateAttackBurst() {
  const burstCount = Math.floor(Math.random() * 5) + 3;

  for (let i = 0; i < burstCount; i++) {
    setTimeout(() => createAttack(), i * 200);
  }
}

// =======================
// ATTACK ENGINE
// =======================
function createAttack() {

  // ✅ FIX: moved type to top
  const type = attackTypes[Math.floor(Math.random() * attackTypes.length)];

  let source, target;

  if (mode === "REAL" && realSource) {
    source = realSource;

    const possibleTargets = targets.filter(
      t => t.name !== realSource.country
    );

    target = possibleTargets[
      Math.floor(Math.random() * possibleTargets.length)
    ];
  } else {
    source = globalSources[
      Math.floor(Math.random() * globalSources.length)
    ];
    target = targets[
      Math.floor(Math.random() * targets.length)
    ];
  }

  if (currentFilter !== "ALL" && type !== currentFilter) return;

  const severityLevels = ["Low", "Medium", "High"];
  const severity =
    severityLevels[Math.floor(Math.random() * 3)];

  const sourceName = source.name || source.country;

  if (sourceName === target.name) return;

  function updateCountryColor(countryName) {
  if (!geoLayer) return;

  geoLayer.eachLayer(layer => {
    if (layer.feature.properties.name === countryName) {

      const count = countryStats[countryName] || 0;

      let color = "#111";
      if (count > 20) color = "red";
      else if (count > 10) color = "orange";
      else if (count > 5) color = "yellow";

      layer.setStyle({
  fillColor: color,
  fillOpacity: 0.9
});

// flash effect
setTimeout(() => {
  layer.setStyle({
    fillColor: color,
    fillOpacity: 0.6
  });
}, 300);
    }
  });
}

  // =======================
  // DRAW LINE
  // =======================
  const line = L.polyline([source.coords, target.coords], {
    color: mode === "REAL" ? "#00ffff" : attackColors[type],
    weight:
      severity === "High" ? 5 :
      severity === "Medium" ? 3 : 2,
    opacity: mode === "REAL" ? 1 : 0.5,
    dashArray: mode === "REAL" ? null : "5,5"
  }).addTo(map);

  const time = new Date().toLocaleTimeString();

  // =======================
  // PULSE ANIMATION
  // =======================
  const pulse = L.circleMarker(source.coords, {
    radius: 4,
    color: "#00ffff",
    fillOpacity: 1
  }).addTo(map);

  let progress = 0;

  const interval = setInterval(() => {
    progress += 0.05;

    const lat = source.coords[0] + (target.coords[0] - source.coords[0]) * progress;
    const lng = source.coords[1] + (target.coords[1] - source.coords[1]) * progress;

    pulse.setLatLng([lat, lng]);

    if (progress >= 1) {
      clearInterval(interval);
      map.removeLayer(pulse);
    }
  }, 50);

  line.bindPopup(`
    <b>🚨 Attack Details</b><br>
    Type: ${type}<br>
    Severity: ${severity}<br>
    Mode: ${mode}<br>
    From: ${sourceName}<br>
    To: ${target.name}<br>
    Time: ${time}
  `);

  if (mode === "REAL") line.openPopup();

  // =======================
  // UI UPDATE
  // =======================
  attackCount++;
  document.getElementById("attackCount").innerText = attackCount;

  addLog(
    mode === "REAL"
      ? `🌐 REAL: ${sourceName} → ${target.name}`
      : `🧪 SIM: ${type} ${sourceName} → ${target.name}`
  );

  // =======================
  // TIMELINE
  // =======================
  const timeLabel = new Date().toLocaleTimeString();

  timelineLabels.push(timeLabel);
  timelineData.push(attackCount);

  if (timelineLabels.length > 20) {
    timelineLabels.shift();
    timelineData.shift();
  }

  if (attackChart) {
    attackChart.data.labels = timelineLabels;
    attackChart.data.datasets[0].data = timelineData;
    attackChart.update();
  }

  // =======================
  // HEATMAP
  // =======================
  let intensity = 0.3;
  if (severity === "Medium") intensity = 0.6;
  if (severity === "High") intensity = 1.0;

  heatPoints.push([target.coords[0], target.coords[1], intensity]);

  if (heatPoints.length > 50) heatPoints.shift();

  heatLayer.setLatLngs(heatPoints);

  // =======================
  // THREAT SCORE
  // =======================
  if (severity === "High") threatScore += 3;
  else if (severity === "Medium") threatScore += 2;
  else threatScore += 1;

  document.getElementById("threatScore").innerText = threatScore;

  // =======================
  // TOP ATTACKERS
  // =======================
  attackerStats[sourceName] =
    (attackerStats[sourceName] || 0) + 1;

  updateTopAttackers();
  targetStats[target.name] =
  (targetStats[target.name] || 0) + 1;
countryStats[target.name] =
  (countryStats[target.name] || 0) + 1;

updateCountryColor(target.name);
function showCountryDetails(name) {
  const attacks = countryStats[name] || 0;

  alert(
    `Country: ${name}\n` +
    `Total Attacks: ${attacks}`
  );
}
  // =======================
  // ANOMALY DETECTION
  // =======================
  const now = Date.now();
  recentAttacks.push(now);

  recentAttacks = recentAttacks.filter(
    t => now - t < 10000
  );

  if (recentAttacks.length > 15) {
    showAlert("🚨 ATTACK SPIKE DETECTED");
  }

  setTimeout(() => map.removeLayer(line), 3000);
}

// =======================
// LOOP
// =======================
setInterval(() => {
  if (!running) return;

  if (Math.random() > 0.8) {
    generateAttackBurst();
  } else {
    createAttack();
  }
}, 1200);

// =======================
// LOG
// =======================
function addLog(msg) {
  const logBox = document.getElementById("logs");

  const entry = document.createElement("div");
  entry.textContent =
    `[${new Date().toLocaleTimeString()}] ${msg}`;

  logBox.prepend(entry);

  if (logBox.children.length > 20) {
    logBox.removeChild(logBox.lastChild);
  }
}

// =======================
// CONTROLS
// =======================
function setFilter(type) {
  currentFilter = type;
  addLog(`Filter: ${type}`);
}

function toggleSimulation() {
  running = !running;
  addLog(running ? "▶ Resumed" : "⏸ Paused");
}

function toggleMode() {
  mode = mode === "SIMULATED" ? "REAL" : "SIMULATED";

  document.getElementById("modeIndicator").innerText = `MODE: ${mode}`;

  addLog(`Mode switched to: ${mode}`);
}

// =======================
// TOP ATTACKERS
// =======================
function updateTopAttackers() {
  const box = document.getElementById("topAttackers");
  if (!box) return;

  box.innerHTML = "";

  const sorted = Object.entries(attackerStats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  sorted.forEach(([country, count]) => {
    const p = document.createElement("p");
    p.textContent = `${country}: ${count}`;
    box.appendChild(p);
  });
}

// =======================
// ALERT
// =======================
function showAlert(msg) {
  const box = document.getElementById("alertBox");
  if (!box) return;

  box.innerText = msg;
  box.style.display = "block";

  setTimeout(() => {
    box.style.display = "none";
  }, 3000);
}

// =======================
// CHART INIT
// =======================
window.addEventListener("load", () => {
  const ctx = document.getElementById("attackChart");

  if (!ctx) return;

  attackChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: timelineLabels,
      datasets: [
        {
          label: "Attacks Over Time",
          data: timelineData,
          borderColor: "#00ffff",
          backgroundColor: "rgba(0,255,255,0.2)",
          fill: true,
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      animation: false,
      plugins: {
        legend: {
          labels: { color: "white" }
        }
      },
      scales: {
        x: { ticks: { color: "white" } },
        y: {
          beginAtZero: true,
          ticks: { color: "white" }
        }
      }
    }
  });
});