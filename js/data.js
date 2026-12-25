/* ============================ 数据 ============================ */ // 门派、五行、异常状态、物品、地图、任务、宠物技能、帮派、签到等静态配置

const SECTS = { // 五大门派定义（金/水/木/土/火）
  datang:  { name:"大唐官府", color:"#e06c5c", wx:"jin", desc:"物理输出，横扫千军、破釜沉舟（五行属金）", // 大唐：金系物理
             base:{hp:220,mp:80,atk:28,def:16,spd:12,ling:8}, // 初始属性
             grow:{hp:30,mp:12,atk:5,def:3,spd:2,ling:1}, // 每级成长（当前版本主要用基础+加点）
             skills:[ // 三个主动技能
               {id:"heng",name:"横扫千军",kind:"phys",power:1.9,cost:10,target:"single",desc:"单体强力物理攻击"}, // 单体物理
               {id:"po",name:"破釜沉舟",kind:"phys",power:1.3,cost:16,target:"all",desc:"全体物理攻击"}, // 群体物理
               {id:"dj",name:"断筋",kind:"phys",power:1.2,cost:12,target:"single",effect:{type:"defdown",chance:0.6,turns:2},desc:"单体物理攻击，60%概率降低目标防御2回合"}, // 附带降防
             ],
             ult:{name:"破阵一击",kind:"phys",power:3.2,target:"single",desc:"怒气绝技：毁灭性单体攻击"}}, // 怒气大招
  longgong:{ name:"龙宫", color:"#6ca8e0", wx:"shui", desc:"法术输出，龙腾、龙卷雨击（五行属水）", // 龙宫：水系法术
             base:{hp:180,mp:160,atk:14,def:12,spd:13,ling:24}, // 初始属性（高灵力）
             grow:{hp:22,mp:22,atk:2,def:2,spd:2,ling:5},
             skills:[
               {id:"lt",name:"龙腾",kind:"mag",power:1.9,cost:12,target:"single",desc:"单体强力法术攻击"}, // 单体法术
               {id:"lj",name:"龙卷雨击",kind:"mag",power:1.4,cost:18,target:"all",desc:"全体法术攻击"}, // 群体法术
               {id:"hd",name:"寒毒",kind:"mag",power:1.2,cost:14,target:"single",effect:{type:"poison",chance:0.7,turns:3},desc:"法术攻击并70%概率使目标中毒3回合"}, // 附带中毒
             ],
             ult:{name:"怒海滔天",kind:"mag",power:2.2,target:"all",desc:"怒气绝技：全体水系法术"}},
  fangcun: { name:"方寸山", color:"#b48ae0", wx:"mu", desc:"封印控制，定身术、五雷咒（五行属木）", // 方寸：木系封印
             base:{hp:190,mp:120,atk:16,def:13,spd:20,ling:16}, // 初始属性（高速度）
             grow:{hp:24,mp:16,atk:3,def:2,spd:3,ling:3},
             skills:[
               {id:"ds",name:"定身术",kind:"seal",power:0,cost:12,target:"single",desc:"封印目标，使其下回合无法行动"}, // 封印定身
               {id:"wl",name:"五雷咒",kind:"mag",power:1.6,cost:10,target:"single",desc:"单体法术攻击"}, // 单体法术
               {id:"sx",name:"失心符",kind:"status",power:0,cost:16,target:"single",effect:{type:"confuse",chance:0.75,turns:2},desc:"75%概率使目标陷入混乱，攻击自己人，持续2回合"}, // 混乱
             ],
             ult:{name:"天雷诛邪",kind:"mag",power:3.0,target:"single",desc:"怒气绝技：天雷轰顶"}},
  putuo:   { name:"普陀山", color:"#6cc27a", wx:"tu", desc:"治疗辅助，普渡众生、紧箍咒（五行属土）", // 普陀：土系治疗
             base:{hp:210,mp:140,atk:14,def:15,spd:14,ling:16}, // 初始属性
             grow:{hp:26,mp:18,atk:2,def:3,spd:2,ling:3},
             skills:[
               {id:"pd",name:"普渡众生",kind:"heal",power:2.2,cost:14,target:"ally",desc:"恢复我方一名单位气血"}, // 单体治疗
               {id:"jg",name:"紧箍咒",kind:"mag",power:1.4,cost:10,target:"single",desc:"单体法术攻击"}, // 单体法术
               {id:"jl",name:"净莲咒",kind:"mag",power:1.3,cost:14,target:"single",effect:{type:"stun",chance:0.5,turns:1},desc:"法术攻击，50%概率眩晕目标1回合"}, // 附带眩晕
             ],
             ult:{name:"大慈大悲",kind:"heal",power:3.0,target:"ally",desc:"怒气绝技：强力单体治疗"}},
  huoyun:  { name:"火云洞", color:"#ff8a3d", wx:"huo", desc:"法术爆发，三昧真火、红莲业火（五行属火）", // 火云洞：火系爆发
             base:{hp:175,mp:150,atk:15,def:11,spd:16,ling:25}, // 初始属性（高灵力高爆发，防御偏低）
             grow:{hp:22,mp:20,atk:2,def:2,spd:2,ling:5},
             skills:[
               {id:"smzh",name:"三昧真火",kind:"mag",power:2.0,cost:12,target:"single",desc:"单体强力火焰法术攻击"}, // 单体高伤火法
               {id:"hymt",name:"火云漫天",kind:"mag",power:1.45,cost:19,target:"all",desc:"全体火焰法术攻击"}, // 群体火法
               {id:"yhs",name:"业火焚身",kind:"mag",power:1.25,cost:13,target:"single",effect:{type:"poison",chance:0.65,turns:3},desc:"火焰攻击并 65% 概率灼烧目标 3 回合（每回合损血）"}, // 附带灼烧
             ],
             ult:{name:"红莲业火",kind:"mag",power:3.3,target:"single",desc:"怒气绝技：红莲业火焚尽强敌"}}, // 单体超高火法绝技
};

