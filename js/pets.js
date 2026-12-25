/* ============================ 召唤兽管理 ============================ */ // 图鉴、宠物列表、出战/放生、资质重洗、进阶与合成

function dexCheck(logFn){ // 检查图鉴里程碑是否达成并发放奖励
  const p = G.player; // 当前玩家
  p.dex = p.dex || {}; // 保证图鉴对象存在
  const count = DEX_SPECIES.filter(s=>p.dex[s]).length; // 已收服物种数
  DEX_MILESTONES.forEach((m, i)=>{ // 遍历所有里程碑
    const key = "m"+i; // 里程碑标记键
    if(count >= m.need && !p.dex[key]){ // 达成且未领奖
      p.dex[key] = true; // 标记已领取
      const parts = []; // 奖励文本数组
      if(m.gold){ p.gold += m.gold; parts.push(`${m.gold}金币`); } // 发金币
      if(m.item){ addItem(m.item, 1); parts.push(`「${ITEMS[m.item].name}」`); } // 发物品
      sfx("gold"); // 金币音效
      logFn(`<span class="c-gold">图鉴里程碑「${m.label}」达成，获得 ${parts.join("、")}！</span>`); // 回调日志
    }
  });
}

function renderPets(){ // 渲染召唤兽界面（图鉴 + 宠物卡片列表）
  const p = G.player; // 当前玩家
  const box = $("pets-content"); // 容器
  box.innerHTML = ""; // 清空
  // 图鉴面板（含属性预览与击败计数） // 图鉴卡片
  const dex = p.dex || {}; // 图鉴收集状态
  const kills = p.dexKills || {}; // 各物种击败计数
  const got = DEX_SPECIES.filter(s=>dex[s]).length; // 已收服数量
  const dexCard = document.createElement("div"); // 图鉴卡片
  dexCard.className = "pet-card"; // 卡片样式
  // 图鉴内容
  dexCard.innerHTML = `
    <div class="name" style="color:var(--gold2);font-weight:bold;">图鉴（${got}/${DEX_SPECIES.length}）</div>
    ${DEX_SPECIES.map(s=>{
      const m = ZONES.flatMap(z=>z.monsters).find(x=>x.name===s); // 在所有地图怪物中找该物种模板
      if(!dex[s]) return `<div class="muted" style="opacity:.4;">？？？（未收服）</div>`; // 未收服显示问号
      const stat = m ? `Lv.${m.level} 气血${m.hp} 攻${m.atk} 防${m.def} 速${m.spd}` : ""; // 属性预览
      return `<div class="muted"><span style="color:var(--gold2);">${s}</span>　${stat}　<span style="color:var(--blue);">击败×${kills[s]||0}</span></div>`; // 已收服显示属性与击败数
    }).join("")}
    <div class="muted" style="margin-top:6px;">奖励：${DEX_MILESTONES.map((m,i)=>{
      const done = dex["m"+i]; // 是否已达成
      const parts = []; // 奖励文本
      if(m.gold) parts.push(m.gold+"金"); // 金币
      if(m.item) parts.push(ITEMS[m.item].name); // 物品
      return done ? `<span style="color:var(--gold2);">✔${m.label}</span>` : `${m.label}（${parts.join("+")}）`; // 已完成/未完成显示
    }).join(" · ")}</div>`;
  box.appendChild(dexCard); // 加入容器
  if(!p.pets.length){ // 没有宠物
    const empty = document.createElement("div"); // 空提示
    empty.className = "muted"; // 样式
    empty.textContent = "还没有召唤兽。战斗中选择「捕捉」即可收服野怪（Boss 不可捕捉）。"; // 提示文本
    box.appendChild(empty); // 加入容器
    return; // 结束
  }
  if(p.pets.length > 1){ // 多只宠物时提供批量放生
    const bar = document.createElement("div"); // 按钮容器
    bar.style.marginBottom = "8px"; // 间距
    bar.innerHTML = `<button class="btn small danger" onclick="releaseOthers()">批量放生（保留出战）</button>`; // 批量放生按钮
    box.appendChild(bar); // 加入容器
  }
  p.pets.forEach((pt, i)=>{ // 遍历宠物生成卡片
    const card = document.createElement("div"); // 宠物卡片
    card.className = "pet-card" + (p.activePet===i ? " active":""); // 出战宠物高亮
    // 宠物卡片内容
    card.innerHTML = `
      <div class="name" style="color:var(--gold2);font-weight:bold;">${pt.name} ${pt.mutated?'<span class="tag" style="background:#7a2d2d;color:#ffb0b0;">变异</span>':''}<span style="color:#ffb347;">${"★".repeat(pt.tier||0)}</span> ${p.activePet===i?'<span class="tag">出战中</span>':''}</div>
      <div class="muted">Lv.${pt.level}　经验 ${pt.exp}/${expNeed(pt.level)}</div>
      <div class="bar hp-bar" style="margin:6px 0;"><div style="width:${Math.max(0,pt.hp/pt.mhp*100)}%"></div></div>
      <div class="muted">气血 ${pt.hp}/${pt.mhp} · 攻击 ${pt.atk} · 防御 ${pt.def} · 速度 ${pt.spd}</div>
      <div class="muted">资质：气血${aptGrade((pt.apt||{}).hp||1)} · 攻击${aptGrade((pt.apt||{}).atk||1)} · 防御${aptGrade((pt.apt||{}).def||1)} · 速度${aptGrade((pt.apt||{}).spd||1)}　五行：${wxTag(pt.wx || MONSTER_WX[pt.species])}</div>
      <div class="muted">技能（${(pt.skills||[]).length}/${petMaxSkills(pt)}）：${(pt.skills||[]).map(s=>PET_SKILLS[s]?PET_SKILLS[s].name:s).join("、")||"无"}</div>
      <div class="muted">装备：${pt.gear ? `${ITEMS[pt.gear].name}（${ITEMS[pt.gear].desc}） <button class="btn small danger" onclick="unequipPetGear(${i})">卸下</button>` : "无（背包中使用宠物装备）"}</div>
      <div style="margin-top:8px;">
        ${p.activePet!==i ? `<button class="btn small primary" onclick="setActivePet(${i})">设为出战</button>` : ""}
        <button class="btn small" onclick="rerollApt(${i})">洗资质</button>
        <button class="btn small" onclick="advancePet(${i})">进阶</button>
        <button class="btn small" onclick="fusePet(${i})">合成</button>
        <button class="btn small danger" onclick="releasePet(${i})">放生</button>
      </div>`;
    box.appendChild(card); // 加入容器
  });
}

