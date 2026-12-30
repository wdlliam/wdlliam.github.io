/* ============================ 界面 ============================ */ // 门派选择、主界面、属性加点、技能升级、探索等界面逻辑

let selectedSect = "datang"; // 当前选中的门派 ID（默认大唐官府）
let _restState = null; // 打坐恢复状态（恢复中非空）
let _restTimer = null; // 打坐恢复定时器
function renderSectList(){ // 渲染开局门派选择列表
  const box = $("sect-list"); // 容器
  box.innerHTML = ""; // 清空
  for(const id in SECTS){ // 遍历所有门派
    const s = SECTS[id]; // 门派配置
    const card = document.createElement("div"); // 门派卡片
    card.className = "sect-card col" + (id===selectedSect?" sel":""); // 选中态高亮
    card.style.borderLeft = "4px solid " + s.color; // 左侧门派主题色条
    // 门派卡片内容：门派名与五行标签
    card.innerHTML = `<div class="name" style="color:${s.color}">${s.name} ${wxTag(s.wx)}</div>
      <div class="muted">${s.desc}</div>
      <div class="muted" style="margin-top:6px;">气血 ${s.base.hp} · 法力 ${s.base.mp} · 攻击 ${s.base.atk} · 防御 ${s.base.def} · 速度 ${s.base.spd} · 灵力 ${s.base.ling}</div>`;
    card.onclick = ()=>{ selectedSect = id; sfx("click"); renderSectList(); }; // 点击选中该门派
    box.appendChild(card); // 加入容器
  }
  window._selSect = selectedSect; // 同步到全局供创建角色读取
}

function createGame(){ // 根据输入名字与所选门派创建角色
  const name = $("name-input").value.trim() || "少侠"; // 取名字，空则默认少侠
  G.player = newPlayer(name, window._selSect || "datang"); // 创建新角色
  saveGame(); // 立即存档
  sfx("win"); // 胜利音效
  log(`<span class="c-sys">欢迎来到西游问道，${name}。你加入了「${SECTS[G.player.sect].name}」。</span>`); // 欢迎日志
  log(`<span class="c-info">在「操作」中探索地图、捕捉召唤兽；等级提升后可加点。可在「任务」领取悬赏，在「强化」打造装备。</span>`); // 引导日志
  showScreen("main"); // 切到主界面
  renderMain(); // 渲染主界面
}

function eqLabel(slot){ // 生成某装备槽的展示文本（含强化/洗炼/词条标记）
  const p = G.player; // 当前玩家
  const id = p.equip[slot]; // 装备 ID
  if(!id) return "无"; // 未装备
  const plus = (p.plus&&p.plus[slot])||0; // 强化等级
  const rf = p.reforge && p.reforge[slot]; // 洗炼属性
  const rfTag = rf ? ` <span class="tag" style="background:#3a2a6a;">洗炼 ${affixText(rf)}</span>` : ""; // 洗炼标记（显示属性与数值）
  const af = p.equipAffix && p.equipAffix[slot]; // 装备词条
  const afTag = af ? ` <span class="tag" style="background:#2a5a3a;">词条 ${affixText(af)}</span>` : ""; // 词条标记（显示属性与数值）
  return ITEMS[id].name + (plus>0 ? ` <span class="tag plus">+${plus}</span>` : "") + rfTag + afTag; // 拼接展示文本
}