/* ============================ 五行相克 ============================ */ // 金木土水火循环相克

const WUXING = { // 五行定义
  jin:  { name:"金", color:"#e8c860", beats:"mu"   }, // 金克木
  mu:   { name:"木", color:"#7ac27a", beats:"tu"   }, // 木克土
  tu:   { name:"土", color:"#c89858", beats:"shui" }, // 土克水
  shui: { name:"水", color:"#6ca8e0", beats:"huo"  }, // 水克火
  huo:  { name:"火", color:"#e06c5c", beats:"jin"  }, // 火克金
};
const WX_KEYS = Object.keys(WUXING); // 五行键数组
// 克制 +25% 伤害，被克 -15% // 五行伤害倍率
function wxMult(att, def){ // 计算攻击方对防御方的五行伤害倍率
  if(!att || !def || !WUXING[att] || !WUXING[def]) return 1; // 无效五行返回 1
  if(WUXING[att].beats === def) return 1.25; // 克制 +25%
  if(WUXING[def].beats === att) return 0.85; // 被克 -15%
  return 1; // 无克制关系 1 倍
}
function wxTag(wx){ // 生成五行彩色标签 HTML
  const w = WUXING[wx]; // 五行定义
  return w ? `<span class="tag" style="background:#222;color:${w.color};border:1px solid ${w.color};">${w.name}</span>` : ""; // 带边框彩色标签
}

/* ============================ 状态异常 ============================ */ // 中毒/眩晕/混乱/降防

