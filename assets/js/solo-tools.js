(function () {
  var activePage = 'dashboard';
  var cachedServices = [];

  function initSoloUI() {
    var ovTab = document.getElementById('tab-overview');
    if (!ovTab) return;

    // 1. Add Page Buttons in Dark Brown Studio Command Bar
    var btns = document.querySelectorAll('button');
    var dashBtn = null;
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].textContent.indexOf('Dashboard Overview') !== -1) {
        dashBtn = btns[i];
        break;
      }
    }

    if (dashBtn && dashBtn.parentElement && !document.getElementById('cmdWalkinBtn')) {
      var grid = dashBtn.parentElement;
      var cls = dashBtn.className.replace('active', '').trim();

      var orig = grid.querySelectorAll('button');
      for (var j = 0; j < orig.length; j++) {
        orig[j].addEventListener('click', function () {
          activePage = 'dashboard';
          switchSoloView('dashboard', this);
        });
      }

      var wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.id = 'cmdWalkinBtn';
      wBtn.className = cls;
      wBtn.textContent = '⚡ Quick Walk-In';
      wBtn.onclick = function () {
        dashBtn.click();
        activePage = 'walkin';
        switchSoloView('walkin', wBtn);
      };
      grid.appendChild(wBtn);

      var bBtn = document.createElement('button');
      bBtn.type = 'button';
      bBtn.id = 'cmdBakiBtn';
      bBtn.className = cls;
      bBtn.textContent = '📒 Udhaar • ₹0';
      bBtn.onclick = function () {
        dashBtn.click();
        activePage = 'baki';
        switchSoloView('baki', bBtn);
      };
      grid.appendChild(bBtn);

      var tvBtn = document.createElement('button');
      tvBtn.type = 'button';
      tvBtn.id = 'cmdTvBtn';
      tvBtn.className = cls;
      tvBtn.style.borderColor = '#10B981';
      tvBtn.style.color = '#6EE7B7';
      tvBtn.textContent = '📺 Live TV Display';
      tvBtn.onclick = function () { window.open('token.html', '_blank'); };
      grid.appendChild(tvBtn);
    }

    // 2. Build Sections if not yet created
    if (!document.getElementById('soloQuickWalkinCard')) {
      var wCard = document.createElement('div');
      wCard.id = 'soloQuickWalkinCard';
      wCard.className = 'card';
      wCard.style.borderTop = '3px solid #C5A059';
      wCard.innerHTML =
        '<h3>⚡ Quick Walk-In Entry</h3>' +
        '<div class="grid-form">' +
          '<div class="fg"><label>Client Name</label><input type="text" id="wkName" placeholder="Walk-in Guest" /></div>' +
          '<div class="fg"><label>Mobile</label><input type="tel" id="wkPhone" maxlength="10" placeholder="9876543210" /></div>' +
          '<div class="fg"><label>Service</label><select id="wkService"></select></div>' +
          '<div class="fg"><label>Time</label><input type="time" id="wkTime" value="21:00" /></div>' +
          '<button type="button" id="wkSaveBtn" class="btn">+ ADD & BLOCK SLOT</button>' +
        '</div>' +
        '<div id="wkStatusMsg" style="margin-top:8px;font-size:13px;font-weight:700;"></div>';
      ovTab.appendChild(wCard);

      var bCard = document.createElement('div');
      bCard.id = 'soloBakiLedgerCard';
      bCard.className = 'card';
      bCard.style.borderTop = '3px solid #B00020';
      bCard.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<h3 style="margin:0;">📒 Smart Udhaar Khata / उधार समरी</h3>' +
          '<span id="totalBakiBadge" style="background:#FEE2E2;color:#991B1B;padding:6px 12px;border-radius:8px;font-weight:800;">Total Baki: ₹0</span>' +
        '</div>' +
        '<div class="grid-form" style="margin-bottom:12px;">' +
          '<div class="fg"><label>Customer Name</label><input type="text" id="bkName" placeholder="कस्टमर का नाम" /></div>' +
          '<div class="fg"><label>Mobile</label><input type="tel" id="bkPhone" maxlength="10" placeholder="9876543210" /></div>' +
          '<div class="fg"><label>Service / Note</label><input type="text" id="bkNote" placeholder="Haircut + Beard" /></div>' +
          '<div class="fg"><label>Baki Amount (₹)</label><input type="number" id="bkAmount" placeholder="120" /></div>' +
          '<button type="button" id="bkAddBtn" class="btn" style="background:#991B1B;">+ ADD BAKI ENTRY</button>' +
        '</div>' +
        '<div id="bkStatusMsg" style="margin-bottom:8px;font-size:13px;font-weight:700;"></div>' +
        '<div id="bakiTableWrap"></div>';
      ovTab.appendChild(bCard);

      var wlCard = document.createElement('div');
      wlCard.id = 'soloWaitlistCard';
      wlCard.className = 'card';
      wlCard.innerHTML = '<h3>🔔 Priority Waitlist</h3><div id="waitlistTableWrap"></div>';
      ovTab.appendChild(wlCard);

      bindSoloEvents();
    }

    syncSoloData();
    switchSoloView(activePage, null);
  }

  function switchSoloView(page, btn) {
    var ovTab = document.getElementById('tab-overview');
    if (!ovTab) return;

    if (btn && btn.parentElement) {
      var all = btn.parentElement.querySelectorAll('button');
      for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
      btn.classList.add('active');
    }

    var kids = ovTab.children;
    for (var c = 0; c < kids.length; c++) {
      var id = kids[c].id;
      if (id === 'soloQuickWalkinCard' || id === 'soloWaitlistCard') {
        kids[c].style.display = (page === 'walkin') ? '' : 'none';
      } else if (id === 'soloBakiLedgerCard') {
        kids[c].style.display = (page === 'baki') ? '' : 'none';
      } else {
        kids[c].style.display = (page === 'dashboard') ? '' : 'none';
      }
    }
  }

  function calcEndTime(startTime, durMins) {
    var parts = String(startTime || '20:00').split(':');
    var total = (parseInt(parts[0], 10) || 20) * 60 + (parseInt(parts[1], 10) || 0) + (durMins || 30);
    var hh = String(Math.floor(total / 60) % 24).padStart(2, '0');
    var mm = String(total % 60).padStart(2, '0');
    return hh + ':' + mm + ':00';
  }

  async function resolveCustomerId(name, phone) {
    if (phone && phone !== '0000000000') {
      var ex = await sb.from('customers').select('id').eq('phone', phone).limit(1);
      if (ex.data && ex.data.length) return ex.data[0].id;
    }
    var ins = await sb.from('customers').insert([{ full_name: name, phone: phone }]).select('id').single();
    if (ins.error) {
      ins = await sb.from('customers').insert([{ name: name, phone: phone }]).select('id').single();
    }
    if (ins.data && ins.data.id) return ins.data.id;

    var anyCust = await sb.from('customers').select('id').limit(1);
    if (anyCust.data && anyCust.data.length) return anyCust.data[0].id;
    return null;
  }

  function bindSoloEvents() {
    document.getElementById('wkSaveBtn').onclick = async function () {
      var st = document.getElementById('wkStatusMsg');
      var name = document.getElementById('wkName').value.trim() || 'Walk-in Guest';
      var phone = document.getElementById('wkPhone').value.trim() || '0000000000';
      var svcId = document.getElementById('wkService').value;
      var svc = cachedServices.find(function (s) { return String(s.id) === String(svcId); });
      var price = svc ? Number(svc.price) : 0;
      var dur = svc ? Number(svc.duration_minutes || 30) : 30;
      var tm = document.getElementById('wkTime').value || '21:00';

      st.style.color = '#6B5B4E';
      st.textContent = 'Saving...';

      var cid = await resolveCustomerId(name, phone);
      var res = await sb.from('appointments').insert([{
        customer_id: cid,
        customer_name: name,
        customer_phone: phone,
        service_id: svc ? svc.id : null,
        service_name: svc ? svc.name : 'Walk-In',
        appointment_date: todayIST(),
        start_time: tm + ':00',
        end_time: calcEndTime(tm, dur),
        service_price: price,
        duration_minutes: dur,
        status: 'confirmed',
        payment_status: 'paid',
        booking_code: 'WK-' + Math.floor(1000 + Math.random() * 9000)
      }]);

      if (res.error) {
        st.style.color = '#B00020';
        st.textContent = 'Error: ' + res.error.message;
        return;
      }
      st.style.color = '#065F46';
      st.textContent = '✓ ' + name + ' added!';
      document.getElementById('wkName').value = '';
      document.getElementById('wkPhone').value = '';
      if (typeof loadData === 'function') loadData();
    };

    document.getElementById('bkAddBtn').onclick = async function () {
      var st = document.getElementById('bkStatusMsg');
      var name = document.getElementById('bkName').value.trim();
      var phone = document.getElementById('bkPhone').value.trim() || '0000000000';
      var note = document.getElementById('bkNote').value.trim() || 'Grooming Udhaar';
      var amt = Number(document.getElementById('bkAmount').value || 0);
      if (!name || amt <= 0) {
        st.style.color = '#B00020';
        st.textContent = 'कृपया नाम और बकाया रकम (₹) डालें।';
        return;
      }

      st.style.color = '#6B5B4E';
      st.textContent = 'Saving...';

      var cid = await resolveCustomerId(name, phone);
      var sid = cachedServices.length ? cachedServices[0].id : null;

      var res = await sb.from('appointments').insert([{
        customer_id: cid,
        customer_name: name,
        customer_phone: phone,
        service_id: sid,
        service_name: note,
        notes: '[BAKI] ' + note,
        appointment_date: todayIST(),
        start_time: '20:00:00',
        end_time: '20:15:00',
        service_price: amt,
        duration_minutes: 15,
        status: 'completed',
        payment_status: 'unpaid',
        booking_code: 'BK-' + Math.floor(1000 + Math.random() * 9000)
      }]);

      if (res.error) {
        st.style.color = '#B00020';
        st.textContent = 'Error: ' + res.error.message;
        return;
      }
      st.style.color = '#065F46';
      st.textContent = '✓ ' + name + ' का ₹' + amt + ' बकाया जुड़ गया!';
      document.getElementById('bkName').value = '';
      document.getElementById('bkPhone').value = '';
      document.getElementById('bkNote').value = '';
      document.getElementById('bkAmount').value = '';
      if (typeof loadData === 'function') loadData();
      syncSoloData();
    };
  }

  async function syncSoloData() {
    if (typeof sb === 'undefined') return;

    if (!cachedServices.length) {
      var sRes = await sb.from('services').select('*').order('created_at', { ascending: true });
      if (sRes.data && sRes.data.length) cachedServices = sRes.data;
    }

    var wkSel = document.getElementById('wkService');
    if (wkSel && cachedServices.length && wkSel.options.length !== cachedServices.length) {
      wkSel.innerHTML = cachedServices.map(function (s) {
        return '<option value="' + s.id + '">' + s.name + ' (₹' + s.price + ')</option>';
      }).join('');
    }

    var aRes = await sb.from('appointments').select('*').order('created_at', { ascending: false });
    var appts = aRes.data || [];
    var grouped = {};
    var grandTotal = 0;

    for (var i = 0; i < appts.length; i++) {
      var a = appts[i];
      var isBaki = a.payment_status === 'unpaid' && a.status !== 'cancelled' &&
        (String(a.booking_code || '').indexOf('BK-') === 0 || String(a.notes || '').indexOf('[BAKI]') !== -1);
      if (!isBaki) continue;

      var cName = String(a.customer_name || a.name || 'Customer').trim();
      var cPhone = String(a.customer_phone || a.phone || '').trim();
      var key = (cPhone && cPhone !== '0000000000') ? cPhone : cName.toLowerCase();
      var amt = Number(a.service_price || a.total_amount || 0);
      var svc = String(a.notes || a.service_name || 'Grooming').replace('[BAKI]', '').trim();

      grandTotal += amt;
      if (!grouped[key]) grouped[key] = { name: cName, phone: cPhone, total: 0, items: [], ids: [], cid: a.customer_id };
      grouped[key].total += amt;
      grouped[key].items.push(svc + ' (₹' + amt + ')');
      grouped[key].ids.push(a.id);
    }

    var bBtn = document.getElementById('cmdBakiBtn');
    var badgeAmt = document.getElementById('totalBakiBadge');
    if (bBtn) bBtn.textContent = '📒 Udhaar • ₹' + grandTotal;
    if (badgeAmt) badgeAmt.textContent = 'Total Baki: ₹' + grandTotal;

    var bWrap = document.getElementById('bakiTableWrap');
    var list = Object.keys(grouped).map(function (k) { return grouped[k]; });
    if (bWrap) {
      if (!list.length) {
        bWrap.innerHTML = '<p style="color:var(--muted);">कोई बकाया नहीं है / All clear!</p>';
      } else {
        bWrap.innerHTML = '<table><thead><tr><th>Customer</th><th>Details</th><th>Total Due</th><th>Action</th></tr></thead><tbody>' +
          list.map(function (c) {
            var ph = String(c.phone || '').replace(/\D/g, '');
            if (ph.length === 10) ph = '91' + ph;
            var msg = encodeURIComponent('Namaste ' + c.name + ' ji, GENT & CO mein aapka kul ₹' + c.total + ' payment baki hai (' + c.items.join(', ') + '). Kripya clear karein.');
            var wa = ph.length >= 10 ? '<a href="https://wa.me/' + ph + '?text=' + msg + '" target="_blank" style="background:#25D366;color:#111;padding:6px 9px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;margin-right:4px;display:inline-block;">WhatsApp</a>' : '';
            var payloadStr = encodeURIComponent(JSON.stringify({ ids: c.ids, name: c.name, phone: c.phone, total: c.total, cid: c.cid }));
            return '<tr>' +
              '<td><strong>' + c.name + '</strong><br><small>' + c.phone + '</small></td>' +
              '<td>' + c.items.join('<br>') + '</td>' +
              '<td style="color:#991B1B;font-weight:800;">₹' + c.total + '</td>' +
              '<td style="white-space:nowrap;">' + wa +
                '<button type="button" onclick="partPaySoloBaki(\'' + payloadStr + '\')" style="background:#D97706;color:#FFF;border:none;padding:6px 9px;border-radius:6px;font-size:11px;font-weight:700;margin-right:4px;cursor:pointer;">₹ Part Pay</button>' +
                '<button type="button" onclick="clearSoloBaki(\'' + payloadStr + '\')" style="background:#065F46;color:#FFF;border:none;padding:6px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">✓ Full Paid</button>' +
              '</td>' +
            '</tr>';
          }).join('') + '</tbody></table>';
      }
    }

    var wlWrap = document.getElementById('waitlistTableWrap');
    if (wlWrap) {
      var wlRes = await sb.from('waitlist').select('*').eq('status', 'waiting').order('created_at');
      var wl = wlRes.data || [];
      wlWrap.innerHTML = wl.length ? '<table><thead><tr><th>Date</th><th>Name</th><th>Phone</th><th>Action</th></tr></thead><tbody>' +
        wl.map(function (w) {
          var ph = String(w.customer_phone || '').replace(/\D/g, '');
          if (ph.length === 10) ph = '91' + ph;
          var msg = encodeURIComponent('Good news ' + w.customer_name + '! A slot opened at GENT & CO on ' + w.preferred_date + '. Book: https://gent-co.vercel.app');
          return '<tr><td>' + w.preferred_date + '</td><td><strong>' + w.customer_name + '</strong></td><td>' + w.customer_phone +
            '</td><td><a href="https://wa.me/' + ph + '?text=' + msg + '" target="_blank" style="background:#25D366;color:#111;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;">Alert</a></td></tr>';
        }).join('') + '</tbody></table>' : '<p style="color:var(--muted);">No customers waiting.</p>';
    }
  }

  // PARTIAL PAYMENT HANDLER (Aadha Jama)
  window.partPaySoloBaki = async function (dataEnc) {
    var d = JSON.parse(decodeURIComponent(dataEnc));
    var input = prompt(d.name + ' ka kul ₹' + d.total + ' baki hai.\nAbhi kitna paisa (₹) jama kar rahe hain?', '');
    if (input === null) return;
    var paidAmt = Number(input);
    if (!paidAmt || paidAmt <= 0) return alert('Kripya sahi rakam (₹) daalein.');
    if (paidAmt >= d.total) {
      return window.clearSoloBaki(dataEnc);
    }

    var remAmt = d.total - paidAmt;
    var sid = cachedServices.length ? cachedServices[0].id : null;

    // 1. Mark old unpaid entries as paid/settled
    await sb.from('appointments').update({ payment_status: 'paid' }).in('id', d.ids);

    // 2. Insert a Paid entry for the amount received today (adds to Today's Revenue!)
    await sb.from('appointments').insert([{
      customer_id: d.cid,
      customer_name: d.name,
      customer_phone: d.phone || '0000000000',
      service_id: sid,
      service_name: 'Udhaar Jama (Part Pay)',
      notes: 'Paid ₹' + paidAmt + ' out of ₹' + d.total,
      appointment_date: todayIST(),
      start_time: '20:00:00',
      end_time: '20:05:00',
      service_price: paidAmt,
      duration_minutes: 5,
      status: 'completed',
      payment_status: 'paid',
      booking_code: 'PT-' + Math.floor(1000 + Math.random() * 9000)
    }]);

    // 3. Insert new Baki entry for remaining balance
    await sb.from('appointments').insert([{
      customer_id: d.cid,
      customer_name: d.name,
      customer_phone: d.phone || '0000000000',
      service_id: sid,
      service_name: 'Remaining Baki (Paid ₹' + paidAmt + '/' + d.total + ')',
      notes: '[BAKI] Remaining Baki (Paid ₹' + paidAmt + ' of ₹' + d.total + ')',
      appointment_date: todayIST(),
      start_time: '20:05:00',
      end_time: '20:10:00',
      service_price: remAmt,
      duration_minutes: 5,
      status: 'completed',
      payment_status: 'unpaid',
      booking_code: 'BK-' + Math.floor(1000 + Math.random() * 9000)
    }]);

    alert('✓ ₹' + paidAmt + ' jama ho gaye! Ab ' + d.name + ' ka ₹' + remAmt + ' baki hai.');
    if (typeof loadData === 'function') loadData();
    syncSoloData();
  };

  // FULL PAYMENT HANDLER
  window.clearSoloBaki = async function (dataEnc) {
    var d = JSON.parse(decodeURIComponent(dataEnc));
    if (!confirm('Kya ' + d.name + ' ka poora ₹' + d.total + ' mil gaya hai?')) return;
    await sb.from('appointments').update({ payment_status: 'paid' }).in('id', d.ids);
    if (typeof loadData === 'function') loadData();
    syncSoloData();
  };

  window.refreshSoloTools = initSoloUI;
  setInterval(initSoloUI, 2000);  // POPULATE ONLY FREE SLOTS IN QUICK WALK-IN TIME DROPDOWN
  setInterval(async function () {
    var inp = document.getElementById('wkTime');
    if (!inp || typeof sb === 'undefined') return;
    if (inp.tagName === 'INPUT') {
      var sel = document.createElement('select');
      sel.id = 'wkTime';
      inp.parentNode.replaceChild(sel, inp);
      inp = sel;
    }
    var r = await sb.from('appointments').select('start_time,end_time,status').eq('appointment_date', todayIST());
    var busy = (r.data || []).filter(function (a) { return a.status !== 'cancelled'; }).map(function (a) {
      var sp = String(a.start_time || '0:0').split(':'), ep = String(a.end_time || '0:0').split(':');
      return { s: (+sp[0]) * 60 + (+sp[1]), e: (+ep[0]) * 60 + (+ep[1]) };
    });
    var now = new Date();
    var nowM = now.getHours() * 60 + now.getMinutes();
    var opts = [];
    for (var m = 420; m <= 1185; m += 15) {
      if (m < nowM - 5) continue;
      var bad = busy.some(function (b) { return m >= b.s && m < b.e; });
      if (bad) continue;
      var hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
      var h12 = (Math.floor(m / 60) % 12 || 12) + ':' + mm + (m >= 720 ? ' PM' : ' AM');
      opts.push('<option value="' + hh + ':' + mm + '">' + h12 + ' (Free)</option>');
    }
    var html = opts.join('') || '<option value="">No free slots today</option>';
    if (inp.dataset.lastHtml !== html) {
      var cur = inp.value;
      inp.innerHTML = html;
      inp.dataset.lastHtml = html;
      if (cur) inp.value = cur;
    }
  }, 2500);
  
  setInterval(async function () {
    var inp = document.getElementById('wkTime');
    if (!inp || typeof sb === 'undefined') return;
    if (inp.tagName === 'INPUT') {
      var sel = document.createElement('select');
      sel.id = 'wkTime';
      inp.parentNode.replaceChild(sel, inp);
      inp = sel;
    }
    var r = await sb.from('appointments').select('start_time,end_time,status').eq('appointment_date', todayIST());
    var busy = (r.data || []).filter(function (a) { return a.status !== 'cancelled'; }).map(function (a) {
      var sp = String(a.start_time || '0:0').split(':'), ep = String(a.end_time || '0:0').split(':');
      return { s: (+sp[0]) * 60 + (+sp[1]), e: (+ep[0]) * 60 + (+ep[1]) };
    });
    var now = new Date();
    var nowM = now.getHours() * 60 + now.getMinutes();
    var opts = [];
    for (var m = 420; m <= 1185; m += 15) {
      if (m < nowM - 5) continue;
      if (busy.some(function (b) { return m >= b.s && m < b.e; })) continue;
      var hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
      var h12 = (Math.floor(m / 60) % 12 || 12) + ':' + mm + (m >= 720 ? ' PM' : ' AM');
      opts.push('<option value="' + hh + ':' + mm + '">' + h12 + ' (Free)</option>');
    }
    var html = opts.join('') || '<option value="">No free slots today</option>';
    if (inp.dataset.lastHtml !== html) {
      var cur = inp.value;
      inp.innerHTML = html;
      inp.dataset.lastHtml = html;
      if (cur) inp.value = cur;
    }
  }, 2500);
})();  // LIVE WHATSAPP REMINDER BANNER ON ADMIN DASHBOARD
  var lastSeenApptId = localStorage.getItem('gent_last_seen_appt') || '';
  setInterval(async function () {
    if (typeof sb === 'undefined') return;
    var ov = document.getElementById('tab-overview');
    if (!ov) return;
    var r = await sb.from('appointments').select('*').eq('status', 'confirmed').order('created_at', { ascending: false }).limit(1);
    var latest = (r.data && r.data.length) ? r.data[0] : null;
    if (!latest) return;

    var bar = document.getElementById('adminWaAlertBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'adminWaAlertBar';
      bar.style.cssText = 'background:#064E3B;border:1.5px solid #10B981;color:#ECFDF5;padding:12px 16px;border-radius:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;';
      ov.insertBefore(bar, ov.firstChild);
    }

    var ph = String(latest.customer_phone || '').replace(/\D/g, '');
    if (ph.length === 10) ph = '91' + ph;
    var msg = encodeURIComponent('Namaste ' + (latest.customer_name || 'Guest') + ' ji! GENT & CO mein aapki booking (' + (latest.service_name || 'Grooming') + ') ' + String(latest.start_time || '').slice(0, 5) + ' par confirmed hai. Kripya 10 min pehle pahuchein!');
    bar.innerHTML =
      '<div><strong style="color:#6EE7B7;font-size:12px;">● LATEST BOOKING ALERT:</strong> <span style="font-size:13px;">' + (latest.customer_name || 'Guest') + ' (' + (latest.service_name || '') + ' • ' + String(latest.start_time || '').slice(0, 5) + ')</span></div>' +
      (ph.length >= 10 ? '<a href="https://wa.me/' + ph + '?text=' + msg + '" target="_blank" style="background:#25D366;color:#111;padding:7px 14px;border-radius:8px;font-size:12px;font-weight:800;text-decoration:none;">💬 Send WhatsApp</a>' : '');
  }, 3000);

        
