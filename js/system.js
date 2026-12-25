/* ============================ 设置 ============================ */ // 设置项、名人堂、离线收益、快捷键、存档管理

let SETTINGS = { autosell:false }; // 设置对象（自动出售普通装备默认关）
try{ SETTINGS = Object.assign({autosell:false}, JSON.parse(localStorage.getItem("xywd_settings")||"{}")); }catch(e){} // 读取本地设置并合并默认值
function saveSettings(){ try{ localStorage.setItem("xywd_settings", JSON.stringify(SETTINGS)); }catch(e){} } // 保存设置到本地

function renderSettings(){ // 渲染设置界面
  const rows = [ // 设置项列表
    { label:"音效", desc:"战斗与操作音效", val:!_muted, toggle:"toggleMute();renderSettings();" }, // 音效开关
    { label:"自动战斗", desc:"进入战斗后自动出手", val:AUTO_BATTLE, toggle:"toggleAuto();renderSettings();" }, // 自动战斗开关
    { label:`战斗速度：${BATTLE_SPEED}x`, desc:"自动战斗的出手节奏（1/2/4 倍循环）", val:true, toggle:"cycleSpeed();renderSettings();" }, // 战斗速度切换
    { label:"自动出售普通装备", desc:"打怪掉落的无词条普通装备直接折算金币", val:SETTINGS.autosell, toggle:"toggleAutosell();renderSettings();" }, // 自动出售开关
  ];
  // 生成设置行
  $("settings-content").innerHTML = rows.map(r=>`
    <div class="item-row">
      <span><b>${r.label}</b><div class="muted">${r.desc}</div></span>
      <span><button class="btn small ${r.val?"gold":""}" onclick="${r.toggle}">${r.val?"开":"关"}</button></span>
    </div>`).join("") +
    `<div class="muted" style="margin-top:10px;">快捷键：战斗中 [1]攻击 [2]技能 [3]道具 [4]防御 [5]捕捉 [F]逃跑，数字键选择技能/目标，[Esc] 取消选择或返回主界面。</div>`; // 底部快捷键说明
}
function toggleAutosell(){ // 切换自动出售普通装备
  SETTINGS.autosell = !SETTINGS.autosell; // 翻转开关
  saveSettings(); // 保存设置
  sfx("click"); // 点击音效
}

/* ============================ 名人堂 ============================ */ // 本地排行榜

function hofLoad(){ try{ return JSON.parse(localStorage.getItem("xywd_hof")||"[]"); }catch(e){ return []; } } // 读取名人堂列表
function hofSave(list){ try{ localStorage.setItem("xywd_hof", JSON.stringify(list)); }catch(e){} } // 保存名人堂列表
function hofEntry(){ // 获取/创建当前玩家的名人堂条目
  const p = G.player; if(!p) return null; // 无角色返回 null
  const list = hofLoad(); // 读取列表
  let e = list.find(x=>x.name===p.name); // 按名字查找
  if(!e){ e = { name:p.name, sect:p.sect, level:1, arenaBest:0, wbossKills:0, dungeonClears:0, bullKings:0, ascCount:0 }; list.push(e); } // 没有则新建条目
  e.sect = p.sect; // 同步门派
  e.level = Math.max(e.level||1, p.level||1); // 记录最高等级
  e.ascCount = Math.max(e.ascCount||0, (p.asc && p.asc.count) || 0); // 记录最高飞升次数
  hofSave(list); // 写回
  return e; // 返回条目
}
function hofUpdate(patch){ // 更新当前玩家名人堂字段
  const e = hofEntry(); if(!e) return; // 确保条目存在
  const list = hofLoad(); // 读取列表
  const t = list.find(x=>x.name===e.name); // 找到条目
  Object.assign(t, patch); // 合并补丁字段
  hofSave(list); // 写回
}
function hofInc(key){ // 某项统计 +1
  const e = hofEntry(); if(!e) return; // 确保条目存在
  const list = hofLoad(); // 读取列表
  const t = list.find(x=>x.name===e.name); // 找到条目
  t[key] = (t[key]||0) + 1; // 字段 +1
  hofSave(list); // 写回
}
function renderHof(){ // 渲染名人堂排行榜
  const list = hofLoad().slice().sort((a,b)=> (b.level-a.level) || (b.arenaBest-a.arenaBest) || (b.wbossKills-a.wbossKills)); // 按等级/竞技场/世界Boss 排序
  if(!list.length){ $("hof-content").innerHTML = `<div class="muted">暂无记录，去创造传奇吧。</div>`; return; } // 空列表提示
  // 生成排行榜表格
  $("hof-content").innerHTML = `<table class="tbl">
    <tr><th>#</th><th>角色</th><th>门派</th><th>等级</th><th>飞升</th><th>竞技场最佳</th><th>击杀牛魔王</th><th>世界Boss击杀</th><th>秘境通关</th></tr>` +
    list.map((e,i)=>`<tr>
      <td>${i+1}</td><td style="color:var(--gold2);">${e.name}</td><td>${SECTS[e.sect]?SECTS[e.sect].name:"?"}</td>
      <td>${e.level||1}</td><td>${e.ascCount||0}</td><td>${e.arenaBest||0} 连胜</td><td>${e.bullKings||0}</td><td>${e.wbossKills||0}</td><td>${e.dungeonClears||0}</td>
    </tr>`).join("") + `</table>`;
}

