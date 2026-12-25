/* ============================ 帮派 ============================ */ // 帮派捐献、修炼、每日任务；押镖、挖宝、世界Boss、坐骑、姻缘

function guildDaily(){ // 获取/初始化今日帮派任务进度
  const g = G.player.guild; // 帮派数据
  const t = todayStr(); // 今天日期
  if(!g.daily || g.daily.day !== t) g.daily = { day:t, kills:0, need:GUILD_DAILY_NEED, claimed:false }; // 跨天重置
  return g.daily; // 返回每日任务对象
}
function xiuCost(key){ return 30 * ((G.player.guild.xiu[key]||0) + 1); } // 修炼下一级所需贡献（30×等级）
function renderGuild(){ // 渲染帮派界面
  const p = G.player; // 当前玩家
  const box = $("guild-content"); // 容器
  if(!p.guild.id){ // 未加入帮派
    // 显示帮派列表
    box.innerHTML = `<div class="muted" style="margin-bottom:10px;">你还未加入帮派。加入后可捐献获得贡献，用贡献修炼属性（攻击/防御/气血每级 +3%），并完成每日帮派任务。</div>
      <div class="row">` + Object.entries(GUILDS).map(([id,g])=>`
      <div class="col panel" style="margin:0;border-left:4px solid ${g.color};">
        <div style="font-weight:bold;color:${g.color};">${g.name}</div>
        <div class="muted" style="margin:6px 0;">${g.desc}</div>
        <button class="btn small gold" onclick="joinGuild('${id}')">加入</button>
      </div>`).join("") + `</div>`;
    return; // 结束
  }
  const g = GUILDS[p.guild.id]; // 当前帮派定义
  const d = guildDaily(); // 每日任务进度
  const xName = {atk:"攻击", def:"防御", hp:"气血"}; // 修炼属性中文名
  let html = `<div style="margin-bottom:10px;">
      <b style="color:${g.color};font-size:16px;">${g.name}</b>
      <span class="muted">　贡献：<b style="color:var(--gold2)">${p.guild.contrib}</b></span>
    </div>
    <div class="panel" style="margin:0 0 10px 0;">
      <h2>帮派捐献</h2>
      <div class="muted" style="margin-bottom:8px;">捐献 ${GUILD_DONATE_GOLD} 金币，获得 ${GUILD_DONATE_CONTRIB} 点贡献。</div>
      <button class="btn small" ${p.gold < GUILD_DONATE_GOLD ? "disabled" : ""} onclick="donateGuild()">捐献 ${GUILD_DONATE_GOLD}G</button>
    </div>
    <div class="panel" style="margin:0 0 10px 0;">
      <h2>帮派修炼（每级 +3%，最高 ${XIU_MAX} 级）</h2>`; // 帮派信息 + 捐献 + 修炼标题
  for(const k of ["atk","def","hp"]){ // 三个修炼项
    const lv = p.guild.xiu[k]||0; // 当前等级
    const cost = xiuCost(k); // 下一级花费
    const disabled = (lv >= XIU_MAX || p.guild.contrib < cost) ? "disabled" : ""; // 不可升级条件
    html += `<div class="item-row">
      <span><b>${xName[k]}修炼</b> Lv.${lv}${lv>=XIU_MAX ? "（已满）" : ""}
        <div class="muted">${xName[k]} +${3*lv}%${lv<XIU_MAX ? `，下级需 ${cost} 贡献` : ""}</div>
      </span>
      <span>${lv<XIU_MAX ? `<button class="btn small gold" ${disabled} onclick="trainXiu('${k}')">修炼</button>` : ""}</span>
    </div>`;
  }
  html += `</div>
    <div class="panel" style="margin:0 0 10px 0;">
      <h2>帮派每日任务</h2>
      <div class="muted">击败任意怪物 ${d.need} 只（${d.kills}/${d.need}），奖励 ${GUILD_DAILY_REWARD.contrib} 贡献、${GUILD_DAILY_REWARD.gold} 金币。</div>
      <div style="margin-top:8px;">${d.claimed
        ? `<span class="quest-done">今日已领取</span>`
        : (d.kills >= d.need
          ? `<button class="btn small gold" onclick="claimGuildDaily()">领取奖励</button>`
          : `<span class="muted">去「探索当前地图」战斗即可累计进度</span>`)}
      </div>
    </div>
    <div><button class="btn small danger" onclick="leaveGuild()">退出帮派（清空贡献与修炼）</button></div>`; // 每日任务与退出按钮
  box.innerHTML = html; // 写入容器
}
function joinGuild(id){ // 加入指定帮派
  const p = G.player; // 当前玩家
  p.guild.id = id; // 记录帮派
  p.guild.contrib = 0; // 贡献清零
  p.guild.xiu = {atk:0,def:0,hp:0}; // 修炼清零
  sfx("win"); // 胜利音效
  log(`<span class="c-sys">你加入了「${GUILDS[id].name}」！</span>`); // 日志
  renderGuild(); // 刷新帮派界面
  renderMain(); // 刷新主界面
}
function leaveGuild(){ // 退出帮派
  if(!confirm("确定退出帮派吗？贡献与修炼将全部清空。")) return; // 二次确认
  const p = G.player; // 当前玩家
  const name = GUILDS[p.guild.id].name; // 帮派名
  p.guild.id = null; // 清空帮派
  p.guild.contrib = 0; // 清空贡献
  p.guild.xiu = {atk:0,def:0,hp:0}; // 清空修炼
  sfx("click"); // 点击音效
  log(`<span class="c-info">你退出了「${name}」。</span>`); // 日志
  renderGuild(); // 刷新帮派界面
  renderMain(); // 刷新主界面
}
function donateGuild(){ // 帮派捐献
  const p = G.player; // 当前玩家
  if(p.gold < GUILD_DONATE_GOLD){ log(`<span class="c-info">金币不足。</span>`); sfx("error"); return; } // 金币不足
  p.gold -= GUILD_DONATE_GOLD; // 扣金币
  p.guild.contrib += GUILD_DONATE_CONTRIB; // 加贡献
  sfx("gold"); // 金币音效
  log(`<span class="c-gold">捐献 ${GUILD_DONATE_GOLD} 金币，获得 ${GUILD_DONATE_CONTRIB} 贡献。</span>`); // 日志
  autosave(); // 自动存档
  renderGuild(); // 刷新帮派界面
  renderMain(); // 刷新主界面
}
function trainXiu(key){ // 用贡献提升某项帮派修炼
  const p = G.player; // 当前玩家
  const lv = p.guild.xiu[key]||0; // 当前等级
  if(lv >= XIU_MAX) return; // 已满级
  const cost = xiuCost(key); // 花费
  if(p.guild.contrib < cost){ log(`<span class="c-info">贡献不足。</span>`); sfx("error"); return; } // 贡献不足
  p.guild.contrib -= cost; // 扣贡献
  p.guild.xiu[key] = lv + 1; // 等级 +1
  const xName = {atk:"攻击", def:"防御", hp:"气血"}; // 中文名
  sfx("forge"); // 锻造音效
  log(`<span class="c-gold">${xName[key]}修炼提升到 Lv.${lv+1}，${xName[key]} +${3*(lv+1)}%。</span>`); // 日志
  autosave(); // 自动存档
  renderGuild(); // 刷新帮派界面
  renderMain(); // 刷新主界面
}
function claimGuildDaily(){ // 领取帮派每日任务奖励
  const p = G.player; // 当前玩家
  const d = guildDaily(); // 每日任务进度
  if(d.claimed || d.kills < d.need) return; // 已领或未达标
  d.claimed = true; // 标记已领
  p.guild.contrib += GUILD_DAILY_REWARD.contrib; // 发贡献
  p.gold += GUILD_DAILY_REWARD.gold; // 发金币
  sfx("level"); // 升级音效
  log(`<span class="c-gold">完成帮派每日任务！获得 ${GUILD_DAILY_REWARD.contrib} 贡献、${GUILD_DAILY_REWARD.gold} 金币。</span>`); // 日志
  renderGuild(); // 刷新帮派界面
  renderMain(); // 刷新主界面
}

