/* ============================ 战斗 ============================ */ // 回合制战斗系统：自动战斗、指令、伤害结算、捕捉、掉落、各类玩法结算

let B = null; // 当前战斗状态对象（未战斗为 null）

// 自动战斗 / 战斗速度（持久化） // 自动战斗配置，保存在 localStorage
let AUTO_BATTLE = false; // 是否开启自动战斗
let BATTLE_SPEED = 1; // 自动战斗速度（1/2/4 倍）
let _autoTimer = null; // 自动战斗定时器句柄
try{
  const bs = JSON.parse(localStorage.getItem("xywd_battle") || "{}"); // 读取上次配置
  AUTO_BATTLE = !!bs.auto; // 恢复自动战斗开关
  BATTLE_SPEED = [1,2,4].includes(bs.speed) ? bs.speed : 1; // 恢复速度（仅允许 1/2/4）
}catch(e){}
function saveBattleCfg(){ // 保存战斗配置
  try{ localStorage.setItem("xywd_battle", JSON.stringify({auto:AUTO_BATTLE, speed:BATTLE_SPEED})); }catch(e){} // 写入本地
}
function toggleAuto(){ // 切换自动战斗
  AUTO_BATTLE = !AUTO_BATTLE; // 翻转开关
  saveBattleCfg(); // 保存
  sfx("click"); // 点击音效
  if(!AUTO_BATTLE && _autoTimer){ clearTimeout(_autoTimer); _autoTimer = null; } // 关闭时取消定时器
  if(B && !B.ended){ // 战斗中
    renderBattleActions(); // 刷新指令区
    if(AUTO_BATTLE) scheduleAuto(); // 开启则安排自动出手
  }
}
function cycleSpeed(){ // 循环切换战斗速度 1→2→4→1
  BATTLE_SPEED = BATTLE_SPEED===1 ? 2 : BATTLE_SPEED===2 ? 4 : 1; // 下一档
  saveBattleCfg(); // 保存
  sfx("click"); // 点击音效
  if(B && !B.ended) renderBattleActions(); // 刷新按钮文字
}
function scheduleAuto(){ // 安排下一次自动战斗出手
  if(_autoTimer) clearTimeout(_autoTimer); // 清除旧定时器
  _autoTimer = setTimeout(()=>{ // 按速度设置延迟
    _autoTimer = null; // 清除句柄
    if(!AUTO_BATTLE || !B || B.ended) return; // 条件不再满足则返回
    B.pending = autoPick(); // 自动决策本回合行动
    doRound(); // 执行回合
  }, Math.round(1000 / BATTLE_SPEED)); // 1000ms / 速度
}
// 自动战斗策略：低血先吃药/治疗，怒气满放绝技，其次伤害技能，集火残血敌人
function autoPick(){ // AI 自动选择本回合行动
  const p = G.player; // 当前玩家
  const bu = B.team.find(u=>u.isPlayer); // 玩家战斗单位
  const skills = SECTS[p.sect].skills; // 门派技能
  const weakest = arr => arr.reduce((a,b)=>a.hp/a.mhp<=b.hp/b.mhp?a:b); // 找血量比例最低的单位
  // 玩家濒危：优先嗑血药
  if(bu && bu.hp/bu.mhp < 0.35){ // 血量低于 35%
    const pot = p.items.find(it=>ITEMS[it.id] && ITEMS[it.id].kind==="potion" && ITEMS[it.id].eff && ITEMS[it.id].eff.hp && it.qty>0); // 找可用回血药（防御无效物品 ID）
    if(pot) return { kind:"item", itemId:pot.id, targetIdx:B.team.indexOf(bu) }; // 吃药
  }
  // 队友濒危且有治疗技能：奶最残血的队友
  const heal = bu && skills.find(sk=>sk.kind==="heal" && bu.mp>=sk.cost); // 可用治疗技能
  const hurtAlly = weakest(B.team.filter(u=>u.alive)); // 最残血队友
  if(heal && hurtAlly && hurtAlly.hp/hurtAlly.mhp < 0.6) return { kind:"skill", skill:heal, targetIdx:B.team.indexOf(hurtAlly) }; // 治疗
  // 集火血量比例最低的敌人，尽快造成减员
  const alive = B.enemies.filter(u=>u.alive); // 存活敌人
  const focus = alive.length ? B.enemies.indexOf(weakest(alive)) : null; // 集火目标索引
  const ult = SECTS[p.sect].ult; // 门派绝技
  if(bu && bu.rage >= 100 && ult){ // 怒气满
    if(ult.target === "ally") return { kind:"ult", skill:ult, targetIdx:B.team.indexOf(hurtAlly) }; // 治疗型绝技给残血队友（必须带 skill）
    return { kind:"ult", skill:ult, targetIdx:focus }; // 伤害型绝技打集火目标（必须带 skill）
  }
  const dmg = skills.filter(sk=>(sk.kind==="phys"||sk.kind==="mag") && bu && bu.mp>=sk.cost); // 可用伤害技能
  if(dmg.length){ const sk = pick(dmg); return { kind:"skill", skill:sk, targetIdx:sk.target==="ally"?null:focus }; } // 随机放一个伤害技能
  return { kind:"attack", targetIdx:focus }; // 兜底普通攻击
}

// 怒气：攻击/受击积攒，满 100 可放绝技 // 怒气系统
function rageGain(u, amt){ // 为玩家单位积攒怒气
  if(!u || !u.isPlayer) return; // 仅玩家有怒气
  u.rage = Math.min(100, (u.rage||0) + amt); // 上限 100
}

/* ---- 战斗动画：伤害/治疗飘字 + 受击闪红 ---- */ // 战斗表现辅助
function unitEl(u){ // 获取战斗单位对应的 DOM 元素
  if(!u || !B) return null; // 无单位或无战斗返回
  const pool = u.side==="enemy" ? B.enemies : B.team; // 所属阵营数组
  return document.getElementById("unit-" + u.side + "-" + pool.indexOf(u)); // 按 id 取元素
}
function floatText(u, text, cls){ // 在单位头顶显示飘字
  const el = unitEl(u); // 单位元素
  if(!el) return; // 无元素返回
  const s = document.createElement("span"); // 飘字节点
  s.className = "float-text " + cls; // 样式类（dmg/crit/heal）
  s.textContent = text; // 文本
  el.appendChild(s); // 挂到单位上
  setTimeout(()=>{ if(s.parentNode) s.parentNode.removeChild(s); }, 1000); // 1 秒后移除
}
function flashHit(u){ // 受击闪红/抖动
  const el = unitEl(u); // 单位元素
  if(!el) return; // 无元素返回
  el.classList.add("hit-flash"); // 添加动画类
  setTimeout(()=>{ el.classList.remove("hit-flash"); }, 320); // 320ms 后移除
}

function makeUnit(side, cfg){ // 创建战斗单位对象
  return { side, name:cfg.name, level:cfg.level||1, species:cfg.species||null, // 阵营/名字/等级/物种
    hp:cfg.hp, mhp:cfg.mhp||cfg.hp, mp:cfg.mp||0, mmp:cfg.mmp||cfg.mp||0, // 当前/最大血蓝
    atk:cfg.atk, def:cfg.def, spd:cfg.spd, ling:cfg.ling||0, // 攻防速灵
    exp:cfg.exp||0, gold:cfg.gold||0, // 奖励
    wx: cfg.wx || (cfg.isPlayer ? SECTS[G.player.sect].wx : (cfg.isPet && cfg.species && MONSTER_WX[cfg.species]) || pick(WX_KEYS)), // 五行：玩家取门派，宠物取物种，其他随机
    isPlayer: !!cfg.isPlayer, isPet: !!cfg.isPet, boss: !!cfg.boss, // 身份标记
    sealed:0, alive:true, _def:0, rage:0, _phase2:false, status:null }; // 封印回合/存活/防御姿态/怒气/Boss二阶段/异常状态
}

