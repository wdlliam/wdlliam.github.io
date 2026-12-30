/* ============================ 背包 / 商店 ============================ */ // 物品、装备、商店相关逻辑

function addItem(id, qty){ // 向背包添加物品
  const p = G.player; // 当前玩家
  const it = p.items.find(x=>x.id===id && !x.affix); // 找同 ID 且无词条的堆叠物品
  if(it) it.qty += qty; else p.items.push({id, qty}); // 有则叠数量，无则新建条目
}

const AFFIX_NAME = { atk:"攻击", def:"防御", spd:"速度" }; // 装备词条属性中文名
// 掉落装备随机生成一条词条（基础值的 20%~50%） // 词条随机函数
function rollAffix(def){ // 为装备随机生成一条附加词条
  if(!def || !def.bonus) return null; // 无属性加成则无词条
  const base = Object.values(def.bonus)[0] || 10; // 取装备首条基础属性
  const k = pick(["atk","def","spd"]); // 随机属性类型
  return { k, v: Math.max(1, Math.round(base * rnd(20,50)/100)) }; // 数值为基础值的 20%~50%
}
function affixText(af){ return af ? `${AFFIX_NAME[af.k]}+${af.v}` : ""; } // 词条转文本
// 装备掉落（独立实例，可带词条）；自动出售开启时直接折现普通装备 // 掉落处理
function addEquipDrop(id){ // 掉落一件装备到背包
  const p = G.player; // 当前玩家
  const def = ITEMS[id]; // 装备定义
  const affix = Math.random() < 0.55 ? rollAffix(def) : null; // 55% 概率带词条
  if(SETTINGS.autosell && !def.rare && !affix){ // 开了自动出售且非稀有、无词条
    const g = Math.max(1, Math.round((def.price||50)*0.5)); // 按售价一半折现
    p.gold += g; // 加金币
    blog(`<span class="c-gold">自动出售普通装备 ${def.name}，获得 ${g} 金币。</span>`); // 战斗日志
    return; // 不再入包
  }
  p.items.push({id, qty:1, affix}); // 放入背包（独立条目）
  blog(`<span class="c-gold">掉落装备：${def.name}${affix ? `（词条：${affixText(affix)}）` : ""}！</span>`); // 日志
}

function countItem(id){ // 统计背包中某物品数量
  const it = G.player.items.find(x=>x.id===id); // 找该物品
  return it ? it.qty : 0; // 无则 0
}

