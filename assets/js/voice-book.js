(function () {
  var activeVoiceSvc = null;
  var activeVoiceSlot = '';
  var cachedBlocks = null;
  var lastBlockFetch = 0;

  function speakGuj(txt) {
    try {
      if (!('speechSynthesis' in window)) return;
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
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    var ap = (m[3] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    if (!ap && (s.indexOf('બપોરે') !== -1 || s.indexOf('સાંજે') !== -1) && h < 12) h += 12;
    return h * 60 + min;
  }

  // Instant Service Photo Resolver (0-second load, bina delay ke)
  function getInstantServiceImgHTML(name) {
    var n = String(name || '').toLowerCase();
    var primary = 'assets/haircut.jpg';
    var backups = ['assets/img/haircut.jpg', 'assets/haircut.png', 'assets/haircut.jpeg'];

    if (n.indexOf('facial') !== -1 || n.indexOf('ફેશિયલ') !== -1) {
      primary = 'assets/facial.jpg';
      backups = ['assets/img/facial.jpg', 'assets/facial.png', 'assets/facial.jpeg', 'assets/face.jpg'];
    } else if (n.indexOf('colour') !== -1 || n.indexOf('color') !== -1 || n.indexOf('કલર') !== -1) {
      primary = 'assets/colour.jpg';
      backups = ['assets/img/colour.jpg', 'assets/color.jpg', 'assets/colour.png', 'assets/color.png'];
    } else if (n.indexOf('shave') !== -1 || n.indexOf('clean') !== -1 || n.indexOf('શેવ') !== -1) {
      primary = 'assets/shave.jpg';
      backups = ['assets/beard.jpg', 'assets/img/beard.jpg', 'assets/trim.jpg', 'assets/beard.png'];
    } else if (n.indexOf('beard') !== -1 || n.indexOf('trim') !== -1 || n.indexOf('દાઢી') !== -1) {
      primary = 'assets/beard.jpg';
      backups = ['assets/img/beard.jpg', 'assets/trim.jpg', 'assets/beard.png', 'assets/beard.jpeg'];
    } else if (n.indexOf('hair') !== -1 || n.indexOf('હેરકટ') !== -1) {
      primary = 'assets/haircut.jpg';
      backups = ['assets/img/haircut.jpg', 'assets/hair.jpg', 'assets/haircut.png', 'assets/haircut.jpeg'];
    }

    var chain = backups.map(function (b) { return "'" + b + "'"; }).join(',');
    return '<img src="' + primary + '" data-bkp="' + chain + '" data-idx="0" ' +
      'onerror="var list=this.getAttribute(\'data-bkp\').replace(/\'/g,\'\').split(\',\');var i=Number(this.getAttribute(\'data-idx\'));if(i<list.length){this.setAttribute(\'data-idx\',i+1);this.src=list[i];}else{this.outerHTML=\'<div style=font-size:30px;line-height:74px;>✂️</div>\';}" ' +
      'style="width:74px;height:74px;object-fit:cover;border-radius:12px;border:2px solid #C5A059;display:inline-block;" />';
  }

  // Har Booking Button ke border par patli, sharp Golden Line slide karana
  function injectAllBookingBorderSlide() {
    if (window.location.pathname.indexOf('admin') !== -1) return;
    if (!document.getElementById('gentCleanBorderCSS')) {
      var st = document.createElement('style');
      st.id = 'gentCleanBorderCSS';
      st.textContent =
        '@property --gent-rot { syntax: "<angle>"; initial-value: 0deg; inherits: false; }' +
        '@keyframes gentLineRotate { to { --gent-rot: 360deg; } }' +
        '.gent-run-border {' +
          'border: 1.8px solid transparent !important;' +
          'background-origin: border-box !important;' +
          'background-clip: padding-box, border-box !important;' +
          'animation: gentLineRotate 2.4s linear infinite !important;' +
          'box-shadow: 0 0 8px rgba(197, 160, 89, 0.22) !important;' +
        '}';
      document.head.appendChild(st);
    }

    document.querySelectorAll('button, a').forEach(function (el) {
      if (el.disabled || el.classList.contains('gent-run-border')) return;
      var t = (el.textContent || '').trim().toUpperCase();
      var isGoldBtn =
        t === 'RESERVE YOUR CHAIR' ||
        t.indexOf('સાંભળીને બુક') !== -1 ||
        t.indexOf('CONFIRM BOOKING') !== -1 ||
        t.indexOf('બુકિંગ કન્ફર્મ') !== -1;

      var isDarkBtn =
        t === 'EXPLORE MENU' ||
        t === 'MY BOOKING' ||
        t === 'BOOK' ||
        t === 'BOOK NOW' ||
        t === 'BOOK THIS' ||
        t.indexOf('બુક કરો') !== -1;

      if (isGoldBtn) {
        el.classList.add('gent-run-border');
        el.style.backgroundImage =
          'linear-gradient(#C5A059, #C5A059), conic-gradient(from var(--gent-rot), transparent 0deg, transparent 250deg, #FFF8DC 315deg, #FFFFFF 345deg, transparent 360deg)';
      } else if (isDarkBtn) {
        el.classList.add('gent-run-border');
        el.style.backgroundImage =
          'linear-gradient(#24170E, #24170E), conic-gradient(from var(--gent-rot), #3E2C1E 0deg, #3E2C1E 240deg, #C5A059 300deg, #FFF3CD 345deg, #3E2C1E 360deg)';
      }
    });
  }

  async function getBlockedRows() {
    if (!window.supabaseClient) return [];
    var now = Date.now();
    if (cachedBlocks && now - lastBlockFetch < 6000) return cachedBlocks;
    var tables = ['blocked_slots', 'slot_blocks', 'blocked_times', 'holidays'];
    for (var i = 0; i < tables.length; i++) {
      var res = await window.supabaseClient.from(tables[i]).select('*');
      if (!res.error && Array.isArray(res.data)) {
        cachedBlocks = res.data;
        lastBlockFetch = now;
        return cachedBlocks;
      }
    }
    return [];
  }

  function isWeeklyHolidayDate(isoDate) {
    var bodyTxt = document.body.textContent || '';
    var m = bodyTxt.match(/Weekly Holiday\s*(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)/i);
    if (!m) return '';
    var days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    var p = isoDate.split('-');
    if (p.length !== 3) return '';
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return days[dt.getDay()] === m[1].toLowerCase() ? (m[1] + ' Weekly Holiday') : '';
  }

  function applyBlockToContainer(container, targetDate, rows, anchorEl) {
    if (!container || !targetDate) return;
    var dayBlocks = rows.filter(function (b) {
      var bd = normDateStr(b.date || b.block_date || b.slot_date || b.day);
      return bd === targetDate;
    });

    var holReason = isWeeklyHolidayDate(targetDate);
    if (holReason) {
      dayBlocks = dayBlocks.concat([{ date: targetDate, type: 'Full Day', reason: holReason }]);
    }

    var banId = (container.id === 'voiceBookModal') ? 'gentVoiceBlockBan' : 'gentMainBlockBan';
    var oldBanner = document.getElementById(banId);

    if (!dayBlocks.length) {
      if (oldBanner) oldBanner.remove();
      container.querySelectorAll('button[data-gent-locked="1"]').forEach(function (btn) {
        btn.disabled = false;
        btn.style.opacity = '';
        btn.style.textDecoration = '';
        btn.style.pointerEvents = '';
        btn.removeAttribute('data-gent-locked');
      });
      return;
    }

    var isFullDay = dayBlocks.some(function (b) {
      var tp = String(b.type || b.block_type || b.time || '').toLowerCase();
      return tp.indexOf('full') !== -1 || (!b.start_time && !b.start && !b.from_time);
    });

    if (isFullDay) {
      var reason = dayBlocks[0].reason || 'Blocked';
      var msg = '🚫 આ તારીખે સ્ટુડિયો બંધ છે (' + reason + ') • કૃપા કરીને બીજી તારીખ પસંદ કરો';
      if (oldBanner) {
        if (oldBanner.innerHTML !== msg) oldBanner.innerHTML = msg;
      } else if (anchorEl && anchorEl.parentNode) {
        var ban = document.createElement('div');
        ban.id = banId;
        ban.className = 'gentBlockBanner';
        ban.style.cssText = 'background:#FEE2E2;border:2px solid #DC2626;color:#991B1B;padding:12px;border-radius:12px;text-align:center;font-weight:900;font-size:13px;margin:10px 0;';
        ban.innerHTML = msg;
        anchorEl.parentNode.insertBefore(ban, anchorEl);
      }

      container.querySelectorAll('button').forEach(function (btn) {
        var t = (btn.textContent || '').trim();
        if (/\d{1,2}:\d{2}/.test(t) || t.toUpperCase().indexOf('CONFIRM') !== -1 || t.indexOf('કન્ફર્મ') !== -1) {
          btn.disabled = true;
          btn.style.opacity = '0.28';
          btn.style.pointerEvents = 'none';
          btn.setAttribute('data-gent-locked', '1');
        }
      });
    } else {
      if (oldBanner) oldBanner.remove();
      container.querySelectorAll('button').forEach(function (btn) {
        var sMin = parseSlotToMins(btn.textContent);
        if (sMin < 0) return;
        var isBlockedSlot = dayBlocks.some(function (b) {
          var st = parseSlotToMins(b.start_time || b.start || b.from_time);
          var en = parseSlotToMins(b.end_time || b.end || b.to_time);
          return st >= 0 && en > st && sMin >= st && sMin < en;
        });
        if (isBlockedSlot) {
          btn.disabled = true;
          btn.style.opacity = '0.28';
          btn.style.textDecoration = 'line-through';
          btn.style.pointerEvents = 'none';
          btn.setAttribute('data-gent-locked', '1');
        }
      });
    }
  }

  function buildTopActionBar() {
    if (window.location.pathname.indexOf('admin') !== -1) return;
    if (document.getElementById('gentVoiceTopBar')) return;

    var bar = document.createElement('div');
    bar.id = 'gentVoiceTopBar';
    bar.style.cssText = 'background:#1F130C;border-bottom:1px solid #C5A059;padding:8px 10px;display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap;position:sticky;top:0;z-index:9990;';
    bar.innerHTML =
      '<button type="button" id="openVoiceBookBtn" style="background:#C5A059;color:#1A110B;border:none;padding:8px 14px;border-radius:10px;font-weight:900;font-size:13px;cursor:pointer;">🔊 સાંભળીને બુક કરો</button>' +
      '<a href="tel:+919023213886" style="background:#2B1B12;color:#E8CFA0;border:1px solid #8C6D3F;padding:8px 14px;border-radius:10px;font-weight:800;font-size:13px;text-decoration:none;">📞 ફોન કરો</a>' +
      '<button type="button" id="shareStudioLinkBtn" style="background:#14532D;color:#DCFCE7;border:1px solid #22C55E;padding:8px 14px;border-radius:10px;font-weight:800;font-size:13px;cursor:pointer;">📲 લિંક શેર કરો</button>';

    document.body.insertBefore(bar, document.body.firstChild);

    if (!document.getElementById('gentGuideStrip')) {
      var guide = document.createElement('div');
      guide.id = 'gentGuideStrip';
      guide.style.cssText = 'background:#2B1B12;color:#E8CFA0;font-size:12px;font-weight:800;padding:6px 10px;text-align:center;border-bottom:1px solid #5C4535;white-space:nowrap;overflow-x:auto;';
      guide.innerHTML = 'પહેલી વાર બુક કરો છો? 👉 &nbsp; 1️⃣ કામ દબાવો &nbsp;•&nbsp; 2️⃣ સમય દબાવો &nbsp;•&nbsp; 3️⃣ નંબર નાખી OK કરો';
      bar.parentNode.insertBefore(guide, bar.nextSibling);
    }

    document.getElementById('shareStudioLinkBtn').onclick = function () {
      var url = window.location.origin;
      var msg = 'GENT & CO Men\'s Grooming Studio - Online Seat Book Karo: ' + url;
      if (navigator.share) {
        navigator.share({ title: 'GENT & CO', text: msg, url: url }).catch(function () {});
      } else {
        window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
      }
    };

    document.getElementById('openVoiceBookBtn').onclick = openVoiceModal;
  }

  async function openVoiceModal() {
    var old = document.getElementById('voiceBookModal');
    if (old) old.remove();

    var modal = document.createElement('div');
    modal.id = 'voiceBookModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:12px;overflow-y:auto;';
    modal.innerHTML =
      '<div style="background:#F7F3EB;border:3px solid #C5A059;border-radius:18px;width:100%;max-width:440px;max-height:92vh;overflow-y:auto;font-family:sans-serif;color:#1F130C;">' +
        '<div style="background:#1F130C;color:#F7F3EB;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;z-index:2;">' +
          '<div style="font-weight:900;font-size:16px;color:#E8CFA0;">🔊 સાંભળીને બુકિંગ કરો</div>' +
          '<div style="display:flex;gap:8px;">' +
            '<button type="button" id="vReplayBtn" style="background:#C5A059;color:#1A110B;border:none;padding:6px 12px;border-radius:8px;font-weight:900;font-size:12px;cursor:pointer;">🔊 ફરી સાંભળો</button>' +
            '<button type="button" onclick="document.getElementById(\'voiceBookModal\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:6px 12px;border-radius:8px;font-weight:900;cursor:pointer;">✕</button>' +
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
            '<input id="vName" type="text" placeholder="તમારું નામ (લખવું જરૂરી નથી)" style="width:100%;padding:12px;border-radius:10px;border:1px solid #C5A059;font-size:15px;margin-bottom:12px;box-sizing:border-box;" />' +
            '<button type="button" id="vConfirmBtn" style="width:100%;background:#10B981;color:#052E16;border:none;padding:14px;border-radius:12px;font-size:16px;font-weight:900;cursor:pointer;">✅ બુકિંગ કન્ફર્મ કરો</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    var introTxt = 'નમસ્તે! પહેલા તમારે શું કરાવવું છે તે ફોટો દબાવો, પછી નીચે સમય દબાવો અને મોબાઈલ નંબર લખીને લીલું બટન દબાવો.';
    speakGuj(introTxt);
    document.getElementById('vReplayBtn').onclick = function () { speakGuj(introTxt); };

    var svcGrid = document.getElementById('vSvcGrid');
    if (window.supabaseClient) {
      var r = await window.supabaseClient.from('services').select('*');
      var list = (r.data || []).filter(function (s) { return s.is_active !== false; });
      svcGrid.innerHTML = list.map(function (s, idx) {
        return '<div class="vSvcCard" data-idx="' + idx + '" data-photo-done="1" style="background:#FFF;border:2px solid #D6C7B2;border-radius:12px;padding:12px;text-align:center;cursor:pointer;">' +
          '<div style="margin-bottom:6px;">' + getInstantServiceImgHTML(s.name) + '</div>' +
          '<div style="font-weight:900;font-size:13px;">' + s.name + '</div>' +
          '<div style="font-weight:800;font-size:13px;color:#8C6D3F;">₹' + s.price + '</div>' +
        '</div>';
      }).join('');

      svcGrid.querySelectorAll('.vSvcCard').forEach(function (card) {
        card.onclick = function () {
          svcGrid.querySelectorAll('.vSvcCard').forEach(function (c) {
            c.style.background = '#FFF';
            c.style.borderColor = '#D6C7B2';
          });
          card.style.background = '#FEF3C7';
          card.style.borderColor = '#1F130C';
          activeVoiceSvc = list[Number(card.getAttribute('data-idx'))];
          speakGuj(activeVoiceSvc.name + ' પસંદ કર્યું છે. હવે સમય દબાવો.');
        };
      });
    }

    var slotGrid = document.getElementById('vSlotGrid');
    var slots = ['10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '12:30 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM', '07:00 PM'];
    slotGrid.innerHTML = slots.map(function (sl) {
      return '<button type="button" class="vSlotBtn" data-sl="' + sl + '" style="background:#FFF;border:2px solid #D6C7B2;border-radius:10px;padding:10px 6px;font-weight:900;font-size:12px;cursor:pointer;">🕒 ' + sl + '</button>';
    }).join('');

    slotGrid.querySelectorAll('.vSlotBtn').forEach(function (b) {
      b.onclick = function () {
        slotGrid.querySelectorAll('.vSlotBtn').forEach(function (x) {
          x.style.background = '#FFF';
          x.style.color = '#1F130C';
        });
        b.style.background = '#1F130C';
        b.style.color = '#E8CFA0';
        activeVoiceSlot = b.getAttribute('data-sl');
        speakGuj(activeVoiceSlot + ' સમય પસંદ કર્યો છે. હવે મોબાઈલ નંબર લખો.');
      };
    });

    document.getElementById('vConfirmBtn').onclick = async function () {
      var ph = (document.getElementById('vPhone').value || '').replace(/\D/g, '');
      var nm = (document.getElementById('vName').value || '').trim() || 'Guest';
      if (!activeVoiceSvc) { speakGuj('કૃપા કરીને પહેલા સર્વિસ પસંદ કરો'); alert('પહેલા સર્વિસ પસંદ કરો'); return; }
      if (!activeVoiceSlot) { speakGuj('કૃપા કરીને સમય પસંદ કરો'); alert('સમય પસંદ કરો'); return; }
      if (ph.length !== 10) { speakGuj('કૃપા કરીને 10 અંકનો મોબાઈલ નંબર લખો'); alert('10 અંકનો મોબાઈલ નંબર લખો'); return; }

      this.textContent = '⏳ બુક થઈ રહ્યું છે...';
      var today = getTodayISO();
      var mins = parseSlotToMins(activeVoiceSlot);
      var hh = String(Math.floor(mins / 60)).padStart(2, '0');
      var mm = String(mins % 60).padStart(2, '0');
      var isoStart = today + 'T' + hh + ':' + mm + ':00+05:30';

      var ins = await window.supabaseClient.from('appointments').insert([{
        customer_name: nm,
        customer_phone: ph,
        service_id: activeVoiceSvc.id,
        service_name: activeVoiceSvc.name,
        total_price: activeVoiceSvc.price,
        start_time: isoStart,
        status: 'confirmed'
      }]);

      if (ins.error) {
        alert('Booking Blocked: ' + ins.error.message);
        this.textContent = '✅ બુકિંગ કન્ફર્મ કરો';
      } else {
        speakGuj('તમારું બુકિંગ કન્ફર્મ થઈ ગયું છે. આભાર!');
        alert('✅ બુકિંગ કન્ફર્મ થઈ ગયું છે!');
        modal.remove();
      }
    };
  }

  setInterval(async function () {
    buildTopActionBar();
    injectAllBookingBorderSlide();
    var rows = await getBlockedRows();

    var vGrid = document.getElementById('vSlotGrid');
    if (vGrid) {
      applyBlockToContainer(document.getElementById('voiceBookModal'), getTodayISO(), rows, vGrid);
    }

    document.querySelectorAll('select, input[type="date"]').forEach(function (el) {
      var dStr = normDateStr(el.value);
      if (!dStr) return;
      applyBlockToContainer(el.closest('div[id]') || el.parentElement.parentElement, dStr, rows, el.nextSibling || el);
    });
  }, 450);
})();