function setActivePet(i){ // 设置第 i 只宠物为出战
  const p = G.player; // 当前玩家
  if(i<0 || i>=p.pets.length) return; // 越界返回
  p.activePet = i; // 记录出战索引
  sfx("click"); // 点击音效
  log(`<span class="c-info">${p.pets[i].name} 现在出战。</span>`); // 日志
  renderPets(); // 刷新宠物界面
  renderMain(); // 刷新主界面
}

function releasePet(i){ // 放生第 i 只宠物
  const p = G.player; // 当前玩家
  if(i<0 || i>=p.pets.length) return; // 越界返回
  const name = p.pets[i].name; // 宠物名
  if(!confirm(`确定要放生 ${name} 吗？`)) return; // 二次确认
  p.pets.splice(i,1); // 移除该宠物
  if(p.activePet===i) p.activePet = p.pets.length ? 0 : null; // 放生出战宠则改选第一只
  else if(p.activePet!=null && p.activePet>i) p.activePet--; // 索引前移
  sfx("click"); // 点击音效
  log(`<span class="c-info">你放生了 ${name}。</span>`); // 日志
  renderPets(); // 刷新宠物界面
  renderMain(); // 刷新主界面
}

// 批量放生：只保留出战宠 // 批量放生
function releaseOthers(){ // 放生除出战外的所有宠物
  const p = G.player; // 当前玩家
  const others = p.pets.filter((_,i)=>i!==p.activePet); // 非出战宠物
  if(!others.length){ log(`<span class="c-info">没有可放生的非出战召唤兽。</span>`); return; } // 无可放生提示
  if(!confirm(`将放生 ${others.length} 只非出战召唤兽：${others.map(x=>x.name).join("、")}，确定？`)) return; // 二次确认
  p.pets = (p.activePet!=null) ? [p.pets[p.activePet]] : []; // 只保留出战宠
  if(p.activePet!=null) p.activePet = 0; // 出战索引归 0
  sfx("click"); // 点击音效
  log(`<span class="c-info">你放生了 ${others.length} 只召唤兽。</span>`); // 日志
  renderPets(); // 刷新宠物界面
  renderMain(); // 刷新主界面
}

