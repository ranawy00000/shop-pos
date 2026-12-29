/* Shop-POS — الموقع التعريفي: تكبير الصور + قراءة ملف التحديثات */
(function () {
  'use strict';

  /* ---------- تكبير الصور ---------- */
  var lb = document.getElementById('lb');
  var lbImg = lb ? lb.querySelector('img') : null;
  if (lb && lbImg) {
    document.addEventListener('click', function (e) {
      var img = e.target.closest('img[data-lb]');
      if (!img) return;
      lbImg.src = img.currentSrc || img.src;
      lbImg.alt = img.alt || '';
      lb.classList.add('on');
    });
    function close() { lb.classList.remove('on'); lbImg.removeAttribute('src'); }
    lb.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* ---------- أدوات ---------- */
  function txt(v) { return v == null ? '' : String(v); }

  function pickNotes(r) {
    var n = r.notes || r.changes || r.changelog || r.whats_new || r.notes_ar || [];
    if (typeof n === 'string') return n.split(/\r?\n/).map(function (s) { return s.replace(/^[-*•]\s*/, '').trim(); }).filter(Boolean);
    if (Array.isArray(n)) return n.map(txt).filter(Boolean);
    return [];
  }

  function normDate(v) {
    var d = txt(v);
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    if (!m) return d;
    var months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return (+m[3]) + ' ' + months[(+m[2]) - 1] + ' ' + m[1];
  }

  function normSize(bytes) {
    var b = +bytes;
    if (!b || !isFinite(b)) return '';
    if (b < 1024 * 1024) return Math.round(b / 1024) + ' ك.ب';
    return (b / (1024 * 1024)).toFixed(1) + ' م.ب';
  }

  // manifest بتاع تحديثات البرنامج: {version, zip_url, size, sha256, published, notes}
  function normalize(data, baseUrl) {
    if (!data) return [];
    var list = [];
    if (Array.isArray(data)) list = data;
    else if (Array.isArray(data.releases)) list = data.releases;
    else if (Array.isArray(data.versions)) list = data.versions;
    else list = [data.latest || data];

    return list.map(function (r) {
      if (typeof r === 'string') return { version: r, date: '', notes: [], url: '', size: '', sha: '' };
      var raw = txt(r.zip_url || r.url || r.download || r.download_url || r.file || r.zip || '');
      var url = '';
      if (raw) {
        try { url = new URL(raw, baseUrl || location.href).href; } catch (e) { url = raw; }
      }
      return {
        version: txt(r.version || r.ver || r.latest || r.number),
        date: normDate(r.published || r.date || r.released || r.release_date),
        notes: pickNotes(r),
        url: url,
        size: normSize(r.size || r.bytes),
        sha: txt(r.sha256 || r.sha || '')
      };
    }).filter(function (r) { return r.version || r.notes.length; });
  }

  function render(releases) {
    var status = document.getElementById('relStatus');
    var box = document.getElementById('relList');
    if (!box) return;

    if (!releases.length) {
      if (status) status.textContent = 'ملف التحديثات لسه مش مرفوع على الموقع. أول ما يترفع، النسخ وملاحظاتها هتظهر هنا تلقائيًا.';
      return;
    }

    var latest = releases[0];
    var hv = document.getElementById('heroVer');
    if (hv && latest) {
      hv.textContent = 'آخر نسخة ' + latest.version + (latest.date ? ' — ' + latest.date : '') + ' · نزّلها من هنا';
      hv.hidden = false;
    }
    if (status) {
      status.innerHTML = 'آخر نسخة: <b>' + latest.version + '</b>' +
        (latest.date ? ' — نزلت ' + latest.date : '');
    }

    box.innerHTML = releases.map(function (r, i) {
      var head = '<div class="v">' + (r.version ? 'نسخة ' + r.version : 'نسخة') +
        (i === 0 ? ' <em>الأحدث</em>' : '') +
        (r.date ? ' <time>' + r.date + '</time>' : '') + '</div>';
      var body;
      if (r.notes.length === 1) {
        body = '<p style="font-size:14px;color:var(--muted);margin:6px 0 0">' + r.notes[0] + '</p>';
      } else if (r.notes.length > 1) {
        body = '<ul>' + r.notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul>';
      } else {
        body = '';
      }
      var metaLine = '';
      if (r.size) {
        metaLine = '<div class="rel-meta">حجم التحديث: ' + r.size +
          (r.sha ? ' <span dir="ltr" title="SHA-256: ' + r.sha + '">· ' + r.sha.slice(0, 10) + '…</span>' : '') +
          '</div>';
      }
      var dl = r.url
        ? '<div style="margin-top:10px"><a class="btn line sm" href="' + r.url + '" download>نزّل التحديث</a></div>'
        : '';
      return '<div class="rel">' + head + body + metaLine + dl + '</div>';
    }).join('');
  }

  function loadManifest() {
    // لو استضافة التحديثات على دومين تاني، حط الرابط في MANIFEST_URL تحت (أو في index.html: window.SHOPPOS_MANIFEST_URL)
    var MANIFEST_URL = window.SHOPPOS_MANIFEST_URL || '';
    var paths = (MANIFEST_URL ? [MANIFEST_URL] : []).concat(['updates/manifest.json', 'manifest.json']);
    var i = 0;
    function next() {
      if (i >= paths.length) { render([]); return; }
      var url = paths[i++];
      fetch(url, { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (data) {
          var list = normalize(data, new URL(url, location.href).href);
          if (!list.length) throw new Error('empty');
          render(list);
        })
        .catch(next);
    }
    next();
  }

  /* ---------- زرار التحميل: يظهر بس لو الملف موجود فعلًا ---------- */
  function checkDownload() {
    var btn = document.getElementById('dlBtn');
    var sub = document.getElementById('dlSub');
    if (!btn || !sub) return;
    var candidates = [
      'downloads/Shop-POS.zip',
      'downloads/Shop-POS-Setup.zip',
      'downloads/Shop-POS-full.zip',
      'downloads/Shop-POS.zip'
    ];
    var i = 0;
    function next() {
      if (i >= candidates.length) {
        sub.innerHTML = 'النسخة الكاملة لسه مش مرفوعة على الموقع. اطلبها على واتساب وهتوصلك جاهزة مع خطوات التركيب.';
        btn.hidden = true;
        return;
      }
      var path = candidates[i++];
      fetch(path, { method: 'HEAD', cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return path; })
        .then(function (p) {
          btn.href = p;
          btn.hidden = false;
          btn.removeAttribute('aria-disabled');
          sub.innerHTML = 'نسخة <b>2.8</b> لويندوز — ملف مضغوط حوالي ٩ ميجا، بايثون جواه. فكّه في فولدر ثابت وشغّل <b>START-WINDOWS.bat</b>، من غير تثبيت ومن غير إنترنت.';
        })
        .catch(next);
    }
    next();
  }

  function checkMac() {
    var btn = document.getElementById('dlBtnMac');
    if (!btn) return;
    fetch('downloads/Shop-POS-Mac.zip', { method: 'HEAD', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); })
      .then(function () { btn.hidden = false; btn.removeAttribute('aria-disabled'); })
      .catch(function () { btn.hidden = true; });
  }

  function checkShopfront() {
    var fig = document.getElementById('shopfront');
    if (!fig) return;
    var img = fig.querySelector('img');
    if (!img) return;
    var probe = new Image();
    probe.onload = function () { fig.hidden = false; };
    probe.onerror = function () { fig.hidden = true; };
    probe.src = img.getAttribute('src');
  }

  loadManifest();
  checkDownload();
  checkMac();
  checkShopfront();
})();
