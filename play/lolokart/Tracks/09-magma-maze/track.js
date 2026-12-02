// MAGMA MAZE: see CLAUDE.md in this folder.
'use strict';
(function () {
LK.registerTrack({
  id: 'magma-maze',
  order: 9,
  name: 'MAGMA MAZE',
  blurb: 'Pick your path over the lava. Dodge the boulders!',
  difficulty: 3,
  seed: 99,
  // same sky and colours as volcano-vault
  theme: Object.assign({}, LK.tracks.find((t) => t.id === 'volcano-vault').theme),
  defaults: { width: 18, shoulder: 5, wall: true, bank: 0.7, skirt: 2.6, pillars: true },
  points: [
    [133.3, -123.9, 9], [166.8, -117.8, 6.7], [199, -105, 4.6], [216.3, -81.5, 3.2], [213.6, -51.9, 3],
    [199.9, -23.8, 4.1], [189.8, 0, 6.4], [190.3, 22.7, 9.4], [194.2, 47.2, 12.4], [187.6, 70.7, 14.9],
    [164.4, 86.7, 16.5], [131.6, 92.9, 17.1], [102.6, 95.3, 16.9], [84.6, 104, 16.4], [73.1, 122.5, 16.2],
    [58.7, 143.4, 16.7], [37.1, 154.9, 18.2], [12, 152.3, 20.8], [-11.3, 142.8, 24], [-33.2, 138.7, 27.3],
    [-59.5, 145.3, 30.1], [-93, 155.8, 31.8], [-127.9, 157.2, 32.2], [-153.9, 143, 31.3], [-166.7, 117.7, 29.7],
    [-173.1, 91.3, 27.7], [-184.3, 69.5, 26.1], [-204.2, 49.6, 25.3], [-223.1, 26.6, 25.3], [-226.7, 0, 26.1],
    [-209.3, -25, 27.3], [-179.9, -43.7, 28.1], [-154.4, -58.2, 28.2], [-141.4, -74.6, 27.1], [-135.6, -95.7, 24.8],
    [-125.1, -116.2, 21.5], [-103.5, -127.3, 17.9], [-75.4, -126.2, 14.4], [-49.6, -121.2, 11.8], [-29.7, -124.2, 10.4],
    [-11, -139.7, 10], [12.6, -159.5, 10.6], [40.7, -170.1, 11.4], [67.3, -164.4, 12], [88.4, -148, 11.9],
    [107.7, -132.5, 10.9],
  ],
  forks: [
    { at: 0.218, len: 80, lanes: [9, 9], island: 7, lift: [0, 3.5], fill: 'lava', hazards: { lane: 1, type: 'lavarock', n: 2 } },
    { at: 0.411, len: 96, lanes: [8, 8, 8], island: 5, lift: [3.5, 0, 3.5], fill: 'lava', hazards: { lane: 1, type: 'barrel', n: 3 } },
    { at: 0.649, len: 90, lanes: [9, 9], island: 7, fill: 'void', hazards: { lane: 0, type: 'barrel', n: 2 } },
  ],
  areas: [
    { at: 0.509, len: 100, width: 36, surf: 'rock', obstacles: ['boulder', 'lavarock', 'lavarock', 'boulder'], count: 8 },
  ],
  boosts: [
    { at: 0.197, lane: 0, len: 8 },
    { at: 0.39, lane: -0.5, len: 8 },
    { at: 0.488, lane: 0.5, len: 8 },
    { at: 0.628, lane: 0, len: 8 },
  ],
  itemBoxes: [{ at: 0.07 }, { at: 0.34 }, { at: 0.596 }, { at: 0.8 }],
  scenery(ctx) { LK.ambiance.volcano(ctx); },
});
})();