/* ============================ 离线挂机收益 ============================ */ // 离线期间的修炼收益结算

function offlineReward(){ // 结算离线挂机收益
  const p = G.player; // 当前玩家
  if(!p || !p.lastSeen) return; // 无角色或无记录返回
  const mins = Math.floor((Date.now() - p.lastSeen)/60000); // 离线分钟数
  p.lastSeen = Date.now(); // 刷新最后在线时间
  if(mins < 5) return; // 不足 5 分钟不结算
  const cap = Math.min(mins, 480); // 上限 8 小时
  const z = ZONES.find(x=>x.id===p.pos && !x.boss) || ZONES[0]; // 以当前非 Boss 地图为挂机场景
  const battles = Math.floor(cap/2); // 每 2 分钟折算一场战斗
  const avgExp = z.monsters.reduce((s,m)=>s+(m.exp||10),0) / z.monsters.length; // 该图怪物平均经验
  const avgGold = z.monsters.reduce((s,m)=>s+(m.gold||5),0) / z.monsters.length; // 该图怪物平均金币
  const exp = Math.round(avgExp*battles*0.5), gold = Math.round(avgGold*battles*0.5); // 按 50% 效率折算
  p.exp += exp; p.gold += gold; // 发放收益
  log(`<span class="c-gold">离线挂机 ${cap} 分钟（收益上限 8 小时）：在${z.name}修炼，获得 ${exp} 经验、${gold} 金币。</span>`); // 日志
  gainLevel(); // 检查升级
  hofUpdate({}); // 更新名人堂
}

/* ============================ 快捷键 ============================ */ // 全局键盘监听

document.addEventListener("keydown", (ev)=>{ // 键盘按下事件
  if(ev.target && (ev.target.tagName==="INPUT" || ev.target.tagName==="TEXTAREA")) return; // 输入框内不拦截
  const inBattle = $("screen-battle").classList.contains("active"); // 是否在战斗界面
  if(inBattle && B && !B.ended && !AUTO_BATTLE){ // 战斗手动操作时
    const btns = $("battle-targets").querySelectorAll("button"); // 目标选择按钮
    if(btns.length && /^[1-9]$/.test(ev.key)){ // 正在选目标且按了数字键
      const i = +ev.key - 1; // 索引
      if(btns[i]) btns[i].click(); // 点击对应目标按钮
      ev.preventDefault(); // 阻止默认行为
      return; // 结束
    }
    switch(ev.key){ // 战斗指令快捷键
      case "1": setAction("attack"); ev.preventDefault(); break; // 1 普通攻击
      case "2": openSkills(); ev.preventDefault(); break; // 2 技能
      case "3": openItems(); ev.preventDefault(); break; // 3 道具
      case "4": setAction("defend"); ev.preventDefault(); break; // 4 防御
      case "5": setAction("capture"); ev.preventDefault(); break; // 5 捕捉
      case "f": case "F": setAction("flee"); ev.preventDefault(); break; // F 逃跑
      case "Escape": B.pending = null; $("battle-targets").innerHTML = ""; ev.preventDefault(); break; // Esc 取消选择
    }
    return; // 结束
  }
  if(ev.key === "Escape"){ // 非战斗按 Esc 返回主界面
    const active = document.querySelector(".screen.active"); // 当前激活界面
    if(active && !["screen-main","screen-title","screen-battle"].includes(active.id)){ // 非主界面/标题/战斗
      showScreen("main"); renderMain(); // 返回主界面
    }
  }
});

