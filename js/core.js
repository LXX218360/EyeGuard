// 底层状态、本地库和通用弹窗


  // 说明：早期版本含“禁用右键/屏蔽快捷键/检测开发者工具即锁页”的逻辑，
  // 参赛版移除。原因：评审与无障碍工具可能触发误判，且与“用户可控”的产品原则冲突。

  // 设备类型判断
  const IS_MOBILE = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  const IS_TABLET = /iPad|Android(?!.*Mobile)/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // 双击打开时浏览器不记通知授权，自动请求会每次进页都弹窗
  const NOTIF_AUTO_OK = location.protocol !== 'file:';
  function notifAskedBefore() {
    try { return localStorage.getItem('eye_notif_asked') === '1'; } catch(e) { return false; }
  }
  function markNotifAsked() {
    try { localStorage.setItem('eye_notif_asked', '1'); } catch(e) {}
  }
  // 常量
  const CONSTANTS = {
    DEFAULT_AVATAR_GRADIENT: 'linear-gradient(135deg,#c8874d,#5a8f6a)',
    DEVTOOLS_BG: '#0a0e17',
    DEVTOOLS_TEXT: '#fff',
    PRIMARY: '#c8874d',
    SECONDARY: '#5a8f6a',
    INFO: '#6a9ec8',
    SUCCESS: '#5a8f6a',
    WARNING: '#c8c464',
    DANGER: '#c86464',
    DIST_GOOD_08: 'rgba(106,155,106,0.8)',
    DIST_GOOD_09: 'rgba(106,155,106,0.9)',
    DIST_GOOD_07: 'rgba(106,155,106,0.7)',
    DIST_GOOD_085: 'rgba(106,155,106,0.85)',
    DIST_WARN_08: 'rgba(196,148,60,0.8)',
    DIST_WARN_09: 'rgba(196,148,60,0.9)',
    DIST_WARN_07: 'rgba(196,148,60,0.7)',
    DIST_WARN_085: 'rgba(196,148,60,0.85)',
    DIST_BAD_08: 'rgba(196,78,78,0.8)',
    DIST_BAD_07: 'rgba(196,78,78,0.7)',
    DIST_BAD_085: 'rgba(196,78,78,0.85)',
    CHART_COLORS: ['#c8874d', '#5a8f6a', '#6a9ec8', '#c89a6a', '#8a6ac8', '#6ac8a8', '#c86a7a'],
    ERROR: '#e74c3c',
    WECHAT_GREEN: '#07c160',
    ALIPAY_BLUE: '#1677ff',
    GOLD: '#ffd700',
    MUTED_TEXT: '#8a8578',
    AXIS_LINE: '#d8d3c9',
    SPLIT_LINE: '#ece8e0',
    TOOLTIP_BG: 'rgba(28,37,56,0.92)',
    TOOLTIP_BORDER: '#334155',
    TOOLTIP_TEXT: '#f1f5f9',
    HINT_BG: 'rgba(200,135,77,0.1)',
    HINT_BORDER: 'rgba(200,135,77,0.3)',
    CANVAS_GREEN_05: 'rgba(16,185,129,0.5)',
    CANVAS_GREEN_07: 'rgba(16,185,129,0.7)',
    CANVAS_GREEN_03: 'rgba(106,155,106,0.3)',
    BUTTON_WARN_BG: 'rgba(196,148,60,0.8)',
    BUTTON_SUCCESS_BG: 'rgba(90,143,106,0.8)',
    BUTTON_GOOD_BG: 'rgba(106,155,106,0.8)',
    BUTTON_MUTED_BG: 'rgba(140,130,115,0.6)',
  };


  (function() {
    const body = document.body;
    if (IS_MOBILE) body.classList.add('device-mobile');
    if (IS_TABLET) body.classList.add('device-tablet');
    if (!IS_MOBILE && !IS_TABLET) body.classList.add('device-desktop');
  })();

  // 「横屏模式」强制开关（手机/平板生效）：有些浏览器（iOS、App 内嵌浏览器）不会随手机旋转，打开后把整个界面旋转 90° 呈横屏
  var landscapeModeForced = false;

  // 横竖屏检测 + 横屏模式：resize / orientationchange / screen.orientation / matchMedia 多路监听，内嵌浏览器里也能及时响应
  function updateOrientation() {
    const body = document.body;
    const w = window.innerWidth || document.documentElement.clientWidth || 0;
    const h = window.innerHeight || document.documentElement.clientHeight || 0;
    const mobile = IS_MOBILE || IS_TABLET;
    const physical = w > h && mobile;                 // 设备自然横屏
    const forced = landscapeModeForced && mobile;     // 打开了「横屏模式」
    const pseudo = forced && !physical;               // 竖屏视口下强制横屏 → 界面旋转 90°
    const isLand = physical || forced;
    if (isLand) {
      body.classList.add('landscape');
      body.classList.remove('portrait');
    } else {
      body.classList.remove('landscape');
      body.classList.add('portrait');
    }
    body.classList.toggle('pseudo-rot', pseudo);
    document.documentElement.classList.toggle('pseudo-rot', pseudo);
    if (pseudo) {
      // 旋转后的舞台宽高取真实可视尺寸（兼容地址栏伸缩导致 100vh 变化）
      document.documentElement.style.setProperty('--pl-w', h + 'px');
      document.documentElement.style.setProperty('--pl-h', w + 'px');
    } else {
      document.documentElement.style.removeProperty('--pl-w');
      document.documentElement.style.removeProperty('--pl-h');
    }
    const st = document.getElementById('landscape-status');
    if (st) {
      if (!mobile) st.textContent = '当前：桌面布局（无需横屏适配）';
      else if (pseudo) st.textContent = '当前：横屏模式已开启（界面已旋转 90°，横持设备查看）';
      else if (physical) st.textContent = '当前：已进入横屏布局';
      else st.textContent = '当前：竖屏布局（横持设备自动切换，或点顶部「横屏」按钮）';
    }
    const btn = document.getElementById('btn-landscape-mode');
    if (btn) {
      btn.classList.toggle('active', forced);
      btn.innerHTML = forced ? '&#x1F504; 竖屏' : '&#x1F504; 横屏';
    }
    const sw = document.getElementById('setting-landscape-toggle');
    if (sw) sw.classList.toggle('active', forced);
  }

  window.addEventListener('resize', updateOrientation);
  window.addEventListener('orientationchange', function() {
    updateOrientation();
    setTimeout(updateOrientation, 120);
    setTimeout(updateOrientation, 400);
  });
  if (window.screen && screen.orientation && screen.orientation.addEventListener) {
    screen.orientation.addEventListener('change', function() {
      updateOrientation();
      setTimeout(updateOrientation, 120);
    });
  }
  if (window.matchMedia) {
    try {
      const mq = window.matchMedia('(orientation: landscape)');
      if (mq.addEventListener) mq.addEventListener('change', updateOrientation);
      else if (mq.addListener) mq.addListener(updateOrientation);
    } catch (e) {}
  }
  window.addEventListener('pageshow', updateOrientation);
  document.addEventListener('visibilitychange', function() { if (!document.hidden) updateOrientation(); });
  document.addEventListener('fullscreenchange', function() { updateOrientation(); });
  updateOrientation();

  // 横屏模式按钮：手机/平板一键切换横屏（先尝试全屏+锁定方向；浏览器不支持时把界面旋转 90° 兜底）
  function toggleLandscapeMode() {
    if (!IS_MOBILE && !IS_TABLET) {
      showAlert('横屏模式仅对手机/平板生效，电脑直接缩放浏览器窗口即可', 'info', '&#x1F504;');
      return;
    }
    landscapeModeForced = !landscapeModeForced;
    try { dbPut('settings', { key: 'landscapeMode', value: landscapeModeForced }); } catch (e) {}
    if (landscapeModeForced) {
      (async function() {
        try {
          if (window.screen && screen.orientation && typeof screen.orientation.lock === 'function') {
            const root = document.documentElement;
            if (!document.fullscreenElement && root.requestFullscreen) { try { await root.requestFullscreen(); } catch (e) {} }
            if (document.fullscreenElement) await screen.orientation.lock('landscape');
          }
        } catch (e) {}
        updateOrientation();
      })();
      showAlert('已开启横屏模式：横持设备查看，再点一次退出', 'info', '&#x1F504;');
    } else {
      try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (e) {}
      showAlert('已退出横屏模式', 'info', '&#x1F504;');
    }
    updateOrientation();
  }



  // 本地数据库
  const DB_NAME = 'EyeHealthTerminal';
  const DB_VERSION = 2;
  let db = null;



  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const database = e.target.result;
        if (!database.objectStoreNames.contains('settings')) database.createObjectStore('settings', { keyPath: 'key' });
        if (!database.objectStoreNames.contains('sessions')) database.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
        if (!database.objectStoreNames.contains('calibration')) database.createObjectStore('calibration', { keyPath: 'key' });
        if (!database.objectStoreNames.contains('used_codes')) database.createObjectStore('used_codes', { keyPath: 'key' });
      };
      req.onsuccess = (e) => { db = e.target.result; resolve(db); };
      req.onerror = (e) => reject(e.target.error);
    });
  }



  function dbPut(storeName, data) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(data);
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  }



  function dbGet(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }



  function dbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = (e) => reject(e.target.error);
    });
  }



  function dbClear(storeName) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  }


  function dbCount(storeName) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }



  // 全局状态
  const ROLE_MAP = { student:'备考学生', office:'上班族', parent:'家长', other:'其他' };
  // 手机平板用更近的视距算法，平板判断放前面，iPad 不会落到手机分支
  function deviceKind() {
    var d = appState.selectedMonitorDevice;
    if (IS_TABLET || d === 'tablet') return 'tablet';
    if (IS_MOBILE || d === 'phone') return 'phone';
    return 'desktop';
  }
  // 手机离脸近，平板次之，桌面最远：同一套场景预设按设备折算视距阈值
  var DEVICE_DIST_SCALE = { phone: 0.65, tablet: 0.80, desktop: 1.0 };
  function deviceDistanceScale() {
    return DEVICE_DIST_SCALE[deviceKind()] || 1.0;
  }

  // 按设备系数从桌面基准阈值折算出另一台设备的默认阈值（视距随设备缩放，眨眼/坐姿/时间沿用）
  function scaleThresholdsForDevice(base, kind) {
    var k = DEVICE_DIST_SCALE[kind] || 1.0;
    var out = {};
    for (var key in base) out[key] = base[key];
    out.distance = Math.max(20, Math.round(base.distance * k));
    out.distanceWarn = Math.max(out.distance + 1, Math.round(base.distanceWarn * k));
    return out;
  }

  // 阈值按设备分开存：桌面、平板、手机各一套（appState.thresholds 始终指向当前设备那一套）
  function initThresholdsByDevice() {
    var saved = (appState.thresholdsByDevice && typeof appState.thresholdsByDevice === 'object') ? appState.thresholdsByDevice : {};
    var map = {};
    // 老版本只存过一整套全局阈值，当作桌面那套；手机、平板按设备系数折出来
    map.desktop = saved.desktop || JSON.parse(JSON.stringify(appState.thresholds));
    map.tablet = saved.tablet || scaleThresholdsForDevice(map.desktop, 'tablet');
    map.phone = saved.phone || scaleThresholdsForDevice(map.desktop, 'phone');
    // 新版本加的字段老记录里没有，用桌面那套补齐
    ['tablet', 'phone'].forEach(function(k) {
      for (var key in map.desktop) if (map[k][key] === undefined) map[k][key] = map.desktop[key];
    });
    appState.thresholdsByDevice = map;
    appState.thresholds = map[deviceKind()];
  }

  // 切换监测设备后换上对应的阈值；场景预设模式下按新设备重新折算
  function applyThresholdsForDevice() {
    if (!appState.thresholdsByDevice) return;
    var k = deviceKind();
    if (!appState.thresholdsByDevice[k]) appState.thresholdsByDevice[k] = scaleThresholdsForDevice(appState.thresholdsByDevice.desktop, k);
    appState.thresholds = appState.thresholdsByDevice[k];
    dbPut('settings', { key: 'thresholds', data: appState.thresholds });
    if (appState.scene && appState.scene !== 'custom') {
      applyScenePreset(appState.scene);
    } else {
      // 自定义模式：场景条上的三个数也跟着换成当前设备的
      var t = appState.thresholds;
      var distEl = document.getElementById('scene-threshold-dist');
      var timeEl = document.getElementById('scene-threshold-time');
      var blinkEl = document.getElementById('scene-threshold-blink');
      if (distEl) distEl.textContent = t.distance + 'cm';
      if (timeEl) timeEl.textContent = t.interval + '分钟';
      if (blinkEl) blinkEl.textContent = t.blink + '次/min';
      refreshSettingsUI();
    }
  }

  // 记住当前设备这一套阈值（滑块、场景、保存按钮都走这里）
  function persistThresholds() {
    if (appState.thresholdsByDevice) appState.thresholdsByDevice[deviceKind()] = appState.thresholds;
    dbPut('settings', { key: 'thresholds', data: appState.thresholds });
    if (appState.thresholdsByDevice) dbPut('settings', { key: 'thresholdsByDevice', data: appState.thresholdsByDevice });
  }

  // 本机（手机/平板）就是当前监测设备，打开页面即视为已连接
  function autoConnectSelfDevice() {
    if (IS_TABLET) appState.connectedDevices['tablet'] = true;
    else if (IS_MOBILE) appState.connectedDevices['phone'] = true;
  }



  const SCENE_PRESETS = {
    office:  { name:'办公', dist:45, distWarn:55, time:30, blink:10, blinkWarn:15 },
    reading: { name:'阅读', dist:40, distWarn:50, time:20, blink:12, blinkWarn:17 },
    gaming:  { name:'游戏', dist:55, distWarn:65, time:25, blink:8,  blinkWarn:13 },
    video:   { name:'影视', dist:80, distWarn:90, time:40, blink:15, blinkWarn:20 },
    custom:  { name:'自定义', dist:45, distWarn:55, time:30, blink:10, blinkWarn:15 }
  };



  const DEVICE_DEFS = {
    hardware:  { name:'硬件终端',     icon:'&#x1F4F7;', desc:'外接AI摄像头模块，需要真实USB接入识别',   connType:'usb',    click:'usb' },
    laptop:   { name:'笔记本摄像头', icon:'&#x1F4BB;', desc:'电脑自带摄像头，先检测本机是否有摄像头',        connType:'camera', click:'camera' },
    phone:    { name:'手机',         icon:'&#x1F4F1;', desc:'用手机浏览器打开本页面后选择，距离与算法自动按手持模式调整', connType:'bluetooth', click:'bluetooth' },
    tablet:   { name:'平板',         icon:'&#x1F4F1;', desc:'用平板浏览器打开本页面后选择，距离与算法自动按平板模式调整', connType:'bluetooth', click:'bluetooth' },
    'usb-sensor': { name:'USB传感器', icon:'&#x1F4E1;', desc:'外接环境光/距离传感器，需要真实USB接入识别',     connType:'usb',    click:'usb' },
    'bt-le':     { name:'蓝牙BLE',   icon:'&#x1F535;', desc:'蓝牙低功耗设备，需要真实配对识别', connType:'bluetooth', click:'bluetooth' }
  };



  let appState = {
    user: { nickname:'', role:'student', avatarColor:CONSTANTS.DEFAULT_AVATAR_GRADIENT, firstTime:true, avatarImage:'' },
    devices: {},
    permissions: { camera:'prompt', bluetooth:'prompt', usb:'prompt', notification:'default', autoRequestNotification: true },
    scene: 'office',
    thresholds: { distance:40, distanceWarn:50, intervalMin:20, intervalSec:0, interval:1200, blink:10, blinkWarn:15, posture:70, postureWarn:80, ear:22, alertDuration:3 },
    thresholdsByDevice: null,
    alertSound: true,
    restReminder: true,
    alertPersistDuration: 5,
    remindGapSec: 30,   // 持续异常重复提醒间隔（秒），可在提醒设置里改
    alertDurationDistance: 5,
    alertDurationPosture: 5,
    alertDurationBlink: 5,
    alertPaused: false,
    eyeMode: false,
    calibrationData: { distance: null, posture: null, ear: null },
    connectedDevices: { hardware:false, laptop:false, phone:false, tablet:false, 'usb-sensor':false, 'bt-le':false },
    selectedMonitorDevice: null,
    cameraDeviceId: '',
    exportFolderHandle: null,
    monitorActive: false,
    pro: { activated: false, code: null, activatedAt: null, planType: null, expiresAt: null },
    freeMinutesUsedToday: 0,
    freeMinutesDate: null,
    freeDailyLimit: 40,
    theme: 'dark'
  };



  Object.keys(DEVICE_DEFS).forEach(k => { appState.devices[k] = true; });


  // 功能开关：全功能模式，不启用每日计时限制
  var FREE_MODE = true;



  // 轻提示
  let toastTimer = null;
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function showAlert(msg, type, icon) {
    const t = document.getElementById('alert-toast');
    document.getElementById('alert-toast-msg').textContent = msg;
    document.getElementById('alert-toast-icon').innerHTML = icon || '&#x1F4A1;';
    t.className = 'alert-toast show ' + (type || 'info');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove('show'); }, 3500);
  }
  function hideAlert() {
    document.getElementById('alert-toast').classList.remove('show');
    clearTimeout(toastTimer);
  }



  // 确认弹窗
  let modalCallback = null;
  let modalCancelCallback = null;
  function showModal(title, desc, confirmText, isDanger, cb, cancelCb) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-desc').textContent = desc;
    const btn = document.getElementById('modal-confirm');
    btn.textContent = confirmText || '确认';
    btn.className = 'modal-btn ' + (isDanger ? 'modal-btn-danger' : 'modal-btn-confirm');
    modalCallback = cb;
    modalCancelCallback = cancelCb;
    document.getElementById('modal-overlay').classList.add('open');
  }
  document.getElementById('modal-cancel').onclick = () => { document.getElementById('modal-overlay').classList.remove('open'); if (modalCancelCallback) modalCancelCallback(); modalCallback = null; modalCancelCallback = null; };
  document.getElementById('modal-confirm').onclick = () => { document.getElementById('modal-overlay').classList.remove('open'); if (modalCallback) modalCallback(); modalCallback = null; modalCancelCallback = null; };


  // 页面切换
  const PAGE_TITLES = { dashboard:'数据概览', monitor:'实时监测', stats:'数据统计', report:'健康报告', settings:'提醒设置' };
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const page = item.dataset.page;
      if (!page) return;
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
      document.getElementById('page-' + page).classList.add('active');
      document.getElementById('page-title').textContent = PAGE_TITLES[page] || '';
      if (page === 'settings') { refreshSettingsUI(); refreshStorageInfo(); backupSettings(); refreshSettingsDeviceList(); refreshCameraSelect(); }
      if (page === 'monitor') {
        refreshMonitorDeviceSelector();
        refreshCalNotice();
        // 进页面先锁住开始按钮并亮进度条，模型好了再放开，上次失败的从本页重试
        window._modelLoadingUI = true;
        var loadBar = document.getElementById('ai-loading-bar');
        if (loadBar) { loadBar.style.display = ''; loadBar.style.transition = 'opacity 0.5s'; loadBar.style.opacity = '1'; }
        var loadLabel = document.getElementById('ai-loading-text');
        if (loadLabel) { loadLabel.style.display = ''; loadLabel.style.opacity = '1'; }
        if (window._enableStartButton) window._enableStartButton(false);
        // 模型已载入时 ensureModelLoaded 直接返回，本函数只解锁按钮
        var loadDone = window.ensureModelLoaded ? window.ensureModelLoaded(true) : Promise.resolve(false);
        Promise.resolve(loadDone).then(function() {
          window._modelLoadingUI = false;
          if (window._enableStartButton) {
            if (window.faceLandmarker) window._enableStartButton(true);
            else window._enableStartButton(true, '开启监测(降级模式)');
          }
        });
      }
      if (page === 'report') refreshReport();
      if (page === 'dashboard' || page === 'stats') {
        function tryInitCharts() {
          if (typeof echarts === 'undefined') { setTimeout(tryInitCharts, 500); return; }
          initAllCharts();
          setTimeout(function() {
            if (typeof dbGetAll === 'function' && typeof updateChartsWithRealData === 'function') {
              dbGetAll('sessions').then(function(recs) {
                var sessions = recs || [];
                var daily = {};
                sessions.forEach(function(r) {
                  var day = r.timestamp ? new Date(r.timestamp).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}) : '今天';
                  if (!daily[day]) daily[day] = [];
                  daily[day].push(r);
                });
                updateChartsWithRealData(sessions, daily);
              });
            }
          }, 100);
        }
        setTimeout(tryInitCharts, 50);
      }
      // 切到统计页要重算图表尺寸，动画没跑完时多试几次
      if (page === 'stats' || page === 'dashboard') {
        [100, 300, 600].forEach(function(delay) {
          setTimeout(function() {
            if (typeof echarts !== 'undefined') {
              document.querySelectorAll('.chart-container').forEach(function(el) {
                var inst = echarts.getInstanceByDom(el);
                if (inst) inst.resize();
              });
            }
          }, delay);
        });
      }
      document.querySelectorAll('.bottom-tab-bar .tab-item').forEach(t => {
        t.classList.toggle('active', t.dataset.tab === page);
      });
    });
  });



  // 设置页入口
  function switchTab(tabName) {
    document.querySelectorAll('.bottom-tab-bar .tab-item').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === tabName);
    });



    // 映射到现有导航
    const navMap = { dashboard: 0, monitor: 1, stats: 2, report: 3, settings: 4 };
    const idx = navMap[tabName];
    if (idx !== undefined) {
      const navItems = document.querySelectorAll('.nav-item');
      if (navItems[idx]) navItems[idx].click();
    }
  }



  function toggleEyeCareMode() {
    var toggle = document.getElementById('eye-care-toggle');
    var sidebarToggle = document.getElementById('eye-mode-toggle');
    var isEyeCare = toggle.classList.contains('active');
    if (isEyeCare) {
      toggle.classList.remove('active');
      if (sidebarToggle) sidebarToggle.classList.remove('active');
      document.body.classList.remove('eye-care-mode');
      delete document.body.dataset.eyeCareBase;
      localStorage.setItem('eyeGuardEyeCare', 'false');
      restoreTheme();
    } else {
      toggle.classList.add('active');
      if (sidebarToggle) sidebarToggle.classList.add('active');
      document.body.classList.add('eye-care-mode');
      // 护眼配色跟随当前主题明暗
      var isDark = document.body.classList.contains('dark-mode') ||
        (!document.body.classList.contains('light-mode') && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.body.dataset.eyeCareBase = isDark ? 'dark' : 'light';
      localStorage.setItem('eyeGuardEyeCare', 'true');
      localStorage.setItem('eyeCareBaseTheme', isDark ? 'dark' : 'light');
    }
  }
  (function setupEyeCare() {
    var toggle = document.getElementById('eye-care-toggle');
    if (toggle) toggle.addEventListener('click', toggleEyeCareMode);
  })();

  document.getElementById('header-settings-btn').addEventListener('click', () => {
    if (typeof backupSettings === 'function') backupSettings();
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelector('.nav-item[data-page="settings"]').classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-settings').classList.add('active');
    document.getElementById('page-title').textContent = '提醒设置';
    refreshStorageInfo();
    document.querySelectorAll('.bottom-tab-bar .tab-item').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === 'settings');
    });
  });



  // 用户信息
  document.getElementById('user-profile-area').addEventListener('click', openUserEdit);
  document.getElementById('btn-close-user-edit').addEventListener('click', closeUserEdit);
  document.getElementById('user-edit-backdrop').addEventListener('click', closeUserEdit);


  function openUserEdit() {
    document.getElementById('edit-nickname').value = appState.user.nickname;
    selectRole(document.getElementById('edit-role-selector'), appState.user.role);
    selectColor(document.getElementById('edit-color-picker'), appState.user.avatarColor);
    // 恢复已上传的头像
    var editAvatarText = document.getElementById('edit-avatar-text');
    var editAvatarImg = document.getElementById('edit-avatar-img');
    var btnRemoveAvatar = document.getElementById('btn-remove-avatar');
    if (appState.user.avatarImage) {
      editAvatarImg.src = appState.user.avatarImage;
      editAvatarImg.style.display = 'block';
      editAvatarText.style.display = 'none';
      if (btnRemoveAvatar) btnRemoveAvatar.style.display = 'inline-block';
    } else {
      editAvatarImg.style.display = 'none';
      editAvatarText.style.display = 'block';
      if (btnRemoveAvatar) btnRemoveAvatar.style.display = 'none';
    }
    updateEditPreview();
    document.getElementById('user-edit-panel').classList.add('open');
    document.getElementById('user-edit-backdrop').classList.add('open');
  }



  function closeUserEdit() {
    document.getElementById('user-edit-panel').classList.remove('open');
    document.getElementById('user-edit-backdrop').classList.remove('open');
  }



  document.getElementById('btn-save-user-profile').addEventListener('click', saveUserProfile);



  async function saveUserProfile() {
    try {
    appState.user.nickname = document.getElementById('edit-nickname').value.trim();
    if (!appState.user.nickname) { showAlert('昵称不能为空', 'error', '&#x26A0;'); return; }
    appState.user.role = getSelectedRole(document.getElementById('edit-role-selector'));
    appState.user.avatarColor = getSelectedColor(document.getElementById('edit-color-picker'));
    // 头像数据在上传时已写进 appState
    await dbPut('settings', { key:'user', data: appState.user });
    renderUserProfile();
    closeUserEdit();
    showAlert('个人设置已保存', 'info', '&#x2705;');
    // 监测未启动时引导至监测页
    if (!appState.monitorActive) {
      setTimeout(function() {
        showAlert('请切换到「实时监测」页面开启用眼健康监测', 'info', '&#x1F3AF;');
      }, 1500);
    }
    } catch(err) { console.warn('saveUserProfile error:', err); }
  }

  function renderUserProfile() {
    const u = appState.user;
    const avatar = document.getElementById('sidebar-avatar');
    if (!avatar) return;
    if (u.avatarImage) {
      var avatarImg = document.createElement('img');
      avatarImg.src = u.avatarImage;
      avatarImg.alt = '头像';
      avatarImg.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%;';
      avatar.innerHTML = '';
      avatar.appendChild(avatarImg);
      avatar.style.background = 'transparent';
    } else {
      const initial = u.nickname ? u.nickname.charAt(0) : '?';
      avatar.textContent = initial;
      avatar.style.background = u.avatarColor;
    }
    var nameEl = document.getElementById('sidebar-user-name');
    var roleEl = document.getElementById('sidebar-user-role');
    if (nameEl) nameEl.textContent = u.nickname || '未设置';
    if (roleEl) roleEl.textContent = ROLE_MAP[u.role] || '未设置';
  }

  function updateEditPreview() {
    const c = getSelectedColor(document.getElementById('edit-color-picker'));
    const n = document.getElementById('edit-nickname').value.trim();
    var editAvatarText = document.getElementById('edit-avatar-text');
    var editAvatarImg = document.getElementById('edit-avatar-img');
    // 有自定义头像则不更新文字预览
    if (!appState.user.avatarImage) {
      document.getElementById('edit-avatar-preview').style.background = c;
      editAvatarText.textContent = n ? n.charAt(0) : '用户';
    }
  }
  document.getElementById('edit-nickname').addEventListener('input', updateEditPreview);



  // 头像上传
  document.getElementById('avatar-file-input').addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showAlert('请选择图片文件', 'error', '&#x26A0;');
      e.target.value = '';
      return;
    }
    if (file.size > 512 * 1024) {
      showAlert('图片不能超过 512KB', 'error', '&#x26A0;');
      e.target.value = '';
      return;
    }
    // 读取并压缩图片为 base64
    var reader = new FileReader();
    reader.onload = function(ev) {
      var img = new Image();
      img.onload = function() {
        // 压缩到128x128以内
        var canvas = document.createElement('canvas');
        var maxSize = 128;
        var w = img.width, h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) { h = Math.round(h * maxSize / w); w = maxSize; }
          else { w = Math.round(w * maxSize / h); h = maxSize; }
        }
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        var base64 = canvas.toDataURL('image/jpeg', 0.8);
        appState.user.avatarImage = base64;
        // 更新编辑面板预览
        var editAvatarImg = document.getElementById('edit-avatar-img');
        var editAvatarText = document.getElementById('edit-avatar-text');
        editAvatarImg.src = base64;
        editAvatarImg.style.display = 'block';
        editAvatarText.style.display = 'none';
        // 显示恢复默认按钮
        var btnRemove = document.getElementById('btn-remove-avatar');
        if (btnRemove) btnRemove.style.display = 'inline-block';
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = ''; // 清空input，允许重复选择同一文件
  });



  // 移除自定义头像，恢复默认
  function removeAvatarImage() {
    appState.user.avatarImage = '';
    var editAvatarImg = document.getElementById('edit-avatar-img');
    var editAvatarText = document.getElementById('edit-avatar-text');
    editAvatarImg.style.display = 'none';
    editAvatarText.style.display = 'block';
    var btnRemove = document.getElementById('btn-remove-avatar');
    if (btnRemove) btnRemove.style.display = 'none';
    updateEditPreview();
  }



  // 隐私声明弹窗，侧栏可随时调出
  // 已同意过的用户从侧栏入口回看，不重复要求勾选
  function showPrivacyModal() {
    var modal = document.getElementById('privacy-modal');
    if (!modal) return;
    var accepted = !!localStorage.getItem('eye_privacy_accepted');
    modal.style.display = 'flex';
    setTimeout(function(){ modal.classList.add('open'); }, 10);
    var t = document.getElementById('agree-terms');
    var f = document.getElementById('agree-face');
    if (t) t.checked = accepted;
    if (f) f.checked = accepted;
    syncAgreeButton();
    var btn = document.getElementById('btn-accept-privacy');
    if (btn) btn.textContent = accepted ? '我已了解' : '同意并开始使用';
    var row = document.getElementById('privacy-decline-row');
    if (row) row.style.display = accepted ? 'none' : '';
  }



  function selectRole(container, role) {
    container.querySelectorAll('.role-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.role === role);
    });
  }
  function getSelectedRole(container) {
    const a = container.querySelector('.role-btn.active');
    return a ? a.dataset.role : 'student';
  }
  function selectColor(container, color) {
    container.querySelectorAll('.color-option').forEach(c => {
      c.classList.toggle('selected', c.dataset.color === color);
    });
  }
  function getSelectedColor(container) {
    const s = container.querySelector('.color-option.selected');
    return s ? s.dataset.color : CONSTANTS.DEFAULT_AVATAR_GRADIENT;
  }


  document.getElementById('edit-color-picker').addEventListener('click', (e) => {
    const opt = e.target.closest('.color-option');
    if (!opt) return;
    selectColor(document.getElementById('edit-color-picker'), opt.dataset.color);
    updateEditPreview();
  });
  document.getElementById('edit-role-selector').addEventListener('click', (e) => {
    const btn = e.target.closest('.role-btn');
    if (!btn) return;
    selectRole(document.getElementById('edit-role-selector'), btn.dataset.role);
  });



  // 首次引导
  function setupWelcome() {
    var overlay = document.getElementById('welcome-overlay');
    // 已完成过引导的设置（firstTime=false）不再弹出；手机号字段已下线，不能再拿 phone 作为判据
    if (appState.user && appState.user.firstTime === false && appState.user.nickname) {
      overlay.classList.remove('open');
      return;
    }
    overlay.classList.add('open');
    document.getElementById('welcome-nickname').value = appState.user.nickname || '';
    selectRole(document.getElementById('welcome-role-selector'), appState.user.role || 'student');
    selectColor(document.getElementById('welcome-color-picker'), appState.user.avatarColor || CONSTANTS.DEFAULT_AVATAR_GRADIENT);
    // 修改按钮文字
    var btn = document.getElementById('btn-complete-welcome');
    if (btn) btn.textContent = appState.user.firstTime ? '开始使用' : '保存设置';
  }


  document.getElementById('welcome-color-picker').addEventListener('click', (e) => {
    const opt = e.target.closest('.color-option');
    if (!opt) return;
    selectColor(document.getElementById('welcome-color-picker'), opt.dataset.color);
  });
  document.getElementById('welcome-role-selector').addEventListener('click', (e) => {
    const btn = e.target.closest('.role-btn');
    if (!btn) return;
    selectRole(document.getElementById('welcome-role-selector'), btn.dataset.role);
  });



  document.getElementById('btn-complete-welcome').addEventListener('click', async () => {
    var nickname = document.getElementById('welcome-nickname').value.trim();
    // 手机号为非必填项
    var phoneEl = document.getElementById('welcome-phone');
    var phone = phoneEl ? phoneEl.value.trim() : '';
    var phoneError = document.getElementById('welcome-phone-error');



    if (!nickname) {
      showAlert('请输入昵称', 'error', '&#x26A0;');
      document.getElementById('welcome-nickname').focus();
      return;
    }
    if (nickname.length > 20) {
      showAlert('昵称不能超过20个字符', 'error', '&#x26A0;');
      return;
    }
    // 填写手机号后校验，留空则跳过
    if (phoneEl && phone) {
      if (!phoneError) phoneError = document.getElementById('welcome-phone-error');
      if (!/^1[3-9]\d{9}$/.test(phone)) {
        if (phoneError) phoneError.textContent = '请输入正确的11位手机号（1开头）';
        phoneEl.focus();
        return;
      }
      if (phoneError) phoneError.textContent = '';
    }


    appState.user.nickname = nickname;
    appState.user.role = getSelectedRole(document.getElementById('welcome-role-selector'));
    appState.user.avatarColor = getSelectedColor(document.getElementById('welcome-color-picker'));
    if (phone) appState.user.phone = phone;
    appState.user.firstTime = false;
    await dbPut('settings', { key:'user', data: appState.user });
    if (typeof updateProUI === 'function') updateProUI();
    renderUserProfile();
    document.getElementById('welcome-overlay').classList.remove('open');
    showAlert('欢迎，' + nickname + '！设置已完成', 'info', '&#x1F441;');
    setTimeout(function() {
      showAlert('请切换到「实时监测」页面开始用眼健康监测', 'info', '&#x1F3AF;');
    }, 1500);
  });


  // 护眼模式
  document.getElementById('eye-mode-toggle').addEventListener('click', function() {
    toggleEyeCareMode();
  });


  // 校准
  let calSamples = { dist: [], ear: [], posture: [] };



  // 校准提示条随进度更新，三项完成后隐藏
  function refreshCalNotice() {
    var el = document.getElementById('cal-notice');
    if (!el) return;
    var cd = appState.calibrationData || {};
    var done = (cd.distance ? 1 : 0) + (cd.ear ? 1 : 0) + (cd.posture ? 1 : 0);
    var txt = el.querySelector('span:last-child');
    if (done >= 3) {
      el.style.display = 'none';
      return;
    }
    el.style.display = '';
    if (txt) {
      txt.textContent = done === 0
        ? '尚未校准，距离与坐姿误差可能较大，建议点下方按钮完成校准'
        : '已校准 ' + done + '/3 项，补齐剩余项能进一步提高准确度';
    }
  }



  function setCalStatus(type, status, value) {
    const valEl = document.getElementById('cal-' + type);
    const statusEl = document.getElementById('cal-' + type + '-status');
    const btn = document.getElementById('btn-cal-' + type);
    if (valEl) valEl.textContent = value || '--';
    if (statusEl) {
      statusEl.className = 'calibration-item-status ' + status;
      if (status === 'done') statusEl.textContent = '已校准 ✓';
      else if (status === 'active') statusEl.textContent = '校准中...';
      else statusEl.textContent = '待校准';
    }
    if (btn) {
      btn.classList.toggle('calibrated', status === 'done');
      btn.disabled = status === 'active';
    }
    refreshCalNotice();
  }


  function setCalProgress(type, percent, animating) {
    const fill = document.getElementById('cal-' + type + '-progress');
    if (fill) { fill.style.width = percent + '%'; fill.classList.toggle('animating', animating); }
  }



  function collectCalSample(type) {
    // 从当前监测数据中采集样本
    const distEl = document.getElementById('m-distance');
    const earEl = document.getElementById('m-ear');
    const postureEl = document.getElementById('m-posture');
    let sample = 0;
    if (type === 'dist') {
      if (!distEl || distEl.textContent === '--') return false;
      sample = parseInt(distEl.textContent) || 0;
    } else if (type === 'ear') {
      if (!earEl || earEl.textContent === '--') return false;
      sample = parseFloat(earEl.textContent) || 0;
    } else if (type === 'posture') {
      if (!postureEl || postureEl.textContent === '--') return false;
      sample = parseInt(postureEl.textContent) || 0;
    }
    return sample;
  }


  // 当前设备的测距起始参考点：未校准时默认公式（10 + baseDist·baseRef/r）在 r=baseRef 处的取值，
  // 也就是“起始点”，和用户给的两个校准点一起参与拟合
  function deviceDistanceBaseline() {
    var k = (typeof deviceKind === 'function') ? deviceKind() : 'desktop';
    if (k === 'phone') return { r: 0.15, d: 50 };   // 10 + 40
    if (k === 'tablet') return { r: 0.14, d: 55 };  // 10 + 45
    return { r: 0.15, d: 55 };                      // 10 + 45
  }


  // 距离拟合 D = a * r^(-b)：对数域加权最小二乘 lnD = ln a - b·ln r
  // 使用者给的两个校准点权重 1，设备起始参考点权重 0.3（只做兜底约束，不抢实际测出来的两点）
  function fitDistanceCurve(points) {
    var sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (var i = 0; i < points.length; i++) {
      var pt = points[i];
      if (!pt || !(pt.r > 0) || !(pt.d > 0)) continue;
      var w = (typeof pt.w === 'number' && pt.w > 0) ? pt.w : 1;
      var x = Math.log(pt.r), y = Math.log(pt.d);
      sw += w; sx += w * x; sy += w * y; sxx += w * x * x; sxy += w * x * y;
    }
    if (sw <= 0) return null;
    var denom = sw * sxx - sx * sx;
    if (Math.abs(denom) < 1e-9) return null;   // 两个点的宽度几乎一样，斜率定不出来
    var m = (sw * sxy - sx * sy) / denom;       // m = -b
    var b = -m;
    // 小孔成像理论上是 1/r（b=1），偏离太多说明两点没拉开或采样异常，宁可不拟合
    if (!(b > 0.4 && b < 1.8)) return null;
    var a = Math.exp((sy - m * sx) / sw);
    if (!(a > 0) || !isFinite(a)) return null;
    return { a: a, b: b };
  }


  // 采一个距离点：保持 positionCm 处 seconds 秒，取中间样本的截尾平均（去掉最大最小各一个）
  async function captureDistancePoint(positionCm, seconds) {
    calSamples.dist = [];
    var statusEl = document.getElementById('cal-dist-status');
    var total = seconds * 1000, start = Date.now();
    return await new Promise(function(resolve) {
      var timer = setInterval(function() {
        var elapsed = Date.now() - start;
        setCalProgress('dist', Math.min(100, elapsed / total * 100), true);
        var r = window.currentSkinRatio;
        var ok = (r > 0.001 && isFinite(r));
        if (ok) calSamples.dist.push(r);
        if (statusEl) {
          var left = Math.max(0, Math.ceil((total - elapsed) / 1000));
          if (ok) {
            var shown = collectCalSample('dist');
            statusEl.textContent = '保持 ' + positionCm + 'cm · 读数 ' + (shown > 0 ? shown + 'cm' : '--') + ' · 剩 ' + left + ' 秒';
          } else {
            statusEl.textContent = '没看到人脸，请把脸放进画面 · 剩 ' + left + ' 秒';
          }
        }
        if (elapsed >= total) {
          clearInterval(timer);
          setCalProgress('dist', 100, false);
          if (calSamples.dist.length < 4) { resolve(0); return; }
          var arr = calSamples.dist.slice().sort(function(x, y) { return x - y; });
          var trimmed = arr.slice(1, -1);
          var sum = 0;
          for (var i = 0; i < trimmed.length; i++) sum += trimmed[i];
          resolve(sum / trimmed.length);
        }
      }, 200);
    });
  }


  // 距离快速校准：只做近点单点（默认 40cm，可自定义），想更准再点「补加远点」做两点拟合
  async function calibrateDistance() {
    try {
    if (!appState.monitorActive) { showAlert('请先启动摄像头监测', 'warn', '&#x26A0;'); return; }
    var nearEl = document.getElementById('cal-dist-near');
    var near = nearEl ? parseFloat(nearEl.value) : 40;
    if (!(near >= 15 && near <= 60)) { near = 40; if (nearEl) nearEl.value = 40; }
    near = Math.round(near);
    window._calibrating = true;
    setCalStatus('dist', 'active', '采集中...');
    setCalProgress('dist', 0, true);
    showAlert('距离校准：请坐到约 ' + near + 'cm 处，脸完整出现在画面里，保持不动 3 秒', 'info', '&#x1F3AF;');
    var rNear = await captureDistancePoint(near, 3);
    window._calibrating = false;
    if (!(rNear > 0)) {
      setCalStatus('dist', 'pending', '未校准');
      showAlert('没采到样本：请让脸部完整出现在画面里再试一次', 'danger', '&#x26A0;');
      return;
    }
    // 单点快速校准立即生效；两点是可选增强，不强制
    appState.calibrationData.distance = { value: near, skinRatio: rNear, near: near, far: null, nearRatio: rNear, farRatio: null, fit: null };
    await dbPut('calibration', { key: 'distance_baseline', value: near, skinRatio: rNear, rawSamples: calSamples.dist, timestamp: Date.now() });
    await dbPut('settings', { key:'calibrationData', data: appState.calibrationData });
    setCalStatus('dist', 'done', near + ' cm');
    refreshCalDistButtons();
    showAlert('快速校准完成：' + near + 'cm 记下了。想测得更准，再点「补加远点」即可', 'info', '&#x2705;');
    } catch(err) {
      window._calibrating = false;
      console.warn('calibrateDistance error:', err);
      setCalStatus('dist', 'pending', '未校准');
    }
  }


  // 可选增强：在快速校准的单点基础上补一个远点，两点加起始参考点共三点拟合 D = a·r^(-b)
  async function addDistanceFarPoint() {
    try {
    if (!appState.monitorActive) { showAlert('请先启动摄像头监测', 'warn', '&#x26A0;'); return; }
    var d = appState.calibrationData.distance;
    if (!d || !(d.nearRatio > 0)) { showAlert('请先做上面的「快速校准」记下近点，再补远点', 'warn', '&#x26A0;'); return; }
    var farEl = document.getElementById('cal-dist-far');
    var near = d.near;
    var far = farEl ? parseFloat(farEl.value) : 60;
    if (!(far >= 30 && far <= 120)) { far = 60; if (farEl) farEl.value = 60; }
    if (far < near + 15) {
      far = Math.min(120, Math.round(near + 25));
      if (farEl) farEl.value = far;
      showAlert('远点至少要比近点远 15cm，已自动改成 ' + far + 'cm', 'info', '&#x1F4CF;');
    }
    far = Math.round(far);
    window._calibrating = true;
    setCalStatus('dist', 'active', '远点采集中...');
    setCalProgress('dist', 0, true);
    showAlert('补远点：请退到约 ' + far + 'cm 处，保持不动 3 秒', 'info', '&#x1F3AF;');
    var rFar = await captureDistancePoint(far, 3);
    window._calibrating = false;
    if (!(rFar > 0)) {
      setCalStatus('dist', 'done', near + ' cm');
      refreshCalDistButtons();
      showAlert('远点没采到样本，先按 ' + near + 'cm 单点用着，需要时再补一次', 'warn', '&#x26A0;');
      return;
    }
    var rNear = d.nearRatio;
    // 近点的脸应该明显比远点大，不然说明两次没拉开位置
    if (!(rNear > rFar * 1.05)) {
      setCalStatus('dist', 'done', near + ' cm');
      refreshCalDistButtons();
      showAlert('两次的面部大小几乎一样，位置好像没拉开，先按 ' + near + 'cm 单点，需要时重新补远点', 'danger', '&#x26A0;');
      return;
    }
    // 三个点一起拟合：近点 + 远点 + 设备起始参考点
    var baseline = deviceDistanceBaseline();
    var pts = [
      { r: rNear, d: near, w: 1 },
      { r: rFar, d: far, w: 1 },
      { r: baseline.r, d: baseline.d, w: 0.3 }
    ];
    var fit = fitDistanceCurve(pts);
    if (!fit) {
      // 拟合不收敛时退回单点模型
      appState.calibrationData.distance = { value: near, skinRatio: rNear, near: near, far: far, nearRatio: rNear, farRatio: rFar, fit: null };
      await dbPut('settings', { key:'calibrationData', data: appState.calibrationData });
      setCalStatus('dist', 'done', near + ' cm');
      refreshCalDistButtons();
      showAlert('两点没拟合成功，仍按 ' + near + 'cm 单点校准', 'warn', '&#x26A0;');
      return;
    }
    appState.calibrationData.distance = { value: near, skinRatio: rNear, near: near, far: far, nearRatio: rNear, farRatio: rFar, fit: fit };
    await dbPut('calibration', { key: 'distance_baseline', value: near, far: far, skinRatio: rNear, nearRatio: rNear, farRatio: rFar, fit: fit, timestamp: Date.now() });
    await dbPut('settings', { key:'calibrationData', data: appState.calibrationData });
    setCalStatus('dist', 'done', near + '/' + far + ' cm');
    refreshCalDistButtons();
    showAlert('两点校准完成：' + near + 'cm 和 ' + far + 'cm 都记下了，测距更准了', 'info', '&#x2705;');
    } catch(err) {
      window._calibrating = false;
      console.warn('addDistanceFarPoint error:', err);
      setCalStatus('dist', 'pending', '未校准');
    }
  }


  // 根据当前校准状态更新「补加远点」按钮：单点已校准→可点；两点完成→禁用显示完成
  function refreshCalDistButtons() {
    var farBtn = document.getElementById('btn-cal-dist-far');
    if (!farBtn) return;
    var d = (appState.calibrationData && appState.calibrationData.distance) || null;
    if (d && d.fit) { farBtn.disabled = true; farBtn.textContent = '两点校准已完成 \u2713'; }
    else if (d && d.nearRatio) { farBtn.disabled = false; farBtn.textContent = '补加远点，测距更准（可选）'; }
    else { farBtn.disabled = true; farBtn.textContent = '补加远点，测距更准（可选）'; }
  }


  async function calibrateEAR() {
    try {
    if (!appState.monitorActive) { showAlert('请先启动摄像头监测', 'warn', '&#x26A0;'); return; }
    window._calibrating = true;
    setCalStatus('ear', 'active', '采集中...');
    setCalProgress('ear', 0, true);
    calSamples.ear = [];
    showAlert('校准中：请保持睁眼状态2秒', 'info', '&#x1F3AF;');
    let elapsed = 0;
    const interval = setInterval(() => {
      elapsed += 200;
      setCalProgress('ear', Math.min(100, (elapsed / 2000) * 100), true);
      const s = collectCalSample('ear');
      if (s > 0) calSamples.ear.push(s);
    }, 200);
    await new Promise(r => setTimeout(r, 2000));
    clearInterval(interval);
    window._calibrating = false;
    setCalProgress('ear', 100, false);
    if (calSamples.ear.length > 2) {
      calSamples.ear.sort((a, b) => a - b);
      const trimmed = calSamples.ear.slice(1, -1);
      const avgEAR = (trimmed.reduce((a, b) => a + b, 0) / trimmed.length).toFixed(3);
      await dbPut('calibration', { key: 'ear_baseline', value: parseFloat(avgEAR), rawSamples: calSamples.ear, timestamp: Date.now() });
      appState.calibrationData.ear = { value: parseFloat(avgEAR), rawValue: window.currentRawEAR || parseFloat(avgEAR) };
      await dbPut('settings', { key:'calibrationData', data: appState.calibrationData });
      setCalStatus('ear', 'done', avgEAR);
      showAlert('EAR基线校准完成：' + avgEAR, 'info', '&#x2705;');
    } else {
      setCalStatus('ear', 'pending', '未校准');
      showAlert('EAR校准失败：未采集到足够数据', 'danger', '&#x26A0;');
    }
    } catch(err) { console.warn('calibrateEAR error:', err); setCalStatus('ear', 'pending', '未校准'); }
  }


  async function calibratePosture() {
    try {
    if (!appState.monitorActive) { showAlert('请先启动摄像头监测', 'warn', '&#x26A0;'); return; }
    window._calibrating = true;
    setCalStatus('posture', 'active', '采集中...');
    setCalProgress('posture', 0, true);
    calSamples.posture = [];
    var postureEl = document.getElementById('m-posture');
    console.log('[校准坐姿] 开始，当前原始值:', window.currentRawPostureScore, 'm-posture显示值:', postureEl ? postureEl.textContent : '元素不存在');
    showAlert('校准中：请坐直面向屏幕2秒', 'info', '&#x1F3AF;');
    let elapsed = 0;
    const interval = setInterval(() => {
      elapsed += 200;
      setCalProgress('posture', Math.min(100, (elapsed / 2000) * 100), true);
      // 采集原始值，不用界面上的显示值
      const s = (typeof window.currentRawPostureScore === 'number' && !isNaN(window.currentRawPostureScore)) ? window.currentRawPostureScore : 0;
      console.log('[校准坐姿] 采集样本:', s, '原始值:', window.currentRawPostureScore, 'm-posture:', postureEl ? postureEl.textContent : 'N/A');
      if (s > 0) calSamples.posture.push(s);
    }, 200);
    await new Promise(r => setTimeout(r, 2000));
    clearInterval(interval);
    window._calibrating = false;
    setCalProgress('posture', 100, false);
    console.log('[校准坐姿] 采集结束，样本数:', calSamples.posture.length, '样本:', calSamples.posture);
    if (calSamples.posture.length > 2) {
      calSamples.posture.sort((a, b) => a - b);
      const trimmed = calSamples.posture.slice(1, -1);
      const avgPosture = Math.round(trimmed.reduce((a, b) => a + b, 0) / trimmed.length);
      const factor = parseFloat((90 / avgPosture).toFixed(4));
      const normalizedY = window.currentNormalizedY || 0.35;
      await dbPut('calibration', { key: 'posture_baseline', factor: factor, value: avgPosture, normalizedY: normalizedY, rawSamples: calSamples.posture, timestamp: Date.now() });
      appState.calibrationData.posture = { factor: factor, normalizedY: normalizedY };
      await dbPut('settings', { key:'calibrationData', data: appState.calibrationData });
      setCalStatus('posture', 'done', factor + 'x');
      showAlert('坐姿基线校准完成：系数=' + factor + ' (原始=' + avgPosture + '\u00B0)', 'info', '&#x2705;');
      console.log('[校准坐姿] 成功，系数:', factor, '原始值:', avgPosture, 'normalizedY:', normalizedY);
    } else {
      setCalStatus('posture', 'pending', '未校准');
      showAlert('坐姿校准失败：未采集到足够数据（检测到' + calSamples.posture.length + '个样本，需至少3个）', 'danger', '&#x26A0;');
      console.warn('[校准坐姿] 失败，样本不足:', calSamples.posture.length);
    }
    } catch(err) { console.warn('calibratePosture error:', err); setCalStatus('posture', 'pending', '未校准'); }
  }




  async function calibrateAll() {
    try {
    if (!appState.monitorActive) { showAlert('请先启动摄像头监测', 'warn', '&#x26A0;'); return; }
    const btn = document.getElementById('btn-cal-all');
    btn.disabled = true;
    btn.textContent = '校准中，跟着提示做动作...';
    // 和单项按钮走同一套流程，避免两处逻辑不一致
    window._calibrating = true;
    await calibrateDistance();
    window._calibrating = true;
    await calibrateEAR();
    window._calibrating = true;
    await calibratePosture();
    window._calibrating = false;
    btn.disabled = false;
    btn.textContent = '一键校准全部';
    var cd = appState.calibrationData || {};
    var count = (cd.distance ? 1 : 0) + (cd.ear ? 1 : 0) + (cd.posture ? 1 : 0);
    if (count === 3) showAlert('全部校准完成！', 'info', '&#x2705;');
    else showAlert('校准完成 ' + count + '/3 项，没完成的可以单独再点一次', 'warn', '&#x26A0;');
    } catch(err) {
      window._calibrating = false;
      console.warn('calibrateAll error:', err);
      var btn2 = document.getElementById('btn-cal-all');
      if (btn2) { btn2.disabled = false; btn2.textContent = '一键校准全部'; }
    }
  }


  // 挂到全局给 onclick 用
  window.calibrateDistance = calibrateDistance;
  window.addDistanceFarPoint = addDistanceFarPoint;
  window.calibrateEAR = calibrateEAR;
  window.calibratePosture = calibratePosture;
  window.calibrateAll = calibrateAll;


  // 页面加载时恢复校准状态
  async function restoreCalibration() {
    try {
      const distCal = await dbGet('calibration', 'distance_baseline');
      if (distCal) {
        var distLabel = distCal.far ? (distCal.value + '/' + distCal.far + ' cm') : (distCal.value + ' cm');
        setCalStatus('dist', 'done', distLabel);
        // 内存里没有就翻校准表恢复
        if (!appState.calibrationData.distance) {
          appState.calibrationData.distance = {
            value: distCal.value,
            skinRatio: distCal.skinRatio || 0.15,
            near: distCal.value,
            far: distCal.far || null,
            nearRatio: distCal.nearRatio || null,
            farRatio: distCal.farRatio || null,
            fit: distCal.fit || null
          };
        }
      }
      // 回填上次校准用的两个距离，方便直接再校一次
      var cdDistNow = appState.calibrationData && appState.calibrationData.distance;
      if (cdDistNow && cdDistNow.near) {
        var nearInput = document.getElementById('cal-dist-near');
        var farInput = document.getElementById('cal-dist-far');
        if (nearInput) nearInput.value = cdDistNow.near;
        if (farInput && cdDistNow.far) farInput.value = cdDistNow.far;
      }
      refreshCalDistButtons();
      const earCal = await dbGet('calibration', 'ear_baseline');
      if (earCal) {
        setCalStatus('ear', 'done', earCal.value.toFixed(3));
        if (!appState.calibrationData.ear) appState.calibrationData.ear = earCal.value;
      }
      const postureCal = await dbGet('calibration', 'posture_baseline');
      if (postureCal) {
        if (postureCal.factor && postureCal.factor > 0.5 && postureCal.factor < 2.0) {
          setCalStatus('posture', 'done', postureCal.factor + 'x');
          if (!appState.calibrationData.posture) {
            appState.calibrationData.posture = { factor: postureCal.factor, normalizedY: postureCal.normalizedY || 0.35 };
          }
        } else if (postureCal.value && postureCal.value > 10 && postureCal.value < 120) {
          // 显示原始值，但存储时会自动转换为系数
          setCalStatus('posture', 'done', postureCal.value + '\u00B0');
          if (!appState.calibrationData.posture) {
            const factor = parseFloat((90 / postureCal.value).toFixed(4));
            appState.calibrationData.posture = { factor: factor, normalizedY: postureCal.normalizedY || 0.35 };
          }
        }
      }
    } catch(err) { console.warn('Restore calibration error:', err); }
  }



  // 设备开关
  document.getElementById('device-status-grid').addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('.device-toggle-btn');
    if (toggleBtn) {
      e.stopPropagation();
      const dev = toggleBtn.dataset.deviceToggle;
      toggleDeviceEnabled(dev);
      return;
    }
    // 点卡片连接设备
    const card = e.target.closest('.device-status-card');
    if (card) {
      const dev = card.dataset.deviceType;
      if (!appState.devices[dev]) return;
      connectDevice(dev);
    }
  });



  async function toggleDeviceEnabled(dev) {
    appState.devices[dev] = !appState.devices[dev];
    await dbPut('settings', { key:'devices', data: appState.devices });
    // 关掉的正好是当前设备，停监测并换一个
    if (!appState.devices[dev] && appState.monitorActive && appState.selectedMonitorDevice === dev) {
      try { stopMonitoring(); } catch(e) { console.warn('停止监测失败:', e); }
      showAlert('设备已禁用，监测已自动停止', 'warn', '&#x26A0;');
      // 自动切换到第一个可用设备
      var fallback = Object.keys(appState.devices).find(function(d) { return appState.devices[d] && DEVICE_DEFS[d] && DEVICE_DEFS[d].connType === 'camera'; });
      if (fallback) appState.selectedMonitorDevice = fallback;
      else appState.selectedMonitorDevice = null;
    }
    await dbPut('settings', { key:'selectedMonitorDevice', value: appState.selectedMonitorDevice });
    refreshDeviceCards();
    refreshSettingsDeviceList();
    refreshMonitorDeviceSelector();
    if (!appState.devices[dev]) {
      appState.connectedDevices[dev] = false;
      await dbPut('settings', { key:'connectedDevices', data: appState.connectedDevices });
      // 该设备占用中，先停止监测
      if (appState.selectedMonitorDevice === dev || (monitorStream !== null && DEVICE_DEFS[dev] && DEVICE_DEFS[dev].connType === 'camera')) {
        appState.selectedMonitorDevice = null;
        stopMonitoring();
      }
    }
  }

  function refreshDeviceCards() {
    Object.keys(DEVICE_DEFS).forEach(dev => {
      const card = document.getElementById('card-' + dev);
      if (!card) return;
      const toggle = card.querySelector('.device-toggle-btn');
      const indicator = document.getElementById('indicator-' + dev);
      if (!indicator) return;
      card.classList.toggle('disabled-device', !appState.devices[dev]);
      // 开关只表示启用/禁用，不表示连接状态
      if (appState.devices[dev]) {
        toggle.classList.add('active');
        toggle.style.background = '';
      } else {
        toggle.classList.remove('active');
        toggle.style.background = 'var(--muted)';
      }



      if (!appState.devices[dev]) {
        indicator.className = 'device-status-indicator disabled-status';
        indicator.innerHTML = '<span class="ds-dot"></span>已禁用';
      } else if (appState.connectedDevices[dev]) {
        card.classList.add('active-device');
        indicator.className = 'device-status-indicator connected';
        indicator.innerHTML = '<span class="ds-dot"></span>已连接';
      } else {
        card.classList.remove('active-device');
        indicator.className = 'device-status-indicator disconnected';
        indicator.innerHTML = '<span class="ds-dot"></span>未连接';
      }
    });
    updateHeaderDeviceCount();
  }


  // 摄像头设备选择，多个摄像头时列出真实设备名
  var _camSelectBound = false;
  async function refreshCameraSelect() {
    var row = document.getElementById('camera-pick-row');
    var sel = document.getElementById('camera-device-select');
    if (!row || !sel) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    var infos = [];
    try { infos = await navigator.mediaDevices.enumerateDevices(); } catch(e) { return; }
    var cams = infos.filter(function(i) { return i.kind === 'videoinput'; });
    // 只有一个摄像头时不打扰
    if (cams.length <= 1) { row.style.display = 'none'; return; }
    row.style.display = '';
    var cur = appState.cameraDeviceId;
    var html = '<option value="">自动选择（前置优先）</option>';
    cams.forEach(function(c, i) {
      var name = c.label || ('摄像头 ' + (i + 1));
      html += '<option value="' + c.deviceId + '"' + (c.deviceId === cur ? ' selected' : '') + '>' + name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;') + '</option>';
    });
    sel.innerHTML = html;
    // 设备被拔掉时清掉无效选择
    if (cur && !cams.some(function(c) { return c.deviceId === cur; })) {
      appState.cameraDeviceId = '';
      sel.value = '';
      dbPut('settings', { key: 'cameraDeviceId', value: '' });
    }
    if (!_camSelectBound) {
      _camSelectBound = true;
      sel.addEventListener('change', async function() {
        appState.cameraDeviceId = sel.value || '';
        await dbPut('settings', { key: 'cameraDeviceId', value: appState.cameraDeviceId });
        showAlert(appState.cameraDeviceId ? '已切换摄像头，重新开启监测后生效' : '已恢复自动选择摄像头', 'info', '&#x2705;');
      });
    }
  }


  function updateHeaderDeviceCount() {
    const count = Object.keys(DEVICE_DEFS).filter(d => appState.connectedDevices[d]).length;
    const el = document.getElementById('header-device-count');
    const badge = document.querySelector('.status-badge');
    el.textContent = count + ' 设备在线';
    if (count > 0) {
      badge.style.background = 'var(--accent2-light, rgba(5,150,105,0.08))';
      badge.style.color = 'var(--success)';
    } else {
      badge.style.background = 'var(--warning-light, rgba(245,158,11,0.08))';
      badge.style.color = 'var(--warning)';
    }
  }


  // 设备连接
  async function connectDevice(dev) {
    const def = DEVICE_DEFS[dev];
    if (!def) return;


    try {
      if (def.connType === 'camera') {
        // 本机摄像头可识别即视为已连接
        var hasCam = await detectCameraExists();
        if (!hasCam) {
          showAlert('未检测到摄像头，请检查摄像头是否开启或被其他程序占用', 'warn', '&#x26A0;');
          return;
        }
        appState.connectedDevices[dev] = true;
        appState.permissions.camera = 'prompt';
        appState.permissions.cameraManualOff = false;
        const camToggle = document.querySelector('[data-perm="camera"]');
        if (camToggle) { camToggle.classList.remove('active'); camToggle.classList.add('pending'); }
      } else if (def.connType === 'usb') {
        // USB 走真实串口识别，不支持时提示，不以本机摄像头替代
        if (!navigator.serial) {
          showAlert('当前浏览器不支持USB串口，请用 Edge 或 Chrome 并插入设备后重试', 'warn', '&#x26A0;');
          return;
        }
        var port = await navigator.serial.requestPort();
        await port.open({ baudRate: 115200 });
        await port.close();
        appState.connectedDevices[dev] = true;
        appState.permissions.usb = 'granted';
        const usbToggle = document.querySelector('[data-perm="usb"]');
        if (usbToggle) usbToggle.classList.add('active');
      } else if (def.connType === 'bluetooth') {
        if (dev === 'phone' || dev === 'tablet') {
          // 手机平板要求设备类型与运行环境一致
          var k = deviceKind();
          if (dev === 'phone' && k !== 'phone') {
            showAlert('本机不是手机环境，请用手机浏览器打开本页面后再选择手机设备', 'warn', '&#x26A0;');
            return;
          }
          if (dev === 'tablet' && k !== 'tablet') {
            showAlert('本机不是平板环境，请用平板浏览器打开本页面后再选择平板设备', 'warn', '&#x26A0;');
            return;
          }
          var hasCam2 = await detectCameraExists();
          if (!hasCam2) {
            showAlert('未检测到摄像头，请检查摄像头是否开启或被其他程序占用', 'warn', '&#x26A0;');
            return;
          }
          appState.connectedDevices[dev] = true;
          appState.permissions.camera = 'prompt';
          appState.permissions.cameraManualOff = false;
          const camToggle2 = document.querySelector('[data-perm="camera"]');
          if (camToggle2) { camToggle2.classList.remove('active'); camToggle2.classList.add('pending'); }
        } else {
          // 蓝牙要走真实配对流程
          if (!navigator.bluetooth) {
            showAlert('当前浏览器不支持蓝牙，请用 Edge 或 Chrome 并打开蓝牙后重试', 'warn', '&#x26A0;');
            return;
          }
          var btDevice = await navigator.bluetooth.requestDevice({ acceptAllDevices: true });
          if (!btDevice || !btDevice.gatt) {
            showAlert('未识别到蓝牙设备，请确认设备已开机且靠近本机', 'warn', '&#x26A0;');
            return;
          }
          await btDevice.gatt.connect();
          appState.permissions.bluetooth = 'granted';
          const btToggle = document.querySelector('[data-perm="bluetooth"]');
          if (btToggle) btToggle.classList.add('active');
          appState.connectedDevices[dev] = true;
        }
      }


      // 先更新界面再持久化，点击后马上能看到状态变化
      refreshDeviceCards();
      refreshPermissionToggles();
      refreshMonitorDeviceSelector();
      updateHeaderDeviceCount();
      showAlert(def.name + ' 已连接', 'info', '&#x2705;');
      await dbPut('settings', { key:'connectedDevices', data: appState.connectedDevices });
      await dbPut('settings', { key:'permissions', data: appState.permissions });
    } catch(err) {
      console.warn('Device connection failed:', dev, err);
      if (err.name === 'NotFoundError' || err.name === 'CancelError') {
        // 用户没选设备或取消了选择，保持未连接状态
        showAlert(def.name + ' 未选择设备，连接已取消', 'info', '&#x2705;');
      } else if (err.name !== 'NotAllowedError') {
        showAlert('连接失败：' + (err.message || err.name), 'danger', '&#x26A0;');
      }
    }
  }