// 敌人强度随玩家等级动态缩放：玩家高于怪物 2 级后，怪物属性/奖励按比例提升
function scaleMonster(m){ // 按玩家等级缩放怪物属性
  const p = G.player; // 当前玩家
  const diff = (p.level||1) - (m.level||1); // 等级差
  if(diff <= 2) return {...m}; // 差不超过 2 级不缩放
  const f = Math.min(2.5, 1 + 0.08*(diff-2)); // 属性倍率，上限 2.5
  const rf = Math.min(2, 1 + 0.1*(diff-2)); // 奖励倍率，上限 2
  return {...m, level:(m.level||1)+Math.floor((diff-2)/2), // 等级略提升
    hp:Math.round(m.hp*f), atk:Math.round(m.atk*f), def:Math.round(m.def*f), // 属性放大
    exp:Math.round((m.exp||10)*rf), gold:Math.round((m.gold||5)*rf)}; // 奖励放大
}

function startBattle(zone){ // 开始一场战斗
  if(typeof cancelRest === "function") cancelRest(); // 进入战斗时取消打坐恢复
  const p = G.player; // 当前玩家
  const e = effStats(p); // 玩家最终属性
  const n = zone.boss ? 1 : (Math.random()<0.35 ? 1 : (Math.random()<0.5 ? 2 : 3)); // 敌人数量：Boss 1 个，普通随机 1~3 个
  const enemies = []; // 敌人数组
  for(let i=0;i<n;i++){ // 逐个生成敌人
    const m = (zone.arena || zone.dungeon || zone.escort || zone.dig || zone.wboss) ? {...pick(zone.monsters)} : scaleMonster(pick(zone.monsters)); // 特殊玩法不缩放，普通探索按等级缩放
    enemies.push(makeUnit("enemy", {...m, mp:m.hp*0.5, boss:zone.boss})); // 创建敌人单位（蓝量取血量一半）
  }
  const player = makeUnit("player", { name:p.name, level:p.level, hp:p.hp, mhp:e.hp, mp:p.mp, mmp:e.mp, // 创建玩家单位
    atk:e.atk, def:e.def, spd:e.spd, ling:e.ling, isPlayer:true });
  const team = [player]; // 我方队伍
  const pet = activePet(); // 出战宠物
  if(pet){ // 有宠物则加入队伍
    const petU = makeUnit("player", { name:pet.name, level:pet.level, hp:pet.hp, mhp:pet.mhp, atk:pet.atk, def:pet.def, spd:pet.spd, ling:0, isPet:true, species:pet.species, wx:pet.wx || MONSTER_WX[pet.species] }); // 宠物单位
    petU.skills = pet.skills || []; // 继承宠物技能
    team.push(petU); // 加入队伍
  }
  B = { zone, team, enemies, pending:null, round:0, ended:false }; // 初始化战斗状态
  $("battle-log").innerHTML = ""; // 清空战斗日志
  showScreen("battle"); // 切到战斗界面
  sfx("skill"); // 技能音效
  blog(`<span class="c-sys">遭遇战斗！敌人：${enemies.map(x=>x.name).join("、")}</span>`); // 战斗日志
  renderBattle(); // 渲染战斗
  if(AUTO_BATTLE) scheduleAuto(); // 自动战斗则安排出手
}

function renderBattle(){ // 渲染战斗界面
  if(!B || B.ended) return; // 无战斗或已结束返回
  renderOrderStrip(); // 渲染行动顺序条
  const f = $("battle-field"); // 战场容器
  f.innerHTML = ""; // 清空
  const allyBox = document.createElement("div"); // 我方区块
  allyBox.className = "col"; // 样式
  allyBox.innerHTML = `<div class="muted" style="margin-bottom:6px;">我方</div><div class="row">` + B.team.map((u,i)=>unitHtml(u,i)).join("") + `</div>`; // 我方单位
  f.appendChild(allyBox); // 加入战场
  const enBox = document.createElement("div"); // 敌方区块
  enBox.className = "col"; // 样式
  enBox.innerHTML = `<div class="muted" style="margin-bottom:6px;">敌方</div><div class="row">` + B.enemies.map((u,i)=>unitHtml(u,i)).join("") + `</div>`; // 敌方单位
  f.appendChild(enBox); // 加入战场
  renderBattleActions(); // 渲染指令区
}

// 行动顺序条：按速度从快到慢预告本回合出手顺序 // 出手顺序预告
function renderOrderStrip(){
  const strip = $("order-strip"); // 顺序条容器
  if(!strip) return; // 不存在返回
  const order = [...B.team.filter(u=>u.alive), ...B.enemies.filter(u=>u.alive)].sort((a,b)=>b.spd-a.spd); // 所有存活单位按速度降序
  // 生成顺序条
  strip.innerHTML = `<span class="muted">行动顺序</span>` + order.map(u=>
    `<span class="order-chip ${u.side==='enemy'?'enemy':'ally'}">${u.name}</span>`).join("→");
}

function unitHtml(u, idx){ // 生成单个战斗单位的 HTML
  const hpP = Math.max(0, u.hp/u.mhp*100); // 血量百分比
  const seal = u.sealed>0 ? `<div class="tag" style="background:#6a4a8a;">封印</div>` : ""; // 封印标签
  const enraged = u._phase2 ? `<div class="tag" style="background:#7a2d2d;color:#ffb0b0;">狂暴</div>` : ""; // 狂暴标签
  const rageBar = u.isPlayer ? `
    <div class="bar rage-bar"><div style="width:${Math.min(100,u.rage||0)}%"></div></div>
    <div class="hp-text">怒气 ${Math.floor(u.rage||0)}/100</div>` : ""; // 玩家专属怒气条
  return `<div class="${u.side==='enemy'?'enemy':'ally'} unit" id="unit-${u.side}-${idx}">
    <div class="nm">${u.name} ${wxTag(u.wx)} ${seal}${statusTags(u)}${enraged}</div>
    <div class="muted">Lv.${u.level}</div>
    <div class="bar hp-bar"><div style="width:${hpP}%"></div></div>
    <div class="hp-text">${u.hp}/${u.mhp}</div>${rageBar}
  </div>`; // 单位卡片：名字/五行/标签/等级/血条/怒气
}

