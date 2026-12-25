"use strict"; // 严格模式，避免隐式全局变量

/* ============================ 音效（Web Audio 合成） ============================ */ // 所有音效均由 Web Audio 振荡器实时合成，无外部音频文件

let _ac = null; // 全局 AudioContext 实例（懒加载）
let _muted = false; // 静音标志
try{ _muted = localStorage.getItem("xywd_mute") === "1"; }catch(e){} // 从本地存储读取上次的静音设置

function ac(){ // 获取/创建 AudioContext
  if(!_ac){ const C = window.AudioContext || window.webkitAudioContext; if(C) _ac = new C(); } // 首次调用时创建（兼容旧浏览器）
  if(_ac && _ac.state === "suspended") _ac.resume(); // 若被浏览器挂起则恢复（需用户交互后）
  return _ac; // 返回上下文（无音频环境可能为 null）
}
function tone(freq, dur, type, vol, delay){ // 播放单个合成音：频率/时长/波形/音量/延迟
  if(_muted) return; // 静音时不播放
  const ctx = ac(); if(!ctx) return; // 无音频上下文则返回
  const t0 = ctx.currentTime + (delay||0); // 计算实际开始时间
  const o = ctx.createOscillator(); // 创建振荡器（发声源）
  const g = ctx.createGain(); // 创建增益节点（音量包络）
  o.type = type || "square"; // 波形类型，默认方波
  o.frequency.setValueAtTime(freq, t0); // 设置频率
  g.gain.setValueAtTime(0.0001, t0); // 起始音量接近 0（避免爆音）
  g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.01); // 10ms 内快速升到峰值
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); // 在时长内指数衰减到 0
  o.connect(g); g.connect(ctx.destination); // 串联：振荡器 → 增益 → 扬声器
  o.start(t0); o.stop(t0 + dur + 0.02); // 开始播放并在结束后停止
}
function sfx(kind){ // 按名称播放预设音效
  if(_muted) return; // 静音不播放
  try{ // 防止音频异常影响游戏
    switch(kind){ // 不同事件对应不同音色组合
      case "hit":     tone(220,0.12,"square",0.09); tone(160,0.1,"square",0.06,0.05); break; // 受击：两声低沉方波
      case "skill":   tone(520,0.1,"sawtooth",0.07); tone(700,0.12,"sawtooth",0.07,0.06); break; // 技能：锯齿波上扬
      case "heal":    tone(520,0.12,"sine",0.08); tone(660,0.16,"sine",0.08,0.09); break; // 治疗：柔和正弦波
      case "gold":    tone(880,0.08,"triangle",0.08); tone(1180,0.1,"triangle",0.08,0.06); break; // 获得金币：清脆三角波
      case "capture": tone(660,0.09,"triangle",0.08); tone(880,0.09,"triangle",0.08,0.08); tone(1100,0.12,"triangle",0.08,0.16); break; // 捕捉：三连音
      case "level":   tone(523,0.1,"triangle",0.08); tone(659,0.1,"triangle",0.08,0.1); tone(784,0.18,"triangle",0.09,0.2); break; // 升级：Do-Mi-Sol
      case "win":     tone(523,0.12,"triangle",0.09); tone(659,0.12,"triangle",0.09,0.12); tone(784,0.12,"triangle",0.09,0.24); tone(1046,0.22,"triangle",0.1,0.36); break; // 胜利：四连上行音阶
      case "lose":    tone(300,0.2,"sawtooth",0.08); tone(220,0.3,"sawtooth",0.08,0.18); break; // 失败：下行锯齿波
      case "error":   tone(140,0.18,"square",0.08); break; // 错误：低沉短音
      case "buy":     tone(760,0.07,"triangle",0.07); tone(1000,0.09,"triangle",0.07,0.06); break; // 购买：两连清脆音
      case "forge":   tone(330,0.08,"square",0.07); tone(520,0.12,"square",0.08,0.08); break; // 锻造：金属感两声
      case "click":   tone(600,0.05,"square",0.05); break; // 点击：极短提示音
    }
  }catch(e){} // 异常忽略
}
function toggleMute(){ // 切换静音状态
  _muted = !_muted; // 翻转标志
  try{ localStorage.setItem("xywd_mute", _muted ? "1" : "0"); }catch(e){} // 持久化到本地
  renderMuteBtn(); // 刷新按钮文字
  if(!_muted) sfx("click"); // 取消静音时给一声反馈
}
function renderMuteBtn(){ // 更新音效按钮显示
  const b = document.getElementById("mute-btn"); // 取按钮元素
  if(b) b.textContent = "音效：" + (_muted ? "关" : "开"); // 显示开/关
}
