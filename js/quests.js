/* ============================ 任务 ============================ */ // 任务系统与每日签到

function questState(q){ // 取某任务在玩家身上的进度状态
  const p = G.player; // 当前玩家
  return p.quests[q.id] || {cur:0, claimed:false}; // 未记录则默认进度 0、未领取
}

function claimableQuests(){ // 找出所有可领取奖励的任务
  return QUESTS.filter(q=>{ const st = questState(q); return !st.claimed && st.cur >= q.need; }); // 未领且进度达标
}
function claimAllQuests(){ // 一键领取全部可领任务
  const list = claimableQuests(); // 可领列表
  if(!list.length){ log(`<span class="c-info">没有可领取的任务奖励。</span>`); sfx("error"); return; } // 无可领则提示
  list.forEach(q=>claimQuest(q.id)); // 逐个领取
}

function renderQuests(){ // 渲染任务列表界面
  const p = G.player; // 当前玩家
  const box = $("quest-content"); // 内容容器
  const nClaim = claimableQuests().length; // 可领数量
  box.innerHTML = (nClaim > 0 // 有可领时显示一键领取按钮
    ? `<div style="margin-bottom:8px;"><button class="btn gold" onclick="claimAllQuests()">一键领取（${nClaim} 个任务）</button></div>` : "")
    + QUESTS.map(q=>{ // 遍历所有任务生成行
    const st = questState(q); // 该任务状态
    const done = st.cur >= q.need; // 是否达标
    const rw = []; // 奖励描述数组
    if(q.reward.exp) rw.push(`${q.reward.exp} 经验`); // 经验奖励
    if(q.reward.gold) rw.push(`${q.reward.gold} 金币`); // 金币奖励
    if(q.reward.item) rw.push(ITEMS[q.reward.item].name); // 物品奖励
    let action; // 行尾操作区
    if(st.claimed) action = `<span class="quest-done">已完成</span>`; // 已领取
    else if(done) action = `<button class="btn small gold" onclick="claimQuest('${q.id}')">领取奖励</button>`; // 可领取
    else action = `<span class="muted">${st.cur}/${q.need}</span>`; // 进度显示
    return `<div class="quest-row">
      <div class="qname">${q.name}</div>
      <div class="qprog">${q.desc}（${q.target}）</div>
      <div class="qprog">奖励：${rw.join("、")}</div>
      <div style="margin-top:4px;">${action}</div>
    </div>`;
  }).join("");
}

function claimQuest(id){ // 领取指定任务奖励
  const p = G.player; // 当前玩家
  const q = QUESTS.find(x=>x.id===id); // 任务定义
  const st = p.quests[id] || (p.quests[id] = {cur:0, claimed:false}); // 取或初始化状态
  if(st.claimed || st.cur < q.need) return; // 已领或未达标返回
  st.claimed = true; // 标记已领取
  if(q.reward.exp){ p.exp += q.reward.exp; } // 发经验
  if(q.reward.gold){ p.gold += q.reward.gold; } // 发金币
  if(q.reward.item){ addItem(q.reward.item, 1); } // 发物品
  sfx("level"); // 升级音效
  log(`<span class="c-gold">完成任务「${q.name}」！获得奖励。</span>`); // 日志
  gainLevel(); // 检查是否升级
  renderQuests(); // 刷新任务界面
  renderMain(); // 刷新主界面
}

/* ============================ 每日签到 ============================ */ // 7 天循环签到奖励

