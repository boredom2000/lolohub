// Character registry. Each Characters/<id>/character.js calls LK.registerCharacter({...}).
// Format + rules: Characters/CLAUDE.md. Stats are real physics numbers (see physics.js), clamped to LK.STAT_LIMITS.
'use strict';
(function (LK) {
  LK.STAT_LIMITS = {
    maxSpeed: [28, 33.5],   // m/s top speed (before coins / boosts)
    accel: [8, 30],         // m/s² at standstill
    handling: [0.62, 1.22], // steering + grip multiplier
    weight: [0.7, 1.55],    // bump mass
  };
  // Old class labels, still handy as a starting point for a character's stats.
  LK.CLASSES = {
    balanced: { label: 'ALL-ROUNDER', maxSpeed: 30,   accel: 15,  handling: 1.0,  weight: 1.0 },
    zippy:    { label: 'ZIPPY',       maxSpeed: 29.0, accel: 28,  handling: 1.15, weight: 0.75 },
    heavy:    { label: 'HEAVY',       maxSpeed: 32.2, accel: 8.5, handling: 0.92, weight: 1.45 },
    wild:     { label: 'WILD',        maxSpeed: 32.0, accel: 15.5, handling: 0.66, weight: 1.0 },
  };

  LK.characters = [];
  LK.DRIVERS = LK.characters; // old name, same array
  LK.registerCharacter = function (def) {
    const s = Object.assign({}, def.stats);
    for (const k in LK.STAT_LIMITS) s[k] = LK.clamp(s[k] != null ? s[k] : LK.CLASSES.balanced[k], LK.STAT_LIMITS[k][0], LK.STAT_LIMITS[k][1]);
    def.stats = s;
    def.label = def.label || 'RACER';
    LK.characters.push(def);
    LK.characters.sort((a, b) => a.order - b.order);
  };
  LK.charById = (id) => LK.characters.find((c) => c.id === id) || LK.characters[0];
  LK.driverStats = (d) => d.stats;

  // Gauges on the select screen, 0..10, derived from the physics numbers.
  LK.gaugeStats = function (d) {
    const s = d.stats;
    return {
      speed: LK.clamp(Math.round(4 + (s.maxSpeed - 29) * 1.8), 1, 10),
      accel: LK.clamp(Math.round(2 + (s.accel - 8.5) * 0.36), 1, 10),
      handling: LK.clamp(Math.round(s.handling * 7.6 - 1.6), 1, 10),
      weight: LK.clamp(Math.round(s.weight * 6), 1, 10),
    };
  };
})(window.LK);
