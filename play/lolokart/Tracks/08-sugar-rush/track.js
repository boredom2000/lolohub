// SUGAR RUSH: see CLAUDE.md in this folder.
'use strict';
(function () {
LK.registerTrack({
  id: 'sugar-rush',
  order: 8,
  name: 'SUGAR RUSH',
  blurb: 'Rolling donuts and gumdrop fields. Sweet chaos!',
  difficulty: 2,
  seed: 88,
  // same sky and colours as candy-canyon
  theme: Object.assign({}, LK.tracks.find((t) => t.id === 'candy-canyon').theme),
  defaults: { width: 18, shoulder: 5, wall: true, bank: 0.7, skirt: 2.6, pillars: true },
  points: [
    [-180.9, 85.3, 23.4], [-212, 71.4, 25.6], [-238.3, 51.8, 26.7], [-245.6, 26.2, 26.7], [-231.3, 0, 25.9],
    [-207.4, -22.1, 24.8], [-189.7, -41.2, 24], [-183.3, -61.7, 23.8], [-179.3, -84.5, 24.5], [-164.9, -104, 26],
    [-136.4, -113.3, 27.7], [-102.1, -112.2, 29.2], [-73.2, -109.5, 30], [-52.9, -115.4, 29.7], [-35.2, -131.3, 28.1],
    [-13.1, -147.9, 25.6], [13.6, -153.9, 22.5], [39.2, -146.2, 19.5], [60.9, -132.8, 17], [83.3, -124.6, 15.5],
    [113.5, -124.6, 15], [151.3, -125.6, 15.2], [186.4, -117.6, 15.7], [206.6, -97.4, 15.9], [209.9, -70.7, 15.4],
    [206.7, -44.9, 14], [210.4, -22.4, 11.7], [223.1, 0, 9], [233.2, 24.9, 6.2], [226.5, 49.2, 4.1],
    [199.8, 67.3, 3], [164.4, 77.5, 3.2], [135.3, 85.3, 4.4], [118.3, 98.2, 6.4], [106.4, 116.9, 8.6],
    [89.4, 133.8, 10.4], [64, 139.6, 11.5], [35.8, 133.5, 11.7], [11, 124.9, 11.2], [-11, 125.1, 10.4],
    [-36.5, 136.1, 9.9], [-68.2, 148.8, 10.2], [-101, 151.2, 11.5], [-126.5, 138.9, 13.9], [-142.7, 118.5, 17],
    [-157.7, 99.5, 20.4],
  ],
  forks: [
    { at: 0.205, len: 80, lanes: [9, 9], island: 7, lift: [0, 3.5], fill: 'candy', hazards: { lane: 0, type: 'candy', n: 3 } },
    { at: 0.638, len: 100, lanes: [8, 8, 8], island: 5, lift: [3, 0, 3], fill: 'candy', hazards: { lane: 1, type: 'gumdrop', n: 2 } },
  ],
  areas: [
    { at: 0.407, len: 96, width: 36, surf: 'candy', obstacles: ['donut', 'gumdrop', 'candy', 'donut'], count: 8 },
    { at: 0.846, len: 90, width: 30, surf: 'sand', obstacles: ['gumdrop', 'mud', 'candy'], count: 6 },
  ],
  boosts: [
    { at: 0.185, lane: 0, len: 8 },
    { at: 0.387, lane: -0.5, len: 8 },
    { at: 0.618, lane: 0.5, len: 8 },
    { at: 0.826, lane: 0, len: 8 },
  ],
  itemBoxes: [{ at: 0.07 }, { at: 0.34 }, { at: 0.58 }, { at: 0.8 }],
  scenery(ctx) { LK.ambiance.candy(ctx); },
});
})();