function todayStr(offsetDays){ // 返回 YYYY-MM-DD 格式日期（可偏移天数）
  const d = new Date(Date.now() + (offsetDays||0)*86400000); // 当前时间加偏移毫秒
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0"); // 格式化补零
}
function signAvailable(){ // 今天是否还能签到
  const p = G.player; // 当前玩家
  return p && p.sign && p.sign.last !== todayStr(); // 上次签到日期不是今天则可签
}
function signRewardText(r){ // 生成签到奖励的可读文本
  let t = `${r.gold}金币`; // 金币部分
  if(r.item === "random_book") t += "＋随机兽诀"; // 随机兽诀特殊显示
  else if(r.item) t += `＋${ITEMS[r.item].name}${r.qty>1 ? "×"+r.qty : ""}`; // 普通物品及数量
  return t; // 返回文本
}
function renderSign(){ // 渲染签到界面
  const p = G.player; // 当前玩家
  const box = $("sign-content"); // 容器
  const today = todayStr(); // 今天日期字符串
  const signed = p.sign.last === today; // 今天是否已签
  const consec = (p.sign.last === today || p.sign.last === todayStr(-1)); // 是否连续签到中
  const claimed = signed ? ((p.sign.streak-1)%7)+1 : (consec ? p.sign.streak%7 : 0); // 已领取到第几天
  const nextDay = signed ? null : ((consec ? p.sign.streak : 0)%7)+1; // 今日可签对应第几天
  let html = `<div class="row">`; // 7 天卡片行开始
  for(let i=1;i<=7;i++){ // 生成 7 天卡片
    const r = SIGN_REWARDS[i-1]; // 该天奖励
    const st = i<=claimed ? "已领取" : (i===nextDay ? "今日可签" : "未达成"); // 状态文案
    const border = i===nextDay ? "border-color:var(--gold2);" : (i<=claimed ? "border-color:#4a7a4a;" : ""); // 边框颜色
    html += `<div class="col panel" style="margin:0;text-align:center;${border}">
      <div style="font-weight:bold;">第 ${i} 天</div>
      <div class="muted" style="margin:6px 0;">${signRewardText(r)}</div>
      <div style="color:${i<=claimed ? "#7ac27a" : (i===nextDay ? "var(--gold2)" : "#666")};">${st}</div>
    </div>`;
  }
  html += `</div>`; // 关闭行
  html += `<div style="margin-top:12px;" class="muted">连续签到：<b style="color:var(--gold2)">${p.sign.streak}</b> 天</div>`; // 连续天数
  html += `<div style="margin-top:10px;">` + (signed // 底部按钮区
    ? `<span class="quest-done">今日已签到，明天再来吧</span>` // 已签到提示
    : `<button class="btn gold" onclick="doSign()">签到（第 ${nextDay} 天）</button>`) + `</div>`; // 签到按钮
  box.innerHTML = html; // 写入界面
}
function doSign(){ // 执行签到
  const p = G.player; // 当前玩家
  if(!signAvailable()){ sfx("error"); return; } // 今日已签则返回
  p.sign.streak = (p.sign.last === todayStr(-1)) ? p.sign.streak + 1 : 1; // 昨天签过则连续 +1，否则重置为 1
  p.sign.last = todayStr(); // 记录今天日期
  const day = ((p.sign.streak-1)%7)+1; // 本次对应第几天（7 天循环）
  const r = SIGN_REWARDS[day-1]; // 该天奖励
  p.gold += r.gold; // 发金币
  let extra = ""; // 额外物品描述
  if(r.item === "random_book"){ // 随机兽诀
    const id = pick(Object.keys(BOOK_GAO)); // 随机抽一本兽诀
    addItem(id, 1); // 加入背包
    extra = `、${ITEMS[id].name}`; // 记录物品名
  } else if(r.item){ // 固定物品
    addItem(r.item, r.qty||1); // 加入背包
    extra = `、${ITEMS[r.item].name}${(r.qty||1)>1 ? "×"+r.qty : ""}`; // 记录物品与数量
  }
  sfx("level"); // 升级音效
  log(`<span class="c-gold">签到成功（第 ${day} 天），获得 ${r.gold} 金币${extra}！连续签到 ${p.sign.streak} 天。</span>`); // 日志
  autosave(); // 自动存档
  renderSign(); // 刷新签到界面
  renderMain(); // 刷新主界面
}
