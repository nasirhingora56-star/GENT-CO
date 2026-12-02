window.soloActivePage = window.soloActivePage || 'dashboard';

window.refreshSoloTools = async function () {
  var ovTab = document.getElementById('tab-overview');
  if (!ovTab) return;

  // 1. FIND DARK BROWN STUDIO COMMAND MENU & ADD PAGE TABS
  var allBtns = document.querySelectorAll('button');
  var dashBtn = null;
  for (var i = 0; i < allBtns.length; i++) {
    if (allBtns[i].textContent.indexOf('Dashboard Overview') !== -1) {
      dashBtn = allBtns[i];
      break;
    }
  }

  if (dashBtn && dashBtn.parentElement && !document.getElementById('cmdWalkinBtn')) {
    var grid = dashBtn.parentElement;
    var baseCls = dashBtn.className.replace('active', '').trim();

    // Hook all existing buttons in Studio Command menu so clicking them resets our custom page state
    var existingBtns = grid.querySelectorAll('button');
    for (var j = 0; j < existingBtns.length; j++) {
      existingBtns[j].addEventListener('click', function () {
        window.soloActivePage = 'dashboard';
        applySoloPageSwitch('dashboard', this);
      });
    }

    var wBtn = document.createElement('button');
    wBtn.type = 'button';
    wBtn.id = 'cmdWalkinBtn';
    wBtn.className = baseCls;
    wBtn.textContent = '⚡ Quick Walk-In';
    wBtn.onclick = function () {
      dashBtn.click();
      window.soloActivePage = 'walkin';
      applySoloPageSwitch('walkin', wBtn);
    };
    grid.appendChild(wBtn);

    var bBtn = document.createElement('button');
    bBtn.type = 'button';
    bBtn.id = 'cmdBakiBtn';
    bBtn.className = baseCls;
    bBtn.innerHTML = '📒 Udhaar Khata (<span id="navBakiAmt">₹0</span>)';
    bBtn.onclick = function () {
      dashBtn.click();
      window.soloActivePage = 'baki';
      applySoloPageSwitch('baki', bBtn);
    };
    grid.appendChild(bBtn);

    var tvBtn = document.createElement('button');
    tvBtn.type = 'button';
    tvBtn.id = 'cmdTvBtn';
    tvBtn.className = baseCls;
    tvBtn.style.borderColor = '#10B981';
    tvBtn.style.color = '#6EE7B7';
    tvBtn.textContent = '📺 Live TV Display';
    tvBtn.onclick = function () { window.open('token.html', '_blank'); };
    grid.appendChild(tvBtn);
  }

  // 2. MARKET BAKI STAT CARD IN DASHBOARD OVERVIEW GRID
  var revEl = document.getElementById('todayRev');
  var statGrid = revEl ? revEl.parentElement.parentElement : null;
  if (statGrid && !document.getElementById('topBakiStatCard')) {
    var bCardStat = document.createElement('div');
    bCardStat.id = 'topBakiStatCard';
    bCardStat.className = statGrid.firstElementChild ? statGrid.firstElementChild.className : 'card';
    bCardStat.style.borderLeft = '4px solid #B00020';
    bCardStat.style.cursor = 'pointer';
    bCardStat.onclick = function () {
      var btn = document.getElementById('cmdBakiBtn');
      if (btn) btn.click();
    };
    bCardStat.innerHTML =
      '<div style="font-size:11px;font-weight:700;letter-spacing:1px;color:#991B1B;">MARKET BAKI (उधार)</div>' +
      '<div id="topBakiVal" style="font-family:Georgia,serif;font-size:28px;font-weight:700;color:#991B1B;margin-top:4px;">₹0</div>' +
      '<div id="topBakiCustCount" style="font-size:11px;color:var(--muted);margin-top:2px;">0 customers</div>';
    statGrid.appendChild(bCardStat);
  }

  // 3. WALK-IN, UDHAAR KHATA & WAITLIST SECTIONS
  if (!document.getElementById('soloQuickWalkinCard')) {
    var walkCard = document.createElement('div');
    walkCard.id = 'soloQuickWalkinCard';
    walkCard.className = 'card';
    walkCard.style.borderTop = '3px solid #C5A059';
    walkCard.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
        '<h3 style="margin:0;">⚡ Quick Walk-In Entry</h3>' +
        '<span style="font-size:11px;color:#065F46;background:#D1FAE5;padding:4px 10px;border-radius:20px;font-weight:700;">● AUTO-SYNC</span>' +
      '</div>' +
      '<div class="grid-form">' +
        '<div class="fg"><label>Client Name</label><input type="text" id="wkName" placeholder="Walk-in Guest" /></div>' +
        '<div class="fg"><label>Mobile</label><input type="tel" id="wkPhone" maxlength="10" placeholder="9876543210" /></div>' +
        '<div class="fg"><label>Service</label><select id="wkService"></select></div>' +
        '<div class="fg"><label>Time</label><input type="time" id="wkTime" value="21:00" /></div>' +
        '<button type="button" id="wkSaveBtn" class="btn">+ ADD & BLOCK SLOT</button>' +
      '</div>' +
      '<div id="wkStatusMsg" style="margin-top:8px;font-size:13px;font-weight:700;"></div>';
    ovTab.appendChild(walkCard);

    var bakiCard = document.createElement('div');
    bakiCard.id = 'soloBakiLedgerCard';
    bakiCard.className = 'card';
    bakiCard.style.borderTop = '3px solid #B00020';
    bakiCard.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">' +
        '<div><h3 style="margin:0;">📒 Smart Udhaar Khata / उधार समरी</h3>' +
        '<span style="font-size:12px;color:var(--muted);">एक ही कस्टमर का सारा उधार अपने आप जुड़कर दिखेगा</span></div>' +
        '<div id="totalBakiBadge" style="background:#FEE2E2;color:#991B1B;padding:6px 14px;border-radius:10px;font-size:14px;font-weight:800;">Total Baki: ₹0</div>' +
      '</div>' +
      '<div class="grid-form" style="margin-bottom:14px;background:#FAF7F2;padding:12px;border-radius:10px;border:1px solid #E5DCCB;">' +
        '<div class="fg"><label>Customer Name</label><input type="text" id="bkName" placeholder="कस्टमर का नाम" /></div>' +
        '<div class="fg"><label>Mobile (10-digit)</label><input type="tel" id="bkPhone" maxlength="10" placeholder="9876543210" /></div>' +
        '<div class="fg"><label>Service / Note</label><input type="text" id="bkNote" placeholder="Haircut + Beard" /></div>' +
        '<div class="fg"><label>Baki Amount (₹)</label><input type="number" id="bkAmount" placeholder="120" /></div>' +
        '<button type="button" id="bkAddBtn" class="btn" style="background:#991B1B;">+ ADD BAKI ENTRY</button>' +
      '</div>' +
      '<div id="bkStatusMsg" style="margin-bottom:10px;font-size:13px;font-weight:700;"></div>' +
      '<div id="bakiTableWrap"></div>';
    ovTab.appendChild(bakiCard);

    var waitCard = document.createElement('div');
    waitCard.id = 'soloWaitlistCard';
    waitCard.className = 'card';
    waitCard.innerHTML = '<h3>🔔 Priority Waitlist</h3><div id="waitlistTableWrap"></div>';
    ovTab.appendChild(waitCard);

    document.getElementById('wkSaveBtn').onclick = async function () {
      var btn = document.getElementById('wkSaveBtn');
      var stMsg = document.getElementById('wkStatusMsg');
      var name = document.getElementById('wkName').value.trim() || 'Walk-in Guest';
      var phone = document.getElementById('wkPhone').value.trim() || '0000000000';
      var svcId = document.getElementById('wkService').value;
      var svc = (allServices || []).find(function (s) { return String(s.id) === String(svcId); });
      var priceVal = svc ? Number(svc.price) : 0;
      var durVal = svc ? Number(svc.duration_minutes || 30) : 30;
      var timeVal = document.getElementById('wkTime').value || '21:00';
      var code = 'WK-' + Math.floor(1000 + Math.random() * 9000);

      btn.textContent = 'SAVING...';
      stMsg.textContent = '';

      var customerId = await getOrCreateCustomer(name, phone);
      var sample = (allAppts && allAppts.length) ? allAppts[0] : {};
      var tParts = timeVal.split(':');
      var endMins = Number(tParts[0]) * 60 + Number(tParts[1]) + durVal;
      var eH = String(Math.floor(endMins / 60) % 24).padStart(2, '0');
      var eM = String(endMins % 60).padStart(2, '0');

      var payload = {
        customer_id: customerId,
        appointment_date: todayIST(),
        start_time: timeVal + ':00',
        service_price: priceVal,
        duration_minutes: durVal,
        status: 'confirmed',
        payment_status: 'paid'
      };

      if ('end_time' in sample) payload.end_time = eH + ':' + eM + ':00';
      if ('customer_name' in sample || !('name' in sample)) payload.customer_name = name;
      else payload.name = name;
      if ('customer_phone' in sample || !('phone' in sample)) payload.customer_phone = phone;
      else payload.phone = phone;
      if ('service_id' in sample) payload.service_id = svc ? svc.id : null;
      if ('service_name' in sample && svc) payload.service_name = svc.name;
      if ('total_amount' in sample) payload.total_amount = priceVal;
      if ('amount' in sample) payload.amount = priceVal;
      if ('booking_code' in sample) payload.booking_code = code;
      if ('payment_method' in sample) payload.payment_method = 'cash';

      var res = await sb.from('appointments').insert([payload]);
      btn.textContent = '+ ADD & BLOCK SLOT';

      if (res.error) {
        stMsg.style.color = '#B00020';
        stMsg.textContent = 'Error: ' + res.error.message;
        return;
      }

      stMsg.style.color = '#065F46';
      stMsg.textContent = '✓ ' + name + ' added! Live TV Display updated.';
      document.getElementById('wkName').value = '';
      document.getElementById('wkPhone').value = '';
      loadData();
    };

    document.getElementById('bkAddBtn').onclick = async function () {
      var btn = document.getElementById('bkAddBtn');
      var stMsg = document.getElementById('bkStatusMsg');
      var name = document.getElementById('bkName').value.trim();
      var phone = document.getElementById('bkPhone').value.trim() || '0000000000';
      var note = document.getElementById('bkNote').value.trim() || 'Grooming Udhaar';
      var amt = Number(document.getElementById('bkAmount').value || 0);

      if (!name || amt <= 0) {
        stMsg.style.color = '#B00020';
        stMsg.textContent = 'कृपया नाम और बकाया रकम (₹) डालें।';
        return;
      }

      btn.textContent = 'SAVING...';
      stMsg.textContent = '';

      var customerId = await getOrCreateCustomer(name, phone);
      var sample = (allAppts && allAppts.length) ? allAppts[0] : {};
      var defaultSvc = (allServices && allServices.length) ? allServices[0] : null;
      var code = 'BK-' + Math.floor(1000 + Math.random() * 9000);

      var payload = {
        customer_id: customerId,
        appointment_date: todayIST(),
        start_time: '20:00:00',
        service_price: amt,
        duration_minutes: 15,
        status: 'completed',
        payment_status: 'unpaid',
        booking_code: code
      };

      if ('end_time' in sample) payload.end_time = '20:15:00';
      if ('customer_name' in sample || !('name' in sample)) payload.customer_name = name;
      else payload.name = name;
      if ('customer_phone' in sample || !('phone' in sample)) payload.customer_phone = phone;
      else payload.phone = phone;
      if ('service_id' in sample && defaultSvc) payload.service_id = defaultSvc.id;
      if ('service_name' in sample) payload.service_name = note;
      if ('notes' in sample) payload.notes = '[BAKI] ' + note;
      if ('total_amount' in sample) payload.total_amount = amt;
      if ('amount' in sample) payload.amount = amt;
      if ('payment_method' in sample) payload.payment_method = 'cash';

      var res = await sb.from('appointments').insert([payload]);
      btn.textContent = '+ ADD BAKI ENTRY';

      if (res.error) {
        stMsg.style.color = '#B00020';
        stMsg.textContent = 'Error: ' + res.error.message;
        return;
      }

      stMsg.style.color = '#065F46';
      stMsg.textContent = '✓ ' + name + ' का ₹' + amt + ' बकाया जुड़ गया!';
      document.getElementById('bkName').value = '';
      document.getElementById('bkPhone').value = '';
      document.getElementById('bkNote').value = '';
      document.getElementById('bkAmount').value = '';
      loadData();
    };
  }

  var wkSel = document.getElementById('wkService');
  if (wkSel && allServices.length && wkSel.options.length !== allServices.length) {
    wkSel.innerHTML = allServices.map(function (s) {
      return '<option value="' + s.id + '">' + s.name + ' (₹' + s.price + ')</option>';
    }).join('');
  }

  renderSmartBakiSummary();

  var wlWrap = document.getElementById('waitlistTableWrap');
  if (wlWrap) {
    var wlRes = await sb.from('waitlist').select('*').eq('status', 'waiting').order('created_at');
    var wlData = wlRes.data || [];
    wlWrap.innerHTML = wlData.length ? '<table><thead><tr><th>Date</th><th>Name</th><th>Phone</th><th>Action</th></tr></thead><tbody>' + wlData.map(function (w) {
      var ph = String(w.customer_phone || '').replace(/\D/g, '');
      if (ph.length === 10) ph = '91' + ph;
      var msg = encodeURIComponent('Good news ' + w.customer_name + '! A slot just opened up at GENT & CO on ' + w.preferred_date + '. Book now: https://gent-co.vercel.app');
      return '<tr><td>' + w.preferred_date + '</td><td><strong>' + w.customer_name + '</strong></td><td>' + w.customer_phone + '</td><td><a href="https://wa.me/' + ph + '?text=' + msg + '" target="_blank" onclick="sb.from(\'waitlist\').update({status:\'notified\'}).eq(\'id\',\'' + w.id + '\')" style="background:#25D366;color:#111;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;">Send Slot Alert</a></td></tr>';
    }).join('') + '</tbody></table>' : '<p style="color:var(--muted);">No customers currently waiting.</p>';
  }

  // Keep active page consistent after auto-sync
  applySoloPageSwitch(window.soloActivePage, null);
};

