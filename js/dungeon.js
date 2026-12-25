/* ============================ 秘境试炼 ============================ */ // 每日限次副本 + 渡劫飞升系统

const DUNGEON_FLOORS = 5; // 秘境总层数
const DUNGEON_DAILY_MAX = 2; // 每日可挑战次数

function dungeonDaily(){ // 获取/初始化今日秘境次数记录
  const p = G.player; // 当前玩家
  if(p.dungeon.day !== todayStr()) p.dungeon = { day:todayStr(), count:0 }; // 跨天重置
  return p.dungeon; // 返回记录
}
function dungeonZone(floor){ // 根据当前所在地图生成指定层的敌人配置
  const p = G.player; // 当前玩家
  const base = ZONES.find(x=>x.id===p.pos) || ZONES[0]; // 取玩家所在地图（找不到则用第一张图）
  const mult = 1 + 0.3*(floor-1); // 每层属性系数 +30%
  if(floor >= DUNGEON_FLOORS){ // 最后一层：秘境守卫
    const m = {...base.monsters[base.monsters.length-1]}; // 复制该地图最强怪物作为模板
    m.name = "秘境守卫"; // 改名
    m.hp = Math.round(m.hp*2.2); m.atk = Math.round(m.atk*2.0); // 生命 2.2 倍、攻击 2 倍
    m.def = Math.round(m.def*1.8); m.spd = m.spd; // 防御 1.8 倍，速度不变
    m.exp = Math.round((m.exp||10)*4); m.gold = Math.round((m.gold||5)*6); // 经验 4 倍、金币 6 倍
    return { id:"dungeon", name:`秘境·第${floor}层（守卫）`, monsters:[m], dungeon:true, boss:true }; // 返回单 BOSS 关卡
  }
  const monsters = base.monsters.map(m=>({ // 普通层：按系数放大每只怪物
    ...m,
    hp: Math.round(m.hp*mult), atk: Math.round(m.atk*mult), def: Math.round(m.def*mult),
    exp: Math.round((m.exp||10)*mult), gold: Math.round((m.gold||5)*mult),
  }));
  return { id:"dungeon", name:`秘境·第${floor}层`, monsters, dungeon:true }; // 返回该层配置
}
function renderDungeon(){ // 渲染秘境界面
  const p = G.player; // 当前玩家
  const d = dungeonDaily(); // 今日次数记录
  const left = DUNGEON_DAILY_MAX - d.count; // 剩余次数
  // 写入内容
  $("dungeon-content").innerHTML = `
    <div class="muted" style="margin-bottom:10px;">今日剩余挑战次数：<b style="color:var(--gold2)">${left}</b> / ${DUNGEON_DAILY_MAX}</div>
    <div class="panel" style="margin:0;">
      <div class="muted" style="margin-bottom:8px;">共 ${DUNGEON_FLOORS} 层：第 1~${DUNGEON_FLOORS-1} 层敌人逐层增强 30%，第 ${DUNGEON_FLOORS} 层为秘境守卫（约 2 倍属性）。层间恢复 25% 气血法力。</div>
      <button class="btn gold" ${left<=0 ? "disabled" : ""} onclick="startDungeon()">进入秘境</button>
    </div>`;
}
function startDungeon(){ // 开始秘境挑战
  const p = G.player; // 当前玩家
  const d = dungeonDaily(); // 今日次数
  if(d.count >= DUNGEON_DAILY_MAX){ log(`<span class="c-info">今日秘境次数已用完。</span>`); sfx("error"); return; } // 次数耗尽提示
  G.dungeon = { floor:1 }; // 初始化秘境进度为第 1 层
  sfx("skill"); // 技能音效
  log(`<span class="c-sys">你踏入了幽深的秘境……（第 1/${DUNGEON_FLOORS} 层）</span>`); // 日志
  renderMain(); // 刷新主界面
  startBattle(dungeonZone(1)); // 进入第 1 层战斗
}

/* ============================ 渡劫飞升 ============================ */ // 满级后转生重练的成长系统

const ASC_LEVEL_REQ = 30; // 飞升所需最低等级
const ASC_ALLOC_KEYS = { hp:"气血", mp:"法力", atk:"攻击", def:"防御", spd:"速度", ling:"灵力" }; // 飞升可加点属性及中文名