// 本机摄像头存在性检测，缺失视为未连接
  async function detectCameraExists() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return true;
    try {
      var infos = await navigator.mediaDevices.enumerateDevices();
      return infos.some(function(i) { return i.kind === 'videoinput'; });
    } catch(e) {
      // 设备列表为空时按有摄像头处理，防误拦截
      return true;
    }
  }



  // 设置页设备列表
  function refreshSettingsDeviceList() {
    const container = document.getElementById('settings-device-list');
    if (!container) return;
    container.innerHTML = '';
    Object.keys(DEVICE_DEFS).forEach(dev => {
      const def = DEVICE_DEFS[dev];
      const item = document.createElement('div');
      item.className = 'settings-device-item';
      item.innerHTML = `
        <div class="settings-device-info">
          <span class="sdi-icon">${def.icon}</span>
          <div>
            <div class="sdi-name">${def.name}</div>
            <div class="sdi-desc">${def.desc}</div>
          </div>
        </div>
        <div class="toggle-switch ${appState.devices[dev] ? 'active' : ''}" data-settings-device-toggle="${dev}"></div>
      `;
      container.appendChild(item);
    });


    container.querySelectorAll('[data-settings-device-toggle]').forEach(toggle => {
      toggle.addEventListener('click', async () => {
        const dev = toggle.dataset.settingsDeviceToggle;
        appState.devices[dev] = !appState.devices[dev];
        await dbPut('settings', { key:'devices', data: appState.devices });
        if (appState.devices[dev]) {
          toggle.classList.add('active');
          toggle.style.background = '';
        } else {
          toggle.classList.remove('active');
          toggle.style.background = 'var(--muted)';
        }
        refreshDeviceCards();
        refreshMonitorDeviceSelector();
        if (!appState.devices[dev] && appState.connectedDevices[dev]) {
          appState.connectedDevices[dev] = false;
          await dbPut('settings', { key:'connectedDevices', data: appState.connectedDevices });
        }
      });
    });
  }


  // 权限
  document.querySelectorAll('[data-perm]').forEach(toggle => {
    toggle.addEventListener('click', async () => {
      const perm = toggle.dataset.perm;
      const errEl = document.getElementById('perm-error-' + perm);
      if (errEl) { errEl.classList.remove('show'); errEl.textContent = ''; }



      // 已授权再点就是关闭权限
      if (appState.permissions[perm] === 'granted') {
        appState.permissions[perm] = 'denied';
        if (perm === 'camera') appState.permissions.cameraManualOff = true;
        toggle.classList.remove('active');
        await dbPut('settings', { key:'permissions', data: appState.permissions });
        // 关摄像头权限时，把正在跑的监测一起停掉
        if (perm === 'camera' && appState.monitorActive) {
          try { stopMonitoring(); } catch(e) { console.warn('停止监测失败:', e); }
          showAlert('摄像头权限已关闭，监测已自动停止', 'warn', '&#x26A0;');
        }
        return;
      }


      try {
        if (perm === 'camera') {
          showModal('请求摄像头权限', '用眼健康实时监测系统需要使用摄像头来监测您的用眼健康状况。确认后将向浏览器请求摄像头访问权限。', '允许访问', false, async function() {
            try {
              const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
              const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: isMobile ? { ideal: 720, max: 1280 } : { ideal: 640, max: 1920 }, height: isMobile ? { ideal: 960, max: 1280 } : { ideal: 480, max: 1080 } }
              });
              stream.getTracks().forEach(t => t.stop());
              appState.permissions.camera = 'granted';
              appState.permissions.cameraManualOff = false;
              toggle.classList.add('active');
              await dbPut('settings', { key:'permissions', data: appState.permissions });
              showAlert('摄像头权限已开启', 'info', '&#x2705;');
            } catch(err) {
              if (err.name === 'NotAllowedError' || err.name === 'NotFoundError') {
                errEl.textContent = '用户取消了授权或浏览器不支持此API';
              } else {
                errEl.textContent = '错误：' + (err.message || err.name);
              }
              errEl.classList.add('show');
            }
          });
        } else if (perm === 'bluetooth') {
          // 发起真实蓝牙配对请求
          const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
          if (!navigator.bluetooth) {
            errEl.textContent = isIOS ? 'iOS设备不支持Web Bluetooth API，请使用Android或桌面Chrome/Edge' : '您的浏览器不支持Web Bluetooth，请使用Chrome/Edge最新版';
            errEl.classList.add('show');
            return;
          }
          try {
            console.log('[权限] 请求蓝牙设备...');
            await navigator.bluetooth.requestDevice({ acceptAllDevices: true });
            appState.permissions.bluetooth = 'granted';
            toggle.classList.add('active');
            showAlert('蓝牙权限已授权', 'info', '&#x2705;');
          } catch (btErr) {
            appState.permissions.bluetooth = 'denied';
            await dbPut('settings', { key:'permissions', data: appState.permissions });
            console.warn('[权限] 蓝牙请求失败:', btErr.name, btErr.message);
            if (btErr.name === 'NotAllowedError') {
              errEl.textContent = '用户取消了蓝牙设备选择';
            } else if (btErr.name === 'SecurityError') {
              errEl.textContent = '当前环境不支持蓝牙请求（请使用 HTTPS 或 localhost）';
            } else {
              errEl.textContent = '蓝牙请求失败：' + (btErr.message || btErr.name);
            }
            errEl.classList.add('show');
            toggle.classList.remove('active');
            return;
          }
        } else if (perm === 'usb') {
          // USB 走串口真实权限
          const isMobilePerm = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
          if (!navigator.serial) {
            errEl.textContent = isMobilePerm ? '移动设备不支持Web Serial API，请使用桌面Chrome/Edge' : '您的浏览器不支持Web Serial，请使用Chrome/Edge最新版';
            errEl.classList.add('show');
            return;
          }
          try {
            console.log('[权限] 请求USB端口...');
            await navigator.serial.requestPort();
            appState.permissions.usb = 'granted';
            toggle.classList.add('active');
            showAlert('USB权限已授权', 'info', '&#x2705;');
          } catch (usbErr) {
            appState.permissions.usb = 'denied';
            await dbPut('settings', { key:'permissions', data: appState.permissions });
            console.warn('[权限] USB请求失败:', usbErr.name, usbErr.message);
            if (usbErr.name === 'NotAllowedError') {
              errEl.textContent = '用户取消了USB端口选择';
            } else if (usbErr.name === 'SecurityError') {
              errEl.textContent = '当前环境不支持USB请求（请使用 HTTPS 或 localhost）';
            } else {
              errEl.textContent = 'USB请求失败：' + (usbErr.message || usbErr.name);
            }
            errEl.classList.add('show');
            toggle.classList.remove('active');
            return;
          }
        } else if (perm === 'notification') {
          // 点击时请求通知权限
          var currentPerm = (typeof Notification !== 'undefined') ? Notification.permission : 'denied';
          if (currentPerm === 'granted') {
            // 已授权的不会收回，只关自动请求
            appState.permissions.autoRequestNotification = !appState.permissions.autoRequestNotification;
            if (appState.permissions.autoRequestNotification) {
              toggle.classList.add('active');
            } else {
              toggle.classList.remove('active');
              errEl.textContent = '已关闭通知（可在浏览器设置中重新开启）';
              errEl.classList.add('show');
            }
          } else if (currentPerm === 'default') {
            appState.permissions.autoRequestNotification = true;
            var notifResult2;
            if ((typeof Notification !== 'undefined') && typeof Notification.requestPermission === 'function') {
              var req2 = Notification.requestPermission();
              if (req2 && typeof req2.then === 'function') {
                notifResult2 = await req2;
              } else {
                notifResult2 = req2;
              }
            }
            appState.permissions.notification = notifResult2 || 'default';
            if (notifResult2 === 'granted') {
              toggle.classList.add('active');
              errEl.textContent = '桌面通知已开启！离开页面时会收到提醒';
              errEl.classList.add('show');
              try { new Notification('用眼健康实时监测系统', { body: '通知已开启，离开页面时将提醒您', icon: '', tag: 'test' }); } catch(e) {}
            } else {
              toggle.classList.remove('active');
              errEl.textContent = '通知权限被拒绝，请在浏览器地址栏左侧重新允许';
              errEl.classList.add('show');
            }
          } else {
            errEl.textContent = '通知权限已被浏览器拒绝，请在浏览器设置中重新允许通知';
            errEl.classList.add('show');
            toggle.classList.remove('active');
          }
        }
        await dbPut('settings', { key:'permissions', data: appState.permissions });
      } catch(err) {
        console.warn('Permission denied:', perm, err);
        toggle.classList.remove('active');
        if (err.name === 'NotAllowedError' || err.name === 'NotFoundError') {
          errEl.textContent = '用户取消了授权或浏览器不支持此API';
        } else {
          errEl.textContent = '错误：' + (err.message || err.name);
        }
        errEl.classList.add('show');
      }
    });
  });



  // 浏览器里已授权的摄像头，应用侧不必再引导一次
  // 用户手动关掉的权限（cameraManualOff）优先，不被浏览器状态覆盖
  async function syncCameraPermission() {
    if (!navigator.permissions || !navigator.permissions.query) return;
    var status;
    try {
      status = await navigator.permissions.query({ name: 'camera' });
    } catch (e) { return; }
    function apply(state) {
      if (appState.permissions.cameraManualOff) return;
      var next = state === 'granted' ? 'granted' : (state === 'denied' ? 'denied' : 'prompt');
      if (appState.permissions.camera === next) return;
      appState.permissions.camera = next;
      dbPut('settings', { key:'permissions', data: appState.permissions });
      refreshPermissionToggles();
    }
    apply(status.state);
    // 用户在地址栏改了权限，状态随之更新
    status.onchange = function() { apply(status.state); };
  }


  function refreshPermissionToggles() {
    Object.keys(appState.permissions).forEach(perm => {
      const toggle = document.getElementById('perm-toggle-' + perm);
      if (!toggle) return;
      if (perm === 'notification') {
        // 以浏览器实际状态为准
        var actualPerm = (typeof Notification !== 'undefined') ? Notification.permission : 'denied';
        toggle.classList.toggle('active', actualPerm === 'granted' && appState.permissions.autoRequestNotification !== false);
      } else if (perm !== 'autoRequestNotification') {
        toggle.classList.toggle('active', appState.permissions[perm] === 'granted');
      }
    });
  }


  // 场景模式
  document.getElementById('scene-mode-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.scene-mode-btn');
    if (!btn) return;
    const scene = btn.dataset.scene;
    appState.scene = scene;
    document.querySelectorAll('.scene-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.scene === scene));
    applyScenePreset(scene);
  });


  function applyScenePreset(scene, opts) {
    const preset = SCENE_PRESETS[scene];
    if (!preset) return;
    // 视距阈值按当前设备折算：办公 45cm，手机上就是 29cm，平板上 36cm
    var ds = (typeof deviceDistanceScale === 'function') ? deviceDistanceScale() : 1;
    var sceneDist = Math.max(20, Math.round(preset.dist * ds));
    var sceneDistWarn = Math.max(sceneDist + 1, Math.round(preset.distWarn * ds));
    document.getElementById('scene-current-name').textContent = preset.name;
    if (scene === 'custom') {
      // 自定义模式沿用当前设备这一套阈值
      const t = appState.thresholds;
      document.getElementById('scene-threshold-dist').textContent = t.distance + 'cm';
      document.getElementById('scene-threshold-time').textContent = t.interval + '分钟';
      document.getElementById('scene-threshold-blink').textContent = t.blink + '次/min';
      // 点「自定义」按钮时切到设置页让用户自己设阈值；启动恢复时传 nav:false 不跳页
      if (!opts || opts.nav !== false) {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('page-settings').classList.add('active');
        const settingsNav = document.querySelector('.nav-item[data-page="settings"]');
        if (settingsNav) settingsNav.classList.add('active');
      }
    } else {
      document.getElementById('scene-threshold-dist').textContent = sceneDist + 'cm';
      document.getElementById('scene-threshold-time').textContent = preset.time + '分钟';
      document.getElementById('scene-threshold-blink').textContent = preset.blink + '次/min';
      appState.thresholds.distance = sceneDist;
      appState.thresholds.distanceWarn = sceneDistWarn;
      appState.thresholds.interval = preset.time * 60;
      appState.thresholds.intervalMin = preset.time;
      appState.thresholds.intervalSec = 0;
      appState.thresholds.blink = preset.blink;
      appState.thresholds.blinkWarn = preset.blinkWarn;
      document.getElementById('slider-distance').value = sceneDist;
      document.getElementById('slider-distance-val').textContent = sceneDist + 'cm';
      var distWarnEl = document.getElementById('slider-distance-warn');
      if (distWarnEl) { distWarnEl.value = sceneDistWarn; document.getElementById('slider-distance-warn-val').textContent = sceneDistWarn + 'cm'; }
      var intMinEl = document.getElementById('setting-interval-min');
      var intSecEl = document.getElementById('setting-interval-sec');
      if (intMinEl) intMinEl.value = preset.time;
      if (intSecEl) intSecEl.value = 0;
      document.getElementById('slider-blink').value = preset.blink;
      document.getElementById('slider-blink-val').textContent = preset.blink + '次/min';
      var blinkWarnEl = document.getElementById('slider-blink-warn');
      if (blinkWarnEl) { blinkWarnEl.value = preset.blinkWarn; document.getElementById('slider-blink-warn-val').textContent = preset.blinkWarn + '次/min'; }
      var ps = document.getElementById('slider-posture');
      var pw = document.getElementById('slider-posture-warn');
      if (ps) { ps.value = appState.thresholds.posture; document.getElementById('slider-posture-val').textContent = appState.thresholds.posture + '°'; }
      if (pw) { pw.value = appState.thresholds.postureWarn; document.getElementById('slider-posture-warn-val').textContent = appState.thresholds.postureWarn + '°'; }
      // 预设也要落盘到当前设备那一套，否则刷新后设备 B 的阈值还是旧的
      persistThresholds();
    }
    dbPut('settings', { key: 'scene', data: appState.scene });
  }


  // 阈值滑块
  document.getElementById('slider-distance').addEventListener('input', (e) => {
    const v = parseInt(e.target.value);
    document.getElementById('slider-distance-val').textContent = v + 'cm';
    appState.thresholds.distance = v;
    document.getElementById('scene-threshold-dist').textContent = v + 'cm';
    // bad 调高之后 warn 得跟上
    const warnEl = document.getElementById('slider-distance-warn');
    if (warnEl && +warnEl.value < v) {
      warnEl.value = v;
      appState.thresholds.distanceWarn = v;
      document.getElementById('slider-distance-warn-val').textContent = v + 'cm';
    }
  });
  document.getElementById('slider-distance-warn').addEventListener('input', (e) => {
    const v = +e.target.value;
    // 拖到 bad 以下时回弹到下限
    const badEl = document.getElementById('slider-distance');
    if (badEl && v < +badEl.value) {
      e.target.value = +badEl.value;
      appState.thresholds.distanceWarn = +badEl.value;
      document.getElementById('slider-distance-warn-val').textContent = +badEl.value + 'cm';
      return;
    }
    appState.thresholds.distanceWarn = v;
    document.getElementById('slider-distance-warn-val').textContent = v + 'cm';
  });
  document.getElementById('setting-interval-min').addEventListener('input', (e) => {
    const v = parseInt(e.target.value) || 0;
    appState.thresholds.intervalMin = v;
    appState.thresholds.interval = v * 60 + appState.thresholds.intervalSec;
    const totalSec = appState.thresholds.interval;
    document.getElementById('scene-threshold-time').textContent = Math.floor(totalSec / 60) + '分' + (totalSec % 60) + '秒';
  });
  document.getElementById('setting-interval-sec').addEventListener('input', (e) => {
    const v = parseInt(e.target.value) || 0;
    appState.thresholds.intervalSec = v;
    appState.thresholds.interval = appState.thresholds.intervalMin * 60 + v;
    const totalSec = appState.thresholds.interval;
    document.getElementById('scene-threshold-time').textContent = Math.floor(totalSec / 60) + '分' + (totalSec % 60) + '秒';
  });
  document.getElementById('slider-blink').addEventListener('input', (e) => {
    const v = parseInt(e.target.value);
    document.getElementById('slider-blink-val').textContent = v + '次/min';
    appState.thresholds.blink = v;
    document.getElementById('scene-threshold-blink').textContent = v + '次/min';
    // 眨眼阈值同样处理
    const warnEl = document.getElementById('slider-blink-warn');
    if (warnEl && +warnEl.value < v) {
      warnEl.value = v;
      appState.thresholds.blinkWarn = v;
      document.getElementById('slider-blink-warn-val').textContent = v + '次/min';
    }
  });
  document.getElementById('slider-blink-warn').addEventListener('input', (e) => {
    const v = +e.target.value;
    // 超了就拉回 bad 的值
    const badEl = document.getElementById('slider-blink');
    if (badEl && v < +badEl.value) {
      e.target.value = +badEl.value;
      appState.thresholds.blinkWarn = +badEl.value;
      document.getElementById('slider-blink-warn-val').textContent = +badEl.value + '次/min';
      return;
    }
    appState.thresholds.blinkWarn = v;
    document.getElementById('slider-blink-warn-val').textContent = v + '次/min';
  });
  // 坐姿阈值滑块
  function syncPostureSlider() {
    const v = parseInt(document.getElementById('slider-posture').value);
    const warnEl = document.getElementById('slider-posture-warn');
    document.getElementById('slider-posture-val').textContent = v + '°';
    appState.thresholds.posture = v;
    // 坐姿同样处理
    if (warnEl && parseInt(warnEl.value) < v) {
      warnEl.value = v;
      document.getElementById('slider-posture-warn-val').textContent = v + '°';
      appState.thresholds.postureWarn = v;
    }
  }
  function syncPostureWarnSlider() {
    const v = parseInt(document.getElementById('slider-posture-warn').value);
    const badEl = document.getElementById('slider-posture');
    document.getElementById('slider-posture-warn-val').textContent = v + '°';
    if (badEl && v < parseInt(badEl.value)) {
      const clamped = parseInt(badEl.value);
      document.getElementById('slider-posture-warn').value = clamped;
      document.getElementById('slider-posture-warn-val').textContent = clamped + '°';
      appState.thresholds.postureWarn = clamped;
      return;
    }
    appState.thresholds.postureWarn = v;
  }



  document.getElementById('slider-ear').addEventListener('input', (e) => {
    const v = parseInt(e.target.value);
    document.getElementById('slider-ear-val').textContent = '0.' + String(v).padStart(2, '0');
    appState.thresholds.ear = v;
  });


  ['slider-distance', 'slider-distance-warn', 'slider-blink', 'slider-blink-warn', 'slider-posture', 'slider-posture-warn', 'slider-ear'].forEach(id => {
    document.getElementById(id).addEventListener('change', async () => {
      // 手动拖过阈值就算自定义模式，否则刷新后会被场景预设覆盖回去
      if (appState.scene !== 'custom') {
        appState.scene = 'custom';
        document.querySelectorAll('.scene-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.scene === 'custom'));
        var scName = document.getElementById('scene-current-name');
        if (scName && SCENE_PRESETS.custom) scName.textContent = SCENE_PRESETS.custom.name;
        dbPut('settings', { key: 'scene', data: 'custom' });
      }
      persistThresholds();
    });
  });


  // 设置保存与取消
  let settingsBackup = null;


  function backupSettings() {
    settingsBackup = JSON.parse(JSON.stringify(appState.thresholds));
    settingsBackup._alertSound = appState.alertSound;
    settingsBackup._alertPersistDuration = appState.alertPersistDuration;
    settingsBackup._alertDurationDistance = appState.alertDurationDistance;
    settingsBackup._alertDurationPosture = appState.alertDurationPosture;
    settingsBackup._alertDurationBlink = appState.alertDurationBlink;
    settingsBackup._remindGapSec = appState.remindGapSec;
  }


  function cancelSettings() {
    if (!settingsBackup) { showAlert('没有需要恢复的设置', 'info'); return; }
    appState.thresholds = { distance: settingsBackup.distance, distanceWarn: settingsBackup.distanceWarn, intervalMin: settingsBackup.intervalMin, intervalSec: settingsBackup.intervalSec, interval: settingsBackup.interval, blink: settingsBackup.blink, blinkWarn: settingsBackup.blinkWarn, posture: settingsBackup.posture, postureWarn: settingsBackup.postureWarn, ear: settingsBackup.ear, alertDuration: settingsBackup.alertDuration };
    if (appState.thresholdsByDevice) appState.thresholdsByDevice[deviceKind()] = appState.thresholds;
    appState.alertSound = settingsBackup._alertSound;
    appState.alertPersistDuration = settingsBackup._alertPersistDuration;
    appState.alertDurationDistance = settingsBackup._alertDurationDistance;
    appState.alertDurationPosture = settingsBackup._alertDurationPosture;
    appState.alertDurationBlink = settingsBackup._alertDurationBlink;
    appState.remindGapSec = settingsBackup._remindGapSec;
    refreshSettingsUI();
    showAlert('设置已恢复为上次保存的值', 'info');
  }

  async function saveSettings() {
    const distSlider = document.getElementById('slider-distance');
    const intervalMinEl = document.getElementById('setting-interval-min');
    const intervalSecEl = document.getElementById('setting-interval-sec');
    const blinkSlider = document.getElementById('slider-blink');
    const earSlider = document.getElementById('slider-ear');
    if (distSlider) appState.thresholds.distance = +distSlider.value;
    if (intervalMinEl) appState.thresholds.intervalMin = +intervalMinEl.value;
    if (intervalSecEl) appState.thresholds.intervalSec = +intervalSecEl.value;
    appState.thresholds.interval = appState.thresholds.intervalMin * 60 + appState.thresholds.intervalSec;
    if (blinkSlider) appState.thresholds.blink = +blinkSlider.value;
    if (earSlider) appState.thresholds.ear = +earSlider.value;
    const distWarnSlider = document.getElementById('slider-distance-warn');
    const blinkWarnSlider = document.getElementById('slider-blink-warn');
    const postureSlider = document.getElementById('slider-posture');
    const postureWarnSlider = document.getElementById('slider-posture-warn');
    if (distWarnSlider) appState.thresholds.distanceWarn = +distWarnSlider.value;
    if (blinkWarnSlider) appState.thresholds.blinkWarn = +blinkWarnSlider.value;
    if (postureSlider) appState.thresholds.posture = +postureSlider.value;
    if (postureWarnSlider) appState.thresholds.postureWarn = +postureWarnSlider.value;



    if (appState.thresholdsByDevice) appState.thresholdsByDevice[deviceKind()] = appState.thresholds;
    await dbPut('settings', { key: 'thresholds', data: appState.thresholds });
    if (appState.thresholdsByDevice) await dbPut('settings', { key: 'thresholdsByDevice', data: appState.thresholdsByDevice });
    await dbPut('settings', { key: 'alertSound', value: appState.alertSound });
    await dbPut('settings', { key: 'restReminder', value: appState.restReminder });
    await dbPut('settings', { key: 'alertPersistDuration', value: appState.alertPersistDuration });
    await dbPut('settings', { key: 'alertDurationDistance', value: appState.alertDurationDistance });
    await dbPut('settings', { key: 'alertDurationPosture', value: appState.alertDurationPosture });
    await dbPut('settings', { key: 'alertDurationBlink', value: appState.alertDurationBlink });
    const remindGapEl = document.getElementById('setting-remind-gap-sec');
    if (remindGapEl) appState.remindGapSec = Math.min(600, Math.max(10, +remindGapEl.value || 30));
    await dbPut('settings', { key: 'remindGapSec', value: appState.remindGapSec });


    settingsBackup = JSON.parse(JSON.stringify(appState.thresholds));
    settingsBackup._alertSound = appState.alertSound;
    settingsBackup._alertPersistDuration = appState.alertPersistDuration;
    settingsBackup._alertDurationDistance = appState.alertDurationDistance;
    settingsBackup._alertDurationPosture = appState.alertDurationPosture;
    settingsBackup._alertDurationBlink = appState.alertDurationBlink;
    settingsBackup._remindGapSec = appState.remindGapSec;


    showAlert('设置已保存', 'success');
  }


  function refreshSettingsUI() {
    const distSlider = document.getElementById('slider-distance');
    const distVal = document.getElementById('slider-distance-val');
    if (distSlider) distSlider.value = appState.thresholds.distance;
    if (distVal) distVal.textContent = appState.thresholds.distance + 'cm';


    const intervalMinEl = document.getElementById('setting-interval-min');
    const intervalSecEl = document.getElementById('setting-interval-sec');
    if (intervalMinEl) intervalMinEl.value = appState.thresholds.intervalMin;
    if (intervalSecEl) intervalSecEl.value = appState.thresholds.intervalSec;
    const remindGapEl = document.getElementById('setting-remind-gap-sec');
    if (remindGapEl) remindGapEl.value = appState.remindGapSec || 30;


    const blinkSlider = document.getElementById('slider-blink');
    const blinkVal = document.getElementById('slider-blink-val');
    if (blinkSlider) blinkSlider.value = appState.thresholds.blink;
    if (blinkVal) blinkVal.textContent = appState.thresholds.blink + '次/min';


    const earSlider = document.getElementById('slider-ear');
    const earVal = document.getElementById('slider-ear-val');
    if (earSlider) earSlider.value = appState.thresholds.ear;
    if (earVal) earVal.textContent = '0.' + String(appState.thresholds.ear).padStart(2, '0');


    const distWarnSlider = document.getElementById('slider-distance-warn');
    const distWarnVal = document.getElementById('slider-distance-warn-val');
    if (distWarnSlider) distWarnSlider.value = appState.thresholds.distanceWarn;
    if (distWarnVal) distWarnVal.textContent = appState.thresholds.distanceWarn + 'cm';



    const blinkWarnSlider = document.getElementById('slider-blink-warn');
    const blinkWarnVal = document.getElementById('slider-blink-warn-val');
    if (blinkWarnSlider) blinkWarnSlider.value = appState.thresholds.blinkWarn;
    if (blinkWarnVal) blinkWarnVal.textContent = appState.thresholds.blinkWarn + '次/min';


    const postureSlider = document.getElementById('slider-posture');
    const postureVal = document.getElementById('slider-posture-val');
    if (postureSlider) postureSlider.value = appState.thresholds.posture;
    if (postureVal) postureVal.textContent = appState.thresholds.posture + '°';


    const postureWarnSlider = document.getElementById('slider-posture-warn');
    const postureWarnVal = document.getElementById('slider-posture-warn-val');
    if (postureWarnSlider) postureWarnSlider.value = appState.thresholds.postureWarn;
    if (postureWarnVal) postureWarnVal.textContent = appState.thresholds.postureWarn + '°';

    // 阈值说明：标明当前是哪台设备的阈值
    var hintEl = document.getElementById('threshold-device-hint');
    if (hintEl) {
      var dk = deviceKind();
      var dkName = dk === 'phone' ? '手机' : (dk === 'tablet' ? '平板' : '桌面');
      hintEl.textContent = '当前设备：' + dkName + '。手机 / 平板 / 桌面各存一套阈值，切换设备会用各自那一套';
    }



    const soundToggle = document.getElementById('setting-alert-sound');
    if (soundToggle) {
      soundToggle.classList.toggle('active', appState.alertSound);
    }
    const restToggleEl = document.getElementById('toggle-rest-reminder');
    if (restToggleEl) {
      restToggleEl.classList.toggle('active', !!appState.restReminder);
      if (!restToggleEl._bound) {
        restToggleEl._bound = true;
        restToggleEl.addEventListener('click', async function() {
          appState.restReminder = !appState.restReminder;
          restToggleEl.classList.toggle('active', appState.restReminder);
          await dbPut('settings', { key: 'restReminder', value: appState.restReminder });
          showAlert(appState.restReminder ? '休息提醒已开启' : '休息提醒已关闭', 'info', '&#x2705;');
        });
      }
    }



    const durSliderDist = document.getElementById('setting-alert-duration-distance');
    const durValDist = document.getElementById('alert-duration-distance-val');
    if (durSliderDist) durSliderDist.value = appState.alertDurationDistance;
    if (durValDist) durValDist.textContent = appState.alertDurationDistance + '秒';


    const durSliderPosture = document.getElementById('setting-alert-duration-posture');
    const durValPosture = document.getElementById('alert-duration-posture-val');
    if (durSliderPosture) durSliderPosture.value = appState.alertDurationPosture;
    if (durValPosture) durValPosture.textContent = appState.alertDurationPosture + '秒';


    const durSliderBlink = document.getElementById('setting-alert-duration-blink');
    const durValBlink = document.getElementById('alert-duration-blink-val');
    if (durSliderBlink) durSliderBlink.value = appState.alertDurationBlink;
    if (durValBlink) durValBlink.textContent = appState.alertDurationBlink + '秒';
  }



  // 存储占用
  async function refreshStorageInfo() {
    try {
      const sc = await dbCount('sessions');
      const ss = await dbCount('settings');
      const sc2 = await dbCount('calibration');
      document.getElementById('storage-count-sessions').textContent = sc;
      document.getElementById('storage-count-settings').textContent = ss;
      document.getElementById('storage-count-calibration').textContent = sc2;
    } catch(err) { console.warn('Storage info error:', err); }
    refreshPersistStatus();
  }



  // 申请持久化权限，防存储被清理为临时数据
  async function requestPersistStorage() {
    if (!navigator.storage || !navigator.storage.persist) {
      showAlert('当前浏览器不支持长期保存申请，建议定期导出备份', 'warn', '&#x26A0;');
      return;
    }
    try {
      var granted = await navigator.storage.persist();
      showAlert(granted ? '已申请长期保存，浏览器不会随意清理数据' : '浏览器暂未同意长期保存，建议定期导出备份', granted ? 'info' : 'warn', granted ? '&#x2705;' : '&#x26A0;');
      refreshPersistStatus();
    } catch(e) {
      showAlert('申请失败：' + e.message, 'danger', '&#x26A0;');
    }
  }


  async function refreshPersistStatus() {
    var el = document.getElementById('storage-persist-status');
    var btn = document.getElementById('btn-persist-data');
    if (!el) return;
    if (!navigator.storage || !navigator.storage.persisted) {
      el.textContent = '浏览器自动管理';
      if (btn) btn.style.display = 'none';
      return;
    }
    try {
      var p = await navigator.storage.persisted();
      el.textContent = p ? '已开启长期保存' : '暂未开启（可能被清理）';
      if (btn) btn.style.display = p ? 'none' : '';
    } catch(e) {
      el.textContent = '浏览器自动管理';
    }
  }


// 配置导入导出
  var persistBtn = document.getElementById('btn-persist-data');
  if (persistBtn) persistBtn.addEventListener('click', requestPersistStorage);


  // 监测记录导出成 CSV，方便用表格软件查看
  document.getElementById('btn-export-csv').addEventListener('click', async () => {
    try {
      var sessions = await dbGetAll('sessions');
      if (!sessions || !sessions.length) {
        showAlert('还没有监测记录可以导出', 'warn', '&#x26A0;');
        return;
      }
      sessions.sort(function(a, b) { return (a.timestamp || '') < (b.timestamp || '') ? -1 : 1; });
      var rows = [['记录时间', '距离(cm)', '眨眼频率(次/分)', 'EAR', '坐姿(度)']];
      sessions.forEach(function(s) {
        var ts = s.timestamp ? new Date(s.timestamp).toLocaleString('zh-CN') : '';
        rows.push([ts, s.distance, s.blinkRate, s.ear, s.posture]);
      });
      var csv = '\ufeff' + rows.map(function(r) {
        return r.map(function(c) {
          var v = (c === undefined || c === null) ? '' : String(c);
          return '"' + v.replace(/"/g, '""') + '"';
        }).join(',');
      }).join('\r\n');
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      var filename = 'eye-health-records-' + new Date().toISOString().slice(0, 10) + '.csv';
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
      showAlert('已导出 ' + sessions.length + ' 条记录', 'info', '&#x1F4C4;');
    } catch(err) {
      showAlert('导出CSV失败：' + err.message, 'danger', '&#x26A0;');
    }
  });


  document.getElementById('btn-export-data').addEventListener('click', async () => {
    try {
      const data = {
        _version: 1,
        _exportedAt: new Date().toISOString(),
        sessions: await dbGetAll('sessions'),
        settings: await dbGetAll('settings'),
        calibration: await dbGetAll('calibration')
      };
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type:'application/json' });
      const filename = 'eye-health-backup-' + new Date().toISOString().slice(0,10) + '.json';


      if (appState.exportFolderHandle) {
        try {
          const fileHandle = await appState.exportFolderHandle.getFileHandle(filename, { create:true });
          const writable = await fileHandle.createWritable();
          await writable.write(blob);
          await writable.close();
          showAlert('数据已导出到：' + appState.exportFolderHandle.name + '/' + filename, 'info', '&#x1F4BE;');
          return;
        } catch(err) {
          console.warn('Folder write failed, fallback to download:', err);
        }
      }
      // 未选目录时直接下载
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
      showAlert('数据已导出：' + filename, 'info', '&#x1F4BE;');
    } catch(err) {
      showAlert('导出失败：' + err.message, 'danger', '&#x26A0;');
    }
  });

  document.getElementById('btn-import-data').addEventListener('click', () => {
    document.getElementById('import-file-input').click();
  });



  document.getElementById('import-file-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';


    showModal('导入数据', '确定要导入 ' + file.name + ' 吗？当前数据不会被覆盖，导入数据将合并。', '开始导入', false, async () => {
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!data._version) throw new Error('无效的备份文件');
        let sessionCount = 0, settingCount = 0, calCount = 0;
        if (data.sessions && Array.isArray(data.sessions)) {
          for (const s of data.sessions) { await dbPut('sessions', s); sessionCount++; }
        }
        if (data.settings && Array.isArray(data.settings)) {
          for (const s of data.settings) { await dbPut('settings', s); settingCount++; }
        }
        if (data.calibration && Array.isArray(data.calibration)) {
          for (const c of data.calibration) { await dbPut('calibration', c); calCount++; }
        }
        showAlert('导入完成：' + sessionCount + ' 条监测、' + settingCount + ' 条设置、' + calCount + ' 条校准', 'info', '&#x2705;');
        await restoreAllSettings();
        refreshStorageInfo();
      } catch(err) {
        showAlert('导入失败：' + err.message, 'danger', '&#x26A0;');
      }
    });
  });


  // 目录选择
  document.getElementById('btn-pick-folder').addEventListener('click', async () => {
    if (!window.showDirectoryPicker) {
      showAlert('当前浏览器不支持文件夹选择 API，导出将使用浏览器默认下载位置', 'warn', '&#x26A0;');
      return;
    }
    try {
      const handle = await window.showDirectoryPicker({ mode:'readwrite' });
      appState.exportFolderHandle = handle;
      await dbPut('settings', { key:'exportFolder', data: { name: handle.name } });
      document.getElementById('export-folder-path').textContent = '已选择：' + handle.name;
      document.getElementById('btn-pick-folder').classList.add('selected');
      showAlert('导出文件夹已设置：' + handle.name, 'info', '&#x1F4C1;');
    } catch(err) {
      if (err.name !== 'AbortError') {
        showAlert('选择文件夹失败：' + err.message, 'danger', '&#x26A0;');
      }
    }
  });



  // 清除数据
  document.getElementById('btn-clear-all-data').addEventListener('click', () => {
    document.getElementById('clear-data-confirm').classList.add('show');
  });
  document.getElementById('btn-clear-cancel').addEventListener('click', () => {
    document.getElementById('clear-data-confirm').classList.remove('show');
  });
  document.getElementById('link-export-before-clear').addEventListener('click', () => {
    document.getElementById('btn-export-data').click();
  });



  document.getElementById('btn-clear-confirm').addEventListener('click', async () => {
    try {
      var scope = document.querySelector('input[name="clear-scope"]:checked');
      var clearMode = scope ? scope.value : 'sessions';


      if (clearMode === 'sessions') {
        await dbClear('sessions');
        document.getElementById('clear-data-confirm').classList.remove('show');
        showAlert('监测记录已清除，设置与授权信息已保留', 'info', '&#x1F5D1;');
      } else {
        // 清除所有数据，但先备份授权信息
        var proBackup = null, phoneBackup = null;
        try {
          var settingsAll = await dbGetAll('settings');
          settingsAll.forEach(function(s) {
            if (s.key === 'proLicense') proBackup = s.value;
            if (s.key === 'boundPhone') phoneBackup = s.value;
          });
        } catch(e) {}


        await dbClear('sessions');
        await dbClear('settings');
        await dbClear('calibration');



        if (proBackup) {
          await dbPut('settings', { key: 'proLicense', value: proBackup });
          appState.pro = proBackup;
          _proVerified = true;
        }
        if (phoneBackup) {
          await dbPut('settings', { key: 'boundPhone', value: phoneBackup });
        }


        document.getElementById('clear-data-confirm').classList.remove('show');
        // 清除隐私协议已接受标记，下次重新阅读
        localStorage.removeItem('eye_privacy_accepted');
        showAlert('所有数据已清除，请重新阅读用户协议', 'info', '&#x1F5D1;');
        // 重置默认值，授权信息保留
        Object.keys(DEVICE_DEFS).forEach(k => { appState.devices[k] = true; });
        appState.connectedDevices = {};
        appState.user = { nickname:'', role:'student', avatarColor:CONSTANTS.DEFAULT_AVATAR_GRADIENT, firstTime:true, avatarImage:'' };
        appState.thresholds = { distance:45, distanceWarn:55, intervalMin:20, intervalSec:0, interval:1200, blink:10, blinkWarn:15, posture:70, postureWarn:80, ear:22 };
        appState.remindGapSec = 30;
        appState.thresholdsByDevice = null;
        initThresholdsByDevice();
        autoConnectSelfDevice();
        appState.permissions = {};
        appState.exportFolderHandle = null;
        renderUserProfile();
        refreshDeviceCards();
        refreshPermissionToggles();
        refreshSettingsDeviceList();
        // 先显示隐私协议，确认后再进入欢迎面板
        showPrivacyNotice();
      }
      refreshStorageInfo();
    } catch(err) {
      showAlert('清除失败：' + err.message, 'danger', '&#x26A0;');
    }
  });



  document.getElementById('btn-clear-browser-cache').addEventListener('click', () => {
    showAlert('请手动操作：按 Ctrl+Shift+Delete 打开浏览器清除缓存面板，或在浏览器设置中清除浏览数据', 'warn', '&#x1F4DD;');
  });


  // 监测设备选择
  function refreshMonitorDeviceSelector() {
    const container = document.getElementById('monitor-device-selector');
    container.innerHTML = '';
    let hasAvailable = false;
    Object.keys(DEVICE_DEFS).forEach(dev => {
      const def = DEVICE_DEFS[dev];
      const enabled = appState.devices[dev];
      const connected = appState.connectedDevices[dev];
      const selected = appState.selectedMonitorDevice === dev;
      const chip = document.createElement('div');
      let statusClass = 'device-chip';
      let statusIcon = '';
      let clickHandler = null;
      if (!enabled) {
        statusClass += ' disabled';
        statusIcon = ' <span style="font-size:10px;color:var(--muted);opacity:0.6;">(已禁用)</span>';
      } else if (connected || (def.connType === 'camera')) {
        // camera 类设备选中就能用，不用先连
        statusClass += selected ? ' active' : (connected ? ' connected' : ' available');
        hasAvailable = true;
        statusIcon = selected ? '<span class="device-check">&#x2713;</span>' : (connected ? ' <span style="font-size:10px;color:var(--success);">●</span>' : ' <span style="font-size:10px;color:var(--muted);">○</span>');
        clickHandler = function() {
          appState.selectedMonitorDevice = dev;
          dbPut('settings', { key:'selectedMonitorDevice', value: dev });
          // 换设备就换它自己的那套阈值
          applyThresholdsForDevice();
          refreshMonitorDeviceSelector();
        };
      } else {
        statusClass += ' available';
        hasAvailable = true;
        statusIcon = ' <span style="font-size:10px;color:var(--muted);">○</span>';
        clickHandler = function() {
          connectDevice(dev);
        };
      }
      chip.className = statusClass;
      chip.dataset.device = dev;
      chip.innerHTML = '<span class="device-icon">' + def.icon + '</span>' + def.name + statusIcon;
      if (clickHandler) {
        chip.addEventListener('click', clickHandler);
      } else {
        chip.style.cursor = 'not-allowed';
        chip.style.opacity = '0.5';
      }
      container.appendChild(chip);
    });
    const titleEl = document.getElementById('monitor-device-title');
    if (titleEl) titleEl.textContent = '所有设备（点击选择或连接）';
  }



  // 实时监测

  // 恢复设置
  async function restoreAllSettings() {
    try {
      const userRec = await dbGet('settings', 'user');
      if (userRec && userRec.data) {
        appState.user = { ...appState.user, ...userRec.data };
      }
      const devicesRec = await dbGet('settings', 'devices');
      if (devicesRec && devicesRec.data) { appState.devices = devicesRec.data; }
      // 恢复上次选择的监测设备
      const selectedDevRec = await dbGet('settings', 'selectedMonitorDevice');
      if (selectedDevRec && selectedDevRec.value) { appState.selectedMonitorDevice = selectedDevRec.value; }
      // 连接状态不跨刷新保留，每次重连
      const permRec = await dbGet('settings', 'permissions');
      if (permRec && permRec.data) { appState.permissions = permRec.data; }
      const thresholdsRec = await dbGet('settings', 'thresholds');
      if (thresholdsRec && thresholdsRec.data) { appState.thresholds = thresholdsRec.data; }
      const thresholdsByDeviceRec = await dbGet('settings', 'thresholdsByDevice');
      if (thresholdsByDeviceRec && thresholdsByDeviceRec.data) { appState.thresholdsByDevice = thresholdsByDeviceRec.data; }
      // 兼容旧版：旧「提醒间隔」默认 30 秒，既当连续用眼提醒间隔又当重复提醒间隔。
      // 新版拆成两个设置：连续用眼提醒间隔（默认 20 分钟）+ 持续异常重复提醒间隔（默认 30 秒）。
      (function() {
        var _oldInt = (appState.thresholds && typeof appState.thresholds.interval === 'number') ? appState.thresholds.interval : 0;
        var _migT = function(t) {
          if (t && typeof t.interval === 'number' && t.interval > 0 && t.interval < 120) {
            t.intervalMin = 20; t.intervalSec = 0; t.interval = 1200;
          } else if (t && !(t.interval > 0)) {
            t.intervalMin = 20; t.intervalSec = 0; t.interval = 1200;
          }
        };
        _migT(appState.thresholds);
        if (appState.thresholdsByDevice) {
          for (var _dk in appState.thresholdsByDevice) {
            if (appState.thresholdsByDevice.hasOwnProperty(_dk)) _migT(appState.thresholdsByDevice[_dk]);
          }
        }
        if (_oldInt > 0 && _oldInt < 120) appState.remindGapSec = Math.min(600, Math.max(10, _oldInt));
      })();
      // warn 阈值缺失时按比例推算
      if (!appState.thresholds.distanceWarn) appState.thresholds.distanceWarn = appState.thresholds.distance + 10;
      if (!appState.thresholds.blinkWarn) appState.thresholds.blinkWarn = appState.thresholds.blink + 5;
      const sceneRec = await dbGet('settings', 'scene');
      if (sceneRec && sceneRec.data) { appState.scene = sceneRec.data; }
      const eyeModeRec = await dbGet('settings', 'eyeMode');
      if (eyeModeRec && eyeModeRec.data !== undefined) { appState.eyeMode = eyeModeRec.data; }
      const calDataRec = await dbGet('settings', 'calibrationData');
      if (calDataRec && calDataRec.data) { appState.calibrationData = calDataRec.data; }
      // 恢复声音和持续时长设置
      const alertSoundSetting = await dbGet('settings', 'alertSound');
      if (alertSoundSetting) appState.alertSound = alertSoundSetting.value;
      const restReminderSetting = await dbGet('settings', 'restReminder');
      if (restReminderSetting) appState.restReminder = restReminderSetting.value;
      const alertDurSetting = await dbGet('settings', 'alertPersistDuration');
      if (alertDurSetting) appState.alertPersistDuration = alertDurSetting.value;
      const remindGapSetting = await dbGet('settings', 'remindGapSec');
      if (remindGapSetting && remindGapSetting.value) appState.remindGapSec = Math.min(600, Math.max(10, remindGapSetting.value));
      // 恢复指定的摄像头设备
      const camDevRec = await dbGet('settings', 'cameraDeviceId');
      if (camDevRec && camDevRec.value) appState.cameraDeviceId = camDevRec.value;
      // 恢复「横屏模式」开关
      const landscapeModeRec = await dbGet('settings', 'landscapeMode');
      if (landscapeModeRec && landscapeModeRec.value) landscapeModeForced = true;
      updateOrientation();
      // 恢复授权状态
      const proRec = await dbGet('settings', 'proLicense');
      if (proRec && proRec.value) {
        appState.pro = proRec.value;
        if (appState.pro.planType !== 'lifetime' && appState.pro.expiresAt && Date.now() > appState.pro.expiresAt) {
          appState.pro = { activated: false, code: null, activatedAt: null, planType: null, expiresAt: null };
          dbPut('settings', { key: 'proLicense', value: appState.pro });
        }
      }
      // 免费版不联网，服务端授权校验已移除
      // 恢复免费时长
      const ftRec = await dbGet('settings', 'freeTimeUsage');
      if (ftRec && ftRec.value) {
        var today = _getTodayStrUTC8();
        if (ftRec.value.date === today) {
          appState.freeMinutesUsedToday = ftRec.value.minutes || 0;
          appState.freeMinutesDate = today;
        } else {
          appState.freeMinutesUsedToday = 0;
          appState.freeMinutesDate = today;
        }
      }
      const alertDurDist = await dbGet('settings', 'alertDurationDistance');
      if (alertDurDist) appState.alertDurationDistance = alertDurDist.value;
      const alertDurPosture = await dbGet('settings', 'alertDurationPosture');
      if (alertDurPosture) appState.alertDurationPosture = alertDurPosture.value;
      const alertDurBlink = await dbGet('settings', 'alertDurationBlink');
      if (alertDurBlink) appState.alertDurationBlink = alertDurBlink.value;
    } catch(err) { console.warn('Restore settings error:', err); }


    // 移动端适配
    if (IS_MOBILE) {
      // 禁用笔记本、硬件终端、USB传感器、蓝牙BLE
      ['laptop','hardware','usb-sensor','bt-le'].forEach(d => {
        appState.devices[d] = false;
      });
      appState.devices['phone'] = true;
    }
    if (IS_TABLET) {
      // 平板场景同样只留平板这一路
      ['laptop','hardware','usb-sensor','bt-le'].forEach(d => {
        appState.devices[d] = false;
      });
      appState.devices['tablet'] = true;
    }
    if (IS_MOBILE || IS_TABLET) {
      var phoneDesc = document.getElementById('desc-phone');
      var tabletDesc = document.getElementById('desc-tablet');
      if (phoneDesc) phoneDesc.textContent = '使用本机前置摄像头进行面部检测';
      if (tabletDesc) tabletDesc.textContent = '使用本机前置摄像头进行面部检测';
      ['laptop','hardware','usb-sensor','bt-le'].forEach(id => {
        var card = document.getElementById('card-' + id);
        if (card) card.style.display = 'none';
      });
    }
    // 移动端默认选择手机/平板作为监测设备
    if (IS_MOBILE && appState.devices['phone']) {
      appState.selectedMonitorDevice = 'phone';
    }
    if (IS_TABLET && appState.devices['tablet']) {
      appState.selectedMonitorDevice = 'tablet';
    }
    // 桌面端默认选择 laptop 作为监测设备
    if (!IS_MOBILE && !IS_TABLET && appState.devices['laptop']) {
      appState.selectedMonitorDevice = 'laptop';
    }
    // 手机/平板打开的就是本机摄像头，启动即视为已连接，不用再去设备卡片点一次
    autoConnectSelfDevice();
    // 阈值按设备分开：换上上面选定的设备的这一套
    initThresholdsByDevice();
    showPrivacyNotice();


    renderUserProfile();
    refreshDeviceCards();
    // 本地记录仍为 prompt、实际已授权的，一次性对齐
    await syncCameraPermission();
    refreshPermissionToggles();
    // 权限不在启动时请求，等用户点“开启监测”再要
    refreshSettingsUI();
    refreshSettingsDeviceList();
    refreshCameraSelect();
    refreshCalNotice();
    // 首次启动静默申请一次长期保存，被拒绝也不打扰
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persisted().then(function(p) {
        if (!p) navigator.storage.persist().catch(function() {});
      }).catch(function() {});
    }
    refreshMonitorDeviceSelector();
    updateProUI();



    document.querySelectorAll('.scene-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.scene === appState.scene));
    applyScenePreset(appState.scene, { nav: false });



    // 阈值回填滑块
    const t = appState.thresholds;



    restoreCalibration();
    document.getElementById('slider-distance').value = t.distance;
    document.getElementById('slider-distance-val').textContent = t.distance + 'cm';
    const dwSlider = document.getElementById('slider-distance-warn');
    const dwVal = document.getElementById('slider-distance-warn-val');
    if (dwSlider && appState.thresholds.distanceWarn) { dwSlider.value = appState.thresholds.distanceWarn; }
    if (dwVal && appState.thresholds.distanceWarn) { dwVal.textContent = appState.thresholds.distanceWarn + 'cm'; }
    var intMinEl = document.getElementById('setting-interval-min');
    var intSecEl = document.getElementById('setting-interval-sec');
    var totalSec = (t.intervalMin || 0) * 60 + (t.intervalSec !== undefined ? t.intervalSec : Math.round((t.interval || 0) % 60));
    appState.thresholds.intervalMin = Math.floor(totalSec / 60);
    appState.thresholds.intervalSec = totalSec % 60;
    appState.thresholds.interval = totalSec;
    if (intMinEl) intMinEl.value = appState.thresholds.intervalMin;
    if (intSecEl) intSecEl.value = appState.thresholds.intervalSec;
    document.getElementById('slider-blink').value = t.blink;
    document.getElementById('slider-blink-val').textContent = t.blink + '次/min';
    const bwSlider = document.getElementById('slider-blink-warn');
    const bwVal = document.getElementById('slider-blink-warn-val');
    if (bwSlider && appState.thresholds.blinkWarn) { bwSlider.value = appState.thresholds.blinkWarn; }
    if (bwVal && appState.thresholds.blinkWarn) { bwVal.textContent = appState.thresholds.blinkWarn + '次/min'; }
    document.getElementById('slider-ear').value = t.ear;
    document.getElementById('slider-ear-val').textContent = '0.' + String(t.ear).padStart(2, '0');


    // 恢复坐姿阈值
    var psSlider = document.getElementById('slider-posture');
    if (psSlider && appState.thresholds.posture) { psSlider.value = appState.thresholds.posture; document.getElementById('slider-posture-val').textContent = appState.thresholds.posture + '°'; }
    var pwSlider = document.getElementById('slider-posture-warn');
    if (pwSlider && appState.thresholds.postureWarn) { pwSlider.value = appState.thresholds.postureWarn; document.getElementById('slider-posture-warn-val').textContent = appState.thresholds.postureWarn + '°'; }
    // postureWarn 缺省时补齐
    if (!appState.thresholds.posture) appState.thresholds.posture = 70;
    if (!appState.thresholds.postureWarn) appState.thresholds.postureWarn = appState.thresholds.posture + 10;



    // 护眼模式统一走 eye-care-mode，由 restoreTheme 恢复
    // 护眼效果的恢复统一交给 body 的同名 class 加 CSS


    setupWelcome();
  }