/* ============================ 存档 ============================ */ // 多槽位存档、备份、导入导出

const SAVE_VER = 2; // 存档格式版本
const SAVE_SLOTS = 3; // 存档槽位数
function slotKey(i){ return "xywd_save_" + i; } // 槽位对应的 localStorage 键名
function wrapSave(data){ return { ver: SAVE_VER, time: new Date().toISOString(), data }; } // 包装存档（版本/时间/数据）
function parseSave(s){ // 解析存档字符串
  try{
    const o = JSON.parse(s); // 解析 JSON
    if(o && typeof o === "object" && o.data) return o;      // 新格式（含版本/时间）
    if(o && typeof o === "object") return { ver:1, time:null, data:o }; // 旧格式（裸角色数据）
  }catch(e){}
  return null; // 解析失败返回 null
}
function readSlot(i){ // 读取指定槽位存档
  let s = null; // 原始字符串
  try{ s = localStorage.getItem(slotKey(i)); }catch(e){} // 读取槽位
  if(!s && i === 1){ try{ s = localStorage.getItem("xywd_save"); }catch(e){} } // 兼容旧档
  if(!s) return null; // 无存档返回 null
  const o = parseSave(s); // 解析
  return (o && o.data) ? o : null; // 有效则返回
}
function saveToSlot(i, silent){ // 保存到指定槽位
  if(!G.player){ log(`<span class="c-info">尚未开始游戏。</span>`); return; } // 无角色提示
  try{
    G.player.lastSeen = Date.now(); // 记录保存时间
    const prev = localStorage.getItem(slotKey(i)); // 旧存档
    if(prev){ try{ localStorage.setItem(slotKey(i)+"_bak", prev); }catch(e){} } // 自动备份旧档
    localStorage.setItem(slotKey(i), JSON.stringify(wrapSave(G.player))); // 写入新档
    if(!silent) log(`<span class="c-sys">已存入槽位 ${i}。</span>`); // 非静默时提示
  }catch(e){ log(`<span class="c-info">存档失败：${e.message}</span>`); } // 失败提示
}
function loadSlot(i){ // 读取指定槽位并进入游戏
  try{
    const o = readSlot(i); // 读取存档
    if(!o){ log(`<span class="c-info">槽位 ${i} 没有存档。</span>`); return; } // 无存档提示
    G.player = migrate(o.data); // 迁移并恢复角色
    offlineReward(); // 结算离线收益
    sfx("win"); // 胜利音效
    log(`<span class="c-sys">读档成功（槽位 ${i}），欢迎回来，${G.player.name}。</span>`); // 日志
    showScreen("main"); renderMain(); // 进入主界面
  }catch(e){ log(`<span class="c-info">读档失败：${e.message}</span>`); } // 失败提示
}
function restoreSlot(i){ // 用备份覆盖当前存档
  let bak = null; // 备份字符串
  try{ bak = localStorage.getItem(slotKey(i)+"_bak"); }catch(e){} // 读取备份
  if(!bak){ log(`<span class="c-info">槽位 ${i} 没有备份。</span>`); sfx("error"); return; } // 无备份提示
  if(!confirm(`用备份覆盖槽位 ${i} 的当前存档？`)) return; // 二次确认
  try{
    localStorage.setItem(slotKey(i), bak); // 写回备份
    sfx("win"); // 胜利音效
    log(`<span class="c-sys">已恢复槽位 ${i} 的备份存档。</span>`); // 日志
    renderSaveMenu(); // 刷新存档界面
  }catch(e){ log(`<span class="c-info">恢复失败：${e.message}</span>`); } // 失败提示
}
function hasBackup(i){ // 某槽位是否有备份
  try{ return !!localStorage.getItem(slotKey(i)+"_bak"); }catch(e){ return false; } // 判断备份键是否存在
}
function deleteSlot(i){ // 删除某槽位存档
  if(!confirm(`确定删除槽位 ${i} 的存档吗？`)) return; // 二次确认
  try{ localStorage.removeItem(slotKey(i)); }catch(e){} // 删除
  renderSaveMenu(); // 刷新存档界面
}
function exportSlot(i){ // 导出槽位存档为 JSON 文件
  const o = readSlot(i); // 读取存档
  if(!o){ log(`<span class="c-info">槽位 ${i} 没有存档可导出。</span>`); return; } // 无存档提示
  const blob = new Blob([JSON.stringify(o, null, 2)], { type:"application/json" }); // 构造 JSON 文件
  const a = document.createElement("a"); // 临时下载链接
  a.href = URL.createObjectURL(blob); // 对象 URL
  a.download = `xywd_save_${i}.json`; // 下载文件名
  a.click(); // 触发下载
  URL.revokeObjectURL(a.href); // 释放 URL
}
function importSlot(i){ // 导入 JSON 存档到指定槽位
  const s = prompt(`粘贴导出的存档 JSON（将覆盖槽位 ${i}）：`); // 弹窗粘贴 JSON
  if(!s) return; // 取消返回
  const o = parseSave(s); // 解析
  if(!o || !o.data || !o.data.name){ alert("存档格式无效。"); return; } // 格式校验
  try{
    localStorage.setItem(slotKey(i), JSON.stringify(wrapSave(migrate(o.data)))); // 迁移后写入
    log(`<span class="c-sys">已导入到槽位 ${i}（${o.data.name}，Lv.${o.data.level}）。</span>`); // 日志
    renderSaveMenu(); // 刷新存档界面
  }catch(e){ alert("导入失败：" + e.message); } // 失败提示
}