function rerollApt(i){ // 消耗资质丹重洗宠物资质
  const p = G.player; // 当前玩家
  const pt = p.pets[i]; // 宠物
  if(!pt) return; // 无宠物返回
  if(countItem("zid") < 1){ log(`<span class="c-info">需要「资质丹」（商店购买或 Boss 掉落）。</span>`); sfx("error"); return; } // 无资质丹提示
  const s = p.items.find(x=>x.id==="zid"); // 找资质丹
  s.qty--; if(s.qty<=0) p.items.splice(p.items.indexOf(s),1); // 消耗一颗，用完移除
  pt.apt = rollApt(); // 重新随机资质
  petRecalc(pt); // 重算属性
  sfx("forge"); // 锻造音效
  log(`<span class="c-gold">${pt.name} 资质重洗完成：气血${aptGrade(pt.apt.hp)} · 攻击${aptGrade(pt.apt.atk)} · 防御${aptGrade(pt.apt.def)} · 速度${aptGrade(pt.apt.spd)}。</span>`); // 日志
  renderPets(); // 刷新宠物界面
  renderMain(); // 刷新主界面
}

/* ============================ 宠物进阶 / 合成 ============================ */ // 宠物成长线

const PET_MAX_TIER = 3; // 最高3阶

function advanceCost(i){ return 300 * ((G.player.pets[i].tier||0) + 1); } // 进阶花费随阶数递增

function advancePet(i){ // 花费金币让宠物进阶
  const p = G.player, pt = p.pets[i]; // 当前玩家与宠物
  if(!pt) return; // 无宠物返回
  const t = pt.tier||0; // 当前阶数
  if(t >= PET_MAX_TIER){ log(`<span class="c-info">${pt.name} 已达 ${PET_MAX_TIER} 阶，无法继续进阶。</span>`); sfx("error"); return; } // 已达上限
  const cost = advanceCost(i); // 进阶花费
  if(p.gold < cost){ log(`<span class="c-info">进阶需要 ${cost} 金币，当前只有 ${p.gold}。</span>`); sfx("error"); return; } // 金币不足
  if(!confirm(`进阶 ${pt.name}（${t}阶 → ${t+1}阶），基础属性提升 15%，花费 ${cost} 金币？`)) return; // 二次确认
  p.gold -= cost; // 扣金币
  pt.tier = t + 1; // 阶数 +1
  for(const k of ["mhp","atk","def","spd"]) pt.g0[k] = Math.round(pt.g0[k] * 1.15); // 基础成长属性提升 15%
  petRecalc(pt); // 重算属性
  sfx("forge"); // 锻造音效
  log(`<span class="c-gold">${pt.name} 进阶成功，达到 ${pt.tier} 阶！基础属性大幅提升。</span>`); // 日志
  renderPets(); // 刷新宠物界面
  renderMain(); // 刷新主界面
}