/* ============================ 押镖 ============================ */ // 交押金接镖，击退多波劫匪拿赏金

const ESCORT_TIERS = [ // 三档押镖：押金/报酬/波数
  { name:"短途镖", deposit:200,  reward:600,  waves:2 }, // 短途：2 波
  { name:"中途镖", deposit:500,  reward:1600, waves:3 }, // 中途：3 波
  { name:"长途镖", deposit:1200, reward:4000, waves:4 }, // 长途：4 波
];
const ESCORT_DAILY_MAX = 3; // 每日押镖上限

function escortDaily(){ // 获取/初始化今日押镖次数
  const p = G.player; // 当前玩家
  if(p.escort.day !== todayStr()) p.escort = { day:todayStr(), count:0 }; // 跨天重置
  return p.escort; // 返回记录
}
function escortZone(wave){ // 生成押镖第 wave 波劫匪配置
  const p = G.player; // 当前玩家
  const base = ZONES.find(x=>x.id===p.pos) || ZONES[0]; // 以当前地图怪物为模板
  const mult = 1 + 0.2*(wave-1); // 每波属性 +20%
  const monsters = base.monsters.map(m=>({ // 复制并增强怪物
    ...m,
    name:"劫道的" + m.name, // 改名
    hp: Math.round(m.hp*mult), atk: Math.round(m.atk*mult), // 生命/攻击放大
    def: Math.round(m.def*mult), spd: m.spd, // 防御放大，速度不变
    exp: Math.round((m.exp||10)*1.2), gold: Math.round((m.gold||5)*1.5), // 奖励放大
  }));
  return { id:"escort", name:`押镖·第${wave}波`, monsters, escort:true }; // 返回押镖关卡
}
function renderEscort(){ // 渲染押镖界面
  const p = G.player; // 当前玩家
  const d = escortDaily(); // 今日次数
  const left = ESCORT_DAILY_MAX - d.count; // 剩余次数
  // 生成押镖档位卡片
  $("escort-content").innerHTML =
    `<div class="muted" style="margin-bottom:10px;">今日剩余押镖次数：<b style="color:var(--gold2)">${left}</b> / ${ESCORT_DAILY_MAX}</div>
     <div class="row">` +
    ESCORT_TIERS.map((t,i)=>`
      <div class="col panel" style="margin:0;">
        <div style="font-weight:bold;color:var(--gold2);">${t.name}</div>
        <div class="muted" style="margin:6px 0;">押金 ${t.deposit}G ｜ ${t.waves} 波劫匪 ｜ 成功得 ${t.reward}G</div>
        <button class="btn small gold" ${left<=0 || p.gold < t.deposit ? "disabled" : ""} onclick="startEscort(${i})">接镖</button>
      </div>`).join("") + `</div>`;
}
function startEscort(i){ // 接下第 i 档押镖
  const p = G.player; // 当前玩家
  const d = escortDaily(); // 今日次数
  const t = ESCORT_TIERS[i]; // 档位定义
  if(d.count >= ESCORT_DAILY_MAX){ log(`<span class="c-info">今日押镖次数已用完。</span>`); sfx("error"); return; } // 次数用完
  if(p.gold < t.deposit){ log(`<span class="c-info">金币不足，无法接镖。</span>`); sfx("error"); return; } // 押金不足
  p.gold -= t.deposit; // 扣押金
  G.escort = { tier:i, wave:1 }; // 记录押镖状态
  sfx("click"); // 点击音效
  log(`<span class="c-sys">你接下了「${t.name}」，押金 ${t.deposit}G。小心劫道贼人！</span>`); // 日志
  renderMain(); // 刷新主界面
  startBattle(escortZone(1)); // 进入第 1 波战斗
}