function applySoloPageSwitch(page, clickedBtn) {
  var ovTab = document.getElementById('tab-overview');
  if (!ovTab) return;

  if (clickedBtn && clickedBtn.parentElement) {
    var btns = clickedBtn.parentElement.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.remove('active');
    }
    clickedBtn.classList.add('active');
  }

  var todayList = document.getElementById('todayList');
  var todayCard = todayList ? todayList.closest('.card') : null;
  var walkCard = document.getElementById('soloQuickWalkinCard');
  var bakiCard = document.getElementById('soloBakiLedgerCard');
  var waitCard = document.getElementById('soloWaitlistCard');

  // Toggle default overview blocks (header + stat grid + today's schedule)
  var children = ovTab.children;
  for (var c = 0; c < children.length; c++) {
    var el = children[c];
    if (el.id === 'soloQuickWalkinCard' || el.id === 'soloBakiLedgerCard' || el.id === 'soloWaitlistCard') continue;
    el.style.display = (page === 'dashboard') ? '' : 'none';
  }

  if (walkCard) walkCard.style.display = (page === 'walkin') ? '' : 'none';
  if (waitCard) waitCard.style.display = (page === 'walkin') ? '' : 'none';
  if (bakiCard) bakiCard.style.display = (page === 'baki') ? '' : 'none';
  if (todayCard && page === 'dashboard') todayCard.style.display = '';
}

