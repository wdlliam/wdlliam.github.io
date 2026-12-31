/* ============================ 竞技场 ============================ */ // 连战闯关玩法 + 打书/宠物装备/合成/商店

function renderArena(){ // 渲染竞技场界面
  const p = G.player; // 当前玩家
  const box = $("arena-content"); // 容器
  const run = G.arenaRun; // 当前挑战进度（无则 null）
  const best = (p.arena && p.arena.best) || 0; // 历史最佳连胜
  box.innerHTML = `
    <div class="muted" style="margin-bottom:10px;">
      连战闯关：每轮敌人更强，轮次间恢复 30% 气血法力。每连胜 3 轮有额外奖励。竞技场不可捕捉、逃跑视为挑战失败。<br>
      历史最佳：<b style="color:var(--gold2)">${best} 连胜</b>${run ? `　当前挑战：已连胜 <b style="color:var(--gold2)">${run.streak}</b> 轮` : ""}
    </div>
    ${run
      ? `<button class="btn primary" onclick="startArenaBattle()">继续第 ${run.streak+1} 轮</button>
         <button class="btn gold" onclick="endArenaRun()">见好就收</button>`
      : `<button class="btn primary" onclick="startArena()">开始挑战</button>`}
    <button class="btn" onclick="showScreen('main')">返回</button>`;
}

function startArena(){ // 开始新的竞技场挑战
  G.arenaRun = { streak: 0 }; // 连胜清零
  sfx("click"); // 点击音效
  startArenaBattle(); // 立即进入第 1 轮
}

function endArenaRun(){ // 见好就收，结算并退出挑战
  const run = G.arenaRun; // 当前进度
  if(run) log(`<span class="c-info">你带着 ${run.streak} 连胜的战绩离开了竞技场。</span>`); // 记录战绩日志
  G.arenaRun = null; // 清除挑战状态
  sfx("click"); // 点击音效
  renderArena(); // 刷新竞技场界面
  renderMain(); // 刷新主界面
}

function arenaMonster(round, idx){ // 生成竞技场第 round 轮第 idx 个敌人
  const p = G.player; // 当前玩家
  const L = p.level + Math.floor((round-1)/2); // 敌人等级随轮次递增
  const names = ["武馆教头","江湖剑客","西域刀客","苗疆蛊师","塞北狼骑","少林武僧","唐门暗卫","昆仑剑仙"]; // 敌人名字池
  const scale = 1 + (round-1)*0.12; // 每轮属性 +12%
  return { // 返回敌人数据
    name: names[(round+idx-1)%names.length], level: L, // 名字与等级
    hp: Math.round((60 + L*28)*scale), atk: Math.round((14 + L*5.2)*scale), // 生命与攻击
    def: Math.round((6 + L*3.4)*scale), spd: Math.round(9 + L*2.2), ling: Math.round(L*2.5), // 防御/速度/灵力
    exp: Math.round(26*round + L*8), gold: Math.round(20*round + L*6), // 奖励经验与金币
  };
}