function renderBattleActions(){ // 渲染战斗指令按钮区
  if(!B || B.ended) return; // 无战斗返回
  const a = $("battle-actions"); // 指令容器
  const autoBtn = `<button class="btn ${AUTO_BATTLE?"gold":""}" onclick="toggleAuto()">自动战斗：${AUTO_BATTLE?"开":"关"}</button>`; // 自动战斗按钮
  const spdBtn = `<button class="btn" onclick="cycleSpeed()">速度：${BATTLE_SPEED}x</button>`; // 速度按钮
  if(AUTO_BATTLE){ // 自动战斗状态
    a.innerHTML = autoBtn + spdBtn + `<div class="muted" style="margin-top:8px;">自动战斗中……点击「自动战斗」可接管操作。</div>`; // 提示
  } else { // 手动操作
    const bu = B.team.find(u=>u.isPlayer); // 玩家单位
    const ult = SECTS[G.player.sect].ult; // 绝技定义
    const ultBtn = (ult && bu && bu.rage >= 100) // 怒气满时显示绝技按钮
      ? `<button class="btn gold" onclick="pickUlt()">绝技·${ult.name}（怒气100）</button>` : "";
    // 指令按钮组
    a.innerHTML = `
      <button class="btn" onclick="setAction('attack')">普通攻击<small class="muted">[1]</small></button>
      <button class="btn" onclick="openSkills()">技能<small class="muted">[2]</small></button>
      <button class="btn" onclick="openItems()">道具<small class="muted">[3]</small></button>
      <button class="btn" onclick="setAction('defend')">防御<small class="muted">[4]</small></button>
      <button class="btn" onclick="setAction('capture')">捕捉<small class="muted">[5]</small></button>
      <button class="btn danger" onclick="setAction('flee')">逃跑<small class="muted">[F]</small></button>
      ${ultBtn}${autoBtn}${spdBtn}
    `;
  }
  $("battle-targets").innerHTML = ""; // 清空目标选择区
}

function skillLevel(id){ const p=G.player; return (p.skillLv && p.skillLv[id]) || 1; } // 取技能等级（默认 1）
const SKILL_MAX_LV = 5; // 技能最高等级
// 技能等级带来的威力加成：每级 +12% // 技能实际威力
function skillPower(sk){ return Math.round(sk.power * (1 + 0.12*(skillLevel(sk.id)-1)) * 100) / 100; } // 基础威力×(1+0.12×(等级-1))
function skillUpCost(id){ return 200 * skillLevel(id); } // 升级花费：200×当前等级

function openSkills(){ // 打开技能选择列表
  const p = G.player; // 当前玩家
  const s = SECTS[p.sect]; // 门派配置
  const bu = B && B.team.find(u=>u.isPlayer); // 玩家战斗单位
  const mp = bu ? bu.mp : p.mp; // 战斗中以战斗单位的实时MP为准
  const box = $("battle-targets"); // 选择区容器
  // 生成技能按钮
  box.innerHTML = `<div class="muted">选择技能：</div><div class="skill-grid">` +
    s.skills.map(sk=>{
      const dis = mp < sk.cost ? "disabled":""; // 蓝量不足禁用
      return `<button class="btn small" ${dis} onclick="pickSkill('${sk.id}')">${sk.name} Lv.${skillLevel(sk.id)}（${sk.cost}MP）</button>`; // 技能按钮
    }).join("") + `</div>`;
}

function pickSkill(id){ // 选中一个技能
  const p = G.player; // 当前玩家
  const s = SECTS[p.sect]; // 门派配置
  const sk = s.skills.find(x=>x.id===id); // 技能定义
  B.pending = { kind:"skill", skill:sk }; // 记录待执行行动
  if(sk.target === "all" || sk.target === "ally"){ // 群体或友方技能
    if(sk.target==="ally") renderTargets("ally", applyPending); // 友方需要选目标
    else applyPending(); // 群体无需选目标直接执行
  } else {
    renderTargets("enemy", applyPending); // 单体敌方需要选目标
  }
}

function openItems(){ // 打开道具选择列表
  const p = G.player; // 当前玩家
  const potions = p.items.filter(it=>ITEMS[it.id].kind==="potion" && it.qty>0); // 背包中的药水
  const box = $("battle-targets"); // 选择区容器
  if(!potions.length){ box.innerHTML = `<div class="muted">没有可用的药品。</div>`; return; } // 无药提示
  // 生成道具按钮
  box.innerHTML = `<div class="muted">选择道具：</div><div class="skill-grid">` +
    potions.map(it=>`<button class="btn small" onclick="pickItem('${it.id}')">${ITEMS[it.id].name} ×${it.qty}</button>`).join("") + `</div>`;
}

function pickItem(id){ // 选中一个道具
  B.pending = { kind:"item", itemId:id }; // 记录行动
  renderTargets("ally", applyPending); // 选一个友方目标
}

function pickUlt(){ // 选择释放怒气绝技
  const ult = SECTS[G.player.sect].ult; // 门派绝技
  if(!ult) return; // 无绝技返回
  B.pending = { kind:"ult", skill:ult }; // 记录行动
  if(ult.target === "ally") renderTargets("ally", applyPending); // 友方目标
  else if(ult.target === "all") applyPending(); // 群体直接执行
  else renderTargets("enemy", applyPending); // 敌方目标
}

function setAction(kind){ // 设置普通行动（攻击/防御/逃跑/捕捉）
  if(kind==="defend" || kind==="flee"){ B.pending = {kind}; applyPending(); } // 防御/逃跑无需选目标
  else if(kind==="attack"){ B.pending = {kind:"attack"}; renderTargets("enemy", applyPending); } // 攻击选敌方目标
  else if(kind==="capture"){ B.pending = {kind:"capture"}; renderTargets("enemy", applyPending); } // 捕捉选敌方目标
}

function renderTargets(side, cb){ // 渲染目标选择按钮
  const pool = side==="enemy" ? B.enemies : B.team; // 目标池
  const box = $("battle-targets"); // 容器
  const alive = pool.filter(u=>u.alive); // 存活单位
  if(!alive.length){ box.innerHTML = `<div class="muted">没有可选目标。</div>`; return; } // 无目标提示
  // 生成目标按钮
  box.innerHTML = `<div class="muted">选择目标：</div>` + alive.map((u)=>{
    const idx = side==="enemy" ? B.enemies.indexOf(u) : B.team.indexOf(u); // 在池中的索引
    return `<button class="btn small" onclick="applyPending(${idx})">${u.name}</button>`; // 目标按钮
  }).join("");
}

function applyPending(targetIdx){ // 确认目标并执行本回合
  if(targetIdx===undefined && B.pending){ // 未传目标时的校验
    if(B.pending.kind==="attack" || B.pending.kind==="capture"){ return; } // 攻击/捕捉必须选目标
    if(B.pending.kind==="skill" && B.pending.skill.target==="single"){ return; } // 单体技能必须选目标
    if(B.pending.kind==="item"){ return; } // 道具必须选目标
  }
  B.pending.targetIdx = (targetIdx===undefined||targetIdx===null) ? null : targetIdx; // 记录目标索引
  doRound(); // 执行回合
}

/* ============================ 回合结算 ============================ */ // 一回合的完整结算流程

