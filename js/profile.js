/**
 * Interactive longitudinal elevation profile drawer synced with the 3D map.
 */
window.ProfileDrawer = {
  chart: null,
  samples: [],

  async init(map, cfg) {
    try {
      const res = await fetch(cfg.vectors.profile);
      if (!res.ok) return;
      this.samples = await res.json();
      if (!this.samples.length) return;

      this.renderStats();
      this.buildChart(map);
      this.bindDrawerToggle();
    } catch (err) {
      console.warn("Could not load profile.json:", err);
    }
  },

  renderStats() {
    const elevs = this.samples.map((s) => s.elevation);
    const minE = Math.min(...elevs).toFixed(1);
    const maxE = Math.max(...elevs).toFixed(1);
    const first = this.samples[0].station_m;
    const last = this.samples[this.samples.length - 1].station_m;
    const lenKm = ((last - first) / 1000).toFixed(2);
    document.getElementById("profile-stats").textContent =
      `Min: ${minE} m · Max: ${maxE} m · Corridor: ${lenKm} km`;
  },

  buildChart(map) {
    const ctx = document.getElementById("profile-chart").getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 0, 140);
    gradient.addColorStop(0, "rgba(34, 211, 238, 0.42)");
    gradient.addColorStop(1, "rgba(34, 211, 238, 0.02)");

    const updateMarker = (index) => {
      const src = map.getSource("profile-tracker");
      if (!src) return;
      if (index === null || index === undefined || !this.samples[index]) {
        src.setData({ type: "FeatureCollection", features: [] });
        return;
      }
      const pt = this.samples[index];
      src.setData({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { chainage: pt.chainage, elevation: pt.elevation },
            geometry: { type: "Point", coordinates: [pt.lon, pt.lat] },
          },
        ],
      });
    };

    this.chart = new Chart(ctx, {
      type: "line",
      data: {
        labels: this.samples.map((s) => s.chainage),
        datasets: [
          {
            label: "Ground Elevation (m)",
            data: this.samples.map((s) => s.elevation),
            borderColor: "#22d3ee",
            borderWidth: 2,
            backgroundColor: gradient,
            fill: true,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: "#ffffff",
            tension: 0.25,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "rgba(15, 23, 42, 0.94)",
            titleColor: "#f59e0b",
            bodyColor: "#f1f5f9",
            borderColor: "rgba(148,163,184,0.3)",
            borderWidth: 1,
            callbacks: {
              title: (items) => `Chainage ${items[0].label}`,
              label: (item) => `DEM Elevation: ${item.parsed.y.toFixed(2)} m`,
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: "#94a3b8",
              maxTicksLimit: 10,
              font: { family: "JetBrains Mono", size: 10 },
            },
            grid: { color: "rgba(148, 163, 184, 0.1)" },
          },
          y: {
            ticks: {
              color: "#94a3b8",
              font: { family: "JetBrains Mono", size: 10 },
              callback: (v) => `${v} m`,
            },
            grid: { color: "rgba(148, 163, 184, 0.1)" },
          },
        },
        onHover: (evt, active) => {
          if (active && active.length > 0) {
            updateMarker(active[0].index);
          } else {
            updateMarker(null);
          }
        },
        onClick: (evt, active) => {
          if (active && active.length > 0) {
            const pt = this.samples[active[0].index];
            map.flyTo({
              center: [pt.lon, pt.lat],
              zoom: Math.max(map.getZoom(), 16.5),
              pitch: 58,
              duration: 900,
            });
          }
        },
      },
    });
  },

  bindDrawerToggle() {
    const drawer = document.getElementById("profile-drawer");
    const btnClose = document.getElementById("btn-close-profile");
    const btnTop = document.getElementById("btn-profile");

    const setMinimized = (minimized) => {
      drawer.classList.toggle("minimized", minimized);
      document.body.classList.toggle("profile-minimized", minimized);
      btnClose.textContent = minimized ? "▲" : "▼";
      btnTop.classList.toggle("active", !minimized);
      if (!minimized && this.chart) {
        setTimeout(() => this.chart.resize(), 50);
      }
    };

    if (window.innerWidth <= 768) {
      setMinimized(true);
    }

    const toggle = () => setMinimized(!drawer.classList.contains("minimized"));
    btnClose.addEventListener("click", toggle);
    btnTop.addEventListener("click", toggle);
  },
};