function startArenaBattle(){ // 进入竞技场下一轮战斗
  const p = G.player; // 当前玩家
  const run = G.arenaRun; // 当前挑战
  if(!run) return; // 无挑战返回
  const e = effStats(p); // 玩家最终属性
  const r = run.streak + 1; // 当前轮次
  const n = r >= 6 ? 3 : r >= 3 ? 2 : 1; // 敌人数量随轮次增加：1~2 轮 1 个、3~5 轮 2 个、6+ 轮 3 个
  const enemies = []; // 敌人数组
  for(let i=0;i<n;i++) enemies.push(makeUnit("enemy", {...arenaMonster(r,i), mp:0})); // 生成敌人单位
  const player = makeUnit("player", { name:p.name, level:p.level, hp:p.hp, mhp:e.hp, mp:p.mp, mmp:e.mp, // 生成玩家战斗单位
    atk:e.atk, def:e.def, spd:e.spd, ling:e.ling, isPlayer:true });
  const team = [player]; // 我方队伍
  const pet = activePet(); // 出战召唤兽
  if(pet){ // 有宠物则加入队伍
    const petU = makeUnit("player", { name:pet.name, level:pet.level, hp:pet.hp, mhp:pet.mhp, atk:pet.atk, def:pet.def, spd:pet.spd, ling:0, isPet:true, species:pet.species, wx:pet.wx || MONSTER_WX[pet.species] }); // 生成宠物单位
    petU.skills = pet.skills || []; // 继承宠物技能
    team.push(petU); // 加入队伍
  }
  B = { zone:{id:"arena", name:"竞技场", arena:true}, team, enemies, pending:null, round:0, ended:false }; // 初始化战斗状态
  $("battle-log").innerHTML = ""; // 清空战斗日志
  showScreen("battle"); // 切到战斗界面
  sfx("skill"); // 技能音效
  blog(`<span class="c-sys">竞技场第 ${r} 轮！对手：${enemies.map(x=>x.name).join("、")}</span>`); // 战斗日志
  renderBattle(); // 渲染战斗
  if(AUTO_BATTLE) scheduleAuto(); // 自动战斗则安排出手（与 startBattle 保持一致）
}

function useBook(idx){ // 使用兽诀给出战宠物学技能（打书）
  const p = G.player; // 当前玩家
  const it = p.items[idx]; // 兽诀条目
  const def = ITEMS[it.id]; // 兽诀定义
  const pt = activePet(); // 出战宠物
  if(!pt){ log(`<span class="c-info">没有出战的召唤兽，请先在召唤兽界面设置出战。</span>`); sfx("error"); return; } // 无出战宠物提示
  const sid = def.skill; // 要学的技能 ID
  if(pt.skills.includes(sid)){ log(`<span class="c-info">${pt.name} 已经会「${PET_SKILLS[sid].name}」了。</span>`); sfx("error"); return; } // 已会该技能提示
  const maxS = petMaxSkills(pt); // 该宠物技能栏上限
  let replaced = null; // 被顶掉的技能
  if(pt.skills.length >= maxS){ // 技能栏已满
    // 技能栏已满：打书随机顶掉一个已有技能
    if(!confirm(`${pt.name} 的技能栏已满（${pt.skills.map(s=>PET_SKILLS[s].name).join(" / ")}）。\n打书将随机顶掉其中一个技能，确定继续？`)) return; // 二次确认
    const ri = (Math.random()*pt.skills.length)|0; // 随机选一个技能位
    replaced = pt.skills[ri]; // 记录被顶掉的技能
    pt.skills[ri] = sid; // 替换为新技能
  } else {
    pt.skills.push(sid); // 未满则直接追加
  }
  it.qty--; // 消耗一本兽诀
  if(it.qty<=0) p.items.splice(idx,1); // 用完移除
  sfx("skill"); // 技能音效
  log(`<span class="c-gold">打书成功！${pt.name} 学会了「${PET_SKILLS[sid].name}」！${replaced ? `（顶掉了「${PET_SKILLS[replaced].name}」）` : `（技能栏 ${pt.skills.length}/${maxS}）`}</span>`); // 日志
  renderBag(); // 刷新背包
  renderMain(); // 刷新主界面
}

// 给出战召唤兽穿戴装备 // 宠物装备
function equipPetGear(idx){ // 给宠物穿上装备
  const p = G.player; // 当前玩家
  const it = p.items[idx]; // 装备条目
  const def = ITEMS[it.id]; // 装备定义
  if(!def || def.kind!=="petequip") return; // 非宠物装备返回
  const pt = activePet(); // 出战宠物
  if(!pt){ log(`<span class="c-info">没有出战的召唤兽，请先在召唤兽界面设置出战。</span>`); sfx("error"); return; } // 无出战宠物提示
  const old = pt.gear; // 原宠物装备
  pt.gear = it.id; // 穿上新装备
  it.qty--; // 数量 -1
  if(it.qty<=0) p.items.splice(idx,1); // 用完移除
  if(old) addItem(old, 1); // 旧装备退回背包
  petRecalc(pt); // 重算宠物属性
  sfx("buy"); // 购买音效
  log(`<span class="c-info">${pt.name} 穿上了「${def.name}」（${def.desc}）${old ? `，换下了「${ITEMS[old].name}」` : ""}。</span>`); // 日志
  renderBag(); // 刷新背包
  renderMain(); // 刷新主界面
}