function doRound(){ // 执行一个完整回合
  if(!B || B.ended) return; // 无战斗或已结束返回
  B.round++; // 回合数 +1
  const p = B.team.find(u=>u.isPlayer); // 玩家单位
  const units = [...B.team.filter(u=>u.alive), ...B.enemies.filter(u=>u.alive)]; // 所有存活单位
  units.forEach(u=>{ u._spd = u.spd + Math.random()*8; u._def = 0; }); // 速度加随机扰动；防御姿态只持续当回合
  units.sort((a,b)=>b._spd-a._spd); // 按本回合速度降序行动

  for(const u of units){ // 依次行动
    if(!B || B.ended) break; // 战斗结束则中断
    if(!u.alive) continue; // 已死亡跳过
    // 中毒：行动前结算持续伤害
    if(u.status && u.status.poison){ // 有中毒状态
      const d = u.status.poison.dmg; // 每回合伤害
      u.hp -= d; // 扣血
      floatText(u, "-"+d, "dmg"); // 飘字
      blog(`<span class="c-dmg">${u.name} 毒发，损失 ${d} 点气血。</span>`); // 日志
      if(u.hp <= 0){ u.hp = 0; u.alive = false; blog(`<span class="c-sys">${u.name} 毒发身亡！</span>`); checkEnd(); if(!B || B.ended) break; continue; } // 毒发身亡
    }
    if(u.sealed>0){ blog(`<span class="c-info">${u.name} 被封印，无法行动。</span>`); continue; } // 被封印跳过（回合末统一递减）
    // 眩晕：跳过本回合行动
    if(u.status && u.status.stun){ blog(`<span class="c-info">${u.name} 眩晕中，无法行动。</span>`); continue; } // 眩晕跳过
    if(u.isPlayer){ resolvePlayer(p); } // 玩家行动
    else if(u.isPet){ resolvePet(u); } // 宠物行动
    else { resolveEnemy(u); } // 敌人行动
  }
  if(!B || B.ended) return; // 战斗结束返回
  B.pending = null; // 清空本回合行动
  units.forEach(u=>{ // 回合末状态递减
    if(u.sealed>0) u.sealed--; // 封印回合 -1
    if(u.status){ // 异常状态回合递减
      for(const k in u.status){ if(--u.status[k].turns <= 0) delete u.status[k]; } // 到期移除
      if(!Object.keys(u.status).length) u.status = null; // 全部到期清空对象
    }
  });
  renderBattle(); // 刷新战斗界面
  renderBattleActions(); // 刷新指令区
  if(AUTO_BATTLE) scheduleAuto(); // 自动战斗继续
}

function resolvePlayer(p){ // 执行玩家本回合选择的行动
  const act = B.pending; // 待执行行动
  if(!act){ blog(`<span class="c-info">${p.name} 选择观望。</span>`); return; } // 无行动则观望
  const e = effStats(G.player); // 玩家最终属性
  if(act.kind==="defend"){ p._def = 1; blog(`<span class="c-info">${p.name} 摆出防御姿态，本回合受到的伤害减半。</span>`); } // 防御姿态
  else { p._def = 0; } // 非防御清除姿态
  if(act.kind==="attack"){ const t = pickTarget("enemy", act.targetIdx); if(t) doDamage(p, t, e.atk, "phys", 1.0); } // 普通攻击
  else if(act.kind==="ult"){ resolveUlt(p, act.skill); } // 绝技
  else if(act.kind==="skill"){ resolveSkill(p, act.skill); } // 技能
  else if(act.kind==="item"){ resolveItem(p, act.itemId); } // 道具
  else if(act.kind==="capture"){ resolveCapture(act.targetIdx); } // 捕捉
  else if(act.kind==="flee"){ resolveFlee(); } // 逃跑
}

function resolveSkill(p, sk){ // 执行玩家技能
  const e = effStats(G.player); // 玩家最终属性
  if(p.mp < sk.cost){ blog(`<span class="c-info">${p.name} 法力不足！</span>`); sfx("error"); return; } // 蓝量不足
  p.mp -= sk.cost; // 扣蓝
  sfx(sk.kind==="heal" ? "heal" : "skill"); // 音效
  const pw = skillPower(sk); // 技能实际威力
  if(sk.kind==="seal"){ // 封印技能
    const t = pickTarget("enemy", B.pending.targetIdx); // 选目标
    if(t){ t.sealed = 2; blog(`<span class="c-sys">${p.name} 施展「${sk.name}」，${t.name} 被封印！</span>`); } // 封印 2 回合（本回合+下回合）
  } else if(sk.kind==="status"){ // 状态技能
    const t = pickTarget("enemy", B.pending.targetIdx); // 选目标
    if(t) applyStatus(p, t, sk.effect); // 施加异常状态
  } else if(sk.kind==="heal"){ // 治疗技能
    const t = pickTarget("ally", B.pending.targetIdx); // 选友方目标
    if(t){ const v = Math.round(e.ling*1.2*pw + p.level*4); t.hp = Math.min(t.mhp, t.hp+v); floatText(t, "+"+v, "heal"); blog(`<span class="c-heal">${p.name} 施展「${sk.name}」，${t.name} 恢复 ${v} 气血。</span>`); } // 治疗量 = 灵力×1.2×威力 + 等级×4
  } else { // 伤害技能（物理/法术）
    const kind = sk.kind==="mag" ? "mag":"phys"; // 伤害类型
    const base = kind==="mag" ? e.ling : e.atk; // 法术用灵力，物理用攻击
    if(sk.target==="all"){ // 群体技能
      B.enemies.filter(x=>x.alive).forEach(t=>doDamage(p,t,base,kind,pw)); // 对每个存活敌人造成伤害
    } else { // 单体技能
      const t = pickTarget("enemy", B.pending.targetIdx); // 选目标
      if(t){ doDamage(p,t,base,kind,pw); if(sk.effect && t.alive) applyStatus(p, t, sk.effect); } // 造成伤害并可能附带状态
    }
  }
}

// 怒气绝技：消耗全部怒气，造成巨额伤害/治疗 // 绝技结算
function resolveUlt(p, ult){
  ult = ult || SECTS[G.player.sect].ult; // 兜底：未传绝技时取当前门派绝技
  if(!ult) return; // 无绝技定义则直接返回
  const e = effStats(G.player); // 玩家最终属性
  p.rage = 0; // 清空怒气
  sfx("skill"); sfx("win"); // 技能 + 胜利音效
  blog(`<span class="c-gold">✦ ${p.name} 怒气爆发，施展绝技「${ult.name}」！</span>`); // 日志
  if(ult.kind === "heal"){ // 治疗型绝技
    const t = pickTarget("ally", B.pending.targetIdx); // 选友方目标
    if(t){
      const v = Math.round(e.ling*1.2*ult.power + p.level*6); // 治疗量 = 灵力×1.2×威力 + 等级×6
      t.hp = Math.min(t.mhp, t.hp+v); // 回血
      floatText(t, "+"+v, "heal"); // 飘字
      blog(`<span class="c-heal">${t.name} 恢复 ${v} 气血。</span>`); // 日志
    }
    return; // 结束
  }
  const base = ult.kind==="mag" ? e.ling : e.atk; // 伤害基数
  if(ult.target === "all"){ // 群体绝技
    B.enemies.filter(x=>x.alive).forEach(t=>doDamage(p,t,base,ult.kind,ult.power)); // 全体伤害
  } else { // 单体绝技
    const t = pickTarget("enemy", B.pending.targetIdx); // 选目标
    if(t) doDamage(p,t,base,ult.kind,ult.power); // 造成伤害
  }
}

