/**
 * Configuration for the Dimapur Highway Drone Corridor 3D GIS Viewer (PKG-V).
 */
window.VIEWER_CONFIG = {
  projectTitle: "Dimapur Highway Drone Corridor (PKG-V)",
  projectSubtitle: "Ch. 173+850 to 180+650 · 3D DEM, Contours, Ortho & Alignment",
  utmZone: 46,
  utmHemisphere: "N",

  // Initial map camera centered on Dimapur corridor (auto-fits to centerline on load)
  defaultCenter: [93.73836, 25.74042],
  defaultZoom: 14.2,
  defaultPitch: 52,
  defaultBearing: -18,

  // Vector datasets (EPSG:4326 GeoJSON)
  vectors: {
    centerline: "data/design_centerline.geojson",
    prow: "data/design_prow_polygon.geojson",
    chainage: "data/chainage_points.geojson",
    contours: "data/contours.geojson",
    profile: "data/profile.json",
  },

  // Raster PMTiles generated from Dimapur_ortho.tif & DEM.tif
  rasters: {
    orthoPmtiles: "data/ortho.pmtiles",
    demPmtiles: "data/dem.pmtiles",
    demReliefPmtiles: "data/dem_relief.pmtiles",
    fallbackDemTiles: "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
    fallbackDemEncoding: "terrarium",
    localDemEncoding: "terrarium",
  },

  // Attribute field names in exported GeoJSONs
  chainageField: "chainage",
  elevationField: "elevation",
  contourElevationField: "ELEV",
};