const STATUS_DEF = { // 异常状态定义
  poison:  { name:"中毒", color:"#4a7a2a" }, // 持续掉血
  stun:    { name:"眩晕", color:"#a08a2a" }, // 无法行动
  confuse: { name:"混乱", color:"#8a4a9a" }, // 攻击自己人
  defdown: { name:"降防", color:"#3a6a9a" }, // 防御降低
};
// 攻击附带中毒的怪物（按名字/物种匹配） // 会施毒的怪物名单
const POISON_MOBS = ["幽灵", "苗疆蛊师", "夜叉"];
function statusTags(u){ // 生成单位身上异常状态的标签 HTML
  if(!u.status) return ""; // 无状态返回空
  return Object.keys(u.status).map(k=>{ // 遍历状态键
    const d = STATUS_DEF[k]; // 状态定义
    return d ? `<div class="tag" style="background:${d.color};">${d.name}</div>` : ""; // 生成标签
  }).join("");
}
// 按概率施加异常状态 // 施加状态
function applyStatus(src, tgt, effect){ // 尝试对目标施加异常状态
  if(!tgt || !tgt.alive || !effect) return false; // 目标无效或已死亡返回
  const d = STATUS_DEF[effect.type]; // 状态定义
  if(!d) return false; // 未知状态返回
  if(Math.random() >= (effect.chance != null ? effect.chance : 1)){ // 概率未命中
    blog(`<span class="c-info">${tgt.name} 抵抗了「${d.name}」效果。</span>`); // 抵抗日志
    return false; // 未施加
  }
  const st = tgt.status || (tgt.status = {}); // 状态容器
  if(effect.type === "poison"){ // 中毒
    st.poison = { turns: effect.turns||3, dmg: Math.max(2, Math.round(((src.ling||src.atk)||10)*0.3 + (src.level||1))) }; // 每回合伤害与持续回合
    blog(`<span class="c-sys">${tgt.name} 中毒了，每回合将损失气血！</span>`); // 日志
  } else if(effect.type === "stun"){ // 眩晕
    st.stun = { turns: effect.turns||1 }; // 持续回合
    blog(`<span class="c-sys">${tgt.name} 被眩晕，下回合无法行动！</span>`); // 日志
  } else if(effect.type === "confuse"){ // 混乱
    st.confuse = { turns: effect.turns||2 }; // 持续回合
    blog(`<span class="c-sys">${tgt.name} 陷入混乱，敌我不分！</span>`); // 日志
  } else if(effect.type === "defdown"){ // 降防
    st.defdown = { turns: effect.turns||2 }; // 持续回合
    blog(`<span class="c-sys">${tgt.name} 的防御被削弱了！</span>`); // 日志
  }
  return true; // 施加成功
}