function resolveItem(p, id){ // 使用药品道具
  const it = ITEMS[id]; // 物品定义
  const inv = G.player.items.find(x=>x.id===id); // 背包条目
  if(!inv || inv.qty<=0){ blog(`<span class="c-info">道具用完了。</span>`); sfx("error"); return; } // 无道具返回
  inv.qty--; // 数量 -1
  sfx("heal"); // 治疗音效
  const t = pickTarget("ally", B.pending.targetIdx) || p; // 药品作用于所选队友（默认自己）
  if(it.eff.hp){ const v = Math.min(it.eff.hp, t.mhp - t.hp); t.hp += v; floatText(t, "+"+v, "heal"); blog(`<span class="c-heal">${p.name} 对 ${t.name} 使用 ${it.name}，恢复 ${v} 气血。</span>`); } // 回血
  if(it.eff.mp && t.mmp > 0){ const v = Math.min(it.eff.mp, t.mmp - t.mp); t.mp += v; floatText(t, "+"+v+"MP", "heal"); blog(`<span class="c-heal">${p.name} 对 ${t.name} 使用 ${it.name}，恢复 ${v} 法力。</span>`); } // 回蓝
  if(inv.qty<=0){ const i=G.player.items.indexOf(inv); if(i>=0) G.player.items.splice(i,1); } // 用完移除
}

function resolvePet(u){ // 宠物行动：45% 概率放技能，否则普攻
  if(u.skills && u.skills.length && Math.random() < 0.45){ // 有技能且概率触发
    resolvePetSkill(u, u.skills[(Math.random()*u.skills.length)|0]); // 随机放一个技能
    return; // 结束
  }
  const t = pickTarget("enemy", null); // 随机选敌人
  if(t) doDamage(u, t, u.atk, "phys", 1.0); // 普通攻击
}

function resolvePetSkill(u, sid){ // 执行宠物技能
  const sk = PET_SKILLS[sid]; // 技能定义
  if(!sk){ const t = pickTarget("enemy", null); if(t) doDamage(u, t, u.atk, "phys", 1.0); return; } // 未知技能退化为普攻
  sfx("skill"); // 技能音效
  blog(`<span class="c-sys">${u.name} 施展「${sk.name}」！</span>`); // 日志
  if(sk.kind === "aoe"){ // 群体技能
    for(const t of B.enemies.filter(x=>x.alive)){ if(!B || B.ended) break; doDamage(u, t, u.atk, "phys", sk.power); } // 对每个敌人造成伤害
  } else if(sk.kind === "drain"){ // 吸血技能
    const t = pickTarget("enemy", null); // 随机目标
    if(t){
      const before = t.hp; // 伤害前血量
      doDamage(u, t, u.atk, "phys", sk.power); // 造成伤害
      const dealt = Math.max(0, before - Math.max(0, t.hp)); // 实际造成伤害
      if(dealt > 0 && u.alive){ u.hp = Math.min(u.mhp, u.hp + Math.round(dealt*0.5)); blog(`<span class="c-heal">${u.name} 吸取了 ${Math.round(dealt*0.5)} 点气血。</span>`); } // 吸取 50% 回血
    }
  } else if(sk.hits){ // 多段技能
    for(let i=0;i<sk.hits;i++){ // 循环段数
      if(!B || B.ended) break; // 战斗结束中断
      const t = pickTarget("enemy", null); // 每段随机选目标
      if(!t) break; // 无目标中断
      doDamage(u, t, u.atk, "phys", sk.power); // 每段伤害
    }
  } else { // 单体技能
    const t = pickTarget("enemy", null); // 随机目标
    if(t) doDamage(u, t, u.atk, "phys", sk.power); // 伤害
  }
}

// Boss 阶段机制：气血过半后进入狂暴（攻击+30%、速度+3）；牛魔王还会召唤小妖
function bossPhase(u){ // 检查并触发 Boss 二阶段
  if(!u.boss || u._phase2 || u.hp/u.mhp > 0.5) return; // 非 Boss/已狂暴/血量高于一半返回
  u._phase2 = true; // 进入狂暴
  u.atk = Math.round(u.atk*1.3); // 攻击 +30%
  u.spd += 3; // 速度 +3
  blog(`<span class="c-sys">⚡ ${u.name} 气血过半，进入狂暴状态，攻击与速度提升！</span>`); // 日志
  if(u.name === "牛魔王"){ // 牛魔王特殊：召唤小妖
    const add = makeUnit("enemy", { name:"牛妖小卒", level:u.level, // 小妖单位
      hp:Math.max(50, Math.round(u.mhp*0.15)), atk:Math.round(u.atk*0.55), // 血量 15%、攻击 55%
      def:Math.round(u.def*0.5), spd:u.spd, ling:0, exp:30, gold:20, mp:0 });
    B.enemies.push(add); // 加入敌方
    blog(`<span class="c-sys">${u.name} 怒吼一声，召唤了牛妖小卒助阵！</span>`); // 日志
    renderBattle(); // 刷新战斗界面
  }
}

function resolveEnemy(u){ // 敌人行动
  bossPhase(u); // 检查 Boss 阶段
  // 混乱：攻击自己的同伴
  if(u.status && u.status.confuse){ // 混乱状态
    const mates = B.enemies.filter(x=>x.alive && x!==u); // 其他存活敌人
    if(mates.length){ // 有同伴可打
      const t = pick(mates); // 随机选同伴
      blog(`<span class="c-sys">${u.name} 陷入混乱，转头攻击了同伴 ${t.name}！</span>`); // 日志
      doDamage(u, t, u.atk, "phys", 1.0); // 攻击同伴
      return; // 结束
    }
  }
  const t = pickTarget("player", null); // 随机选我方目标
  if(!t) return; // 无目标返回
  const r = Math.random(); // 随机数
  // 狂暴 Boss 有概率发动全体攻击
  if(u._phase2 && r < 0.22){ // 22% 概率群体攻击
    blog(`<span class="c-sys">${u.name} 狂暴挥击，横扫我方全体！</span>`); // 日志
    for(const tt of B.team.filter(x=>x.alive)){ if(!B || B.ended) break; doDamage(u, tt, u.atk, "phys", 0.85); } // 全体 85% 伤害
    return; // 结束
  }
  if(u.mp >= 8 && Math.random()<0.25){ // 25% 概率放法术
    u.mp -= 8; // 扣蓝
    doDamage(u, t, u.ling>u.atk ? u.ling : u.atk, u.ling>u.atk?"mag":"phys", 1.3); // 用法术/物理中更高者，1.3 倍
  } else {
    doDamage(u, t, u.atk, "phys", 1.0); // 普通物理攻击
  }
  // 毒物系怪物攻击附带中毒
  if(t.alive && POISON_MOBS.includes(u.species || u.name) && Math.random() < 0.25){ // 25% 概率施毒
    applyStatus(u, t, {type:"poison", chance:1, turns:3}); // 施加 3 回合中毒
  }
}

function doDamage(src, tgt, base, kind, power){ // 通用伤害结算
  let def = kind==="mag" ? tgt.def*0.5 : tgt.def; // 法术只吃一半防御
  if(tgt.status && tgt.status.defdown) def *= 0.7; // 降防：防御 -30%
  let dmg = Math.max(1, Math.round((base*1.4 + src.level*2 - def) * power * (0.85 + Math.random()*0.3))); // 伤害公式：基础×1.4+等级×2-防御，乘威力与 0.85~1.15 随机波动
  const crit = Math.random() < 0.12; // 12% 暴击
  if(crit) dmg = Math.round(dmg*1.5); // 暴击 1.5 倍
  // 五行相克
  const wm = wxMult(src.wx, tgt.wx); // 五行倍率
  if(wm !== 1) dmg = Math.max(1, Math.round(dmg*wm)); // 应用五行倍率
  if(tgt._def){ dmg = Math.max(1, Math.round(dmg/2)); } // 防御姿态伤害减半
  tgt.hp -= dmg; // 扣血
  if(tgt.side==="enemy") sfx("hit"); // 打敌人播放受击音效
  rageGain(src, 8 + Math.min(12, dmg*0.02)); // 攻击积怒（8 + 伤害×0.02，上限 +12）
  rageGain(tgt, 14);                          // 受击积怒
  flashHit(tgt); // 受击动画
  floatText(tgt, (crit ? "暴击 " : "") + "-" + dmg, crit ? "crit" : "dmg"); // 伤害飘字
  blog(`<span class="c-dmg">${src.name} 对 ${tgt.name} 造成 ${dmg} 点伤害${crit?"（暴击！）":""}${wm>1?"（五行克制！）":wm<1?"（五行被克）":""}${tgt._def?"（防御减半）":""}。</span>`); // 战斗日志
  if(tgt.hp <= 0){ tgt.hp = 0; tgt.alive = false; blog(`<span class="c-sys">${tgt.name} 倒下了！</span>`); } // 死亡判定
  checkEnd(); // 检查战斗是否结束
}

