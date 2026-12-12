// sky.js
// Plain ES2015. No dependencies. Browser script tag and Node.
// Simple day/night model at latitude 51 north. NOT an astronomical ephemeris.
// Not accurate for navigation, photography, or shadow studies.

(function (root) {
  'use strict';

  var DEG = Math.PI / 180;

  // ---- solar declination ----
  // Approximate declination by a single cosine over the year, amplitude 23.44 degrees.
  // Peaks at day 172 (June solstice) and troughs at day 355 (December solstice).
  // This ignores the equation of time, orbital eccentricity, and the equation of centre.
  function declination(dayOfYear) {
    var d = dayOfYear === undefined ? 172 : dayOfYear;
    return 23.44 * Math.cos(2 * Math.PI * (d - 172) / 365.24);
  }

  // ---- sun elevation and azimuth ----
  // Hour angle H = 15 * (hour - 12) degrees, negative before solar noon.
  // Elevation from sin(el) = sin(lat)sin(dec) + cos(lat)cos(dec)cos(H).
  // Azimuth from a standard spherical formula, measured clockwise from north.
  // These are the textbook solar-position formulas, simplified by ignoring refraction.
  function sunAngles(hour, dayOfYear) {
    var lat = 51 * DEG;
    var dec = declination(dayOfYear) * DEG;
    var H = (hour - 12) * 15 * DEG;
    var sinEl = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
    if (sinEl > 1) sinEl = 1;
    if (sinEl < -1) sinEl = -1;
    var elevation = Math.asin(sinEl);
    var cosEl = Math.cos(elevation);
    // Azimuth: standard formula, 0 = north, pi/2 = east, pi = south.
    var az;
    if (cosEl < 1e-9) {
      az = 0;
    } else {
      var cosAz = (Math.sin(dec) - Math.sin(lat) * sinEl) / (Math.cos(lat) * cosEl);
      if (cosAz > 1) cosAz = 1;
      if (cosAz < -1) cosAz = -1;
      az = Math.acos(cosAz);
      // Before noon the sun is east of south, so azimuth < pi; after noon, > pi.
      if (H > 0) az = 2 * Math.PI - az;
    }
    return { elevation: elevation, azimuth: az, declination: dec / DEG };
  }

  // ---- sun direction as a vector ----
  // Convention: +X east, +Y up, +Z south. Elevation measured from the horizon.
  // Azimuth measured clockwise from north (which is -Z).
  function sunDirection(hour, dayOfYear) {
    var a = sunAngles(hour, dayOfYear);
    var el = a.elevation;
    var az = a.azimuth;
    // Horizontal component points away from the sun's azimuth.
    var x = Math.cos(el) * Math.sin(az);
    var z = -Math.cos(el) * Math.cos(az);
    var y = Math.sin(el);
    return { x: x, y: y, z: z };
  }

  // ---- colour blend ----
  // Linear interpolation in RGB between two [r,g,b] triples, clamped to [0,1].
  function mix(a, b, t) {
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    ];
  }

  // ---- sky colour ----
  // Anchor colours as [r,g,b] in [0,1]. These are a visual choice, not measured.
  // Night: dark blue. Twilight: warm orange near the horizon. Day: pale blue.
  // The warm band peaks near elevation 0 and fades by 15 degrees.
  var NIGHT = [0.02, 0.03, 0.08];
  var TWILIGHT = [0.85, 0.35, 0.10];
  var DAY = [0.45, 0.65, 0.92];
  var ZENITH_DAY = [0.18, 0.38, 0.78];

  function skyColour(hour, dayOfYear, options) {
    options = options || {};
    var a = sunAngles(hour, dayOfYear);
    var elDeg = a.elevation / DEG;
    // Three zones: below -6 degrees night, -6 to 15 twilight blend, above 15 day.
    if (elDeg <= -6) {
      return { horizon: NIGHT.slice(), zenith: NIGHT.slice() };
    }
    if (elDeg >= 15) {
      return { horizon: DAY.slice(), zenith: ZENITH_DAY.slice() };
    }
    if (elDeg < 0) {
      // Night to twilight.
      var t1 = (elDeg + 6) / 6; // 0 at -6, 1 at 0
      return {
        horizon: mix(NIGHT, TWILIGHT, t1),
        zenith: mix(NIGHT, ZENITH_DAY, t1 * 0.3)
      };
    }
    // 0 to 15: twilight to day, with the warm tint fading by elevation 10.
    var t2 = elDeg / 15;
    var warm = Math.max(0, 1 - elDeg / 10);
    var horizon = mix(TWILIGHT, DAY, t2);
    horizon = mix(horizon, DAY, warm * 0.3); // keep a little warmth low
    var zenith = mix(ZENITH_DAY, ZENITH_DAY, t2);
    return { horizon: horizon, zenith: zenith };
  }

  // ---- public ----
  function evaluate(hour, dayOfYear, options) {
    var d = sunDirection(hour, dayOfYear);
    var c = skyColour(hour, dayOfYear, options);
    var a = sunAngles(hour, dayOfYear);
    return {
      hour: hour,
      dayOfYear: dayOfYear,
      sunDirection: d,
      elevationDeg: a.elevation / DEG,
      azimuthDeg: a.azimuth / DEG,
      sky: c,
      isDay: a.elevation > 0
    };
  }

  var api = {
    evaluate: evaluate,
    sunAngles: sunAngles,
    sunDirection: sunDirection,
    skyColour: skyColour,
    declination: declination
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sky = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
