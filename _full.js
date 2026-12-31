
(function () {
  const PLACES = window.PLACES || [];
  const AMAP_KEY = window.AMAP_WEB_KEY || '';

  // ---------- 地图 ----------
  const map = L.map('map', {
    zoomControl: false,
    attributionControl: false,
    preferCanvas: true
  }).setView([23.13, 113.4], 9);

  L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
    subdomains: '1234',
    className: 'basemap-tiles',
    minZoom: 3,
    maxZoom: 18,
    attribution: '© 高德地图'
  }).addTo(map);

  L.control.zoom({ position: 'topright' }).addTo(map);
  L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);

  // 存储坐标（编辑模式下可改）
  const STORE_KEY = 'taste-map-coords-v1';
  let overrides = {};
  try { overrides = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (e) {}

  const markers = {};
  let activeId = null;

  function pinIcon(idx, active, empty, thumb) {
    var th = thumb ? '<div class="thumb" style="background-image:url(\'images/' + thumb + '\')"></div>' : '';
    return L.divIcon({
      className: '',
      html: '<div class="pin-wrap"><div class="pin' + (active ? ' pin-active' : '') + (empty ? ' empty' : '') + (thumb ? '' : ' noimg') + '"><span>' + idx + '</span>' + th + '</div></div>',
      iconSize: [30, 42],
      iconAnchor: [15, 42]
    });
  }

  PLACES.forEach(function (p, i) {
    const idx = i + 1;
    const pos = [p.lat, p.lng];
    const m = L.marker(pos, { icon: pinIcon(idx, false, !p.lat, p.photos && p.photos[0] ? p.photos[0].replace('.jpg','_t.jpg') : ''), zIndexOffset: 0 });
    m.on('click', function (e) {
      if (document.body.classList.contains('editing')) return;
      openPlace(p.id);
    });
    m.addTo(map);
    m._place = p;
    m._idx = idx;
    markers[p.id] = m;
  });

  // 缩放分级：标记点大小 + 放大到一定级别时显示照片
  function updateZoomClass() {
    var z = map.getZoom();
    // 照片阈值：13 级起就换成圆形照片针
    var cls = z <= 10 ? 'lo' : (z <= 11 ? 'mid' : (z <= 12 ? 'big' : 'photo'));
    // 以 11 级为基准：z<=7 → 0.72；此后每 +1 级 0.16，最高 2.4
    var raw = 0.72 + Math.max(0, z - 7) * 0.16;
    if (raw > 2.4) raw = 2.4;
    document.documentElement.style.setProperty('--pin-scale', raw.toFixed(3));
    if (document.body.getAttribute('data-z') !== cls) {
      document.body.setAttribute('data-z', cls);
    }
    // 仅在“是否显示照片”这一状态真正变化时才重建图标，避免缩放时反复 setIcon 卡住地图
    var photoMode = (cls === 'photo');
    if (markers._photoMode !== photoMode) {
      markers._photoMode = photoMode;
      Object.keys(markers).forEach(function (id) {
        var mk = markers[id];
        mk.setIcon(pinIcon(mk._idx, mk._active, !mk._place.lat, mk._place.photos && mk._place.photos[0] ? mk._place.photos[0].replace('.jpg','_t.jpg') : ''));
      });
    }
  }
  map.on('zoomend', updateZoomClass);
  updateZoomClass();
  var bounds = L.latLngBounds([]);
  PLACES.forEach(function (p) { if (p.lat) bounds.extend([p.lat, p.lng]); });
  if (bounds.isValid()) map.fitBounds(bounds, { padding: [70, 70], maxZoom: 12 });


  // ---------- 背景音乐（点了才加载并播放，避免一进页面就下 10MB） ----------
  (function () {
    var btn = document.getElementById('musicBtn');
    var audio = null;
    var playing = false;

    btn.classList.add('ready');

    function mark(on) {
      playing = on;
      btn.classList.toggle('on', on);
      btn.classList.toggle('playing', on);
      btn.textContent = on ? '♫' : '♪';
    }

    function ensureAudio() {
      if (!audio) {
        audio = new Audio('music.mp3');
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = 0.75;
      }
      return audio;
    }

    btn.addEventListener('click', function () {
      if (!playing) {
        var a = ensureAudio();
        var p = a.play();
        if (p && p.then) {
          p.then(function () { mark(true); }).catch(function () { mark(false); });
        } else {
          mark(true);
        }
      } else if (audio) {
        audio.pause();
        mark(false);
      }
    });
  })();

  // ---------- 照片轮播 ----------
  function renderPhotos(box, files, alt) {
    box.innerHTML = '';
    box._index = 0;
    if (!files || !files.length) {
      box.textContent = '照片待补';
      return;
    }
    if (files.length === 1) {
      var img0 = document.createElement('img');
      img0.src = 'images/' + files[0];
      img0.alt = alt;
      img0.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
      box.appendChild(img0);
      return;
    }

    var track = document.createElement('div');
    track.className = 'track';
    files.forEach(function (f, i) {
      var s = document.createElement('div');
      s.className = 'slide';
      var im = document.createElement('img');
      im.src = 'images/' + f;
      im.alt = alt + ' ' + (i + 1);
      im.loading = 'lazy';
      im.decoding = 'async';
      s.appendChild(im);
      track.appendChild(s);
    });
    box.appendChild(track);

    var count = document.createElement('div');
    count.className = 'count';
    box.appendChild(count);

    var dots = document.createElement('div');
    dots.className = 'dots';
    files.forEach(function (_, i) {
      var d = document.createElement('i');
      dots.appendChild(d);
    });
    box.appendChild(dots);

    var prev = document.createElement('button');
    prev.className = 'arrow prev';
    prev.textContent = '‹';
    var next = document.createElement('button');
    next.className = 'arrow next';
    next.textContent = '›';
    box.appendChild(prev);
    box.appendChild(next);

    function show(i) {
      if (i < 0) i = files.length - 1;
      if (i >= files.length) i = 0;
      box._index = i;
      track.style.transform = 'translateX(' + (-i * 100) + '%)';
      count.textContent = (i + 1) + ' / ' + files.length;
      Array.prototype.forEach.call(dots.children, function (d, j) {
        d.className = j === i ? 'on' : '';
      });
    }
    show(0);

    prev.addEventListener('click', function (e) { e.stopPropagation(); show(box._index - 1); });
    next.addEventListener('click', function (e) { e.stopPropagation(); show(box._index + 1); });

    // 手机左右滑
    var sx = 0, sy = 0, swiping = false;
    box.addEventListener('touchstart', function (e) {
      var t = e.touches[0];
      sx = t.clientX; sy = t.clientY; swiping = true;
    }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (!swiping) return;
      swiping = false;
      var t = e.changedTouches[0];
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        show(box._index + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });
  }

  // ---------- 卡片 ----------
  const sheet = document.getElementById('sheet');
  let sheetOpen = false;

  function openPlace(id) {
    const p = PLACES.find(function (x) { return x.id === id; });
    if (!p) return;
    if (activeId) {
      var old = markers[activeId];
      if (old) { old._active = false; old.setIcon(pinIcon(old._idx, false, !old._place.lat, old._place.photos && old._place.photos[0] ? old._place.photos[0].replace('.jpg','_t.jpg') : '')); }
    }
    activeId = id;
    var mk = markers[id];
    if (mk) { mk._active = true; mk.setIcon(pinIcon(mk._idx, true, !mk._place.lat, mk._place.photos && mk._place.photos[0] ? mk._place.photos[0].replace('.jpg','_t.jpg') : '')); }

    if (mk) {
      map.panTo([p.lat, p.lng], { animate: true });
    }

    var photo = document.getElementById('photo');
    renderPhotos(photo, p.photos && p.photos.length ? p.photos : (p.photo ? [p.photo] : []), p.name);

    document.getElementById('pname').textContent = p.name + (p.area ? '（' + p.area + '）' : '');
    document.getElementById('parea').textContent = (p.city || '') + (p.fullAddress ? ' · ' + p.fullAddress : '');
    var q = document.getElementById('pquote');
    q.textContent = p.quote || '（还没写一句话）';
    q.className = 'quote' + (p.quote ? '' : ' empty');

    document.getElementById('navAmap').href =
      'https://uri.amap.com/marker?position=' + p.lng + ',' + p.lat + '&name=' + encodeURIComponent(p.name) + '&coordinate=gaode&callnative=1';
    document.getElementById('navBaidu').href =
      'https://api.map.baidu.com/marker?location=' + p.lat + ',' + p.lng + '&title=' + encodeURIComponent(p.name) + '&content=' + encodeURIComponent(p.name) + '&output=html&coord_type=gcj02';

    sheet.classList.add('open');
    sheetOpen = true;
  }

  document.getElementById('closeSheet').addEventListener('click', function () {
    sheet.classList.remove('open');
    sheetOpen = false;
  });

  // ---------- 列表 ----------
  const drawer = document.getElementById('drawer');
  const plist = document.getElementById('plist');
  PLACES.forEach(function (p, i) {
    var li = document.createElement('li');
    li.innerHTML =
      '<div class="num">' + (i + 1) + '</div>' +
      '<div class="t"><b>' + escapeHtml(p.name) + '</b><small>' + escapeHtml((p.city || '') + (p.area ? ' · ' + p.area : '')) + '</small></div>' +
      '<div class="th">' + (p.photo ? '<img loading="lazy" src="images/' + (p.photo || '').replace('.jpg','_t.jpg') + '" alt="">' : '') + '</div>';
    li.addEventListener('click', function () {
      drawer.classList.remove('open');
      openPlace(p.id);
    });
    plist.appendChild(li);
  });

  document.getElementById('openList').addEventListener('click', function () {
    drawer.classList.add('open');
  });
  document.getElementById('closeList').addEventListener('click', function () {
    drawer.classList.remove('open');
  });

  document.getElementById('total').textContent = PLACES.length;

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- 编辑模式：?edit=1 ----------
  var edit = /[?&]edit=1/.test(location.search);
  if (edit) {
    document.body.classList.add('editing');
    document.getElementById('openList').style.display = 'none';
    map.setView([23.13, 113.4], 9);
  }

  document.getElementById('copyCoords').addEventListener('click', function () {
    var out = {};
    PLACES.forEach(function (p) {
      var m = markers[p.id];
      var ll = m.getLatLng();
      out[p.id] = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) };
    });
    document.getElementById('coordsOut').value = JSON.stringify(out, null, 0);
    document.getElementById('coordsOut').select();
    try { document.execCommand('copy'); } catch (e) {}
  });

  document.getElementById('saveLocal').addEventListener('click', function () {
    var out = {};
    PLACES.forEach(function (p) {
      var m = markers[p.id];
      var ll = m.getLatLng();
      out[p.id] = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) };
    });
    localStorage.setItem(STORE_KEY, JSON.stringify(out));
    alert('已暂存到本机浏览器');
  });

  document.getElementById('exitEdit').addEventListener('click', function () {
    document.body.classList.remove('editing');
  });

  // 应用本机暂存坐标
  if (edit && overrides) {
    PLACES.forEach(function (p) {
      if (overrides[p.id] && markers[p.id]) {
        markers[p.id].setLatLng([overrides[p.id].lat, overrides[p.id].lng]);
      }
    });
  }
})();