function renderMain(){ // 渲染主界面（角色面板 + 操作按钮 + 地图列表）
  const p = G.player; // 当前玩家
  const s = SECTS[p.sect]; // 门派配置
  const e = effStats(p); // 最终属性
  const pet = activePet(); // 出战宠物

  // 角色信息卡
  $("char-card").innerHTML = `
    <div class="name">${p.name}</div>
    <div class="sect">${s.name} · Lv.${p.level}${p.asc && p.asc.count ? ` · <span style="color:var(--gold2)">飞升×${p.asc.count}</span>` : ""}</div>
    <div class="stat-line"><span>五行</span><b>${wxTag(s.wx)}（克${WUXING[WUXING[s.wx].beats].name}）</b></div>
    <div class="stat-line"><span>气血</span><b>${p.hp}/${e.hp}</b></div>
    <div class="bar hp-bar"><div style="width:${Math.max(0,p.hp/e.hp*100)}%"></div></div>
    <div class="stat-line"><span>法力</span><b>${p.mp}/${e.mp}</b></div>
    <div class="bar mp-bar"><div style="width:${Math.max(0,p.mp/e.mp*100)}%"></div></div>
    <div class="stat-line"><span>经验</span><b>${p.exp}/${expNeed(p.level)}</b></div>
    <div class="bar xp-bar"><div style="width:${Math.min(100,p.exp/expNeed(p.level)*100)}%"></div></div>
    <div class="stat-line"><span>攻击</span><b>${e.atk}</b></div>
    <div class="stat-line"><span>防御</span><b>${e.def}</b></div>
    <div class="stat-line"><span>速度</span><b>${e.spd}</b></div>
    <div class="stat-line"><span>灵力</span><b>${e.ling}</b></div>
    <div class="stat-line"><span>金币</span><b>${p.gold}</b></div>
    <div class="stat-line"><span>可用点数</span><b>${p.points}</b></div>
    <div class="stat-line"><span>武器</span><b>${eqLabel("weapon")}</b></div>
    <div class="stat-line"><span>铠甲</span><b>${eqLabel("armor")}</b></div>
    <div class="stat-line"><span>鞋子</span><b>${eqLabel("boots")}</b></div>
    ${pet ? `<div class="stat-line" style="margin-top:6px;"><span>出战召唤兽</span><b>${pet.name} Lv.${pet.level}</b></div>
             <div class="bar hp-bar"><div style="width:${Math.max(0,pet.hp/pet.mhp*100)}%"></div></div>
             <div class="muted">携带 ${p.pets.length}/4 只</div>`
          : `<div class="muted" style="margin-top:6px;">召唤兽：无（战斗中可捕捉）</div>`}
  `;

  const qAvail = QUESTS.filter(q=>{ const st=p.quests[q.id]; return !st || (!st.claimed); }).length; // 未领取任务数量

  // 主操作按钮区（按 探索 / 养成 / 玩法 分组，两列网格排布）
  $("main-actions").innerHTML = `
    <div class="action-group">
      <div class="group-title">探索</div>
      <div class="action-grid">
        <button class="btn primary span2" onclick="explore()">探索当前地图</button>
        <button class="btn span2" ${_restState ? "disabled" : ""} onclick="rest()">${_restState ? "打坐恢复中……" : "打坐休息（回满）"}</button>
      </div>
    </div>
    <div class="action-group">
      <div class="group-title">养成</div>
      <div class="action-grid">
        <button class="btn" onclick="renderBag();showScreen('bag')">背包 / 装备</button>
        <button class="btn" onclick="renderShop();showScreen('shop')">商店</button>
        <button class="btn" onclick="renderForge();showScreen('forge')">强化</button>
        <button class="btn" onclick="renderSkills();showScreen('skills')">技能（${p.skillPts||0}点）</button>
        <button class="btn" onclick="renderAlloc()">加点</button>
      </div>
    </div>
    <div class="action-group">
      <div class="group-title">玩法</div>
      <div class="action-grid">
        <button class="btn" onclick="renderPets();showScreen('pets')">召唤兽（${p.pets.length}/4）</button>
        <button class="btn" onclick="renderQuests();showScreen('quest')">任务（${qAvail}）${QUESTS.some(q=>{ const st=p.quests[q.id]; return st && !st.claimed && st.cur>=q.need; }) ? ' <span style="color:#e06060">●</span>' : ""}</button>
        <button class="btn" onclick="renderSign();showScreen('sign')">每日签到${signAvailable() ? ' <span style="color:#e06060">●</span>' : ""}</button>
        <button class="btn" onclick="renderArena();showScreen('arena')">竞技场</button>
        <button class="btn" onclick="renderGuild();showScreen('guild')">帮派${p.guild && p.guild.id ? "" : "（未加入）"}</button>
        <button class="btn" onclick="renderEscort();showScreen('escort')">押镖</button>
        <button class="btn" onclick="renderDig();showScreen('dig')">挖宝（${countItem("cbt")}图）</button>
        <button class="btn" onclick="renderBoss();showScreen('boss')">世界Boss${wbossAlive() ? ' <span style="color:#e06060">●</span>' : ""}</button>
        <button class="btn" onclick="renderMount();showScreen('mount')">坐骑${p.mounts && p.mounts.active ? "（"+MOUNTS.find(m=>m.id===p.mounts.active).name+"）" : ""}</button>
        <button class="btn" onclick="renderMarry();showScreen('marry')">姻缘${marryDailyAvail() ? ' <span style="color:#e06060">●</span>' : ""}</button>
        <button class="btn" onclick="renderDungeon();showScreen('dungeon')">秘境试炼</button>
        <button class="btn" onclick="renderAscend();showScreen('ascend')">渡劫飞升${p.asc && p.asc.count ? `（${p.asc.count}次）` : ""}${ascEligible() ? ' <span style="color:#e06060">●</span>' : ""}</button>
      </div>
    </div>
  `;

  // 地图 // 渲染地图选择按钮
  const zb = $("zone-list"); // 地图按钮容器
  zb.innerHTML = ""; // 清空
  for(const z of ZONES){ // 遍历所有地图
    const b = document.createElement("button"); // 地图按钮
    b.className = "btn" + (p.pos===z.id ? " gold":""); // 当前所在地图高亮
    b.textContent = z.name + (z.boss ? "（BOSS）":""); // 名称（Boss 图加标记）
    b.onclick = ()=>{ p.pos = z.id; sfx("click"); renderMain(); }; // 点击切换地图
    zb.appendChild(b); // 加入容器
  }
  const z = ZONES.find(x=>x.id===p.pos); // 当前地图
  $("zone-desc").textContent = z.desc + "　推荐等级 " + (z.monsters[0].level) + "~" + (z.monsters[z.monsters.length-1].level); // 显示地图描述与推荐等级
}

