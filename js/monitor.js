// 监测主流程：权限、采集、逐帧判定和提醒



  // 统一摄像头约束，设置页指定了设备就优先用指定设备
  function cameraConstraints(extra) {
    var mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    var base = {
      width: mobile ? { ideal: 720, max: 1280 } : { ideal: 640, max: 1920 },
      height: mobile ? { ideal: 960, max: 1280 } : { ideal: 480, max: 1080 }
    };
    if (extra) { for (var k in extra) base[k] = extra[k]; }
    if (appState.cameraDeviceId) {
      base.deviceId = { exact: appState.cameraDeviceId };
    } else {
      base.facingMode = 'user';
    }
    return base;
  }


var btnStartMonitor = document.getElementById('btn-start-monitor');
  // 单按钮按状态分流，不挂两个监听
  if (btnStartMonitor) btnStartMonitor.addEventListener('click', function() {
    if (appState.monitorActive) { stopMonitoring(); } else { startMonitoring(); }
  });

  // 模型加载进度
  window._updateAILoadingProgress = function(percent, text) {
    // 百分比封顶在 0-100，任何来源的进度都不许显示成 110%
    var pct = Math.max(0, Math.min(100, Number(percent) || 0));
    var bar = document.getElementById('ai-loading-progress');
    var label = document.getElementById('ai-loading-text');
    if (bar) bar.style.width = pct + '%';
    if (label) label.textContent = text || '';
    // 同步更新全屏加载界面进度条
    var fullBar = document.getElementById('loading-progress-fill');
    var fullText = document.getElementById('loading-progress-text');
    if (fullBar) fullBar.style.width = pct + '%';
    if (fullText) fullText.textContent = text || '';
    // 加载时按钮带进度，防误判卡死
    if (window._modelLoadingUI) {
      var loadBtn = document.getElementById('btn-start-monitor');
      if (loadBtn) loadBtn.textContent = '模型加载中 ' + Math.round(pct) + '%';
    }
  };



  window._enableStartButton = function(enabled, customText) {
    var btn = document.getElementById('btn-start-monitor');
    var bar = document.getElementById('ai-loading-bar');
    var label = document.getElementById('ai-loading-text');
    if (!btn) return;
    if (enabled) {
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
      // 监测进行中按钮保持“停止”，模型加载回调不覆盖
      btn.textContent = appState.monitorActive ? '停止监测' : (customText || '开启监测');
      if (bar) { bar.style.transition = 'opacity 0.5s'; bar.style.opacity = '0'; setTimeout(function() { bar.style.display = 'none'; }, 500); }
      if (label) { label.style.transition = 'opacity 0.5s'; label.style.opacity = '0'; }
      // 淡出全屏加载界面，显示主界面
      var loadingScreen = document.getElementById('loading-screen');
      if (loadingScreen && !loadingScreen.classList.contains('hidden')) {
        loadingScreen.classList.add('hidden');
      }
    } else {
      btn.disabled = true;
      btn.style.opacity = '0.6';
      btn.style.cursor = 'not-allowed';
      btn.textContent = customText || 'AI模型加载中...';
    }
  };


  // 首次使用时提示用户即将请求摄像头和通知权限
  // 引导弹窗和权限请求合并，少点一次
  var _permissionGuideShown = false;
  async function _showPermissionGuideAndRequest() {
    if (_permissionGuideShown) return;
    // 先对齐浏览器真实状态，已授权的不再弹引导
    await syncCameraPermission();
    return new Promise(function(resolve) {
      // 防止重复弹出权限引导
      if (_permissionGuideShown) { resolve(); return; }


      // camera 或 notification 为 default/prompt 时发起请求
      // 同意过摄像头且浏览器仍有权限的，不再弹引导
      var camConsentedBefore = false;
      try { camConsentedBefore = localStorage.getItem('eye_cam_consented') === '1'; } catch(e) {}
      var needCam = !camConsentedBefore && (!appState.permissions.camera || appState.permissions.camera === 'prompt' || appState.permissions.camera === 'default');
      var needNotif = NOTIF_AUTO_OK && !notifAskedBefore() && (typeof Notification !== 'undefined') && Notification.permission === 'default';
      var needGuide = needCam || needNotif;
      console.log('[权限引导] needCamera=' + needCam + ', needNotification=' + needNotif + ', needGuide=' + needGuide);



      if (!needGuide) {
        _permissionGuideShown = true;
        resolve();
        return;
      }



      // 构建引导弹窗内容
      var items = [];
      if (needCam) {
        items.push('&#x1F4F7; <b>摄像头权限</b> — 用于实时面部检测、距离和坐姿监测');
      }
      if (needNotif) {
        items.push('&#x1F514; <b>通知权限</b> — 用于在用眼疲劳时推送提醒通知');
      }
      var guideHTML = '<div style="text-align:center;margin-bottom:16px;">'
        + '<div style="font-size:2rem;margin-bottom:8px;">&#x1F6E1;</div>'
        + '<div style="font-size:1rem;font-weight:600;color:var(--ink);margin-bottom:4px;">需要授权以下权限</div>'
        + '<div style="font-size:0.78rem;color:var(--muted);">点击下方按钮后，浏览器将弹出授权请求</div>'
        + '</div>'
        + '<div style="background:var(--bg-card);border-radius:10px;padding:14px;margin-bottom:16px;">'
        + items.map(function(item) {
          return '<div style="padding:8px 0;font-size:0.82rem;color:var(--ink);border-bottom:1px solid var(--border);">' + item + '</div>';
        }).join('')
        + '</div>'
        + '<div style="font-size:0.72rem;color:var(--muted);text-align:center;">&#x1F512; 权限仅在本地使用，不会上传任何视频数据</div>';


      showModal(
        '权限授权',
        '',
        '立即授权',
        false,
        function() {
          _permissionGuideShown = true; // 确认授权后标记为已展示
          // 依次要，并行容易被吞
          (async function() {
            // 通知权限最轻，先要它
            if (needNotif) {
              try {
                console.log('[权限引导] 正在请求通知权限...');
                if (typeof Notification !== 'undefined' && Notification.requestPermission) {
                  var permResult = await Notification.requestPermission();
                  appState.permissions.notification = permResult;
                  console.log('[权限引导] 通知权限结果:', permResult);
                }
              } catch(e) {
                console.warn('[权限引导] 通知权限请求异常:', e);
                var _isFile4 = window.location && window.location.protocol === 'file:';
                if (_isFile4) { console.log('[权限引导] file:// 协议下通知权限可能不可用'); }
              }
            }
            if (needCam) {
              try {
                console.log('[权限引导] 正在请求摄像头权限...');
                var stream = await navigator.mediaDevices.getUserMedia({
                  video: cameraConstraints()
                });
                // 获取成功后立即释放（startMonitoring 会重新获取）
                stream.getTracks().forEach(function(t) { t.stop(); });
                appState.permissions.camera = 'granted';
                appState.permissions.cameraManualOff = false;
                try { localStorage.setItem('eye_cam_consented', '1'); } catch(e) {}
                await dbPut('settings', { key:'permissions', data: appState.permissions });
                console.log('[权限引导] 摄像头权限已获取');
              } catch(camErr) {
                console.warn('[权限引导] 摄像头权限获取失败:', camErr.name, camErr.message);
                appState.permissions.camera = 'denied';
                await dbPut('settings', { key:'permissions', data: appState.permissions });
                var _isFile3 = window.location && window.location.protocol === 'file:';
                if (_isFile3) {
                  showAlert('浏览器不允许 file:// 协议访问摄像头，请通过 http://localhost 或 HTTPS 访问本页面', 'error', '&#x1F6AB;');
                }
              }
            }
            resolve();
          })();
        },
        function() {
          // 取消后复位标志，防阻塞
          _permissionGuideShown = false;
          resolve();
        }
      );
      // 替换 modal-desc 内容为 HTML
      var descEl = document.getElementById('modal-desc');
      if (descEl) {
        descEl.innerHTML = guideHTML;
      }
    });
  }



  // 20-20-20 休息引导遮罩
  function showRestOverlay() {
    var ov = document.getElementById('rest-overlay');
    if (!ov) return;
    ov.classList.add('show');
    window._restCountdown = 20;
    // 遮罩在脚本之后进入 DOM，首次显示时绑定跳过按钮
    var skipBtn = document.getElementById('btn-rest-skip');
    if (skipBtn && !skipBtn._bound) {
      skipBtn._bound = true;
      skipBtn.addEventListener('click', function() { hideRestOverlay(); });
    }
    var num = document.getElementById('rest-count');
    if (num) num.textContent = '20';
    clearInterval(window._restTick);
    window._restTick = setInterval(function() {
      window._restCountdown--;
      if (num) num.textContent = String(Math.max(0, window._restCountdown));
      if (window._restCountdown <= 0) hideRestOverlay();
    }, 1000);
    try { if (typeof playAlertSound === 'function') playAlertSound(); } catch(e) {}
  }




  function hideRestOverlay() {
    var ov = document.getElementById('rest-overlay');
    if (ov) ov.classList.remove('show');
    clearInterval(window._restTick);
    window._restTick = null;
  }


  async function startMonitoring() {
    // 防止重复调用
    if (appState.monitorActive) { showAlert('监测已在运行中', 'warn', '&#x26A0;'); return; }
    // 在用户点击的手势里申请设备倾斜感应权限（iOS 13+ 需要），用于把画面角度换算回重力方向
    if (typeof window.requestDeviceOrientationAccess === 'function') { try { window.requestDeviceOrientationAccess(); } catch (e) {} }
    await syncCameraPermission();
    // 用户在设置里关掉摄像头时，弹窗提示重新开启
    if (appState.permissions.camera === 'denied') {
      if (!appState.permissions.cameraManualOff) {
        // 浏览器层拒绝后重试不弹框，直接提示改地址栏权限
        showAlert('摄像头已被浏览器拦截，请点击地址栏左侧的锁形图标，把摄像头改为“允许”后刷新页面', 'warn', '&#x1F6AB;');
        return;
      }
      showModal('摄像头权限已关闭', '您之前在设置中关闭了摄像头权限，监测需要摄像头才能工作。是否重新开启摄像头权限？', '重新开启', false, function() {
        appState.permissions.camera = 'prompt';
        appState.permissions.cameraManualOff = false;
        dbPut('settings', { key:'permissions', data: appState.permissions });
        var camToggle = document.querySelector('[data-perm="camera"]');
        if (camToggle) camToggle.classList.remove('active');
        // 递归调用 startMonitoring 继续流程
        startMonitoring();
      });
      return;
    }
    // 离线模式跳过联网检查
    var isOfflineBundle = (window.location && window.location.protocol === 'file:') || !!window._OFFLINE_MODEL_AVAILABLE;
    if (!navigator.onLine && !isOfflineBundle) {
      showAlert('当前无网络连接，请检查网络后重试', 'error', '&#x1F6AB;');
      return;
    }
    // 权限只在这次点击时统一要一次（摄像头+通知合并在一个引导框里）
    await _showPermissionGuideAndRequest();
    const dev = appState.selectedMonitorDevice || 'laptop';
    if (!appState.devices[dev]) { showAlert('该设备已禁用', 'warn', '&#x26A0;'); return; }
    const def = DEVICE_DEFS[dev];
    // camera 类设备无需预连接，直接获取视频流；手机/平板打开的就是本机，也视为已连接
    if (def && def.connType !== 'camera' && !appState.connectedDevices[dev]) {
      var isSelfDevice = (dev === 'phone' && IS_MOBILE && !IS_TABLET) || (dev === 'tablet' && IS_TABLET);
      if (isSelfDevice) {
        appState.connectedDevices[dev] = true;
        refreshDeviceCards();
      } else {
        showAlert('请先连接 ' + def.name, 'warn', '&#x26A0;');
        return;
      }
    }


    try {
      // 先停止旧摄像头流（防止泄漏）
      if (monitorStream) { try { monitorStream.getTracks().forEach(t => t.stop()); } catch(e) {} monitorStream = null; }
      // 被永久拒绝的提示手动开启，不再自动弹窗
      if (navigator.permissions && navigator.permissions.query) {
        try {
          const permStatus = await navigator.permissions.query({name: 'camera'});
          if (permStatus.state === 'denied') {
            showAlert('摄像头权限已被拒绝，请在浏览器地址栏左侧的权限图标中允许摄像头访问', 'warn', '&#x26A0;');
            appState.permissions.camera = 'denied';
            await dbPut('settings', { key:'permissions', data: appState.permissions });
            refreshDeviceCards();
            var camToggle = document.querySelector('[data-perm="camera"]');
            if (camToggle) camToggle.classList.remove('active');
            return;
          }
        } catch(e) {}
      }
      console.log('[权限] 正在请求摄像头权限...');
      // 选定设备不在列表时回退自动
      if (appState.cameraDeviceId && navigator.mediaDevices.enumerateDevices) {
        try {
          var camInfos = await navigator.mediaDevices.enumerateDevices();
          var camExists = camInfos.some(function(i) { return i.kind === 'videoinput' && i.deviceId === appState.cameraDeviceId; });
          if (!camExists) {
            console.warn('[监测] 指定摄像头不存在，改用自动选择');
            appState.cameraDeviceId = '';
            dbPut('settings', { key: 'cameraDeviceId', value: '' });
          }
        } catch(e) {}
      }
      // 默认设备不可用时逐个试其他摄像头
      async function openCameraStream() {
        var firstErr = null;
        try {
          var s1 = await navigator.mediaDevices.getUserMedia({ video: cameraConstraints() });
          return s1;
        } catch(e) {
          firstErr = e;
        }
        if (navigator.mediaDevices.enumerateDevices) {
          var infos = [];
          try { infos = await navigator.mediaDevices.enumerateDevices(); } catch(e2) {}
          var cams = infos.filter(function(i) { return i.kind === 'videoinput'; });
          for (var ci = 0; ci < cams.length; ci++) {
            var cam = cams[ci];
            if (!cam.deviceId || cam.deviceId === appState.cameraDeviceId) continue;
            try {
              var s2 = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: cam.deviceId } } });
              showAlert('默认摄像头不可用，已切换到 ' + (cam.label || '其他摄像头'), 'warn', '&#x26A0;');
              return s2;
            } catch(e3) {}
          }
        }
        throw firstErr;
      }
      let stream = await openCameraStream();
      console.log('[权限] 摄像头权限已获取，stream tracks:', stream.getTracks().length);
      monitorStream = stream;
      // 监听摄像头权限被撤销（用户在浏览器设置中关闭权限）
      stream.getVideoTracks().forEach(function(track) {
        track.onended = function() {
          console.warn('[摄像头] 视频流已结束（权限可能被撤销）');
          if (appState.monitorActive) {
            stopMonitoring();
            showAlert('摄像头权限已变更，监测已自动停止', 'warn', '&#x26A0;');
            appState.permissions.camera = 'prompt';
            dbPut('settings', { key:'permissions', data: appState.permissions });
            refreshDeviceCards();
            var camToggle = document.querySelector('[data-perm="camera"]');
            if (camToggle) camToggle.classList.remove('active');
          }
        };
      });
      // 试着拿实际焦距做精确 FOV 修正
      // 部分机型没有该字段，按设备类型推断
      window._cameraFocalLength = undefined;
      try {
        var videoTrack = stream.getVideoTracks()[0];
        if (videoTrack && videoTrack.getSettings) {
          var settings = videoTrack.getSettings();
          if (settings.zoom && settings.focalLength) {
            // 某些浏览器支持 focalLength（单位mm）
            window._cameraFocalLength = settings.focalLength;
          }
        }
        // 尝试从 capabilities 获取焦距范围
        if (!window._cameraFocalLength && videoTrack && videoTrack.getCapabilities) {
          var caps = videoTrack.getCapabilities();
          if (caps.focusMode) {
            // 焦距拿不到时标记摄像头能力
            window._cameraCapabilities = caps;
          }
        }
      } catch(e) {}
      const video = document.getElementById('monitor-video');
      if (!video) { showAlert('监测视频元素未找到', 'error', '&#x26A0;'); return; }
      video.srcObject = stream;
      // 移动端显式调用 play()
      try { await video.play(); } catch(playErr) { console.warn('Video play error:', playErr); }
      video.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1);z-index:1;';
      var phEl = document.getElementById('monitor-placeholder'); if (phEl) phEl.style.display = 'none';
      var lbEl = document.getElementById('monitor-live-badge'); if (lbEl) lbEl.style.display = 'block';
      var slEl = document.getElementById('monitor-scan-line'); if (slEl) slEl.style.display = 'block';


      var canvasEl = document.getElementById('monitor-overlay-canvas');
      monitorCanvasCtx = canvasEl ? canvasEl.getContext('2d') : null;
      // 等待视频元数据加载完成后再设置canvas尺寸（移动端尤其重要）
      if (canvasEl) {
      if (video.readyState >= 1) {
        canvasEl.width = video.videoWidth || 640;
        canvasEl.height = video.videoHeight || 480;
      } else {
        canvasEl.width = 640; canvasEl.height = 480;
        video.onloadedmetadata = function() {
          canvasEl.width = video.videoWidth || 640;
          canvasEl.height = video.videoHeight || 480;
        };
      }
      }


      appState.monitorActive = true;
      appState.connectedDevices[dev] = true;
      appState.permissions.camera = 'granted';
      var liveDot = document.getElementById('dashboard-live-dot');
      if (liveDot) { liveDot.classList.remove('inactive'); liveDot.classList.add('active'); }
      const camToggle2 = document.querySelector('[data-perm="camera"]');
      if (camToggle2) camToggle2.classList.add('active');
      await dbPut('settings', { key:'permissions', data: appState.permissions });
      refreshDeviceCards();
      refreshMonitorDeviceSelector();


      // 模型未就绪时先跑像素分析，加载后后台切换
      if (!faceLandmarker && window.ensureModelLoaded) window.ensureModelLoaded();


      monitorSessionStart = Date.now();
      monitorAlertCount = 0;
      blinkHistory = [];
      lastEAR = undefined;
      lastBlinkTime = 0;
      lastFrameBrightness = undefined;
      window._lastSaveTime = 0;
      // 新会话从默认平滑值开始
      window._smoothDistCm = 50;
      window._smoothPosture = 85;
      window._smoothEAR = 0.3;
      window._smoothBlinkRate = 0;
      window._faceLostFrames = 0;
      // 启动时立即显示就绪状态，像素分析模式随即工作
      if (faceLandmarker) {
        updateMonitorStatus('face', 'good', '画面分析: AI面部检测运行中');
        updateMonitorStatus('ear', 'good', '眨眼检测: 运行中');
        updateMonitorStatus('dist', 'good', '距离估算: 运行中');
        updateMonitorStatus('posture', 'good', '坐姿检测: 运行中');
      } else {
        updateMonitorStatus('face', 'good', '画面分析: 快速模式运行中 (AI加载中...)');
        updateMonitorStatus('ear', 'warn', '眨眼检测: 快速估算 (AI加载中...)');
        updateMonitorStatus('dist', 'warn', '距离估算: 快速估算 (AI加载中...)');
        updateMonitorStatus('posture', 'warn', '坐姿检测: 快速估算 (AI加载中...)');
      }


      document.removeEventListener('visibilitychange', window._visHandler);
      window._visHandler = function() {
        // 页面回到前台
        if (!document.hidden && appState.monitorActive) {
          mediapipeLastVideoTime = -1;
          window._lastVideoCurrentTime = 0;
          window._lastActiveVideoTime = 0;
          window._monitorResuming = true;



          // 检查视频流是否存活，必要时重新获取
          if (IS_MOBILE && monitorStream) {
            var tracksEnded = monitorStream.getTracks().some(function(t) { return t.readyState === 'ended'; });
            var videoEl = document.getElementById('monitor-video');
            var videoDead = videoEl && videoEl.readyState < 2;
            if (tracksEnded || videoDead) {
              console.warn('[监测] 手机切换回来后视频流已失效，重新获取摄像头...');
              updateMonitorStatus('face', 'warn', '画面分析: 重新获取摄像头...');
              navigator.mediaDevices.getUserMedia({
                video: cameraConstraints({ width: { ideal: 720, max: 1280 }, height: { ideal: 960, max: 1280 } })
              }).then(function(newStream) {
                if (monitorStream) {
                  monitorStream.getTracks().forEach(function(t) { t.stop(); });
                }
                monitorStream = newStream;
                if (videoEl) {
                  videoEl.srcObject = newStream;
                  videoEl.play();
                }
                window._lastActiveVideoTime = performance.now();
                console.log('[监测] 摄像头流已恢复，tracks:', newStream.getTracks().length);
              }).catch(function(err) {
                console.error('[监测] 重新获取摄像头失败:', err);
                updateMonitorStatus('face', 'bad', '画面分析: 摄像头恢复失败');
                showAlert('摄像头恢复失败: ' + err.message, 'danger', '摄像头错误');
                stopMonitoring();
              });
            }
          }


          updateMonitorStatus('face', 'warn', '画面分析: 恢复中 (等待视频帧...)');
          var resumeCheck = setInterval(function() {
            var v = document.getElementById('monitor-video');
            if (v && v.readyState >= 2) {
              clearInterval(resumeCheck);
              window._monitorResuming = false;
              updateMonitorStatus('face', 'good', '画面分析: 运行中');
            }
          }, 500);
        }
        // 页面切到后台
        if (document.hidden && appState.monitorActive) {
          window._backgroundTime = Date.now();
          // 页面在后台时走系统通知，hidden 状态下也能弹
          if (!IS_MOBILE && 'Notification' in window) {
            console.log('[通知] visibilitychange->hidden, Notification.permission =', Notification.permission);
            if (Notification.permission === 'granted' && appState.permissions.autoRequestNotification !== false) {
              try {
                var n = new Notification('用眼健康实时监测系统 - 后台监测中', {
                  body: '您已离开页面，监测仍在后台运行。请保持正确的坐姿！',
                  icon: '',
                  tag: 'eye-guard-bg-' + Date.now(),
                  requireInteraction: false
                });
                console.log('[通知] 桌面通知已发送');
              } catch(e) { console.warn('[通知] 发送失败:', e); }
            }
          }
          // 后台时继续运行计时（保持监测不中断）
          if (!window._bgMonitorInterval) {
            window._bgMonitorInterval = setInterval(function() {
              if (!document.hidden) { clearInterval(window._bgMonitorInterval); window._bgMonitorInterval = null; return; }
              if (appState.monitorActive && monitorSessionStart) {
                const elapsed = Math.floor((Date.now() - monitorSessionStart) / 1000);
                const min = Math.floor(elapsed / 60);
                const sec = elapsed % 60;
                updateMetricValue('m-session-time', min + ':' + String(sec).padStart(2, '0'), 'good');
              }
            }, 1000);
          }
        }
      };
      document.addEventListener('visibilitychange', window._visHandler);


      // blur 比 visibilitychange 触发早，趁 DOM 还能渲染时先弹提示
      window._blurHandler = function() {
        if (!appState.monitorActive || IS_MOBILE) return;
        // 立即显示 toast 弹窗（此时 DOM 还可渲染）
        showAlert('您已切换到其他应用，监测在后台运行中，请保持正确坐姿！', 'warn', '&#x26A0;');
        // 标题不闪，防标签名抖动
        window._origTitle = document.title;
        addMonitorLog('warn', '用户切换到其他应用，监测在后台继续运行');
        // 通知要同时看浏览器权限和应用内开关
        if ('Notification' in window && Notification.permission === 'granted' && appState.permissions.autoRequestNotification !== false) {
          try {
            new Notification('用眼健康实时监测系统', {
              body: '您已切换到其他应用，监测仍在后台运行。请保持正确的坐姿！',
              icon: '',
              tag: 'eye-guard-background'
            });
          } catch(e) {}
        }
      };
      window._focusHandler = function() {
        if (window._titleBlinkInterval) { clearInterval(window._titleBlinkInterval); window._titleBlinkInterval = null; }
        if (window._origTitle) { document.title = window._origTitle; window._origTitle = null; }
        // 后台提醒已通过 Notification API 发送，不再弹 Modal
      };
      window.addEventListener('blur', window._blurHandler);
      window.addEventListener('focus', window._focusHandler);


      runMonitorLoop(video);
      if (!FREE_MODE) startFreeTimer();
      showAlert('监测已开启', 'info', '&#x1F441;');
      // 检查桌面通知权限状态，引导用户开启
      if (!IS_MOBILE && NOTIF_AUTO_OK && 'Notification' in window) {
        if (Notification.permission === 'default') {
          // 权限未请求，弹 Modal 引导用户授权
          showModal('开启桌面通知', '为了在您离开页面时能收到提醒通知，请允许桌面通知权限。\n\n点击"允许通知"后，浏览器会弹出授权请求，请选择"允许"。', '允许通知', false, function() {
            Notification.requestPermission().then(function(perm) {
              console.log('[通知] 权限请求结果:', perm);
              if (perm === 'granted') {
                try { new Notification('用眼健康实时监测系统', { body: '桌面通知已开启，离开页面时将提醒您保持坐姿', icon: '', tag: 'eye-guard-test' }); } catch(e) {}
                showAlert('桌面通知已开启', 'info', '&#x1F514;');
                refreshPermissionToggles();
              } else {
                showAlert('未开启通知权限，离开页面时将无法收到桌面提醒', 'warn', '&#x26A0;');
              }
            });
          });
        } else if (Notification.permission === 'denied') {
          // 权限被拒绝，提示用户去浏览器设置重新允许
          showAlert('桌面通知被拒绝，请在浏览器地址栏左侧点击锁图标，允许通知以接收后台提醒', 'warn', '&#x26A0;');
        }
        // 已授权不再提示
      }
      // 更新日志列表
      const logList = document.getElementById('monitor-log-list');
      if (logList) {
        const now = new Date();
        const timeStr = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0') + ':' + String(now.getSeconds()).padStart(2,'0');
        logList.innerHTML = '<div class="log-item"><div class="log-time">' + timeStr + '</div><div class="log-icon monitor">&#x1F441;</div><div class="log-content"><div class="log-title">监测已启动</div><div class="log-desc">MediaPipe AI面部检测运行中</div></div><div class="log-tag good">运行中</div></div>';
      }
      // 连续用眼提醒：间隔在设置里可改（默认 20 分钟）；跳过休息遮罩后，
      // 只要还在持续用眼，就按「持续异常重复提醒间隔」不断轻提醒
      window._lastRestAt = Date.now();
      window._lastRestShownAt = 0;
      window._lastRestNudgeAt = 0;
      clearInterval(window._restTimer);
      window._restTimer = setInterval(function() {
        if (!appState.monitorActive || !appState.restReminder) return;
        var intervalMs = ((appState.thresholds && appState.thresholds.interval) || 1200) * 1000;
        if (!(intervalMs > 0)) return;
        var gapMs = (appState.remindGapSec || 30) * 1000;
        var now = Date.now();
        var span = now - (window._lastRestAt || now);
        if (span < intervalMs) return;
        var ov = document.getElementById('rest-overlay');
        var visible = ov && ov.classList.contains('show');
        if (!visible && now - (window._lastRestShownAt || 0) >= intervalMs) {
          // 满一个完整周期时弹全屏休息引导
          window._lastRestShownAt = now;
          showRestOverlay();
        } else if (!visible && now - (window._lastRestNudgeAt || 0) >= gapMs) {
          // 跳过/结束休息后仍持续用眼：按重复提醒间隔轻提醒（提示音+toast+桌面通知）
          window._lastRestNudgeAt = now;
          try { if (typeof playAlertSound === 'function') playAlertSound(); } catch(e) {}
          showAlert('已连续用眼 ' + Math.round(span / 60000) + ' 分钟，请休息一下', 'warn', '\u23F0');
          addMonitorLog('warning', '连续用眼提醒: 已连续 ' + Math.round(span / 60000) + ' 分钟，请休息一下');
          try {
            if ((typeof Notification !== 'undefined') && Notification.permission === 'granted' && appState.permissions.autoRequestNotification !== false) {
              var _n = new Notification('用眼健康实时监测系统 - 休息提醒', {
                body: '已连续用眼 ' + Math.round(span / 60000) + ' 分钟，请休息一下',
                icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">\uD83D\uDC41\uFE0F</text></svg>',
                tag: 'eye-guard-rest-nudge',
                requireInteraction: true,
                silent: false
              });
              setTimeout(function() { _n.close(); }, 8000);
            }
          } catch(e) {}
        }
      }, 5000);


      // 监测期间试着保持屏幕常亮，手机熄屏会中断采集
      if (navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request('screen').then(function(lock) {
          window._wakeLockSentinel = lock;
        }).catch(function() { /* 不支持时静默，不强求 */ });
      }
      // 每次开监测重新计光线提醒
      window._lightWarnCount = 0;
      window._lastLightCheck = 0;
      // 更新按钮文本
      var startBtn = document.getElementById('btn-start-monitor');
      if (startBtn) startBtn.textContent = '停止监测';
      var stopMonitorBtn = document.getElementById('btn-stop-monitor');
      if (stopMonitorBtn) stopMonitorBtn.style.display = '';
    } catch(err) {
      console.error('Camera error:', err);
      let hint = '摄像头访问失败: ' + err.message;
      if (err.name === 'NotAllowedError') {
        hint = '摄像头被系统或浏览器拒绝：Windows 请在“设置-隐私-相机”中允许应用访问摄像头，浏览器点地址栏相机图标改为允许，改完刷新页面';
      } else if (err.name === 'NotFoundError') {
        hint = '未检测到摄像头设备';
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        hint = '摄像头被其他程序占用，请关闭正在使用摄像头的软件（视频会议、录屏等）后重试，或刷新页面';
      } else if (location.protocol === 'file:' && IS_MOBILE) {
        hint = '提示：手机浏览器直接打开HTML文件无法使用摄像头。\n\n解决方案：\n1. 用电脑在同一WiFi下启动本地服务器访问\n2. 或将文件部署到HTTPS网站\n3. Chrome地址栏输入 chrome://flags/#unsafely-treat-insecure-origin-as-secure 添加此文件路径';
      } else if (location.protocol === 'file:') {
        hint = '提示：file:// 协议下浏览器可能限制摄像头访问。\n请通过 http://localhost 访问此页面';
      }
      showAlert(hint, 'danger', '摄像头错误');
      appState.monitorActive = false;
      var startBtn2 = document.getElementById('btn-start-monitor');
      if (startBtn2) { startBtn2.textContent = '开启监测'; startBtn2.disabled = false; startBtn2.style.opacity = '1'; startBtn2.style.cursor = 'pointer'; }
      var stopBtn2 = document.getElementById('btn-stop-monitor');
      if (stopBtn2) stopBtn2.style.display = 'none';
      updateMonitorStatus('face', 'bad', '面部检测: 权限不足');
    }
  }



    let smoothSkinRatio = 0; let smoothEAR = 0; let lastSmoothEAR = 0;



  async function runMonitorLoop(video) {
    try {
    // 检查摄像头流是否仍然有效（用户可能在浏览器设置中撤销了权限）
    if (monitorStream) {
      var allEnded = monitorStream.getTracks().every(function(t) { return t.readyState === 'ended'; });
      if (allEnded) {
        console.warn('[监测] 检测到所有视频轨道已结束，停止监测');
        stopMonitoring();
        showAlert('摄像头权限已变更，监测已自动停止', 'warn', '&#x26A0;');
        return;
      }
    }
    if (!appState.monitorActive || video.readyState < 2) {
      if (appState.monitorActive) monitorAnimFrame = setTimeout(() => runMonitorLoop(video), video.readyState < 2 ? 200 : 50);
      return;
    }


    // 检测视频是否冻结（页面切到后台后回来）
    var frozenCheckNow = performance.now();
    // 用 video.currentTime 辅助判断，比 MediaPipe 时间戳靠谱
    var videoTimeChanged = Math.abs(video.currentTime - (window._lastVideoCurrentTime || 0)) > 0.01;
    window._lastVideoCurrentTime = video.currentTime;
    if (videoTimeChanged) window._lastActiveVideoTime = frozenCheckNow;
    var isFrozen = (frozenCheckNow - (window._lastActiveVideoTime || 0)) > 5000 && (window._lastActiveVideoTime || 0) > 0;
    if (isFrozen) {
      // 超过5秒没有新帧，视频可能冻结
      if (!window._videoRecoveryAttempted) {
        window._videoRecoveryAttempted = Date.now();
        console.warn('[监测] 视频冻结超过5秒，尝试恢复...');
        updateMonitorStatus('face', 'warn', '画面分析: 视频冻结，尝试恢复...');
        // 尝试重新播放视频
        var v = document.getElementById('monitor-video');
        if (v) {
          try { v.play(); } catch(e) {}
        }
      }
      // 移动端尝试重新获取摄像头流
      var frozenDuration = frozenCheckNow - (window._lastActiveVideoTime || 0);
      if (frozenDuration > 15000 && IS_MOBILE && monitorStream) {
        var tracksEnded = monitorStream.getTracks().some(function(t) { return t.readyState === 'ended'; });
        if (tracksEnded || !window._videoRecoveryRetry) {
          window._videoRecoveryRetry = true;
          console.warn('[监测] 视频冻结超过15秒，重新获取摄像头...');
          updateMonitorStatus('face', 'warn', '画面分析: 重新获取摄像头...');
          navigator.mediaDevices.getUserMedia({
            video: cameraConstraints({ width: { ideal: 720, max: 1280 }, height: { ideal: 960, max: 1280 } })
          }).then(function(newStream) {
            if (monitorStream) monitorStream.getTracks().forEach(function(t) { t.stop(); });
            monitorStream = newStream;
            var vid = document.getElementById('monitor-video');
            if (vid) { vid.srcObject = newStream; vid.play(); }
            window._lastActiveVideoTime = performance.now();
            window._videoRecoveryAttempted = 0;
            window._videoRecoveryRetry = false;
            updateMonitorStatus('face', 'good', '画面分析: 已恢复');
            addMonitorLog('info', '视频冻结后自动恢复成功');
          }).catch(function(err) {
            console.error('[监测] 恢复失败:', err);
            window._videoRecoveryRetry = false;
          });
        }
      }
      // 异常帧跳过
      if (appState.monitorActive) monitorAnimFrame = setTimeout(() => runMonitorLoop(video), 500);
      return;
    }
    if (!isFrozen && window._videoRecoveryAttempted && frozenCheckNow - window._videoRecoveryAttempted > 3000) {
      window._videoRecoveryAttempted = 0;
    }




    // 每 60 秒复核一次授权状态（只读本地判断，不联网）
    if (appState.monitorActive && (!window._lastMemberCheck || Date.now() - window._lastMemberCheck > 60000)) {
      window._lastMemberCheck = Date.now();
      if (isPro() && appState.pro.planType !== 'lifetime' && appState.pro.expiresAt && Date.now() > appState.pro.expiresAt) {
        appState.pro = { activated: false, code: null, activatedAt: null, planType: null, expiresAt: null };
        _proVerified = false;
        dbPut('settings', { key: 'proLicense', value: appState.pro });
        updateProUI();
        if (!FREE_MODE) startFreeTimer();
      }
      if (!isPro() && typeof _freeSecondsRemaining !== 'undefined' && _freeSecondsRemaining <= 0 && window._freeServerQueried) {
        stopMonitoring();
        showAlert('授权已到期，今日使用时长已用完，请明天再试', 'warn', '\u23F0');
        return;
      }
    }


    const canvas = document.getElementById('monitor-overlay-canvas');
    const w = video.videoWidth;
    const h = video.videoHeight;
    var ctx = monitorCanvasCtx;
    if (!canvas || !ctx || w === 0 || h === 0) {
      if (appState.monitorActive) monitorAnimFrame = setTimeout(() => runMonitorLoop(video), loopInterval);
      return;
    }


    // 不在监测页时跳过 canvas 绘制，检测继续
    var monitorPageVisible = document.getElementById('page-monitor').classList.contains('active');
    window._monitorFrameCount = (window._monitorFrameCount || 0) + 1;
    // 监测页可见且识别框未隐藏时绘制
    var showBox = window._showFaceBox !== false;
    var drawThisFrame = monitorPageVisible && showBox;



    if (monitorPageVisible) {
      if (drawThisFrame) {
        // 尺寸变化时重设 canvas，每帧重设会泄漏内存
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);



        // object-fit:cover 的缩放偏移，让 canvas 坐标和视频画面对齐
        var container = document.getElementById('monitor-video-container');
        var cw = container ? container.clientWidth : w;
        var ch = container ? container.clientHeight : h;
        var videoAspect = w / h;
        var containerAspect = cw / ch;
        var coverScale, coverOffX, coverOffY;
        if (containerAspect > videoAspect) {
          coverScale = ch / h;
          coverOffX = (cw - w * coverScale) / 2;
          coverOffY = 0;
        } else {
          coverScale = cw / w;
          coverOffX = 0;
          coverOffY = (ch - h * coverScale) / 2;
        }
        canvas.style.position = 'absolute';
        canvas.style.width = (w * coverScale) + 'px';
        canvas.style.height = (h * coverScale) + 'px';
        canvas.style.left = coverOffX + 'px';
        canvas.style.top = coverOffY + 'px';
      }
    }



    if (typeof window._smoothDistCm === 'undefined') window._smoothDistCm = 50;
    if (typeof window._smoothPosture === 'undefined') window._smoothPosture = 85;
    if (typeof window._smoothEAR === 'undefined') window._smoothEAR = 0.3;
    if (typeof window._smoothBlinkRate === 'undefined') window._smoothBlinkRate = 0;


    window.currentSkinRatio = 0;
    window.currentNormalizedY = 0.35;
    var currentEARValue = 0.3;


    // 优先走模型检测
    let mediapipeDetected = false;


    if (faceLandmarker) {
      try {
        const now = performance.now();
        if (now !== mediapipeLastVideoTime) {
          mediapipeLastVideoTime = now;
          const results = faceLandmarker.detectForVideo(video, now);



          if (results.faceLandmarks && results.faceLandmarks.length > 0) {
            mediapipeDetected = true;
            window._faceLostFrames = 0;  // 人脸重新出现，计数清零
            const landmarks = results.faceLandmarks[0]; // 468个归一化关键点 {x, y, z}
            // 旋转屏幕自适应（手机/平板）：把关键点统一成“短边=1 的正立坐标”——
            // 横竖屏宽高互换不影响读数；就算内置浏览器转横屏后画面内容没跟着转（脸在帧里横着）也先转回正立。
            // 桌面端 uio 为 null，后续仍走原公式，数值零变化。
            const uio = (typeof getUprightIsoLandmarks === 'function') ? getUprightIsoLandmarks(landmarks, w, h) : null;
            const uprightLm = uio ? uio.points : null;
            window._lastUioRotDeg = uio ? uio.rotDeg : null;


            // 原始 EAR，偶尔算出 NaN，下一行兜个值
            // 画幅折算：竖屏 720×960 的 EAR 只有 640×480 的 0.56 倍，先折回 4:3 横屏基准再和阈值比
            // 手机/平板已统一成正立各向同性坐标，直接按同一把尺算，再乘 4/3 折回原基准口径（与旧竖屏读数一致）
            const earValueRaw = uprightLm ? calculateEAR(uprightLm, 4 / 3) : calculateEAR(landmarks, (4 / 3) * (h / w));
            const earValue = (isNaN(earValueRaw) || !isFinite(earValueRaw)) ? 0.25 : earValueRaw;
            currentEARValue = earValue;
            window.currentRawEAR = earValue;



            // 眨眼
            let blinkDetected = false;
            if (typeof lastEAR !== 'undefined' && lastEAR > 0) {
              const earDropRatio = (lastEAR - earValue) / Math.max(0.01, lastEAR);
              if (earDropRatio > 0.2 && Date.now() - lastBlinkTime > 200) {
                blinkDetected = true;
              }
            }
            lastEAR = earValue;


            if (blinkDetected) {
              lastBlinkTime = Date.now();
              blinkHistory.push(Date.now());
            }

            // 每 5 秒清理过期眨眼记录，不逐帧新建数组
            var nowBlink = Date.now();
            if (!window._lastBlinkCleanup || nowBlink - window._lastBlinkCleanup > 5000) {
              window._lastBlinkCleanup = nowBlink;
              const oneMinAgo = nowBlink - 60000;
              blinkHistory = blinkHistory.filter(function(t) { return t > oneMinAgo; });
            }
            // 用实际经过时间计算频率，而不是固定60秒
            let blinkRate = 0;
            if (blinkHistory.length >= 2) {
              var elapsed = Math.max(10, (blinkHistory[blinkHistory.length - 1] - blinkHistory[0]) / 1000); // 最小10秒窗口
              if (elapsed > 0) {
                blinkRate = Math.round((blinkHistory.length - 1) / (elapsed / 60)); // 次/分钟
              } else {
                blinkRate = blinkHistory.length;
              }
            } else if (blinkHistory.length === 1) {
              blinkRate = 1; // 只有1次眨眼，保守显示1
            }
            // 不足 15 秒按采集中处理
            if (monitorSessionStart && Date.now() - monitorSessionStart < 15000) {
              blinkRate = -1;
            }



            // 距离估算
            // 点234=左脸颊，点454=右脸颊
            // 手机平板前置FOV更广，同距离下占比偏小，要修正
            // 优先使用实际摄像头焦距推算FOV，否则使用设备类型默认值
            var deviceFOVCorrection = 1.0;
            var devKind = (typeof deviceKind === 'function') ? deviceKind() : 'desktop';
            if (window._cameraFocalLength && window._cameraFocalLength > 0) {
              // 焦距反推视场角，公式 2*atan(传感器宽 / 2 倍焦距)
              // 修正系数 = tan(35°) / tan(actualFOV/2)
              // 假设 sensor 半宽归一化为1，focalLength 越小 FOV 越大
              var estimatedHalfFOV = Math.atan2(1, window._cameraFocalLength);
              var desktopHalfFOV = 35 * Math.PI / 180; // 桌面视角 70 度，半角 35 度
              deviceFOVCorrection = Math.tan(desktopHalfFOV) / Math.max(0.1, Math.tan(estimatedHalfFOV));
            } else if (devKind === 'phone') {
              deviceFOVCorrection = 1.50;   // 手机前置广角修正（65-85° FOV范围内取中值）
            } else if (devKind === 'tablet') {
              deviceFOVCorrection = 1.25; // 平板前置修正
            }
            var correctedFaceWidthNorm;
            if (uprightLm) {
              // 手机/平板：脸宽取各向同性坐标里的二维长度 —— 屏幕怎么转、头怎么歪，这个长度都不变。
              // 不再用 |Δx|/cos(roll)：画面里脸横着时 Δx 趋近 0，距离会被算到上限（一两百厘米）
              var fdx = uprightLm[454].x - uprightLm[234].x;
              var fdy = uprightLm[454].y - uprightLm[234].y;
              var faceWidthNorm = Math.sqrt(fdx * fdx + fdy * fdy);
              correctedFaceWidthNorm = faceWidthNorm * deviceFOVCorrection;
            } else {
              // 电脑端：原口径不动
              // 头部侧倾时脸宽投影按 cos(roll) 缩短，除以该系数还原正对宽度
              // 超过60°后 cos 低于0.5，除数过小会使读数明显放大，因此下限取0.5
              var faceWidthNormD = Math.abs(landmarks[454].x - landmarks[234].x);
              var rollAngle = Math.atan2(landmarks[263].y - landmarks[33].y, landmarks[263].x - landmarks[33].x);
              var rollCompensation = Math.abs(Math.cos(rollAngle));
              if (rollCompensation < 0.5) rollCompensation = 0.5;
              correctedFaceWidthNorm = faceWidthNormD * deviceFOVCorrection / rollCompensation;
            }
            const faceWidthPx = correctedFaceWidthNorm * w;
            window.currentSkinRatio = correctedFaceWidthNorm;



            let distCm = 50;
            const calDist = appState.calibrationData.distance;
            if (calDist && calDist.fit && calDist.fit.a > 0 && calDist.fit.b > 0) {
              // 两点校准拟合出的幂律 D = a·r^(-b)，近点远点都对得上，比单点比例更准
              distCm = Math.round(calDist.fit.a * Math.pow(Math.max(0.01, correctedFaceWidthNorm), -calDist.fit.b));
            } else if (calDist && calDist.skinRatio > 0.01) {
              // 单点校准：D = 校准距离 × 校准时的面部宽度占比 / 当前占比
              distCm = Math.round(calDist.value * (calDist.skinRatio / Math.max(0.01, correctedFaceWidthNorm)));
            } else {
              // 经验公式，手机/平板/桌面使用不同的基准系数
              // 手机 25-50cm，平板 30-60cm，桌面 40-80cm
              var baseRef, baseDist;
              if (devKind === 'phone') {
                baseRef = 0.15; baseDist = 40; // 手机手持近，面部占比0.15约40cm
              } else if (devKind === 'tablet') {
                baseRef = 0.14; baseDist = 45; // 平板前置，面部占比0.14约45cm
              } else {
                baseRef = 0.15; baseDist = 45; // 桌面，面部占比0.15约45cm
              }
              distCm = Math.round(10 + baseDist * Math.pow(baseRef / Math.max(0.01, correctedFaceWidthNorm), 1.0));
              if (isNaN(distCm) || !isFinite(distCm) || distCm < 0) distCm = 50;
            }
            let clampedDist = Math.min(200, Math.max(8, distCm));



            // 坐姿：传入帧尺寸做旋转自适应，传入重力感应倾斜角把画面角度换算回重力方向
            const deviceTiltRoll = (typeof getDeviceTiltRollDeg === 'function') ? getDeviceTiltRollDeg() : 0;
            const posture = getHeadPosture(landmarks, { w: w, h: h }, deviceTiltRoll);
            window.currentNormalizedY = uprightLm ? uprightLm[1].y : landmarks[1].y;
            let clampedPosture = Math.min(120, Math.max(10, posture.score));
            window.currentRawPostureScore = clampedPosture;


            // EAR 显示
            let earDisplay = earValue;
            const calEar = appState.calibrationData.ear;
            if (calEar && calEar.rawValue > 0) {
              earDisplay = earValue / calEar.rawValue * 0.27;
            }
            earDisplay = Math.max(0.05, Math.min(0.45, earDisplay));
            let earNum = earDisplay;
            const earThreshold = appState.thresholds.ear / 100;



            // 平滑处理
            // 四项都走指数滑动平均，系数按各自抖动幅度确定
            // 距离最慢：摄像头轻微移动即改变脸宽，平滑不足时读数跳动明显
            // 眨眼最快：统计窗口为一分钟，过度平滑会滞后
            // 坐姿略慢于距离：低头是渐变过程，无需跟随瞬时值
            const alphaDist = 0.15, alphaPosture = 0.12, alphaEAR = 0.20, alphaBlink = 0.30;
            // 当前值无效时退回上一帧的平滑值
            var safeDist = (isNaN(clampedDist) || !isFinite(clampedDist)) ? (window._smoothDistCm || 50) : clampedDist;
            var safePosture = (isNaN(clampedPosture) || !isFinite(clampedPosture)) ? (window._smoothPosture || 70) : clampedPosture;
            var safeEAR = (isNaN(earNum) || !isFinite(earNum)) ? (window._smoothEAR || 0.25) : earNum;
            // 初始化或更新平滑值（用 undefined 检查代替 === 0）
            if (window._smoothDistCm === undefined || isNaN(window._smoothDistCm)) window._smoothDistCm = safeDist;
            else window._smoothDistCm = window._smoothDistCm * (1 - alphaDist) + safeDist * alphaDist;
            if (window._smoothPosture === undefined || isNaN(window._smoothPosture)) window._smoothPosture = safePosture;
            else window._smoothPosture = window._smoothPosture * (1 - alphaPosture) + safePosture * alphaPosture;
            if (window._smoothYawScore === undefined || isNaN(window._smoothYawScore)) window._smoothYawScore = (posture.yawScore || 85);
            else window._smoothYawScore = window._smoothYawScore * (1 - alphaPosture) + (posture.yawScore || 85) * alphaPosture;
            if (window._smoothEAR === undefined || isNaN(window._smoothEAR)) window._smoothEAR = safeEAR;
            else window._smoothEAR = window._smoothEAR * (1 - alphaEAR) + safeEAR * alphaEAR;
            if (window._smoothBlinkRate === undefined || isNaN(window._smoothBlinkRate)) window._smoothBlinkRate = (blinkRate === -1 ? 0 : blinkRate);
            else window._smoothBlinkRate = (blinkRate === -1 ? window._smoothBlinkRate : window._smoothBlinkRate * (1 - alphaBlink) + blinkRate * alphaBlink);



            const smoothDistCm = Math.round(window._smoothDistCm);
            const smoothPosture = Math.round(window._smoothPosture);
            const smoothYawScore = Math.round(window._smoothYawScore);
            const smoothEAR = window._smoothEAR;
            const smoothBlinkRate = blinkRate === -1 ? -1 : Math.round(window._smoothBlinkRate);



            // 阈值已经按设备分开存（桌面/平板/手机各一套），这里直接用，不再乘系数
            var distBadTh = appState.thresholds.distance;
            var distWarnTh = appState.thresholds.distanceWarn;
            const distLevel = smoothDistCm < distBadTh ? 'bad' : (smoothDistCm < distWarnTh ? 'warn' : 'good');
            // pitch 分越高越严格，低于阈值转 warn 或 bad
            const pitchLevel = smoothPosture > appState.thresholds.postureWarn ? 'good' : (smoothPosture > appState.thresholds.posture ? 'warn' : 'bad');
            // yaw 分以 60/40 为界，低于 60 记不良
            const yawLevel = smoothYawScore >= 60 ? 'good' : (smoothYawScore >= 40 ? 'warn' : 'bad');
            // 任一维度不良则综合不良
            const postureLevel = (pitchLevel === 'bad' || yawLevel === 'bad') ? 'bad' : (pitchLevel === 'warn' || yawLevel === 'warn') ? 'warn' : 'good';
            const earLevel = smoothEAR < earThreshold * 0.7 ? 'bad' : (smoothEAR < earThreshold ? 'warn' : 'good');
            const blinkLevel = smoothBlinkRate < appState.thresholds.blink ? 'bad' : (smoothBlinkRate < appState.thresholds.blinkWarn ? 'warn' : 'good');


            // 关键点画在 canvas 上
            // 视频用 CSS 翻了 X 轴，canvas 没翻，绘制时手动翻回
            const faceLeft = Math.min(landmarks[234].x, landmarks[454].x) * w;
            const faceRight = Math.max(landmarks[234].x, landmarks[454].x) * w;
            const faceTop = Math.min(landmarks[10].y, landmarks[152].y) * h;
            const faceBottom = Math.max(landmarks[10].y, landmarks[152].y) * h;
            const boxW = faceRight - faceLeft;
            const boxH = faceBottom - faceTop;
            const drawX = w - faceRight;
            const drawY = faceTop;


            // 检侧框，只在真正画帧时画，省 GPU
            if (drawThisFrame) {
            ctx.strokeStyle = distLevel === 'good' ? CONSTANTS.DIST_GOOD_08 : distLevel === 'warn' ? CONSTANTS.DIST_WARN_08 : CONSTANTS.DIST_BAD_08;
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(drawX, drawY, boxW, boxH);
            ctx.setLineDash([]);

            ctx.fillStyle = distLevel === 'good' ? CONSTANTS.DIST_GOOD_09 : distLevel === 'warn' ? CONSTANTS.DIST_WARN_09 : 'rgba(196,78,78,0.9)';
            const labelText = smoothDistCm + 'cm ' + smoothPosture + '\u00B0';
            ctx.font = 'bold 13px sans-serif';
            const textW = ctx.measureText(labelText).width;
            ctx.fillRect(drawX, drawY - 22, textW + 12, 20);
            ctx.fillStyle = 'white';
            ctx.fillText(labelText, drawX + 6, drawY - 7);



            // 每 5 个点画一个，密了看不清
            ctx.fillStyle = CONSTANTS.CANVAS_GREEN_05;
            for (let i = 0; i < landmarks.length; i += 5) {
              const px = w - landmarks[i].x * w;
              const py = landmarks[i].y * h;
              ctx.beginPath();
              ctx.arc(px, py, 1.2, 0, Math.PI * 2);
              ctx.fill();
            }



            ctx.strokeStyle = CONSTANTS.CANVAS_GREEN_07;
            ctx.lineWidth = 1.5;
            // 左眼轮廓
            const leftEyeIdx = [33, 160, 158, 133, 153, 144];
            ctx.beginPath();
            for (let i = 0; i < leftEyeIdx.length; i++) {
              const px = w - landmarks[leftEyeIdx[i]].x * w;
              const py = landmarks[leftEyeIdx[i]].y * h;
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
            // 右眼轮廓
            const rightEyeIdx = [362, 385, 387, 263, 373, 380];
            ctx.beginPath();
            for (let i = 0; i < rightEyeIdx.length; i++) {
              const px = w - landmarks[rightEyeIdx[i]].x * w;
              const py = landmarks[rightEyeIdx[i]].y * h;
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();


            // 十字准心
            const cx = drawX + boxW / 2;
            const cy = drawY + boxH / 2;
            ctx.strokeStyle = CONSTANTS.CANVAS_GREEN_03;
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(cx - 15, cy); ctx.lineTo(cx + 15, cy);
            ctx.moveTo(cx, cy - 15); ctx.lineTo(cx, cy + 15);
            ctx.stroke();
            ctx.setLineDash([]);
            }


            // 刷新界面
            updateMetricValue('m-distance', smoothDistCm, distLevel);
            updateMetricValue('m-posture', smoothPosture + '\u00B0', postureLevel);
            updateMetricValue('m-ear', smoothEAR.toFixed(3), earLevel);
            if (smoothBlinkRate === -1) {
              updateMetricValue('m-blink-rate', '采集中', 'warn');
            } else {
              updateMetricValue('m-blink-rate', smoothBlinkRate, blinkLevel);
            }
            updateMonitorStatus('face', 'good', 'MediaPipe: 468点检测运行中');
            updateMonitorStatus('ear', earLevel, smoothBlinkRate === -1 ? '眨眼检测: 采集中 (EAR=' + smoothEAR.toFixed(3) + ')' : '眨眼检测: ' + smoothBlinkRate + '次/分 (EAR=' + smoothEAR.toFixed(3) + ')');
            updateMonitorStatus('dist', distLevel, '距离估算: ' + smoothDistCm + 'cm');
            updateMonitorStatus('posture', postureLevel, '坐姿检测: ' + smoothPosture + '\u00B0');
            updateDashboardAI(smoothBlinkRate, smoothDistCm, smoothPosture);
            updateMonitorStatus('face', 'good', '画面分析: 运行中');



            checkPersistentAlert(distLevel, 'distance');
            checkPersistentAlert(pitchLevel, 'pitch');
            checkPersistentAlert(yawLevel, 'yaw');
            checkPersistentAlert(earLevel, 'blink');



          }
        }
      } catch(err) {
        // MediaPipe 检测失败，降级到像素分析
        console.warn('MediaPipe detect error:', err);
      }
    }



    // 像素分析降级
    if (!mediapipeDetected) {
      var devKind = (typeof deviceKind === 'function') ? deviceKind() : 'desktop';
      let pixelData = null;
      if (ctx) {
        try {
          const imageData = ctx.getImageData(0, 0, w, h);
          pixelData = imageData.data;
        } catch(err) {}
      }


      if (pixelData) {
        const pixelCount = w * h;
        const stride = pixelCount > 307200 ? 8 : (pixelCount > 153600 ? 6 : 4);
        const step = stride * 4;


        // 场景统计
        let totalBrightness = 0, sampledPixels = 0;
        let totalY = 0, totalCb = 0, totalCr = 0;
        for (let i = 0; i < pixelData.length; i += step) {
          const r = pixelData[i], g = pixelData[i+1], b = pixelData[i+2];
          totalBrightness += (r + g + b) / 3;
          sampledPixels++;
          totalY += 0.299 * r + 0.587 * g + 0.114 * b;
          totalCb += 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          totalCr += 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        }
        const avgBrightness = totalBrightness / Math.max(1, sampledPixels);
        const meanY = totalY / Math.max(1, sampledPixels);
        const meanCb = totalCb / Math.max(1, sampledPixels);
        const meanCr = totalCr / Math.max(1, sampledPixels);

        const yMin = Math.max(35, meanY * 0.55);
        const yMax = Math.min(250, meanY * 1.35 + 40);
        const cbMin = Math.max(75, meanCb - 22);
        const cbMax = Math.min(145, meanCb + 22);
        const crMin = Math.max(120, meanCr - 22);
        const crMax = Math.min(190, meanCr + 22);



        // 肤色检测
        let skinPixels = 0, skinMinX = w, skinMaxX = 0, skinMinY = h, skinMaxY = 0;
        let skinTopSum = 0, skinLeftSum = 0, skinPixelCount = 0;
        let upperSkinPixels = 0, upperTotalPixels = 0;
        let lowerSkinPixels = 0, lowerTotalPixels = 0;
        const midY = Math.floor(h / 2);


        for (let i = 0; i < pixelData.length; i += step) {
          const r = pixelData[i], g = pixelData[i+1], b = pixelData[i+2];
          const Y = 0.299 * r + 0.587 * g + 0.114 * b;
          const Cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const Cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
          const isSkin = Y > yMin && Y < yMax && Cb > cbMin && Cb < cbMax && Cr > crMin && Cr < crMax && Cr > Cb + 2;
          const px = (i / 4) % w;
          const py = Math.floor((i / 4) / w);
          if (isSkin) {
            skinPixels++; skinTopSum += py; skinLeftSum += px; skinPixelCount++;
            if (px < skinMinX) skinMinX = px;
            if (px > skinMaxX) skinMaxX = px;
            if (py < skinMinY) skinMinY = py;
            if (py > skinMaxY) skinMaxY = py;
            if (py < midY) upperSkinPixels++; else lowerSkinPixels++;
          }
          if (py < midY) upperTotalPixels++; else lowerTotalPixels++;
        }


        const skinRatio = skinPixels / Math.max(1, sampledPixels);
        // 手机/平板前置摄像头 FOV 更广，做修正
        var deviceFOVCorrection2 = 1.0;
        if (window._cameraFocalLength && window._cameraFocalLength > 0) {
          var estimatedHalfFOV2 = Math.atan2(1, window._cameraFocalLength);
          var desktopHalfFOV2 = 35 * Math.PI / 180;
          deviceFOVCorrection2 = Math.tan(desktopHalfFOV2) / Math.max(0.1, Math.tan(estimatedHalfFOV2));
        } else if (devKind === 'phone') {
          deviceFOVCorrection2 = 1.50;
        } else if (devKind === 'tablet') {
          deviceFOVCorrection2 = 1.25;
        }
        const correctedSkinRatio = skinRatio * deviceFOVCorrection2;
        window.currentSkinRatio = correctedSkinRatio;
        const skinWidth = Math.max(1, skinMaxX - skinMinX) * deviceFOVCorrection2;
        const skinHeight = Math.max(1, skinMaxY - skinMinY) * deviceFOVCorrection2;
        const hasEnoughPixels = skinPixelCount > 5;


        if (hasEnoughPixels) {
          // 距离估算
          const normalizedSkinArea = (skinWidth * skinHeight) / Math.max(1, w * h);
          const combinedRatio = normalizedSkinArea * 0.7 + correctedSkinRatio * 0.3;
          let distCm = 50;
          const calDist = appState.calibrationData.distance;
          if (calDist && calDist.fit && calDist.fit.a > 0 && calDist.fit.b > 0) {
            // 两点校准拟合（采样用的就是 currentSkinRatio 即 correctedSkinRatio，这里同口径代入）
            distCm = Math.round(calDist.fit.a * Math.pow(Math.max(0.001, correctedSkinRatio), -calDist.fit.b));
          } else if (calDist && calDist.skinRatio > 0.001) {
            distCm = Math.round(calDist.value * Math.sqrt(Math.max(0.001, calDist.skinRatio) / Math.max(0.001, combinedRatio)));
          } else {
            // 不同设备使用不同的基准参数
            var fbRef, fbDist;
            if (devKind === 'phone') {
              fbRef = 0.22; fbDist = 30; // 手机基准
            } else if (devKind === 'tablet') {
              fbRef = 0.18; fbDist = 35; // 平板基准
            } else {
              fbRef = 0.18; fbDist = 45; // 桌面基准
            }
            distCm = Math.round(10 + fbDist * Math.pow(Math.max(0.001, fbRef) / Math.max(0.001, combinedRatio), 0.55));
            if (isNaN(distCm) || !isFinite(distCm) || distCm < 0) distCm = 50;
          }
          let clampedDist = Math.min(200, Math.max(8, distCm));



          // 坐姿（同样换算回竖屏基准，横屏时不跳变）
          const skinCenterY = skinTopSum / skinPixelCount;
          const skinCenterX = skinLeftSum / skinPixelCount;
          const fbNorm = getRefNormScale(w, h);
          const normalizedY = (skinCenterY / h) * fbNorm.sy;
          window.currentNormalizedY = normalizedY;
          const horizontalOffset = Math.abs((skinCenterX / w) * fbNorm.sx - 0.5);
          // 先计算原始值（固定基准0.35，未应用校准系数）供校准采集使用
          const rawPostureAngle = Math.round(90 - (normalizedY - 0.35) * 100 - horizontalOffset * 30);
          const rawClampedPosture = Math.min(120, Math.max(10, rawPostureAngle));
          window.currentRawPostureScore = rawClampedPosture;
          // 应用校准系数计算显示值
          let postureAngle = rawPostureAngle;
          const calPosture = appState.calibrationData && appState.calibrationData.posture;
          if (calPosture && calPosture.factor && calPosture.factor > 0.5 && calPosture.factor < 2.0) {
            postureAngle = Math.round(rawPostureAngle * calPosture.factor);
          } else if (calPosture && calPosture.value && calPosture.value > 10 && calPosture.value < 120) {
            // 转换为系数
            const factor = 90 / calPosture.value;
            postureAngle = Math.round(rawPostureAngle * factor);
            appState.calibrationData.posture = { factor: factor, normalizedY: calPosture.normalizedY || 0.35 };
          }
          let clampedPosture = Math.min(120, Math.max(10, postureAngle));



          // EAR 兜底估算
          const upperSkinRatio = upperSkinPixels / Math.max(1, upperTotalPixels);
          const lowerSkinRatio = lowerSkinPixels / Math.max(1, lowerTotalPixels);
          let earApprox = 0.3;
          if (upperSkinRatio > 0.001) earApprox = Math.max(0.05, Math.min(0.45, (lowerSkinRatio / upperSkinRatio) * 0.25));
          currentEARValue = earApprox;
          window.currentRawEAR = earApprox;


          let blinkDetected = false;
          if (typeof lastEAR !== 'undefined') {
            const earDropRatio = (lastEAR - earApprox) / Math.max(0.01, lastEAR);
            if (earDropRatio > 0.15 && Date.now() - lastBlinkTime > 200) blinkDetected = true;
          }
          lastEAR = earApprox;
          lastFrameBrightness = avgBrightness;
          if (blinkDetected) { lastBlinkTime = Date.now(); blinkHistory.push(Date.now()); }



          // 备用路径也是 5 秒清一次
          var nowBlink2 = Date.now();
          if (!window._lastBlinkCleanup || nowBlink2 - window._lastBlinkCleanup > 5000) {
            window._lastBlinkCleanup = nowBlink2;
            const oneMinAgo = nowBlink2 - 60000;
            blinkHistory = blinkHistory.filter(function(t) { return t > oneMinAgo; });
          }
          // 采样间隔不固定，频率按首尾时间差折算
          let blinkRate = 0;
          if (blinkHistory.length >= 2) {
            var elapsed2 = Math.max(10, (blinkHistory[blinkHistory.length - 1] - blinkHistory[0]) / 1000); // 最小10秒窗口
            if (elapsed2 > 0) {
              blinkRate = Math.round((blinkHistory.length - 1) / (elapsed2 / 60)); // 次/分钟
            } else {
              blinkRate = blinkHistory.length;
            }
          } else if (blinkHistory.length === 1) {
            blinkRate = 1; // 只有1次眨眼，保守显示1
          }
          // 前 15 秒样本不够，先挂起来
          if (monitorSessionStart && Date.now() - monitorSessionStart < 15000) {
            blinkRate = -1;
          }


          let earDisplay = earApprox;
          const calEar = appState.calibrationData.ear;
          if (calEar && calEar.rawValue > 0) earDisplay = earApprox / calEar.rawValue * 0.27;
          earDisplay = Math.max(0.05, Math.min(0.45, earDisplay));
          let earNum = parseFloat(earDisplay.toFixed(2));
          const earThreshold = appState.thresholds.ear / 100;



          // EMA（NaN 安全版）
          const aD=0.15, aP=0.12, aE=0.20, aB=0.30;
          var safeDist2 = (isNaN(clampedDist) || !isFinite(clampedDist)) ? (window._smoothDistCm || 50) : clampedDist;
          var safePosture2 = (isNaN(clampedPosture) || !isFinite(clampedPosture)) ? (window._smoothPosture || 70) : clampedPosture;
          var safeEAR2 = (isNaN(earNum) || !isFinite(earNum)) ? (window._smoothEAR || 0.25) : earNum;
          if (window._smoothDistCm === undefined || isNaN(window._smoothDistCm)) window._smoothDistCm = safeDist2;
          else window._smoothDistCm = window._smoothDistCm*(1-aD)+safeDist2*aD;
          if (window._smoothPosture === undefined || isNaN(window._smoothPosture)) window._smoothPosture = safePosture2;
          else window._smoothPosture = window._smoothPosture*(1-aP)+safePosture2*aP;
          if (window._smoothEAR === undefined || isNaN(window._smoothEAR)) window._smoothEAR = safeEAR2;
          else window._smoothEAR = window._smoothEAR*(1-aE)+safeEAR2*aE;
          if (window._smoothBlinkRate === undefined || isNaN(window._smoothBlinkRate)) window._smoothBlinkRate = (blinkRate === -1 ? 0 : blinkRate);
          else window._smoothBlinkRate = (blinkRate === -1 ? window._smoothBlinkRate : window._smoothBlinkRate*(1-aB)+blinkRate*aB);



          const smoothDistCm = Math.round(window._smoothDistCm);
          const smoothPosture = Math.round(window._smoothPosture);
          const smoothEAR = window._smoothEAR;
          const smoothBlinkRate = blinkRate === -1 ? -1 : Math.round(window._smoothBlinkRate);


          const distLevel = smoothDistCm < appState.thresholds.distance ? 'bad' : (smoothDistCm < appState.thresholds.distanceWarn ? 'warn' : 'good');
          const postureLevel = smoothPosture > appState.thresholds.postureWarn ? 'good' : (smoothPosture > appState.thresholds.posture ? 'warn' : 'bad');
          const earLevel = smoothEAR < earThreshold * 0.7 ? 'bad' : (smoothEAR < earThreshold ? 'warn' : 'good');
          const blinkLevel = smoothBlinkRate < appState.thresholds.blink ? 'bad' : (smoothBlinkRate < appState.thresholds.blinkWarn ? 'warn' : 'good');


          // 绘制（仅在监测页面可见时绘制）
          const drawX = Math.max(0, skinCenterX - skinWidth / 2);
          const drawY = Math.max(0, Math.min(h - skinHeight, (skinCenterY / h) * h - skinHeight / 2));
          if (drawThisFrame) {
          ctx.strokeStyle = distLevel === 'good' ? CONSTANTS.DIST_GOOD_07 : distLevel === 'warn' ? CONSTANTS.DIST_WARN_07 : CONSTANTS.DIST_BAD_07;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(drawX, drawY, skinWidth, skinHeight);
          ctx.setLineDash([]);
          ctx.fillStyle = distLevel === 'good' ? CONSTANTS.DIST_GOOD_085 : distLevel === 'warn' ? CONSTANTS.DIST_WARN_085 : CONSTANTS.DIST_BAD_085;
          const labelText = smoothDistCm + 'cm ' + smoothPosture + '\u00B0';
          ctx.font = 'bold 12px sans-serif';
          const textW = ctx.measureText(labelText).width;
          ctx.fillRect(drawX, drawY - 20, textW + 10, 18);
          ctx.fillStyle = 'white';
          ctx.fillText(labelText, drawX + 5, drawY - 6);
          }


          updateMetricValue('m-distance', smoothDistCm, distLevel);
          updateMetricValue('m-posture', smoothPosture + '\u00B0', postureLevel);
          updateMetricValue('m-ear', smoothEAR.toFixed(2), earLevel);
          // 按时间间隔计算，不再显示“采集中”
          var displayBlinkRate = Math.round(smoothBlinkRate);
          if (displayBlinkRate < 0) displayBlinkRate = 0;
          updateMetricValue('m-blink-rate', displayBlinkRate + ' 次/分', displayBlinkRate < appState.thresholds.blink ? 'bad' : (displayBlinkRate < appState.thresholds.blinkWarn ? 'warn' : 'good'));
          updateMonitorStatus('face', 'warn', '降级模式: YCbCr肤色检测 (MediaPipe未就绪)');
          updateMonitorStatus('ear', earLevel, '眨眼检测: ' + smoothBlinkRate + '次/分');
          updateMonitorStatus('dist', distLevel, '距离估算: ' + smoothDistCm + 'cm');
          updateMonitorStatus('posture', postureLevel, '坐姿检测: ' + smoothPosture + '\u00B0');
          updateDashboardAI(smoothBlinkRate, smoothDistCm, smoothPosture);



          checkPersistentAlert(distLevel, 'distance');
          checkPersistentAlert(postureLevel, 'posture');
          checkPersistentAlert(earLevel, 'blink');



        } else {
          // 面部暂时不在画面中（可能太近、太远或转头）
          window._faceLostFrames = (window._faceLostFrames || 0) + 1;
          window.currentRawPostureScore = 0;
          // 保持上一帧的平滑数据显示，但标记为搜索中
          var lostMsg = window._faceLostFrames < 30 ? '搜索面部中...' : (window._faceLostFrames < 60 ? '面部未检测到，请调整位置' : '长时间未检测到面部');
          updateMonitorStatus('face', 'warn', 'MediaPipe: ' + lostMsg);
          // 仍然显示上一帧的有效数据
          if (window._smoothDistCm !== undefined) {
            var lostDist = Math.round(window._smoothDistCm);
            var lostPosture = Math.round(window._smoothPosture || 70);
            var lostEAR = window._smoothEAR || 0.25;
            updateMetricValue('m-distance', lostDist, 'warn');
            updateMetricValue('m-posture', lostPosture + '\u00B0', 'warn');
            updateMetricValue('m-ear', lostEAR.toFixed(3), 'warn');
            updateMonitorStatus('dist', 'warn', '距离估算: ' + lostDist + 'cm (保持)');
            updateMonitorStatus('posture', 'warn', '坐姿检测: ' + lostPosture + '\u00B0 (保持)');
          }
        }
      } else {
        updateMonitorStatus('face', 'bad', '画面数据获取失败');
      }


      // 模型还没就绪时补一次初始化
      if (!faceLandmarker && window.ensureModelLoaded) window.ensureModelLoaded();
    }



    // 数据写库
    if (monitorSessionStart && (!window._lastSaveTime || Date.now() - window._lastSaveTime > 10000)) {
      window._lastSaveTime = Date.now();
      // 使用全局平滑值，即使当前帧未检测到面部也能记录上一次有效数据
      var recordDist = (window._smoothDistCm !== undefined && !isNaN(window._smoothDistCm)) ? Math.round(window._smoothDistCm) : 50;
      var recordPosture = (window._smoothPosture !== undefined && !isNaN(window._smoothPosture)) ? Math.round(window._smoothPosture) : 70;
      var recordEAR = (window._smoothEAR !== undefined && !isNaN(window._smoothEAR)) ? window._smoothEAR : 0.25;
      var recordBlink = (window._smoothBlinkRate !== undefined && !isNaN(window._smoothBlinkRate)) ? Math.round(window._smoothBlinkRate) : -1;
      var sessionRecord = {
        id: Date.now() + '_' + Math.random().toString(36).substr(2,4),
        timestamp: new Date().toISOString(),
        blinkRate: recordBlink,
        distance: recordDist,
        ear: recordEAR,
        posture: recordPosture
      };
      dbPut('sessions', sessionRecord).catch(function(e) { console.warn('保存会话数据失败:', e); });
      if (!window._liveSessionData) window._liveSessionData = [];
      window._liveSessionData.push(sessionRecord);
      if (window._liveSessionData.length > 500) window._liveSessionData = window._liveSessionData.slice(-500);
      if (typeof updateChartsWithRealData === 'function') {
        try {
          var sessions = window._liveSessionData;
          var daily = {};
          sessions.forEach(function(r) {
            var day = r.timestamp ? new Date(r.timestamp).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}) : '今天';
            if (!daily[day]) daily[day] = [];
            daily[day].push(r);
          });
          updateChartsWithRealData(sessions, daily);
        } catch(chartErr) { console.warn('更新图表失败:', chartErr); }
      }
    }


    // 本次时长
    if (monitorSessionStart) {
      const elapsed = Math.floor((Date.now() - monitorSessionStart) / 1000);
      const min = Math.floor(elapsed / 60);
      const sec = elapsed % 60;
      updateMetricValue('m-session-time', min + ':' + String(sec).padStart(2, '0'), 'good');
    }
    updateMetricValue('m-alert-count', monitorAlertCount, monitorAlertCount > 0 ? 'bad' : 'good');


    // 画面太暗时距离和眨眼偏差会变大，每 5 秒瞄一眼亮度，提醒两次就够
    var lightNow = Date.now();
    if (!window._lastLightCheck || lightNow - window._lastLightCheck > 5000) {
      window._lastLightCheck = lightNow;
      try {
        if (!window._lightCanvas) {
          window._lightCanvas = document.createElement('canvas');
          window._lightCanvas.width = 64;
          window._lightCanvas.height = 36;
        }
        var lightCtx = window._lightCanvas.getContext('2d');
        lightCtx.drawImage(video, 0, 0, 64, 36);
        var lightData = lightCtx.getImageData(0, 0, 64, 36).data;
        var lumSum = 0;
        for (var li = 0; li < lightData.length; li += 4) {
          lumSum += lightData[li] * 0.299 + lightData[li + 1] * 0.587 + lightData[li + 2] * 0.114;
        }
        var avgLum = lumSum / (lightData.length / 4);
        if (avgLum < 55 && (window._lightWarnCount || 0) < 2) {
          window._lightWarnCount = (window._lightWarnCount || 0) + 1;
          showAlert('画面偏暗，距离和眨眼测量偏差会变大，建议补一点光', 'warn', '&#x26A0;');
        }
      } catch(lightErr) {}
    }


    // 监测页 50ms/帧，其余页 100ms，降低 CPU 占用
    var loopInterval = monitorPageVisible ? 50 : 100;
    if (appState.monitorActive) monitorAnimFrame = setTimeout(() => runMonitorLoop(video), loopInterval);
    } catch(loopErr) {
      console.error('Monitor loop error:', loopErr);
      if (appState.monitorActive) monitorAnimFrame = setTimeout(() => runMonitorLoop(video), 100);
    }
  }


  function updateMonitorStatus(type, level, text) {
    const dot = document.getElementById('ms-dot-' + type);
    const txt = document.getElementById('ms-text-' + type);
    if (dot) { dot.className = 'monitor-status-dot ' + level; }
    if (txt) { txt.textContent = text; }
  }


  function updateMetricValue(id, value, level) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = value;
    el.className = 'metric-value ' + (level || 'good');
  }


  function updateDashboardAI(blinkRate, dist, posture) {
    const blinkEl = document.getElementById('ai-blink-rate');
    const distEl = document.getElementById('ai-distance');
    const postureEl = document.getElementById('ai-posture');
    // NaN 防护
    var safeBlink = (isNaN(blinkRate) || blinkRate === -1) ? -1 : Math.round(blinkRate);
    var safeDist = (isNaN(dist) || !isFinite(dist)) ? 50 : Math.round(dist);
    var safePosture = (isNaN(posture) || !isFinite(posture)) ? null : Math.round(posture);
    const newBlinkText = safeBlink === -1 ? '采集中' : safeBlink + '/min';
    const newDistText = safeDist + 'cm';
    const newPostureText = safePosture !== undefined && safePosture !== null ? safePosture + '\u00B0' : '--';
    if (blinkEl && blinkEl.textContent !== newBlinkText) {
      blinkEl.textContent = newBlinkText;
      blinkEl.className = 'ai-metric-mini-value ' + (safeBlink === -1 ? 'warn' : (safeBlink < appState.thresholds.blink ? 'bad' : 'good'));
    }
    if (distEl && distEl.textContent !== newDistText) {
      distEl.textContent = newDistText;
      distEl.className = 'ai-metric-mini-value ' + (safeDist < appState.thresholds.distance ? 'bad' : 'good');
    }
    if (postureEl && postureEl.textContent !== newPostureText) {
      postureEl.textContent = newPostureText;
      postureEl.className = 'ai-metric-mini-value ' + (safePosture === undefined || safePosture === null ? '' : (safePosture > appState.thresholds.postureWarn ? 'good' : (safePosture > appState.thresholds.posture ? 'warn' : 'bad')));
    }
  }



  function stopMonitoring() {



    appState.monitorActive = false;
    stopFreeTimer();
    // 停掉休息计时并收起遮罩
    clearInterval(window._restTimer);
    window._restTimer = null;
    hideRestOverlay();
    // 释放屏幕常亮锁
    if (window._wakeLockSentinel) {
      try { window._wakeLockSentinel.release(); } catch(e) {}
      window._wakeLockSentinel = null;
    }
    if (monitorAnimFrame) { clearTimeout(monitorAnimFrame); monitorAnimFrame = null; }
    // 关闭共享 AudioContext 释放音频资源
    if (_sharedAudioCtx && _sharedAudioCtx.state !== 'closed') {
      try { _sharedAudioCtx.close(); } catch(e) {}
      _sharedAudioCtx = null;
    }
    if (window._visHandler) { document.removeEventListener('visibilitychange', window._visHandler); window._visHandler = null; }
    if (window._blurHandler) { window.removeEventListener('blur', window._blurHandler); window._blurHandler = null; }
    if (window._focusHandler) { window.removeEventListener('focus', window._focusHandler); window._focusHandler = null; }
    if (window._titleBlinkInterval) { clearInterval(window._titleBlinkInterval); window._titleBlinkInterval = null; }
    if (window._origTitle) { document.title = window._origTitle; window._origTitle = null; }
    if (monitorStream) { try { monitorStream.getTracks().forEach(t => t.stop()); } catch(e) {} monitorStream = null; }
    monitorTooCloseStart = null;
    lastBeepTime = 0;
    badStatusStartTime = {};
    monitorSessionStart = null;
    window._monitorResuming = false;
    window._backgroundTime = null;
    window._lastSaveTime = null;
    // 清理全局监测状态（防止下次启动时残留旧数据）
    window._liveSessionData = null;
    window._monitorFrameCount = 0;
    window._lastVideoCurrentTime = undefined;
    window._lastActiveVideoTime = undefined;
    window._lastBlinkCleanup = undefined;
    window._faceLostFrames = 0;
    window._smoothDistCm = undefined;
    window._smoothPosture = undefined;
    window._smoothEAR = undefined;
    window._smoothBlinkRate = undefined;
    window._lastStableDist = undefined;
    window._lastStablePosture = undefined;
    window._lastStableEAR = undefined;
    window._freeServerQueried = false; // 下次启动监测时重新查询服务器
    // 清理视频和canvas
    const video = document.getElementById('monitor-video');
    if (video) { video.srcObject = null; video.style.cssText = 'display:none;'; video.onloadedmetadata = null; }
    var ph = document.getElementById('monitor-placeholder'); if (ph) ph.style.display = '';
    var lb = document.getElementById('monitor-live-badge'); if (lb) lb.style.display = 'none';
    var sl = document.getElementById('monitor-scan-line'); if (sl) sl.style.display = 'none';
    const canvas = document.getElementById('monitor-overlay-canvas');
    if (canvas) {
      try {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      } catch(e) {}
    }
    var faceBox = document.getElementById('ai-face-box');
    if (faceBox) faceBox.style.display = 'none';
    var liveDot2 = document.getElementById('dashboard-live-dot');
    if (liveDot2) { liveDot2.classList.remove('active'); liveDot2.classList.add('inactive'); }
    // 恢复按钮文本和样式
    var startBtn = document.getElementById('btn-start-monitor');
    if (startBtn) {
      startBtn.textContent = '开启监测';
      startBtn.disabled = false;
      startBtn.style.opacity = '1';
      startBtn.style.cursor = 'pointer';
    }
    var stopMonitorBtn = document.getElementById('btn-stop-monitor');
    if (stopMonitorBtn) stopMonitorBtn.style.display = 'none';
    updateMonitorStatus('face', 'warn', '画面分析: 已停止');
    updateMonitorStatus('ear', 'warn', '眨眼检测: 已停止');
    updateMonitorStatus('dist', 'warn', '距离估算: 已停止');
    updateMonitorStatus('posture', 'warn', '坐姿检测: 已停止');
    // 停止后保留最后一次有效数据，指标不归零
  }


  // 提示音
  function playBeep(freq, duration, volume) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq || 880;
      osc.type = 'sine';
      gain.gain.value = Math.min(1.0, (volume || 0.3) * 2); // 默认音量翻倍，上限1.0
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      const dur = (duration || 0.15) * 1000;
      setTimeout(() => { osc.stop(); ctx.close(); }, dur);
    } catch(e) {}
  }



  // 持续异常检测（每个指标有独立的持续异常阈值）
  // 指标名中英映射
  var metricNameCN = { distance: '面部距离', posture: '前后坐姿', pitch: '前后坐姿', yaw: '左右偏转', blink: '眨眼频率' };
    var metricDurationKey = { distance: 'alertDurationDistance', posture: 'alertDurationPosture', pitch: 'alertDurationPosture', yaw: 'alertDurationPosture', blink: 'alertDurationBlink' };
  function checkPersistentAlert(level, metricName) {
    // 校准期间要用户贴到近点、退到远点，越界提醒先静音，免得一路乱叫
    if (window._calibrating) return;
    var durationKey = metricDurationKey[metricName] || 'alertPersistDuration';
    var threshold = appState[durationKey] || appState.alertPersistDuration || 5;
    // 持续异常（bad）或轻度越界（warn）都做间断性提醒，good 才复位计时
    if (level === 'bad' || level === 'warn') {
      if (!badStatusStartTime[metricName]) badStatusStartTime[metricName] = Date.now();
      const duration = (Date.now() - badStatusStartTime[metricName]) / 1000;
      // 重复提醒间隔：用户设置（默认 30 秒），且不小于持续异常阈值，避免持续过近时每 5 秒响一次
      var gapMs = Math.max(threshold * 1000, (appState.remindGapSec || 30) * 1000);
      if (duration >= threshold && Date.now() - lastSoundAlertTime > gapMs) {
        if (!appState.alertPaused) {
          monitorAlertCount++;
          updateMetricValue('m-alert-count', monitorAlertCount, monitorAlertCount > 0 ? 'bad' : 'good');
          playAlertSound(metricName);
          addMonitorLog('warning', '提醒: ' + (metricNameCN[metricName] || metricName) + ' 持续异常超过 ' + threshold + '秒');
          // 最小化时也能看到的通知，同样看浏览器权限和应用内开关
          try {
            if ((typeof Notification !== 'undefined') && Notification.permission === 'granted' && appState.permissions.autoRequestNotification !== false) {
              var notifyMetric = metricNameCN[metricName] || metricName;
              var n = new Notification('用眼健康实时监测系统 - 用眼预警', {
                body: notifyMetric + ' 持\u7EED\u5F02\u5E38\u8D85\u8FC7 ' + threshold + '\u79D2\uFF0C\u8BF7\u53CA\u65F6\u8C03\u6574\uFF01',
                icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">\uD83D\uDC41\uFE0F</text></svg>',
                tag: 'eye-guard-alert-' + metricName,
                requireInteraction: true,
                silent: false
              });
              setTimeout(function() { n.close(); }, 8000);
            }
          } catch(e) {}
        }
        lastSoundAlertTime = Date.now();
        badStatusStartTime[metricName] = Date.now();
      }
    } else {
      if (badStatusStartTime[metricName]) delete badStatusStartTime[metricName];
    }
  }


  function toggleAlertPause() {
    appState.alertPaused = !appState.alertPaused;
    const btn = document.getElementById('btn-pause-alert');
    if (btn) {
      if (appState.alertPaused) {
        btn.textContent = '恢复提醒';
        btn.style.background = CONSTANTS.DIST_WARN_08;
        showAlert('警告提醒已暂停', 'warn');
      } else {
        btn.textContent = '暂停提醒';
        btn.style.background = CONSTANTS.BUTTON_SUCCESS_BG;
        badStatusStartTime = {};
        showAlert('警告提醒已恢复', 'info');
      }
    }
  }


  function toggleFaceBox() {
    window._showFaceBox = !window._showFaceBox;
    const btn = document.getElementById('btn-toggle-facebox');
    if (btn) {
      if (window._showFaceBox) {
        btn.textContent = '隐藏识别框';
        btn.style.background = CONSTANTS.DIST_GOOD_08;
      } else {
        btn.textContent = '显示识别框';
        btn.style.background = CONSTANTS.BUTTON_MUTED_BG;
      }
    }
    // 隐藏时立即清除canvas
    if (!window._showFaceBox) {
      var canvas = document.getElementById('monitor-overlay-canvas');
      if (canvas) {
        var ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }


  function addMonitorLog(type, message) {
    const logList = document.getElementById('monitor-log-list');
    if (!logList) return;
    const now = new Date();
    const timeStr = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0') + ':' + String(now.getSeconds()).padStart(2,'0');
    const icons = { warning: '\u26A0', info: '\uD83D\uDCA1', success: '\u2705' };
    const tags = { warning: 'warn', info: 'info', success: 'good' };
    const tagLabels = { warning: '警告', info: '信息', success: '成功' };
    const item = document.createElement('div');
    item.className = 'log-item';
    item.innerHTML = '<div class="log-time">' + timeStr + '</div><div class="log-icon ' + type + '">' + (icons[type]||'') + '</div><div class="log-content"></div><div class="log-tag ' + (tags[type]||'info') + '">' + (tagLabels[type]||'') + '</div>';
    var titleEl = document.createElement('div');
    titleEl.className = 'log-title';
    titleEl.textContent = message;
    item.querySelector('.log-content').appendChild(titleEl);
    logList.insertBefore(item, logList.firstChild);
    while (logList.children.length > 20) logList.removeChild(logList.lastChild);
    // 更新日志计数标签
    var countLabel = document.getElementById('log-count-label');
    if (countLabel) countLabel.textContent = '最近 ' + logList.children.length + ' 条';
    logList.scrollTop = 0;
  }


  // 提示音复用同一 AudioContext，不重复创建
  var _sharedAudioCtx = null;
  function getAudioContext() {
    if (!_sharedAudioCtx || _sharedAudioCtx.state === 'closed') {
      _sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return _sharedAudioCtx;
  }



  function playAlertSound(type) {
    if (!appState.alertSound) return;
    try {
      const audioCtx = getAudioContext();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);



      if (type === 'distance') {
        // 低频双音
        oscillator.frequency.value = 440;
        gainNode.gain.value = 1.2;
        oscillator.start();
        oscillator.frequency.setValueAtTime(440, audioCtx.currentTime);
        oscillator.frequency.setValueAtTime(520, audioCtx.currentTime + 0.15);
        oscillator.frequency.setValueAtTime(440, audioCtx.currentTime + 0.3);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        oscillator.stop(audioCtx.currentTime + 0.5);
      } else {
        // 高频三音
        oscillator.frequency.value = 660;
        gainNode.gain.value = 0.8;
        oscillator.start();
        oscillator.frequency.setValueAtTime(660, audioCtx.currentTime);
        oscillator.frequency.setValueAtTime(880, audioCtx.currentTime + 0.1);
        oscillator.frequency.setValueAtTime(660, audioCtx.currentTime + 0.2);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
        oscillator.stop(audioCtx.currentTime + 0.4);
      }



      // 声音播放完毕后关闭 oscillator，释放资源
      oscillator.onended = function() { try { oscillator.disconnect(); } catch(e) {} };


      // 手机/平板振动反馈；桌面浏览器没有振动马达，且未交互时调用会刷控制台警告，故先判能力与激活状态
      try {
        if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) {
          navigator.vibrate([200, 100, 200, 100, 300]);
        }
      } catch(e) {}
    } catch(e) {}
  }