function renderBag(){ // 渲染背包/装备界面
  const p = G.player; // 当前玩家
  const box = $("bag-content"); // 容器
  const slotName = {weapon:"武器", armor:"铠甲", boots:"鞋子"}; // 槽位中文名
  const eq = []; // 已装备行数组
  for(const slot in p.equip){ // 遍历三个装备槽
    const unBtn = p.equip[slot] ? `<button class="btn small" onclick="unequip('${slot}')">卸下</button>` : ""; // 已装备时显示卸下按钮
    eq.push(`<div class="item-row"><span><b>${slotName[slot]}</b>：${eqLabel(slot)}</span><span>${unBtn}</span></div>`); // 生成已装备行（右侧带卸下按钮）
  }
  const rows = p.items.map((it,i)=>{ // 遍历背包物品
    const def = ITEMS[it.id]; // 物品定义
    const rare = def.rare ? `<span class="rare">[稀有]</span> ` : ""; // 稀有标记
    let act; // 操作按钮 HTML
    if(def.kind==="equip"){ // 普通装备
      const curId = p.equip[def.slot]; // 当前该槽位已装备的 ID
      const curAf = (p.equipAffix && p.equipAffix[def.slot]) || null; // 当前装备词条
      const sameId = curId === it.id; // 与已装备是同款
      const sameAll = sameId && curAf === (it.affix || null); // 同款且词条也一致
      const eqBtn = sameAll ? `<span class="muted">已装备</span>` : `<button class="btn small" onclick="equip(${i})">${sameId ? "替换" : "装备"}</button>`; // 完全同款标“已装备”，同款不同词条标“替换”
      act = `${eqBtn}<button class="btn small" onclick="sellItem(${i})">出售</button>`; // 装备可穿戴/替换 + 出售
    } else if(def.kind==="petequip"){ // 召唤兽装备
      act = `<button class="btn small" onclick="equipPetGear(${i})">给宠装备</button><button class="btn small" onclick="sellItem(${i})">出售</button>`; // 给宠装备 + 出售
    } else if(def.kind==="book"){ // 兽诀/技能书
      const gao = BOOK_GAO[it.id]; // 对应的高级书 ID
      const craft = gao && it.qty>=2 ? `<button class="btn small gold" onclick="craftBook(${i})">合成高级</button>` : ""; // 可合成时显示按钮
      act = `<button class="btn small" onclick="useItem(${i})">使用</button>${craft}`; // 使用 + 合成
    } else if(def.kind==="potion"){ // 药水
      act = `<button class="btn small" onclick="useItem(${i})">使用</button>`;
    } else { // 其他材料
      act = `<span class="muted">材料</span>`;
    }
    const afTag = it.affix ? ` <span class="tag" style="background:#2a5a3a;">${affixText(it.affix)}</span>` : ""; // 词条标签
    return `<div class="item-row"><span>${rare}${def.name} ×${it.qty}${afTag} <span class="muted">${def.desc}</span></span><span>${act}</span></div>`; // 物品行
  }).join("");
  box.innerHTML = `<h3 style="color:var(--gold);margin:8px 0;">已装备</h3>` + eq.join("") + // 已装备区
    `<div style="display:flex; justify-content:space-between; align-items:center; margin:8px 0;"><h3 style="color:var(--gold);margin:0;">背包</h3><button class="btn small" onclick="sellMaterials()">一键出售材料</button></div>` + (rows || `<div class="muted">空</div>`); // 背包区（标题与按钮用 flex 两端对齐，避免 float 溢出影响首行）
}

// 一键出售所有非稀有材料（半价回收） // 批量出售材料
function sellMaterials(){ // 出售背包中所有普通材料
  const p = G.player; // 当前玩家
  let total = 0, cnt = 0; // 总金币、总件数
  const keep = []; // 保留的物品
  for(const it of p.items){ // 遍历背包
    const def = ITEMS[it.id]; // 物品定义
    if(def && def.kind==="material" && !def.rare){ // 普通材料
      total += Math.max(1, Math.round((def.price||20)*0.5)) * it.qty; // 半价累加
      cnt += it.qty; // 件数累加
    } else keep.push(it); // 其他保留
  }
  if(!cnt){ log(`<span class="c-info">没有可出售的材料。</span>`); sfx("error"); return; } // 无可卖提示
  if(!confirm(`将出售 ${cnt} 件材料，获得 ${total} 金币，确定？`)) return; // 二次确认
  p.items = keep; // 更新背包
  p.gold += total; // 加金币
  sfx("gold"); // 金币音效
  log(`<span class="c-gold">出售材料 ×${cnt}，获得 ${total} 金币。</span>`); // 日志
  renderBag(); // 刷新背包
  renderMain(); // 刷新主界面
}

function unequip(slot){ // 卸下某槽位的装备放回背包
  const p = G.player; // 当前玩家
  if(!p.equip[slot]) return; // 该槽位为空则返回
  const id = p.equip[slot]; // 装备 ID
  const def = ITEMS[id]; // 装备定义
  if(!p.equipAffix) p.equipAffix = {weapon:null, armor:null, boots:null}; // 旧存档兜底补词条字段
  const af = p.equipAffix[slot] || null; // 原装备词条
  if(af) p.items.push({id, qty:1, affix:af}); // 带词条的装备单独回包
  else addItem(id, 1); // 无词条装备叠加入包
  p.equip[slot] = null; // 清空该槽位
  p.equipAffix[slot] = null; // 清空词条
  if(p.plus) p.plus[slot] = 0; // 强化等级随卸下清空
  if(p.reforge) p.reforge[slot] = null; // 洗炼属性随卸下清空
  sfx("click"); // 操作音效
  log(`<span class="c-info">卸下了 ${def.name}${af ? `（词条：${affixText(af)}）` : ""}。</span>`); // 日志
  autosave(); // 自动存档
  renderBag(); // 刷新背包
  renderMain(); // 刷新主界面
}