const ITEMS = { // 所有物品定义：药品/材料/兽诀/装备/宠物装备/高级兽诀
  jcs:{name:"金疮药", kind:"potion", price:50,  eff:{hp:120}, desc:"回复 120 气血"}, // 小回血药
  jxy:{name:"金香玉", kind:"potion", price:160, eff:{hp:320}, desc:"回复 320 气血"}, // 大回血药
  dsx:{name:"定神香", kind:"potion", price:70,  eff:{mp:100}, desc:"回复 100 法力"}, // 回蓝药
  qhs:{name:"强化石", kind:"material", price:120, desc:"用于装备强化"}, // 强化/洗炼材料
  cbt:{name:"藏宝图", kind:"material", price:300, desc:"用于挖宝：金币、兽诀，也可能惊动宝穴守卫"}, // 挖宝道具
  txj:{name:"同心结", kind:"material", price:500, desc:"结缘信物：结婚与结拜的必备之物"}, // 社交道具
  zid:{name:"资质丹", kind:"material", price:300, desc:"重洗召唤兽的资质"}, // 洗资质材料
  bk_tj:{name:"突击兽诀", kind:"book", skill:"tuji",    price:400,  desc:"出战召唤兽学习「突击」"}, // 兽诀：突击
  bk_lj:{name:"连击兽诀", kind:"book", skill:"lianji",  price:500,  desc:"出战召唤兽学习「连击」"}, // 兽诀：连击
  bk_zj:{name:"重击兽诀", kind:"book", skill:"zhongji", price:600,  desc:"出战召唤兽学习「重击」"}, // 兽诀：重击
  bk_xx:{name:"吸血兽诀", kind:"book", skill:"xixue",   price:900,  desc:"出战召唤兽学习「吸血」"}, // 兽诀：吸血
  bk_sl:{name:"三连兽诀", kind:"book", skill:"sanlian", price:1000, desc:"出战召唤兽学习「三连击」"}, // 兽诀：三连击
  bk_qj:{name:"横扫兽诀", kind:"book", skill:"qunji",   price:1200, desc:"出战召唤兽学习「横扫」"}, // 兽诀：横扫
  bk_sx:{name:"嗜血兽诀", kind:"book", skill:"shixue",  price:1300, desc:"出战召唤兽学习「嗜血」"}, // 兽诀：嗜血
  bk_zs:{name:"震山兽诀", kind:"book", skill:"zhenshan",price:1400, desc:"出战召唤兽学习「震山」"}, // 兽诀：震山
  bk_bj:{name:"致命兽诀", kind:"book", skill:"baoji",   price:1500, desc:"出战召唤兽学习「致命一击」"}, // 兽诀：致命一击
  w1:{name:"青锋剑", kind:"equip", slot:"weapon", price:220, bonus:{atk:14}, desc:"攻击 +14"}, // 武器：青锋剑
  w2:{name:"龙泉剑", kind:"equip", slot:"weapon", price:650, bonus:{atk:32}, desc:"攻击 +32"}, // 武器：龙泉剑
  w3:{name:"紫电青霜", kind:"equip", slot:"weapon", price:2200, bonus:{atk:56}, desc:"攻击 +56", rare:true}, // 稀有武器
  a1:{name:"皮甲",   kind:"equip", slot:"armor",  price:190, bonus:{def:12}, desc:"防御 +12"}, // 铠甲：皮甲
  a2:{name:"精铁甲", kind:"equip", slot:"armor",  price:580, bonus:{def:26}, desc:"防御 +26"}, // 铠甲：精铁甲
  a3:{name:"金刚不坏甲", kind:"equip", slot:"armor", price:2000, bonus:{def:46}, desc:"防御 +46", rare:true}, // 稀有铠甲
  b1:{name:"布鞋",   kind:"equip", slot:"boots",  price:150, bonus:{spd:8},  desc:"速度 +8"}, // 鞋子：布鞋
  b2:{name:"疾风靴", kind:"equip", slot:"boots",  price:520, bonus:{spd:18}, desc:"速度 +18"}, // 鞋子：疾风靴
  b3:{name:"踏云履", kind:"equip", slot:"boots",  price:1800, bonus:{spd:30}, desc:"速度 +30", rare:true}, // 稀有鞋子
  // 召唤兽装备（百分比加成，挂在出战宠身上） // 宠物装备
  pw1:{name:"鎏金项圈", kind:"petequip", pslot:"atk", mult:0.15, price:500, desc:"召唤兽攻击 +15%"}, // 宠物攻击 +15%
  pd1:{name:"玄铁护甲", kind:"petequip", pslot:"def", mult:0.15, price:500, desc:"召唤兽防御 +15%"}, // 宠物防御 +15%
  ps1:{name:"追风铃",   kind:"petequip", pslot:"spd", mult:0.15, price:450, desc:"召唤兽速度 +15%"}, // 宠物速度 +15%
  ph1:{name:"乾坤肚兜", kind:"petequip", pslot:"hp",  mult:0.20, price:550, desc:"召唤兽气血 +20%"}, // 宠物气血 +20%
  // 高级兽诀（由两本同种兽诀合成，商店不出售） // 高级兽诀不可直接购买
  bkg_lj:{name:"高级连击兽诀", kind:"book", skill:"gao_lianji",  price:1200, rare:true, noShop:true, desc:"出战召唤兽学习「高级连击」"}, // 高级连击
  bkg_zj:{name:"高级重击兽诀", kind:"book", skill:"gao_zhongji", price:1400, rare:true, noShop:true, desc:"出战召唤兽学习「高级重击」"}, // 高级重击
  bkg_xx:{name:"高级吸血兽诀", kind:"book", skill:"gao_xixue",   price:2000, rare:true, noShop:true, desc:"出战召唤兽学习「高级吸血」"}, // 高级吸血
  bkg_qj:{name:"高级横扫兽诀", kind:"book", skill:"gao_qunji",   price:2600, rare:true, noShop:true, desc:"出战召唤兽学习「高级横扫」"}, // 高级横扫
  bkg_bj:{name:"高级致命兽诀", kind:"book", skill:"gao_baoji",   price:3200, rare:true, noShop:true, desc:"出战召唤兽学习「高级致命一击」"}, // 高级致命
  bkg_tj:{name:"高级突击兽诀", kind:"book", skill:"gao_tuji",    price:900,  rare:true, noShop:true, desc:"出战召唤兽学习「高级突击」"}, // 高级突击
  bkg_sl:{name:"高级三连兽诀", kind:"book", skill:"gao_sanlian", price:2200, rare:true, noShop:true, desc:"出战召唤兽学习「高级三连击」"}, // 高级三连
  bkg_sx:{name:"高级嗜血兽诀", kind:"book", skill:"gao_shixue",  price:2800, rare:true, noShop:true, desc:"出战召唤兽学习「高级嗜血」"}, // 高级嗜血
  bkg_zs:{name:"高级震山兽诀", kind:"book", skill:"gao_zhenshan",price:3000, rare:true, noShop:true, desc:"出战召唤兽学习「高级震山」"}, // 高级震山
};