// 卸下召唤兽装备 // 宠物装备卸下
function unequipPetGear(i){ // 卸下第 i 只宠物的装备
  const p = G.player; // 当前玩家
  const pt = p.pets[i]; // 宠物
  if(!pt || !pt.gear) return; // 无装备返回
  const name = ITEMS[pt.gear].name; // 装备名
  addItem(pt.gear, 1); // 退回背包
  pt.gear = null; // 清空装备槽
  petRecalc(pt); // 重算宠物属性
  sfx("click"); // 点击音效
  log(`<span class="c-info">${pt.name} 卸下了「${name}」。</span>`); // 日志
  renderPets(); // 刷新宠物界面
  renderMain(); // 刷新主界面
}

// 两本同种兽诀合成一本高级兽诀 // 兽诀合成
function craftBook(idx){ // 把两本低级兽诀合成一本高级兽诀
  const p = G.player; // 当前玩家
  const it = p.items[idx]; // 兽诀条目
  const gaoId = BOOK_GAO[it.id]; // 对应高级兽诀 ID
  if(!gaoId || it.qty < 2) return; // 无高级书或数量不足返回
  if(!confirm(`消耗 2 本「${ITEMS[it.id].name}」合成 1 本「${ITEMS[gaoId].name}」？`)) return; // 二次确认
  it.qty -= 2; // 消耗两本
  if(it.qty<=0) p.items.splice(idx,1); // 用完移除
  addItem(gaoId, 1); // 获得一本高级兽诀
  sfx("forge"); // 锻造音效
  log(`<span class="c-gold rare">合成成功！获得「${ITEMS[gaoId].name}」。</span>`); // 日志
  renderBag(); // 刷新背包
  renderMain(); // 刷新主界面
}

function renderShop(){ // 渲染商店界面
  const p = G.player; // 当前玩家
  const box = $("shop-content"); // 容器
  box.innerHTML = `<div class="muted">金币：${p.gold}</div><div class="row">` + // 顶部金币与商品行
    Object.keys(ITEMS).filter(id=>!ITEMS[id].noShop).map(id=>{ // 过滤掉不可购买的物品
      const it = ITEMS[id]; // 物品定义
      const rare = it.rare ? `<span class="rare">[稀有]</span> ` : ""; // 稀有标记
      return `<div class="item-row" style="width:48%;"><span>${rare}<b>${it.name}</b> <span class="muted">${it.desc}</span></span>
        <span><button class="btn small" onclick="buy('${id}')">买 ${it.price}G</button><button class="btn small" onclick="buy('${id}',10)">买10</button></span></div>`; // 商品行：单买 + 买10
    }).join("") + `</div>`;
}

function buy(id, n){ // 购买 n 个指定物品（金币不足时按能买的最大数量买）
  const p = G.player; // 当前玩家
  const it = ITEMS[id]; // 物品定义
  n = n || 1; // 默认买 1 个
  const cnt = Math.min(n, Math.floor(p.gold / it.price)); // 实际可买数量
  if(cnt <= 0){ log(`<span class="c-info">金币不足。</span>`); sfx("error"); return; } // 一个都买不起提示
  p.gold -= it.price * cnt; // 扣金币
  addItem(id, cnt); // 加入背包
  sfx("buy"); // 购买音效
  log(`<span class="c-info">购买了 ${it.name} ×${cnt}。</span>`); // 日志
  autosave(); // 自动存档
  renderShop(); // 刷新商店
  renderMain(); // 刷新主界面
}
