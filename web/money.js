(() => {
  'use strict';

  // 金额与赔率分别缩放。只有金额按万分位读写，赔率分母仍由游戏提供。
  const MONEY_UNIT = 10000n;

  function parseMinor(value) {
    const match = /^(-?)([0-9]+)(?:\.([0-9]{1,4}))?$/.exec(String(value));
    if (!match) return null;
    const minor = BigInt(match[1] + match[2] + (match[3] || '').padEnd(4, '0'));
    return BigInt.asIntN(64, minor) === minor ? minor : null;
  }

  function formatMinor(minor) {
    if (minor == null) return '—';
    const amount = minor < 0n ? -minor : minor;
    const fraction = String(amount % MONEY_UNIT).padStart(4, '0').replace(/0{1,2}$/, '');
    return `${minor < 0n ? '-' : ''}${amount / MONEY_UNIT}.${fraction}`;
  }

  function floorPayout(totalMinor, payCoins, scale, legacy = false) {
    // 只在复盘旧明细时，按当时的分取整，再换回当前金额单位。
    const step = legacy ? 100n : 1n;
    return totalMinor * BigInt(payCoins) / (BigInt(scale) * step) * step;
  }

  window.DPlayMoney = { MONEY_UNIT, parseMinor, formatMinor, floorPayout };
})();