function fusePet(i){ // 用另一只宠物献祭合成，提升资质并继承技能
  const p = G.player, pt = p.pets[i]; // 当前玩家与主宠
  if(!pt) return; // 无宠物返回
  if(p.pets.length < 2){ log(`<span class="c-info">至少需要 2 只召唤兽才能合成。</span>`); sfx("error"); return; } // 至少两只
  const others = p.pets.map((q,j)=> j===i ? null : `${j+1}. ${q.name}（Lv.${q.level}，技能：${(q.skills||[]).map(s=>PET_SKILLS[s].name).join("、")}）`).filter(Boolean); // 列出可选献祭宠物
  const sel = prompt(`选择要献祭的召唤兽（输入序号，献祭后消失）：\n${others.join("\n")}`); // 输入序号
  const j = parseInt(sel,10) - 1; // 转为数组索引
  if(isNaN(j) || j===i || j<0 || j>=p.pets.length) return; // 无效输入返回
  const mat = p.pets[j]; // 被献祭的宠物
  // 同物种合成 → 必定变异：免费升 1 阶，资质提升翻倍
  const sameSpecies = mat.species && mat.species === pt.species; // 是否同物种
  const tip = sameSpecies ? "\n⚡ 同物种合成：必定发生变异，免费升 1 阶且资质提升翻倍！" : ""; // 提示文本
  if(!confirm(`确定献祭 ${mat.name}？\n${pt.name} 将获得：资质提升、继承其技能（有空位时）、经验传承。${tip}`)) return; // 二次确认
  if(sameSpecies && (pt.tier||0) < PET_MAX_TIER){ // 同物种且未满阶
    pt.tier = (pt.tier||0) + 1; // 免费升 1 阶
    for(const k of ["mhp","atk","def","spd"]) pt.g0[k] = Math.round(pt.g0[k] * 1.15); // 基础属性 +15%
  }
  if(sameSpecies) pt.mutated = true; // 标记变异
  // 资质提升：普通 +0.03~0.08，同物种 +0.06~0.12，上限1.5
  const gMin = sameSpecies ? 0.06 : 0.03, gSpan = sameSpecies ? 0.06 : 0.05; // 资质提升范围
  pt.apt = pt.apt || {hp:1,atk:1,def:1,spd:1}; // 确保资质对象存在
  for(const k of ["hp","atk","def","spd"]){ // 四项资质各随机提升
    const g = Math.round((gMin + Math.random()*gSpan)*100)/100; // 随机增量
    pt.apt[k] = Math.min(1.5, Math.round((pt.apt[k] + g)*100)/100); // 叠加并封顶 1.5
  }
  // 技能继承 // 有空位时继承献祭宠的技能
  const inherited = []; // 继承到的技能名
  for(const s of mat.skills||[]){ // 遍历献祭宠技能
    if(!pt.skills.includes(s) && pt.skills.length < petMaxSkills(pt)){ pt.skills.push(s); inherited.push(PET_SKILLS[s].name); } // 不重复且有格子则继承
  }
  // 经验传承 // 献祭宠等级折算经验给主宠
  pt.exp += mat.level * 30; // 每级 30 经验
  let ups = 0; // 升级次数
  while(pt.exp >= expNeed(pt.level)){ pt.exp -= expNeed(pt.level); pt.level++; ups++; } // 循环升级
  petRecalc(pt); // 重算属性
  if(ups) pt.hp = pt.mhp; // 升级则回满血
  // 移除材料宠并修正出战索引 // 清理献祭宠
  p.pets.splice(j,1); // 移除献祭宠
  if(p.activePet === j) p.activePet = p.pets.indexOf(pt); // 若献祭的是出战宠则改为主宠出战
  else if(p.activePet != null && p.activePet > j) p.activePet--; // 索引前移
  sfx("forge"); // 锻造音效
  if(sameSpecies) sfx("level"); // 同物种额外升级音效
  log(`<span class="c-gold">合成成功！${pt.name} 吸收了 ${mat.name} 的精华：${sameSpecies ? "发生变异、资质大幅提升" : "资质提升"}${sameSpecies && (pt.tier||0) > 0 ? `、进阶至 ${pt.tier} 阶` : ""}${ups ? `、连升 ${ups} 级` : ""}${inherited.length ? `、继承技能「${inherited.join("」「")}」` : ""}。</span>`); // 日志
  renderPets(); // 刷新宠物界面
  renderMain(); // 刷新主界面
}