function pickTarget(side, idx){ // 选择目标单位
  const pool = side==="enemy" ? B.enemies : B.team; // 目标池
  if(idx!=null && idx>=0 && idx<pool.length && pool[idx].alive) return pool[idx]; // 指定目标有效则返回
  const alive = pool.filter(u=>u.alive); // 存活单位
  return alive.length ? pick(alive) : null; // 随机返回一个存活单位
}

function resolveCapture(idx){ // 尝试捕捉敌人为宠物
  const t = pickTarget("enemy", idx); // 目标敌人
  if(!t){ return; } // 无目标返回
  if(B.zone && B.zone.arena){ blog(`<span class="c-info">竞技场中的对手不可捕捉。</span>`); sfx("error"); return; } // 竞技场不可捕捉
  if(t.boss){ blog(`<span class="c-info">牛魔王无法被捕捉。</span>`); sfx("error"); return; } // Boss 不可捕捉
  const p = G.player; // 当前玩家
  if(p.pets.length >= 4){ blog(`<span class="c-info">召唤兽已满（4 只），无法继续捕捉。可先在「召唤兽」中放生。</span>`); sfx("error"); return; } // 宠物已满
  const hpRatio = t.hp / t.mhp; // 目标剩余血量比例
  const chance = (0.15 + (1-hpRatio)*0.45) * (t.level<=p.level?1:0.6); // 捕捉概率：血越少越高，等级高于玩家时 ×0.6
  if(Math.random() < chance){ // 捕捉成功
    const np = { name:t.name, species:t.name, level:t.level, exp:0, tier:0, hp:t.mhp, mhp:t.mhp, atk:t.atk, def:t.def, spd:t.spd, wx:t.wx, // 新宠物基础数据
      g0:{mhp:t.mhp, atk:t.atk, def:t.def, spd:t.spd}, apt:rollApt(), // 成长基础与随机资质
      skills:[PET_SPECIES_SKILL[t.name] || "zhongji"] }; // 初始技能
    p.pets.push(np); // 加入宠物列表
    if(p.activePet==null) p.activePet = 0; // 无出战宠则自动设为出战
    sfx("capture"); // 捕捉音效
    blog(`<span class="c-gold">成功捕捉 ${t.name}！它成为了你的召唤兽。</span>`); // 日志
    blog(`<span class="c-info">资质：气血${aptGrade(np.apt.hp)} · 攻击${aptGrade(np.apt.atk)} · 防御${aptGrade(np.apt.def)} · 速度${aptGrade(np.apt.spd)}；技能：${PET_SKILLS[np.skills[0]].name}</span>`); // 资质与技能日志
    // 图鉴登记
    if(np.species && !p.dex[np.species]){ // 新物种
      p.dex[np.species] = true; // 登记图鉴
      blog(`<span class="c-gold">图鉴新增：${np.species}！</span>`); // 日志
      dexCheck(blog); // 检查图鉴里程碑
    }
    B.ended = true; // 战斗结束
    endBattle(true, true); // 胜利但已捕捉（不发经验金币）
  } else { // 捕捉失败
    sfx("error"); // 失败音效
    blog(`<span class="c-info">捕捉失败，${t.name} 挣脱了！</span>`); // 日志
  }
}

function resolveFlee(){ // 尝试逃跑
  const p = B.team.find(u=>u.isPlayer); // 玩家单位
  if(Math.random() < 0.6){ // 60% 成功
    blog(`<span class="c-sys">${p.name} 成功逃离了战斗。</span>`); // 日志
    B.ended = true; // 结束战斗
    endBattle(false, false, true); // 结算（逃跑）
  } else { // 逃跑失败
    sfx("error"); // 失败音效
    blog(`<span class="c-info">逃跑失败！</span>`); // 日志
  }
}

function checkEnd(){ // 检查战斗是否分出胜负
  if(!B || B.ended) return; // 已结束返回
  if(B.enemies.every(u=>!u.alive)){ // 敌人全灭
    B.ended = true; endBattle(true, false); // 胜利结算
  } else if(B.team.every(u=>!u.alive)){ // 我方全灭
    B.ended = true; endBattle(false); // 失败结算
  }
}

function trackQuestKills(){ // 统计本场击杀对任务/图鉴/帮派任务的贡献
  const p = G.player; // 当前玩家
  for(const u of B.enemies){ // 遍历敌人
    if(u.alive) continue; // 只统计已死亡
    // 图鉴：击败计数
    const sp = u.species || u.name; // 物种名
    if(DEX_SPECIES.includes(sp)){ p.dexKills = p.dexKills || {}; p.dexKills[sp] = (p.dexKills[sp]||0) + 1; } // 图鉴击败 +1
    for(const q of QUESTS){ // 遍历任务
      if(q.target !== u.name) continue; // 目标不符跳过
      const st = p.quests[q.id] || (p.quests[q.id] = {cur:0, claimed:false}); // 任务状态
      if(st.claimed) continue; // 已领跳过
      if(st.cur < q.need){ // 未达标
        st.cur = Math.min(q.need, st.cur + 1); // 进度 +1
        if(st.cur >= q.need){ // 刚达标
          blog(`<span class="c-gold">任务「${q.name}」目标达成，可在「任务」中领取奖励！</span>`); // 提示
        }
      }
    }
  }
  // 帮派每日任务：累计击杀
  if(p.guild && p.guild.id){ // 已加入帮派
    const d = guildDaily(); // 每日任务进度
    if(!d.claimed && d.kills < d.need){ // 未完成
      const dead = B.enemies.filter(u=>!u.alive).length; // 本场击杀数
      d.kills = Math.min(d.need, d.kills + dead); // 累加进度
      if(d.kills >= d.need){ // 达成
        blog(`<span class="c-gold">帮派每日任务达成，可在「帮派」中领取奖励！</span>`); // 提示
      }
    }
  }
}

