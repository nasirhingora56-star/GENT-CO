(function () {
  var activeVoiceSvc = null;
  var activeVoiceSlot = '';
  var voicePhotoB64 = '';
  var cachedBlocks = null;
  var lastBlockFetch = 0;
  var dynamicWeeklyOff = '';
  var settingsLoaded = false;
  var lastSettingsFetch = 0;

  function stopGujVoice() {
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
  }

  function speakGuj(txt) {
    try {
      if (!('speechSynthesis' in window) || !document.getElementById('voiceBookModal')) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(txt);
      u.lang = 'gu-IN';
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function getTodayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function normDateStr(val) {
    var s = String(val || '').trim();
    if (!s) return '';
    var m1 = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m1) return m1[1] + '-' + m1[2] + '-' + m1[3];
    var m2 = s.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
    if (m2) return m2[3] + '-' + m2[2] + '-' + m2[1];
    return '';
  }

  function parseSlotToMins(txt) {
    var s = String(txt || '');
    var m = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!m) return -1;
    var h = parseInt(m[1], 10), min = parseInt(m[2], 10), ap = (m[3] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }

  function minsTo12h(totalMins) {
    var m = ((totalMins % 1440) + 1440) % 1440;
    var h24 = Math.floor(m / 60);
    var min = m % 60;
    var ap = h24 >= 12 ? 'PM' : 'AM';
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return String(h12).padStart(2, '0') + ':' + String(min).padStart(2, '0') + ' ' + ap;
  }

  function getServiceBlockMins(svc) {
    if (!svc) return 10;
    if (Number(svc.duration) > 0) return Number(svc.duration);
    var n = String(svc.name || '').toLowerCase();
    if (n.indexOf('shave') !== -1 || n.indexOf('શેવ') !== -1) return 10;
    if (n.indexOf('beard') !== -1 || n.indexOf('trim') !== -1 || n.indexOf('દાઢી') !== -1) return 25;
    if (n.indexOf('wedding') !== -1 || n.indexOf('groom') !== -1) return 210;
    if (n.indexOf('package') !== -1 || n.indexOf('combo') !== -1) return 90;
    if (n.indexOf('facial') !== -1 || n.indexOf('colour') !== -1) return 60;
    if (n.indexOf('haircut') !== -1) return 60;
    return 15;
  }

  function intervalsOverlap(s1, e1, s2, e2) {
    return s1 < e2 && e1 > s2;
  }

  function getInstantServiceVisual(name, imgUrl) {
    if (imgUrl) return '<img src="' + imgUrl + '" style="width:76px;height:76px;object-fit:cover;border-radius:12px;border:2px solid #C5A059;display:inline-block;" />';
    var n = String(name || '').toLowerCase();
    var src = 'assets/haircut.jpg';
    if (n.indexOf('combo') !== -1 || n.indexOf('package') !== -1 || n.indexOf('groom') !== -1 || n.indexOf('wedding') !== -1 || (n.indexOf('haircut') !== -1 && n.indexOf('beard') !== -1)) src = 'assets/combo.jpg';
    else if (n.indexOf('shave') !== -1 || n.indexOf('clean') !== -1 || n.indexOf('શેવ') !== -1) src = 'assets/beard.jpg';
    else if (n.indexOf('beard') !== -1 || n.indexOf('trim') !== -1 || n.indexOf('દાઢી') !== -1) src = 'assets/beard.jpg';
    else if (n.indexOf('facial') !== -1 || n.indexOf('ફેશિયલ') !== -1) src = 'assets/facial.jpg';
    else if (n.indexOf('colour') !== -1 || n.indexOf('color') !== -1 || n.indexOf('કલર') !== -1) src = 'assets/colour.jpg';
    return '<img src="' + src + '" onerror="this.src=\'assets/haircut.jpg\'" style="width:76px;height:76px;object-fit:cover;border-radius:12px;border:2px solid #C5A059;display:inline-block;" />';
  }

  async function syncWeeklyHolidayFromDB() {
    if (!window.supabaseClient) return;
    var now = Date.now();
    if (settingsLoaded && now - lastSettingsFetch < 3000) return;
    lastSettingsFetch = now;
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var tables = ['studio_settings', 'settings', 'business_settings'];
    for (var i = 0; i < tables.length; i++) {
      var res = await window.supabaseClient.from(tables[i]).select('*');
      if (!res.error && res.data && res.data.length) {
        var row = res.data[res.data.length - 1];
        var val = row.weekly_holiday || row.holiday_day || row.weekly_off || row.off_day || row.closed_day || '';
        var found = days.find(function (dy) { return String(val).toLowerCase().indexOf(dy.toLowerCase()) !== -1; });
        dynamicWeeklyOff = found || '';
        settingsLoaded = true;
        return;
      }
    }
  }

  function styleAndCenterHeroButtons() {
    if (window.location.pathname.indexOf('admin') !== -1) return;
    if (!document.getElementById('gentCleanBorderCSS')) {
      var st = document.createElement('style');
      st.id = 'gentCleanBorderCSS';
      st.textContent =
        '@property --gent-rot { syntax: "<angle>"; initial-value: 0deg; inherits: false; }' +
        '@keyframes gentLineRotate { to { --gent-rot: 360deg; } }' +
        '.gent-run-border { position: relative !important; isolation: isolate; }' +
        '.gent-run-border::before { content: ""; position: absolute; inset: -2px; border-radius: inherit; padding: 2px; background: conic-gradient(from var(--gent-rot), transparent 0deg, transparent 245deg, #C5A059 295deg, #FFF8DC 335deg, transparent 360deg); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; animation: gentLineRotate 2.2s linear infinite; pointer-events: none; z-index: 2; }';
      document.head.appendChild(st);
    }

    if (window.location.search.indexOf('tv=1') !== -1 && !window.__gentTvOpened) {
      document.querySelectorAll('button, a').forEach(function (el) {
        if (!window.__gentTvOpened && (el.textContent || '').trim().toUpperCase() === 'LIVE TV') {
          window.__gentTvOpened = true;
          el.click();
        }
      });
    }

    document.querySelectorAll('button, a').forEach(function (el) {
      var t = (el.textContent || '').trim().toUpperCase();
      if (t === 'RESERVE YOUR CHAIR' && el.parentElement) {
        el.parentElement.style.display = 'flex';
        el.parentElement.style.flexWrap = 'wrap';
        el.parentElement.style.justifyContent = 'center';
        el.parentElement.style.alignItems = 'center';
        el.parentElement.style.gap = '10px';
      }
      if (!el.classList.contains('gent-run-border')) {
        if (t === 'RESERVE YOUR CHAIR' || t === 'EXPLORE MENU' || t === 'MY BOOKING' || t === 'BOOK' || t.indexOf('BOOK SELECTED') !== -1 || t.indexOf('CONFIRM BOOKING') !== -1 || t.indexOf('સાંભળીને બુક') !== -1 || t.indexOf('બુક કરો') !== -1) {
          el.classList.add('gent-run-border');
        }
      }
    });
  }

  async function getBlockedRows() {
    if (!window.supabaseClient) return [];
    var now = Date.now();
    if (cachedBlocks && now - lastBlockFetch < 4000) return cachedBlocks;
    var tables = ['blocked_slots', 'slot_blocks', 'blocked_times', 'holidays'];
    for (var i = 0; i < tables.length; i++) {
      var res = await window.supabaseClient.from(tables[i]).select('*');
      if (!res.error && Array.isArray(res.data)) { cachedBlocks = res.data; lastBlockFetch = now; return cachedBlocks; }
    }
    return [];
  }

  async function getBookedRangesToday() {
    var ranges = [];
    if (!window.supabaseClient) return ranges;
    var iso = getTodayISO();
    var r = await window.supabaseClient.from('appointments').select('*');
    (r.data || []).forEach(function (a) {
      var st = String(a.status || '').toLowerCase();
      if (st === 'cancelled' || st === 'completed') return;
      var ad = String(a.date || a.appointment_date || a.booking_date || '').slice(0, 10);
      if (ad !== iso) return;
      var startM = parseSlotToMins(a.start_time || a.time || a.slot_time);
      if (startM < 0) return;
      var endM = toMins(a.end_time);
      var durM = (endM > startM) ? (endM - startM) : getServiceBlockMins({ name: a.service_name, duration: a.duration });
      ranges.push([startM, startM + durM]);
    });
    return ranges;
  }

  function isWeeklyHolidayDate(isoDate) {
    if (!settingsLoaded || !dynamicWeeklyOff) return '';
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var p = isoDate.split('-');
    if (p.length !== 3) return '';
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var dayName = days[dt.getDay()];
    return dayName.toLowerCase() === dynamicWeeklyOff.toLowerCase() ? (dynamicWeeklyOff + ' Weekly Holiday') : '';
  }

  function isFullDayClosed(isoDate, rows) {
    var hol = isWeeklyHolidayDate(isoDate);
    if (hol) return hol;
    var hit = (rows || []).find(function (b) {
      var bd = normDateStr(b.date || b.block_date || b.slot_date || b.day);
      if (bd !== isoDate) return false;
      var tp = String(b.type || b.block_type || b.time || '').toLowerCase();
      return tp.indexOf('full') !== -1 || (!b.start_time && !b.start && !b.from_time);
    });
    return hit ? (hit.reason || 'Studio Closed') : '';
  }

  function applyBlockToContainer(container, targetDate, rows, anchorEl) {
    if (!container || !targetDate) return;
    var dayBlocks = rows.filter(function (b) { return normDateStr(b.date || b.block_date || b.slot_date || b.day) === targetDate; });
    var hol = isWeeklyHolidayDate(targetDate);
    if (hol) dayBlocks = dayBlocks.concat([{ date: targetDate, type: 'Full Day', reason: hol }]);

    var banId = (container.id === 'voiceBookModal') ? 'gentVoiceBlockBan' : 'gentMainBlockBan';
    var oldBanner = document.getElementById(banId);

    if (!dayBlocks.length) {
      if (oldBanner) oldBanner.remove();
      container.querySelectorAll('button[data-gent-locked="1"]').forEach(function (btn) {
        btn.disabled = false; btn.style.opacity = ''; btn.style.textDecoration = ''; btn.style.pointerEvents = ''; btn.removeAttribute('data-gent-locked');
      });
      return;
    }

    var isFull = dayBlocks.some(function (b) {
      var tp = String(b.type || b.block_type || b.time || '').toLowerCase();
      return tp.indexOf('full') !== -1 || (!b.start_time && !b.start && !b.from_time);
    });

    if (isFull) {
      var msg = '🚫 આ તારીખે સ્ટુડિયો બંધ છે (' + (dayBlocks[0].reason || 'Blocked') + ') • કૃપા કરીને બીજી તારીખ પસંદ કરો';
      if (oldBanner) { if (oldBanner.innerHTML !== msg) oldBanner.innerHTML = msg; }
      else if (anchorEl && anchorEl.parentNode) {
        var ban = document.createElement('div');
        ban.id = banId;
        ban.style.cssText = 'background:#FEE2E2;border:2px solid #DC2626;color:#991B1B;padding:12px;border-radius:12px;text-align:center;font-weight:900;font-size:13px;margin:10px 0;';
        ban.innerHTML = msg;
        anchorEl.parentNode.insertBefore(ban, anchorEl);
      }
      container.querySelectorAll('button').forEach(function (btn) {
        var t = (btn.textContent || '').trim();
        if (/\d{1,2}:\d{2}/.test(t) || t.toUpperCase().indexOf('CONFIRM') !== -1 || t.indexOf('કન્ફર્મ') !== -1) {
          btn.disabled = true; btn.style.opacity = '0.35'; btn.style.pointerEvents = 'none'; btn.setAttribute('data-gent-locked', '1');
        }
      });
    } else {
      if (oldBanner) oldBanner.remove();
      container.querySelectorAll('button').forEach(function (btn) {
        var sMin = parseSlotToMins(btn.textContent);
        if (sMin < 0) return;
        var blocked = dayBlocks.some(function (b) {
          var st = parseSlotToMins(b.start_time || b.start || b.from_time), en = parseSlotToMins(b.end_time || b.end || b.to_time);
          return st >= 0 && en > st && sMin >= st && sMin < en;
        });
        if (blocked) { btn.disabled = true; btn.style.opacity = '0.35'; btn.style.textDecoration = 'line-through'; btn.style.pointerEvents = 'none'; btn.setAttribute('data-gent-locked', '1'); }
      });
    }
  }

  function buildTopActionBar() {
    if (window.location.pathname.indexOf('admin') !== -1 || document.getElementById('gentVoiceTopBar')) return;
    var bar = document.createElement('div');
    bar.id = 'gentVoiceTopBar';
    bar.style.cssText = 'width:100%;background:#1F130C;border-bottom:1px solid #C5A059;padding:8px 10px;display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap;position:sticky;top:0;z-index:9990;box-sizing:border-box;';
    bar.innerHTML =
      '<button type="button" id="openVoiceBookBtn" style="background:#C5A059;color:#1A110B;border:none;padding:8px 14px;border-radius:10px;font-weight:900;font-size:13px;cursor:pointer;">🔊 સાંભળીને બુક કરો</button>' +
      '<a href="tel:+919023213886" style="background:#2B1B12;color:#E8CFA0;border:1px solid #8C6D3F;padding:8px 14px;border-radius:10px;font-weight:800;font-size:13px;text-decoration:none;">📞 ફોન કરો</a>' +
      '<button type="button" id="shareStudioLinkBtn" style="background:#14532D;color:#DCFCE7;border:1px solid #22C55E;padding:8px 14px;border-radius:10px;font-weight:800;font-size:13px;cursor:pointer;">📲 લિંક શેર કરો</button>';
    document.body.insertBefore(bar, document.body.firstChild);

    if (!document.getElementById('gentGuideStrip')) {
      var guide = document.createElement('div');
      guide.id = 'gentGuideStrip';
      guide.style.cssText = 'width:100%;background:#2B1B12;color:#E8CFA0;font-size:12px;font-weight:800;padding:6px 10px;text-align:center;border-bottom:1px solid #5C4535;box-sizing:border-box;';
      guide.innerHTML = 'પહેલી વાર બુક કરો છો? 👉 &nbsp; 1️⃣ કામ દબાવો &nbsp;•&nbsp; 2️⃣ સમય દબાવો &nbsp;•&nbsp; 3️⃣ નંબર નાખી OK કરો';
      bar.parentNode.insertBefore(guide, bar.nextSibling);
    }

    document.getElementById('shareStudioLinkBtn').onclick = function () {
      var url = window.location.origin, msg = 'GENT & CO Men\'s Grooming Studio - Online Seat Book Karo: ' + url;
      if (navigator.share) navigator.share({ title: 'GENT & CO', text: msg, url: url }).catch(function () {});
      else window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
    };
    document.getElementById('openVoiceBookBtn').onclick = openVoiceModal;
  }

  function closeVoiceModal() {
    stopGujVoice();
    var m = document.getElementById('voiceBookModal');
    if (m) m.remove();
  }

  function compressVoicePhoto(file, cb) {
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas');
        var sc = Math.min(1, 340 / img.width);
        c.width = Math.round(img.width * sc);
        c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.65));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  async function insertVoiceBookingSafe(info) {
    var sample = await window.supabaseClient.from('appointments').select('*').limit(1);
    var cols = (sample.data && sample.data.length) ? Object.keys(sample.data[0]) : [];
    var row = {};

    if (!cols.length || cols.indexOf('customer_name') !== -1) row.customer_name = info.name;
    if (!cols.length || cols.indexOf('customer_phone') !== -1) row.customer_phone = info.phone;
    if (!cols.length || cols.indexOf('service_name') !== -1) row.service_name = info.serviceName;
    if (cols.indexOf('service_id') !== -1 && info.serviceId) row.service_id = info.serviceId;
    if (cols.indexOf('price') !== -1) row.price = info.price;
    if (cols.indexOf('amount') !== -1) row.amount = info.price;
    if (!cols.length || cols.indexOf('start_time') !== -1) row.start_time = info.pureTime24;
    if (cols.indexOf('end_time') !== -1) row.end_time = info.endTime24;
    if (cols.indexOf('date') !== -1) row.date = info.isoDate;
    if (cols.indexOf('appointment_date') !== -1) row.appointment_date = info.isoDate;
    if (cols.indexOf('time') !== -1) row.time = info.slotStr;
    if (cols.indexOf('slot_time') !== -1) row.slot_time = info.slotStr;
    if (!cols.length || cols.indexOf('status') !== -1) row.status = 'confirmed';
    if (info.photo && cols.indexOf('notes') !== -1) row.notes = 'STYLE_PHOTO:' + info.photo;

    return await window.supabaseClient.from('appointments').insert([row]);
  }

  async function openVoiceModal() {
    closeVoiceModal();
    voicePhotoB64 = '';
    activeVoiceSlot = '';
    await syncWeeklyHolidayFromDB();
    var today = getTodayISO();
    var rows = await getBlockedRows();
    var bookedRanges = await getBookedRangesToday();
    var closedTodayReason = isFullDayClosed(today, rows);

    var modal = document.createElement('div');
    modal.id = 'voiceBookModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:12px;overflow-y:auto;';
    modal.innerHTML =
      '<div id="voiceBookCard" style="background:#F7F3EB;border:3px solid #C5A059;border-radius:18px;width:100%;max-width:440px;max-height:92vh;overflow-y:auto;font-family:sans-serif;color:#1F130C;">' +
        '<div style="background:#1F130C;color:#F7F3EB;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;z-index:2;">' +
          '<div style="font-weight:900;font-size:16px;color:#E8CFA0;">🔊 સાંભળીને બુકિંગ કરો</div>' +
          '<div style="display:flex;gap:8px;">' +
            '<button type="button" id="vReplayBtn" style="background:#C5A059;color:#1A110B;border:none;padding:6px 12px;border-radius:8px;font-weight:900;font-size:12px;cursor:pointer;">🔊 ફરી સાંભળો</button>' +
            '<button type="button" id="vCloseBtn" style="background:#3E2C1E;color:#FFF;border:none;padding:6px 12px;border-radius:8px;font-weight:900;cursor:pointer;">✕</button>' +
          '</div>' +
        '</div>' +
        '<div style="padding:14px;">' +
          '<div style="font-weight:900;font-size:14px;margin-bottom:8px;">1️⃣ શું કરાવવું છે? (ફોટો દબાવો)</div>' +
          '<div id="vSvcGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">Loading...</div>' +
          '<div style="font-weight:900;font-size:14px;margin-bottom:8px;">2️⃣ આજનો ખાલી સમય દબાવો</div>' +
          '<div id="vSlotGrid" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px;"></div>' +
          '<div id="vStep3">' +
            '<div style="font-weight:900;font-size:14px;margin-bottom:8px;">3️⃣ તમારો મોબાઈલ નંબર લખો</div>' +
            '<input id="vPhone" type="tel" maxlength="10" placeholder="10 અંકનો મોબાઈલ નંબર" style="width:100%;padding:12px;border-radius:10px;border:2px solid #8C6D3F;font-size:16px;font-weight:800;margin-bottom:8px;box-sizing:border-box;" />' +
            '<input id="vName" type="text" placeholder="તમારું નામ (લખવું જરૂરી નથી)" style="width:100%;padding:12px;border-radius:10px;border:1px solid #C5A059;font-size:15px;margin-bottom:8px;box-sizing:border-box;" />' +
            '<label for="vDirectPhoto" style="display:block;background:#FFF;border:2px dashed #8C6D3F;border-radius:10px;padding:10px;text-align:center;font-weight:900;font-size:13px;cursor:pointer;margin-bottom:8px;">📸 હેરસ્ટાઇલનો ફોટો અપલોડ કરો (Optional)</label>' +
            '<input id="vDirectPhoto" type="file" accept="image/*" style="display:none;" />' +
            '<div id="vDirectPrev" style="text-align:center;margin-bottom:10px;display:none;"></div>' +
            '<button type="button" id="vConfirmBtn" style="width:100%;background:#10B981;color:#052E16;border:none;padding:14px;border-radius:12px;font-size:16px;font-weight:900;cursor:pointer;">✅ બુકિંગ કન્ફર્મ કરો</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

     document.getElementById('vCloseBtn').onclick = closeVoiceModal;
    modal.onclick = function (e) { if (e.target === modal) closeVoiceModal(); };

    document.getElementById('vDirectPhoto').onchange = function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var prev = document.getElementById('vDirectPrev');
      prev.style.display = 'block';
      prev.innerHTML = '<span style="font-size:12px;font-weight:800;">⏳ ફોટો અપલોડ થઈ રહ્યો છે...</span>';
      compressVoicePhoto(f, function (b64) {
        voicePhotoB64 = b64;
        prev.innerHTML = '<img src="' + b64 + '" style="width:88px;height:88px;object-fit:cover;border-radius:10px;border:2px solid #10B981;" /><div style="font-size:12px;font-weight:900;color:#065F46;">✅ ફોટો અપલોડ થઈ ગયો!</div>';
      });
    };

    var introTxt = closedTodayReason
      ? 'આજે સ્ટુડિયો બંધ છે. કૃપા કરીને બીજી તારીખે બુકિંગ કરો. આભાર!'
      : 'પહેલા તમારે શું કરાવવું છે તે દબાવો, પછી નીચે સમય દબાવો અને મોબાઈલ નંબર લખીને લીલું બટન દબાવો.';
    speakGuj(introTxt);
    document.getElementById('vReplayBtn').onclick = function () { speakGuj(introTxt); };

    var slotGrid = document.getElementById('vSlotGrid');

    function renderVoiceSlots() {
      var now = new Date();
      var nowMins = now.getHours() * 60 + now.getMinutes();
      var reqDur = getServiceBlockMins(activeVoiceSvc);
      activeVoiceSlot = '';

      var candidateMins = [];
      for (var tm = 7 * 60; tm <= 20 * 60; tm += 15) {
        candidateMins.push(tm);
      }
      candidateMins.push(nowMins);
      bookedRanges.forEach(function (rng) {
        candidateMins.push(rng[1]);
      });
      candidateMins.sort(function (a, b) { return a - b; });

      var seen = {};
      var finalMins = [];
      candidateMins.forEach(function (m) {
        if (m < 7 * 60 || m > 20 * 60) return;
        if (seen[m]) return;
        seen[m] = true;
        finalMins.push(m);
      });

      slotGrid.innerHTML = finalMins.map(function (m) {
        var sl = minsTo12h(m);
        var isPast = m < nowMins;
        var slotEnd = m + reqDur;
        var hasConflict = bookedRanges.some(function (rng) {
          return intervalsOverlap(m, slotEnd, rng[0], rng[1]);
        });
        if (isPast || hasConflict) {
          return '<button type="button" disabled style="background:#E5E7EB;color:#9CA3AF;border:1px solid #D1D5DB;border-radius:10px;padding:10px 6px;font-weight:800;font-size:12px;text-decoration:line-through;opacity:0.55;cursor:not-allowed;">' + sl + '</button>';
        }
        return '<button type="button" class="vSlotBtn" data-sl="' + sl + '" style="background:#FFF;border:2px solid #D6C7B2;border-radius:10px;padding:10px 6px;font-weight:900;font-size:12px;cursor:pointer;">🕒 ' + sl + '</button>';
      }).join('');

      applyBlockToContainer(modal, today, rows, slotGrid);

      slotGrid.querySelectorAll('.vSlotBtn').forEach(function (b) {
        b.onclick = function () {
          if (b.disabled) return;
          slotGrid.querySelectorAll('.vSlotBtn').forEach(function (x) { x.style.background = '#FFF'; x.style.color = '#1F130C'; });
          b.style.background = '#1F130C'; b.style.color = '#E8CFA0';
          activeVoiceSlot = b.getAttribute('data-sl');
          speakGuj(activeVoiceSlot + ' સમય પસંદ કર્યો છે. હવે મોબાઈલ નંબર લખો.');
        };
      });
    }

    var svcGrid = document.getElementById('vSvcGrid');
    if (window.supabaseClient) {
      var r = await window.supabaseClient.from('services').select('*');
      var list = (r.data || []).filter(function (s) { return s.is_active !== false; });
      svcGrid.innerHTML = list.map(function (s, idx) {
        var dbImg = s.image_url || s.photo_url || s.img || '';
        return '<div class="vSvcCard" data-idx="' + idx + '" style="background:#FFF;border:2px solid #D6C7B2;border-radius:12px;padding:12px;text-align:center;cursor:pointer;">' +
          '<div style="margin-bottom:6px;">' + getInstantServiceVisual(s.name, dbImg) + '</div>' +
          '<div style="font-weight:900;font-size:13px;">' + s.name + '</div>' +
          '<div style="font-weight:800;font-size:12px;color:#8C6D3F;">₹' + s.price + ' • ' + getServiceBlockMins(s) + 'm</div></div>';
      }).join('');

      svcGrid.querySelectorAll('.vSvcCard').forEach(function (card) {
        card.onclick = function () {
          if (closedTodayReason) { speakGuj('આજે સ્ટુડિયો બંધ છે. કૃપા કરીને બીજી તારીખે બુકિંગ કરો.'); return; }
          svcGrid.querySelectorAll('.vSvcCard').forEach(function (c) { c.style.background = '#FFF'; c.style.borderColor = '#D6C7B2'; });
          card.style.background = '#FEF3C7'; card.style.borderColor = '#1F130C';
          activeVoiceSvc = list[Number(card.getAttribute('data-idx'))];
          renderVoiceSlots();
          speakGuj(activeVoiceSvc.name + ' પસંદ કર્યું છે. હવે સમય દબાવો.');
        };
      });
    }

    renderVoiceSlots();

    document.getElementById('vConfirmBtn').onclick = async function () {
      if (closedTodayReason) { speakGuj('આજે સ્ટુડિયો બંધ છે.'); return; }
      var ph = (document.getElementById('vPhone').value || '').replace(/\D/g, '');
      var nm = (document.getElementById('vName').value || '').trim() || 'Guest';
      if (!activeVoiceSvc) { speakGuj('કૃપા કરીને પહેલા સર્વિસ પસંદ કરો'); return; }
      if (!activeVoiceSlot) { speakGuj('કૃપા કરીને સમય પસંદ કરો'); return; }
      if (ph.length !== 10) { speakGuj('કૃપા કરીને 10 અંકનો મોબાઈલ નંબર લખો'); return; }

      this.textContent = '⏳ બુક થઈ રહ્યું છે...';
      var mins = parseSlotToMins(activeVoiceSlot);
      var pureTime24 = String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0') + ':00';
      var endMins = mins + getServiceBlockMins(activeVoiceSvc);
      var endTime24 = String(Math.floor(endMins / 60) % 24).padStart(2, '0') + ':' + String(endMins % 60).padStart(2, '0') + ':00';

      var ins = await insertVoiceBookingSafe({
        name: nm,
        phone: ph,
        serviceId: activeVoiceSvc.id,
        serviceName: activeVoiceSvc.name,
        price: Number(activeVoiceSvc.price) || 0,
        isoDate: today,
        slotStr: activeVoiceSlot,
        pureTime24: pureTime24,
        endTime24: endTime24,
        photo: voicePhotoB64
      });

      if (ins.error) { alert('Booking Blocked: ' + ins.error.message); this.textContent = '✅ બુકિંગ કન્ફર્મ કરો'; }
      else { closeVoiceModal(); alert('✅ બુકિંગ કન્ફર્મ થઈ ગયું છે!'); }
    };
  }

  setInterval(async function () {
    if (!document.getElementById('voiceBookModal')) stopGujVoice();
    await syncWeeklyHolidayFromDB();
    buildTopActionBar();
    styleAndCenterHeroButtons();
    var rows = await getBlockedRows();
    var vGrid = document.getElementById('vSlotGrid');
    if (vGrid) applyBlockToContainer(document.getElementById('voiceBookModal'), getTodayISO(), rows, vGrid);
    document.querySelectorAll('select, input[type="date"]').forEach(function (el) {
      var dStr = normDateStr(el.value);
      if (dStr) applyBlockToContainer(el.closest('div[id]') || el.parentElement.parentElement, dStr, rows, el.nextSibling || el);
    });
  }, 450);
  document.addEventListener('click', function (e) {
  var btn = e.target && e.target.closest ? e.target.closest('#openVoiceBookBtn') : null;
  if (!btn) return;
  if (document.getElementById('voiceBookModal')) return;

  function bolGuj(msg) {
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(msg);
        u.lang = 'gu-IN';
        u.rate = 0.92;
        window.speechSynthesis.speak(u);
      }
    } catch (err) {}
  }

  function toMinsLocal(t) {
    var m = String(t || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!m) return -1;
    var h = parseInt(m[1], 10), min = parseInt(m[2], 10), ap = (m[3] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }

  function durFromText(txt) {
    var m = String(txt || '').match(/(\d+)\s*m\b/i);
    if (m) return parseInt(m[1], 10);
    var l = String(txt || '').toLowerCase();
    if (l.indexOf('shave') !== -1) return 10;
    if (l.indexOf('beard') !== -1) return 25;
    if (l.indexOf('wedding') !== -1 || l.indexOf('groom') !== -1) return 210;
    if (l.indexOf('facial') !== -1 || l.indexOf('haircut') !== -1) return 60;
    return 20;
  }

  var introBol = 'પહેલા કામ પસંદ કરો, પછી સમયનું બટન દબાવો અને છેલ્લે મોબાઈલ નંબર લખીને લીલું બટન દબાવો.';
  bolGuj(introBol);

  var wrap = document.createElement('div');
  wrap.id = 'voiceBookModal';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:12px;';
  wrap.innerHTML =
    '<div style="background:#F7F3EB;border:3px solid #C5A059;border-radius:16px;padding:18px;width:100%;max-width:400px;color:#1F130C;font-family:sans-serif;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:10px;">' +
        '<strong style="font-size:15px;">🔊 સાંભળીને બુકિંગ કરો</strong>' +
        '<div style="display:flex;gap:6px;">' +
          '<button type="button" id="gentFbSpeakBtn" style="background:#C5A059;color:#1A110B;border:none;padding:6px 10px;border-radius:8px;font-weight:900;font-size:12px;cursor:pointer;">🔊 ફરી સાંભળો</button>' +
          '<button type="button" id="gentFallbackCloseVoice" style="background:#1F130C;color:#FFF;border:none;padding:6px 10px;border-radius:8px;font-weight:900;cursor:pointer;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">1️⃣ કામ પસંદ કરો</div>' +
      '<select id="gentFbSvc" style="width:100%;padding:10px;border-radius:8px;border:1px solid #8C6D3F;margin-bottom:10px;font-size:14px;background:#FFF;">' +
        '<option value="Clean shave|30|10">Clean shave - ₹30 (10m)</option>' +
        '<option value="Beard Trim|59|25">Beard Trim - ₹59 (25m)</option>' +
        '<option value="Haircut & Beard|119|60">Haircut & Beard - ₹119 (60m)</option>' +
        '<option value="Hair Colour|89|20">Hair Colour - ₹89 (20m)</option>' +
        '<option value="Men\'s Facial|299|60">Men\'s Facial - ₹299 (60m)</option>' +
        '<option value="Wedding Groom Package|1299|210">Wedding Groom Package - ₹1299 (210m)</option>' +
      '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:6px;">2️⃣ ખાલી સમય દબાવો</div>' +
      '<div id="gentFbSlotBtns" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:10px;"></div>' +
      '<input id="gentFbTime" type="hidden" />' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">3️⃣ મોબાઈલ નંબર (10 અંક)</div>' +
      '<input id="gentFbPhone" type="tel" maxlength="10" placeholder="10 અંકનો મોબાઈલ નંબર" style="width:100%;padding:11px;border-radius:8px;border:2px solid #8C6D3F;margin-bottom:12px;font-size:16px;font-weight:800;box-sizing:border-box;" />' +
      '<button type="button" id="gentFbSave" style="width:100%;background:#10B981;color:#052E16;border:none;padding:13px;border-radius:10px;font-weight:900;font-size:15px;cursor:pointer;">✅ બુકિંગ કન્ફર્મ કરો</button>' +
    '</div>';

  document.body.appendChild(wrap);

  var slotBox = document.getElementById('gentFbSlotBtns');
  var timeInp = document.getElementById('gentFbTime');
  var svcSel = document.getElementById('gentFbSvc');

  async function paintFreeButtons() {
    var d = new Date();
    var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    var nowMins = d.getHours() * 60 + d.getMinutes();
    var parts = (svcSel.value || 'Clean shave|30|10').split('|');
    var reqDur = Number(parts[2]) || 15;
    var busy = [];

    if (window.supabaseClient) {
      var r = await window.supabaseClient.from('appointments').select('*');
      (r.data || []).forEach(function (a) {
        var st = String(a.status || '').toLowerCase();
        if (st === 'cancelled' || st === 'completed') return;
        var ad = String(a.date || a.appointment_date || a.booking_date || '').slice(0, 10);
        if (ad !== iso) return;
        var sM = toMinsLocal(a.start_time || a.time || a.slot_time);
        if (sM < 0) return;
        var eM = toMinsLocal(a.end_time);
        var dM = (eM > sM) ? (eM - sM) : durFromText(a.service_name);
        busy.push([sM, sM + dM]);
      });
    }

    timeInp.value = '';
    slotBox.innerHTML = '';
    var list = ['05:00 PM','05:15 PM','05:30 PM','05:45 PM','06:00 PM','06:15 PM','06:30 PM','06:45 PM','07:00 PM','07:15 PM','07:30 PM'];
    list.forEach(function (sl) {
      var m = toMinsLocal(sl);
      var endM = m + reqDur;
      var clash = busy.some(function (rng) { return m < rng[1] && endM > rng[0]; });
      if (m < nowMins || clash) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = sl;
      b.style.cssText = 'background:#FFF;border:1.5px solid #8C6D3F;color:#1F130C;padding:9px 4px;border-radius:8px;font-weight:900;font-size:12px;cursor:pointer;';
      b.onclick = function () {
        slotBox.querySelectorAll('button').forEach(function (x) {
          x.style.background = '#FFF';
          x.style.color = '#1F130C';
        });
        b.style.background = '#1F130C';
        b.style.color = '#E8CFA0';
        timeInp.value = sl;
        bolGuj(sl + ' સમય પસંદ કર્યો છે.');
      };
      slotBox.appendChild(b);
    });

    if (!slotBox.children.length) {
      slotBox.innerHTML = '<div style="grid-column:1/-1;font-size:12px;font-weight:800;color:#991B1B;">આજે આ સમય માટે કોઈ ખાલી સ્લોટ નથી.</div>';
    }
  }

  svcSel.onchange = function () {
    paintFreeButtons();
    bolGuj(svcSel.options[svcSel.selectedIndex].text + ' પસંદ કર્યું છે.');
  };

  paintFreeButtons();

  document.getElementById('gentFbSpeakBtn').onclick = function () { bolGuj(introBol); };
  document.getElementById('gentFallbackCloseVoice').onclick = function () {
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (err) {}
    wrap.remove();
  };

  document.getElementById('gentFbSave').onclick = async function () {
    var ph = (document.getElementById('gentFbPhone').value || '').replace(/\D/g, '');
    var tm = (timeInp.value || '').trim();
    var parts = (svcSel.value || 'Clean shave|30|10').split('|');
    if (!tm) { bolGuj('કૃપા કરીને સમયનું બટન દબાવો'); alert('કૃપા કરીને સમયનું બટન દબાવો'); return; }
    if (ph.length !== 10) { bolGuj('કૃપા કરીને 10 અંકનો મોબાઈલ નંબર લખો'); alert('કૃપા કરીને 10 અંકનો મોબાઈલ નંબર લખો'); return; }
    if (!window.supabaseClient) { alert('Supabase જોડાયેલ નથી'); return; }

    var d = new Date();
    var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    var startM = toMinsLocal(tm);
    var reqDur = Number(parts[2]) || 15;
    var endM = startM + reqDur;

    var check = await window.supabaseClient.from('appointments').select('*');
    var overlapFound = (check.data || []).some(function (a) {
      var st = String(a.status || '').toLowerCase();
      if (st === 'cancelled' || st === 'completed') return false;
      var ad = String(a.date || a.appointment_date || a.booking_date || '').slice(0, 10);
      if (ad !== iso) return false;
      var sM = toMinsLocal(a.start_time || a.time || a.slot_time);
      if (sM < 0) return false;
      var eM = toMinsLocal(a.end_time);
      var dM = (eM > sM) ? (eM - sM) : durFromText(a.service_name);
      return startM < (sM + dM) && endM > sM;
    });

    if (overlapFound) {
      bolGuj('આ સમય પહેલેથી બુક થઈ ગયો છે, બીજો સમય દબાવો.');
      alert('આ સમય પહેલેથી બુક થઈ ગયો છે, કૃપા કરીને બીજો સમય પસંદ કરો.');
      paintFreeButtons();
      return;
    }

    var start24 = String(Math.floor(startM / 60)).padStart(2, '0') + ':' + String(startM % 60).padStart(2, '0') + ':00';
    var end24 = String(Math.floor(endM / 60) % 24).padStart(2, '0') + ':' + String(endM % 60).padStart(2, '0') + ':00';

    var ins = await window.supabaseClient.from('appointments').insert([{
      customer_name: 'Guest',
      customer_phone: ph,
      service_name: parts[0],
      price: Number(parts[1]) || 0,
      date: iso,
      start_time: start24,
      end_time: end24,
      time: tm,
      status: 'confirmed'
    }]);

    if (ins.error) { alert('Error: ' + ins.error.message); return; }
    bolGuj('બુકિંગ કન્ફર્મ થઈ ગયું છે.');
    wrap.remove();
    alert('✅ બુકિંગ કન્ફર્મ થઈ ગયું છે!');
  };
}) 
})();