/* ============================ 挖宝 ============================ */ // 消耗藏宝图随机获得金币/材料/兽诀/守卫战

function renderDig(){ // 渲染挖宝界面
  const p = G.player; // 当前玩家
  const maps = countItem("cbt"); // 藏宝图数量
  // 生成挖宝界面
  $("dig-content").innerHTML =
    `<div class="muted" style="margin-bottom:10px;">持有藏宝图：<b style="color:var(--gold2)">${maps}</b> 张</div>
     <button class="btn gold" ${maps<=0 ? "disabled" : ""} onclick="doDig()">挖宝（消耗藏宝图×1）</button>
     ${maps<=0 ? '<div class="muted" style="margin-top:8px;">没有藏宝图了，去商店购买或打怪获取吧。</div>' : ""}`;
}
function doDig(){ // 消耗一张藏宝图挖宝
  const p = G.player; // 当前玩家
  if(countItem("cbt") <= 0){ sfx("error"); return; } // 无图返回
  const s = p.items.find(x=>x.id==="cbt"); // 找藏宝图
  s.qty -= 1; if(s.qty<=0) p.items.splice(p.items.indexOf(s),1); // 消耗一张
  const lv = p.level || 1; // 玩家等级
  const r = Math.random(); // 随机数决定结果
  if(r < 0.35){ // 35% 挖到金币
    const g = rnd(150, 400) * lv; // 金币随等级
    p.gold += g; // 加金币
    sfx("gold"); // 金币音效
    log(`<span class="c-gold">挖到一箱金元宝！获得 ${g} 金币。</span>`); // 日志
  } else if(r < 0.55){ // 20% 挖到材料
    const id = pick(["qhs","qhs","zid"]); // 强化石或资质丹
    const n = id==="qhs" ? 2 : 1; // 强化石给 2 个
    addItem(id, n); // 入包
    sfx("gold"); // 金币音效
    log(`<span class="c-gold">挖到宝匣！获得 ${ITEMS[id].name}×${n}。</span>`); // 日志
  } else if(r < 0.70){ // 15% 挖到普通兽诀
    const id = pick(["bk_tj","bk_lj","bk_zj","bk_xx","bk_sl","bk_qj","bk_sx","bk_zs","bk_bj"]); // 随机兽诀
    addItem(id, 1); // 入包
    sfx("gold"); // 金币音效
    log(`<span class="c-gold">挖到秘籍！获得 ${ITEMS[id].name}。</span>`); // 日志
  } else if(r < 0.75){ // 5% 挖到普通兽诀（低概率）
    const id = pick(Object.keys(BOOK_GAO)); // 随机低级兽诀
    addItem(id, 1); // 入包
    sfx("level"); // 升级音效
    log(`<span class="c-gold">天降鸿运！挖到 ${ITEMS[id].name}！</span>`); // 日志
  } else if(r < 0.85){ // 10% 惊动宝穴守卫
    // 惊动宝穴守卫：按当前地图怪物 1.3 倍属性生成
    const base = ZONES.find(x=>x.id===p.pos) || ZONES[0]; // 当前地图
    const m = {...pick(base.monsters)}; // 随机怪物模板
    m.name = "宝穴守卫"; // 改名
    m.hp = Math.round(m.hp*1.3); m.atk = Math.round(m.atk*1.3); m.def = Math.round(m.def*1.3); // 属性 1.3 倍
    m.exp = Math.round((m.exp||10)*1.5); m.gold = Math.round((m.gold||5)*2); // 奖励提高
    log(`<span class="c-info">不好，惊动了宝穴守卫！</span>`); // 日志
    renderMain(); // 刷新主界面
    startBattle({ id:"dig", name:"宝穴守卫", monsters:[m], dig:true, boss:true }); // 进入守卫战
    return; // 结束
  } else { // 15% 空手
    sfx("click"); // 点击音效
    log(`<span class="c-info">挖了半天，只挖到一块破石头……</span>`); // 日志
  }
  renderDig(); // 刷新挖宝界面
  renderMain(); // 刷新主界面
}