// 兼容旧调用 // 旧接口转发到 1 号槽
function saveGame(){ saveToSlot(1); } // 存档到 1 号槽
function loadGame(){ loadSlot(1); } // 从 1 号槽读档

// 静默自动存档：在关键状态变更点调用，避免仅依赖 60s 定时器导致杀进程丢进度 // 即时自动存档
function autosave(){ // 静默保存当前进度到 1 号槽
  if(!G.player) return; // 无角色返回
  try{
    G.player.lastSeen = Date.now(); // 记录时间
    localStorage.setItem(slotKey(1), JSON.stringify(wrapSave(G.player))); // 写入
  }catch(e){} // 失败忽略
}

function openSaveMenu(){ // 打开存档管理界面
  sfx("click"); // 点击音效
  renderSaveMenu(); // 渲染列表
  showScreen("save"); // 切换界面
}
function renderSaveMenu(){ // 渲染存档管理界面
  const box = $("save-content"); // 容器
  const rows = []; // 行数组
  for(let i=1;i<=SAVE_SLOTS;i++){ // 遍历所有槽位
    const o = readSlot(i); // 读取该槽位
    const info = o // 槽位信息
      ? `<b style="color:var(--gold2);">${o.data.name}</b> · ${SECTS[o.data.sect] ? SECTS[o.data.sect].name : "?"} · Lv.${o.data.level}` + // 有存档：角色/门派/等级
        (o.time ? ` <span class="muted">（${new Date(o.time).toLocaleString()}）</span>` : ` <span class="muted">（旧版存档）</span>`) // 时间或旧版标记
      : `<span class="muted">空槽位</span>`; // 空槽位
    // 单槽位行
    rows.push(`<div class="item-row">
      <span>槽位 ${i}：${info}</span>
      <span>
        ${G.player ? `<button class="btn small primary" onclick="saveToSlot(${i});renderSaveMenu();">存入</button>` : ""}
        ${o ? `<button class="btn small" onclick="loadSlot(${i})">读取</button>
               <button class="btn small" onclick="exportSlot(${i})">导出</button>
               <button class="btn small danger" onclick="deleteSlot(${i})">删除</button>` : ""}
        ${hasBackup(i) ? `<button class="btn small" onclick="restoreSlot(${i})">恢复备份</button>` : ""}
        <button class="btn small" onclick="importSlot(${i})">导入</button>
      </span>
    </div>`);
  }
  box.innerHTML = rows.join(""); // 写入容器
}

function resetGame(){ // 清空所有存档并回到标题界面
  if(confirm("确定要重新开始吗？所有存档位都会被清除。")){ // 二次确认
    for(let i=1;i<=SAVE_SLOTS;i++) localStorage.removeItem(slotKey(i)); // 清除所有槽位
    localStorage.removeItem("xywd_save"); // 清除旧版存档
    G.player = null; // 清空当前角色
    showScreen("title"); // 回到标题界面
    renderSectList(); // 刷新门派列表
  }
}
