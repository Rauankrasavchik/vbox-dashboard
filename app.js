// VBox Admin Dashboard - client-side logic
// Handles: fetching machine telemetry from the REST API, rendering cards,
// debounced search/filter, loading/error states, and periodic auto-refresh.

const grid = document.getElementById("machine-grid");
const statusBanner = document.getElementById("status-banner");
const searchInput = document.getElementById("search-input");
const refreshBtn = document.getElementById("refresh-btn");
const simulateSlowBtn = document.getElementById("simulate-slow-btn");
const simulateErrorBtn = document.getElementById("simulate-error-btn");
const lastUpdatedEl = document.getElementById("last-updated");

let allMachines = [];
let currentQuery = "";
let nextRequestOptions = {}; // used to inject ?fail=1 or ?delay=2000 for demo buttons

// --- Debounce utility -------------------------------------------------
// Prevents firing a re-render/filter operation on every single keystroke;
// waits until the user pauses typing for `delay` ms.
function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// --- Rendering helpers --------------------------------------------------
function renderSkeletons(count = 6) {
  grid.innerHTML = "";
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "skeleton";
    grid.appendChild(el);
  }
}

function stockClass(stock) {
  if (stock <= 15) return "critical";
  if (stock <= 40) return "low";
  return "";
}

function formatCurrency(value) {
  return value.toLocaleString("en-US", { style: "currency", currency: "KZT", maximumFractionDigits: 0 });
}

function renderMachines(machines) {
  grid.innerHTML = "";

  if (machines.length === 0) {
    grid.innerHTML = `<p style="padding:1rem;color:#6b7280;">No machines match your search.</p>`;
    return;
  }

  machines.forEach((m) => {
    const card = document.createElement("article");
    card.className = "machine-card";
    card.innerHTML = `
      <div class="card-header">
        <span class="machine-id">${m.id}</span>
        <span class="status-dot ${m.status}">${m.status}</span>
      </div>
      <div class="location">${m.location}</div>
      <div class="stock-row">
        <span>Stock</span>
        <div class="stock-bar ${stockClass(m.stockLevel)}">
          <div class="stock-fill" style="width:${m.stockLevel}%"></div>
        </div>
        <span>${m.stockLevel}%</span>
      </div>
      <div class="sales">${formatCurrency(m.todaySales)} today</div>
    `;
    grid.appendChild(card);
  });
}

function renderSummary(machines) {
  const total = machines.length;
  const online = machines.filter((m) => m.status === "online").length;
  const offline = total - online;
  const totalSales = machines.reduce((sum, m) => sum + m.todaySales, 0);

  document.getElementById("summary-total").textContent = total;
  document.getElementById("summary-online").textContent = online;
  document.getElementById("summary-offline").textContent = offline;
  document.getElementById("summary-sales").textContent = formatCurrency(totalSales);
}

function applyFilter(query) {
  const q = query.trim().toLowerCase();
  if (!q) return allMachines;
  return allMachines.filter(
    (m) => m.id.toLowerCase().includes(q) || m.location.toLowerCase().includes(q)
  );
}

function showBanner(type, message) {
  statusBanner.className = type; // "error" | "loading" | ""
  statusBanner.textContent = message;
  if (!type) statusBanner.style.display = "none";
}

// --- Data fetching --------------------------------------------------------
// Async/await + try/catch REST integration against the machine telemetry
// endpoint. Supports simulated delay/failure for demoing loading/error UI.
async function loadMachines(options = {}) {
  const params = new URLSearchParams(options).toString();
  const url = `/api/machines${params ? `?${params}` : ""}`;

  renderSkeletons();
  showBanner("loading", "Loading machine telemetry...");

  try {
    const response = await fetch(url);

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || `Request failed with status ${response.status}`);
    }

    const machines = await response.json();
    allMachines = machines;

    showBanner("", "");
    renderMachines(applyFilter(currentQuery));
    renderSummary(machines);
    lastUpdatedEl.textContent = `Last updated: ${new Date().toLocaleTimeString()}`;
  } catch (error) {
    console.error("Failed to load machine data:", error);
    showBanner("error", `Could not load machine data: ${error.message}`);
    grid.innerHTML = "";
  }
}

// --- Event wiring ----------------------------------------------------------
const debouncedFilter = debounce((value) => {
  currentQuery = value;
  renderMachines(applyFilter(currentQuery));
}, 300);

searchInput.addEventListener("input", (e) => debouncedFilter(e.target.value));

refreshBtn.addEventListener("click", () => loadMachines(nextRequestOptions));

simulateSlowBtn.addEventListener("click", () => {
  nextRequestOptions = { delay: 2000 };
  loadMachines(nextRequestOptions).finally(() => (nextRequestOptions = {}));
});

simulateErrorBtn.addEventListener("click", () => {
  nextRequestOptions = { fail: 1 };
  loadMachines(nextRequestOptions).finally(() => (nextRequestOptions = {}));
});

// Initial load + periodic auto-refresh (simulates live telemetry)
loadMachines();
setInterval(() => loadMachines(), 15000);
