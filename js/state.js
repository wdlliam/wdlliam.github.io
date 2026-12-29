/* ============================ 状态 ============================ */ // 全局状态、角色创建/迁移、属性计算与工具函数

let G = { player:null }; // 全局游戏状态对象，player 为当前存档角色

function newPlayer(name, sect){ // 创建新角色的初始数据
  const s = SECTS[sect]; // 门派配置
  return {
    name: name || "少侠", sect, // 名字（默认少侠）与门派
    level:1, exp:0, // 等级 1、经验 0
    base:{...s.base}, // 基础属性来自门派
    alloc:{hp:0,mp:0,atk:0,def:0,spd:0,ling:0}, // 属性加点（全 0）
    points:5, // 初始自由属性点 5 点
    hp: s.base.hp, mp: s.base.mp, // 初始满血满蓝
    gold:120, // 初始金币 120
    items: [ {id:"jcs", qty:3}, {id:"dsx", qty:2}, {id:"qhs", qty:2} ], // 初始道具：金创药/大还丹/强化石
    equip: { weapon:null, armor:null, boots:null }, // 三个装备槽（空）
    equipAffix: { weapon:null, armor:null, boots:null }, // 装备词条
    plus:  { weapon:0, armor:0, boots:0 }, // 装备强化等级
    pets: [], activePet: null, // 召唤兽列表与出战索引
    quests: {}, // 任务进度
    skillPts:1, skillLv:{}, dex:{}, // 技能点、技能等级、图鉴
    arena:{best:0}, // 竞技场最佳连胜
    sign:{last:"", streak:0}, // 签到记录
    guild:{id:null, contrib:0, xiu:{atk:0,def:0,hp:0}, daily:null}, // 帮派：所属/贡献/修炼/每日
    reforge:{weapon:null, armor:null, boots:null}, // 洗炼附加属性
    escort:{day:"", count:0}, // 押镖每日次数
    wboss:null, // 世界 BOSS 相关状态
    mounts:{owned:[], active:null}, // 坐骑拥有与骑乘
    marry:{spouse:null, oath:null, daily:""}, // 姻缘：配偶/誓言/每日
    dungeon:{day:"", count:0}, // 秘境每日次数
    asc:{count:0, pts:0, alloc:{hp:0,mp:0,atk:0,def:0,spd:0,ling:0}}, // 飞升次数/点数/加点
    pos: "jiao", // 当前所在地图 ID（jiao 为初始地图）
  };
}

// 迁移旧存档（单只 pet / 缺字段） // 兼容老版本存档的结构补全
function migrate(p){ // 把旧存档补齐为当前结构
  if(!p) return p; // 空存档直接返回
  if(!Array.isArray(p.pets)){ // 旧版只有一个 pet 对象
    p.pets = []; // 初始化为数组
    if(p.pet){ p.pets.push(p.pet); p.activePet = 0; } // 把旧 pet 移入数组并设为出战
    delete p.pet; // 删除旧字段
  }
  if(typeof p.activePet !== "number" || p.activePet == null){ p.activePet = p.pets.length ? 0 : null; } // 补 activePet
  if(p.activePet != null && p.activePet >= p.pets.length) p.activePet = p.pets.length ? 0 : null; // 索引越界修正
  if(!p.plus) p.plus = {weapon:0, armor:0, boots:0}; // 补强化等级
  if(!p.equipAffix) p.equipAffix = {weapon:null, armor:null, boots:null}; // 补装备词条
  if(!p.dexKills) p.dexKills = {}; // 补图鉴击杀数
  if(!p.quests) p.quests = {}; // 补任务
  if(!p.items) p.items = []; // 补背包
  if(typeof p.skillPts !== "number") p.skillPts = Math.max(0, p.level-1); // 补技能点（按等级补发）
  if(!p.skillLv) p.skillLv = {}; // 补技能等级
  if(!p.dex) p.dex = {}; // 补图鉴
  if(!p.arena) p.arena = {best:0}; // 补竞技场
  if(!p.sign) p.sign = {last:"", streak:0}; // 补签到
  if(!p.guild) p.guild = {id:null, contrib:0, xiu:{atk:0,def:0,hp:0}, daily:null}; // 补帮派
  if(!p.guild.xiu) p.guild.xiu = {atk:0,def:0,hp:0}; // 补帮派修炼
  if(!p.reforge) p.reforge = {weapon:null, armor:null, boots:null}; // 补洗炼
  if(!p.escort) p.escort = {day:"", count:0}; // 补押镖
  if(p.wboss === undefined) p.wboss = null; // 补世界 BOSS
  if(!p.mounts) p.mounts = {owned:[], active:null}; // 补坐骑
  if(!p.marry) p.marry = {spouse:null, oath:null, daily:""}; // 补姻缘
  if(!p.dungeon) p.dungeon = {day:"", count:0}; // 补秘境
  if(!p.asc) p.asc = {count:0, pts:0, alloc:{hp:0,mp:0,atk:0,def:0,spd:0,ling:0}}; // 补飞升
  if(!p.asc.alloc) p.asc.alloc = {hp:0,mp:0,atk:0,def:0,spd:0,ling:0}; // 补飞升加点
  p.pets.forEach(pt=>{ // 补全每只召唤兽的字段
    if(!pt.apt) pt.apt = {hp:1,atk:1,def:1,spd:1}; // 资质
    if(!pt.skills || !pt.skills.length) pt.skills = [PET_SPECIES_SKILL[pt.species||pt.name] || "zhongji"]; // 默认技能
    if(!pt.g0) pt.g0 = {mhp:pt.mhp, atk:pt.atk, def:pt.def, spd:pt.spd}; // 基础成长值
    if(typeof pt.tier !== "number") pt.tier = 0; // 品阶
    if(!pt.wx) pt.wx = MONSTER_WX[pt.species||pt.name] || pick(WX_KEYS); // 五行
  });
  return p; // 返回补全后的存档
}