// 普通兽诀 → 高级兽诀 合成映射（2本同种合1本） // 兽诀合成表
const BOOK_GAO = { // 低级兽诀 ID → 高级兽诀 ID
  bk_tj:"bkg_tj", bk_lj:"bkg_lj", bk_zj:"bkg_zj", bk_xx:"bkg_xx", // 突击/连击/重击/吸血
  bk_sl:"bkg_sl", bk_qj:"bkg_qj", bk_sx:"bkg_sx", bk_zs:"bkg_zs", bk_bj:"bkg_bj", // 三连/横扫/嗜血/震山/致命
};

const ZONES = [ // 四张探索地图及怪物
  { id:"jiao", name:"长安城郊", desc:"新手练级地，有野狼与强盗出没。", monsters:[ // 新手图
      {name:"野狼", level:1, hp:70, atk:18, def:8, spd:11, ling:4, exp:22, gold:14, wx:"mu"}, // 野狼（木）
      {name:"强盗", level:2, hp:90, atk:22, def:11, spd:9, ling:4, exp:30, gold:20, wx:"jin"}, // 强盗（金）
  ]},
  { id:"ta", name:"大雁塔", desc:"古塔之中阴气森森，有骷髅兵与幽灵。", monsters:[ // 中级图
      {name:"骷髅兵", level:3, hp:130, atk:30, def:16, spd:10, ling:6, exp:46, gold:30, wx:"tu"}, // 骷髅兵（土）
      {name:"幽灵",   level:4, hp:150, atk:26, def:14, spd:16, ling:16, exp:58, gold:36, wx:"shui"}, // 幽灵（水）
  ]},
  { id:"difu", name:"阴曹地府", desc:"幽暗地府，鬼将与夜叉盘踞。", monsters:[ // 高级图
      {name:"鬼将", level:6, hp:230, atk:42, def:24, spd:12, ling:10, exp:92, gold:55, wx:"huo"}, // 鬼将（火）
      {name:"夜叉", level:7, hp:250, atk:38, def:22, spd:18, ling:22, exp:108, gold:62, wx:"jin"}, // 夜叉（金）
  ]},
  { id:"mowang", name:"魔王寨", desc:"最终试炼，牛魔王镇守此处。", boss:true, monsters:[ // Boss 图
      {name:"牛魔王", level:10, hp:560, atk:58, def:32, spd:15, ling:18, exp:320, gold:200, wx:"huo"}, // 牛魔王（火）
  ]},
];
// 怪物名 → 五行（供召唤兽等查询） // 建立怪物五行映射表
const MONSTER_WX = {}; // 怪物名到五行键的映射
ZONES.forEach(z=>z.monsters.forEach(m=>{ if(m.wx) MONSTER_WX[m.name] = m.wx; })); // 遍历所有怪物填充映射

// 任务：击杀指定怪物若干，领奖励 // 主线/悬赏任务列表
const QUESTS = [ // 五个固定任务
  { id:"q1", name:"初出茅庐", target:"野狼",   need:3, reward:{exp:60,  gold:80},  desc:"击败 3 只野狼" }, // 任务1：杀野狼
  { id:"q2", name:"清剿强盗", target:"强盗",   need:3, reward:{exp:90,  gold:120}, desc:"击败 3 个强盗" }, // 任务2：杀强盗
  { id:"q3", name:"塔中亡魂", target:"幽灵",   need:2, reward:{exp:150, gold:160, item:"a2"}, desc:"击败 2 只幽灵" }, // 任务3：杀幽灵奖铠甲
  { id:"q4", name:"地府平乱", target:"夜叉",   need:2, reward:{exp:220, gold:220, item:"w2"}, desc:"击败 2 只夜叉" }, // 任务4：杀夜叉奖武器
  { id:"q5", name:"讨伐魔王", target:"牛魔王", need:1, reward:{exp:500, gold:600, item:"w3"}, desc:"击败牛魔王" }, // 任务5：杀牛魔王奖稀有武器
];