/* ============================ 世界 Boss ============================ */ // 每日刷新，血量跨挑战保留

function wbossState(){ // 获取/初始化今日世界 Boss 状态
  const p = G.player; // 当前玩家
  if(!p.wboss || p.wboss.day !== todayStr()){ // 首次或跨天
    const e = effStats(p); // 玩家属性
    const maxHp = Math.max(500, e.hp * 6); // Boss 血量随玩家成长（至少 500）
    p.wboss = { day:todayStr(), hp:maxHp, maxHp, dead:false }; // 初始化
  }
  return p.wboss; // 返回状态
}
function wbossAlive(){ // 今日世界 Boss 是否存活
  if(!G.player) return false; // 无角色返回 false
  return !wbossState().dead; // 未死则存活
}
function renderBoss(){ // 渲染世界 Boss 界面
  const p = G.player; // 当前玩家
  const wb = wbossState(); // Boss 状态
  const pct = Math.max(0, Math.round(wb.hp / wb.maxHp * 100)); // 血量百分比
  // 生成 Boss 界面
  $("boss-content").innerHTML = `
    <div class="panel" style="margin:0 0 10px 0;text-align:center;">
      <div style="font-size:18px;font-weight:bold;color:#e06060;">混世魔王</div>
      <div class="muted" style="margin:4px 0;">等级随你成长 ｜ 气血 ${wb.hp} / ${wb.maxHp}</div>
      <div class="hpbar" style="height:14px;"><div style="width:${pct}%;background:#b03030;"></div></div>
      <div style="margin-top:6px;">${wb.dead
        ? '<span class="quest-done">今日已被击杀，明天 0 点刷新</span>'
        : `<button class="btn gold" onclick="startWboss()">挑战</button>`}</div>
    </div>
    <div class="muted">击杀奖励：大量经验金币、强化石×3、随机高级兽诀×1（Boss 本身还有稀有掉落）。挑战失败或逃跑后，Boss 气血保留，可休整后再战。</div>`;
}
function startWboss(){ // 挑战世界 Boss
  const p = G.player; // 当前玩家
  const wb = wbossState(); // Boss 状态
  if(wb.dead){ sfx("error"); return; } // 已死返回
  const e = effStats(p); // 玩家属性
  const m = { // 生成 Boss 战斗单位配置
    name:"混世魔王", level:(p.level||1)+3, wx:"huo", // 名字/等级/五行
    hp: wb.hp, atk: Math.round(e.atk*1.15), def: Math.round(e.def*0.8), // 血量保留，攻防按玩家属性
    spd: Math.round(e.spd*0.9), exp: 200*(p.level||1), gold: 100*(p.level||1), // 速度与奖励
  };
  sfx("skill"); // 技能音效
  startBattle({ id:"wboss", name:"世界Boss", monsters:[m], wboss:true, boss:true }); // 进入战斗
  const u = B.enemies[0]; // Boss 单位
  u.mhp = wb.maxHp; // 最大血量对齐存档
  renderBattle(); // 刷新战斗界面
}

