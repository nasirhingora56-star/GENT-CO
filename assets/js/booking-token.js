(function () {
  var svcs = [], selIds = [], selTime = '', lock = false;

  async function creds() {
    if (window._gCreds) return window._gCreds;
    var u = window.SUPABASE_URL || (typeof supabaseUrl !== 'undefined' ? supabaseUrl : '') || localStorage.getItem('gent_sb_url') || '';
    var k = window.SUPABASE_ANON_KEY || (typeof supabaseKey !== 'undefined' ? supabaseKey : '') || localStorage.getItem('gent_sb_key') || '';
    if (!u || !k) {
      try {
        var r = await fetch('assets/js/config.js');
        var t = await r.text();
        var um = t.match(/https:\/\/[a-z0-9]+\.supabase\.co/i);
        var km = t.match(/eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/);
        if (um && km) { u = um[0]; k = km[0]; }
      } catch (e) {}
    }
    if (u && k) {
      localStorage.setItem('gent_sb_url', u);
      localStorage.setItem('gent_sb_key', k);
      window._gCreds = { u: u, k: k };
      return window._gCreds;
    }
    return null;
  }

  async function api(path, method, body) {
    var c = await creds();
    if (!c) return [];
    var opt = {
      method: method || 'GET',
      headers: { apikey: c.k, Authorization: 'Bearer ' + c.k, 'Content-Type': 'application/json', Prefer: 'return=representation' }
    };
    if (body) opt.body = JSON.stringify(body);
    var r = await fetch(c.u + '/rest/v1/' + path, opt);
    return r.json();
  }

  function t12(t) {
    var p = String(t || '').split(':'), h = parseInt(p[0], 10);
    return isNaN(h) ? (t || '') : ((h % 12 || 12) + ':' + (p[1] || '00') + ' ' + (h >= 12 ? 'PM' : 'AM'));
  }

  function r12(t) {
    var p = String(t || '').split(':'), tot = (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0) - 10;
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
    var r = await api('services?select=*&order=created_at.asc');
    svcs = (Array.isArray(r) ? r : []).filter(function (x) { return x.is_active !== false; });
    return svcs;
  }

  function lockScroll() { document.body.style.overflow = 'hidden'; }
  function unlockScroll() { document.body.style.overflow = ''; }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('a, button');
    if (!el) return;
    var tx = (el.textContent || '').trim().toUpperCase();
    if (tx === 'RESERVE YOUR CHAIR') {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      window.scrollTo(0, 0);
      selIds = []; selTime = ''; openBook(false);
    } else if (tx === 'EXPLORE MENU') {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      window.scrollTo(0, 0);
      selIds = []; selTime = ''; openMenu();
    }
  }, true);

  function addHeroBtn() {
    creds();
    if (document.getElementById('heroMyBookingBtn')) return;
    var all = document.querySelectorAll('a, button');
    for (var i = 0; i < all.length; i++) {
      if ((all[i].textContent || '').trim().toUpperCase() === 'EXPLORE MENU') {
        var b = document.createElement('button');
        b.type = 'button'; b.id = 'heroMyBookingBtn'; b.textContent = 'MY BOOKING';
        b.style.cssText = 'border:1.5px solid #C5A059;color:#E8CFA0;background:rgba(197,160,89,0.14);padding:14px 22px;border-radius:10px;font-size:12px;font-weight:700;letter-spacing:1.2px;cursor:pointer;';
        b.onclick = openMy;
        all[i].parentElement.style.flexWrap = 'wrap';
        all[i].parentElement.appendChild(b);
        break;
      }
    }
  }

  function modal(html) {
    var o = document.getElementById('gMod'); if (o) o.remove();
    lockScroll();
    var m = document.createElement('div'); m.id = 'gMod';
    m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(12,8,5,0.88);display:flex;align-items:center;justify-content:center;padding:12px;';
    m.innerHTML = html;
    m.onclick = function (e) { if (e.target === m) closeMod(); };
    document.body.appendChild(m);
  }

  window.closeMod = function () {
    selIds = []; selTime = ''; unlockScroll();
    var m = document.getElementById('gMod'); if (m) m.remove();
  };

  async function openMenu() {
    selIds = [];
    var list = await loadSvcs();
    modal('<div style="width:100%;max-width:460px;background:#1F130C;border:1.5px solid #C5A059;border-radius:16px;padding:18px;color:#F7F3EB;max-height:85vh;display:flex;flex-direction:column;">' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:10px;"><strong style="color:#C5A059;font-size:19px;">Curated Menu</strong><button onclick="closeMod()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:4px 10px;border-radius:6px;">✕</button></div>' +
      '<div id="mList" style="overflow-y:auto;flex:1;"></div>' +
      '<button id="mNext" style="margin-top:10px;background:#C5A059;color:#1A110B;border:none;padding:12px;border-radius:10px;font-weight:800;">BOOK SELECTED SERVICES →</button></div>');
    function draw() {
      document.getElementById('mList').innerHTML = list.map(function (s) {
        var on = selIds.indexOf(String(s.id)) !== -1;
        return '<div onclick="tMenu(\'' + s.id + '\')" style="cursor:pointer;padding:10px;margin-bottom:6px;border-radius:8px;background:' + (on ? 'rgba(197,160,89,0.22)' : '#2B1B12') + ';border:1px solid ' + (on ? '#C5A059' : '#4A3728') + ';display:flex;justify-content:space-between;"><span><strong>' + (on ? '✓ ' : '') + s.name + '</strong><br><small style="color:#B8A99A;">' + (s.duration_minutes || 30) + ' mins</small></span><strong style="color:#C5A059;">₹' + s.price + '</strong></div>';
      }).join('');
    }
    window.tMenu = function (id) { var k = String(id), ix = selIds.indexOf(k); ix === -1 ? selIds.push(k) : selIds.splice(ix, 1); draw(); };
    document.getElementById('mNext').onclick = function () { openBook(true); };
    draw();
  }

  async function openBook(keep) {
    if (!keep) { selIds = []; selTime = ''; }
    var list = await loadSvcs();
    var sn = localStorage.getItem('gent_cust_name') || '', sp = localStorage.getItem('gent_cust_phone') || '';
    modal('<div style="width:100%;max-width:480px;background:#FAF7F2;border:2px solid #C5A059;border-radius:16px;overflow:hidden;max-height:90vh;display:flex;flex-direction:column;">' +
      '<div style="background:#1F130C;padding:14px 18px;display:flex;justify-content:space-between;"><strong style="color:#C5A059;font-size:18px;">Reserve Your Chair</strong><button onclick="closeMod()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:4px 10px;border-radius:6px;">✕</button></div>' +
      '<div style="padding:14px;overflow-y:auto;flex:1;color:#1A110B;">' +
        '<div style="font-size:11px;font-weight:800;margin-bottom:6px;">1. SELECT UNLIMITED SERVICES</div><div id="bC" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;"></div>' +
        '<div id="bT" style="background:#1F130C;color:#C5A059;padding:8px 12px;border-radius:8px;font-size:13px;font-weight:700;margin-bottom:10px;">Total: ₹0</div>' +
        '<div style="font-size:11px;font-weight:800;margin-bottom:6px;">2. DATE & SLOT</div><input type="date" id="bD" min="' + today() + '" value="' + today() + '" style="width:100%;padding:9px;border-radius:8px;border:1px solid #C5A059;margin-bottom:8px;" />' +
        '<div id="bS" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px;max-height:120px;overflow-y:auto;"></div>' +
        '<div style="font-size:11px;font-weight:800;margin-bottom:6px;">3. DETAILS</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;"><input id="bN" value="' + sn + '" placeholder="Name" style="padding:9px;border-radius:8px;border:1px solid #C5A059;" /><input id="bP" type="tel" maxlength="10" value="' + sp + '" placeholder="10-digit Mobile" style="padding:9px;border-radius:8px;border:1px solid #C5A059;" /></div>' +
        '<div id="bE" style="color:#B00020;font-size:12px;font-weight:700;margin-bottom:6px;"></div><button id="bGo" style="width:100%;background:#1F130C;color:#C5A059;border:1.5px solid #C5A059;padding:12px;border-radius:10px;font-weight:800;">CONFIRM BOOKING</button>' +
      '</div></div>');

    function chips() {
      var p = 0, d = 0;
      document.getElementById('bC').innerHTML = list.map(function (s) {
        var on = selIds.indexOf(String(s.id)) !== -1;
        if (on) { p += Number(s.price || 0); d += Number(s.duration_minutes || 30); }
        return '<div onclick="tChip(\'' + s.id + '\')" style="cursor:pointer;padding:8px;border-radius:8px;border:1px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#F7F3EB' : '#1A110B') + ';font-size:12px;"><strong>' + (on ? '✓ ' : '+ ') + s.name + '</strong><br><small style="color:#C5A059;">₹' + s.price + ' • ' + (s.duration_minutes || 30) + 'm</small></div>';
      }).join('');
      document.getElementById('bT').textContent = selIds.length + ' Service(s) • ' + d + ' mins • Total: ₹' + p;
    }

    async function slots() {
      var dt = document.getElementById('bD').value || today(), dur = 0;
      selIds.forEach(function (id) { var f = list.find(function (x) { return String(x.id) === id; }); if (f) dur += Number(f.duration_minutes || 30); });
      if (dur <= 0) dur = 30;
      var r = await api('appointments?select=start_time,end_time,status&appointment_date=eq.' + dt);
      var busy = (Array.isArray(r) ? r : []).filter(function (a) { return a.status !== 'cancelled'; }).map(function (a) { return { s: toM(a.start_time), e: toM(a.end_time) }; });
      var nowM = new Date().getHours() * 60 + new Date().getMinutes(), h = '';
      for (var m = 420; m + dur <= 1200; m += 15) {
        if (dt === today() && m <= nowM + 10) continue;
        if (busy.some(function (b) { return m < b.e && m + dur > b.s; })) continue;
        var t24 = to24(m), on = selTime === t24;
        h += '<button type="button" onclick="pSlot(\'' + t24 + '\')" style="padding:7px 2px;border-radius:6px;border:1px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#C5A059' : '#1A110B') + ';font-size:11px;font-weight:700;">' + t12(t24) + '</button>';
      }
      document.getElementById('bS').innerHTML = h || '<div style="grid-column:1/-1;color:#991B1B;font-size:12px;">No free slots.</div>';
    }

    window.tChip = function (id) { var k = String(id), ix = selIds.indexOf(k); ix === -1 ? selIds.push(k) : selIds.splice(ix, 1); chips(); slots(); };
    window.pSlot = function (t) { selTime = t; slots(); };
    document.getElementById('bD').onchange = function () { selTime = ''; slots(); };

    document.getElementById('bGo').onclick = async function () {
      var err = document.getElementById('bE'), nm = document.getElementById('bN').value.trim(), ph = document.getElementById('bP').value.replace(/\D/g, ''), dt = document.getElementById('bD').value;
      if (!selIds.length || !selTime || !nm || ph.length !== 10) { err.textContent = 'कृपया सर्विस, स्लॉट, नाम और 10-डिजिट नंबर भरें।'; return; }
      localStorage.setItem('gent_cust_name', nm); localStorage.setItem('gent_cust_phone', ph);
      var ch = selIds.map(function (id) { return list.find(function (x) { return String(x.id) === id; }); }).filter(Boolean);
      var names = ch.map(function (x) { return x.name; }).join(' + '), price = ch.reduce(function (a, b) { return a + Number(b.price || 0); }, 0), dur = ch.reduce(function (a, b) { return a + Number(b.duration_minutes || 30); }, 0);
      var code = 'GC-' + dt.replace(/-/g, '').slice(2) + '-' + Math.floor(1000 + Math.random() * 9000);
      var ex = await api('customers?select=id&phone=eq.' + ph + '&limit=1'), cid = (Array.isArray(ex) && ex.length) ? ex[0].id : null;
      if (!cid) { var ins = await api('customers', 'POST', [{ full_name: nm, phone: ph }]); if (Array.isArray(ins) && ins.length) cid = ins[0].id; }
      await api('appointments', 'POST', [{ customer_id: cid, customer_name: nm, customer_phone: ph, service_id: ch[0].id, service_name: names, appointment_date: dt, start_time: selTime + ':00', end_time: to24(toM(selTime) + dur) + ':00', service_price: price, duration_minutes: dur, status: 'confirmed', payment_status: 'unpaid', booking_code: code }]);

      var allToday = await api('appointments?select=start_time,status&appointment_date=eq.' + dt);
      var ahead = (Array.isArray(allToday) ? allToday : []).filter(function (x) { return x.status !== 'cancelled' && x.status !== 'completed' && toM(x.start_time) < toM(selTime); }).length;
      var qMsg = ahead === 0 ? 'आपसे पहले कोई नहीं है — सीधा नंबर लगेगा!' : ('आपसे पहले ' + ahead + ' लोगों का नंबर है।');

      var gCal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('GENT & CO (' + names + ')') + '&dates=' + dt.replace(/-/g, '') + 'T' + selTime.replace(':', '') + '00/' + dt.replace(/-/g, '') + 'T' + to24(toM(selTime) + dur).replace(':', '') + '00';
      selIds = [];
      modal('<div style="width:100%;max-width:420px;background:#1F130C;border:1.5px solid #C5A059;border-radius:16px;padding:18px;color:#F7F3EB;">' +
        '<div style="display:flex;justify-content:space-between;margin-bottom:10px;"><strong style="color:#6EE7B7;">● CONFIRMED (' + code + ')</strong><span style="background:#C5A059;color:#1A110B;padding:3px 10px;border-radius:6px;font-weight:800;">' + t12(selTime) + '</span></div>' +
        '<div style="font-size:13px;line-height:1.7;margin-bottom:8px;">Services: <strong>' + names + '</strong><br>Total: <strong>₹' + price + '</strong> • Arrive by: <strong>' + r12(selTime) + '</strong></div>' +
        '<div style="background:rgba(197,160,89,0.15);padding:8px;border-radius:8px;font-size:12px;color:#E8CFA0;margin-bottom:12px;">👥 ' + qMsg + '</div>' +
        '<div style="display:flex;gap:8px;"><a href="' + gCal + '" target="_blank" style="flex:1;text-align:center;background:#C5A059;color:#1A110B;padding:10px;border-radius:8px;font-size:12px;font-weight:800;text-decoration:none;">📅 PHONE ALARM</a><button onclick="closeMod()" style="background:#2B1B12;color:#FFF;border:1px solid #5C4535;padding:10px 14px;border-radius:8px;">DONE</button></div></div>');
      selTime = '';
    };
    chips(); slots();
  }

  async function scrollVipPass() {
    if (lock) return;
    var btns = document.querySelectorAll('button, a'), wa = null;
    for (var i = 0; i < btns.length; i++) { var t = (btns[i].textContent || '').toUpperCase(); if (t.indexOf('WHATSAPP') !== -1 && t.indexOf('CONFIRMATION') !== -1) { wa = btns[i]; break; } }
    if (!wa) return;
    var m = (document.body.innerText || '').match(/GC-\d+-\d+/), code = m ? m[0] : '';
    if (!code || document.getElementById('vipPassBox')) return;
    lock = true;
    try {
      var r = await api('appointments?select=*&booking_code=eq.' + code + '&limit=1'), a = (Array.isArray(r) && r.length) ? r[0] : null;
      var tm = a ? t12(a.start_time) : 'Confirmed', rep = a ? r12(a.start_time) : '', dt = a ? String(a.appointment_date).slice(0, 10) : today(), raw = a ? String(a.start_time).slice(0, 5) : '12:00';
      var gCal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('GENT & CO (' + code + ')') + '&dates=' + dt.replace(/-/g, '') + 'T' + raw.replace(':', '') + '00/' + dt.replace(/-/g, '') + 'T' + raw.replace(':', '') + '30';
      var box = document.createElement('div'); box.id = 'vipPassBox';
      box.style.cssText = 'margin:16px 0;padding:16px;border-radius:14px;background:#1F130C;border:1.5px solid #C5A059;color:#F7F3EB;text-align:left;';
      box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="color:#C5A059;font-size:12px;">VIP RESERVATION PASS</strong><span style="background:#C5A059;color:#1A110B;padding:3px 10px;border-radius:6px;font-weight:800;">' + tm + '</span></div>' +
        '<div style="font-size:12px;color:#E8CFA0;margin-bottom:10px;">🔔 Arrive 10 mins early (' + (rep || tm) + ')</div>' +
        '<div style="display:flex;justify-content:space-between;"><a href="' + gCal + '" target="_blank" style="border:1px solid #C5A059;color:#E8CFA0;padding:6px 10px;border-radius:6px;font-size:11px;text-decoration:none;">📅 Phone Alarm</a><button type="button" onclick="cancelVip(\'' + code + '\')" style="background:transparent;border:1px solid #F87171;color:#FCA5A5;padding:6px 10px;border-radius:6px;font-size:11px;">✕ Cancel</button></div>';
      wa.parentElement.parentElement.insertBefore(box, wa.parentElement);
    } finally { lock = false; }
  }

  window.cancelVip = async function (code) {
    if (!confirm('Booking cancel karein?')) return;
    await api('appointments?booking_code=eq.' + code, 'PATCH', { status: 'cancelled' });
    window.location.reload();
  };

  function openMy() {
    var sp = localStorage.getItem('gent_cust_phone') || '';
    modal('<div style="width:100%;max-width:420px;background:#1F130C;border:1.5px solid #C5A059;border-radius:16px;padding:18px;color:#F7F3EB;">' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:10px;"><strong style="color:#C5A059;">My Bookings</strong><button onclick="closeMod()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:3px 9px;border-radius:6px;">✕</button></div>' +
      '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="myPh" type="tel" maxlength="10" value="' + sp + '" placeholder="10-digit Mobile" style="flex:1;padding:9px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /><button id="myGo" style="background:#C5A059;color:#1A110B;border:none;padding:9px 14px;border-radius:8px;font-weight:800;">FIND</button></div>' +
      '<div id="myRes"></div></div>');
    document.getElementById('myGo').onclick = runMy;
    if (sp.length === 10) runMy();
  }

  async function runMy() {
    var ph = document.getElementById('myPh').value.replace(/\D/g, ''), box = document.getElementById('myRes');
    if (ph.length !== 10) { box.innerHTML = '<small style="color:#FCA5A5;">10-digit number daalein</small>'; return; }
    localStorage.setItem('gent_cust_phone', ph);
    box.innerHTML = '<small style="color:#E8CFA0;">Loading...</small>';
    var r = await api('appointments?select=*&customer_phone=eq.' + ph + '&order=created_at.desc');
    var act = (Array.isArray(r) ? r : []).filter(function (a) { return a.status !== 'cancelled' && a.status !== 'completed'; });
    box.innerHTML = act.length ? act.map(function (a) {
      return '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:8px;padding:10px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;"><div style="font-size:12px;"><strong style="color:#C5A059;">' + (a.service_name || 'Grooming') + '</strong><br>' + String(a.appointment_date).slice(0, 10) + ' • ' + t12(a.start_time) + '</div><button onclick="delMy(\'' + a.id + '\')" style="background:#991B1B;color:#FFF;border:none;padding:6px 10px;border-radius:6px;font-size:11px;">Cancel</button></div>';
    }).join('') : '<small style="color:#B8A99A;">Koi active booking nahi hai.</small>';
  }

  window.delMy = async function (id) {
    if (!confirm('Booking cancel karein?')) return;
    await api('appointments?id=eq.' + id, 'PATCH', { status: 'cancelled' });
    runMy();
  };

  setInterval(function () { addHeroBtn(); scrollVipPass(); }, 800);
})();
  