function activePet(){ const p=G.player; return (p.activePet!=null && p.pets[p.activePet]) ? p.pets[p.activePet] : null; } // 获取当前出战的召唤兽（无则 null）

// 装备某部位的实际加成（含强化） // 单件装备的最终属性
function slotBonus(slot){ // 返回某槽位装备提供的属性加成
  const p = G.player; // 当前玩家
  const id = p.equip[slot]; // 装备 ID
  if(!id) return {}; // 未装备无加成
  const def = ITEMS[id]; // 装备定义
  const plus = p.plus[slot] || 0; // 强化等级
  const scale = 1 + 0.15*plus; // 强化倍率：每级 +15%
  const out = {}; // 结果对象
  for(const k in def.bonus) out[k] = Math.round(def.bonus[k]*scale); // 基础属性乘强化倍率
  const rf = p.reforge && p.reforge[slot]; // 洗炼附加属性
  if(rf) out[rf.k] = (out[rf.k]||0) + rf.v; // 叠加洗炼
  const af = p.equipAffix && p.equipAffix[slot]; // 装备词条
  if(af) out[af.k] = (out[af.k]||0) + af.v; // 叠词条
  return out; // 返回总加成
}

function effStats(p){ // 计算角色的最终属性（含装备/帮派/坐骑/姻缘/飞升）
  const eq = {}; // 装备加成汇总
  for(const slot of ["weapon","armor","boots"]){ // 遍历三个装备槽
    const b = (G.player===p) ? slotBonus(slot) : (function(){ // 当前玩家用 slotBonus，其他对象（如战斗单位）手动算
      const id = p.equip[slot]; if(!id) return {};
      const plus = (p.plus&&p.plus[slot])||0; const sc = 1+0.15*plus; const o={}; // 强化倍率
      for(const k in ITEMS[id].bonus) o[k]=Math.round(ITEMS[id].bonus[k]*sc); return o; // 逐属性乘算
    })();
    for(const k in b) eq[k] = (eq[k]||0) + b[k]; // 累加各槽
  }
  const a = p.alloc; // 属性加点
  const out = { // 基础 + 加点 + 装备
    hp:  p.base.hp  + a.hp*10, // 每点体质 +10 气血
    mp:  p.base.mp  + a.mp*8, // 每点法力 +8 法力
    atk: p.base.atk + a.atk*2 + (eq.atk||0), // 每点攻击 +2
    def: p.base.def + a.def*2 + (eq.def||0), // 每点防御 +2
    spd: p.base.spd + a.spd*1 + (eq.spd||0), // 每点速度 +1
    ling:p.base.ling + a.ling*1.5, // 每点灵力 +1.5
  };
  // 帮派修炼：攻击/防御/气血每级 +3% // 帮派加成
  const gx = p.guild && p.guild.id && p.guild.xiu; // 有帮派且有修炼数据
  if(gx){
    out.atk = Math.round(out.atk * (1 + 0.03*(gx.atk||0))); // 攻击 +3%/级
    out.def = Math.round(out.def * (1 + 0.03*(gx.def||0))); // 防御 +3%/级
    out.hp  = Math.round(out.hp  * (1 + 0.03*(gx.hp ||0))); // 气血 +3%/级
  }
  // 坐骑加成（百分比） // 坐骑
  if(p.mounts && p.mounts.active){ // 有骑乘坐骑
    const mt = MOUNTS.find(m=>m.id===p.mounts.active); // 找坐骑定义
    if(mt) for(const k in mt.bonus) out[k] = Math.round(out[k] * (1 + mt.bonus[k])); // 按百分比提升对应属性
  }
  // 姻缘加成（百分比） // 配偶与誓言
  if(p.marry){
    if(p.marry.spouse){ // 有配偶
      const sp = SPOUSES.find(s=>s.id===p.marry.spouse); // 找配偶定义
      if(sp) for(const k in sp.bonus) out[k] = Math.round(out[k] * (1 + sp.bonus[k])); // 应用配偶加成
    }
    if(p.marry.oath){ // 有誓言
      const ot = OATHS.find(o=>o.id===p.marry.oath); // 找誓言定义
      if(ot) for(const k in ot.bonus) out[k] = Math.round(out[k] * (1 + ot.bonus[k])); // 应用誓言加成
    }
  }
  // 飞升强化：每点 +3%（永久，跨飞升累计） // 飞升永久加成
  if(p.asc && p.asc.alloc){
    for(const k of ["hp","mp","atk","def","spd","ling"]) out[k] = Math.round(out[k] * ascMult(p, k)); // 六项属性乘飞升倍率
  }
  return out; // 返回最终属性
}

