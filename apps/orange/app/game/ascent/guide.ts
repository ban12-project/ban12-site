import { catchTarget } from './abilities.ts';
import { bell, flowers, gates, pool, surface, vent, walls } from './path.ts';
import type { World } from './state.ts';

const climb = '同时按住向右和跳跃，沿树干上爬';
const stream = '朝水珠跳，连线亮起时再跳一次';
const spring = '在花下蓄力弹起，升到顶再跳';

function river(w: World) {
  if (w.breath < 2.6) return '氧气不足，按住跳跃上浮换气';
  if (w.x >= pool.right - 155) return '往右游，按住跳跃跳上岸';
  if (!w.collected.includes(2) && w.x < flowers[2].x + 100)
    return '游到河中央，按住向下键找橙花';
  return '向右游，靠近气泡换气';
}

// Keep a cue through the jump it teaches. A connection can appear for only
// a few frames, too late to explain the next press for the first time.
function route(w: World) {
  const { x, y, checkpoint: id } = w;
  if (w.tide !== null || (id === 20 && x < surface.x))
    return '躲开泉潮，向右起跳后马上再跳';
  if (id === 28) return '跳过红刺，按住向右和跳跃爬树';
  if (w.wall >= 0) return climb;
  if (!w.bell && y < walls[0].top + 95 && x < gates[0].x)
    return '向左二段跳，碰响金色花铃';
  if (w.bell && x >= bell.x - 150 && x < gates[0].x && y < walls[0].top + 150)
    return '花铃响了，向右跳回根门';
  if (id === 18 && !w.vent) {
    if (w.ground === id && !w.vx && Math.abs(x - vent.x) > 105)
      return x < vent.x ? '向右走到光圈里' : '向左走到光圈里';
    return '在光圈上跳起，按向下键坠击';
  }
  if (id === 18) return '向右跳进风道，按住跳跃上升';
  if (id === 25 || id === 26) return '按住跳跃乘风，到树枝上方松手';
  if (id === 6) return '向右跳过红刺，空中再跳一次';
  if (id === 7) return climb;
  if (id === 11) return '跳过红刺，按住跳跃滑翔';
  if (id === 30) return '跳过红刺，水珠连线时再跳';
  if ((id === 3 && !w.spent.includes(0)) || id === 15 || id === 16)
    return stream;
  return '';
}

export function advice(w: World) {
  const { x, checkpoint: id } = w;
  if (w.won || w.fall || w.grip) return '';
  if (w.focus)
    return w.focus.kind === 'seed'
      ? '松开叶片键，刺种沿红点方向飞出'
      : '拖动或按方向键瞄准，松开借力';
  if (w.wall >= 0 && w.wallPower > 0.1)
    return w.wallPower < 1
      ? '按住向右，让细柄勾紧树干'
      : '松开向右的同时按跳跃，弹向左上';
  if (w.swim) return river(w);
  const guard = w.combat.foes.find(
    (f) =>
      f.bud &&
      f.hp &&
      (f.phase === 'rest' ||
        (f.phase === 'warn' && Math.abs(f.x - x) < 350) ||
        (id === 31 && f.id === gates[2].foe)),
  );
  if (guard) {
    if (
      w.combat.shots.some((s) => s.kind === 'return' && s.target === guard.id)
    )
      return '';
    return guard.phase === 'idle'
      ? '向右靠近花苞，等刺种飞来'
      : '刺种飞近时，轻点叶片键 反弹';
  }
  const instruction = route(w);
  if (instruction) return instruction;

  if (id === 0 && w.ground >= 0) return '跑到右边缘，按住跳跃越过缺口';
  if (
    id === 1 &&
    w.ground === id &&
    !w.vx &&
    !w.collected.includes(0) &&
    Math.abs(x - flowers[0].x) < 36
  )
    return spring;
  if (id === 1) return '空中再按一次跳跃，能跳得更高';
  if (id === 2 && !w.collected.includes(0)) return '左上有橙花，可向左二段跳';
  if (id === 9 && !w.collected.includes(1)) return '借水珠弹起，向左落到橙花旁';
  if (id === 12 && w.ground === id) return '借水珠走上层，或潜入暗河';
  if (id === 19 && !w.collected.includes(3)) {
    if (w.orb && catchTarget(w)?.kind === 'orb')
      return '按住叶片键，借花灯向上飞';
    if (!w.thrown) return spring;
  }
  if (id === 29 && !w.collected.includes(4))
    return '跑到树枝左端，向左二段跳可摘花';
  if (w.combat.foes.some((f) => !f.bud && f.hp && f.phase !== 'idle'))
    return '按住星光键，自动瞄准飞蛾';
  if (id === 31) return '跑到右边缘起跳，水珠连线再跳';
  if (id === 32) return '向右走到橙树下';
  return '';
}
