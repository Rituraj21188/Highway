/**
 * Main entry point: registers PMTiles protocol, loads corridor vectors, initializes MapLibre 3D + HUD.
 */
(async function () {
  const cfg = window.VIEWER_CONFIG;
  document.getElementById("project-title").textContent = cfg.projectTitle;
  document.getElementById("project-subtitle").textContent = cfg.projectSubtitle;

  // Register PMTiles protocol for static GitHub Pages raster tile archives
  const protocol = new pmtiles.Protocol();
  maplibregl.addProtocol("pmtiles", protocol.tile);

  // Detect whether PMTiles archives exist in data/
  const assets = await LayerManager.detectAssets(cfg);

  const statusPill = document.getElementById("data-status-pill");
  const statusText = document.getElementById("data-status-text");
  if (assets.hasOrtho && assets.hasDem) {
    statusPill.classList.add("ready");
    statusText.textContent = "Highway Ortho + 3D DEM Active";
  } else if (assets.hasDem || assets.hasOrtho) {
    statusPill.classList.add("ready");
    statusText.textContent = `${assets.hasDem ? "Survey DEM" : "Demo DEM"} · ${
      assets.hasOrtho ? "Survey Ortho" : "Ortho Pending"
    }`;
  } else {
    statusText.textContent = "Demo Mode (Drop dem.pmtiles & ortho.pmtiles into data/)";
  }

  // Preload chainage + centerline GeoJSONs for bounds, search, and nearest-chainage readout
  let chainageGeojson = null;
  let centerlineGeojson = null;
  try {
    const [chRes, clRes] = await Promise.all([
      fetch(cfg.vectors.chainage),
      fetch(cfg.vectors.centerline),
    ]);
    if (chRes.ok) chainageGeojson = await chRes.json();
    if (clRes.ok) centerlineGeojson = await clRes.json();
  } catch (err) {
    console.warn("Vector preload warning:", err);
  }

  let corridorBounds = null;
  if (centerlineGeojson && centerlineGeojson.features.length) {
    corridorBounds = turf.bbox(centerlineGeojson);
  }

  // Initialize MapLibre GL JS
  const style = LayerManager.buildInitialStyle(cfg, assets);
  const map = new maplibregl.Map({
    container: "map",
    style,
    center: cfg.defaultCenter,
    zoom: cfg.defaultZoom,
    pitch: cfg.defaultPitch,
    bearing: cfg.defaultBearing,
    maxPitch: 78,
    antialias: true,
  });

  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: "metric" }), "bottom-right");

  map.on("error", (e) => {
    if (e && e.error && !String(e.error.message || "").includes("AbortError")) {
      console.warn("MapLibre notice:", e.error.message || e.error);
    }
  });

  let uiInitialized = false;
  const initUI = async () => {
    if (uiInitialized) return;
    uiInitialized = true;

    if (corridorBounds) {
      map.fitBounds(corridorBounds, {
        padding: EngineeringTools.getCorridorPadding(),
        pitch: cfg.defaultPitch,
        bearing: cfg.defaultBearing,
        duration: 0,
      });
    }

    LayerManager.bindControls(map, assets);
    EngineeringTools.init(
      map,
      cfg,
      assets,
      chainageGeojson ? chainageGeojson.features : [],
      corridorBounds
    );
    await ProfileDrawer.init(map, cfg);
  };

  // Initialize immediately on style.load (without stalling on external tile servers)
  map.once("style.load", initUI);
  map.once("load", initUI);

  // Live Cursor Telemetry: Lat/Lon, UTM, DEM Elevation, Nearest Chainage
  const elLatLon = document.getElementById("tele-latlon");
  const elUtm = document.getElementById("tele-utm");
  const elElev = document.getElementById("tele-elev");
  const elCh = document.getElementById("tele-chainage");

  const chFeatures = chainageGeojson ? chainageGeojson.features : [];

  const updateTelemetry = (lngLat) => {
    const { lng, lat } = lngLat;
    elLatLon.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    const utm = UTM.latLonToUtm(lat, lng, cfg.utmZone);
    elUtm.textContent = `${utm.easting.toFixed(0)}E, ${utm.northing.toFixed(0)}N`;

    const elev = map.queryTerrainElevation(lngLat, { exaggerated: false });
    elElev.textContent =
      elev !== null && elev !== undefined && elev > -500 ? `${elev.toFixed(1)} m` : "—";

    if (chFeatures.length) {
      const cursorPt = turf.point([lng, lat]);
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < chFeatures.length; i++) {
        const d = turf.distance(cursorPt, chFeatures[i], { units: "meters" });
        if (d < bestDist) {
          bestDist = d;
          best = chFeatures[i];
        }
      }
      if (best && bestDist < 2000) {
        elCh.textContent = `${best.properties[cfg.chainageField]} (±${bestDist.toFixed(0)}m)`;
      } else {
        elCh.textContent = "—";
      }
    }
  };

  map.on("mousemove", (e) => updateTelemetry(e.lngLat));
  map.on("click", (e) => updateTelemetry(e.lngLat));
})();