function renderAlloc(){ // 渲染属性加点面板
  const p = G.player; // 当前玩家
  if(p.points <= 0){ log(`<span class="c-info">没有可分配的属性点。</span>`); sfx("error"); return; } // 无点数提示
  const names = { hp:"体质(+气血/防御)", mp:"魔力(+法力/灵力)", atk:"力量(+攻击)", def:"耐力(+防御)", spd:"敏捷(+速度)", ling:"灵力(+法术)" }; // 加点项中文名
  const list = Object.keys(names); // 六个属性键
  const d = document.createElement("div"); // 面板容器
  d.className = "panel"; // 样式
  d.id = "alloc-panel"; // 唯一 ID 便于替换
  d.innerHTML = `<h2>分配属性点（剩余 ${p.points}）</h2><div class="row"></div>`; // 标题与按钮行
  const row = d.querySelector(".row"); // 按钮行
  for(const k of list){ // 遍历六项属性
    const b = document.createElement("button"); // 加点按钮
    b.className = "btn small"; // 样式
    b.textContent = names[k]; // 文字
    b.onclick = ()=>{ p.alloc[k] += 1; p.points -= 1; sfx("click"); renderMain(); renderAlloc(); }; // 点击加 1 点并刷新
    row.appendChild(b); // 加入行
  }
  const old = $("alloc-panel"); // 旧面板
  if(old) old.remove(); // 移除旧面板
  $("char-card").after(d); // 插到角色卡之后
}

/* ============================ 门派技能升级 ============================ */ // 消耗技能点+金币提升技能等级

function renderSkills(){ // 渲染技能升级界面
  const p = G.player; // 当前玩家
  const s = SECTS[p.sect]; // 门派配置
  const box = $("skills-content"); // 容器
  box.innerHTML = `<div class="muted" style="margin-bottom:8px;">可用技能点：<b style="color:var(--gold2);">${p.skillPts||0}</b></div>` + // 顶部技能点
    s.skills.map(sk=>{ // 遍历该门派三个技能
      const lv = skillLevel(sk.id); // 当前等级
      const maxed = lv >= SKILL_MAX_LV; // 是否满级
      const cost = skillUpCost(sk.id); // 升级金币花费
      const curPw = skillPower(sk); // 当前威力
      const nextPw = Math.round(sk.power * (1 + 0.12*lv) * 100) / 100; // 下一级威力预览
      return `<div class="panel" style="margin-bottom:10px;padding:10px;">
        <div style="color:var(--gold2);font-weight:bold;">${sk.name} <span class="tag">Lv.${lv}</span></div>
        <div class="muted">${sk.desc}（${sk.cost}MP）${(sk.kind==="seal"||sk.kind==="status")?"":` · 威力 ${curPw}${maxed?"":` → 升级后 ${nextPw}`}`}</div>
        <div style="margin-top:6px;">${maxed ? '<span class="muted">已满级</span>'
          : `<button class="btn small primary" onclick="upgradeSkill('${sk.id}')">升级（1技能点 + ${cost}金币）</button>`}</div>
      </div>`;
    }).join("");
}

function upgradeSkill(id){ // 升级指定技能
  const p = G.player; // 当前玩家
  const sk = SECTS[p.sect].skills.find(x=>x.id===id); // 技能定义
  if(!sk) return; // 找不到返回
  const lv = skillLevel(id); // 当前等级
  if(lv >= SKILL_MAX_LV){ log(`<span class="c-info">「${sk.name}」已满级。</span>`); sfx("error"); return; } // 已满级提示
  const cost = skillUpCost(id); // 升级花费
  if((p.skillPts||0) < 1){ log(`<span class="c-info">技能点不足，升级角色可获得技能点。</span>`); sfx("error"); return; } // 技能点不足
  if(p.gold < cost){ log(`<span class="c-info">金币不足（需要 ${cost}）。</span>`); sfx("error"); return; } // 金币不足
  p.skillPts--; p.gold -= cost; // 扣技能点与金币
  p.skillLv[id] = lv + 1; // 技能等级 +1
  sfx("level"); // 升级音效
  log(`<span class="c-gold">「${sk.name}」升到了 Lv.${lv+1}，威力提升！</span>`); // 日志
  renderSkills(); // 刷新技能界面
  renderMain(); // 刷新主界面
}

