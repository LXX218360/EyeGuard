// 免费版功能桥：以最小实现替代原商业化模块，保证“全功能免费、零联网、无授权”。
// 本文件只提供界面与旧代码所需的同名函数，不包含任何计费、服务器查询或授权逻辑。

var API_BASE_URL = null;      // 免费版没有任何后端地址
var _proVerified = true;      // 旧代码的“已校验”标记，免费版恒为真

function isPro() { return true; }

function updateProUI() {
  var sb = document.getElementById('pro-upgrade-sidebar');
  if (sb) {
    sb.classList.add('pro-activated');
    var t = sb.querySelector('.pro-upgrade-text');
    if (t) t.textContent = '全功能免费';
    sb.style.cursor = 'default';
    sb.onclick = null;
  }
}

function unlockProPages() {}
function lockProPages() {}
function startFreeTimer() {}
function stopFreeTimer() {}
function updateFreeTimerDisplay() {}
function checkProOnServer() { return Promise.resolve(true); }
function generateDeviceFingerprint() { return 'free'; }
function showProModal() {}
function hideProModal() {}
function onProBadgeClick() {}
function saveUserApiUrl() {}
function activatePro() {}
function renderProModalActivated() {}
function updateStepIndicator() {}
function showStep() {}
function queryServerFreeUsage() { return Promise.resolve(0); }
function reportServerFreeUsage() {}
function safeApiFetch() { return Promise.resolve({}); }

// 统一按 UTC+8 取“今天”，与原实现保持一致，供本地数据按日归档使用
function _getTodayStrUTC8() {
  var now = new Date();
  var utc8 = new Date(now.getTime() + 8 * 3600 * 1000);
  return utc8.getUTCFullYear() + '-' + (utc8.getUTCMonth() + 1) + '-' + utc8.getUTCDate();
}