/* ============================ 坐骑 ============================ */ // 购买并骑乘获得常驻属性百分比加成

const MOUNTS = [ // 坐骑列表
  { id:"tyma", name:"蹄云马",   price:2000,  bonus:{spd:0.10} }, // 速度 +10%
  { id:"lhj",  name:"烈火驹",   price:5000,  bonus:{atk:0.08} }, // 攻击 +8%
  { id:"byql", name:"白玉麒麟", price:8000,  bonus:{hp:0.15} }, // 气血 +15%
  { id:"jcp",  name:"金翅大鹏", price:15000, bonus:{spd:0.12, atk:0.05} }, // 速度 +12%、攻击 +5%
  { id:"jxsl", name:"九霄神龙", price:50000, bonus:{hp:0.10, mp:0.10, atk:0.10, def:0.10, spd:0.10} }, // 五项 +10%
];
function mountBonusText(bonus){ // 坐骑加成转文本
  const names = {hp:"气血", mp:"法力", atk:"攻击", def:"防御", spd:"速度", ling:"灵力"}; // 属性中文名
  return Object.keys(bonus).map(k=>`${names[k]}+${Math.round(bonus[k]*100)}%`).join("，"); // 拼接为“气血+10%”形式
}
function renderMount(){ // 渲染坐骑界面
  const p = G.player; // 当前玩家
  // 生成坐骑卡片
  $("mount-content").innerHTML =
    `<div class="muted" style="margin-bottom:10px;">当前骑乘：<b style="color:var(--gold2)">${p.mounts.active ? MOUNTS.find(m=>m.id===p.mounts.active).name : "无"}</b></div>
     <div class="row">` +
    MOUNTS.map(m=>{ // 遍历坐骑
      const owned = p.mounts.owned.includes(m.id); // 是否已拥有
      const active = p.mounts.active === m.id; // 是否骑乘中
      return `<div class="col panel" style="margin:0;">
        <div style="font-weight:bold;color:var(--gold2);">${m.name}</div>
        <div class="muted" style="margin:6px 0;">${mountBonusText(m.bonus)}</div>
        ${active ? `<button class="btn small" onclick="activateMount(null)">下乘</button>`
          : owned ? `<button class="btn small gold" onclick="activateMount('${m.id}')">骑乘</button>`
          : `<button class="btn small" ${p.gold < m.price ? "disabled" : ""} onclick="buyMount('${m.id}')">购买 ${m.price}G</button>`}
      </div>`;
    }).join("") + `</div>`;
}
function buyMount(id){ // 购买并骑乘坐骑
  const p = G.player; // 当前玩家
  const m = MOUNTS.find(x=>x.id===id); // 坐骑定义
  if(p.mounts.owned.includes(id) || p.gold < m.price){ sfx("error"); return; } // 已拥有或金币不足
  p.gold -= m.price; // 扣金币
  p.mounts.owned.push(id); // 加入拥有列表
  p.mounts.active = id; // 立即骑乘
  sfx("gold"); // 金币音效
  log(`<span class="c-gold">你购得坐骑「${m.name}」并骑乘出发！</span>`); // 日志
  renderMount(); renderMain(); // 刷新界面
}
function activateMount(id){ // 切换骑乘坐骑（传 null 表示下乘）
  const p = G.player; // 当前玩家
  p.mounts.active = id; // 设置骑乘
  sfx("click"); // 点击音效
  renderMount(); renderMain(); // 刷新界面
}

