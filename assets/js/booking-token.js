(function () {
  var svcs = [];
  var selIds = [];
  var selTime = '';
  var passLock = false;

  function db() {
    if (window.supabaseClient) return window.supabaseClient;
    if (typeof sb !== 'undefined') return sb;
    if (window.supabase && window.SUPABASE_URL) {
      window.supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      return window.supabaseClient;
    }
    return null;
  }

  function t12(t) {
    var p = String(t || '').split(':');
    var h = parseInt(p[0], 10);
    if (isNaN(h)) return t || '';
    return (h % 12 || 12) + ':' + (p[1] || '00') + ' ' + (h >= 12 ? 'PM' : 'AM');
  }

  function r12(t) {
    var p = String(t || '').split(':');
    var tot = (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0) - 10;
    if (tot < 0) tot += 1440;
    var h = Math.floor(tot / 60) % 24;
    return (h % 12 || 12) + ':' + String(tot % 60).padStart(2, '0') + ' ' + (h >= 12 ? 'PM' : 'AM');
  }

  function toM(t) {
    var p = String(t || '0:0').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }

  function to24(m) {
    return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }

  function today() {
    return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  }

  async function loadSvcs() {
    if (svcs.length) return svcs;
    var c = db();
    if (!c) return [];
    var r = await c.from('services').select('*').order('created_at', { ascending: true });
    svcs = (r.data || []).filter(function (x) { return x.is_active !== false; });
    return svcs;
  }

  // CAPTURE-PHASE CLICK INTERCEPTOR SO PAGE NEVER SCROLLS ON HERO BUTTONS
  if (!window._gentHeroIntercepted) {
    window._gentHeroIntercepted = true;
    document.addEventListener('click', function (e) {
      var el = e.target.closest('a, button');
      if (!el) return;
      var tx = (el.textContent || '').trim().toUpperCase();
      if (tx === 'RESERVE YOUR CHAIR') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        selIds = [];
        selTime = '';
        openBookModal(false);
      } else if (tx === 'EXPLORE MENU') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        selIds = [];
        selTime = '';
        openMenuModal();
      }
    }, true);
  }

  function initHero() {
    try {
      var all = document.querySelectorAll('a, button');
      var exBtn = null;
      for (var i = 0; i < all.length; i++) {
        if ((all[i].textContent || '').trim().toUpperCase() === 'EXPLORE MENU') {
          exBtn = all[i];
          break;
        }
      }
      if (exBtn && exBtn.parentElement && !document.getElementById('heroMyBookingBtn')) {
        var b = document.createElement('button');
        b.type = 'button';
        b.id = 'heroMyBookingBtn';
        b.className = exBtn.className;
        b.textContent = 'MY BOOKING';
        b.style.cssText = 'border:1.5px solid #C5A059;color:#E8CFA0;background:rgba(197,160,89,0.14);padding:14px 22px;border-radius:10px;font-size:12px;font-weight:700;letter-spacing:1.2px;cursor:pointer;';
        b.onclick = openMyModal;
        exBtn.parentElement.style.flexWrap = 'wrap';
        exBtn.parentElement.appendChild(b);
      }
    } catch (e) {}
  }

  function makeModal(inner) {
    var old = document.getElementById('gModal');
    if (old) old.remove();
    var m = document.createElement('div');
    m.id = 'gModal';
    m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(12,8,5,0.88);display:flex;align-items:center;justify-content:center;padding:12px;';
    m.innerHTML = inner;
    m.onclick = function (e) { if (e.target === m) { selIds = []; selTime = ''; m.remove(); } };
    document.body.appendChild(m);
    return m;
  }

  window.closeGentModalClean = function () {
    selIds = [];
    selTime = '';
    var m = document.getElementById('gModal');
    if (m) m.remove();
  };

  async function openMenuModal() {
    selIds = [];
    var list = await loadSvcs();
    makeModal(
      '<div style="width:100%;max-width:480px;background:#1F130C;border:1.5px solid #C5A059;border-radius:16px;padding:18px;color:#F7F3EB;max-height:86vh;display:flex;flex-direction:column;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #4A3728;padding-bottom:10px;margin-bottom:10px;">' +
          '<strong style="font-family:Georgia,serif;font-size:20px;color:#C5A059;">Curated Menu</strong>' +
          '<button type="button" onclick="closeGentModalClean()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:4px 10px;border-radius:6px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div id="mMenuItems" style="overflow-y:auto;flex:1;"></div>' +
        '<button type="button" id="mGoBook" style="margin-top:12px;background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;border:none;padding:12px;border-radius:10px;font-weight:800;cursor:pointer;">BOOK SELECTED SERVICES →</button>' +
      '</div>'
    );
    function draw() {
      document.getElementById('mMenuItems').innerHTML = list.map(function (s) {
        var on = selIds.indexOf(String(s.id)) !== -1;
        return '<div onclick="togSvc(\'' + s.id + '\')" style="cursor:pointer;padding:10px 12px;margin-bottom:7px;border-radius:10px;background:' + (on ? 'rgba(197,160,89,0.22)' : '#2B1B12') + ';border:1px solid ' + (on ? '#C5A059' : '#4A3728') + ';display:flex;justify-content:space-between;">' +
          '<span><strong>' + (on ? '✓ ' : '') + s.name + '</strong><br><small style="color:#B8A99A;">' + (s.duration_minutes || 30) + ' mins</small></span>' +
          '<strong style="color:#C5A059;">₹' + s.price + '</strong></div>';
      }).join('');
    }
    window.togSvc = function (id) {
      var k = String(id), ix = selIds.indexOf(k);
      if (ix === -1) selIds.push(k); else selIds.splice(ix, 1);
      draw();
    };
    document.getElementById('mGoBook').onclick = function () { openBookModal(true); };
    draw();
  }

  async function openBookModal(keepSelected) {
    if (!keepSelected) { selIds = []; selTime = ''; }
    var list = await loadSvcs();
    var sName = localStorage.getItem('gent_cust_name') || '';
    var sPhone = localStorage.getItem('gent_cust_phone') || '';
    makeModal(
      '<div style="width:100%;max-width:500px;background:#FAF7F2;border:2px solid #C5A059;border-radius:16px;overflow:hidden;max-height:90vh;display:flex;flex-direction:column;">' +
        '<div style="background:#1F130C;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;">' +
          '<strong style="font-family:Georgia,serif;font-size:19px;color:#C5A059;">Reserve Your Chair</strong>' +
          '<button type="button" onclick="closeGentModalClean()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:4px 10px;border-radius:6px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div style="padding:14px 16px;overflow-y:auto;flex:1;color:#1A110B;">' +
          '<div style="font-size:11px;font-weight:800;color:#5C4535;margin-bottom:6px;">1. SELECT UNLIMITED SERVICES</div>' +
          '<div id="bChips" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;"></div>' +
          '<div id="bTot" style="background:#1F130C;color:#C5A059;padding:8px 12px;border-radius:8px;font-size:13px;font-weight:700;margin-bottom:10px;">Total: ₹0</div>' +
          '<div style="font-size:11px;font-weight:800;color:#5C4535;margin-bottom:6px;">2. DATE & SLOT</div>' +
          '<input type="date" id="bDate" min="' + today() + '" value="' + today() + '" style="width:100%;padding:9px;border-radius:8px;border:1px solid #C5A059;margin-bottom:8px;" />' +
          '<div id="bSlots" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px;max-height:130px;overflow-y:auto;"></div>' +
          '<div style="font-size:11px;font-weight:800;color:#5C4535;margin-bottom:6px;">3. DETAILS (PAY AT STUDIO)</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;">' +
            '<input id="bName" value="' + sName + '" placeholder="Your Name" style="padding:9px;border-radius:8px;border:1px solid #C5A059;" />' +
            '<input id="bPhone" type="tel" maxlength="10" value="' + sPhone + '" placeholder="10-digit Mobile" style="padding:9px;border-radius:8px;border:1px solid #C5A059;" />' +
          '</div>' +
          '<div id="bErr" style="color:#B00020;font-size:12px;font-weight:700;margin-bottom:6px;"></div>' +
          '<button type="button" id="bDoneBtn" style="width:100%;background:#1F130C;color:#C5A059;border:1.5px solid #C5A059;padding:12px;border-radius:10px;font-weight:800;cursor:pointer;">CONFIRM BOOKING</button>' +
        '</div>' +
      '</div>'
    );

    function drawChips() {
      var p = 0, d = 0;
      document.getElementById('bChips').innerHTML = list.map(function (s) {
        var on = selIds.indexOf(String(s.id)) !== -1;
        if (on) { p += Number(s.price || 0); d += Number(s.duration_minutes || 30); }
        return '<div onclick="togChip(\'' + s.id + '\')" style="cursor:pointer;padding:8px;border-radius:8px;border:1px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#F7F3EB' : '#1A110B') + ';font-size:12px;">' +
          '<strong>' + (on ? '✓ ' : '+ ') + s.name + '</strong><br><small style="color:#C5A059;">₹' + s.price + ' • ' + (s.duration_minutes || 30) + 'm</small></div>';
      }).join('');
      document.getElementById('bTot').textContent = selIds.length + ' Service(s) • ' + d + ' mins • Total: ₹' + p;
    }

    async function drawSlots() {
      var dt = document.getElementById('bDate').value || today();
      var dur = 0;
      selIds.forEach(function (id) {
        var f = list.find(function (x) { return String(x.id) === id; });
        if (f) dur += Number(f.duration_minutes || 30);
      });
      if (dur <= 0) dur = 30;
      var c = db(), busy = [];
      if (c) {
        var r = await c.from('appointments').select('start_time,end_time,status').eq('appointment_date', dt);
        (r.data || []).forEach(function (a) { if (a.status !== 'cancelled') busy.push({ s: toM(a.start_time), e: toM(a.end_time) }); });
      }
      var nowM = new Date().getHours() * 60 + new Date().getMinutes();
      var html = '';
      for (var m = 420; m + dur <= 1200; m += 15) {
        if (dt === today() && m <= nowM + 10) continue;
        var bad = busy.some(function (b) { return m < b.e && m + dur > b.s; });
        if (bad) continue;
        var t24 = to24(m), on = selTime === t24;
        html += '<button type="button" onclick="pickT(\'' + t24 + '\')" style="padding:7px 2px;border-radius:6px;border:1px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#C5A059' : '#1A110B') + ';font-size:11px;font-weight:700;cursor:pointer;">' + t12(t24) + '</button>';
      }
      document.getElementById('bSlots').innerHTML = html || '<div style="grid-column:1/-1;color:#991B1B;font-size:12px;">No slots free for selected time.</div>';
    }

    window.togChip = function (id) {
      var k = String(id), ix = selIds.indexOf(k);
      if (ix === -1) selIds.push(k); else selIds.splice(ix, 1);
      drawChips(); drawSlots();
    };
    window.pickT = function (t) { selTime = t; drawSlots(); };
    document.getElementById('bDate').onchange = function () { selTime = ''; drawSlots(); };

    document.getElementById('bDoneBtn').onclick = async function () {
      var err = document.getElementById('bErr');
      var nm = document.getElementById('bName').value.trim();
      var ph = document.getElementById('bPhone').value.replace(/\D/g, '');
      var dt = document.getElementById('bDate').value;
      if (!selIds.length) { err.textContent = 'कम से कम 1 सर्विस चुनें'; return; }
      if (!selTime) { err.textContent = 'टाइम स्लॉट चुनें'; return; }
      if (!nm || ph.length !== 10) { err.textContent = 'नाम और 10-डिजिट नंबर डालें'; return; }

      localStorage.setItem('gent_cust_name', nm);
      localStorage.setItem('gent_cust_phone', ph);
      var chosen = selIds.map(function (id) { return list.find(function (x) { return String(x.id) === id; }); }).filter(Boolean);
      var names = chosen.map(function (x) { return x.name; }).join(' + ');
      var price = chosen.reduce(function (a, b) { return a + Number(b.price || 0); }, 0);
      var dur = chosen.reduce(function (a, b) { return a + Number(b.duration_minutes || 30); }, 0);
      var code = 'GC-' + dt.replace(/-/g, '').slice(2) + '-' + Math.floor(1000 + Math.random() * 9000);

      var c = db(), cid = null;
      var ex = await c.from('customers').select('id').eq('phone', ph).limit(1);
      if (ex.data && ex.data.length) cid = ex.data[0].id;
      else {
        var ins = await c.from('customers').insert([{ full_name: nm, phone: ph }]).select('id').single();
        if (ins.error) ins = await c.from('customers').insert([{ name: nm, phone: ph }]).select('id').single();
        if (ins.data) cid = ins.data.id;
      }

      var res = await c.from('appointments').insert([{
        customer_id: cid, customer_name: nm, customer_phone: ph,
        service_id: chosen[0].id, service_name: names,
        appointment_date: dt, start_time: selTime + ':00', end_time: to24(toM(selTime) + dur) + ':00',
        service_price: price, duration_minutes: dur, status: 'confirmed', payment_status: 'unpaid', booking_code: code
      }]);
      if (res.error) { err.textContent = res.error.message; return; }

      var gCal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('GENT & CO (' + names + ')') + '&dates=' + dt.replace(/-/g, '') + 'T' + selTime.replace(':', '') + '00/' + dt.replace(/-/g, '') + 'T' + to24(toM(selTime) + dur).replace(':', '') + '00';
      selIds = [];
      makeModal(
        '<div style="width:100%;max-width:440px;background:#1F130C;border:1.5px solid #C5A059;border-radius:16px;padding:18px;color:#F7F3EB;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
            '<strong style="color:#6EE7B7;font-size:13px;">● CONFIRMED (' + code + ')</strong>' +
            '<span style="background:#C5A059;color:#1A110B;padding:4px 12px;border-radius:8px;font-weight:800;">' + t12(selTime) + '</span>' +
          '</div>' +
          '<div style="font-size:13px;line-height:1.7;margin-bottom:12px;">Services: <strong>' + names + '</strong><br>Date: ' + dt + ' • Total: <strong>₹' + price + '</strong><br>Arrive by: <strong>' + r12(selTime) + '</strong></div>' +
          '<div style="display:flex;gap:8px;">' +
            '<a href="' + gCal + '" target="_blank" style="flex:1;text-align:center;background:#C5A059;color:#1A110B;padding:10px;border-radius:8px;font-size:12px;font-weight:800;text-decoration:none;">📅 PHONE ALARM</a>' +
            '<button type="button" onclick="closeGentModalClean()" style="background:#2B1B12;color:#FFF;border:1px solid #5C4535;padding:10px 14px;border-radius:8px;font-size:12px;cursor:pointer;">DONE</button>' +
          '</div>' +
        '</div>'
      );
      selTime = '';
    };
    drawChips(); drawSlots();
  }

  async function attachScrollConfirmPass() {
    if (passLock) return;
    try {
      var btns = document.querySelectorAll('button, a');
      var waBtn = null;
      for (var i = 0; i < btns.length; i++) {
        var tx = (btns[i].textContent || '').toUpperCase();
        if (tx.indexOf('WHATSAPP') !== -1 && tx.indexOf('CONFIRMATION') !== -1) { waBtn = btns[i]; break; }
      }
      if (!waBtn) return;
      var m = (document.body.innerText || '').match(/GC-\d+-\d+/);
      var code = m ? m[0] : 'GC-LIVE';
      var ex = document.getElementById('liveTokenConfirmBox');
      if (ex && ex.dataset.code === code) return;

      passLock = true;
      if (ex) ex.remove();
      var c = db(), slot12 = '', rep12 = '', dtStr = '', rawT = '12:00:00';
      if (c) {
        var r = await c.from('appointments').select('*').eq('booking_code', code).limit(1);
        if (r.data && r.data.length) {
          var a = r.data[0];
          dtStr = String(a.appointment_date || '').slice(0, 10);
          rawT = a.start_time || '12:00:00';
          slot12 = t12(rawT);
          rep12 = r12(rawT);
        }
      }
      if (!slot12) slot12 = 'CONFIRMED';
      var gCal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('GENT & CO (' + code + ')') + '&dates=' + dtStr.replace(/-/g, '') + 'T' + rawT.slice(0, 5).replace(':', '') + '00/' + dtStr.replace(/-/g, '') + 'T' + to24(toM(rawT) + 30).replace(':', '') + '00';
      var box = document.createElement('div');
      box.id = 'liveTokenConfirmBox';
      box.dataset.code = code;
      box.style.cssText = 'margin:16px 0;padding:16px;border-radius:14px;background:#1F130C;border:1.5px solid #C5A059;color:#F7F3EB;text-align:left;';
      box.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
          '<strong style="color:#C5A059;font-size:12px;letter-spacing:1.5px;">VIP RESERVATION PASS</strong>' +
          '<span style="background:#C5A059;color:#1A110B;padding:4px 12px;border-radius:8px;font-weight:800;">' + slot12 + '</span>' +
        '</div>' +
        '<div style="font-size:12px;color:#E8CFA0;margin-bottom:10px;">🔔 Arrive 10 mins early (' + (rep12 || slot12) + ')</div>' +
        '<div style="display:flex;justify-content:space-between;gap:8px;">' +
          '<a href="' + gCal + '" target="_blank" style="background:rgba(197,160,89,0.2);border:1px solid #C5A059;color:#E8CFA0;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;">📅 Phone Alarm</a>' +
          '<button type="button" onclick="canByCode(\'' + code + '\')" style="background:transparent;border:1px solid #F87171;color:#FCA5A5;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">✕ Cancel</button>' +
        '</div>';
      if (waBtn.parentElement && waBtn.parentElement.parentElement) {
        waBtn.parentElement.parentElement.insertBefore(box, waBtn.parentElement);
      }
    } catch (e) {} finally { passLock = false; }
  }

  window.canByCode = async function (code) {
    if (!confirm('Booking cancel karein?')) return;
    await db().from('appointments').update({ status: 'cancelled' }).eq('booking_code', code);
    window.location.reload();
  };

  function openMyModal() {
    var sp = localStorage.getItem('gent_cust_phone') || '';
    makeModal(
      '<div style="width:100%;max-width:440px;background:#1F130C;border:1.5px solid #C5A059;border-radius:16px;padding:18px;color:#F7F3EB;max-height:85vh;overflow-y:auto;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
          '<strong style="font-family:Georgia,serif;font-size:19px;color:#C5A059;">My Bookings</strong>' +
          '<button type="button" onclick="closeGentModalClean()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:4px 10px;border-radius:6px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div style="display:flex;gap:6px;margin-bottom:12px;">' +
          '<input id="myPh" type="tel" maxlength="10" value="' + sp + '" placeholder="10-digit Mobile" style="flex:1;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" />' +
          '<button type="button" id="myGo" style="background:#C5A059;color:#1A110B;border:none;padding:10px 14px;border-radius:8px;font-weight:800;cursor:pointer;">FIND</button>' +
        '</div>' +
        '<div id="myRes"></div>' +
      '</div>'
    );
    document.getElementById('myGo').onclick = runMyLookup;
    if (sp.length === 10) runMyLookup();
  }

  async function runMyLookup() {
    var ph = do