// Boss 专属掉落 // Boss 掉落物品池
const BOSS_DROPS = ["w3","a3","b3","qhs","qhs","jxy","zid","bk_sx","bk_zs","bk_qj"]; // 稀有装备/强化石/药/资质丹/兽诀

// 召唤兽技能 // 宠物技能库
const PET_SKILLS = { // 技能定义：类型/倍率/段数/描述
  lianji:  {name:"连击",   kind:"phys", power:0.7, hits:2, desc:"连续攻击两次，每次造成70%伤害"}, // 两段 70%
  zhongji: {name:"重击",   kind:"phys", power:1.8, desc:"单体强力一击"}, // 单体重击
  xixue:   {name:"吸血",   kind:"drain", power:1.0, desc:"造成伤害并吸取50%气血"}, // 吸血 50%
  qunji:   {name:"横扫",   kind:"aoe",  power:0.8, desc:"攻击敌方全体"}, // 群体 80%
  baoji:   {name:"致命一击", kind:"phys", power:2.5, desc:"超强力单体攻击"}, // 单体 250%
  tuji:    {name:"突击",   kind:"phys", power:1.3, desc:"快速突进攻击"}, // 单体 130%
  sanlian: {name:"三连击", kind:"phys", power:0.6, hits:3, desc:"连续攻击三次，每次60%伤害"}, // 三段 60%
  shixue:  {name:"嗜血",   kind:"drain", power:1.5, desc:"强力吸血攻击"}, // 吸血 150%
  zhenshan:{name:"震山",   kind:"aoe",  power:1.2, desc:"强力群体攻击"}, // 群体 120%
  // 高级技能（由高级兽诀学习，威力约 +50%） // 高级宠物技能
  gao_lianji:  {name:"高级连击",   kind:"phys", power:0.85, hits:2, desc:"连续攻击两次，每次造成85%伤害"}, // 高级两段 85%
  gao_zhongji: {name:"高级重击",   kind:"phys", power:2.7, desc:"超强单体一击"}, // 高级重击
  gao_xixue:   {name:"高级吸血",   kind:"drain", power:1.5, desc:"造成伤害并吸取50%气血"}, // 高级吸血
  gao_qunji:   {name:"高级横扫",   kind:"aoe",  power:1.2, desc:"强力攻击敌方全体"}, // 高级群体
  gao_baoji:   {name:"高级致命一击", kind:"phys", power:3.7, desc:"毁灭性单体攻击"}, // 高级致命
  gao_tuji:    {name:"高级突击",   kind:"phys", power:1.9, desc:"高速突进攻击"}, // 高级突击
  gao_sanlian: {name:"高级三连击", kind:"phys", power:0.75, hits:3, desc:"连续攻击三次，每次75%伤害"}, // 高级三连
  gao_shixue:  {name:"高级嗜血",   kind:"drain", power:2.2, desc:"狂暴吸血攻击"}, // 高级嗜血
  gao_zhenshan:{name:"高级震山",   kind:"aoe",  power:1.8, desc:"毁天灭地的群体攻击"}, // 高级震山
};
const MAX_PET_SKILLS = 2; // 基础技能栏数（进阶可扩展，见 petMaxSkills）
// 技能栏上限：基础 2 格，每进阶 1 阶 +1，变异再 +1，最多 4 格 // 计算宠物技能栏上限
function petMaxSkills(pt){
  return Math.min(4, MAX_PET_SKILLS + (pt.tier||0) + (pt.mutated ? 1 : 0)); // 基础 2 + 阶数 + 变异，封顶 4
}
// 各物种的招牌技能 // 物种默认技能映射
const PET_SPECIES_SKILL = { // 怪物名 → 初始技能
  "野狼":"lianji", "强盗":"zhongji", "骷髅兵":"zhongji", // 野狼连击/强盗重击/骷髅兵重击
  "幽灵":"xixue", "鬼将":"baoji", "夜叉":"qunji", // 幽灵吸血/鬼将致命/夜叉横扫
};
// 图鉴：可捕捉的物种与收集里程碑 // 图鉴配置
const DEX_SPECIES = ["野狼","强盗","骷髅兵","幽灵","鬼将","夜叉"]; // 六种可收服物种
const DEX_MILESTONES = [ // 收集里程碑奖励
  { need:2, gold:200,            label:"收集2种" }, // 2 种奖励 200 金
  { need:4, item:"zid",          label:"收集4种" }, // 4 种奖励资质丹
  { need:6, gold:1000, item:"bk_bj", label:"集齐全部" }, // 6 种奖励 1000 金 + 致命兽诀
];

