// 模型加载后，关键点在本文件换算成距离和姿态



let monitorStream = null;
  let monitorAnimFrame = null; // 监测循环的定时器 ID
  let monitorSessionStart = null;
  let monitorAlertCount = 0;
  let blinkHistory = [];
  let lastBlinkTime = 0;
  let monitorTooCloseStart = null;
  let lastBeepTime = 0;



  // 声音提醒的计时状态
  let badStatusStartTime = {};
  let lastSoundAlertTime = 0;
  const SOUND_COOLDOWN = 15000;  // 同一声音 15 秒内不重复


  let lastFallbackBrightness = undefined;
  let lastFrameBrightness = undefined;
  let lastEAR = undefined;
  let monitorCanvasCtx = null;



  // 人脸关键点模型
  let faceLandmarker = null;
  let mediapipeInitializing = false;
  let mediapipeLastVideoTime = -1;



  // 暴露到 window 方便调试
  Object.defineProperty(window, 'faceLandmarker', {
    get: function() { return faceLandmarker; },
    set: function(v) { faceLandmarker = v; }
  });



  // 初始化人脸关键点模型
  // 模型缓存在 IndexedDB，下载后不再重复拉取
  var MODEL_CACHE_DB = 'eyeguard_model_cache';
  var MODEL_CACHE_STORE = 'models';
  var MODEL_CACHE_KEY = 'face_landmarker_task_v1';
  var MODEL_CACHE_VERSION = '20260718'; // 模型文件版本，变化时自动刷新缓存



  function getCachedModel() {
    return new Promise(function(resolve) {
      try {
        var req = indexedDB.open(MODEL_CACHE_DB, 1);
        req.onupgradeneeded = function(e) {
          e.target.result.createObjectStore(MODEL_CACHE_STORE);
        };
        req.onsuccess = function(e) {
          try {
            var db = e.target.result;
            var tx = db.transaction(MODEL_CACHE_STORE, 'readonly');
            var store = tx.objectStore(MODEL_CACHE_STORE);
            var getReq = store.get(MODEL_CACHE_KEY);
            getReq.onsuccess = function() {
              var result = getReq.result;
              if (result && result.version === MODEL_CACHE_VERSION && result.blob instanceof Blob) {
                console.log('[模型缓存] 命中本地缓存: ' + (result.blob.size / 1024 / 1024).toFixed(1) + 'MB');
                resolve(result.blob);
              } else {
                resolve(null); // 无缓存或版本不匹配
              }
            };
            getReq.onerror = function() { resolve(null); };
            tx.oncomplete = function() { db.close(); };
          } catch(err) { resolve(null); }
        };
        req.onerror = function() { resolve(null); };
      } catch(err) { resolve(null); }
    });
  }



  function setCachedModel(blob) {
    return new Promise(function(resolve) {
      try {
        var req = indexedDB.open(MODEL_CACHE_DB, 1);
        req.onupgradeneeded = function(e) {
          e.target.result.createObjectStore(MODEL_CACHE_STORE);
        };
        req.onsuccess = function(e) {
          try {
            var db = e.target.result;
            var tx = db.transaction(MODEL_CACHE_STORE, 'readwrite');
            var store = tx.objectStore(MODEL_CACHE_STORE);
            store.put({ version: MODEL_CACHE_VERSION, blob: blob, timestamp: Date.now() }, MODEL_CACHE_KEY);
            tx.oncomplete = function() {
              console.log('[模型缓存] 已保存到本地: ' + (blob.size / 1024 / 1024).toFixed(1) + 'MB');
              db.close();
              resolve(true);
            };
            tx.onerror = function() { db.close(); resolve(false); };
          } catch(err) { resolve(false); }
        };
        req.onerror = function() { resolve(false); };
      } catch(err) { resolve(false); }
    });
  }

  // 随包文件解压后的真实字节数。线上（GitHub Pages 等）会对 wasm/task 开 gzip，
  // 这时 content-length 是压缩后的长度，拿它当分母会让进度冲过 100%，压缩传输时改用这里的固定值
  var LOCAL_FILE_SIZES = {
    'face_landmarker.task': 3758596,
    'libs/mediapipe/wasm/vision_wasm_internal.wasm': 11153617
  };

  // 读本地文件并按字节回报进度
  async function readLocalBytes(url, label, fromPct, toPct) {
    var resp = await fetch(url);
    if (!resp.ok) throw new Error(url + ' 返回 HTTP ' + resp.status);
    var total = parseInt(resp.headers.get('content-length') || '0', 10);
    // gzip/br 传输时 content-length 和实际读出的解压字节对不上，弃用
    var contentEncoding = (resp.headers.get('content-encoding') || '').toLowerCase();
    if (contentEncoding && contentEncoding !== 'identity') total = 0;
    if (!total) total = LOCAL_FILE_SIZES[url] || 0;
    if (!resp.body || !total) {
      var whole = new Uint8Array(await resp.arrayBuffer());
      window._updateAILoadingProgress && window._updateAILoadingProgress(toPct, label + ' ' + (whole.length / 1048576).toFixed(1) + ' MB');
      return whole;
    }
    var reader = resp.body.getReader();
    var chunks = [];
    var loaded = 0;
    for (;;) {
      var step = await reader.read();
      if (step.done) break;
      chunks.push(step.value);
      loaded += step.value.length;
      window._updateAILoadingProgress && window._updateAILoadingProgress(
        fromPct + (toPct - fromPct) * Math.min(1, loaded / total),
        label + ' ' + (loaded / 1048576).toFixed(1) + ' / ' + (total / 1048576).toFixed(1) + ' MB'
      );
    }
    var bytes = new Uint8Array(loaded);
    var off = 0;
    for (var i = 0; i < chunks.length; i++) { bytes.set(chunks[i], off); off += chunks[i].length; }
    return bytes;
  }


  // file:// 下读不到本地文件，用随包的 base64 数据包解码
  function b64ToBytes(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }


  // 从 base64 包出 Blob URL，绕开 file:// 的网络限制
  function b64BlobUrl(b64, mime) {
    return URL.createObjectURL(new Blob([b64ToBytes(b64)], { type: mime }));
  }


  // 随包的模型读不到时，退回 IndexedDB 里的旧副本
  async function loadModelBytes() {
    if (location.protocol === 'file:' && window._EYE_MODEL_B64) {
      window._updateAILoadingProgress && window._updateAILoadingProgress(30, '解码人脸模型 (3.6 MB)...');
      var bytes = b64ToBytes(window._EYE_MODEL_B64);
      window._updateAILoadingProgress && window._updateAILoadingProgress(62, '人脸模型就绪 3.6 / 3.6 MB');
      return bytes;
    }
    try {
      return await readLocalBytes('face_landmarker.task', '读取人脸模型', 8, 62);
    } catch (localErr) {
      console.warn('本地模型读取失败：' + localErr.message);
      var cached = await getCachedModel();
      if (!cached) throw localErr;
      window._updateAILoadingProgress && window._updateAILoadingProgress(62, '从本地缓存读取模型');
      return new Uint8Array(await cached.arrayBuffer());
    }
  }



  // 模型已在内存，直接交给推理引擎，省二次读取
  function createFaceLandmarker(vision, modelBytes, delegate) {
    return window.FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetBuffer: modelBytes, delegate: delegate },
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
      runningMode: 'VIDEO',
      numFaces: 1
    });
  }



  async function initFaceLandmarker() {
    if (faceLandmarker) return true;
    if (mediapipeInitializing) return false;
    mediapipeInitializing = true;
    window._mpiInitStart = Date.now();



    var algoInfoEl = document.getElementById('algo-info');
    if (algoInfoEl) algoInfoEl.innerHTML = '&#x1F9E0; 算法: AI模型加载中...';


    try {
      // 先加载 MediaPipe
      if (!window._mediapipeReady) {
        window._updateAILoadingProgress && window._updateAILoadingProgress(4, '载入AI核心库 (134 KB)...');
        if (typeof loadMediaPipe === 'function') {
          try { await loadMediaPipe(); } catch (libErr) { console.warn('AI核心库载入失败：' + libErr.message); }
        }
      }
      if (!window._mediapipeReady || !window.FaceLandmarker) throw new Error('AI核心库不可用');
      window._updateAILoadingProgress && window._updateAILoadingProgress(8, 'AI核心库已载入');



      // 模型文件约 3.6MB，进度按实际读取的字节算
      var modelBytes = await loadModelBytes();


      // 推理引擎 WASM 11MB
      var isFileProto = location.protocol === 'file:';
      var wasmBytes;
      if (isFileProto && window._EYE_WASM_B64) {
        window._updateAILoadingProgress && window._updateAILoadingProgress(70, '解码推理引擎 (10.6 MB)...');
        wasmBytes = b64ToBytes(window._EYE_WASM_B64);
        window._updateAILoadingProgress && window._updateAILoadingProgress(88, '推理引擎就绪 10.6 / 10.6 MB');
      } else {
        wasmBytes = await readLocalBytes('libs/mediapipe/wasm/vision_wasm_internal.wasm', '读取推理引擎', 62, 88);
      }
      window._updateAILoadingProgress && window._updateAILoadingProgress(90, '编译推理引擎...');
      if (algoInfoEl) algoInfoEl.innerHTML = '&#x1F9E0; 算法: 编译推理引擎...';


      var vision = {
        wasmLoaderPath: 'libs/mediapipe/wasm/vision_wasm_internal.js',
        wasmBinaryPath: 'libs/mediapipe/wasm/vision_wasm_internal.wasm'
      };
      // file:// 下 loader、wasm 换成 base64 Blob URL，避开跨域
      var wasmBlobUrl = null, loaderBlobUrl = null;
      if (isFileProto && window._EYE_WASM_LOADER_B64) {
        try { loaderBlobUrl = b64BlobUrl(window._EYE_WASM_LOADER_B64, 'text/javascript'); vision.wasmLoaderPath = loaderBlobUrl; } catch (e1) { loaderBlobUrl = null; }
      }
      try {
        wasmBlobUrl = URL.createObjectURL(new Blob([wasmBytes], { type: 'application/wasm' }));
        vision.wasmBinaryPath = wasmBlobUrl;
      } catch (blobErr) { wasmBlobUrl = null; }



      try {
        faceLandmarker = await createFaceLandmarker(vision, modelBytes, 'GPU');
      } catch (gpuErr) {
        console.warn('GPU 模式不可用，改用 CPU：' + (gpuErr.message || gpuErr));
        if (loaderBlobUrl) { URL.revokeObjectURL(loaderBlobUrl); loaderBlobUrl = null; }
        if (wasmBlobUrl) { URL.revokeObjectURL(wasmBlobUrl); wasmBlobUrl = null; }
        vision.wasmLoaderPath = (isFileProto && window._EYE_WASM_LOADER_B64)
          ? b64BlobUrl(window._EYE_WASM_LOADER_B64, 'text/javascript')
          : 'libs/mediapipe/wasm/vision_wasm_internal.js';
        vision.wasmBinaryPath = 'libs/mediapipe/wasm/vision_wasm_internal.wasm';
        if (isFileProto && wasmBytes) {
          vision.wasmBinaryPath = URL.createObjectURL(new Blob([wasmBytes], { type: 'application/wasm' }));
        }
        faceLandmarker = await createFaceLandmarker(vision, modelBytes, 'CPU');
      }
      if (loaderBlobUrl) URL.revokeObjectURL(loaderBlobUrl);
      if (wasmBlobUrl) URL.revokeObjectURL(wasmBlobUrl);


      if (algoInfoEl) algoInfoEl.innerHTML = '&#x1F9E0; 算法: MediaPipe 468点3D面部关键点 + EAR几何计算 (已加载)';
      console.log('MediaPipe Face Landmarker 初始化成功');
      window._modelLoadingUI = false;
      window._updateAILoadingProgress && window._updateAILoadingProgress(100, 'AI模型加载完成，可以开始监测');
      window._enableStartButton && window._enableStartButton(true);
      if (appState && appState.monitorActive) {
        updateMonitorStatus('face', 'good', '画面分析: AI面部检测运行中');
        updateMonitorStatus('ear', 'good', '眨眼检测: 运行中');
        updateMonitorStatus('dist', 'good', '距离估算: 运行中');
        updateMonitorStatus('posture', 'good', '坐姿检测: 运行中');
      }
      return true;
    } catch(err) {
      console.warn('MediaPipe 初始化失败，将使用像素分析降级方案:', err.message || err);
      if (algoInfoEl) algoInfoEl.innerHTML = '&#x1F9E0; 算法: 像素分析模式（AI模型加载失败，已自动降级）';
      window._modelLoadingUI = false;
      window._updateAILoadingProgress && window._updateAILoadingProgress(100, 'AI加载失败，已切换到像素分析模式');
      window._enableStartButton && window._enableStartButton(true, '开启监测(降级模式)');
      return false;
    } finally {
      mediapipeInitializing = false;
    }
  }



  // 仅加载一次，失败即停，重进页面再试，防死循环
  var _modelLoadPromise = null;
  window.ensureModelLoaded = function(retry) {
    if (faceLandmarker) return Promise.resolve(true);
    if (!retry && _modelLoadPromise) return _modelLoadPromise;
    _modelLoadPromise = initFaceLandmarker();
    return _modelLoadPromise;
  };



  // EAR 用 6 个眼睛关键点算
  // 左眼从外角 33 起，上眼睑 160 和 158、内角 133、下眼睑 153 和 144
  // 右眼反向对应，内角 362、上眼睑 385 和 387、外角 263、下眼睑 373 和 380
  // 关键点 x 按画面宽度归一化、y 按高度归一化：竖屏手机 720×960 算出来的 EAR 只有 4:3 横屏（640×480）的 0.56 倍，
  // 同一个 0.22 阈值在手机上睁着眼也会被判成偏低。aspectScale 把当前画幅折算回 4:3 横屏基准，电脑上为 1 不变
  function calculateEAR(landmarks, aspectScale) {
    if (!landmarks || landmarks.length < 400) return 0.3;  // 关键点异常时给默认值
    try {
    // 左眼 EAR
    const lp1 = landmarks[33], lp2 = landmarks[160], lp3 = landmarks[158];
    const lp4 = landmarks[133], lp5 = landmarks[153], lp6 = landmarks[144];
    const leftVert = (Math.abs(lp2.y - lp6.y) + Math.abs(lp3.y - lp5.y)) / 2;
    const leftHoriz = Math.abs(lp1.x - lp4.x);
    const leftEAR = leftHoriz > 0.0001 ? leftVert / leftHoriz : 0.3;


    // 右眼 EAR
    const rp1 = landmarks[362], rp2 = landmarks[385], rp3 = landmarks[387];
    const rp4 = landmarks[263], rp5 = landmarks[373], rp6 = landmarks[380];
    const rightVert = (Math.abs(rp2.y - rp6.y) + Math.abs(rp3.y - rp5.y)) / 2;
    const rightHoriz = Math.abs(rp1.x - rp4.x);
    const rightEAR = rightHoriz > 0.0001 ? rightVert / rightHoriz : 0.3;


    var earAspect = (typeof aspectScale === 'number' && aspectScale > 0) ? aspectScale : 1;
    return ((leftEAR + rightEAR) / 2) * earAspect;
    } catch(e) { return 0.3; }
  }



  // 归一化坐标乘画面宽度得到像素宽
  function getFaceWidthPx(landmarks, videoWidth) {
    // 点234=左脸颊边缘，点454=右脸颊边缘
    return Math.abs(landmarks[454].x - landmarks[234].x) * videoWidth;
  }


  // 设备旋转自适应（坐标换算回竖屏基准）：
  // 手机/平板横竖屏切换时摄像头画面宽高互换（如竖屏 720×960 ↔ 横屏 960×720），
  // 而关键点 x 按画面宽、y 按画面高归一化：同一张脸旋转屏幕后 x 变 1.33 倍、y 变 0.75 倍，
  // 距离（脸宽占比）和坐姿（鼻尖纵向偏移、水平偏移）都会跟着跳。
  // 这里按画面尺寸算换算系数：x 除以短边、y 除以长边，旋转前后同一个像素点映射到同一个值；
  // 电脑不会旋转，系数恒为 1，数值与之前完全一致。
  // （仅像素降级路径还在用；模型路径已改用下面的 getUprightIsoLandmarks）
  function getRefNormScale(w, h) {
    var mobile = (typeof IS_MOBILE !== 'undefined' && IS_MOBILE) || (typeof IS_TABLET !== 'undefined' && IS_TABLET);
    if (!mobile || !(w > 0) || !(h > 0)) return { sx: 1, sy: 1 };
    return { sx: w / Math.min(w, h), sy: h / Math.max(w, h) };
  }

  // 旋转无关的关键点归整（手机/平板）：
  //   1) x、y 都按“短边=1”换算（各向同性），横竖屏宽高互换不再改变同一张脸的读数；
  //   2) 有些手机内置浏览器转横屏后，视频画面的内容并不跟着转——脸在帧里是横着的（转了 90° 的整数倍），
  //      这时按 x 差算脸宽会缩到几乎为 0，距离就会飙到一两百厘米。
  //      这里用两眼连线判断画面里人脸是否横着，是的话把坐标反向转回正立再往下算。
  // 桌面端不适用，返回 null（继续走原公式，数值零变化）；
  // 返回 { points, rotDeg }：points 为 478 个“正立 + 短边=1”的坐标，rotDeg 为本次转回的角度。
  function getUprightIsoLandmarks(landmarks, w, h) {
    var mobile = (typeof IS_MOBILE !== 'undefined' && IS_MOBILE) || (typeof IS_TABLET !== 'undefined' && IS_TABLET);
    if (!mobile || !(w > 0) || !(h > 0) || !landmarks || landmarks.length < 468) return null;
    var shortSide = Math.min(w, h);
    var kx = w / shortSide, ky = h / shortSide;
    var n = landmarks.length;
    var pts = new Array(n);
    var i;
    for (i = 0; i < n; i++) {
      var p = landmarks[i];
      pts[i] = { x: p.x * kx, y: p.y * ky, z: p.z };
    }
    // 画面里人脸朝向：两眼连线角度（y 向下，顺时针为正），取最近的 90° 整数倍反向转回正立
    var ex = pts[263].x - pts[33].x, ey = pts[263].y - pts[33].y;
    var phi = Math.atan2(ey, ex) * 180 / Math.PI;
    var k = Math.round(phi / 90);
    if (k === 2 || k === -2) k = 2; else if (k < 0) k += 4; // 0/1/2/3 对应 0°/90°/180°/270°
    var rotDeg = 0;
    if (k !== 0) {
      var theta = -(k * 90);
      var rad = theta * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
      var tmp = new Array(n);
      for (i = 0; i < n; i++) {
        var q = pts[i];
        tmp[i] = { x: q.x * c - q.y * s, y: q.x * s + q.y * c, z: q.z };
      }
      // 校验：转完后鼻尖、下巴应在眼睛下方，额头在上方；
      // 不满足说明只是歪头超过 45° 而不是画面横置，放弃转动，保持原坐标
      var eyeY = (tmp[33].y + tmp[263].y) / 2;
      if (tmp[1].y > eyeY && tmp[152].y > eyeY && tmp[10].y < eyeY) {
        pts = tmp;
        rotDeg = theta;
      }
    }
    return { points: pts, rotDeg: rotDeg };
  }

  // 从关键点计算头部姿态角度
  // frame: { w, h } 当前视频帧真实像素尺寸（用于横竖屏换算）；deviceRollDeg: 设备绕视线方向的倾斜角（重力感应）
  function getHeadPosture(landmarks, frame, deviceRollDeg) {
    try {
      var w = frame && frame.w, h = frame && frame.h;
      var mobile = (typeof IS_MOBILE !== 'undefined' && IS_MOBILE) || (typeof IS_TABLET !== 'undefined' && IS_TABLET);
      var useIso = mobile && w > 0 && h > 0;
      // 手机/平板：转成短边=1 的各向同性坐标；画面里人脸横着（帧内容没随屏幕转）时先转回正立
      var uio = useIso ? getUprightIsoLandmarks(landmarks, w, h) : null;
      function pt(i) {
        if (uio) return { x: uio.points[i].x, y: uio.points[i].y };
        var p = landmarks[i];
        return { x: p.x, y: p.y };
      }
      // 用眼睛中点和鼻尖的高低差估 pitch
      const noseTip = pt(1);
      const leftEye = pt(33);
      const rightEye = pt(263);
      var eyeMidY = (leftEye.y + rightEye.y) / 2;
      var eyeMidX = (leftEye.x + rightEye.x) / 2;
      var edx = rightEye.x - leftEye.x, edy = rightEye.y - leftEye.y;
      var ndx = noseTip.x - eyeMidX, ndy = noseTip.y - eyeMidY;

      // 设备倾斜校正：用重力感应算出的屏幕倾斜角，把画面坐标转回重力方向
      // 这样手机歪着拿/斜放时，衡量的是人头相对重力的歪斜，而不是相对手机边框的歪斜
      if (useIso && typeof deviceRollDeg === 'number' && isFinite(deviceRollDeg) && Math.abs(deviceRollDeg) > 1.5) {
        var rad = deviceRollDeg * Math.PI / 180;
        var cosR = Math.cos(rad), sinR = Math.sin(rad);
        var edx2 = edx * cosR - edy * sinR, edy2 = edx * sinR + edy * cosR;
        var ndx2 = ndx * cosR - ndy * sinR, ndy2 = ndx * sinR + ndy * cosR;
        edx = edx2; edy = edy2; ndx = ndx2; ndy = ndy2;
      }

      // roll 取两眼连线与水平线的夹角
      const eyeAngle = Math.atan2(edy, edx) * 180 / Math.PI;

      // pitch 取鼻尖相对眼睛中线的垂直偏移
      // 电脑：坐直时鼻尖约在眼下 6% 画面高度，减掉该基准得到低头量，300 是偏移折算成角度的系数（偏大，低头扣分更明显）
      // 手机/平板：坐标系按短边归一化，3:4 竖屏下 0.08（短边单位）对应原来的 0.06（画面高归一化），斜率 225 等价于原来的 300
      var pitchBase = useIso ? 0.08 : 0.06;
      var pitchSlope = useIso ? 225 : 300;
      const noseOffset = ndy;
      const pitchDeg = Math.round(90 - (noseOffset - pitchBase) * pitchSlope);

      // yaw 取鼻尖相对两眼中点的水平偏移，带正负号（手机在短边坐标系里，斜率 300 与竖屏原来的口径一致）
      const yawOffset = ndx;
      // 左右倾斜角，数值越大越偏
      const yawDeg = Math.round(Math.abs(yawOffset) * 300);

      // 坐直时 pitch 约为 90
      let pitchRawScore = Math.round(pitchDeg - Math.abs(eyeAngle) * 0.2);
      if (isNaN(pitchRawScore) || !isFinite(pitchRawScore)) pitchRawScore = 85;
      pitchRawScore = Math.min(120, Math.max(10, pitchRawScore));
      // 暴露原始值（未应用校准系数）供校准采集使用
      window.currentRawPostureScore = pitchRawScore;
      // 按校准系数折算，校准位记 90 度
      let pitchScore = pitchRawScore;
      const calPosture = appState.calibrationData && appState.calibrationData.posture;
      if (calPosture && calPosture.factor && calPosture.factor > 0.5 && calPosture.factor < 2.0) {
        pitchScore = Math.round(pitchRawScore * calPosture.factor);
      } else if (calPosture && calPosture.value && calPosture.value > 10 && calPosture.value < 120) {
        const factor = 90 / calPosture.value;
        pitchScore = Math.round(pitchRawScore * factor);
        appState.calibrationData.posture = { factor: factor, normalizedY: calPosture.normalizedY || 0.35 };
      }
      if (isNaN(pitchScore) || !isFinite(pitchScore)) pitchScore = 85;
      pitchScore = Math.min(120, Math.max(10, pitchScore));

      // yaw 越小越正，15 度以内算正常
      let yawScore = Math.max(20, Math.round(100 - yawDeg * 3));

      return { pitch: pitchDeg || 0, roll: eyeAngle || 0, yaw: yawOffset || 0, yawDeg: yawDeg || 0, pitchScore: pitchScore, yawScore: yawScore, score: Math.min(pitchScore, yawScore) };
    } catch(e) {
      return { pitch: 90, roll: 0, yaw: 0, yawDeg: 0, pitchScore: 85, yawScore: 85, score: 50 };
    }
  }



  // 授权与激活
