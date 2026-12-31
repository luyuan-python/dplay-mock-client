"""用离线引擎的实际响应验证宝石狂潮主盘逐帧显示，无需启动服务。"""

import json
from pathlib import Path
import shutil
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from mock_engine import GEMFALL_CODE, MockEngine


class TestMainPreview(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    def test_preview_playback(self):
        engine = MockEngine(seed=42)
        member = engine.members[1]
        replies = []
        gold_scenarios = [f"gold_to_wild_{n}" for n in range(1, 5)]
        for scenario in ("wild_choice", "big_cascade", *gold_scenarios, "free_spin", "no_win"):
            engine.handle_set_scenario({"scenario": scenario})
            status, reply = engine.handle_spin(GEMFALL_CODE, member, {
                "order_id": "main-preview-" + scenario,
                "sku": "free" if engine.gemfall_free_spins else "gemfallNormalSize10000Level1",
            })
            self.assertEqual(200, status)
            replies.append(reply)
        subprocess.run(["node", "-e", CHECK_FRAMES], input=json.dumps(replies), cwd=ROOT,
                       text=True, check=True)

    def test_multi_wild_uniform_substitution_no_split(self):
        engine = MockEngine(seed=42)
        # 1. 多列多 W 反拆分盘面（V4.5 赔率 H: 3连=30000，G: 4连=50000）：
        #    若错误拆成 W1(0,1)->H(3路*30000=90000) + W2(1,2)->G(2路*50000=100000) 会得 190000；
        #    正确规则要求同轮所有 WILD 统一替代同一种普通宝石 -> 全部替代 H 得 6路*30000=180000（> 全部替代 G 的 3路*50000=150000）！
        anti_split_board = [
            ["H", "W", "H", "E", "F"],
            ["H", "G", "W", "G", "A"],
            ["H", "G", "C", "D", "B"],
            ["G", "F", "C", "D", "E"],
        ]
        wins, wild_assigns = engine._gemfall_evaluate_board(anti_split_board)
        self.assertEqual(1, len(wins))
        self.assertEqual("H", wins[0]["symbol"])
        self.assertEqual(3, wins[0]["count"])
        self.assertEqual(6, wins[0]["ways"])
        self.assertEqual(180000, wins[0]["pay_coins"])
        self.assertEqual(
            [
                {"cell": {"row": 0, "col": 1}, "as": "H"},
                {"cell": {"row": 1, "col": 2}, "as": "H"},
            ],
            wild_assigns,
        )

        # 2. 统一替代 B（4路*15000=60000）的同时完整保留 A 的无百搭自然连线（5000 + 60000 = 65000）
        with_nat_board = [
            ["A", "A", "A", "C", "F"],
            ["B", "W", "D", "B", "G"],
            ["D", "B", "W", "B", "H"],
            ["E", "F", "H", "G", "E"],
        ]
        wins2, wild_assigns2 = engine._gemfall_evaluate_board(with_nat_board)
        self.assertEqual(["A", "B"], [w["symbol"] for w in wins2])
        self.assertEqual(65000, sum(w["pay_coins"] for w in wins2))
        self.assertTrue(all(wa["as"] == "B" for wa in wild_assigns2))


CHECK_FRAMES = r"""
const assert = require('node:assert/strict');
const fs = require('node:fs');
const replies = JSON.parse(fs.readFileSync(0, 'utf8'));
const elements = {};
const document = {
  getElementById(id) {
    return elements[id] ??= {classList: {add(){}, remove(){}, toggle(){}}};
  }
};
const window = {};
new Function('window', fs.readFileSync('web/money.js', 'utf8'))(window);
const app = fs.readFileSync('web/app.js', 'utf8').replace(
  '  init();', '  Object.assign(window, {state, renderCurrentFrame, runContractAssertions});'
);
new Function('window', 'document', 'localStorage', app)(window, document, {getItem: () => null});
const {state, renderCurrentFrame, runContractAssertions, __dplayBuildReplayFrames: build} = window;
state.currentGame = replies[0].data.game_code;
const checks = reply => runContractAssertions('POST', '/spin', 200, reply)
  .find(check => check.name.includes('预备行'));
const previewHtml = () => elements['gf-main-preview-row'].innerHTML;
for (const reply of replies) {
  const {spin} = reply.data;
  const original = JSON.stringify(spin);
  const frames = state.frames = build(reply.data, {reelEnter: true});
  assert.ok(checks(reply).pass);
  const goldScenario = reply.data.order_id.match(/gold_to_wild_([1-4])$/);
  if (goldScenario) {
    const count = Number(goldScenario[1]);
    const [first] = spin.cascades;
    assert.equal(first.transforms.length, count);
    assert.equal(frames[2].flippedCells.size, count);
    for (const {cell: {row, col}} of first.transforms) {
      assert.equal(frames[1].mid[row][col], 'A_GOLD');
      assert.equal(frames[2].mid[row][col], 'W');
      assert.ok(frames[2].flippedCells.has([row, col].join(',')));
      const move = first.moves.find(m => m.from.row === row && m.from.col === col);
      assert.equal(frames[3].mid[move?.to.row ?? row][col], 'W');
    }
    if (count === 1) {
      assert.equal(frames[3].mid[1][1], 'W');
      assert.ok(frames[3].moveDistMap.has('1,1'));
      assert.match(frames[3].stepHint, /百搭 W/);
    }
  }
  let expected = spin.initial.preview_board;
  for (const [index, frame] of frames.entries()) {
    if (frame.phase === 'place') {
      for (const [col, symbol] of expected.entries()) {
        const fills = frame.cascade.placed.filter(p => p.cell.col === col);
        if (!fills.length) {
          assert.equal(frame.previewBoard[col], symbol);
          assert.ok(!frame.previewDrops.has(col));
          continue;
        }
        const row = Math.max(...fills.map(p => p.cell.row));
        assert.equal(frame.previewDrops.get(col), row);
        assert.equal(frame.mid[row][col], symbol);
      }
      expected = frame.cascade.preview_after;
    }
    assert.deepEqual(frame.previewBoard, expected);
    assert.deepEqual(frame.mid.map(row => row.length), [5,5,5,5]);
    assert.equal(frame.top, null);
    state.frameIndex = index;
    renderCurrentFrame();
    assert.match(elements['btn-open-motion'].title, /5 拍回放/);
    const grid = elements['mid-board-grid'].innerHTML;
    if (frame.phase === 'hit' || frame.phase === 'vanish') {
      const count = frame.cascade.transforms.length;
      const badge = frame.phase === 'hit' ? />待转百搭 W</g : />转百搭 W</g;
      assert.equal((grid.match(badge) || []).length, count);
    }
    if (frame.phase === 'move') {
      assert.doesNotMatch(frame.label + frame.stepHint, /夺宝|新 S/);
    }
    assert.equal(previewHtml().match(/gf-main-preview-tile/g).length, 5);
    assert.ok(!previewHtml().includes('cell-coord'));
    if (frame.phase === 'place') {
      assert.equal((previewHtml().match(/gf-main-preview-enter/g) || []).length, frame.previewDrops.size);
      assert.equal((elements['mid-board-grid'].innerHTML.match(/gf-main-preview-drop/g) || []).length, frame.previewDrops.size);
    }
  }
  assert.deepEqual(expected, spin.final.preview_board);
  assert.equal(JSON.stringify(spin), original);
}
// 首列依次补三格，改变 placed 顺序不会影响最深落点。3 行 × 92px 的动画从预备行出发。
const first = replies[0];
first.data.spin.cascades[0].placed.reverse();
state.frames = build(first.data);
state.frameIndex = state.frames.findIndex(frame => frame.phase === 'place');
renderCurrentFrame();
assert.match(elements['mid-board-grid'].innerHTML, /gf-main-preview-drop" style="--drop-duration:\d+ms;--drop-px:-276px;--drop-delay:0ms;" data-cell-sym="G"/);
first.data.spin.initial.preview_board[0] = 'W';
assert.equal(checks(first).pass, false);
// 盘外 S 不产生主盘高亮。无预备行的旧数据清除之前的显示。
const noWin = replies.at(-1).data;
noWin.spin.initial.preview_board = noWin.spin.final.preview_board = Array(5).fill('S');
assert.equal(build(noWin)[0].scatterReadyCells.size, 0);
delete noWin.spin.initial.preview_board;
delete noWin.spin.final.preview_board;
state.frames = build(noWin);
state.frameIndex = 0;
renderCurrentFrame();
assert.equal(previewHtml(), '');
"""