function endBattle(win, captured, fled){ // 战斗结束统一结算
  if(!B) return; // 无战斗返回
  const p = G.player; // 当前玩家
  const pu = B.team.find(u=>u.isPlayer); // 玩家战斗单位
  const pt = B.team.find(u=>u.isPet); // 宠物战斗单位
  const pet = activePet(); // 出战宠物对象
  let gainExp = 0, gainGold = 0; // 本场获得的经验/金币（用于回主界面后的结果提示）
  toast(fled ? "已逃离战斗" : (win ? (captured ? "捕捉成功！" : "战斗胜利！") : "战斗失败……"),
        fled ? "info" : (win ? "win" : "lose")); // 顶部结果提示条（自动/手动战斗都清晰可见）
  if(fled){ // 逃跑
    if(pu){ p.hp = pu.hp; p.mp = pu.mp; } // 同步玩家血蓝
    if(pt && pet){ pet.hp = pt.hp; } // 同步宠物血量
  } else if(win){ // 胜利
    if(pu){ p.hp = pu.hp; p.mp = pu.mp; } // 同步玩家血蓝
    if(pt && pet){ pet.hp = pt.hp; } // 同步宠物血量
    if(!captured){ // 非捕捉获胜才发奖励
      const exp = B.enemies.reduce((s,u)=>s+u.exp,0); // 总经验
      const gold = B.enemies.reduce((s,u)=>s+u.gold,0); // 总金币
      p.exp += exp; p.gold += gold; // 发放
      gainExp = exp; gainGold = gold; // 记录奖励，供主日志显示
      sfx("win"); // 胜利音效
      blog(`<span class="c-gold">战斗胜利！获得 ${exp} 经验、${gold} 金币。</span>`); // 日志
      const isBoss = B.enemies.some(u=>u.boss); // 是否 Boss 战
      if(isBoss) bossDrop(); else maybeDrop(); // Boss 掉落 / 普通掉落
      if(isBoss && B.zone && B.zone.id==="mowang"){ hofInc("bullKings"); } // 击杀牛魔王计入名人堂
      trackQuestKills(); // 统计任务/图鉴/帮派进度
      gainLevel(); // 检查升级
      if(pet) petGain(exp); // 宠物获得经验
    }
  } else { // 失败
    sfx("lose"); // 失败音效
    blog(`<span class="c-sys">你被击败了……</span>`); // 日志
    const e = effStats(p); // 玩家属性
    p.hp = Math.max(1, Math.round(e.hp*0.5)); // 复活后半血
    p.mp = Math.max(0, Math.round(e.mp*0.5)); // 半蓝
    p.pets.forEach(x=>x.hp = Math.max(1, Math.round(x.mhp*0.5))); // 宠物半血
  }

  autosave(); // 战斗结算（胜/负/逃跑/捕捉）后即时落盘

  // 竞技场结算：连胜继续，失败/逃跑结束挑战
  if(B.zone && B.zone.arena){ // 竞技场战斗
    const run = G.arenaRun; // 当前挑战
    if(win && run){ // 获胜
      run.streak++; // 连胜 +1
      p.arena.best = Math.max(p.arena.best||0, run.streak); // 刷新最佳
      hofUpdate({arenaBest:p.arena.best}); // 更新名人堂
      // 轮次间恢复 30%
      const e2 = effStats(p); // 属性上限
      p.hp = Math.min(e2.hp, p.hp + Math.round(e2.hp*0.3)); // 回 30% 血
      p.mp = Math.min(e2.mp, p.mp + Math.round(e2.mp*0.3)); // 回 30% 蓝
      p.pets.forEach(x=>{ x.hp = Math.min(x.mhp, x.hp + Math.round(x.mhp*0.3)); }); // 宠物回 30% 血
      if(run.streak % 3 === 0){ // 每 3 连胜额外奖励
        addItem("qhs", 2); p.gold += 200; // 强化石×2 + 200 金币
        blog(`<span class="c-gold">连胜 ${run.streak} 场！额外奖励 200 金币、强化石×2。</span>`); // 日志
      }
      renderMain(); // 刷新主界面
      B = null; // 清空战斗
      renderArena(); // 刷新竞技场
      showScreen("arena"); // 回竞技场界面
      log(`<span class="c-gold">竞技场第 ${run.streak} 轮获胜！可继续挑战或见好就收。</span>`); // 日志
      return; // 结束
    } else { // 失败/逃跑
      const streak = run ? run.streak : 0; // 本次连胜
      G.arenaRun = null; // 结束挑战
      renderMain(); // 刷新主界面
      B = null; // 清空战斗
      renderArena(); // 刷新竞技场
      showScreen("arena"); // 回竞技场界面
      log(`<span class="c-info">竞技场挑战结束，本次连胜 ${streak} 场（历史最佳 ${p.arena.best} 场）。</span>`); // 日志
      return; // 结束
    }
  }

  // 押镖结算：胜利进入下一波，全部击退发赏金；失败/逃跑镖银尽失
  if(B.zone && B.zone.escort){ // 押镖战斗
    const esc = G.escort; // 押镖状态
    if(win && esc){ // 本波获胜
      const t = ESCORT_TIERS[esc.tier]; // 档位定义
      esc.wave++; // 波次 +1
      // 波次间恢复 30%
      const e2 = effStats(p); // 属性上限
      p.hp = Math.min(e2.hp, p.hp + Math.round(e2.hp*0.3)); // 回 30% 血
      p.mp = Math.min(e2.mp, p.mp + Math.round(e2.mp*0.3)); // 回 30% 蓝
      p.pets.forEach(x=>{ x.hp = Math.min(x.mhp, x.hp + Math.round(x.mhp*0.3)); }); // 宠物回血
      if(esc.wave <= t.waves){ // 还有下一波
        renderMain(); // 刷新主界面
        B = null; // 清空战斗
        log(`<span class="c-gold">击退劫匪！押镖继续（第 ${esc.wave}/${t.waves} 波）。</span>`); // 日志
        startBattle(escortZone(esc.wave)); // 进入下一波
        return; // 结束
      }
      p.gold += t.reward; // 全部击退发赏金
      p.escort.count++; // 今日次数 +1
      G.escort = null; // 清空押镖状态
      sfx("gold"); // 金币音效
      renderMain(); // 刷新主界面
      B = null; // 清空战斗
      renderEscort(); // 刷新押镖界面
      showScreen("escort"); // 回押镖界面
      log(`<span class="c-gold">押镖成功！镖银 ${t.reward} 金币已入账。</span>`); // 日志
      return; // 结束
    }
    G.escort = null; // 失败清空押镖
    renderMain(); // 刷新主界面
    B = null; // 清空战斗
    renderEscort(); // 刷新押镖界面
    showScreen("escort"); // 回押镖界面
    log(`<span class="c-info">押镖失败，押金打了水漂……</span>`); // 日志
    return; // 结束
  }

  // 秘境试炼结算：胜利进入下一层，通关发大奖；失败/逃跑挑战结束
  if(B.zone && B.zone.dungeon){ // 秘境战斗
    const dg = G.dungeon; // 秘境进度
    if(win && dg){ // 本层获胜
      dg.floor++; // 层数 +1
      // 层间恢复 25%
      const e2 = effStats(p); // 属性上限
      p.hp = Math.min(e2.hp, p.hp + Math.round(e2.hp*0.25)); // 回 25% 血
      p.mp = Math.min(e2.mp, p.mp + Math.round(e2.mp*0.25)); // 回 25% 蓝
      p.pets.forEach(x=>{ x.hp = Math.min(x.mhp, x.hp + Math.round(x.mhp*0.25)); }); // 宠物回血
      if(dg.floor <= DUNGEON_FLOORS){ // 还有下一层
        renderMain(); // 刷新主界面
        B = null; // 清空战斗
        log(`<span class="c-gold">通过第 ${dg.floor-1} 层！秘境继续（第 ${dg.floor}/${DUNGEON_FLOORS} 层）。</span>`); // 日志
        startBattle(dungeonZone(dg.floor)); // 进入下一层
        return; // 结束
      }
      // 通关奖励
      p.dungeon.count++; // 今日次数 +1
      hofInc("dungeonClears"); // 名人堂通关数 +1
      G.dungeon = null; // 清空秘境进度
      const bonus = 500 * p.level; // 金币奖励
      const bookId = pick(Object.keys(BOOK_GAO)); // 随机低级兽诀
      p.gold += bonus; // 发金币
      addItem("qhs", 3); // 强化石×3
      addItem(bookId, 1); // 兽诀×1
      sfx("level"); // 升级音效
      renderMain(); // 刷新主界面
      B = null; // 清空战斗
      renderDungeon(); // 刷新秘境界面
      showScreen("dungeon"); // 回秘境界面
      log(`<span class="c-gold">通关秘境试炼！获得 ${bonus} 金币、强化石×3、${ITEMS[bookId].name}！</span>`); // 日志
      return; // 结束
    }
    G.dungeon = null; // 失败清空秘境
    renderMain(); // 刷新主界面
    B = null; // 清空战斗
    renderDungeon(); // 刷新秘境界面
    showScreen("dungeon"); // 回秘境界面
    log(`<span class="c-info">秘境挑战到此为止，奖励只眷顾走到最后的人。</span>`); // 日志
    return; // 结束
  }

  // 挖宝守卫战结算：回到挖宝界面
  if(B.zone && B.zone.dig){ // 挖宝守卫战斗
    if(win){ // 获胜有额外奖励
      const bonus = 200 * p.level; // 金币奖励
      p.gold += bonus; // 发金币
      addItem("qhs", 2); // 强化石×2
      log(`<span class="c-gold">击败宝穴守卫！额外获得 ${bonus} 金币、强化石×2。</span>`); // 日志
    }
    renderMain(); // 刷新主界面
    B = null; // 清空战斗
    renderDig(); // 刷新挖宝界面
    showScreen("dig"); // 回挖宝界面
    return; // 结束
  }

  // 世界 Boss 结算：未击杀则保留剩余气血，次日刷新
  if(B.zone && B.zone.wboss){ // 世界 Boss 战斗
    const wb = wbossState(); // Boss 状态
    if(win){ // 击杀成功
      wb.dead = true; // 标记已死
      wb.hp = 0; // 血量清零
      hofInc("wbossKills"); // 名人堂击杀数 +1
      const bonus = 300 * p.level; // 金币奖励
      const bookId = pick(Object.keys(BOOK_GAO)); // 随机兽诀
      p.gold += bonus; // 发金币
      addItem("qhs", 3); // 强化石×3
      addItem(bookId, 1); // 兽诀×1
      sfx("level"); // 升级音效
      log(`<span class="c-gold">你击杀了世界 Boss「混世魔王」！获得 ${bonus} 金币、强化石×3、${ITEMS[bookId].name}！</span>`); // 日志
    } else { // 未击杀保留血量
      wb.hp = Math.max(1, B.enemies[0].hp); // 记录剩余血量
      log(`<span class="c-info">世界 Boss 剩余气血 ${wb.hp}/${wb.maxHp}，可休整后再次挑战。</span>`); // 日志
    }
    renderMain(); // 刷新主界面
    B = null; // 清空战斗
    renderBoss(); // 刷新 Boss 界面
    showScreen("boss"); // 回 Boss 界面
    return; // 结束
  }

  renderMain(); // 普通战斗：刷新主界面
  showScreen("main"); // 回主界面
  if(fled) log(`<span class="c-info">你逃离了战斗，返回地图。</span>`); // 逃跑结果写入主日志
  else if(win && captured) log(`<span class="c-gold">捕捉成功，返回地图。</span>`); // 捕捉成功写入主日志
  else if(win) log(`<span class="c-gold">战斗胜利！获得 ${gainExp} 经验、${gainGold} 金币。</span>`); // 胜利结果与奖励写入主日志
  else log(`<span class="c-dmg">战斗失败，你被击败了……</span>`); // 失败结果写入主日志
  B = null; // 清空战斗
}

