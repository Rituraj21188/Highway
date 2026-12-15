/**
 * Layer & PMTiles asset discovery, MapLibre style setup, and interactive layer controls.
 */
window.LayerManager = {
  async fileExists(url) {
    try {
      const res = await fetch(url, { method: "HEAD" });
      return res.ok;
    } catch {
      return false;
    }
  },

  async detectAssets(cfg) {
    const [hasOrtho, hasDem, hasRelief] = await Promise.all([
      this.fileExists(cfg.rasters.orthoPmtiles),
      this.fileExists(cfg.rasters.demPmtiles),
      this.fileExists(cfg.rasters.demReliefPmtiles),
    ]);
    return { hasOrtho, hasDem, hasRelief };
  },

  buildInitialStyle(cfg, assets) {
    const sources = {
      "basemap-satellite": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: "Esri World Imagery",
      },
      "basemap-osm": {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 19,
        attribution: "© OpenStreetMap",
      },
      "basemap-topo": {
        type: "raster",
        tiles: ["https://tile.opentopomap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 17,
        attribution: "© OpenTopoMap",
      },
      "basemap-dark": {
        type: "raster",
        tiles: ["https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 19,
        attribution: "© CARTO",
      },
      "terrain-dem": assets.hasDem
        ? {
            type: "raster-dem",
            url: `pmtiles://${cfg.rasters.demPmtiles}`,
            encoding: cfg.rasters.localDemEncoding,
            tileSize: 256,
          }
        : {
            type: "raster-dem",
            tiles: [cfg.rasters.fallbackDemTiles],
            encoding: cfg.rasters.fallbackDemEncoding,
            tileSize: 256,
            maxzoom: 15,
          },
      "hillshade-dem": assets.hasDem
        ? {
            type: "raster-dem",
            url: `pmtiles://${cfg.rasters.demPmtiles}`,
            encoding: cfg.rasters.localDemEncoding,
            tileSize: 256,
          }
        : {
            type: "raster-dem",
            tiles: [cfg.rasters.fallbackDemTiles],
            encoding: cfg.rasters.fallbackDemEncoding,
            tileSize: 256,
            maxzoom: 15,
          },
      contours: {
        type: "geojson",
        data: cfg.vectors.contours,
      },
      prow: {
        type: "geojson",
        data: cfg.vectors.prow,
      },
      centerline: {
        type: "geojson",
        data: cfg.vectors.centerline,
      },
      chainage: {
        type: "geojson",
        data: cfg.vectors.chainage,
      },
      "profile-tracker": {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      },
      "measure-data": {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      },
    };

    if (assets.hasRelief) {
      sources["dem-relief"] = {
        type: "raster",
        url: `pmtiles://${cfg.rasters.demReliefPmtiles}`,
        tileSize: 256,
      };
    }

    if (assets.hasOrtho) {
      sources["drone-ortho"] = {
        type: "raster",
        url: `pmtiles://${cfg.rasters.orthoPmtiles}`,
        tileSize: 256,
      };
    }

    const layers = [
      { id: "basemap-satellite", type: "raster", source: "basemap-satellite", layout: { visibility: "visible" } },
      { id: "basemap-osm", type: "raster", source: "basemap-osm", layout: { visibility: "none" } },
      { id: "basemap-topo", type: "raster", source: "basemap-topo", layout: { visibility: "none" } },
      { id: "basemap-dark", type: "raster", source: "basemap-dark", layout: { visibility: "none" } },
      {
        id: "dem-hillshade",
        type: "hillshade",
        source: "hillshade-dem",
        paint: {
          "hillshade-exaggeration": 0.55,
          "hillshade-shadow-color": "#020617",
          "hillshade-highlight-color": "#ffffff",
        },
      },
    ];

    if (assets.hasRelief) {
      layers.push({
        id: "dem-relief-layer",
        type: "raster",
        source: "dem-relief",
        layout: { visibility: "none" },
        paint: { "raster-opacity": 0.65 },
      });
    }

    if (assets.hasOrtho) {
      layers.push({
        id: "drone-ortho-layer",
        type: "raster",
        source: "drone-ortho",
        paint: { "raster-opacity": 1.0 },
      });
    }

    layers.push(
      // PROW Corridor Polygon
      {
        id: "prow-fill",
        type: "fill",
        source: "prow",
        paint: {
          "fill-color": "#facc15",
          "fill-opacity": 0.14,
        },
      },
      {
        id: "prow-outline",
        type: "line",
        source: "prow",
        paint: {
          "line-color": "#facc15",
          "line-width": 2,
          "line-dasharray": [3, 2],
        },
      },
      // Contours
      {
        id: "contours-minor",
        type: "line",
        source: "contours",
        filter: ["!=", ["get", "is_major"], true],
        paint: {
          "line-color": "#38bdf8",
          "line-width": 0.85,
          "line-opacity": 0.65,
        },
      },
      {
        id: "contours-major",
        type: "line",
        source: "contours",
        filter: ["==", ["get", "is_major"], true],
        paint: {
          "line-color": "#f59e0b",
          "line-width": 1.6,
          "line-opacity": 0.85,
        },
      },
      {
        id: "contours-labels",
        type: "symbol",
        source: "contours",
        filter: ["==", ["get", "is_major"], true],
        layout: {
          "symbol-placement": "line",
          "text-field": ["concat", ["to-string", ["get", cfg.contourElevationField]], " m"],
          "text-size": 10,
          "text-font": ["Noto Sans Medium"],
        },
        paint: {
          "text-color": "#fde68a",
          "text-halo-color": "#0f172a",
          "text-halo-width": 1.4,
        },
      },
      // Design Centerline
      {
        id: "centerline-casing",
        type: "line",
        source: "centerline",
        paint: {
          "line-color": "#0f172a",
          "line-width": 5,
        },
      },
      {
        id: "centerline-line",
        type: "line",
        source: "centerline",
        paint: {
          "line-color": "#ef4444",
          "line-width": 2.6,
        },
      },
      // Chainage Stations
      {
        id: "chainage-dots",
        type: "circle",
        source: "chainage",
        paint: {
          "circle-radius": ["case", ["==", ["get", "is_major"], true], 5.5, 3.8],
          "circle-color": "#ffffff",
          "circle-stroke-color": "#dc2626",
          "circle-stroke-width": 2,
        },
      },
      {
        id: "chainage-labels",
        type: "symbol",
        source: "chainage",
        layout: {
          "text-field": ["get", cfg.chainageField],
          "text-size": ["case", ["==", ["get", "is_major"], true], 12, 10.5],
          "text-offset": [0, -1.25],
          "text-anchor": "bottom",
          "text-allow-overlap": false,
          "text-font": ["Noto Sans Medium"],
        },
        paint: {
          "text-color": "#fef2f2",
          "text-halo-color": "#b91c1c",
          "text-halo-width": 1.8,
        },
      },
      // Measurement Overlay
      {
        id: "measure-fill",
        type: "fill",
        source: "measure-data",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": "#22d3ee", "fill-opacity": 0.22 },
      },
      {
        id: "measure-line",
        type: "line",
        source: "measure-data",
        paint: {
          "line-color": "#22d3ee",
          "line-width": 2.5,
          "line-dasharray": [2, 1.5],
        },
      },
      {
        id: "measure-pts",
        type: "circle",
        source: "measure-data",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 5,
          "circle-color": "#22d3ee",
          "circle-stroke-color": "#0f172a",
          "circle-stroke-width": 2,
        },
      },
      // Synced Elevation Profile Marker
      {
        id: "profile-tracker-halo",
        type: "circle",
        source: "profile-tracker",
        paint: {
          "circle-radius": 11,
          "circle-color": "rgba(34, 211, 238, 0.28)",
          "circle-stroke-color": "#22d3ee",
          "circle-stroke-width": 2,
        },
      },
      {
        id: "profile-tracker-core",
        type: "circle",
        source: "profile-tracker",
        paint: {
          "circle-radius": 4.5,
          "circle-color": "#ffffff",
        },
      }
    );

    return {
      version: 8,
      glyphs: "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf",
      sources,
      layers,
      terrain: {
        source: "terrain-dem",
        exaggeration: 1.5,
      },
    };
  },

  bindControls(map, assets) {
    // Update status tags in sidebar
    const demTag = document.getElementById("tag-dem-src");
    const orthoTag = document.getElementById("tag-ortho-src");
    const reliefTag = document.getElementById("tag-relief-src");

    demTag.textContent = assets.hasDem ? "Drone DEM" : "Demo Terrarium";
    if (!assets.hasDem) demTag.classList.add("tag-muted");

    orthoTag.textContent = assets.hasOrtho ? "Drone Ortho" : "Not Added";
    if (assets.hasOrtho) orthoTag.classList.remove("tag-muted");

    if (!assets.hasRelief) {
      document.getElementById("row-dem-relief").classList.add("hidden");
      document.getElementById("row-dem-relief-opacity").classList.add("hidden");
      document.getElementById("row-dem-legend").classList.add("hidden");
    } else {
      reliefTag.textContent = "Color DEM";
      reliefTag.classList.remove("tag-muted");
      document.getElementById("chk-dem-relief").checked = false;
    }

    // Basemap switching
    const basemapIds = ["satellite", "osm", "topo", "dark"];
    document.querySelectorAll(".basemap-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".basemap-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const selected = btn.dataset.basemap;
        basemapIds.forEach((id) => {
          map.setLayoutProperty(`basemap-${id}`, "visibility", id === selected ? "visible" : "none");
        });
      });
    });

    // 3D Terrain & Exaggeration
    const chkTerrain = document.getElementById("chk-terrain");
    const rngExag = document.getElementById("rng-exag");
    const valExag = document.getElementById("val-exag");
    const applyTerrain = () => {
      const exag = parseFloat(rngExag.value);
      valExag.textContent = `${exag.toFixed(1)}x`;
      map.setTerrain(chkTerrain.checked ? { source: "terrain-dem", exaggeration: exag } : null);
    };
    chkTerrain.addEventListener("change", applyTerrain);
    rngExag.addEventListener("input", applyTerrain);

    // Hillshade
    const chkHillshade = document.getElementById("chk-hillshade");
    const rngHillshade = document.getElementById("rng-hillshade");
    const valHillshade = document.getElementById("val-hillshade");
    chkHillshade.addEventListener("change", () => {
      map.setLayoutProperty("dem-hillshade", "visibility", chkHillshade.checked ? "visible" : "none");
    });
    rngHillshade.addEventListener("input", () => {
      const v = parseFloat(rngHillshade.value);
      valHillshade.textContent = `${Math.round(v * 100)}%`;
      map.setPaintProperty("dem-hillshade", "hillshade-exaggeration", v);
    });

    // DEM Color Relief
    if (assets.hasRelief) {
      const chkRelief = document.getElementById("chk-dem-relief");
      const rngRelief = document.getElementById("rng-dem-relief");
      const valRelief = document.getElementById("val-dem-relief");
      chkRelief.addEventListener("change", () => {
        map.setLayoutProperty("dem-relief-layer", "visibility", chkRelief.checked ? "visible" : "none");
      });
      rngRelief.addEventListener("input", () => {
        const v = parseFloat(rngRelief.value);
        valRelief.textContent = `${Math.round(v * 100)}%`;
        map.setPaintProperty("dem-relief-layer", "raster-opacity", v);
      });
    }

    // Ortho
    const chkOrtho = document.getElementById("chk-ortho");
    const rngOrtho = document.getElementById("rng-ortho");
    const valOrtho = document.getElementById("val-ortho");
    if (!assets.hasOrtho) {
      chkOrtho.checked = false;
      chkOrtho.disabled = true;
      rngOrtho.disabled = true;
    } else {
      chkOrtho.addEventListener("change", () => {
        map.setLayoutProperty("drone-ortho-layer", "visibility", chkOrtho.checked ? "visible" : "none");
      });
      rngOrtho.addEventListener("input", () => {
        const v = parseFloat(rngOrtho.value);
        valOrtho.textContent = `${Math.round(v * 100)}%`;
        map.setPaintProperty("drone-ortho-layer", "raster-opacity", v);
      });
    }

    // Contours
    const chkContours = document.getElementById("chk-contours");
    const selContourMode = document.getElementById("sel-contour-mode");
    const rngContours = document.getElementById("rng-contours");
    const valContours = document.getElementById("val-contours");

    const updateContours = () => {
      const vis = chkContours.checked;
      const majorOnly = selContourMode.value === "major";
      map.setLayoutProperty("contours-minor", "visibility", vis && !majorOnly ? "visible" : "none");
      map.setLayoutProperty("contours-major", "visibility", vis ? "visible" : "none");
      map.setLayoutProperty("contours-labels", "visibility", vis ? "visible" : "none");
    };
    chkContours.addEventListener("change", updateContours);
    selContourMode.addEventListener("change", updateContours);
    rngContours.addEventListener("input", () => {
      const v = parseFloat(rngContours.value);
      valContours.textContent = `${Math.round(v * 100)}%`;
      map.setPaintProperty("contours-minor", "line-opacity", v * 0.8);
      map.setPaintProperty("contours-major", "line-opacity", v);
    });

    // PROW
    const chkProw = document.getElementById("chk-prow");
    chkProw.addEventListener("change", () => {
      const vis = chkProw.checked ? "visible" : "none";
      map.setLayoutProperty("prow-fill", "visibility", vis);
      map.setLayoutProperty("prow-outline", "visibility", vis);
    });

    // Centerline
    const chkCl = document.getElementById("chk-centerline");
    chkCl.addEventListener("change", () => {
      const vis = chkCl.checked ? "visible" : "none";
      map.setLayoutProperty("centerline-casing", "visibility", vis);
      map.setLayoutProperty("centerline-line", "visibility", vis);
    });

    // Chainage
    const chkCh = document.getElementById("chk-chainage");
    const selChFilter = document.getElementById("sel-chainage-filter");
    const updateChainage = () => {
      const vis = chkCh.checked ? "visible" : "none";
      map.setLayoutProperty("chainage-dots", "visibility", vis);
      map.setLayoutProperty("chainage-labels", "visibility", vis);

      const mode = selChFilter.value;
      let filter = null;
      if (mode === "200") {
        filter = ["==", ["%", ["get", "station_m"], 200], 0];
      } else if (mode === "500") {
        filter = ["==", ["%", ["get", "station_m"], 500], 0];
      }
      map.setFilter("chainage-dots", filter);
      map.setFilter("chainage-labels", filter);
    };
    chkCh.addEventListener("change", updateChainage);
    selChFilter.addEventListener("change", updateChainage);
  },
};
