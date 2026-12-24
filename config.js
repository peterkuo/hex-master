'use strict';

const HexConfig = {
  id: 'hex-master',
  publicUrl: 'https://peterkuo.github.io/hex-master/',
  shortUrlLabel: 'peterkuo.github.io/hex-master',
  downloadPrefix: 'hex-master',
  levels: [1, 2, 3, 4, 5, 6],
  defaultLevel: 3,
  defaultSize: 11,
  sizes: [7, 9, 11],
  isMaster: true
};
if (typeof module !== 'undefined' && module.exports) module.exports = HexConfig;
