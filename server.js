const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

const dataPath = path.join(__dirname, "data", "machines.json");

function readMachines() {
  const raw = fs.readFileSync(dataPath, "utf-8");
  return JSON.parse(raw);
}

// Serve static frontend
app.use(express.static(path.join(__dirname, "public")));

// GET /api/machines - list all vending machines with live-ish data
// Query params:
//   ?fail=1        -> simulate a server error (for error-state screenshots)
//   ?delay=2000    -> simulate slow network (for loading-state screenshots)
app.get("/api/machines", (req, res) => {
  const delay = parseInt(req.query.delay || "0", 10);
  const shouldFail = req.query.fail === "1";

  setTimeout(() => {
    if (shouldFail) {
      return res.status(503).json({ error: "Machine telemetry service temporarily unavailable" });
    }

    const machines = readMachines().map((m) => {
      // Simulate slight live fluctuation in stock/sales so repeated
      // requests look like real telemetry rather than static data.
      const jitter = Math.floor(Math.random() * 3) - 1; // -1, 0, or 1
      const newStock = Math.max(0, Math.min(100, m.stockLevel + jitter));
      return { ...m, stockLevel: newStock };
    });

    res.json(machines);
  }, delay);
});

// GET /api/machines/:id - single machine detail
app.get("/api/machines/:id", (req, res) => {
  const machines = readMachines();
  const machine = machines.find((m) => m.id === req.params.id);
  if (!machine) {
    return res.status(404).json({ error: "Machine not found" });
  }
  res.json(machine);
});

app.listen(PORT, () => {
  console.log(`VBox admin dashboard running at http://localhost:${PORT}`);
});
