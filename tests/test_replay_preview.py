"""在本地 JS 运行时核对宝石狂潮预备行、逐路高亮、五拍回放和玩法指南。"""

from pathlib import Path
import shutil
import subprocess
import unittest


class TestReplayPreview(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    def test_live_and_snapshot_replay(self):
        subprocess.run(["node"], cwd=Path(__file__).resolve().parents[1],
                       input=CHECK_REPLAY, text=True, check=True)


CHECK_REPLAY = r"""
const assert = require('node:assert/strict');
const clicks = {};
let card;
const body = {
  style: {}, setAttribute() {}, addEventListener() {}, remove() {},
  appendChild(child) { card = child; },
  querySelector() { return this; },
  querySelectorAll(selector) {
    return [{dataset:{rmBeat:3, wePath:0, rgScene:3, rgPhase:3},
      addEventListener(_, fn) { clicks[selector] = fn; }}];
  },
};
global.document = {addEventListener() {}, getElementById: () => body, createElement: () => ({...body})};
global.window = {setTimeout() {}, clearTimeout() {}};
require('./web/money.js');
require('./web/json-inspector.js');
require('./web/rule-guide.js');
require('./web/replay-studio.js');
const studio = window.DPlayReplayStudio;
const {parseMinor, formatMinor, floorPayout} = window.DPlayMoney;
assert.equal(formatMinor(parseMinor('0')), '0.00');
assert.equal(formatMinor(parseMinor('1.5')), '1.50');
assert.equal(formatMinor(parseMinor('-0.0030')), '-0.003');
assert.equal(formatMinor(parseMinor('0.0025')), '0.0025');
assert.equal(formatMinor(parseMinor('922337203685477.5807')), '922337203685477.5807');
assert.equal(formatMinor(parseMinor('-922337203685477.5808')), '-922337203685477.5808');
assert.equal(parseMinor('922337203685477.5808'), null);
assert.equal(parseMinor('0.00250'), null);
assert.equal(floorPayout(9007199254740993n, 10000, 10000), 9007199254740993n);
const cruiseOrder = {game_code:'casual-cascade-cruise', bet_amount:'0.02', win:'0.0055'};
for (const [version, payouts, total] of [[1, ['0.00', '0.00'], '0.00'], [3, ['0.003', '0.0025'], '0.0055']]) {
  const replay = studio.buildReplayFromDetail({snapshot_version:version, snapshot:{
    bet:{size:'0.02',total:'0.02',scale:10000}, win:total,
    spin:{cascades:[{wins:[{pay:1500,odds:1500,ways:1},{pay:1250,odds:1250,ways:1}],win:2750}]},
  }}, cruiseOrder);
  const round = replay.rounds[0];
  assert.deepEqual(round.wins.map(w => w.payText), payouts);
  assert.equal(round.winText, total);
  assert.equal(replay.orderNetMinor, -145n);
  assert.equal(studio.buildReplaySumBreakdown(replay).rounds[0].winMinor, parseMinor(total));
  assert.match(studio.formatWinFormula(round.wins[0], replay.betSpec),
               version === 1 ? /旧局按分取整.*0\.00/ : /按万分位取整.*0\.003/);
}
const order = {game_code:'casual-cascade-gemfall', bet_amount:'1.00', win:'0.40'};
const initial = {
  mid_board: ['AAAEF','DAFGB','BCGHF','HDGEC'].map(row => [...row]),
  preview_board: ['C', 'B_GOLD', 'S', 'A', 'S']
};
const final = {
  mid_board: [['C','E','S','E','F'], ['D','B_GOLD','F','G','B'], ...initial.mid_board.slice(2)],
  preview_board: ['G', 'A', 'H', 'A', 'S']
};
const removed = [{row:0,col:0},{row:0,col:1},{row:0,col:2},{row:1,col:1}];
// 同列故意逆序，防止直接取数组最后一项。预备行中的 A 不可延长 3 连。
const step = {removed, placed: removed.slice().reverse().map(cell => ({
    cell, symbol: final.mid_board[cell.row][cell.col]
  })), wins:[{symbol:'A', count:3, ways:2, odds:2000, cells:removed, pay:'0.40'}], win:'0.40'};
const live = studio.buildReplayFromLiveSpin({...order, spin:{initial, final,
  cascades:[{...step, preview_after:final.preview_board}]}});
const detail = studio.buildReplayFromDetail({snapshot_version:2, snapshot:{spin:{initial, final,
  cascades:[{...step, board:initial, after:final}]}}}, order);
assert.equal(live.snapshotVersion, 3);
assert.equal(detail.snapshotVersion, 2);
for (const replay of [live, detail]) {
  const round = replay.rounds[0];
  const frames = studio.buildRoundMotionFrames(round, replay.finalBoard, false, replay.gameCode);
  assert.equal(frames.length, 5);
  frames.forEach((frame, i) => {
    assert.deepEqual(frame.board.previewBoard, i < 3 ? initial.preview_board : final.preview_board);
    assert.deepEqual(frame.board.topBoard, []);
    assert.equal(frame.board.midBoard.length, 4);
  });
  assert.equal(frames[3].previewLandings.get(1), 1);
  assert.equal(frames[3].previewLandings.size, 3);
  assert.deepEqual(frames[3].board.midBoard, final.mid_board);
  assert.equal(frames[4].stats.scatterCount, 1);
  const paths = studio.buildWinWaysDetail(round.wins[0], round.board, 10, order.game_code).paths;
  assert.equal(paths.length, 2);
  assert.ok(paths.every(path => path.length === 3 && path.every(node => !node.isTop)));
  studio.openRoundMotionModal(replay);
  clicks['[data-rm-beat]']();
  assert.equal((card.innerHTML.match(/gf-replay-preview-refill/g) || []).length, 3);
  assert.match(card.innerHTML, /B_GOLD ↓ 主盘第2行/);
  studio.closeTopModal();
  studio.openWinExplainModal(replay);
  clicks['[data-we-path]']();
  assert.match(card.innerHTML, /gf-replay-preview-dim/);
  assert.equal(card.innerHTML.match(/path-focus/g).length, 3);
  studio.closeTopModal();
}
const old = {mid_board:initial.mid_board};
const oldLive = studio.buildReplayFromLiveSpin({...order, spin:{initial:old, final:old, cascades:[step]}});
assert.equal(oldLive.snapshotVersion, 3);
studio.openRoundMotionModal(oldLive);
assert.doesNotMatch(card.innerHTML, /gf-replay-preview/);
studio.closeTopModal();
// 免费转从自己初盘开始，和上一转的终盘不同。第二轮承接本转第一轮的 preview_after。
const freeInitial = {...initial, preview_board:['A', 'A', 'A', 'A', 'S']};
const free = studio.buildReplayFromLiveSpin({...order, mode:'free', spin:{initial:freeInitial, final,
  cascades:[{...step, placed:removed.map(cell => ({cell, symbol:'A'})), preview_after:initial.preview_board},
            {...step, preview_after:final.preview_board}]}});
assert.deepEqual(free.rounds[0].board.previewBoard, freeInitial.preview_board);
assert.deepEqual(free.rounds[1].board.previewBoard, initial.preview_board);
assert.deepEqual(free.rounds[1].afterBoard, free.finalBoard);
const guide = window.DPlayRuleGuide.mountRuleGuide(body, 'gemfall');
assert.equal(body.innerHTML.match(/gf-replay-preview-tile/g).length, 5);
clicks['[data-rg-scene]']();
clicks['[data-rg-phase]']();
assert.match(body.innerHTML, /预备蓝宝 B 进入主盘/);
guide.destroy();
const docs = window.DPlayJsonInspector.lookupFieldMeaning;
assert.match(docs('preview_board'), /不计夺宝/);
assert.match(docs('preview_after'), /after.preview_board/);
"""
