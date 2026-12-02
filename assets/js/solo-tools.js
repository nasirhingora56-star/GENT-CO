window.refreshSoloTools = async function () {
  const ovTab = document.getElementById('tab-overview');
  if (!ovTab) return;

  // 0. TOP STICKY NAVIGATION & QUICK JUMP BAR
  if (!document.getElementById('gentTopQuickNav')) {
    const navBar = document.createElement('div');
    navBar.id = 'gentTopQuickNav';
    navBar.style.cssText = 'position:sticky;top:0;z-index:999;background:#1F130C;border-bottom:2px solid #C5A059;padding:10px 14px;display:flex;gap:8px;overflow-x:auto;align-items:center;box-shadow:0 6px 18px rgba(0,0,0,0.25);';
    navBar.innerHTML = `
      <span style="font-family:Georgia,serif;color:#C5A059;font-weight:700;letter-spacing:2px;margin-right:6px;white-space:nowrap;">GENT & CO</span>
      <button type="button" class="g-nav-btn active" data-view="all" style="background:#C5A059;color:#1F130C;border:none;padding:7px 13px;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;">📊 Dashboard</button>
      <button type="button" class="g-nav-btn" data-view="bookings" style="background:#2B1B12;color:#F7F3EB;border:1px solid #5C4535;padding:7px 13px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">📅 Booking Management</button>
      <button type="button" class="g-nav-btn" data-view="walkin" style="background:#2B1B12;color:#F7F3EB;border:1px solid #5C4535;padding:7px 13px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">⚡ Walk-In & Waitlist</button>
      <button type="button" class="g-nav-btn" data-view="baki" style="background:#2B1B12;color:#FCA5A5;border:1px solid #991B1B;padding:7px 13px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">📒 Udhaar Khata (<span id="navBakiAmt">₹0</span>)</button>
      <a href="token.html" target="_blank" style="margin-left:auto;background:#10B981;color:#111;padding:7px 12px;border-radius:8px;font-size:12px;font-weight:800;text-decoration:none;white-space:nowrap;">📺 Live TV Screen</a>
    `;
    document.body.insertBefore(navBar, document.body.firstChild);

    navBar.querySelectorAll('.g-nav-btn').forEach(btn => {
      btn.onclick = () => {
        navBar.querySelectorAll('.g-nav-btn').forEach(b => {
          b.style.background = '#2B1B12';
          b.style.color = b.dataset.view === 'baki' ? '#FCA5A5' : '#F7F3EB';
        });
        btn.style.background = '#C5A059';
        btn.style.color = '#1F130C';
        applyTopNavView(btn.dataset.view);
      };
    });
  }

  // 1. TOP SUMMARY STAT CARD FOR MARKET BAKI
  const statsGrid = ovTab.querySelector('.stats-grid, .grid-stats') || document.getElementById('todayRev')?.closest('div')?.parentElement;
  if (statsGrid && !document.getElementById('topBakiStatCard')) {
    const bStat = document.createElement('div');
    bStat.id = 'topBakiStatCard';
    bStat.className = statsGrid.firstElementChild ? statsGrid.firstElementChild.className : 'stat-card card';
    bStat.style.borderLeft = '4px solid #B00020';
    bStat.style.cursor = 'pointer';
    bStat.onclick = () => document.querySelector('.g-nav-btn[data-view="baki"]')?.click();
    bStat.innerHTML = `
      <div style="font-size:11px;font-weight:700;letter-spacing:1px;color:#991B1B;text-transform:uppercase;">MARKET BAKI (उधार)</div>
      <div id="topBakiVal" style="font-family:Georgia,serif;font-size:28px;font-weight:700;color:#991B1B;margin-top:4px;">₹0</div>
      <div id="topBakiCustCount" style="font-size:11px;color:var(--muted);margin-top:2px;">0 customers pending</div>
    `;
    statsGrid.appendChild(bStat);
  }

  // 2. QUICK WALK-IN CARD
  if (!document.getElementById('soloQuickWalkinCard')) {
    const walkCard = document.createElement('div');
    walkCard.id = 'soloQuickWalkinCard';
    walkCard.className = 'card';
    walkCard.style.borderTop = '3px solid #C5A059';
    walkCard.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;">⚡ Quick Walk-In Entry</h3>
        <span style="font-size:11px;color:#065F46;background:#D1FAE5;padding:4px 10px;border-radius:20px;font-weight:700;">● AUTO-SYNC (15s)</span>
      </div>
      <div class="grid-form">
        <div class="fg"><label>Client Name</label><input type="text" id="wkName" placeholder="Walk-in Guest" /></div>
        <div class="fg"><label>Mobile</label><input type="tel" id="wkPhone" maxlength="10" placeholder="9876543210" /></div>
        <div class="fg"><label>Service</label><select id="wkService"></select></div>
        <div class="fg"><label>Time</label><input type="time" id="wkTime" value="19:00" /></div>
        <button type="button" id="wkSaveBtn" class="btn">+ ADD & BLOCK SLOT</button>
      </div>
      <div id="wkStatusMsg" style="margin-top:8px;font-size:13px;font-weight:700;"></div>
    `;
    const todayCard = document.getElementById('todayList')?.closest('.card');
    if (todayCard) ovTab.insertBefore(walkCard, todayCard);

    // 3. SMART CUSTOMER-WISE BAKI LEDGER
    const bakiCard = document.createElement('div');
    bakiCard.id = 'soloBakiLedgerCard';
    bakiCard.className = 'card';
    bakiCard.style.borderTop = '3px solid #B00020';
    bakiCard.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <div>
          <h3 style="margin:0;">📒 Smart Udhaar Khata / उधार समरी</h3>
          <span style="font-size:12px;color:var(--muted);">एक ही कस्टमर का सारा उधार अपने आप जुड़कर दिखेगा</span>
        </div>
        <div id="totalBakiBadge" style="background:#FEE2E2;color:#991B1B;padding:6px 14px;border-radius:10px;font-size:14px;font-weight:800;">Total Baki: ₹0</div>
      </div>
      <div class="grid-form" style="margin-bottom:14px;background:#FAF7F2;padding:12px;border-radius:10px;border:1px solid #E5DCCB;">
        <div class="fg"><label>Customer Name</label><input type="text" id="bkName" placeholder="कस्टमर का नाम" /></div>
        <div class="fg"><label>Mobile (10-digit)</label><input type="tel" id="bkPhone" maxlength="10" placeholder="9876543210" /></div>
        <div class="fg"><label>Service / Note</label><input type="text" id="bkNote" placeholder="Haircut + Beard" /></div>
        <div class="fg"><label>Baki Amount (₹)</label><input type="number" id="bkAmount" placeholder="120" /></div>
        <button type="button" id="bkAddBtn" class="btn" style="background:#991B1B;">+ ADD BAKI ENTRY</button>
      </div>
      <div id="bkStatusMsg" style="margin-bottom:10px;font-size:13px;font-weight:700;"></div>
      <div id="bakiTableWrap"></div>
    `;
    ovTab.appendChild(bakiCard);

    // 4. PRIORITY WAITLIST CARD
    const waitCard = document.createElement('div');
    waitCard.id = 'soloWaitlistCard';
    waitCard.className = 'card';
    waitCard.innerHTML = `<h3>🔔 Priority Waitlist</h3><div id="waitlistTableWrap"></div>`;
    ovTab.appendChild(waitCard);

    // Walk-In Handler
    document.getElementById('wkSaveBtn').onclick = async () => {
      const btn = document.getElementById('wkSaveBtn');
      const stMsg = document.getElementById('wkStatusMsg');
      const name = document.getElementById('wkName').value.trim() || 'Walk-in Guest';
      const phone = document.getElementById('wkPhone').value.trim() || '0000000000';
      const svcId = document.getElementById('wkService').value;
      const svc = (allServices || []).find(s => String(s.id) === String(svcId));
      const priceVal = svc ? Number(svc.price) : 0;
      const durVal = svc ? Number(svc.duration_minutes || 30) : 30;
      const timeVal = document.getElementById('wkTime').value || '19:00';
      const code = 'WK-' + Math.floor(1000 + Math.random() * 9000);

      btn.textContent = 'SAVING...';
      stMsg.textContent = '';

      const customerId = await getOrCreateCustomer(name, phone);
      const sample = (allAppts && allAppts.length) ? allAppts[0] : {};
      const [hh, mm] = timeVal.split(':').map(Number);
      const endMins = hh * 60 + mm + durVal;
      const eH = String(Math.floor(endMins / 60) % 24).padStart(2, '0');
      const eM = String(endMins % 60).padStart(2, '0');

      const payload = {
        customer_id: customerId,
        appointment_date: todayIST(),
        start_time: timeVal + ':00',
        service_price: priceVal,
        duration_minutes: durVal,
        status: 'confirmed',
        payment_status: 'paid'
      };

      if ('end_time' in sample) payload.end_time = `${eH}:${eM}:00`;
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

      const res = await sb.from('appointments').insert([payload]);
      btn.textContent = '+ ADD & BLOCK SLOT';

      if (res.error) {
        stMsg.style.color = '#B00020';
        stMsg.textContent = 'Error: ' + res.error.message;
        return;
      }

      stMsg.style.color = '#065F46';
      stMsg.textContent = `✓ ${name} added! Live Token Display updated.`;
      document.getElementById('wkName').value = '';
      document.getElementById('wkPhone').value = '';
      loadData();
    };

    // Smart Baki Handler
    document.getElementById('bkAddBtn').onclick = async () => {
      const btn = document.getElementById('bkAddBtn');
      const stMsg = document.getElementById('bkStatusMsg');
      const name = document.getElementById('bkName').value.trim();
      const phone = document.getElementById('bkPhone').value.trim() || '0000000000';
      const note = document.getElementById('bkNote').value.trim() || 'Grooming Udhaar';
      const amt = Number(document.getElementById('bkAmount').value || 0);

      if (!name || amt <= 0) {
        stMsg.style.color = '#B00020';
        stMsg.textContent = 'कृपया कस्टमर का नाम और बकाया रकम (₹) डालें।';
        return;
      }

      btn.textContent = 'SAVING...';
      stMsg.textContent = '';

      const customerId = await getOrCreateCustomer(name, phone);
      const sample = (allAppts && allAppts.length) ? allAppts[0] : {};
      const defaultSvc = (allServices && allServices.length) ? allServices[0] : null;
      const code = 'BK-' + Math.floor(1000 + Math.random() * 9000);

      const payload = {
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

      const res = await sb.from('appointments').insert([payload]);
      btn.textContent = '+ ADD BAKI ENTRY';

      if (res.error) {
        stMsg.style.color = '#B00020';
        stMsg.textContent = 'Error: ' + res.error.message;
        return;
      }

      stMsg.style.color = '#065F46';
      stMsg.textContent = `✓ ${name} का ₹${amt} बकाया खाते में जुड़ गया!`;
      document.getElementById('bkName').value = '';
      document.getElementById('bkPhone').value = '';
      document.getElementById('bkNote').value = '';
      document.getElementById('bkAmount').value = '';
      loadData();
    };
  }

  const wkSel = document.getElementById('wkService');
  if (wkSel && allServices.length && wkSel.options.length !== allServices.length) {
    wkSel.innerHTML = allServices.map(s => `<option value="${s.id}">${s.name} (₹${s.price})</option>`).join('');
  }

  renderSmartBakiSummary();

  const wlWrap = document.getElementById('waitlistTableWrap');
  if (wlWrap) {
    const { data: wlData } = await sb.from('waitlist').select('*').eq('status', 'waiting').order('created_at');
    wlWrap.innerHTML = (wlData && wlData.length) ? `<table><thead><tr><th>Date</th><th>Name</th><th>Phone</th><th>Action</th></tr></thead><tbody>${wlData.map(w => {
      let ph = String(w.customer_phone || '').replace(/\D/g, '');
      if (ph.length === 10) ph = '91' + ph;
      const msg = encodeURIComponent(`Good news ${w.customer_name}! A slot just opened up at GENT & CO on ${w.preferred_date}. Book now: https://gent-co.vercel.app`);
      return `<tr><td>${w.preferred_date}</td><td><strong>${w.customer_name}</strong></td><td>${w.customer_phone}</td><td><a href="https://wa.me/${ph}?text=${msg}" target="_blank" onclick="sb.from('waitlist').update({status:'notified'}).eq('id','${w.id}')" style="background:#25D366;color:#111;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;">Send Slot Alert</a></td></tr>`;
    }).join('')}</tbody></table>` : '<p style="color:var(--muted);">No customers currently waiting.</p>';
  }
};

function applyTopNavView(view) {
  const ovTab = document.getElementById('tab-overview');
  const walkCard = document.getElementById('soloQuickWalkinCard');
  const todayCard = document.getElementById('todayList')?.closest('.card');
  const bakiCard = document.getElementById('soloBakiLedgerCard');
  const waitCard = document.getElementById('soloWaitlistCard');

  // Click existing overview tab if user had switched to another tab in admin.html
  const origOvBtn = document.querySelector('[data-tab="overview"], [onclick*="overview"]');
  if (origOvBtn) origOvBtn.click();

  if (view === 'all') {
    if (walkCard) walkCard.style.display = '';
    if (todayCard) todayCard.style.display = '';
    if (bakiCard) bakiCard.style.display = '';
    if (waitCard) waitCard.style.display = '';
  } else if (view === 'bookings') {
    const origBkBtn = document.querySelector('[data-tab="appointments"], [data-tab="bookings"], [onclick*="appointments"], [onclick*="bookings"]');
    if (origBkBtn) {
      origBkBtn.click();
    } else {
      if (walkCard) walkCard.style.display = 'none';
      if (bakiCard) bakiCard.style.display = 'none';
      if (waitCard) waitCard.style.display = 'none';
      if (todayCard) todayCard.style.display = '';
    }
  } else if (view === 'walkin') {
    if (walkCard) walkCard.style.display = '';
    if (waitCard) waitCard.style.display = '';
    if (todayCard) todayCard.style.display = 'none';
    if (bakiCard) bakiCard.style.display = 'none';
  } else if (view === 'baki') {
    if (bakiCard) bakiCard.style.display = '';
    if (walkCard) walkCard.style.display = 'none';
    if (todayCard) todayCard.style.display = 'none';
    if (waitCard) waitCard.style.display = 'none';
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function getOrCreateCustomer(name, phone) {
  let customerId = null;
  if (phone && phone !== '0000000000') {
    const { data: existingCust } = await sb.from('customers').select('id').eq('phone', phone).limit(1);
    if (existingCust && existingCust.length) return existingCust[0].id;
  }
  let custRes = await sb.from('customers').insert([{ full_name: name, phone }]).select('id').single();
  if (custRes.error) {
    custRes = await sb.from('customers').insert([{ name, phone }]).select('id').single();
  }
  if (custRes.data) customerId = custRes.data.id;
  if (!customerId && allAppts && allAppts.length && allAppts[0].customer_id) {
    customerId = allAppts[0].customer_id;
  }
  return customerId;
}

function renderSmartBakiSummary() {
  const bakiWrap = document.getElementById('bakiTableWrap');
  const totalBadge = document.getElementById('totalBakiBadge');
  const topVal = document.getElementById('topBakiVal');
  const topCount = document.getElementById('topBakiCustCount');
  const navBaki = document.getElementById('navBakiAmt');
  if (!bakiWrap) return;

  const realBakiList = (allAppts || []).filter(a =>
    a.payment_status === 'unpaid' &&
    a.status !== 'cancelled' &&
    (String(a.booking_code || '').startsWith('BK-') || String(a.notes || '').includes('[BAKI]'))
  );

  const grouped = {};
  let grandTotal = 0;

  realBakiList.forEach(a => {
    const cName = (a.customer_name || a.name || 'Customer').trim();
    const cPhone = (a.customer_phone || a.phone || '').trim();
    const key = (cPhone && cPhone !== '0000000000') ? cPhone : cName.toLowerCase();
    const amt = Number(a.service_price || a.total_amount || a.amount || 0);
    const svc = String(a.notes || a.service_name || 'Grooming').replace('[BAKI]', '').trim();
    const dt = getApptDate(a);

    grandTotal += amt;
    if (!grouped[key]) {
      grouped[key] = { name: cName, phone: cPhone, total: 0, items: [], ids: [] };
    }
    grouped[key].total += amt;
    grouped[key].items.push(`${svc} (₹${amt} • ${dt})`);
    grouped[key].ids.push(a.id);
  });

  const customers = Object.values(grouped).sort((a, b) => b.total - a.total);

  if (totalBadge) totalBadge.textContent = `Total Baki: ₹${grandTotal}`;
  if (topVal) topVal.textContent = `₹${grandTotal}`;
  if (navBaki) navBaki.textContent = `₹${grandTotal}`;
  if (topCount) topCount.textContent = `${customers.length} customer(s) pending`;

  if (!customers.length) {
    bakiWrap.innerHTML = '<p style="color:var(--muted);font-size:13px;">अभी किसी कस्टमर पर कोई बकाया नहीं है / All accounts clear!</p>';
    return;
  }

  const rows = customers.map(c => {
    let waPh = String(c.phone || '').replace(/\D/g, '');
    if (waPh.length === 10) waPh = '91' + waPh;
    const summaryLines = c.items.join(', ');
    const waText = encodeURIComponent(
      `Namaste ${c.name} ji, GENT & CO Men's Grooming Studio mein aapka kul ₹${c.total} payment baki hai (${summaryLines}). Kripya jald clear karein. Dhanyawad!`
    );
    const waBtn = waPh.length >= 10
      ? `<a href="https://wa.me/${waPh}?text=${waText}" target="_blank" style="background:#25D366;color:#111;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;margin-right:6px;display:inline-block;">WhatsApp</a>`
      : '';
    const idsJson = encodeURIComponent(JSON.stringify(c.ids));

    return `
      <tr>
        <td>
          <strong>${c.name}</strong>
          <div style="font-size:11px;color:var(--muted);">${c.phone && c.phone !== '0000000000' ? c.phone : 'No Mobile'}</div>
        </td>
        <td style="font-size:12px;">${c.items.join('<br>')}</td>
        <td style="color:#991B1B;font-size:16px;font-weight:800;">₹${c.total}</td>
        <td>
          ${waBtn}
          <button type="button" onclick="clearCustomerBaki('${idsJson}', '${c.name}', ${c.total})" style="background:#065F46;color:#FFF;border:none;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">✓ All Paid</button>
        </td>
      </tr>
    `;
  }).join('');

  bakiWrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Customer</th>
          <th>Baki History (${customers.length} Clients)</th>
          <th>Total Due</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

window.clearCustomerBaki = async function (idsEncoded, name, total) {
  if (!confirm(`${name} का पूरा बकाया ₹${total} मिल गया है?`)) return;