/* ============================ 探索 ============================ */ // 主界面探索行为

function explore(){ // 探索当前地图（随机遇怪/捡钱/空手）
  const z = ZONES.find(x=>x.id===G.player.pos); // 当前地图
  const r = Math.random(); // 随机数
  if(r < 0.55){ // 55% 遇怪
    log(`<span class="c-info">你走进了${z.name}，遭遇了敌人！</span>`); // 日志
    startBattle(z); // 进入战斗
  } else if(r < 0.70){ // 15% 捡到金币
    const g = rnd(10, 40) * (G.player.level||1); // 金币随等级增长
    G.player.gold += g; // 加金币
    sfx("gold"); // 金币音效
    log(`<span class="c-gold">你在${z.name}捡到了 ${g} 金币。</span>`); // 日志
    renderMain(); // 刷新主界面
  } else { // 30% 无事发生
    log(`<span class="c-info">你在${z.name}四处游荡，什么也没发生。</span>`); // 日志
  }
}

const REST_DURATION = 4000; // 打坐恢复总时长（毫秒）

function updateRestUI(k){ // 更新打坐恢复进度条与文字（k: 0~1）
  const fill = $("rest-fill"); // 进度条填充
  const txt = $("rest-text"); // 进度文字
  const pct = Math.round(k * 100); // 百分比
  if(fill) fill.style.width = pct + "%"; // 更新进度条宽度
  if(txt) txt.textContent = k >= 1 ? "运功完毕，状态已回满！" : `正在运功疗伤…… ${pct}%`; // 更新文字
}

function cancelRest(){ // 取消打坐恢复（进入战斗/离开主界面时调用）
  if(_restTimer){ clearInterval(_restTimer); _restTimer = null; } // 停止定时器
  _restState = null; // 清空恢复状态
  const panel = $("rest-panel"); // 恢复面板
  if(panel) panel.style.display = "none"; // 隐藏面板
  updateRestUI(0); // 重置进度条
}

function rest(){ // 打坐休息：显示进度条，随时间慢慢恢复全队气血法力
  const p = G.player; // 当前玩家
  if(!p || _restState) return; // 无角色或已在恢复中则忽略
  const e = effStats(p); // 当前属性上限
  const petsFull = p.pets.every(pt => pt.hp >= pt.mhp); // 宠物是否已满血
  if(p.hp >= e.hp && p.mp >= e.mp && petsFull){ // 已经满状态
    log(`<span class="c-info">你的状态已满，无需打坐。</span>`); // 提示
    return; // 结束
  }
  _restState = { t0: Date.now(), dur: REST_DURATION, hp: p.hp, mp: p.mp, pets: p.pets.map(pt => pt.hp) }; // 记录起始状态
  sfx("heal"); // 治疗音效
  log(`<span class="c-heal">你盘膝打坐，开始运功恢复……</span>`); // 日志
  const panel = $("rest-panel"); // 恢复面板
  if(panel) panel.style.display = ""; // 显示进度面板
  updateRestUI(0); // 初始化进度条
  renderMain(); // 刷新主界面（打坐按钮置灰）
  _restTimer = setInterval(() => { // 每 100ms 推进恢复进度
    if(!G.player || !_restState){ cancelRest(); return; } // 状态丢失则清理
    const k = Math.min(1, (Date.now() - _restState.t0) / _restState.dur); // 进度 0~1
    const pp = G.player; // 当前玩家
    const st = _restState; // 起始状态
    pp.hp = Math.round(st.hp + (e.hp - st.hp) * k); // 气血按进度线性恢复
    pp.mp = Math.round(st.mp + (e.mp - st.mp) * k); // 法力按进度线性恢复
    pp.pets.forEach((pt, i) => { if(i < st.pets.length) pt.hp = Math.round(st.pets[i] + (pt.mhp - st.pets[i]) * k); }); // 宠物气血按进度恢复
    updateRestUI(k); // 更新进度条
    renderMain(); // 刷新主界面数值
    if(k >= 1){ // 恢复完成
      clearInterval(_restTimer); _restTimer = null; // 停止定时器
      _restState = null; // 结束恢复状态
      updateRestUI(1); // 进度条停在 100%
      autosave(); // 自动存档
      log(`<span class="c-heal">打坐完毕，全队气血与法力恢复满了。</span>`); // 日志
      renderMain(); // 刷新主界面
      setTimeout(() => { // 1 秒后隐藏进度面板
        if(!_restState){ const pn = $("rest-panel"); if(pn) pn.style.display = "none"; updateRestUI(0); } // 仅在没有新恢复时隐藏
      }, 1000);
    }
  }, 100);
}
