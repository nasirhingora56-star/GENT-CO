(function () {
  var svcs = [], selIds = [], selTime = '';

  function db() {
    return window.supabaseClient || null;
  }

  async function loadSvcs() {
    if (svcs.length) return svcs;
    var c = db();
    if (!c) return [];
    var r = await c.from('services').select('*').order('created_at', { ascending: true });
    svcs = (r.data || []).filter(function (x) { return x.is_active !== false; });
    return svcs;
  }

  function rep12(t) {
    var m = OakUtils.timeToMinutes(t) - 10;
    if (m < 0) m += 1440;
    return OakUtils.formatTime12(OakUtils.minutesToTime(m));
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
    if (document.getElementById('heroMyBookingBtn')) return;
    var all = document.querySelectorAll('a, button');
    for (var i = 0; i < all.length; i++) {
      if ((all[i].textContent || '').trim().toUpperCase() === 'EXPLORE MENU') {
        var b = document.createElement('button');
        b.type = 'button'; b.id = 'heroMyBookingBtn'; b.textContent = 'MY BOOKING';
        b.style.cssText = 'border:1.5px solid #C5A059;color:#E8CFA0;background:rgba(197,160,89,0.14);padding:16px 26px;border-radius:10px;font-size:13px;font-weight:700;letter-spacing:1.2px;cursor:pointer;';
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
    m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(12,8,5,0.9);display:flex;align-items:center;justify-content:center;padding:16px;';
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
    modal('<div style="width:96%;max-width:680px;background:#1F130C;border:2px solid #C5A059;border-radius:20px;padding:24px;color:#F7F3EB;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.65);">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #4A3728;padding-bottom:14px;margin-bottom:14px;"><strong style="font-family:Georgia,serif;color:#C5A059;font-size:22px;">Curated Menu • સર્વિસ મેનુ</strong><button onclick="closeMod()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:7px 14px;border-radius:8px;font-size:15px;cursor:pointer;">✕</button></div>' +
      '<div id="mList" style="overflow-y:auto;flex:1;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;padding-right:4px;"></div>' +
      '<button id="mNext" style="margin-top:16px;background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;border:none;padding:16px;border-radius:12px;font-size:14px;font-weight:800;letter-spacing:0.8px;cursor:pointer;">BOOK SELECTED • પસંદ કરેલ બુક કરો →</button></div>');
    function draw() {
      document.getElementById('mList').innerHTML = list.map(function (s) {
        var on = selIds.indexOf(String(s.id)) !== -1;
        return '<div onclick="tMenu(\'' + s.id + '\')" style="cursor:pointer;padding:15px 16px;border-radius:12px;background:' + (on ? 'rgba(197,160,89,0.22)' : '#2B1B12') + ';border:1.5px solid ' + (on ? '#C5A059' : '#4A3728') + ';display:flex;justify-content:space-between;align-items:center;"><span><strong style="font-size:16px;">' + (on ? '✓ ' : '') + s.name + '</strong><br><small style="color:#B8A99A;font-size:13px;">' + (s.duration_minutes || 30) + ' mins</small></span><strong style="color:#C5A059;font-size:18px;">₹' + s.price + '</strong></div>';
      }).join('');
    }
    window.tMenu = function (id) { var k = String(id), ix = selIds.indexOf(k); ix === -1 ? selIds.push(k) : selIds.splice(ix, 1); draw(); };
    document.getElementById('mNext').onclick = function () { openBook(true); };
    draw();
  }

  async function openBook(keep) {
    if (!keep) { selIds = []; selTime = ''; }
    var list = await loadSvcs();
    var today = OakUtils.getISTTodayString();
    var sn = localStorage.getItem('gent_cust_name') || '', sp = localStorage.getItem('gent_cust_phone') || '';
    modal('<div style="width:96%;max-width:700px;background:#FAF7F2;border:2px solid #C5A059;border-radius:20px;overflow:hidden;max-height:92vh;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.65);">' +
      '<div style="background:#1F130C;padding:18px 24px;display:flex;justify-content:space-between;align-items:center;"><strong style="font-family:Georgia,serif;color:#C5A059;font-size:21px;">Reserve Your Chair • સીટ બુક કરો</strong><button onclick="closeMod()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:7px 14px;border-radius:8px;font-size:15px;cursor:pointer;">✕</button></div>' +
      '<div style="padding:20px 24px;overflow-y:auto;flex:1;color:#1A110B;">' +
        '<div style="font-size:12px;font-weight:800;letter-spacing:0.8px;color:#5C4535;margin-bottom:8px;">1. SELECT SERVICES • સર્વિસ પસંદ કરો</div><div id="bC" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:12px;"></div>' +
        '<div id="bT" style="background:#1F130C;color:#C5A059;padding:12px 16px;border-radius:10px;font-size:14px;font-weight:700;margin-bottom:16px;">Total: ₹0</div>' +
        '<div style="font-size:12px;font-weight:800;letter-spacing:0.8px;color:#5C4535;margin-bottom:8px;">2. DATE & SLOT • તારીખ અને સમય</div><input type="date" id="bD" min="' + today + '" value="' + today + '" style="width:100%;padding:12px 14px;font-size:15px;border-radius:10px;border:1.5px solid #C5A059;margin-bottom:12px;" />' +
        '<div id="bS" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px;max-height:165px;overflow-y:auto;"></div>' +
        '<div style="font-size:12px;font-weight:800;letter-spacing:0.8px;color:#5C4535;margin-bottom:8px;">3. DETAILS • તમારી વિગત (પેમેન્ટ સ્ટુડિયો પર)</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;"><input id="bN" value="' + sn + '" placeholder="Name / તમારું નામ" style="padding:12px 14px;font-size:15px;border-radius:10px;border:1.5px solid #C5A059;" /><input id="bP" type="tel" maxlength="10" value="' + sp + '" placeholder="10-digit Mobile / મોબાઇલ" style="padding:12px 14px;font-size:15px;border-radius:10px;border:1.5px solid #C5A059;" /></div>' +
        '<div id="bE" style="color:#B00020;font-size:13px;font-weight:700;margin-bottom:8px;"></div><button id="bGo" style="width:100%;background:#1F130C;color:#C5A059;border:2px solid #C5A059;padding:16px;border-radius:12px;font-size:15px;font-weight:800;letter-spacing:0.8px;cursor:pointer;">CONFIRM BOOKING • બુકિંગ કન્ફર્મ કરો</button>' +
      '</div></div>');

    function chips() {
      var p = 0, d = 0;
      document.getElementById('bC').innerHTML = list.map(function (s) {
        var on = selIds.indexOf(String(s.id)) !== -1;
        if (on) { p += Number(s.price || 0); d += Number(s.duration_minutes || 30); }
        return '<div onclick="tChip(\'' + s.id + '\')" style="cursor:pointer;padding:12px 14px;border-radius:10px;border:1.5px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#F7F3EB' : '#1A110B') + ';font-size:14px;"><strong>' + (on ? '✓ ' : '+ ') + s.name + '</strong><br><small style="color:#C5A059;font-size:13px;font-weight:700;">₹' + s.price + ' • ' + (s.duration_minutes || 30) + 'm</small></div>';
      }).join('');
      document.getElementById('bT').textContent = selIds.length + ' Service(s) • ' + d + ' mins • Total / કુલ: ₹' + p;
    }

    async function slots() {
      var dt = document.getElementById('bD').value || today, dur = 0;
      selIds.forEach(function (id) { var f = list.find(function (x) { return String(x.id) === id; }); if (f) dur += Number(f.duration_minutes || 30); });
      if (dur <= 0) dur = 30;
      var r = await db().from('appointments').select('start_time,end_time,status').eq('appointment_date', dt);
      var busy = (r.data || []).filter(function (a) { return a.status !== 'cancelled'; }).map(function (a) { return { s: OakUtils.timeToMinutes(a.start_time), e: OakUtils.timeToMinutes(a.end_time) }; });
      var nowM = OakUtils.getISTCurrentMinutes(), h = '';
      for (var m = 420; m + dur <= 1200; m += 15) {
        if (dt === today && m <= nowM + 10) continue;
        if (busy.some(function (b) { return m < b.e && m + dur > b.s; })) continue;
        var t24 = OakUtils.minutesToTime(m).slice(0, 5), on = selTime === t24;
        h += '<button type="button" onclick="pSlot(\'' + t24 + '\')" style="padding:10px 4px;border-radius:8px;border:1.5px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#C5A059' : '#1A110B') + ';font-size:13px;font-weight:700;cursor:pointer;">' + OakUtils.formatTime12(t24) + '</button>';
      }
      document.getElementById('bS').innerHTML = h || '<div style="grid-column:1/-1;color:#991B1B;font-size:13px;">No available slots • કોઈ સ્લોટ ખાલી નથી.</div>';
    }

    window.tChip = function (id) { var k = String(id), ix = selIds.indexOf(k); ix === -1 ? selIds.push(k) : selIds.splice(ix, 1); chips(); slots(); };
    window.pSlot = function (t) { selTime = t; slots(); };
    document.getElementById('bD').onchange = function () { selTime = ''; slots(); };

    document.getElementById('bGo').onclick = async function () {
      var err = document.getElementById('bE'), nm = document.getElementById('bN').value.trim(), ph = document.getElementById('bP').value.replace(/\D/g, ''), dt = document.getElementById('bD').value;
      if (!selIds.length || !selTime || !nm || ph.length !== 10) { err.textContent = 'Please select service, slot, name & 10-digit mobile. • કૃપા કરીને બધી વિગત ભરો.'; return; }
      localStorage.setItem('gent_cust_name', nm); localStorage.setItem('gent_cust_phone', ph);
      var ch = selIds.map(function (id) { return list.find(function (x) { return String(x.id) === id; }); }).filter(Boolean);
      var names = ch.map(function (x) { return x.name; }).join(' + '), price = ch.reduce(function (a, b) { return a + Number(b.price || 0); }, 0), dur = ch.reduce(function (a, b) { return a + Number(b.duration_minutes || 30); }, 0);
      var code = 'GC-' + dt.replace(/-/g, '').slice(2) + '-' + Math.floor(1000 + Math.random() * 9000);
      var c = db();
      var ex = await c.from('customers').select('id').eq('phone', ph).limit(1), cid = (ex.data && ex.data.length) ? ex.data[0].id : null;
      if (!cid) {
        var ins = await c.from('customers').insert([{ full_name: nm, phone: ph }]).select('id').single();
        if (ins.error) ins = await c.from('customers').insert([{ name: nm, phone: ph }]).select('id').single();
        if (ins.data) cid = ins.data.id;
      }
      var end24 = OakUtils.minutesToTime(OakUtils.timeToMinutes(selTime) + dur);
      var res = await c.from('appointments').insert([{ customer_id: cid, customer_name: nm, customer_phone: ph, service_id: ch[0].id, service_name: names, appointment_date: dt, start_time: selTime + ':00', end_time: end24, service_price: price, duration_minutes: dur, status: 'confirmed', payment_status: 'unpaid', booking_code: code }]);
      if (res.error) { err.textContent = res.error.message; return; }

      var allToday = await c.from('appointments').select('start_time,status').eq('appointment_date', dt);
      var ahead = (allToday.data || []).filter(function (x) { return x.status !== 'cancelled' && x.status !== 'completed' && OakUtils.timeToMinutes(x.start_time) < OakUtils.timeToMinutes(selTime); }).length;
      var qMsg = ahead === 0
        ? 'You are next in line — zero wait! • તમારી આગળ કોઈ નથી — સીધો નંબર લાગશે!'
        : (ahead + (ahead === 1 ? ' guest is ahead of you.' : ' guests are ahead of you.') + ' • તમારી આગળ ' + ahead + ' ગ્રાહકોનો નંબર છે.');

      var gCal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('GENT & CO (' + names + ')') + '&dates=' + dt.replace(/-/g, '') + 'T' + selTime.replace(':', '') + '00/' + dt.replace(/-/g, '') + 'T' + end24.slice(0, 5).replace(':', '') + '00';
      selIds = [];
      modal('<div style="width:96%;max-width:580px;background:#1F130C;border:2px solid #C5A059;border-radius:20px;padding:24px;color:#F7F3EB;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><strong style="color:#6EE7B7;font-size:15px;">● CONFIRMED (' + code + ')</strong><span style="background:#C5A059;color:#1A110B;padding:5px 14px;border-radius:8px;font-size:16px;font-weight:800;">' + OakUtils.formatTime12(selTime) + '</span></div>' +
        '<div style="font-size:15px;line-height:1.8;margin-bottom:12px;">Services: <strong>' + names + '</strong><br>Total: <strong>₹' + price + '</strong> • Arrive by / પહોંચવાનો સમય: <strong>' + rep12(selTime) + '</strong></div>' +
        '<div style="background:rgba(197,160,89,0.16);padding:12px 14px;border-radius:10px;font-size:14px;line-height:1.5;color:#E8CFA0;margin-bottom:16px;">👥 ' + qMsg + '</div>' +
        '<div style="display:flex;gap:10px;"><a href="' + gCal + '" target="_blank" style="flex:1;text-align:center;background:#C5A059;color:#1A110B;padding:14px;border-radius:10px;font-size:13px;font-weight:800;text-decoration:none;">📅 PHONE ALARM • એલાર્મ સેટ કરો</a><button onclick="closeMod()" style="background:#2B1B12;color:#FFF;border:1px solid #5C4535;padding:14px 20px;border-radius:10px;font-size:14px;cursor:pointer;">DONE</button></div></div>');
      selTime = '';
    };
    chips(); slots();
  }

  function openMy() {
    var sp = localStorage.getItem('gent_cust_phone') || '';
    modal('<div style="width:96%;max-width:560px;background:#1F130C;border:2px solid #C5A059;border-radius:20px;padding:24px;color:#F7F3EB;max-height:88vh;overflow-y:auto;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><strong style="font-family:Georgia,serif;color:#C5A059;font-size:21px;">My Bookings • મારું બુકિંગ</strong><button onclick="closeMod()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:6px 12px;border-radius:8px;font-size:15px;cursor:pointer;">✕</button></div>' +
      '<div style="display:flex;gap:8px;margin-bottom:14px;"><input id="myPh" type="tel" maxlength="10" value="' + sp + '" placeholder="10-digit Mobile / મોબાઇલ નંબર" style="flex:1;padding:12px 14px;font-size:15px;border-radius:10px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /><button id="myGo" style="background:#C5A059;color:#1A110B;border:none;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:800;cursor:pointer;">FIND</button></div>' +
      '<div id="myRes"></div></div>');
    document.getElementById('myGo').onclick = runMy;
    if (sp.length === 10) runMy();
  }

  async function runMy() {
    var ph = document.getElementById('myPh').value.replace(/\D/g, ''), box = document.getElementById('myRes');
    if (ph.length !== 10) { box.innerHTML = '<small style="color:#FCA5A5;font-size:13px;">Enter 10-digit mobile • 10-અંકનો મોબાઇલ નંબર નાખો.</small>'; return; }
    localStorage.setItem('gent_cust_phone', ph);
    var r = await db().from('appointments').select('*').eq('customer_phone', ph).order('created_at', { ascending: false });
    var act = (r.data || []).filter(function (a) { return a.status !== 'cancelled' && a.status !== 'completed'; });
    box.innerHTML = act.length ? act.map(function (a) {
      return '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:10px;padding:14px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;"><div style="font-size:14px;"><strong style="color:#C5A059;font-size:16px;">' + (a.service_name || 'Grooming') + '</strong><br>' + String(a.appointment_date).slice(0, 10) + ' • ' + OakUtils.formatTime12(a.start_time) + '</div><button onclick="delMy(\'' + a.id + '\')" style="background:#991B1B;color:#FFF;border:none;padding:8px 14px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;">Cancel</button></div>';
    }).join('') : '<small style="color:#B8A99A;font-size:14px;">No active bookings found • કોઈ એક્ટિવ બુકિંગ નથી.</small>';
  }

  window.delMy = async function (id) {
    if (!confirm('Cancel this booking? • શું તમે આ બુકિંગ કેન્સલ કરવા માંગો છો?')) return;
    await db().from('appointments').update({ status: 'cancelled' }).eq('id', id);
    runMy();
  };

  setInterval(addHeroBtn, 800);
})();
      