function expNeed(level){ return Math.round(level*level*22); } // 升到下一级所需经验（等级平方×22）

/* ============================ 工具 ============================ */ // 通用小工具函数

function $(id){ return document.getElementById(id); } // 按 ID 取元素
function rnd(a,b){ return Math.floor(Math.random()*(b-a+1))+a; } // 生成 [a,b] 闭区间随机整数
function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; } // 从数组随机取一项

function log(msg, cls){ // 往主日志框追加一条消息
  const l = $("log"); // 日志容器
  const d = document.createElement("div"); // 新建行
  d.className = cls || ""; // 可选类名
  d.innerHTML = msg; // 消息内容（含 HTML 标签）
  l.appendChild(d); // 追加
  while(l.children.length > 120) l.removeChild(l.firstChild); // 限长防 DOM 膨胀
  l.scrollTop = l.scrollHeight; // 自动滚动到底部
}
function blog(msg, cls){ // 往战斗日志框追加一条消息
  const l = $("battle-log"); // 战斗日志容器
  const d = document.createElement("div"); // 新建行
  d.className = cls || ""; // 可选类名
  d.innerHTML = msg; // 消息内容
  l.appendChild(d); // 追加
  while(l.children.length > 80) l.removeChild(l.firstChild); // 只保留最近 80 条
  l.scrollTop = l.scrollHeight; // 自动滚动到底部
}

function showScreen(id){ // 切换当前显示的界面
  document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active")); // 隐藏所有界面
  const el = $(id) || $("screen-"+id); // 兼容直接传 ID 或传 screen- 前缀
  if(el) el.classList.add("active"); // 显示目标界面
}

function backToMain(){ // 返回按钮/ESC 统一入口：有角色则刷新并回主界面，无角色（标题阶段）回到标题页
  if(G.player){ renderMain(); showScreen("main"); } // 游戏进行中：重绘主界面再显示
  else { showScreen("title"); } // 尚未创建角色：回标题/门派选择界面
}

let _toastTimer = null; // 顶部提示条定时器
function toast(msg, cls){ // 屏幕顶部临时提示（2.6 秒后消失），用于战斗胜负等强反馈
  const el = document.getElementById("toast"); // 提示条元素
  if(!el) return; // 元素不存在则忽略
  el.textContent = msg; // 设置文字
  el.className = "show " + (cls || ""); // 显示并附加样式（win/lose/info）
  clearTimeout(_toastTimer); // 清除上一个定时器
  _toastTimer = setTimeout(()=>{ el.className = cls || ""; }, 2600); // 2.6 秒后淡出
}
