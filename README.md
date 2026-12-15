# Highway Drone Corridor — 3D GIS Web Viewer

An interactive, 100% static **3D GIS Web UI** built with **MapLibre GL JS**, **PMTiles**, **Turf.js**, and **Chart.js** for publishing drone-captured highway corridor surveys (**3D DEM**, **Orthomosaic**, **Contours**, **Design Centerline**, **PROW Boundary**, and **Chainage Stations**) directly on **GitHub Pages** with zero backend server.

---

## Features Included
- **3D DEM Terrain & Vertical Exaggeration** (`1.0x – 3.5x`) + dynamic **DEM Hillshade**
- **Drone Orthomosaic** overlay with opacity control
- **Elevation Contours** (All / Major-only toggle, elevation labels, opacity)
- **Chainage Navigator**: autocomplete search (`173+850` to `180+650`), quick-scrub slider, and station spacing filter (`50m / 200m / 500m`)
- **Longitudinal Ground Profile**: interactive elevation chart along `Design_Centerline` synced with a 3D map tracker
- **Engineering Tools**:
  - **2D Plan ↔ 3D Perspective** toggle
  - **Distance & Area Measurement**
  - **Ortho vs. Satellite Swipe Comparison**
  - **Live Telemetry**: Lat/Lon, UTM Easting/Northing, DEM Elevation (m), and Nearest Chainage + Offset
  - **Station Inspector Popup** with 3D orbit fly-to

---

## Why Your 95 MB DEM + 64 MB Ortho Fit Directly in GitHub
GitHub enforces a **100 MB per-file limit**. Raw GeoTIFFs are large, but converting them into **PMTiles** compresses them dramatically:
- `Dimapur_DEM.tif` (95 MB) → `data/dem.pmtiles` (**~10–25 MB**)
- `Ortho.tif` (64 MB) → `data/ortho.pmtiles` (**~15–35 MB**)
- Vectors (`chainage_points.geojson`, `design_centerline.geojson`, `design_prow_polygon.geojson`, `contours.geojson`) → **< 3 MB**

Everything fits inside one GitHub repository and deploys cleanly via GitHub Pages (which natively supports HTTP Range requests for PMTiles).

---

## Step 1: Prepare Your Data from QGIS

### Option A — Automated Script (`scripts/prepare_data.py`)
Inside OSGeo4W Shell or a conda environment with `gdal`, `rio-rgbify`, and [`pmtiles`](https://github.com/protomaps/go-pmtiles/releases):
```bash
python scripts/prepare_data.py \
  --dem "path/to/Dimapur_DEM.tif" \
  --ortho "path/to/Ortho.tif" \
  --centerline "path/to/Design_Centerline.shp" \
  --prow "path/to/Design_PROW_Polygon.shp" \
  --chainage "path/to/Chainage_Points.shp"
```
> **Important:** If you convert the DEM with `rio rgbify`, open `js/config.js` and change `localDemEncoding: "terrarium"` to `localDemEncoding: "mapbox"`.

### Option B — Pure QGIS GUI + `pmtiles` CLI
1. **Vectors (`Chainage_Points`, `Design_Centerline`, `Design_PROW_Polygon`)**:
   - Right-click layer in QGIS → **Export → Save Features As…**
   - Format: **GeoJSON**, CRS: **`EPSG:4326`**, Coordinate precision: `6`
   - Save as `data/chainage_points.geojson`, `data/design_centerline.geojson`, `data/design_prow_polygon.geojson`.
2. **Contours**:
   - **Raster → Extraction → Contour** on `Dimapur_DEM` (`2m` interval, attribute `ELEV`).
   - Export result to `EPSG:4326` GeoJSON as `data/contours.geojson`.
3. **Orthomosaic**:
   - QGIS Processing Toolbox → **Generate XYZ tiles (MBTiles)** (`Format: WEBP`, `Quality: 80–85`, `Zoom 12–20`).
   - Run `pmtiles convert ortho.mbtiles data/ortho.pmtiles`.
4. **3D DEM**:
   - Reproject DEM to `EPSG:3857`, encode Terrain-RGB MBTiles (`rio rgbify`), then `pmtiles convert dem.mbtiles data/dem.pmtiles`.

> Check `js/config.js` to verify `chainageField`, `elevationField`, and `contourElevationField` match the attribute column names in your exported GeoJSONs.

---

## Step 2: Test Locally
Start a local static server from the project folder (do not open `index.html` via `file://`, because `fetch()` and PMTiles require HTTP):
```bash
python -m http.server 8080
```
Open `http://localhost:8080` in your browser.

---

## Step 3: Publish to GitHub Pages
```bash
git init
git add .
git commit -m "Initial 3D highway drone GIS viewer"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```
Then on GitHub:
1. Open your repository **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions** (the included `.github/workflows/deploy.yml` will auto-deploy every push to `main`).
3. Within ~30 seconds, your live interactive 3D corridor map will be available at `https://<your-username>.github.io/<your-repo>/`.