/* ============================ 姻缘（结婚/结拜） ============================ */ // 消耗同心结与金币结缘，获得常驻加成与每日奖励

const SPOUSES = [ // 可结婚仙侣
  { id:"zx", name:"紫霞仙子", price:20000, bonus:{hp:0.10, mp:0.10}, desc:"气血+10%，法力+10%" }, // 气血/法力 +10%
  { id:"ce", name:"嫦娥",     price:20000, bonus:{ling:0.15},        desc:"灵力+15%" }, // 灵力 +15%
  { id:"gy", name:"观音菩萨", price:20000, bonus:{def:0.12, hp:0.08},desc:"防御+12%，气血+8%" }, // 防御/气血
];
const OATHS = [ // 可结拜兄弟
  { id:"wk", name:"孙悟空", price:10000, bonus:{atk:0.10}, desc:"攻击+10%" }, // 攻击 +10%
  { id:"bj", name:"猪八戒", price:10000, bonus:{def:0.15}, desc:"防御+15%" }, // 防御 +15%
  { id:"ss", name:"沙僧",   price:10000, bonus:{spd:0.10}, desc:"速度+10%" }, // 速度 +10%
];
function consumeTxj(){ // 消耗一个同心结
  const p = G.player; // 当前玩家
  const s = p.items.find(x=>x.id==="txj"); // 找同心结
  if(!s) return; // 没有返回
  s.qty -= 1; if(s.qty<=0) p.items.splice(p.items.indexOf(s),1); // 扣 1 个，用完移除
}
function marryDailyAvail(){ // 今日是否还能领取双修/论道奖励
  const p = G.player; // 当前玩家
  if(!p || !p.marry) return false; // 无数据返回
  return (p.marry.spouse || p.marry.oath) && p.marry.daily !== todayStr(); // 已结缘且今日未领
}
function renderMarry(){ // 渲染姻缘界面
  const p = G.player; // 当前玩家
  const m = p.marry; // 姻缘数据
  const hasTxj = countItem("txj") > 0; // 是否持有同心结
  const dailyBtn = marryDailyAvail() // 每日奖励按钮
    ? `<button class="btn gold" onclick="marryDaily()">${m.spouse ? "双修（领取经验）" : "论道（领取金币）"}</button>`
    : `<span class="muted">今日奖励已领取或未结缘</span>`;
  // 生成姻缘界面
  $("marry-content").innerHTML = `
    <div class="panel" style="margin:0 0 10px 0;">
      <h2 style="font-size:15px;">结婚（同心结×1 + 金币）</h2>
      <div class="muted" style="margin-bottom:6px;">当前仙侣：${m.spouse ? SPOUSES.find(s=>s.id===m.spouse).name : "无"}</div>
      <div class="row">${SPOUSES.map(s=>`
        <div class="col">
          <b style="color:var(--gold2)">${s.name}</b>
          <div class="muted">${s.desc}</div>
          ${m.spouse===s.id ? '<span class="quest-done">已结为仙侣</span>'
            : `<button class="btn small" ${m.spouse || !hasTxj || p.gold < s.price ? "disabled" : ""} onclick="doMarry('${s.id}')">结缘 ${s.price}G</button>`}
        </div>`).join("")}</div>
    </div>
    <div class="panel" style="margin:0 0 10px 0;">
      <h2 style="font-size:15px;">结拜（同心结×1 + 金币）</h2>
      <div class="muted" style="margin-bottom:6px;">当前义兄弟：${m.oath ? OATHS.find(o=>o.id===m.oath).name : "无"}</div>
      <div class="row">${OATHS.map(o=>`
        <div class="col">
          <b style="color:var(--gold2)">${o.name}</b>
          <div class="muted">${o.desc}</div>
          ${m.oath===o.id ? '<span class="quest-done">已义结金兰</span>'
            : `<button class="btn small" ${m.oath || !hasTxj || p.gold < o.price ? "disabled" : ""} onclick="doOath('${o.id}')">结拜 ${o.price}G</button>`}
        </div>`).join("")}</div>
    </div>
    <div class="panel" style="margin:0;">
      <h2 style="font-size:15px;">每日双修 / 论道</h2>
      <div class="muted" style="margin-bottom:6px;">双修得经验（50×等级），论道得金币（100×等级），每日各限一次。</div>
      ${dailyBtn}
      ${!hasTxj ? '<div class="muted" style="margin-top:6px;">没有同心结了，可在商店购买。</div>' : ""}
    </div>`;
}
function doMarry(id){ // 与指定仙侣结婚
  const p = G.player; // 当前玩家
  const s = SPOUSES.find(x=>x.id===id); // 仙侣定义
  if(p.marry.spouse || p.gold < s.price || countItem("txj") <= 0){ sfx("error"); return; } // 已有仙侣/金币不足/无同心结
  p.gold -= s.price; // 扣金币
  consumeTxj(); // 扣同心结
  p.marry.spouse = id; // 记录仙侣
  sfx("level"); // 升级音效
  log(`<span class="c-gold">你与「${s.name}」结为仙侣！（${s.desc}）</span>`); // 日志
  autosave(); // 自动存档
  renderMarry(); renderMain(); // 刷新界面
}
function doOath(id){ // 与指定角色结拜
  const p = G.player; // 当前玩家
  const o = OATHS.find(x=>x.id===id); // 结拜对象定义
  if(p.marry.oath || p.gold < o.price || countItem("txj") <= 0){ sfx("error"); return; } // 已有义兄弟/资源不足
  p.gold -= o.price; // 扣金币
  consumeTxj(); // 扣同心结
  p.marry.oath = id; // 记录义兄弟
  sfx("level"); // 升级音效
  log(`<span class="c-gold">你与「${o.name}」义结金兰！（${o.desc}）</span>`); // 日志
  autosave(); // 自动存档
  renderMarry(); renderMain(); // 刷新界面
}
function marryDaily(){ // 领取每日双修/论道奖励
  const p = G.player; // 当前玩家
  if(!marryDailyAvail()){ sfx("error"); return; } // 不可领取返回
  p.marry.daily = todayStr(); // 记录今日已领
  if(p.marry.spouse){ // 有仙侣：双修得经验
    const exp = 50 * p.level; // 经验 = 50×等级
    p.exp += exp; // 加经验
    gainLevel(); // 检查升级
    log(`<span class="c-gold">双修完成，获得 ${exp} 经验。</span>`); // 日志
  }
  if(p.marry.oath){ // 有义兄弟：论道得金币
    const gold = 100 * p.level; // 金币 = 100×等级
    p.gold += gold; // 加金币
    log(`<span class="c-gold">论道获益，获得 ${gold} 金币。</span>`); // 日志
  }
  sfx("gold"); // 金币音效
  renderMarry(); renderMain(); // 刷新界面
}