// 帮派：捐献换贡献，贡献用于帮派修炼（攻击/防御/气血 +3%/级） // 帮派配置
const GUILDS = { // 三个帮派
  longxiao:{ name:"龙啸帮", color:"#e0a04a", desc:"豪气干云，帮众骁勇善战" }, // 龙啸帮
  fengming:{ name:"凤鸣阁", color:"#d06ad0", desc:"清风雅集，阁中多奇人异士" }, // 凤鸣阁
  zhanshen:{ name:"战神殿", color:"#e06060", desc:"战意滔天，殿内皆百战之师" }, // 战神殿
};
const XIU_MAX = 10;          // 修炼等级上限
const GUILD_DONATE_GOLD = 100;   // 每次捐献金币
const GUILD_DONATE_CONTRIB = 10; // 每次捐献获得贡献
const GUILD_DAILY_NEED = 8;      // 每日帮派任务击杀数
const GUILD_DAILY_REWARD = { contrib:30, gold:200 }; // 每日帮派任务奖励

// 每日签到奖励（7 天一轮） // 签到奖励表
const SIGN_REWARDS = [ // 第 1~7 天奖励
  { gold:100 }, // 第 1 天
  { gold:150 }, // 第 2 天
  { gold:200, item:"qhs" }, // 第 3 天：强化石
  { gold:300 }, // 第 4 天
  { gold:400, item:"zid" }, // 第 5 天：资质丹
  { gold:500, item:"qhs", qty:2 }, // 第 6 天：强化石×2
  { gold:800, item:"random_book" }, // 第 7 天：随机兽诀
];

// 资质：0.8~1.3 的成长系数，神≥1.25 / 优≥1.1 / 良≥0.95 / 平<0.95 // 宠物资质系统
function rollApt(){ // 随机生成四项资质（0.8~1.3）
  const a = {}; // 资质对象
  for(const k of ["hp","atk","def","spd"]) a[k] = Math.round((0.8 + Math.random()*0.5)*100)/100; // 每项随机
  return a; // 返回资质
}
function aptGrade(v){ return v>=1.25?"神":v>=1.1?"优":v>=0.95?"良":"平"; } // 资质评级文字
function petRecalc(pt){ // 根据等级、资质、装备重算宠物最终属性
  const apt = pt.apt || {hp:1,atk:1,def:1,spd:1}; // 资质（缺省全 1）
  const L = pt.level - 1; // 成长等级差
  pt.mhp = Math.round(pt.g0.mhp + 25*apt.hp*L); // 气血 = 基础 + 25×资质×等级
  pt.atk = Math.round(pt.g0.atk + 6*apt.atk*L); // 攻击 = 基础 + 6×资质×等级
  pt.def = Math.round(pt.g0.def + 4*apt.def*L); // 防御 = 基础 + 4×资质×等级
  pt.spd = Math.round(pt.g0.spd + 2*apt.spd*L); // 速度 = 基础 + 2×资质×等级
  // 召唤兽装备百分比加成 // 应用宠物装备加成
  if(pt.gear && ITEMS[pt.gear] && ITEMS[pt.gear].kind==="petequip"){ // 有宠物装备
    const g = ITEMS[pt.gear]; // 装备定义
    if(g.pslot==="atk") pt.atk = Math.round(pt.atk*(1+g.mult)); // 攻击百分比
    if(g.pslot==="def") pt.def = Math.round(pt.def*(1+g.mult)); // 防御百分比
    if(g.pslot==="spd") pt.spd = Math.round(pt.spd*(1+g.mult)); // 速度百分比
    if(g.pslot==="hp")  pt.mhp = Math.round(pt.mhp*(1+g.mult)); // 气血百分比
  }
  pt.hp  = Math.min(pt.hp, pt.mhp); // 当前血不超过上限
}
