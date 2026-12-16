/**
 * Engineering tools: Chainage search/scrubber, 2D/3D toggle, Distance/Area measure, Swipe Compare, Popups.
 */
window.EngineeringTools = {
  measureMode: null, // null | 'distance' | 'area'
  measurePoints: [],
  compareMap: null,
  swipePct: 50,

  init(map, cfg, assets, chainageFeatures, corridorBounds) {
    this.setupSidebarToggle();
    this.setupViewButtons(map, corridorBounds);
    this.setupChainageNav(map, cfg, chainageFeatures);
    this.setupMeasurement(map);
    this.setupSwipeCompare(map, cfg, assets);
    this.setupPopups(map, cfg);
  },

  getCorridorPadding() {
    if (window.innerWidth <= 768) {
      return { top: 118, bottom: 96, left: 20, right: 20 };
    }
    return { top: 90, bottom: 210, left: 320, right: 50 };
  },

  setupSidebarToggle() {
    const sidebar = document.getElementById("sidebar");
    const btn = document.getElementById("btn-toggle-sidebar");
    const btnMobile = document.getElementById("btn-mobile-layers");
    const backdrop = document.getElementById("sidebar-backdrop");

    const closeMobile = () => {
      sidebar.classList.remove("mobile-open");
      if (backdrop) backdrop.classList.add("hidden");
      if (btnMobile) btnMobile.classList.remove("active");
    };

    const openMobile = () => {
      sidebar.classList.add("mobile-open");
      if (backdrop) backdrop.classList.remove("hidden");
      if (btnMobile) btnMobile.classList.add("active");
    };

    btn.addEventListener("click", () => {
      if (window.innerWidth <= 768) {
        closeMobile();
      } else {
        const collapsed = sidebar.classList.toggle("collapsed");
        btn.textContent = collapsed ? "▶" : "◀";
      }
    });

    if (btnMobile) {
      btnMobile.addEventListener("click", () => {
        if (sidebar.classList.contains("mobile-open")) {
          closeMobile();
        } else {
          openMobile();
        }
      });
    }

    if (backdrop) {
      backdrop.addEventListener("click", closeMobile);
    }
  },

  setupViewButtons(map, corridorBounds) {
    const btn2d3d = document.getElementById("btn-2d3d");
    const lbl2d3d = document.getElementById("lbl-2d3d");
    let is3D = true;

    btn2d3d.addEventListener("click", () => {
      is3D = !is3D;
      btn2d3d.classList.toggle("active", is3D);
      lbl2d3d.textContent = is3D ? "3D View" : "2D Plan";
      map.easeTo({
        pitch: is3D ? 55 : 0,
        bearing: is3D ? -18 : 0,
        duration: 650,
      });
    });

    document.getElementById("btn-reset").addEventListener("click", () => {
      if (corridorBounds) {
        map.fitBounds(corridorBounds, {
          padding: this.getCorridorPadding(),
          pitch: is3D ? 50 : 0,
          bearing: is3D ? -15 : 0,
          duration: 900,
        });
      }
    });
  },

  setupChainageNav(map, cfg, features) {
    if (!features || !features.length) return;

    const sorted = [...features].sort(
      (a, b) => (a.properties.station_m || 0) - (b.properties.station_m || 0)
    );

    const searchInput = document.getElementById("chainage-search");
    const sugBox = document.getElementById("chainage-suggestions");
    const scrubber = document.getElementById("chainage-scrubber");
    const startLbl = document.getElementById("ch-start-lbl");
    const endLbl = document.getElementById("ch-end-lbl");

    startLbl.textContent = sorted[0].properties[cfg.chainageField];
    endLbl.textContent = sorted[sorted.length - 1].properties[cfg.chainageField];
    scrubber.min = 0;
    scrubber.max = sorted.length - 1;
    scrubber.value = 0;

    const flyToStation = (feat, idx) => {
      const coords = feat.geometry.coordinates;
      const ch = feat.properties[cfg.chainageField];
      const elev = feat.properties[cfg.elevationField];
      if (typeof idx === "number") scrubber.value = idx;
      searchInput.value = ch;
      sugBox.classList.add("hidden");

      map.flyTo({
        center: coords,
        zoom: 15.8,
        pitch: 55,
        duration: 950,
      });

      new maplibregl.Popup({ offset: 14 })
        .setLngLat(coords)
        .setHTML(
          `<div class="popup-title">Ch. ${ch}</div>
           <div class="popup-grid">
             <span>Elevation</span><span>${elev !== undefined ? elev + " m" : "—"}</span>
             <span>Lat / Lon</span><span>${coords[1].toFixed(5)}, ${coords[0].toFixed(5)}</span>
           </div>`
        )
        .addTo(map);
    };

    scrubber.addEventListener("input", () => {
      const idx = parseInt(scrubber.value, 10);
      const feat = sorted[idx];
      if (!feat) return;
      searchInput.value = feat.properties[cfg.chainageField];
      map.easeTo({
        center: feat.geometry.coordinates,
        zoom: Math.max(map.getZoom(), 16.2),
        duration: 250,
      });
    });

    const renderSuggestions = (query) => {
      const q = query.trim().toLowerCase().replace(/\s+/g, "");
      const matches = sorted
        .map((f, idx) => ({ f, idx }))
        .filter(({ f }) =>
          String(f.properties[cfg.chainageField]).toLowerCase().includes(q)
        )
        .slice(0, 12);

      if (!matches.length) {
        sugBox.classList.add("hidden");
        return;
      }
      sugBox.innerHTML = matches
        .map(
          ({ f, idx }) =>
            `<div class="suggestion-item" data-idx="${idx}">
              <span>Ch. ${f.properties[cfg.chainageField]}</span>
              <span style="color:#94a3b8">${f.properties.elevation ?? ""} m</span>
            </div>`
        )
        .join("");
      sugBox.classList.remove("hidden");

      sugBox.querySelectorAll(".suggestion-item").forEach((el) => {
        el.addEventListener("click", () => {
          const idx = parseInt(el.dataset.idx, 10);
          flyToStation(sorted[idx], idx);
        });
      });
    };

    searchInput.addEventListener("focus", () => renderSuggestions(searchInput.value));
    searchInput.addEventListener("input", () => renderSuggestions(searchInput.value));
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const q = searchInput.value.trim().toLowerCase();
        const foundIdx = sorted.findIndex((f) =>
          String(f.properties[cfg.chainageField]).toLowerCase().includes(q)
        );
        if (foundIdx >= 0) flyToStation(sorted[foundIdx], foundIdx);
      }
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".search-wrap")) {
        sugBox.classList.add("hidden");
      }
    });
  },

  setupMeasurement(map) {
    const btnDist = document.getElementById("btn-measure-dist");
    const btnArea = document.getElementById("btn-measure-area");
    const panel = document.getElementById("measure-panel");
    const title = document.getElementById("measure-mode-title");
    const readout = document.getElementById("measure-readout");

    const updateGraphics = () => {
      const features = this.measurePoints.map((pt) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: pt },
      }));

      if (this.measureMode === "distance" && this.measurePoints.length >= 2) {
        const line = turf.lineString(this.measurePoints);
        features.push(line);
        const lenKm = turf.length(line, { units: "kilometers" });
        const lenM = lenKm * 1000;
        readout.innerHTML =
          `Points: <b>${this.measurePoints.length}</b><br>` +
          `Distance: <b style="color:#22d3ee">${lenM >= 1000 ? lenKm.toFixed(3) + " km" : lenM.toFixed(2) + " m"}</b>`;
      } else if (this.measureMode === "area" && this.measurePoints.length >= 3) {
        const ring = [...this.measurePoints, this.measurePoints[0]];
        const poly = turf.polygon([ring]);
        features.push(poly);
        const areaSqM = turf.area(poly);
        const areaHa = areaSqM / 10000;
        readout.innerHTML =
          `Vertices: <b>${this.measurePoints.length}</b><br>` +
          `Area: <b style="color:#22d3ee">${areaSqM.toFixed(1)} m²</b> (${areaHa.toFixed(3)} ha)`;
      } else {
        readout.textContent =
          this.measureMode === "area"
            ? "Click at least 3 points on map to compute area..."
            : "Click 2 or more points on map to measure distance...";
      }

      const src = map.getSource("measure-data");
      if (src) src.setData({ type: "FeatureCollection", features });
    };

    const setMode = (mode) => {
      this.measureMode = this.measureMode === mode ? null : mode;
      this.measurePoints = [];
      btnDist.classList.toggle("active", this.measureMode === "distance");
      btnArea.classList.toggle("active", this.measureMode === "area");
      panel.classList.toggle("hidden", !this.measureMode);
      map.getCanvas().style.cursor = this.measureMode ? "crosshair" : "";
      if (this.measureMode) {
        title.textContent =
          this.measureMode === "distance" ? "Distance Measurement" : "Area Measurement";
      }
      updateGraphics();
    };

    btnDist.addEventListener("click", () => setMode("distance"));
    btnArea.addEventListener("click", () => setMode("area"));
    document.getElementById("btn-measure-close").addEventListener("click", () => setMode(null));
    document.getElementById("btn-measure-undo").addEventListener("click", () => {
      this.measurePoints.pop();
      updateGraphics();
    });
    document.getElementById("btn-measure-clear").addEventListener("click", () => {
      this.measurePoints = [];
      updateGraphics();
    });

    map.on("click", (e) => {
      if (!this.measureMode) return;
      this.measurePoints.push([e.lngLat.lng, e.lngLat.lat]);
      updateGraphics();
    });
  },

  setupSwipeCompare(map, cfg, assets) {
    const btnSwipe = document.getElementById("btn-swipe");
    const compareContainer = document.getElementById("compare-map");
    const divider = document.getElementById("swipe-divider");
    const rightLbl = divider.querySelector(".swipe-label-right");

    let active = false;
    let dragging = false;

    const applyClip = () => {
      compareContainer.style.clipPath = `inset(0 ${100 - this.swipePct}% 0 0)`;
      divider.style.left = `${this.swipePct}%`;
    };

    const syncCamera = () => {
      if (!active || !this.compareMap) return;
      this.compareMap.jumpTo({
        center: map.getCenter(),
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      });
    };

    map.on("move", syncCamera);

    btnSwipe.addEventListener("click", () => {
      active = !active;
      btnSwipe.classList.toggle("active", active);
      compareContainer.classList.toggle("hidden", !active);
      divider.classList.toggle("hidden", !active);

      rightLbl.textContent = assets.hasOrtho
        ? "Drone Orthomosaic"
        : "Drone Corridor Overlay";

      if (active && !this.compareMap) {
        const compareSources = {
          sat: {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            maxzoom: 19,
          },
        };
        if (assets.hasDem) {
          compareSources["terrain-dem"] = {
            type: "raster-dem",
            url: `pmtiles://${cfg.rasters.demPmtiles}`,
            encoding: cfg.rasters.localDemEncoding,
            tileSize: 256,
          };
        }
        this.compareMap = new maplibregl.Map({
          container: "compare-map",
          interactive: false,
          attributionControl: false,
          center: map.getCenter(),
          zoom: map.getZoom(),
          bearing: map.getBearing(),
          pitch: map.getPitch(),
          style: {
            version: 8,
            sources: compareSources,
            layers: [{ id: "sat", type: "raster", source: "sat" }],
            ...(assets.hasDem ? { terrain: map.getTerrain() || { source: "terrain-dem", exaggeration: 1.5 } } : {}),
          },
        });
      }
      if (active && this.compareMap) {
        if (assets.hasDem) {
          this.compareMap.setTerrain(map.getTerrain());
        }
        this.compareMap.resize();
        syncCamera();
        applyClip();
      }
    });

    const onDrag = (clientX) => {
      if (!dragging || !active) return;
      this.swipePct = Math.max(5, Math.min(95, (clientX / window.innerWidth) * 100));
      applyClip();
    };
    divider.addEventListener("mousedown", () => { dragging = true; });
    divider.addEventListener("touchstart", () => { dragging = true; }, { passive: true });
    window.addEventListener("mouseup", () => { dragging = false; });
    window.addEventListener("touchend", () => { dragging = false; });
    window.addEventListener("mousemove", (e) => onDrag(e.clientX));
    window.addEventListener("touchmove", (e) => {
      if (e.touches && e.touches[0]) onDrag(e.touches[0].clientX);
    }, { passive: true });
  },

  setupPopups(map, cfg) {
    map.on("mouseenter", "chainage-dots", () => {
      if (!this.measureMode) map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "chainage-dots", () => {
      if (!this.measureMode) map.getCanvas().style.cursor = "";
    });

    map.on("click", "chainage-dots", (e) => {
      if (this.measureMode || !e.features || !e.features.length) return;
      const feat = e.features[0];
      const props = feat.properties;
      const coords = feat.geometry.coordinates.slice();
      const utm = UTM.latLonToUtm(coords[1], coords[0], cfg.utmZone);

      const popupNode = document.createElement("div");
      popupNode.innerHTML = `
        <div class="popup-title">Station ${props[cfg.chainageField]}</div>
        <div class="popup-grid">
          <span>Elevation</span><span>${props[cfg.elevationField] ?? "—"} m</span>
          <span>UTM ${utm.zone}${utm.hemisphere}</span><span>${utm.easting.toFixed(1)}, ${utm.northing.toFixed(1)}</span>
          <span>Lat / Lon</span><span>${coords[1].toFixed(5)}, ${coords[0].toFixed(5)}</span>
        </div>
        <button class="popup-fly-btn">Fly 3D Orbit Here</button>
      `;

      popupNode.querySelector(".popup-fly-btn").addEventListener("click", () => {
        map.flyTo({
          center: coords,
          zoom: 17.5,
          pitch: 62,
          bearing: map.getBearing() + 35,
          duration: 1100,
        });
      });

      new maplibregl.Popup({ offset: 14 }).setLngLat(coords).setDOMContent(popupNode).addTo(map);
    });
  },
};