async function getOrCreateCustomer(name, phone) {
  var customerId = null;
  if (phone && phone !== '0000000000') {
    var ex = await sb.from('customers').select('id').eq('phone', phone).limit(1);
    if (ex.data && ex.data.length) return ex.data[0].id;
  }
  var cRes = await sb.from('customers').insert([{ full_name: name, phone: phone }]).select('id').single();
  if (cRes.error) {
    cRes = await sb.from('customers').insert([{ name: name, phone: phone }]).select('id').single();
  }
  if (cRes.data) customerId = cRes.data.id;
  if (!customerId && allAppts && allAppts.length && allAppts[0].customer_id) {
    customerId = allAppts[0].customer_id;
  }
  return customerId;
}

function renderSmartBakiSummary() {
  var bakiWrap = document.getElementById('bakiTableWrap');
  var totalBadge = document.getElementById('totalBakiBadge');
  var topVal = document.getElementById('topBakiVal');
  var topCount = document.getElementById('topBakiCustCount');
  var navBaki = document.getElementById('navBakiAmt');
  if (!bakiWrap) return;

  var realBakiList = (allAppts || []).filter(function (a) {
    return a.payment_status === 'unpaid' &&
      a.status !== 'cancelled' &&
      (String(a.booking_code || '').indexOf('BK-') === 0 || String(a.notes || '').indexOf('[BAKI]') !== -1);
  });

  var grouped = {};
  var grandTotal = 0;

  realBakiList.forEach(function (a) {
    var cName = String(a.customer_name || a.name || 'Customer').trim();
    var cPhone = String(a.customer_phone || a.phone || '').trim();
    var key = (cPhone && cPhone !== '0000000000') ? cPhone : cName.toLowerCase();
    var amt = Number(a.service_price || a.total_amount || a.amount || 0);
    var svc = String(a.notes || a.service_name || 'Grooming').replace('[BAKI]', '').trim();
    var dt = getApptDate(a);

    grandTotal += amt;
    if (!grouped[key]) {
      grouped[key] = { name: cName, phone: cPhone, total: 0, items: [], ids: [] };
    }
    grouped[key].total += amt;
    grouped[key].items.push(svc + ' (₹' + amt + ' • ' + dt + ')');
    grouped[key].ids.push(a.id);
  });

  var customers = Object.keys(grouped).map(function (k) { return grouped[k]; }).sort(function (a, b) { return b.total - a.total; });

  if (totalBadge) totalBadge.textContent = 'Total Baki: ₹' + grandTotal;
  if (topVal) topVal.textContent = '₹' + grandTotal;
  if (navBaki) navBaki.textContent = '₹' + grandTotal;
  if (topCount) topCount.textContent = customers.length + ' customer(s)';

  if (!customers.length) {
    bakiWrap.innerHTML = '<p style="color:var(--muted);font-size:13px;">अभी किसी कस्टमर पर कोई बकाया नहीं है / All accounts clear!</p>';
    return;
  }

  var rows = customers.map(function (c) {
    var waPh = String(c.phone || '').replace(/\D/g, '');
    if (waPh.length === 10) waPh = '91' + waPh;
    var summaryLines = c.items.join(', ');
    var waText = encodeURIComponent(
      'Namaste ' + c.name + ' ji, GENT & CO Men\'s Grooming Studio mein aapka kul ₹' + c.total + ' payment baki hai (' + summaryLines + '). Kripya jald clear karein. Dhanyawad!'
    );
    var waBtn = waPh.length >= 10
      ? '<a href="https://wa.me/' + waPh + '?text=' + waText + '" target="_blank" style="background:#25D366;color:#111;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;margin-right:6px;display:inline-block;">WhatsApp</a>'
      : '';
    var idsJson = encodeURIComponent(JSON.stringify(c.ids));

    return '<tr>' +
      '<td><strong>' + c.name + '</strong><div style="font-size:11px;color:var(--muted);">' + (c.phone && c.phone !== '0000000000' ? c.phone : 'No Mobile') + '</div></td>' +
      '<td style="font-size:12px;">' + c.items.join('<br>') + '</td>' +
      '<td style="color:#991B1B;font-size:16px;font-weight:800;">₹' + c.total + '</td>' +
      '<td>' + waBtn + '<button type="button" onclick="clearCustomerBaki(\'' + idsJson + '\', \'' + c.name.replace(/'/g, '') + '\', ' + c.total + ')" style="background:#065F46;color:#FFF;border:none;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">✓ All Paid</button></td>' +
    '</tr>';
  }).join('');

  bakiWrap.innerHTML =
    '<table><thead><tr><th>Customer</th><th>Baki History (' + customers.length + ' Clients)</th><th>Total Due</th><th>Action</th></tr></thead><tbody>' + rows + '</tbody></table>';
}

window.clearCustomerBaki = async function (idsEncoded, name, total) {
  if (!confirm(name + ' का पूरा बकाया ₹' + total + ' मिल गया है?')) return;
  var ids = JSON.parse(decodeURIComponent(idsEncoded));
  var res = await sb.from('appointments').update({ payment_status: 'paid' }).in('id', ids);
  if (res.error) return alert('Error: ' + res.error.message);
  loadData();
};

window.alertWaitlistForAppt = async function (apptId) {
  var appt = (allAppts || []).find(function (a) { return a.id === apptId; });
  var dt = appt ? getApptDate(appt) : '';
  if (!dt) return;
  var wlRes = await sb.from('waitlist').select('*').eq('preferred_date', dt).eq('status', 'waiting').order('created_at').limit(1);
  var wl = wlRes.data || [];
  if (wl.length) {
    var w = wl[0];
    var ph = String(w.customer_phone || '').replace(/\D/g, '');
    if (ph.length === 1
