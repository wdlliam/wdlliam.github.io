/* ============================ 装备强化 ============================ */ // 装备强化与洗炼系统

const SLOT_NAME = { weapon:"武器", armor:"铠甲", boots:"鞋子" }; // 装备槽位中文名映射

function forgeCost(slot){ // 计算强化一次的花费（金币）
  const p = G.player; // 当前玩家
  const id = p.equip[slot]; // 该槽位装备 ID
  const plus = p.plus[slot]||0; // 当前强化等级
  const base = id ? ITEMS[id].price : 100; // 以装备售价为基准价，无装备默认 100
  return Math.round(base * (plus+1) * 0.4); // 花费随强化等级线性增长
}
function forgeChance(slot){ // 计算强化成功率
  const plus = G.player.plus[slot]||0; // 当前强化等级
  return Math.max(0.35, 1 - plus*0.12); // 每级 -12%，最低保底 35%
}

function renderForge(){ // 渲染强化/洗炼界面
  const p = G.player; // 当前玩家
  const box = $("forge-content"); // 内容容器
  const stones = countItem("qhs"); // 背包中的强化石数量
  let html = `<div class="muted" style="margin-bottom:10px;">强化石：<b style="color:var(--gold2)">${stones}</b> 颗　金币：<b style="color:var(--gold2)">${p.gold}</b></div>`; // 顶部资源栏
  for(const slot of ["weapon","armor","boots"]){ // 遍历三个装备槽位
    const id = p.equip[slot]; // 当前装备 ID
    const plus = p.plus[slot]||0; // 强化等级
    if(!id){ // 槽位为空
      html += `<div class="item-row"><span><b>${SLOT_NAME[slot]}</b>：<span class="muted">未装备</span></span><span></span></div>`; // 显示未装备
      continue; // 跳过后续
    }
    const def = ITEMS[id]; // 装备定义
    const cost = forgeCost(slot); // 本次强化花费
    const chance = Math.round(forgeChance(slot)*100); // 成功率百分比
    const curBonus = Object.entries(slotBonus(slot)).map(([k,v])=>`${({atk:"攻击",def:"防御",spd:"速度"})[k]||k} +${v}`).join("，"); // 当前属性加成文本
    const nextBonus = Object.entries(def.bonus).map(([k,v])=>`${({atk:"攻击",def:"防御",spd:"速度"})[k]||k} +${Math.round(v*(1+0.15*(plus+1)))}`).join("，"); // 强化后的属性预览
    const disabled = (p.gold<cost || stones<1) ? "disabled" : ""; // 金币或强化石不足则禁用按钮
    // 装备强化行
    html += `<div class="item-row">
      <span><b>${SLOT_NAME[slot]}</b>：${def.name} <span class="tag plus">+${plus}</span>
        <div class="muted">当前：${curBonus}　→　强化后：${nextBonus}</div>
        <div class="muted">花费 ${cost}G + 强化石×1，成功率 ${chance}%</div>
      </span>
      <span><button class="btn small gold" ${disabled} onclick="forge('${slot}')">强化</button></span>
    </div>`;
    // 洗炼：消耗金币+强化石，随机一条附加属性，可保留或替换 // 洗炼区块
    const rf = (p.reforge && p.reforge[slot]) || null; // 该装备已有的洗炼附加属性
    const pend = (G.reforgeRoll && G.reforgeRoll.slot === slot) ? G.reforgeRoll : null; // 当前待确认的洗炼结果
    const rfName = k => ({atk:"攻击",def:"防御",spd:"速度"})[k] || k; // 属性英文名转中文
    const rfCost = REFORGE_COST; // 洗炼花费
    const canRoll = p.gold >= rfCost.gold && stones >= rfCost.stone; // 资源是否足够洗炼
    // 洗炼行（紫色左边框）
    html += `<div class="item-row" style="border-left:3px solid #6a5acd;">
      <span><b>洗炼</b>：${rf ? `${rfName(rf.k)} +${rf.v}` : '<span class="muted">暂无附加属性</span>'}
        ${pend ? `<div style="color:var(--gold2);">新属性：${rfName(pend.k)} +${pend.v}</div>` : ""}
        <div class="muted">每次消耗 ${rfCost.gold}G + 强化石×${rfCost.stone}，随机获得一条附加属性（数值为该装备基础属性的 30%~80%）</div>
      </span>
      <span>${pend
        ? `<button class="btn small gold" onclick="applyReforge('${slot}')">替换</button>
           <button class="btn small" onclick="keepReforge()">保留</button>`
        : `<button class="btn small" ${canRoll ? "" : "disabled"} onclick="rollReforge('${slot}')">洗炼</button>`}
      </span>
    </div>`;
  }
  box.innerHTML = html; // 写入界面
}