function maybeDrop(){ // 普通战斗 35% 概率掉落物品
  const r = Math.random(); // 随机数
  if(r < 0.35){ // 35% 掉率
    const ids = ["jcs","dsx","jxy","qhs","w1","a1","b1","zid","bk_tj","bk_lj","cbt"]; // 普通掉落池
    const id = pick(ids); // 随机一件
    sfx("gold"); // 金币音效
    if(ITEMS[id].kind === "equip"){ addEquipDrop(id); return; } // 装备走独立实例掉落
    addItem(id, 1); // 其他物品叠加入包
    blog(`<span class="c-gold">掉落物品：${ITEMS[id].name}！</span>`); // 日志
  }
}

function bossDrop(){ // Boss 掉落：1~2 件稀有/材料 + 50% 额外强化石
  // Boss 必掉 1~2 件稀有/材料
  const n = Math.random() < 0.6 ? 2 : 1; // 60% 掉 2 件，否则 1 件
  for(let i=0;i<n;i++){ // 逐件掉落
    const id = pick(BOSS_DROPS); // 从 Boss 掉落池随机
    if(ITEMS[id].kind === "equip"){ addEquipDrop(id); continue; } // 装备走独立实例掉落
    addItem(id, 1); // 其他物品入包
    const rare = ITEMS[id].rare ? "（稀有）" : ""; // 稀有标记
    blog(`<span class="c-gold rare">Boss 掉落：${ITEMS[id].name}${rare}！</span>`); // 日志
  }
  if(Math.random() < 0.5){ addItem("qhs", rnd(1,2)); blog(`<span class="c-gold">额外掉落强化石。</span>`); } // 50% 额外强化石
  sfx("gold"); // 金币音效
}

function gainLevel(){ // 检查玩家是否升级（可连升多级）
  const p = G.player; // 当前玩家
  let leveled = false; // 是否升级
  while(p.exp >= expNeed(p.level)){ // 经验足够升级
    p.exp -= expNeed(p.level); // 扣除本级所需经验
    p.level++; // 等级 +1
    const g = SECTS[p.sect].grow; // 门派成长值
    for(const k in g) p.base[k] += g[k]; // 基础属性按成长增加
    p.points += 5; // 获得 5 点属性点
    p.skillPts = (p.skillPts||0) + 1; // 获得 1 点技能点
    leveled = true; // 标记升级
    blog(`<span class="c-gold">恭喜！${p.name} 升到了 ${p.level} 级，获得 5 点属性点和 1 点技能点。</span>`); // 日志
  }
  if(leveled){ p.hp = effStats(p).hp; p.mp = effStats(p).mp; sfx("level"); hofUpdate({}); } // 升级后回满血蓝、音效、名人堂
  autosave(); // 自动存档
}

function petGain(exp){ // 出战宠物获得经验（80%）
  const pt = activePet(); // 出战宠物
  if(!pt) return; // 无宠物返回
  pt.exp += Math.round(exp*0.8); // 获得 80% 经验
  while(pt.exp >= expNeed(pt.level)){ // 可连升
    pt.exp -= expNeed(pt.level); // 扣除本级经验
    pt.level++; // 等级 +1
    petRecalc(pt); // 重算属性
    pt.hp = pt.mhp; // 升级回满血
    blog(`<span class="c-gold">召唤兽 ${pt.name} 升到了 ${pt.level} 级。</span>`); // 日志
  }
}