function ascEligible(){ // 是否满足飞升条件
  const p = G.player; // 当前玩家
  if(!p || p.level < ASC_LEVEL_REQ) return false; // 等级不足
  const q5 = p.quests && p.quests.q5; // 主线任务 q5（讨伐魔王）
  return !!(q5 && q5.claimed); // 必须已完成并领取该任务
}
// 飞升点属性倍率：每点 +3% // 永久加成计算
function ascMult(p, k){ // 某属性的飞升倍率
  const a = (p.asc && p.asc.alloc && p.asc.alloc[k]) || 0; // 已投入点数
  return 1 + 0.03*a; // 每点 +3%
}
function renderAscend(){ // 渲染渡劫飞升界面
  const p = G.player; // 当前玩家
  const asc = p.asc; // 飞升数据
  const q5 = p.quests && p.quests.q5; // 主线任务状态
  const condLv = p.level >= ASC_LEVEL_REQ; // 等级条件
  const condBoss = !!(q5 && q5.claimed); // 任务条件
  let html = `<div class="panel" style="margin:0 0 10px 0;">
    <h2>飞升条件</h2>
    <div class="${condLv?"quest-done":"muted"}">${condLv?"✔":"✘"} 等级达到 ${ASC_LEVEL_REQ}（当前 Lv.${p.level}）</div>
    <div class="${condBoss?"quest-done":"muted"}">${condBoss?"✔":"✘"} 完成任务「讨伐魔王」（击败牛魔王并领取奖励）</div>
    <div style="margin-top:10px;">${ascEligible()
      ? `<button class="btn gold" onclick="doAscend()">渡劫飞升（第 ${asc.count+1} 次）</button>`
      : `<span class="muted">条件未达成</span>`}</div>
    <div class="muted" style="margin-top:8px;">飞升后等级重置为 1、属性点重新分配（保留门派、金币、装备、召唤兽与技能等级），并获得飞升点。飞升点可永久强化属性（每点 +3%，跨飞升累计）；飞升次数越多，获得的点数越多。</div>
  </div>
  <div class="panel" style="margin:0;">
    <h2>飞升强化（已飞升 ${asc.count} 次 · 可用点数 <b style="color:var(--gold2)">${asc.pts}</b>）</h2>`;
  for(const k in ASC_ALLOC_KEYS){ // 遍历六项可加点属性
    const v = asc.alloc[k]||0; // 已投入点数
    html += `<div class="item-row">
      <span><b>${ASC_ALLOC_KEYS[k]}</b> +${3*v}%<div class="muted">已投入 ${v} 点</div></span>
      <span><button class="btn small gold" ${asc.pts<1?"disabled":""} onclick="ascAllocPt('${k}')">+1（+3%）</button></span>
    </div>`;
  }
  html += `</div>`; // 关闭面板
  $("ascend-content").innerHTML = html; // 写入界面
}
function ascAllocPt(k){ // 消耗 1 点飞升点加某属性
  const p = G.player; // 当前玩家
  if(!p.asc || p.asc.pts < 1){ sfx("error"); return; } // 无点数返回
  p.asc.pts--; // 扣点数
  p.asc.alloc[k] = (p.asc.alloc[k]||0) + 1; // 对应属性点数 +1
  sfx("forge"); // 锻造音效
  renderAscend(); // 刷新飞升界面
  renderMain(); // 刷新主界面
}
function doAscend(){ // 执行渡劫飞升
  const p = G.player; // 当前玩家
  if(!ascEligible()){ sfx("error"); return; } // 条件不满足返回
  if(!confirm(`确定渡劫飞升吗？\n等级将重置为 1（属性点重新分配），保留门派、金币、装备、召唤兽与技能等级，并获得飞升点。`)) return; // 二次确认
  p.asc.count++; // 飞升次数 +1
  const gained = 8 + (p.asc.count-1)*2; // 本次获得飞升点（首次 8 点，之后每多一次 +2）
  p.asc.pts += gained; // 累加到可用点数
  p.level = 1; // 等级重置
  p.exp = 0; // 经验清零
  p.base = {...SECTS[p.sect].base}; // 基础属性回到门派初始值
  p.alloc = {hp:0,mp:0,atk:0,def:0,spd:0,ling:0}; // 属性加点清零
  p.points = 5; // 重新给 5 点自由属性点
  const e = effStats(p); // 重新计算最终属性
  p.hp = e.hp; p.mp = e.mp; // 回满血蓝
  hofUpdate({}); // 更新名人堂/排行数据
  autosave(); // 自动存档
  sfx("win"); sfx("level"); // 胜利 + 升级音效
  log(`<span class="c-gold">⚡ 天降雷劫，${p.name} 渡劫成功，完成第 ${p.asc.count} 次飞升！获得 ${gained} 飞升点，等级重置，来日根基更胜往昔。</span>`); // 日志
  renderAscend(); // 刷新飞升界面
  renderMain(); // 刷新主界面
}
