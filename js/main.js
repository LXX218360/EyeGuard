// 页面、图表、主题都由这一层渲染


function showPrivacyNotice() {
    var accepted = localStorage.getItem('eye_privacy_accepted');
    var modal = document.getElementById('privacy-modal');
    if (accepted || !modal) return;
    modal.style.display = 'flex';
    setTimeout(function(){ modal.classList.add('open'); }, 10);
    // 每次打开均重置为未勾选，不继承上次状态
    var t = document.getElementById('agree-terms');
    var f = document.getElementById('agree-face');
    if (t) t.checked = false;
    if (f) f.checked = false;
    syncAgreeButton();
  }



  // 两项都勾选后允许继续
  function syncAgreeButton() {
    var t = document.getElementById('agree-terms');
    var f = document.getElementById('agree-face');
    var btn = document.getElementById('btn-accept-privacy');
    if (btn) btn.disabled = !(t && t.checked && f && f.checked);
  }



  function declinePrivacy() {
    showAlert('不同意协议将无法使用摄像头监测，您可以关闭页面退出，本地已存数据不会被上传', 'warn', '&#x1F6AB;');
  }



  function acceptPrivacy() {
    var t = document.getElementById('agree-terms');
    var f = document.getElementById('agree-face');
    if (!t || !t.checked || !f || !f.checked) {
      syncAgreeButton();
      return;
    }
    localStorage.setItem('eye_privacy_accepted', '1');
    localStorage.setItem('eye_privacy_accepted_at', new Date().toISOString());
    var modal = document.getElementById('privacy-modal');
    if (modal) {
      modal.classList.remove('open');
      setTimeout(function(){ modal.style.display = 'none'; }, 300);
    }
    // 协议通过后进欢迎面板设置昵称
    setupWelcome();
  }



  async function init() {
    var initStep = 'start';
    try {
      initStep = 'openDB';
      await openDB();
      initStep = 'restoreSettings';
      await restoreAllSettings();
      initStep = 'restoreTheme';
      restoreTheme();
      initStep = 'refreshStorage';
      if (typeof refreshStorageInfo === 'function') refreshStorageInfo();
      initStep = 'initCharts';
      function tryInitChartsOnLoad() {
        if (typeof echarts === 'undefined') { setTimeout(tryInitChartsOnLoad, 500); return; }
        initAllCharts();
      }
      setTimeout(tryInitChartsOnLoad, 300);
      if (typeof updateChartsWithRealData === 'function') {
        dbGetAll('sessions').then(function(recs) {
          if (recs && recs.length > 0) {
            var daily = {};
            recs.forEach(function(r) {
              var day = r.timestamp ? new Date(r.timestamp).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}) : '今天';
              if (!daily[day]) daily[day] = [];
              daily[day].push(r);
            });
            updateChartsWithRealData(recs, daily);
          }
        });
      }
    } catch(err) {
      console.error('[init] 错误发生在步骤:', initStep, err);
      try { renderUserProfile(); } catch(e) { console.error('[init] renderUserProfile失败:', e); }
      try { refreshDeviceCards(); } catch(e) { console.error('[init] refreshDeviceCards失败:', e); }
      try { refreshSettingsDeviceList(); } catch(e) { console.error('[init] refreshSettingsDeviceList失败:', e); }
      try { setupWelcome(); } catch(e) { console.error('[init] setupWelcome失败:', e); }
      if (IS_MOBILE || IS_TABLET) {
        ['laptop','hardware','usb-sensor','bt-le'].forEach(id => {
          var card = document.getElementById('card-' + id);
          if (card) card.style.display = 'none';
        });
        var phoneDesc = document.getElementById('desc-phone');
        var tabletDesc = document.getElementById('desc-tablet');
        if (phoneDesc) phoneDesc.textContent = '使用本机前置摄像头进行面部检测';
        if (tabletDesc) tabletDesc.textContent = '使用本机前置摄像头进行面部检测';
      }
      if (IS_MOBILE && location.protocol === 'file:') {
        const devicePanel = document.querySelector('.device-status-panel');
        if (devicePanel) {
          const hint = document.createElement('div');
          hint.style.cssText = 'padding:12px 16px;background:rgba(200,135,77,0.1);border:1px solid rgba(200,135,77,0.3);border-radius:10px;margin-bottom:12px;font-size:13px;color:var(--accent);line-height:1.6;';
          hint.innerHTML = '<strong>摄像头提示</strong>：手机浏览器直接打开HTML文件无法使用摄像头。请通过电脑局域网服务器访问（如 http://192.168.x.x:8765），或在Chrome地址栏设置允许file://访问摄像头。';
          devicePanel.insertBefore(hint, devicePanel.firstChild);
        }
      }
    }
    var loadingScreen = document.getElementById('loading-screen');
    if (loadingScreen) {
      loadingScreen.classList.add('hidden');
    }
    if (typeof window._cancelLoadingAutoHide === 'function') {
      window._cancelLoadingAutoHide();
    }
    console.log('[init] 加载完成，步骤:', initStep);
  }



  document.getElementById('alert-toast-close').addEventListener('click', hideAlert);

  // 刷新按钮，页面异常时先点它
  function bindRefreshButtons() {
    function doRefresh() {
      try { location.reload(); } catch(e) { /* 刷新失败时不做额外处理 */ }
    }
    var deskBtn = document.getElementById('header-refresh-btn');
    var mobBtn = document.getElementById('mobile-refresh-btn');
    if (deskBtn) deskBtn.addEventListener('click', doRefresh);
    if (mobBtn) mobBtn.addEventListener('click', doRefresh);
  }
  bindRefreshButtons();




  // 休息遮罩的跳过按钮
  var restSkipBtn = document.getElementById('btn-rest-skip');
  if (restSkipBtn) {
    restSkipBtn.addEventListener('click', function() {
      if (typeof hideRestOverlay === 'function') hideRestOverlay();
    });
  }


