(function () {
  var BAKI_KEY = 'gent_baki_records_v4';
  var OFF_KEY = 'gent_manual_off_dates';

  function loadBaki() { try { return JSON.parse(localStorage.getItem(BAKI_KEY) || '[]'); } catch (e) { return []; } }
  function saveBaki(l) { try { localStorage.setItem(BAKI_KEY, JSON.stringify(l)); } catch (e) {} }
  function loadOffs() { try { return JSON.parse(localStorage.getItem(OFF_KEY) || '{}'); } catch (e) { return {}; } }
  function saveOffs(o) { try { localStorage.setItem(OFF_KEY, JSON.stringify(o)); } catch (e) {} }

  function getISO(addDays) {
    var d = new Date();
    if (addDays) d.setDate(d.getDate() + addDays);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function cleanPhone(p) {
    var d = String(p || '').replace(/\D/g, '');
    if (d.length > 10 && d.indexOf('91') === 0) d = d.slice(2);
    return d.length === 10 ? d : '';
  }
  function openSmartWA(ph, msg) {
    var p = cleanPhone(ph);
    if (!p) { alert('Sahi 10-digit WhatsApp number daalein!'); return; }
    window.open('https://wa.me/91' + p + '?text=' + encodeURIComponent(msg), '_blank');
  }
  function toMins(t) {
    var m = String(t || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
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

  function getSvcDurMins(svc) {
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

  async function getLatestWeeklyOffFromDB() {
    if (!window.supabaseClient) return '';
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var tables = ['studio_settings', 'settings', 'business_settings'];
    for (var t = 0; t < tables.length; t++) {
      var sr = await window.supabaseClient.from(tables[t]).select('*');
      if (!sr.error && sr.data && sr.data.length) {
        var row = sr.data[sr.data.length - 1];
        var val = row.weekly_holiday || row.holiday_day || row.weekly_off || row.off_day || row.closed_day || '';
        var found = days.find(function (dy) { return String(val).toLowerCase().indexOf(dy.toLowerCase()) !== -1; });
        return found || '';
      }
    }
    return '';
  }

  async function markDateClosedDB(iso, reason) {
    var offs = loadOffs(); offs[iso] = reason; saveOffs(offs);
    if (!window.supabaseClient) return;
    var sample = await window.supabaseClient.from('blocked_slots').select('*').limit(1);
    var cols = (sample.data && sample.data.length) ? Object.keys(sample.data[0]) : [];
    var dCol = cols.find(function (c) { return c.indexOf('date') !== -1; }) || 'block_date';
    var tCol = cols.find(function (c) { return c.indexOf('type') !== -1; });
    var rCol = cols.find(function (c) { return c.indexOf('reason') !== -1 || c.indexOf('note') !== -1; });
    var p = {}; p[dCol] = iso; if (tCol) p[tCol] = 'Full Day'; if (rCol) p[rCol] = reason;
    await window.supabaseClient.from('blocked_slots').insert([p]);
  }

  function injectOwnerBar() {
    if (window.location.pathname.indexOf('admin') === -1 || document.getElementById('soloOwnerBar')) return;
    var bar = document.createElement('div');
    bar.id = 'soloOwnerBar';
    bar.style.cssText = 'background:#1F130C;border-bottom:2px solid #C5A059;padding:8px 10px;display:flex;gap:7px;justify-content:center;align-items:center;flex-wrap:wrap;position:sticky;top:0;z-index:9995;';
    bar.innerHTML =
      '<button type="button" id="openWalkinBtn" style="background:#10B981;color:#022C22;border:none;padding:8px 12px;border-radius:10px;font-weight:900;font-size:12px;cursor:pointer;">⚡ + Walk-In</button>' +
      '<button type="button" id="openBakiBtn" style="background:#C5A059;color:#1A110B;border:none;padding:8px 12px;border-radius:10px;font-weight:900;font-size:12px;cursor:pointer;">📒 બાકી (<span id="bakiCountBadge">0</span>)</button>' +
      '<button type="button" id="quickOffBtn" style="background:#7F1D1D;color:#FEE2E2;border:1px solid #EF4444;padding:8px 12px;border-radius:10px;font-weight:800;font-size:12px;cursor:pointer;">🚫 આજ બંધ</button>' +
      '<a href="index.html?tv=1" target="_blank" style="background:#2B1B12;color:#FDE68A;border:1.5px solid #C5A059;padding:7px 12px;border-radius:10px;font-weight:900;font-size:12px;text-decoration:none;">📺 LIVE TV</a>';
    document.body.insertBefore(bar, document.body.firstChild);
    updateBakiBadge();

    document.getElementById('openWalkinBtn').onclick = openWalkinModal;
    document.getElementById('openBakiBtn').onclick = openBakiModal;
    document.getElementById('quickOffBtn').onclick = async function () {
      var iso = getISO(0);
      if (!confirm('Aaj (' + iso + ') studio Full Day Block karna hai?')) return;
      await markDateClosedDB(iso, 'Owner Off');
      alert('✅ Aaj ki date (' + iso + ') Full Day Block ho gayi!');
    };
  }

  function updateBakiBadge() {
    var b = document.getElementById('bakiCountBadge');
    var list = loadBaki().filter(function (x) { return (Number(x.total) - Number(x.paid)) > 0; });
    if (b) b.textContent = String(list.length);
  }

  async function checkDateAvailability(iso, selDurMins) {
    var p = iso.split('-');
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var dayName = dayNames[dt.getDay()];
    var closedReason = loadOffs()[iso] || '';
    var busyIntervals = [];

    var weeklyOff = await getLatestWeeklyOffFromDB();
    if (weeklyOff && dayName.toLowerCase() === weeklyOff.toLowerCase()) {
      closedReason = weeklyOff + ' Weekly Holiday';
    }

    if (window.supabaseClient) {
      var blRes = await window.supabaseClient.from('blocked_slots').select('*');
      (blRes.data || []).forEach(function (b) {
        var bd = String(b.block_date || b.date || b.slot_date || '').slice(0, 10);
        if (bd !== iso) return;
        var tp = String(b.type || b.block_type || '').toLowerCase();
        var s1 = toMins(b.start_time || b.start || b.from_time), e1 = toMins(b.end_time || b.end || b.to_time);
        if (tp.indexOf('full') !== -1 || (s1 < 0 && e1 < 0)) closedReason = b.reason || 'Studio Off';
        else if (s1 >= 0 && e1 > s1) busyIntervals.push([s1, e1]);
      });

      var apRes = await window.supabaseClient.from('appointments').select('*');
      (apRes.data || []).forEach(function (a) {
        var st = String(a.status || '').toLowerCase();
        if (st === 'cancelled' || st === 'completed') return;
        var ad = String(a.date || a.appointment_date || a.booking_date || '').slice(0, 10);
        if (ad !== iso) return;
        var m = toMins(a.start_time || a.time || a.slot_time);
        if (m < 0) return;
        var endM = toMins(a.end_time);
        var dur = (endM > m) ? (endM - m) : getSvcDurMins({ name: a.service_name, duration: a.duration });
        busyIntervals.push([m, m + dur]);
      });
    }

    var isToday = iso === getISO(0);
    var now = new Date();
    var nowMins = now.getHours() * 60 + now.getMinutes();
    var reqDur = Math.max(5, Number(selDurMins) || 10);

    var candidates = [];
    for (var tm = 7 * 60; tm <= 20 * 60; tm += 15) {
      candidates.push(tm);
    }
    if (isToday) candidates.push(nowMins);
    busyIntervals.forEach(function (rng) {
      candidates.push(rng[1]);
    });

    candidates.sort(function (a, b) { return a - b; });
    var seen = {};
    var freeSlots = [];

    candidates.forEach(function (m) {
      if (m < 7 * 60 || m > 20 * 60) return;
      if (isToday && m < nowMins) return;
      if (seen[m]) return;
      var slotEnd = m + reqDur;
      for (var i = 0; i < busyIntervals.length; i++) {
        if (intervalsOverlap(m, slotEnd, busyIntervals[i][0], busyIntervals[i][1])) return;
      }
      seen[m] = true;
      freeSlots.push(minsTo12h(m));
    });

    return { closedReason: closedReason, freeSlots: freeSlots };
  }

  async function insertAppointmentSafe(info) {
    if (!window.supabaseClient) return { error: { message: 'Database not connected' } };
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

    return await window.supabaseClient.from('appointments').insert([row]);
  }

  async function openWalkinModal() {
    var old = document.getElementById('walkinFastModal');
    if (old) old.remove();

    var svcs = [];
    if (window.supabaseClient) {
      var r = await window.supabaseClient.from('services').select('*');
      svcs = (r.data || []).filter(function (s) { return s.is_active !== false; });
    }

    var modal = document.createElement('div');
    modal.id = 'walkinFastModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:12px;';
    modal.innerHTML =
      '<div style="background:#1F130C;border:2px solid #10B981;border-radius:16px;padding:18px;width:100%;max-width:390px;color:#F7F3EB;font-family:sans-serif;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<strong style="color:#34D399;font-size:16px;">⚡ 1-Tap Walk-In Entry</strong>' +
          '<button type="button" onclick="document.getElementById(\'walkinFastModal\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:5px 10px;border-radius:8px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<input id="wkName" placeholder="Customer Name (e.g. Walk-in Guest)" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:8px;box-sizing:border-box;" />' +
        '<input id="wkPhone" type="tel" maxlength="10" placeholder="Mobile Number (Optional)" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:8px;box-sizing:border-box;" />' +
        '<select id="wkSvc" style="width:100%;padding:10px;border-radius:8px;border:1px solid #C5A059;background:#2B1B12;color:#FFF;margin-bottom:8px;box-sizing:border-box;">' +
          svcs.map(function (s, i) { return '<option value="' + i + '">' + s.name + ' - ₹' + s.price + ' (' + getSvcDurMins(s) + 'm)</option>'; }).join('') +
        '</select>' +
        '<div style="font-size:12px;color:#E8CFA0;margin-bottom:4px;">📅 Date Chunein:</div>' +
        '<input id="wkDate" type="date" value="' + getISO(0) + '" style="width:100%;padding:9px;border-radius:8px;border:1px solid #8C6D3F;background:#2B1B12;color:#FFF;margin-bottom:8px;box-sizing:border-box;" />' +
        '<div id="wkSlotBox">Checking slots...</div>' +
        '<button type="button" id="wkSaveBtn" style="width:100%;background:#10B981;color:#022C22;border:none;padding:12px;border-radius:10px;font-weight:900;font-size:15px;cursor:pointer;">✅ ADD WALK-IN NOW</button>' +
      '</div>';
    document.body.appendChild(modal);

    async function refreshWalkinSlots() {
      var iso = document.getElementById('wkDate').value || getISO(0);
      var s = svcs[Number(document.getElementById('wkSvc').value || 0)];
      var box = document.getElementById('wkSlotBox');
      var btn = document.getElementById('wkSaveBtn');
      box.innerHTML = '<div style="font-size:12px;color:#E8CFA0;padding:8px 0;">Checking slots...</div>';
      var avail = await checkDateAvailability(iso, getSvcDurMins(s));
      if (avail.closedReason) {
        box.innerHTML = '<div style="background:#7F1D1D;border:1.5px solid #EF4444;color:#FEE2E2;padding:10px;border-radius:10px;font-weight:900;font-size:13px;text-align:center;margin-bottom:10px;">🚫 આ તારીખે સ્ટુડિયો બંધ છે (' + avail.closedReason + ')</div>';
        btn.disabled = true; btn.style.background = '#4B5563'; btn.style.color = '#9CA3AF';
      } else if (!avail.freeSlots.length) {
        box.innerHTML = '<div style="background:#7F1D1D;color:#FEE2E2;padding:10px;border-radius:10px;font-weight:800;font-size:13px;text-align:center;margin-bottom:10px;">આ સર્વિસ માટે કોઈ ખાલી સ્લોટ નથી</div>';
        btn.disabled = true; btn.style.background = '#4B5563'; btn.style.color = '#9CA3AF';
      } else {
        box.innerHTML = '<div style="font-size:12px;color:#A7F3D0;margin-bottom:4px;">🕒 Free Slots (' + avail.freeSlots.length + ' Khali):</div>' +
          '<select id="wkSlot" style="width:100%;padding:10px;border-radius:8px;border:1px solid #10B981;background:#064E3B;color:#FFF;font-weight:800;margin-bottom:10px;box-sizing:border-box;">' +
            avail.freeSlots.map(function (sl) { return '<option value="' + sl + '">✅ ' + sl + '</option>'; }).join('') +
          '</select>';
        btn.disabled = false; btn.style.background = '#10B981'; btn.style.color = '#022C22';
      }
    }

    document.getElementById('wkDate').onchange = refreshWalkinSlots;
    document.getElementById('wkSvc').onchange = refreshWalkinSlots;
    await refreshWalkinSlots();

    document.getElementById('wkSaveBtn').onclick = async function () {
      var slEl = document.getElementById('wkSlot');
      if (this.disabled || !slEl) return;
      var nm = (document.getElementById('wkName').value || '').trim() || 'Walk-in Guest';
      var ph = cleanPhone(document.getElementById('wkPhone').value);
      var s = svcs[Number(document.getElementById('wkSvc').value || 0)];
      var isoDate = document.getElementById('wkDate').value || getISO(0);
      var sl = slEl.value;
      if (!s || !sl) return;
      this.textContent = 'Saving...';

      var m = sl.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
      var hh = parseInt(m[1], 10), mm = m[2], ap = m[3].toUpperCase();
      if (ap === 'PM' && hh < 12) hh += 12;
      if (ap === 'AM' && hh === 12) hh = 0;
      var pureTime24 = String(hh).padStart(2, '0') + ':' + mm + ':00';
      var endMins = hh * 60 + parseInt(mm, 10) + getSvcDurMins(s);
      var endTime24 = String(Math.floor(endMins / 60) % 24).padStart(2, '0') + ':' + String(endMins % 60).padStart(2, '0') + ':00';

      var ins = await insertAppointmentSafe({
        name: nm,
        phone: ph || '0000000000',
        serviceId: s.id,
        serviceName: s.name,
        price: Number(s.price) || 0,
        isoDate: isoDate,
        slotStr: sl,
        pureTime24: pureTime24,
        endTime24: endTime24
      });

      if (ins.error) {
        alert('Walk-In Save Error: ' + ins.error.message);
        this.textContent = '✅ ADD WALK-IN NOW';
        return;
      }

      modal.remove();
      if (ph) openSmartWA(ph, 'Namaste ' + nm + ', GENT & CO mein aapka Walk-In slot (' + s.name + ' • ' + isoDate + ' • ' + sl + ') confirm ho gaya hai. Dhanyawad!');
      document.querySelectorAll('button').forEach(function (b) {
        if ((b.textContent || '').toUpperCase().indexOf('REFRESH LIVE DATA') !== -1) b.click();
      });
    };
  }

  function openBakiModal() {
    var old = document.getElementById('bakiListModal');
    if (old) old.remove();
    var list = loadBaki();
    var totalDue = list.reduce(function (sum, b) { return sum + Math.max(0, Number(b.total) - Number(b.paid)); }, 0);

    var modal = document.createElement('div');
    modal.id = 'bakiListModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:12px;';

    var rowsHTML = !list.length
      ? '<div style="text-align:center;color:#A89582;padding:14px;">કોઈ બાકી હિસાબ નથી (Zero Udhaar)</div>'
      : list.map(function (b, idx) {
          var due = Math.max(0, Number(b.total) - Number(b.paid));
          var itemsList = Array.isArray(b.items) ? b.items : [{ svc: b.service, amt: b.total, dt: b.date }];
          var breakdown = itemsList.map(function (it) { return '• ' + it.svc + ': ₹' + it.amt + (it.dt ? ' (' + it.dt + ')' : ''); }).join('<br>');
          return '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:12px;padding:10px;margin-bottom:8px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
              '<div><strong>' + b.name + '</strong>' + (b.phone ? ' <span style="font-size:11px;color:#D6C7B2;">• 📞 ' + b.phone + '</span>' : '') + '</div>' +
              '<span style="background:#7F1D1D;color:#FEE2E2;padding:2px 8px;border-radius:6px;font-weight:900;font-size:12px;">Baki: ₹' + due + '</span>' +
            '</div>' +
            '<div style="font-size:12px;color:#FDE68A;margin:5px 0;line-height:1.45;background:#1A110B;padding:6px 8px;border-radius:8px;">' + breakdown + '</div>' +
            '<div style="font-size:12px;color:#A7F3D0;margin-bottom:6px;">Kul Total: ₹' + b.total + ' • Jama: ₹' + b.paid + '</div>' +
            '<div style="display:flex;gap:6px;">' +
              '<button type="button" class="bakiPartBtn" data-i="' + idx + '" style="flex:1;background:#C5A059;color:#1A110B;border:none;padding:7px;border-radius:8px;font-weight:900;font-size:12px;cursor:pointer;">+ ₹ Jama (Part Pay)</button>' +
              '<button type="button" class="bakiFullBtn" data-i="' + idx + '" style="background:#10B981;color:#022C22;border:none;padding:7px 10px;border-radius:8px;font-weight:900;font-size:12px;cursor:pointer;">✓ Clear</button>' +
              (b.phone ? '<button type="button" class="bakiWABtn" data-i="' + idx + '" style="background:#14532D;color:#DCFCE7;border:1px solid #22C55E;padding:7px 10px;border-radius:8px;font-weight:800;font-size:12px;cursor:pointer;">💬 WA</button>' : '') +
            '</div>' +
          '</div>';
        }).join('');

    
    modal.innerHTML =
      '<div style="background:#1F130C;border:2px solid #C5A059;border-radius:16px;padding:16px;width:100%;max-width:420px;max-height:88vh;overflow-y:auto;color:#F7F3EB;font-family:sans-serif;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
          '<div><strong style="color:#C5A059;font-size:16px;">📒 બાકી / Udhaar Khata</strong><div style="font-size:12px;color:#FCA5A5;font-weight:800;">Kul Baki: ₹' + totalDue + '</div></div>' +
          '<button type="button" onclick="document.getElementById(\'bakiListModal\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:5px 10px;border-radius:8px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div style="background:#140C07;border:1px solid #5C4535;border-radius:12px;padding:10px;margin-bottom:12px;">' +
          '<div style="font-size:12px;font-weight:900;color:#34D399;margin-bottom:6px;">+ નવી બાકી એન્ટ્રી</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">' +
            '<input id="bkNewName" placeholder="Customer Name *" style="padding:8px;border-radius:7px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;font-size:12px;" />' +
            '<input id="bkNewPhone" type="tel" maxlength="10" placeholder="WhatsApp No." style="padding:8px;border-radius:7px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;font-size:12px;" />' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1.2fr 0.9fr 0.9fr;gap:6px;margin-bottom:8px;">' +
            '<input id="bkNewSvc" placeholder="Kaam (e.g. Haircut)" style="padding:8px;border-radius:7px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;font-size:12px;" />' +
            '<input id="bkNewTotal" type="number" placeholder="Total ₹ *" style="padding:8px;border-radius:7px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;font-size:12px;" />' +
            '<input id="bkNewPaid" type="number" placeholder="Jama ₹" style="padding:8px;border-radius:7px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;font-size:12px;" />' +
          '</div>' +
          '<button type="button" id="bkAddBtn" style="width:100%;background:#C5A059;color:#1A110B;border:none;padding:8px;border-radius:8px;font-weight:900;font-size:13px;cursor:pointer;">💾 SAVE BAKI ENTRY</button>' +
        '</div>' +
        rowsHTML +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById('bkAddBtn').onclick = function () {
      var nm = (document.getElementById('bkNewName').value || '').trim();
      var ph = cleanPhone(document.getElementById('bkNewPhone').value);
      var sv = (document.getElementById('bkNewSvc').value || '').trim() || 'Salon Service';
      var tot = Number(document.getElementById('bkNewTotal').value) || 0;
      var pd = Number(document.getElementById('bkNewPaid').value) || 0;
      if (!nm || tot <= 0) { alert('Customer ka naam aur Total ₹ likhein!'); return; }

      var arr = loadBaki();
      var existing = arr.find(function (x) { return (ph && x.phone === ph) || (x.name.toLowerCase() === nm.toLowerCase()); });

      if (existing) {
        if (!Array.isArray(existing.items)) existing.items = [{ svc: existing.service, amt: existing.total, dt: existing.date }];
        existing.items.push({ svc: sv, amt: tot, dt: getISO(0) });
        existing.total = Number(existing.total) + tot;
        existing.paid = Number(existing.paid) + pd;
        if (ph) existing.phone = ph;
        if (existing.paid >= existing.total) arr = arr.filter(function (x) { return x !== existing; });
      } else if (tot > pd) {
        arr.unshift({ id: Date.now(), name: nm, phone: ph, service: sv, items: [{ svc: sv, amt: tot, dt: getISO(0) }], total: tot, paid: pd, date: getISO(0) });
      }

      saveBaki(arr); updateBakiBadge(); openBakiModal();
    };

    modal.querySelectorAll('.bakiPartBtn').forEach(function (btn) {
      btn.onclick = function () {
        var arr = loadBaki(), item = arr[Number(btn.getAttribute('data-i'))];
        var due = Math.max(0, Number(item.total) - Number(item.paid));
        var addStr = prompt(item.name + ' ka Baki ₹' + due + ' hai.\nAbhi kitna ₹ Jama (Part Payment) hua?', '');
        if (addStr === null) return;
        item.paid = Number(item.paid) + Math.max(0, Number(addStr) || 0);
        if (item.paid >= Number(item.total)) arr.splice(Number(btn.getAttribute('data-i')), 1);
        saveBaki(arr); updateBakiBadge(); openBakiModal();
      };
    });

    modal.querySelectorAll('.bakiFullBtn').forEach(function (btn) {
      btn.onclick = function () {
        var arr = loadBaki(); arr.splice(Number(btn.getAttribute('data-i')), 1);
        saveBaki(arr); updateBakiBadge(); openBakiModal();
      };
    });

    modal.querySelectorAll('.bakiWABtn').forEach(function (btn) {
      btn.onclick = function () {
        var b = loadBaki()[Number(btn.getAttribute('data-i'))];
        var due = Math.max(0, Number(b.total) - Number(b.paid));
        var itemsList = Array.isArray(b.items) ? b.items : [{ svc: b.service, amt: b.total }];
        var details = itemsList.map(function (it) { return '• ' + it.svc + ': ₹' + it.amt; }).join('\n');
        openSmartWA(b.phone, 'Namaste ' + b.name + ', GENT & CO ka hisab reminder:\n' + details + '\n• Kul Total: ₹' + b.total + '\n• Jama: ₹' + b.paid + '\n• Baki Balance: ₹' + due + '\nKripya jald clear karein. Dhanyawad!');
      };
    });
  }

  setInterval(injectOwnerBar, 500);
})();