const REFORGE_COST = { gold:150, stone:1 }; // 洗炼固定花费：150 金币 + 1 强化石
function rollReforge(slot){ // 洗炼：扣除资源并随机生成一条新属性
  const p = G.player; // 当前玩家
  const id = p.equip[slot]; // 该槽位装备
  if(!id) return; // 无装备不能洗炼
  if(p.gold < REFORGE_COST.gold || countItem("qhs") < REFORGE_COST.stone){ // 资源不足
    log(`<span class="c-info">金币或强化石不足，无法洗炼。</span>`); sfx("error"); return; // 提示并返回
  }
  p.gold -= REFORGE_COST.gold; // 扣金币
  const s = p.items.find(x=>x.id==="qhs"); // 找强化石
  s.qty -= REFORGE_COST.stone; if(s.qty<=0) p.items.splice(p.items.indexOf(s),1); // 扣强化石，用光则移除
  const base = Object.values(ITEMS[id].bonus)[0] || 10; // 以装备首条基础属性为基准
  G.reforgeRoll = { slot, k: pick(["atk","def","spd"]), v: Math.max(1, Math.round(base * rnd(30,80)/100)) }; // 随机属性类型与数值（基础值 30%~80%）
  sfx("click"); // 点击音效
  renderForge(); // 刷新界面
}
function applyReforge(slot){ // 确认采用新洗炼属性
  const p = G.player; // 当前玩家
  const roll = G.reforgeRoll; // 待确认结果
  if(!roll || roll.slot !== slot) return; // 校验
  p.reforge[slot] = { k:roll.k, v:roll.v }; // 写入该装备的附加属性
  G.reforgeRoll = null; // 清除待确认状态
  sfx("forge"); // 锻造音效
  const rfName = k => ({atk:"攻击",def:"防御",spd:"速度"})[k] || k; // 属性中文名
  log(`<span class="c-gold">洗炼成功！${ITEMS[p.equip[slot]].name} 获得附加属性：${rfName(roll.k)} +${roll.v}。</span>`); // 日志
  renderForge(); // 刷新强化界面
  renderMain(); // 刷新主界面属性
}
function keepReforge(){ // 放弃本次洗炼结果
  G.reforgeRoll = null; // 清除待确认
  sfx("click"); // 点击音效
  renderForge(); // 刷新界面
}

function forge(slot){ // 执行一次装备强化
  const p = G.player; // 当前玩家
  const id = p.equip[slot]; // 装备 ID
  if(!id) return; // 无装备返回
  const stones = countItem("qhs"); // 强化石数量
  const cost = forgeCost(slot); // 强化花费
  if(stones < 1){ log(`<span class="c-info">强化石不足。</span>`); sfx("error"); return; } // 强化石不足提示
  if(p.gold < cost){ log(`<span class="c-info">金币不足。</span>`); sfx("error"); return; } // 金币不足提示
  // 消耗 // 扣除材料
  p.gold -= cost; // 扣金币
  const s = p.items.find(x=>x.id==="qhs"); // 找强化石
  s.qty--; if(s.qty<=0) p.items.splice(p.items.indexOf(s),1); // 扣一颗，用光移除
  const chance = forgeChance(slot); // 成功率
  if(Math.random() < chance){ // 判定成功
    p.plus[slot]++; // 强化等级 +1
    sfx("forge"); // 锻造音效
    log(`<span class="c-gold">强化成功！${ITEMS[id].name} 提升到 +${p.plus[slot]}。</span>`); // 成功日志
  } else { // 失败
    sfx("error"); // 失败音效
    log(`<span class="c-info">强化失败，材料已消耗，装备保持 +${p.plus[slot]}。</span>`); // 失败日志（不降级）
  }
  autosave(); // 自动存档
  renderForge(); // 刷新强化界面
  renderMain(); // 刷新主界面
}