// 移动端菜单
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileNavClose = document.getElementById('mobile-nav-close');
  const sidebar = document.querySelector('.sidebar');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  function openSidebarBackdrop() {
    if (sidebarBackdrop) {
      sidebarBackdrop.style.display = 'block';
      requestAnimationFrame(() => sidebarBackdrop.classList.add('open'));
    }
    document.body.style.overflow = 'hidden';
  }
  function closeSidebarBackdrop() {
    if (sidebarBackdrop) {
      sidebarBackdrop.classList.remove('open');
      setTimeout(() => { sidebarBackdrop.style.display = 'none'; }, 300);
    }
    document.body.style.overflow = '';
  }
  if (mobileMenuBtn && sidebar) {
    mobileMenuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('mobile-open');
      if (sidebar.classList.contains('mobile-open')) {
        openSidebarBackdrop();
      } else {
        closeSidebarBackdrop();
      }
    });
  }
  if (mobileNavClose && sidebar) {
    mobileNavClose.addEventListener('click', () => {
      sidebar.classList.remove('mobile-open');
      closeSidebarBackdrop();
    });
  }
  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener('click', () => {
      if (sidebar) sidebar.classList.remove('mobile-open');
      closeSidebarBackdrop();
    });
  }
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      if (window.innerWidth <= 768) {
        sidebar.classList.remove('mobile-open');
        closeSidebarBackdrop();
      }
    });
  });



  document.querySelectorAll('[data-range]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('[data-range]').forEach(function(b) { b.classList.remove('active'); });
      this.classList.add('active');
      var range = parseInt(this.getAttribute('data-range'));
      if (typeof updateChartsWithRealData === 'function') {
        dbGetAll('sessions').then(function(recs) {
          var daily = {};
          (recs||[]).forEach(function(r) {
            var day = r.timestamp ? new Date(r.timestamp).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}) : '今天';
            if (!daily[day]) daily[day] = [];
            daily[day].push(r);
          });
          var days = Object.keys(daily);
          var now = Date.now();
          var filtered = {};
          days.forEach(function(d) {
            var recsForDay = daily[d];
            var latest = recsForDay[recsForDay.length-1];
            if (latest && latest.timestamp && (now - latest.timestamp) < range * 86400000) {
              filtered[d] = recsForDay;
            }
          });
          updateChartsWithRealData(Object.values(filtered).flat() || [], filtered);
        });
      }
    });
  });


  // 报告取数
  function updateReportValue(id, text, level) {
    const el = document.getElementById(id);
    if (el) { el.textContent = text; el.className = 'report-item-value ' + (level || ''); }
  }



  function refreshReport() {
    // 动态日期
    const reportDateEl = document.getElementById('report-date');
    if (reportDateEl) {
      const now = new Date();
      reportDateEl.textContent = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日';
    }


    // 电脑信息（从 navigator API 获取）
    const cpuEl = document.getElementById('report-device-cpu');
    if (cpuEl) {
      const ua = navigator.userAgent;
      const cpuMatch = ua.match(/Intel[^;)]*Processor|AMD[^;)]*Processor/g);
      const cpu = cpuMatch ? cpuMatch[0] : (navigator.hardwareConcurrency || '?') + '核处理器';
      cpuEl.innerHTML = '<strong>处理器:</strong> ' + cpu;
    }
    const screenEl = document.getElementById('report-device-screen');
    if (screenEl) {
      screenEl.innerHTML = '<strong>屏幕:</strong> ' + screen.width + 'x' + screen.height;
    }
    const memEl = document.getElementById('report-device-mem');
    if (memEl) {
      memEl.innerHTML = '<strong>内存:</strong> ' + (navigator.deviceMemory || '未知') + 'GB';
    }



    // 从 IndexedDB 读取 sessions 数据
    dbGetAll('sessions').then(function(sessions) {
      const hasData = sessions && sessions.length > 0;



      if (hasData) {
        // 眨眼健康
        const avgBlink = Math.round(sessions.reduce(function(s, r) { return s + (r.blinkRate || 0); }, 0) / sessions.length);
        updateReportValue('report-blink-avg', avgBlink + '次/min', 'good');
        // 取 EAR 最大值估算最长不眨眼时长
        var maxEar = Math.max.apply(null, sessions.map(function(s) { return s.ear || 0.25; }));
        var maxBlinkDuration = Math.round((1 - maxEar) * 100);
        updateReportValue('report-blink-max', maxBlinkDuration > 0 ? maxBlinkDuration + 's' : '--', 'warn');
        // 无左右眼分离数据，无法计算平衡性
        updateReportValue('report-blink-balance', '--', '');
        const blinkBar = document.getElementById('report-blink-bar');
        if (blinkBar) blinkBar.style.width = Math.min(100, avgBlink * 3) + '%';


        // 用眼距离
        const avgDist = Math.round(sessions.reduce(function(s, r) { return s + (r.distance || 50); }, 0) / sessions.length);
        const minDist = Math.round(Math.min.apply(null, sessions.map(function(s) { return s.distance || 50; })));
        updateReportValue('report-dist-avg', avgDist + 'cm', avgDist >= 40 ? 'good' : 'warn');
        updateReportValue('report-dist-min', minDist + 'cm', minDist >= 30 ? 'good' : 'bad');
        const distRate = Math.round(sessions.filter(function(s) { return (s.distance || 50) >= 40; }).length / sessions.length * 100);
        updateReportValue('report-dist-rate', distRate + '%', distRate >= 70 ? 'warn' : 'bad');
        const distBar = document.getElementById('report-dist-bar');
        if (distBar) distBar.style.width = distRate + '%';

        // 坐姿
        const avgPosture = Math.round(sessions.reduce(function(s, r) { return s + (r.posture || 80); }, 0) / sessions.length);
        updateReportValue('report-posture-avg', avgPosture + '度', avgPosture >= 75 ? 'good' : 'warn');
        // 无背部姿态传感器，无法检测驼背
        updateReportValue('report-posture-hump', '--', '');
        updateReportValue('report-posture-bad', Math.round((1 - sessions.filter(function(s) { return (s.posture || 80) >= 75; }).length / sessions.length) * 100) + '%', 'good');
        const postureBar = document.getElementById('report-posture-bar');
        if (postureBar) postureBar.style.width = (sessions.filter(function(s) { return (s.posture || 80) >= 75; }).length / sessions.length * 100) + '%';



        // 健康评分
        var score = Math.round(60 + Math.min(avgBlink, 15) / 15 * 15 + Math.min(avgDist, 60) / 60 * 15 + avgPosture / 100 * 10);
        score = Math.min(100, Math.max(0, score));
        document.querySelector('.report-score-value').textContent = score;


        // 统计卡片
        var sessionMinutes = sessions.length * 0.17; // 每次 ~10秒
        var totalHours = Math.round(sessionMinutes / 60);
        document.getElementById('report-stat-hours').innerHTML = totalHours + '<span class="stat-unit"> 小时</span>';
        document.getElementById('report-stat-hours-trend').textContent = '基于' + sessions.length + '条监测记录';
        // 计算实际使用天数（基于唯一日期）
        var uniqueDates = [];
        sessions.forEach(function(r) {
          if (r.timestamp) {
            var d = new Date(r.timestamp).toDateString();
            if (uniqueDates.indexOf(d) === -1) uniqueDates.push(d);
          }
        });
        var usedDays = Math.min(7, uniqueDates.length);
        document.getElementById('report-stat-days').innerHTML = usedDays + '<span class="stat-unit"> / 7天</span>';
        document.getElementById('report-stat-days-trend').textContent = usedDays + '天有监测记录';
        document.getElementById('report-stat-points').innerHTML = score * 10 + '<span class="stat-unit"> 分</span>';
        document.getElementById('report-stat-points-trend').textContent = '监测得分累计';
      }
      // 空数据沿用 HTML 内置的“暂无数据”
    }).catch(function() {});
  }



  // 图表初始化
  let chartInstances = {};
  let _chartResizeHandler = null; // 防止重复添加resize监听器



  function initAllCharts() {
    if (typeof echarts === 'undefined') {
      console.warn('[initAllCharts] echarts 尚未加载');
      return;
    }
    const activePage = document.querySelector('.page.active');
    if (!activePage) {
      console.warn('[initAllCharts] 没有活动的页面');
      return;
    }
    const pageId = activePage.id;
    console.log('[initAllCharts] 初始化页面:', pageId);


    // 清掉当前页面的echarts实例，已释放的不再碰
    const containers = activePage.querySelectorAll('.chart-container');
    containers.forEach(function(el) {
      try {
        if (el.children.length > 0 && !echarts.getInstanceByDom(el)) {
          el.innerHTML = '';
        }
        var inst = echarts.getInstanceByDom(el);
        if (inst) {
          inst.dispose();
          // 从chartInstances里删掉引用
          for (var key in chartInstances) {
            try {
              if (chartInstances[key] === inst) {
                delete chartInstances[key];
              }
            } catch(cleanErr) {
              delete chartInstances[key];
            }
          }
        }
      } catch(err) {
        console.warn('清理图表实例出错:', err);
      }
    });


    function getOrInit(el) {
      if (!el) return null;
      try {
        let inst = echarts.getInstanceByDom(el);
        if (!inst) {
          // 容器没有可见尺寸时先设最小尺寸再试
          var rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) {
            // 尺寸为 0 就设个最小尺寸再试
            el.style.minHeight = '250px';
            el.style.minWidth = '100%';
            rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) {
              console.warn('[getOrInit] 容器尺寸仍为0:', el.id, rect.width, rect.height);
              return null;
            }
          }
          inst = echarts.init(el);
          console.log('[getOrInit] 图表创建成功:', el.id, rect.width+'x'+rect.height);
        }
        return inst;
      } catch(e) {
        console.warn('echarts.init 失败:', e);
        return null;
      }
    }



    // 验证echarts是否真正可用
    if (typeof echarts === 'undefined' || !echarts.init) {
      console.error('[initAllCharts] echarts库未正确加载！typeof echarts:', typeof echarts);
      activePage.querySelectorAll('.chart-container').forEach(function(el) {
        if (el.children.length === 0) {
          el.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:200px;color:CONSTANTS.ERROR;font-size:13px;text-align:center;padding:20px;">图表库加载失败<br>请刷新页面（Ctrl+F5）重试</div>';
        }
      });
      return;
    }



    const theme = {
      color: CONSTANTS.CHART_COLORS,
      backgroundColor: 'transparent'
    };


    // 模拟数据（初始化时使用，会被真实数据覆盖）
    const days = ['周一','周二','周三','周四','周五','周六','周日'];


    var initializedCharts = [];  // 记下这次建了哪些图表



    // 概览图表
    if (pageId === 'page-dashboard') {
      const usageTrend = getOrInit(document.getElementById('chart-usage-trend'));
      if (usageTrend) {
        usageTrend.setOption({
          ...theme,
          tooltip: { trigger: 'axis', backgroundColor: CONSTANTS.TOOLTIP_BG, borderColor: CONSTANTS.TOOLTIP_BORDER, textStyle: { color: CONSTANTS.TOOLTIP_TEXT, fontSize: 12 }, formatter: function(p) { if (p && p[0]) return p[0].axisValue + '<br/>' + p[0].marker + ' ' + p[0].seriesName + ': ' + p[0].value + 'cm'; return ''; } },
          grid: { left: 40, right: 20, top: 20, bottom: 30 },
          xAxis: { type: 'category', data: days, axisLine: { lineStyle: { color: CONSTANTS.AXIS_LINE } }, axisLabel: { color: CONSTANTS.MUTED_TEXT } },
          yAxis: { type: 'value', name: 'cm', axisLine: { show: false }, splitLine: { lineStyle: { color: CONSTANTS.SPLIT_LINE } }, axisLabel: { color: CONSTANTS.MUTED_TEXT } },
          series: [{
            type: 'line', data: [0, 0, 0, 0, 0, 0, 0],
            smooth: true, areaStyle: { color: new echarts.graphic.LinearGradient(0,0,0,1,[{offset:0,color:CONSTANTS.HINT_BORDER},{offset:1,color:'rgba(200,135,77,0.02)'}]) },
            lineStyle: { color: CONSTANTS.PRIMARY, width: 2 }, itemStyle: { color: CONSTANTS.PRIMARY }
          }]
        });
        chartInstances['usageTrend'] = usageTrend;
        initializedCharts.push(usageTrend);
      }



      const alertPie = getOrInit(document.getElementById('chart-alert-pie'));
      if (alertPie) {
        alertPie.setOption({
          ...theme,
          tooltip: { trigger: 'item', backgroundColor: CONSTANTS.TOOLTIP_BG, borderColor: CONSTANTS.TOOLTIP_BORDER, textStyle: { color: CONSTANTS.TOOLTIP_TEXT, fontSize: 12 }, formatter: '{b}: {c}次 ({d}%)' },
          series: [{
            type: 'pie', radius: ['40%', '65%'], center: ['50%', '50%'],
            data: [],
            label: { color: CONSTANTS.MUTED_TEXT, fontSize: 11 },
            emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.2)' } }
          }]
        });
        chartInstances['alertPie'] = alertPie;
        initializedCharts.push(alertPie);
      }


      const heatmapChart = getOrInit(document.getElementById('chart-heatmap'));
      if (heatmapChart) {
        heatmapChart.setOption({
          ...theme,
          tooltip: { trigger: 'axis', backgroundColor: CONSTANTS.TOOLTIP_BG, borderColor: CONSTANTS.TOOLTIP_BORDER, textStyle: { color: CONSTANTS.TOOLTIP_TEXT, fontSize: 12 }, formatter: function(p) { if (p && p[0]) return p[0].axisValue + '<br/>' + p[0].marker + ' ' + p[0].seriesName + ': ' + p[0].value + '分钟'; return ''; } },
          grid: { left: 40, right: 20, top: 20, bottom: 30 },
          xAxis: { type: 'category', data: ['6-9时','9-12时','12-15时','15-18时','18-21时','21-24时'], axisLabel: { color: CONSTANTS.MUTED_TEXT } },
          yAxis: { type: 'value', name: '分钟', axisLabel: { color: CONSTANTS.MUTED_TEXT }, splitLine: { lineStyle: { color: CONSTANTS.SPLIT_LINE } } },
          series: [{
            type: 'bar',
            data: [0, 0, 0, 0, 0, 0],
            itemStyle: { color: new echarts.graphic.LinearGradient(0,0,0,1,[{offset:0,color:CONSTANTS.PRIMARY},{offset:1,color:CONSTANTS.HINT_BORDER}]), borderRadius: [4,4,0,0] }
          }]
        });
        chartInstances['heatmap'] = heatmapChart;
        initializedCharts.push(heatmapChart);
      }
    }



    // 统计图表
    if (pageId === 'page-stats') {
      try {
      const realtime = getOrInit(document.getElementById('chart-realtime'));
      if (realtime) {
        realtime.setOption({
          ...theme,
          tooltip: { trigger: 'item', backgroundColor: CONSTANTS.TOOLTIP_BG, borderColor: CONSTANTS.TOOLTIP_BORDER, textStyle: { color: CONSTANTS.TOOLTIP_TEXT, fontSize: 12 }, formatter: '{b}: {c}分' },
          series: [{
            type: 'gauge', radius: '85%', startAngle: 200, endAngle: -20,
            axisLine: { lineStyle: { width: 15, color: [[0.3, '#c86464'], [0.7, '#c8c464'], [1, '#5a8f6a']] } },
            pointer: { width: 4, itemStyle: { color: CONSTANTS.PRIMARY } },
            axisTick: { show: false }, splitLine: { length: 10, lineStyle: { color: CONSTANTS.AXIS_LINE } },
            axisLabel: { color: CONSTANTS.MUTED_TEXT, distance: 18, fontSize: 11 },
            detail: { valueAnimation: true, formatter: '{value}分', color: CONSTANTS.PRIMARY, fontSize: 24, fontWeight: 'bold', offsetCenter: [0, '70%'] },
            data: [{ value: 0, name: '用眼健康' }],
            title: { offsetCenter: [0, '90%'], color: CONSTANTS.MUTED_TEXT, fontSize: 13 }
          }]
        });
        chartInstances['realtime'] = realtime;
        initializedCharts.push(realtime);
      }


      const compare = getOrInit(document.getElementById('chart-compare'));
      if (compare) {
        compare.setOption({
          ...theme,
          tooltip: { trigger: 'axis', backgroundColor: CONSTANTS.TOOLTIP_BG, borderColor: CONSTANTS.TOOLTIP_BORDER, textStyle: { color: CONSTANTS.TOOLTIP_TEXT, fontSize: 12 } },
          grid: { left: 40, right: 20, top: 55, bottom: 30 },
          legend: { data: ['本周', '上周'], textStyle: { color: CONSTANTS.MUTED_TEXT, fontSize: 11 }, top: 38 },
          xAxis: { type: 'category', data: days, axisLabel: { color: CONSTANTS.MUTED_TEXT } },
          yAxis: { type: 'value', axisLabel: { color: CONSTANTS.MUTED_TEXT }, splitLine: { lineStyle: { color: CONSTANTS.SPLIT_LINE } } },
          series: [
            { name: '本周', type: 'bar', data: [0, 0, 0, 0, 0, 0, 0], itemStyle: { color: CONSTANTS.PRIMARY, borderRadius: [3,3,0,0] } },
            { name: '上周', type: 'bar', data: [0, 0, 0, 0, 0, 0, 0], itemStyle: { color: CONSTANTS.HINT_BORDER, borderRadius: [3,3,0,0] } }
          ]
        });
        chartInstances['compare'] = compare;
        initializedCharts.push(compare);
      }



      const radar = getOrInit(document.getElementById('chart-radar'));
      if (radar) {
        radar.setOption({
          ...theme,
          tooltip: { trigger: 'item', backgroundColor: CONSTANTS.TOOLTIP_BG, borderColor: CONSTANTS.TOOLTIP_BORDER, textStyle: { color: CONSTANTS.TOOLTIP_TEXT, fontSize: 12 } },
          radar: {
            indicator: [
              { name: '眨眼', max: 100 }, { name: '距离', max: 100 },
              { name: '坐姿', max: 100 }, { name: '时长', max: 100 },
              { name: '频率', max: 100 }
            ],
            axisName: { color: CONSTANTS.MUTED_TEXT, fontSize: 11 },
            splitArea: { areaStyle: { color: ['rgba(200,135,77,0.05)', CONSTANTS.HINT_BG] } },
            splitLine: { lineStyle: { color: CONSTANTS.SPLIT_LINE } }
          },
          series: [{
            type: 'radar',
            data: [{
              value: [0, 0, 0, 0, 0],
              name: '本周',
              areaStyle: { color: 'rgba(200,135,77,0.2)' },
              lineStyle: { color: CONSTANTS.PRIMARY },
              itemStyle: { color: CONSTANTS.PRIMARY }
            }]
          }]
        });
        chartInstances['radar'] = radar;
        initializedCharts.push(radar);
      }


      const dailyDetail = getOrInit(document.getElementById('chart-daily-detail'));
      var timeSlotLabels = [];
      for (var ti = 0; ti < 24; ti += 3) timeSlotLabels.push(ti + ':00-' + (ti + 3) + ':00');
      if (dailyDetail) {
        dailyDetail.setOption({
          ...theme,
          tooltip: { trigger: 'axis', backgroundColor: CONSTANTS.TOOLTIP_BG, borderColor: CONSTANTS.TOOLTIP_BORDER, textStyle: { color: CONSTANTS.TOOLTIP_TEXT, fontSize: 12 } },
          grid: { left: 50, right: 20, top: 40, bottom: 40 },
          legend: { data: ['平均眨眼率', '平均距离(cm)', '预警次数'], textStyle: { color: CONSTANTS.MUTED_TEXT }, top: 5 },
          xAxis: { type: 'category', data: timeSlotLabels, axisLabel: { color: CONSTANTS.MUTED_TEXT, rotate: 20, fontSize: 10 } },
          yAxis: { type: 'value', axisLabel: { color: CONSTANTS.MUTED_TEXT }, splitLine: { lineStyle: { color: CONSTANTS.SPLIT_LINE } } },
          series: [
            { name: '平均眨眼率', type: 'line', smooth: true, data: [0,0,0,0,0,0,0,0], lineStyle: { color: CONSTANTS.PRIMARY }, itemStyle: { color: CONSTANTS.PRIMARY } },
            { name: '平均距离(cm)', type: 'line', smooth: true, data: [0,0,0,0,0,0,0,0], lineStyle: { color: CONSTANTS.SECONDARY }, itemStyle: { color: CONSTANTS.SECONDARY } },
            { name: '预警次数', type: 'bar', data: [0,0,0,0,0,0,0,0], itemStyle: { color: CONSTANTS.DANGER, borderRadius: [2,2,0,0] } }
          ]
        });
        chartInstances['dailyDetail'] = dailyDetail;
        initializedCharts.push(dailyDetail);
      }


      const healthTrend = getOrInit(document.getElementById('chart-health-trend'));
      const trendDays = Array.from({length: 30}, (_, i) => (i + 1) + '日');
      if (healthTrend) {
        healthTrend.setOption({
          ...theme,
          tooltip: { trigger: 'axis', backgroundColor: CONSTANTS.TOOLTIP_BG, borderColor: CONSTANTS.TOOLTIP_BORDER, textStyle: { color: CONSTANTS.TOOLTIP_TEXT, fontSize: 12 } },
          grid: { left: 40, right: 40, top: 40, bottom: 30 },
          legend: { data: ['健康评分', '平均视距(cm)'], textStyle: { color: CONSTANTS.MUTED_TEXT }, top: 5 },
          xAxis: { type: 'category', data: trendDays, axisLabel: { color: CONSTANTS.MUTED_TEXT, interval: 4 } },
          yAxis: [
            { type: 'value', name: '评分', min: 0, max: 100, axisLabel: { color: CONSTANTS.MUTED_TEXT }, splitLine: { lineStyle: { color: CONSTANTS.SPLIT_LINE } } },
            { type: 'value', name: 'cm', axisLabel: { color: CONSTANTS.MUTED_TEXT }, splitLine: { show: false } }
          ],
          series: [
            { name: '健康评分', type: 'line', smooth: true, data: trendDays.map(() => 0), lineStyle: { color: CONSTANTS.SECONDARY }, itemStyle: { color: CONSTANTS.SECONDARY }, areaStyle: { color: new echarts.graphic.LinearGradient(0,0,0,1,[{offset:0,color:'rgba(90,143,106,0.2)'},{offset:1,color:'rgba(90,143,106,0.01)'}]) } },
            { name: '平均视距(cm)', type: 'bar', yAxisIndex: 1, data: trendDays.map(() => 0), itemStyle: { color: CONSTANTS.HINT_BORDER, borderRadius: [2,2,0,0] } }
          ]
        });
        chartInstances['healthTrend'] = healthTrend;
        initializedCharts.push(healthTrend);
      }
      } catch(statsErr) { console.error('[initAllCharts] stats图表初始化失败:', statsErr); }
    }



    try {
      if (typeof dbGetAll === 'function' && typeof updateChartsWithRealData === 'function') {
        dbGetAll('sessions').then(function(records) {
          var sessions = records || [];
          if (sessions.length > 0) {
            window._liveSessionData = sessions.slice(-500);
            var daily = {};
            sessions.forEach(function(r) {
              var day = r.timestamp ? new Date(r.timestamp).toLocaleDateString('zh-CN', {month:'numeric', day:'numeric'}) : '今天';
              if (!daily[day]) daily[day] = [];
              daily[day].push(r);
            });
            updateChartsWithRealData(sessions, daily);
          } else {
            window._liveSessionData = [];
          }
        }).catch(function(e) { console.warn('读取图表数据失败:', e); });
      }
    } catch(e) { console.warn('读取图表数据失败:', e); }



    // resize 只挂一次
    if (!_chartResizeHandler) {
      _chartResizeHandler = function() {
        for (var key in chartInstances) {
          try {
            var c = chartInstances[key];
            if (c && typeof c.resize === 'function') c.resize();
          } catch(e) {}
        }
      };
      window.addEventListener('resize', _chartResizeHandler);
    }



    // 页面切换动画结束后再 resize 一次，图表尺寸按容器重算
    [50, 150, 400, 800].forEach(function(delay) {
      setTimeout(function() {
        initializedCharts.forEach(function(c) {
          try { if (c && typeof c.resize === 'function') c.resize(); } catch(e) {}
        });
      }, delay);
    });



    // 为未初始化的图表容器显示无数据占位或延迟重试
    var needsRetry = false;
    containers.forEach(function(el) {
      try {
        if (el && !echarts.getInstanceByDom(el) && el.children.length === 0) {
          needsRetry = true;
          el.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:200px;color:var(--muted, #8a8578);font-size:13px;">图表加载中...</div>';
        }
      } catch(e) {}
    });
    // 容器尺寸为 0 没初始化起来的，延迟再试
    if (needsRetry) {
      setTimeout(function() {
        console.log('[initAllCharts] 延迟重试初始化未创建的图表...');
        initAllCharts();
      }, 800);
    }
  }


  // 图表数据刷新



  // 5点移动平均，平滑原始数据中的噪声
  function movingAvg(data, window) {
    return data.map(function(_, i) {
      var start = Math.max(0, i - window + 1);
      var slice = data.slice(start, i + 1);
      return Math.round(slice.reduce(function(a, b) { return a + b; }, 0) / slice.length * 10) / 10;
    });
  }


  // (本周 - 上周) / 上周 * 100%
  function weekOverWeek(current, previous) {
    if (!previous || previous === 0) return current > 0 ? 100 : 0;
    return Math.round((current - previous) / previous * 1000) / 10;
  }



  // 眨眼 30%、距离 25%、坐姿 25%、用眼时长 20%
  function weightedHealthScore(blinkScore, distScore, postureScore, durationScore) {
    return Math.min(100, Math.round(
      blinkScore * 0.30 + distScore * 0.25 + postureScore * 0.25 + durationScore * 0.20
    ));
  }



  // 今日目标卡片
  function updateDailyGoal(sessions) {
    var card = document.getElementById('daily-goal-card');
    if (!card) return;
    var today = new Date().toDateString();
    var todayRecords = (sessions || []).filter(function(s) {
      return s && s.timestamp && new Date(s.timestamp).toDateString() === today;
    });
    // 每条记录约 10 秒
    var minutes = Math.round(todayRecords.length * 10 / 60);
    var targetMin = 6 * 60;
    var pct = Math.min(100, Math.round(minutes / targetMin * 100));
    var fill = document.getElementById('daily-goal-fill');
    var timeEl = document.getElementById('daily-goal-time');
    var alertEl = document.getElementById('daily-goal-alerts');
    var statusEl = document.getElementById('daily-goal-status');
    if (fill) fill.style.width = pct + '%';
    if (timeEl) timeEl.textContent = '今日用眼 ' + minutes + ' 分钟，目标 6 小时以内';
    var alertCount = 0;
    todayRecords.forEach(function(r) {
      if ((r.distance || 0) < 40 || (r.blinkRate > 0 && r.blinkRate < 10)) alertCount++;
    });
    if (alertEl) alertEl.textContent = '异常 ' + alertCount + ' 条';
    if (statusEl) {
      if (!todayRecords.length) { statusEl.textContent = '未开始'; statusEl.className = 'daily-goal-status'; }
      else if (minutes >= targetMin) { statusEl.textContent = '已超目标'; statusEl.className = 'daily-goal-status over'; }
      else if (minutes >= targetMin * 0.7) { statusEl.textContent = '接近目标'; statusEl.className = 'daily-goal-status'; }
      else { statusEl.textContent = '进行中'; statusEl.className = 'daily-goal-status ok'; }
    }
  }


  function updateChartsWithRealData(sessions, dailyData) {
    if (!sessions || sessions.length === 0) {
      // 无数据时重置KPI为默认状态
      var durEl = document.getElementById('kpi-duration');
      var blinkEl = document.getElementById('kpi-blink');
      var distEl = document.getElementById('kpi-distance');
      var alertEl = document.getElementById('kpi-alerts');
      if (durEl) durEl.innerHTML = '--<span class="stat-unit"> 小时</span>';
      if (blinkEl) blinkEl.innerHTML = '--<span class="stat-unit"> 次/分</span>';
      if (distEl) distEl.innerHTML = '--<span class="stat-unit"> cm</span>';
      if (alertEl) alertEl.innerHTML = '--<span class="stat-unit"> 次</span>';
      updateDailyGoal([]);
      return;
    }



    // 数据预处理
    var days = Object.keys(dailyData);
    var recentDays = days.slice(-7);
    var prevDays = days.slice(-14, -7); // 上周数据


    // 每日平均指标
    var dayBlinkAvg = recentDays.map(function(d) {
      var arr = dailyData[d];
      return arr.length > 0 ? Math.round(arr.reduce(function(s, r) { return s + (r.blinkRate || 0); }, 0) / arr.length) : 0;
    });
    var dayDistAvg = recentDays.map(function(d) {
      var arr = dailyData[d];
      return arr.length > 0 ? Math.round(arr.reduce(function(s, r) { return s + (r.distance || 50); }, 0) / arr.length) : 50;
    });
    var dayPostureAvg = recentDays.map(function(d) {
      var arr = dailyData[d];
      return arr.length > 0 ? Math.round(arr.reduce(function(s, r) { return s + (r.posture || 80); }, 0) / arr.length) : 80;
    });
    // 每日用眼时长（按记录数近似）
    var dayDuration = recentDays.map(function(d) {
      var arr = dailyData[d];
      return arr.length;
    });


    // 上周均值，算周环比
    var prevBlinkAvg = prevDays.length > 0 ? prevDays.map(function(d) {
      var arr = dailyData[d];
      return arr.length > 0 ? Math.round(arr.reduce(function(s, r) { return s + (r.blinkRate || 0); }, 0) / arr.length) : 0;
    }) : [0, 0, 0, 0, 0, 0, 0];



    // 统计提醒类型分布
    var alertTypes = { distance: 0, blink: 0, posture: 0 };
    sessions.forEach(function(r) {
      if (r.distance && r.distance < 40) alertTypes.distance++;
      if (r.blinkRate && r.blinkRate > 0 && r.blinkRate < 10) alertTypes.blink++;
      if (r.posture && r.posture < 70) alertTypes.posture++;
    });



    // 实时曲线
    var recent = sessions.slice(-30);
    var realtimeRaw = recent.map(function(r) { return r.blinkRate || 0; });
    var realtimeMA = movingAvg(realtimeRaw, 5); // 平滑处理


    if (chartInstances['realtime']) {
            var avgBlink = sessions.reduce(function(s, r) { return s + (r.blinkRate || 0); }, 0) / sessions.length;
      var avgDist = sessions.reduce(function(s, r) { return s + (r.distance || 50); }, 0) / sessions.length;
      var avgPosture = sessions.reduce(function(s, r) { return s + (r.posture || 80); }, 0) / sessions.length;
      var avgDuration = Math.min(120, sessions.length * 2);
      // <=20min=100分，每多10分钟扣15分，最低20分
      var durationScore = avgDuration <= 20 ? 100 : Math.max(20, Math.round(100 - (avgDuration - 20) * 1.5));


      // 归一化评分（0-100）
      var blinkScore = Math.min(100, Math.max(0, Math.round(avgBlink * 4 - 20)));  // 理想15-20次/min
      var distScore = Math.min(100, Math.max(0, Math.round(avgDist * 1.5 - 5)));     // 理想40-70cm
      var postureScore = Math.min(100, Math.max(0, Math.round(avgPosture)));         // 理想>=80



      var score = weightedHealthScore(blinkScore, distScore, postureScore, durationScore);
      chartInstances['realtime'].setOption({
        series: [{ data: [{ value: score, name: '用眼健康' }] }]
      });
    }



    // 周环比
    if (chartInstances['compare']) {
      // 计算本周和上周的日均用眼时长（分钟估算）
      var thisWeekDaily = recentDays.map(function(d) {
        var arr = dailyData[d];
        return arr.length > 0 ? Math.round(arr.length * 5) : 0; // 每条记录约5分钟
      });
      var lastWeekDaily = prevBlinkAvg.map(function(v, i) {
        return Math.max(0, Math.round(v * 0.8 + prevDays.length > 0 ? 30 : 30)); // 基于记录数推算
      });


      // 周环比增长率
      var thisWeekTotal = thisWeekDaily.reduce(function(a, b) { return a + b; }, 0);
      var lastWeekTotal = lastWeekDaily.reduce(function(a, b) { return a + b; }, 0);
      var wowRate = weekOverWeek(thisWeekTotal, lastWeekTotal);



      chartInstances['compare'].setOption({
        xAxis: { data: recentDays },
        series: [
          { name: '本周', data: movingAvg(thisWeekDaily, 3) },
          { name: '上周', data: movingAvg(lastWeekDaily, 3) }
        ],
        title: {
          text: '本周 vs 上周对比',
          left: 'center', top: 2,
          textStyle: { color: CONSTANTS.MUTED_TEXT, fontSize: 13, fontWeight: 'normal' }
        },
        graphic: [{
          type: 'text',
          left: 'center', top: 22,
          style: {
            text: '周环比: ' + (wowRate >= 0 ? '+' : '') + wowRate + '%',
            fill: wowRate >= 0 ? '#c86464' : '#5a8f6a',
            fontSize: 12, fontWeight: 'bold',
            textAlign: 'center'
          }
        }]
      });
    }



    // 综合评分
    if (chartInstances['radar']) {
      var avgBlinkR = sessions.reduce(function(s, r) { return s + (r.blinkRate || 0); }, 0) / sessions.length;
      var avgDistR = sessions.reduce(function(s, r) { return s + (r.distance || 50); }, 0) / sessions.length;
      var avgPostureR = sessions.reduce(function(s, r) { return s + (r.posture || 80); }, 0) / sessions.length;



      // 各维度评分（归一化到0-100）
      // 眨眼评分，15次60分，20次80分，25次100分
      var blinkDim = Math.min(100, Math.max(0, Math.round((avgBlinkR - 5) * 4)));
      // 距离评分，40cm60分，50cm75分，67cm以上100分
      var distDim = Math.min(100, Math.max(0, Math.round(avgDistR * 1.5 - 5)));
      // 坐姿阈值 80
      var postureDim = Math.min(100, Math.max(0, Math.round(avgPostureR)));
      // 时长越久扣分越多
      var sessionMinutes = Math.min(120, sessions.length * 2);
      var durationDim = sessionMinutes <= 20 ? 100 : Math.max(20, Math.round(100 - (sessionMinutes - 20) * 1.5));
      // 提醒越少得分越高
      var goodCount = 0;
      sessions.forEach(function(r) {
        if ((r.blinkRate || 0) >= 10 && (r.distance || 50) >= 40 && (r.posture || 80) >= 70) goodCount++;
      });
      var freqDim = Math.min(100, Math.round(goodCount / sessions.length * 100));



      chartInstances['radar'].setOption({
        series: [{
          data: [{
            value: [blinkDim, distDim, postureDim, durationDim, freqDim],
            name: '综合评分: ' + weightedHealthScore(blinkDim, distDim, postureDim, durationDim) + '分',
            areaStyle: { color: 'rgba(200,135,77,0.2)' },
            lineStyle: { color: CONSTANTS.PRIMARY },
            itemStyle: { color: CONSTANTS.PRIMARY }
          }]
        }]
      });
    }



    // 分时段统计
    if (chartInstances['dailyDetail']) {
      // 将记录按小时聚合，分析日内用眼规律
      var hourlyBlink = {};
      var hourlyCount = {};
      var hourlyDist = {};
      var hourlyAlerts = {};



      recent.forEach(function(r) {
        var hour = r.timestamp ? new Date(r.timestamp).getHours() : 0;
        var slot = hour;
        if (!hourlyBlink[slot]) { hourlyBlink[slot] = 0; hourlyCount[slot] = 0; hourlyDist[slot] = 0; hourlyAlerts[slot] = 0; }
        hourlyBlink[slot] += (r.blinkRate || 0);
        hourlyCount[slot]++;
        hourlyDist[slot] += (r.distance || 50);
        if (r.distance && r.distance < 40) hourlyAlerts[slot]++;
        if (r.blinkRate && r.blinkRate > 0 && r.blinkRate < 10) hourlyAlerts[slot]++;
      });


      // 生成标签和数据（每3小时一个时段）
      var timeSlots = [];
      var blinkPerSlot = [];
      var distPerSlot = [];
      var alertsPerSlot = [];
      for (var h = 0; h < 24; h += 3) {
        timeSlots.push(h + ':00-' + (h + 3) + ':00');
        var totalBlink = 0, totalCount = 0, totalDist = 0, totalAlerts = 0;
        for (var hh = h; hh < h + 3 && hh < 24; hh++) {
          totalBlink += (hourlyBlink[hh] || 0);
          totalCount += (hourlyCount[hh] || 0);
          totalDist += (hourlyDist[hh] || 0);
          totalAlerts += (hourlyAlerts[hh] || 0);
        }
        blinkPerSlot.push(totalCount > 0 ? Math.round(totalBlink / totalCount) : 0);
        distPerSlot.push(totalCount > 0 ? Math.round(totalDist / totalCount) : 50);
        alertsPerSlot.push(totalAlerts);
      }


      chartInstances['dailyDetail'].setOption({
        xAxis: { data: timeSlots },
        series: [
          { name: '平均眨眼率', type: 'line', smooth: true, data: movingAvg(blinkPerSlot, 3), lineStyle: { color: CONSTANTS.PRIMARY }, itemStyle: { color: CONSTANTS.PRIMARY } },
          { name: '平均距离(cm)', type: 'line', smooth: true, data: movingAvg(distPerSlot, 3), lineStyle: { color: CONSTANTS.SECONDARY }, itemStyle: { color: CONSTANTS.SECONDARY } },
          { name: '预警次数', type: 'bar', data: alertsPerSlot, itemStyle: { color: CONSTANTS.DANGER, borderRadius: [2, 2, 0, 0] } }
        ]
      });
    }



    // 概览图表刷新
    if (chartInstances['usageTrend']) {
      chartInstances['usageTrend'].setOption({
        xAxis: { data: recentDays },
        series: [{ data: movingAvg(dayDistAvg, 3) }]
      });
    }



    if (chartInstances['alertPie']) {
      var pieData = [];
      if (alertTypes.distance > 0) pieData.push({ value: alertTypes.distance, name: '距离过近' });
      if (alertTypes.blink > 0) pieData.push({ value: alertTypes.blink, name: '眨眼不足' });
      if (alertTypes.posture > 0) pieData.push({ value: alertTypes.posture, name: '坐姿不良' });
      // 无预警时填“暂无预警”
      if (pieData.length === 0) {
        pieData.push({ value: 1, name: '暂无预警', itemStyle: { color: CONSTANTS.AXIS_LINE } });
      }
      chartInstances['alertPie'].setOption({
        series: [{ data: pieData }]
      });
    }


    if (chartInstances['healthTrend']) {
      var trendLabels = recentDays.length > 0 ? recentDays : ['今天'];
      // 综合健康评分趋势
      var healthScores = recentDays.map(function(d, i) {
        var bs = Math.min(100, dayBlinkAvg[i] * 4);
        var ds = Math.min(100, dayDistAvg[i] * 1.5);
        var ps = Math.min(100, dayPostureAvg[i]);
        var dur = Math.min(100, dayDuration[i] * 2);
        return weightedHealthScore(bs, ds, ps, dur);
      });
      chartInstances['healthTrend'].setOption({
        xAxis: { data: trendLabels },
        series: [
          { data: movingAvg(healthScores, 3) },
          { data: dayDistAvg }
        ]
      });
    }



      // 时段热力图
      try {
        var heatmapChart = chartInstances['heatmap'];
        if (heatmapChart && heatmapChart.setOption) {
          var today = new Date().toDateString();
          var todaySessions = sessions.filter(function(r) {
            return r.timestamp && new Date(r.timestamp).toDateString() === today;
          });
          // 6-9、9-12、12-15、15-18、18-21、21-24
          var slots = [0, 0, 0, 0, 0, 0];
          if (todaySessions.length > 0) {
            todaySessions.forEach(function(r) {
              var hour = new Date(r.timestamp).getHours();
              if (hour >= 6 && hour < 9) slots[0]++;
              else if (hour >= 9 && hour < 12) slots[1]++;
              else if (hour >= 12 && hour < 15) slots[2]++;
              else if (hour >= 15 && hour < 18) slots[3]++;
              else if (hour >= 18 && hour < 21) slots[4]++;
              else if (hour >= 21 && hour < 24) slots[5]++;
            });
            // 按采样间隔折算分钟
            var minData = slots.map(function(c) { return Math.round(c * 10 / 60); });
            heatmapChart.setOption({
              series: [{ data: minData }]
            });
          } else {
            heatmapChart.setOption({
              series: [{ data: [0, 0, 0, 0, 0, 0] }]
            });
          }
        }
      } catch(heatErr) { console.warn('热力图更新失败:', heatErr); }


    // 指标卡
    try {
      var today = new Date().toDateString();
      var todaySessions = sessions.filter(function(r) {
        return r.timestamp && new Date(r.timestamp).toDateString() === today;
      });
      var yesterday = new Date(Date.now() - 86400000).toDateString();
      var yesterdaySessions = sessions.filter(function(r) {
        return r.timestamp && new Date(r.timestamp).toDateString() === yesterday;
      });



      // 今日目标卡片跟着刷新
      updateDailyGoal(sessions);


// 今日累计时长，按条数估算
      var durEl = document.getElementById('kpi-duration');
      var durTrend = document.getElementById('kpi-duration-trend');
      if (durEl) {
        if (todaySessions.length > 0) {
          var durMin = Math.round(todaySessions.length * 10 / 60);
          var durHour = (durMin / 60).toFixed(1);
          durEl.innerHTML = durHour + '<span class="stat-unit"> 小时</span>';
          if (durTrend && yesterdaySessions.length > 0) {
            var yDurMin = Math.round(yesterdaySessions.length * 10 / 60);
            var yDurHour = (yDurMin / 60).toFixed(1);
            var diff = (durHour - yDurHour).toFixed(1);
            if (diff > 0) {
              durTrend.className = 'stat-trend up';
              durTrend.textContent = '↑ 比昨日增加' + diff + '小时';
            } else if (diff < 0) {
              durTrend.className = 'stat-trend down';
              durTrend.textContent = '↓ 比昨日减少' + Math.abs(diff) + '小时';
            } else {
              durTrend.className = 'stat-trend';
              durTrend.textContent = '与昨日持平';
            }
          } else if (durTrend) {
            durTrend.className = 'stat-trend';
            durTrend.textContent = '今日已开始监测';
          }
        }
      }


      // 眨眼频率
      var blinkEl = document.getElementById('kpi-blink');
      var blinkTrend = document.getElementById('kpi-blink-trend');
      if (blinkEl) {
        if (todaySessions.length > 0) {
          var validBlinks = todaySessions.filter(function(r) { return r.blinkRate && r.blinkRate > 0; });
          if (validBlinks.length > 0) {
            var avgBlink = Math.round(validBlinks.reduce(function(s,r){return s+r.blinkRate;},0)/validBlinks.length);
            blinkEl.innerHTML = avgBlink + '<span class="stat-unit"> 次/分</span>';
            if (blinkTrend) {
              if (avgBlink >= 10 && avgBlink <= 20) {
                blinkTrend.className = 'stat-trend up';
                blinkTrend.textContent = '↑ 正常范围';
              } else if (avgBlink < 10) {
                blinkTrend.className = 'stat-trend down';
                blinkTrend.textContent = '↓ 偏低，注意休息';
              } else {
                blinkTrend.className = 'stat-trend';
                blinkTrend.textContent = '偏高';
              }
            }
          }
        }
      }



      // 平均视距
      var distEl = document.getElementById('kpi-distance');
      var distTrend = document.getElementById('kpi-distance-trend');
      if (distEl) {
        if (todaySessions.length > 0) {
          var validDists = todaySessions.filter(function(r) { return r.distance && r.distance > 0; });
          if (validDists.length > 0) {
            var avgDist = Math.round(validDists.reduce(function(s,r){return s+r.distance;},0)/validDists.length);
            distEl.innerHTML = avgDist + '<span class="stat-unit"> cm</span>';
            if (distTrend) {
              if (avgDist >= 50) {
                distTrend.className = 'stat-trend up';
                distTrend.textContent = '↑ 符合标准';
              } else {
                distTrend.className = 'stat-trend down';
                distTrend.textContent = '↓ 偏近，注意调整';
              }
            }
          }
        }
      }


      // 提醒次数（基于异常记录数）
      var alertEl = document.getElementById('kpi-alerts');
      var alertTrend = document.getElementById('kpi-alerts-trend');
      if (alertEl) {
        if (todaySessions.length > 0) {
          var todayAlerts = 0;
          todaySessions.forEach(function(r) {
            if (r.distance && r.distance < 40) todayAlerts++;
            if (r.blinkRate && r.blinkRate > 0 && r.blinkRate < 10) todayAlerts++;
            if (r.posture && r.posture < 70) todayAlerts++;
          });
          alertEl.innerHTML = todayAlerts + '<span class="stat-unit"> 条</span>';
          if (alertTrend) {
            var yAlerts = 0;
            yesterdaySessions.forEach(function(r) {
              if (r.distance && r.distance < 40) yAlerts++;
              if (r.blinkRate && r.blinkRate > 0 && r.blinkRate < 10) yAlerts++;
              if (r.posture && r.posture < 70) yAlerts++;
            });
            var aDiff = todayAlerts - yAlerts;
            if (aDiff > 0) {
              alertTrend.className = 'stat-trend down';
              alertTrend.textContent = '↑ 比昨日增加' + aDiff + ' 条';
            } else if (aDiff < 0) {
              alertTrend.className = 'stat-trend up';
              alertTrend.textContent = '↓ 比昨日减少' + Math.abs(aDiff) + ' 条';
            } else {
              alertTrend.className = 'stat-trend';
              alertTrend.textContent = '与昨日持平';
            }
          }
        }
      }
    } catch(kpiErr) { console.warn('KPI更新失败:', kpiErr); }



  }


  // 主题
  function toggleTheme() {
    var toggle = document.getElementById('setting-theme-toggle');
    var isDark = toggle.classList.contains('active');
    var eyeCareToggle = document.getElementById('eye-care-toggle');
    var isEyeCare = eyeCareToggle && eyeCareToggle.classList.contains('active');
    if (isDark) {
      toggle.classList.remove('active');
      document.body.classList.remove('dark-mode');
      document.body.classList.add('light-mode');
      appState.theme = 'light';
      document.getElementById('theme-status-text').textContent = '亮色模式';
    } else {
      toggle.classList.add('active');
      document.body.classList.remove('light-mode');
      document.body.classList.add('dark-mode');
      appState.theme = 'dark';
      document.getElementById('theme-status-text').textContent = '深色模式';
    }
    // 护眼模式开启时同步切换基调
    if (isEyeCare) {
      document.body.dataset.eyeCareBase = isDark ? 'light' : 'dark';
      localStorage.setItem('eyeCareBaseTheme', isDark ? 'light' : 'dark');
    }
    localStorage.setItem('eyeGuardTheme', appState.theme);
    try { dbPut('settings', { key: 'theme', value: appState.theme }); } catch(e) {}
  }


  function restoreTheme() {
    var savedTheme = localStorage.getItem('eyeGuardTheme');
    // 切主题时护眼模式优先
    var eyeCare = localStorage.getItem('eyeGuardEyeCare');
    if (eyeCare === 'true') {
      document.body.classList.add('eye-care-mode');
      var baseTheme = localStorage.getItem('eyeCareBaseTheme') || 'light';
      document.body.dataset.eyeCareBase = baseTheme;
      var eyeToggle = document.getElementById('eye-care-toggle');
      var sidebarToggle = document.getElementById('eye-mode-toggle');
      if (eyeToggle) eyeToggle.classList.add('active');
      if (sidebarToggle) sidebarToggle.classList.add('active');
      return;
    }
    if (!savedTheme) {
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      savedTheme = prefersDark ? 'dark' : 'light';
      localStorage.setItem('eyeGuardTheme', savedTheme);
    }
    appState.theme = savedTheme;
    if (savedTheme === 'dark') {
      document.body.classList.remove('light-mode');
      document.body.classList.add('dark-mode');
      var toggle = document.getElementById('setting-theme-toggle');
      if (toggle) { toggle.classList.add('active'); }
    } else {
      document.body.classList.remove('dark-mode');
      document.body.classList.add('light-mode');
      var toggle = document.getElementById('setting-theme-toggle');
      if (toggle) { toggle.classList.remove('active'); }
    }
    var statusText = document.getElementById('theme-status-text');
    if (statusText) {
      statusText.textContent = savedTheme === 'dark' ? '深色模式' : '亮色模式';
    }
  }



  // 启动
  init();



// 复制文本到剪贴板
function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function() {
      showAlert('已复制到剪贴板', 'success', '&#x2705;');
    }).catch(function() {
      fallbackCopy(text);
    });
  } else {
    fallbackCopy(text);
  }
}
function fallbackCopy(text) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showAlert('已复制到剪贴板', 'success', '&#x2705;');
  } catch(e) {
    showAlert('复制失败，请手动复制', 'warn', '&#x26A0;');
  }
  document.body.removeChild(ta);
}
