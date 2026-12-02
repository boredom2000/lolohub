// BARNYARD BASH: see CLAUDE.md in this folder.
'use strict';
(function () {
LK.registerTrack({
  id: 'barnyard-bash',
  order: 7,
  name: 'BARNYARD BASH',
  blurb: 'Sheep, mud and a three-way split. Moo-ve it!',
  difficulty: 1,
  seed: 77,
  // same sky and colours as sunny-circuit
  theme: Object.assign({}, LK.tracks.find((t) => t.id === 'sunny-circuit').theme),
  defaults: { width: 18, shoulder: 5, wall: true, bank: 0.7, skirt: 2.6, pillars: true },
  points: [
    [-65.5, 149, 28.6], [-102, 159, 31.2], [-133.8, 153.1, 32.5], [-153.8, 133, 32.6], [-163.5, 107.4, 31.5],
    [-171.4, 84.2, 29.7], [-186.2, 65.3, 27.9], [-208.4, 47.2, 26.6], [-228.5, 25.4, 26.1], [-233.3, 0, 26.6],
    [-216.1, -24, 27.7], [-182.2, -41.2, 28.9], [-145.6, -51.1, 29.7], [-119.5, -58.7, 29.4], [-107.5, -70.7, 27.9],
    [-102.9, -89, 25.2], [-94.9, -108.6, 21.7], [-77.7, -121.2, 17.9], [-53.7, -121.9, 14.7], [-29.5, -114.5, 12.3],
    [-9.2, -108.8, 11.2], [9.6, -113.7, 11.2], [33.4, -129.9, 11.8], [65.5, -149, 12.6], [102, -159, 12.9],
    [133.8, -153.1, 12.4], [153.8, -133, 10.9], [163.5, -107.4, 8.7], [171.4, -84.2, 6.2], [186.2, -65.3, 4.1],
    [208.4, -47.2, 3], [228.5, -25.4, 3.2], [233.3, 0, 4.7], [216.1, 24, 7.2], [182.2, 41.2, 10.3],
    [145.6, 51.1, 13.2], [119.5, 58.7, 15.4], [107.5, 70.7, 16.6], [102.9, 89, 16.9], [94.9, 108.6, 16.5],
    [77.7, 121.2, 16], [53.7, 121.9, 15.9], [29.5, 114.5, 16.8], [9.2, 108.8, 18.8], [-9.6, 113.7, 21.8],
    [-33.4, 129.9, 25.2],
  ],
  forks: [
    // three ways up the hill: low and safe, the middle, or the high road
    { at: 0.228, len: 100, lanes: [8, 8, 8], island: 5, lift: [0, 0, 4], fill: 'grass', hazards: { lane: 1, type: 'hay', n: 3 } },
    { at: 0.615, len: 80, lanes: [9, 9], island: 7, lift: [3, 0], fill: 'dirt', hazards: { lane: 1, type: 'crate', n: 2 } },
  ],
  areas: [
    { at: 0.453, len: 96, width: 36, surf: 'grass', obstacles: ['sheep', 'hay', 'tree', 'sheep'], count: 8 },
    { at: 0.732, len: 90, width: 30, surf: 'dirt', obstacles: ['mud', 'tyres', 'mud', 'hay'], count: 7 },
  ],
  boosts: [
    { at: 0.207, lane: 0, len: 8 },
    { at: 0.432, lane: -0.5, len: 8 },
    { at: 0.594, lane: 0.5, len: 8 },
    { at: 0.711, lane: 0, len: 8 },
  ],
  itemBoxes: [{ at: 0.07 }, { at: 0.34 }, { at: 0.58 }, { at: 0.816 }],
  scenery(ctx) { LK.ambiance.meadow(ctx); },
});
})();