function sellItem(idx){ // 出售背包中第 idx 件物品（按售价 50% 回收）
  const p = G.player; // 当前玩家
  const it = p.items[idx]; // 该物品条目
  if(!it) return; // 不存在则返回
  const def = ITEMS[it.id]; // 物品定义
  const price = Math.max(1, Math.round((def.price || 20) * 0.5)); // 单件回收价：售价的一半
  if(!confirm(`出售 ${def.name}${it.affix ? `（词条：${affixText(it.affix)}）` : ""} ×1，获得 ${price} 金币，确定？`)) return; // 二次确认
  it.qty--; // 数量 -1
  if(it.qty <= 0) p.items.splice(idx, 1); // 用完移除条目
  p.gold += price; // 加金币
  sfx("gold"); // 金币音效
  log(`<span class="c-gold">出售了 ${def.name}，获得 ${price} 金币。</span>`); // 日志
  autosave(); // 自动存档
  renderBag(); // 刷新背包
  renderMain(); // 刷新主界面
}

function equip(idx){ // 装备背包中第 idx 件物品
  const p = G.player; // 当前玩家
  const it = p.items[idx]; // 该物品条目
  const def = ITEMS[it.id]; // 装备定义
  if(!p.equipAffix) p.equipAffix = {weapon:null, armor:null, boots:null}; // 旧存档兜底补词条字段
  const cur = p.equip[def.slot]; // 原装备 ID
  const curAffix = p.equipAffix[def.slot] || null; // 原装备词条
  if(cur === it.id && curAffix === (it.affix || null)){ // 同款同词条：已是当前装备，避免无意义互换
    log(`<span class="c-info">${def.name} 已经装备，无需更换。</span>`); // 提示
    sfx("error"); // 提示音
    return; // 不改变装备与背包
  }
  p.equip[def.slot] = it.id; // 穿上新装备
  p.equipAffix[def.slot] = it.affix || null; // 记录新装备词条
  p.plus[def.slot] = 0; // 换装后强化等级重置
  p.reforge[def.slot] = null; // 洗炼词条随旧装备一并卸下，不残留到新装备
  it.qty--; // 背包数量 -1
  if(cur){ // 有旧装备则退回背包
    if(curAffix) p.items.push({id:cur, qty:1, affix:curAffix}); // 带词条的旧装备单独回包
    else addItem(cur, 1); // 无词条旧装备叠加入包
  }
  if(it.qty<=0) p.items.splice(idx,1); // 新装备用光则移除条目
  sfx("buy"); // 购买音效
  log(`<span class="c-info">装备了 ${def.name}${it.affix ? `（词条：${affixText(it.affix)}）` : ""}。</span>`); // 日志
  autosave(); // 自动存档
  renderBag(); // 刷新背包
  renderMain(); // 刷新主界面
}

function useItem(idx){ // 使用背包物品
  const p = G.player; // 当前玩家
  const it = p.items[idx]; // 物品条目
  const def = ITEMS[it.id]; // 物品定义
  if(def.kind==="book"){ useBook(idx); return; } // 兽诀走打书逻辑
  if(def.kind!=="potion") return; // 只有药水可直接使用
  const e = effStats(p); // 计算当前上限
  if(def.eff.hp) p.hp = Math.min(e.hp, p.hp + def.eff.hp); // 回血（不超过上限）
  if(def.eff.mp) p.mp = Math.min(e.mp, p.mp + def.eff.mp); // 回蓝（不超过上限）
  it.qty--; // 数量 -1
  if(it.qty<=0) p.items.splice(idx,1); // 用完移除
  sfx("heal"); // 治疗音效
  log(`<span class="c-heal">使用了 ${def.name}。</span>`); // 日志
  renderBag(); // 刷新背包
  renderMain(); // 刷新主界面
}
