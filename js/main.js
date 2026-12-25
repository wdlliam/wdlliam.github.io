/* ============================ 启动 ============================ */ // 游戏入口文件：页面加载后执行初始化流程

renderMuteBtn(); // 渲染右上角音效开关按钮文字
renderSectList(); // 渲染开局门派选择列表

// 有存档则自动恢复（槽位 1，兼容旧档） // 自动读档逻辑
try{ // 防止存档损坏导致启动崩溃
  const o = readSlot(1); // 读取 1 号存档槽
  if(o){ G.player = migrate(o.data); } // 有存档则做版本迁移后恢复玩家对象
}catch(e){} // 读档异常静默忽略

if(G.player){ offlineReward(); } // 若恢复成功，结算离线期间的挂机收益

if(G.player){ showScreen("main"); renderMain(); } // 有角色则直接进入主界面并渲染

// 定时自动存档 + 离开页面时存档（供离线收益结算） // 自动存档机制
setInterval(()=>{ if(G.player) saveToSlot(1, true); }, 60000); // 每 60 秒自动保存一次
window.addEventListener("beforeunload", ()=>{ // 关闭/刷新页面前触发
  if(G.player){ // 有角色才保存
    try{ // 防止 localStorage 写入异常
      G.player.lastSeen = Date.now(); // 记录本次在线结束时间（用于离线收益）
      localStorage.setItem(slotKey(1), JSON.stringify(wrapSave(G.player))); // 直接写入 1 号槽
    }catch(e){} // 写入失败忽略
  }
});
