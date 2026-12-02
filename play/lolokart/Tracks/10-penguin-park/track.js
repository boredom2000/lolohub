// PENGUIN PARK: see CLAUDE.md in this folder.
'use strict';
(function () {
LK.registerTrack({
  id: 'penguin-park',
  order: 10,
  name: 'PENGUIN PARK',
  blurb: 'Slippery ice fields full of sliding penguins.',
  difficulty: 2,
  seed: 110,
  // same sky and colours as frosty-peaks
  theme: Object.assign({}, LK.tracks.find((t) => t.id === 'frosty-peaks').theme),
  defaults: { width: 18, shoulder: 5, wall: true, bank: 0.7, skirt: 2.6, pillars: true },
  points: [
    [-77.9, 143, 24.5], [-121.5, 153, 20.9], [-155.5, 143.7, 17.8], [-170.4, 119, 15.6], [-171.5, 91, 14.6],
    [-173.3, 68.7, 14.6], [-185.4, 52.5, 15.2], [-204.4, 37.4, 15.7], [-219.3, 19.7, 15.6], [-223.9, 0, 14.6],
    [-222.6, -20, 12.5], [-222.7, -40.7, 9.8], [-223.9, -63.5, 6.9], [-216.6, -85.9, 4.4], [-191.7, -101.7, 3],
    [-151.9, -106.1, 3], [-111.1, -102.7, 4.3], [-82.2, -103.4, 6.6], [-64.8, -118.9, 9.3], [-46.9, -147.3, 11.8],
    [-18.2, -173.8, 13.6], [19, -181.3, 14.3], [52.4, -164.6, 14.2], [73.2, -134.4, 13.5], [86.1, -108.4, 12.9],
    [104.8, -96.9, 13], [137.7, -96.2, 14.1], [178.6, -94.8, 16.4], [212.4, -84.2, 19.6], [228.5, -64.8, 23.4],
    [230.1, -42.1, 26.9], [227.8, -20.4, 29.6], [227.4, 0, 31.1], [224.5, 20.1, 31.3], [211.9, 38.7, 30.4],
    [190, 53.8, 29], [169, 67, 27.7], [158.4, 84.1, 26.9], [156.2, 109.1, 27.1], [149.2, 137.9, 28.2],
    [125.5, 158, 29.8], [86.4, 158.5, 31.4], [44.9, 141, 32.3], [12.6, 119.9, 32.2], [-11.8, 112.4, 30.7],
    [-39.4, 123.6, 28],
  ],
  forks: [
    { at: 0.361, len: 80, lanes: [9, 9], island: 7, lift: [0, 3.5], fill: 'snow', hazards: { lane: 0, type: 'snowman', n: 2 } },
    { at: 0.545, len: 100, lanes: [8, 8, 8], island: 5, lift: [0, 3, 0], fill: 'water', hazards: { lane: 2, type: 'crystal', n: 2 } },
  ],
  areas: [
    { at: 0.27, len: 96, width: 36, surf: 'ice', obstacles: ['penguin', 'snowman', 'penguin', 'crystal'], count: 9 },
    { at: 0.862, len: 90, width: 30, surf: 'snow', obstacles: ['pine', 'snowman', 'penguin'], count: 6 },
  ],
  boosts: [
    { at: 0.251, lane: 0, len: 8 },
    { at: 0.342, lane: -0.5, len: 8 },
    { at: 0.526, lane: 0.5, len: 8 },
    { at: 0.843, lane: 0, len: 8 },
  ],
  itemBoxes: [{ at: 0.07 }, { at: 0.428 }, { at: 0.628 }, { at: 0.8 }],
  scenery(ctx) { LK.ambiance.frost(ctx); },
});
})();
