const sb = window.supabaseClient || window.supabase.createClient('https://aeqjkkserdrygbhmdpyf.supabase.co', 'sb_publishable_7YoyWjfPmVnHu6HunpKzNg_EGu1d8vF');
let allAppts = [], allServices = [], svcMap = {}, settingId = null;
const notifiedIds = new Set();

function fmtINR(v) { return '₹' + Number(v || 0).toLocaleString('en-IN'); }
function fmt12(t) {
  if (!t) return '';
  if (t.includes('AM') || t.includes('PM')) return t;
  const [hS, mS] = t.split(':');
  let h = parseInt(hS, 10);
  if (isNaN(h)) return t;
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mS} ${ap}`;
}
function todayIST() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); }
function nowTimeHHMM() {
  return new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
}

function getApptDate(a) { return a.appointment_date || a.booking_date || a.date || (a.created_at || '').slice(0, 10); }
function getApptTime(a) { return a.appointment_time || a.start_time || a.time_slot || a.slot_time || ''; }
function getApptAmt(a) { return Number(a.total_amount ?? a.amount ?? a.price ?? a.service_price ?? 0); }
function getApptCode(a) { return a.booking_code || a.reference_code || (a.id ? String(a.id).slice(0, 8).toUpperCase() : '-'); }

function buildReminderLink(a) {
  let phone = String(a.customer_phone || a.phone || '').replace(/\D/g, '');
  if (phone.length === 10) phone = '91' + phone;
  const name = a.customer_name || a.name || 'Guest';
  const svc = svcMap[a.service_id] || a.service_name || a.service || 'Grooming Session';
  const timeStr = fmt12(getApptTime(a));
  const msg = `Hello ${name}, gentle reminder from *GENT & CO*! Your *${svc}* appointment is in 10 minutes at *${timeStr}*. Your chair is getting ready!`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (e) {}
}

function checkTenMinReminders() {
  if (!allAppts.length) return;
  const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const today = todayIST();

  allAppts.forEach(a => {
    if (getApptDate(a) !== today) return;
    if (a.status === 'cancelled' || a.status === 'completed') return;
    if (notifiedIds.has(a.id)) return;

    const rawTime = getApptTime(a);
    if (!rawTime) return;
    const parts = rawTime.split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (isNaN(h) || isNaN(m)) return;

    const apptDateObj = new Date(nowIST);
    apptDateObj.setHours(h, m, 0, 0);
    const diffMins = (apptDateObj - nowIST) / 60000;

    if (diffMins > 0 && diffMins <= 10) {
      notifiedIds.add(a.id);
      playBeep();
      showReminderBanner(a, Math.ceil(diffMins));
    }
  });
}

function showReminderBanner(a, minsLeft) {
  let banner = document.getElementById('reminderAlertBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'reminderAlertBanner';
    banner.style.cssText = 'position:fixed;bottom:18px;left:18px;right:18px;max-width:480px;margin:0 auto;background:#2B1B12;color:#FFF;border:2px solid #C5A059;border-radius:14px;padding:16px 18px;z-index:9999;box-shadow:0 12px 30px rgba(0,0,0,0.4);';
    document.body.appendChild(banner);
  }
  const name = a.customer_name || a.name || 'Customer';
  const svc = svcMap[a.service_id] || a.service_name || 'Appointment';
  const waUrl = buildReminderLink(a);
  banner.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
      <div>
        <div style="font-size:11px;letter-spacing:1.5px;color:#C5A059;font-weight:700;">⏰ ${minsLeft} MIN REMINDER</div>
        <div style="font-size:15px;font-weight:700;margin-top:2px;">${name} • ${fmt12(getApptTime(a))}</div>
        <div style="font-size:12px;color:#E5DDD0;">${svc}</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <a href="${waUrl}" target="_blank" style="background:#25D366;color:#111;padding:10px 14px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap;">Send WhatsApp</a>
        <button type="button" onclick="this.closest('#reminderAlertBanner').remove()" style="background:transparent;border:1px solid #888;color:#FFF;padding:8px 10px;border-radius:8px;cursor:pointer;">✕</button>
      </div>
    </div>
  `;
}

// --- Quick Walk-In & Waitlist Card on Overview ---
function injectSoloTools() {
  const ovTab = document.getElementById('tab-overview');
  if (!ovTab || document.getElementById('soloQuickWalkinCard')) return;

  const walkCard = document.createElement('div');
  walkCard.id = 'soloQuickWalkinCard';
  walkCard.className = 'card';
  walkCard.style.borderTop = '3px solid #C5A059';
  walkCard.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
      <h3 style="margin:0;">⚡ Quick Walk-In Entry</h3>
      <span style="font-size:11px;color:#065F46;background:#D1FAE5;padding:4px 10px;border-radius:20px;font-weight:700;">● AUTO-SYNC ON (15s)</span>
    </div>
    <div class="grid-form">
      <div class="fg"><label>Client Name</label><input type="text" id="wkName" placeholder="Walk-in Guest" /></div>
      <div class="fg"><label>Mobile (Optional)</label><input type="tel" id="wkPhone" maxlength="10" placeholder="9876543210" /></div>
      <div class="fg"><label>Service</label><select id="wkService"></select></div>
      <div class="fg"><label>Time</label><input type="time" id="wkTime" value="${nowTimeHHMM()}" /></div>
      <button type="button" id="wkSaveBtn" class="btn">+ ADD & BLOCK SLOT</button>
    </div>
  `;

  const todayCard = document.getElementById('todayList')?.closest('.card');
  if (todayCard) ovTab.insertBefore(walkCard, todayCard);
  else ovTab.appendChild(walkCard);

  const waitCard = document.createElement('div');
  waitCard.className = 'card';
  waitCard.innerHTML = `<h3>🔔 Priority Waitlist (Waiting for Cancellations)</h3><div id="waitlistTableWrap"></div>`;
  ovTab.appendChild(waitCard);

  document.getElementById('wkSaveBtn').onclick = async () => {
    const name = document.getElementById('wkName').value.trim() || 'Walk-in Guest';
    const phone = document.getElementById('wkPhone').value.trim() || '0000000000';
    const svcId = document.getElementById('wkService').value;
    const svc = allServices.find(s => String(s.id) === String(svcId));
    const timeVal = document.getElementById('wkTime').value || nowTimeHHMM();
    const code = 'WK-' + Math.floor(1000 + Math.random() * 9000);

    const payload = {
      booking_code: code,
      customer_name: name,
      customer_phone: phone,
      service_id: svc ? svc.id : null,
      appointment_date: todayIST(),
      appointment_time: timeVal + ':00',
      total_amount: svc ? Number(svc.price) : 0,
      status: 'confirmed'
    };

    const { error } = await sb.from('appointments').insert([payload]);
    if (error) {
      // Fallback if schema uses booking_date / start_time
      await sb.from('appointments').insert([{
        booking_code: code,
        customer_name: name,
        customer_phone: phone,
        service_id: svc ? svc.id : null,
        booking_date: todayIST(),
        start_time: timeVal + ':00',
        total_amount: svc ? Number(svc.price) : 0,
        status: 'confirmed'
      }]);
    }
    document.getElementById('wkName').value = '';
    document.getElementById('wkPhone').value = '';
    loadData();
  };
}

document.getElementById('signBtn').onclick = async () => {
  const btn = document.getElementById('signBtn'), err = document.getElementById('errBox');
  err.style.display = 'none'; btn.textContent = 'SIGNING IN...';
  const { data, error } = await sb.auth.signInWithPassword({ email: document.getElementById('em').value.trim(), password: document.getElementById('pw').value });
  btn.textContent = 'SIGN IN TO STUDIO';
  if (error) { err.textContent = error.message; err.style.display = 'block'; return; }
  if (data && data.session) enterDashboard(data.session.user.email);
};

function enterDashboard(email) {
  document.getElementById('ownerLabel').textContent = `Signed in as GENT & CO Owner (${email})`;
  document.getElementById('loginSec').style.display = 'none';
  document.getElementById('dashWrap').style.display = 'block';
  injectSoloTools();
  makeQR();
  loadData();
  setInterval(() => {
    if (document.getElementById('dashWrap').style.display !== 'none') loadData();
  }, 15000);
}

document.getElementById('outBtn').onclick = async () => {
  await sb.auth.signOut();
  document.getElementById('dashWrap').style.display = 'none';
  document.getElementById('loginSec').style.display = 'flex';
};

document.querySelectorAll('.nav-tab').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab').forEach(t => t.style.display = 'none');
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-' + btn.dataset.t).style.display = 'block';
    btn.classList.add('active');
  };
});

document.getElementById('refBtn').onclick = loadData;

async function loadData() {
  const { data: svcs } = await sb.from('services').select('*').order('created_at', { ascending: true });
  allServices = svcs || [];
  svcMap = {}; allServices.forEach(s => { svcMap[s.id] = s.name; });

  const wkSel = document.getElementById('wkService');
  if (wkSel && allServices.length && wkSel.options.length !== allServices.length) {
    wkSel.innerHTML = allServices.map(s => `<option value="${s.id}">${s.name} (₹${s.price})</option>`).join('');
  }

  document.getElementById('servicesList').innerHTML = allServices.length ? `<table><thead><tr><th>Service</th><th>Price</th><th>Duration</th><th>Action</th></tr></thead><tbody>${allServices.map(s => `<tr><td><strong>${s.name}</strong><br><small>${s.description||''}</small></td><td>${fmtINR(s.price)}</td><td>${s.duration_minutes} mins</td><td><button class="btn-danger" onclick="delSvc('${s.id}')">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted);">No services added.</p>';

  const { data: appts, error: apptErr } = await sb.from('appointments').select('*').order('created_at', { ascending: false });
  if (apptErr) { document.getElementById('todayList').innerHTML = `<p style="color:#B00020;">Database Error: ${apptErr.message}</p>`; return; }
  allAppts = appts || [];
  const today = todayIST(), mPrefix = today.slice(0, 7);
  const tAppts = allAppts.filter(a => getApptDate(a) === today && a.status !== 'cancelled');

  document.getElementById('kToday').textContent = tAppts.length;
  document.getElementById('kTodayRev').textContent = fmtINR(tAppts.filter(a => a.status === 'completed').reduce((s, a) => s + getApptAmt(a), 0));
  document.getElementById('kMonthRev').textContent = fmtINR(allAppts.filter(a => getApptDate(a).startsWith(mPrefix) && a.status === 'completed').reduce((s, a) => s + getApptAmt(a), 0));
  document.getElementById('kTotal').textContent = allAppts.length;
  document.getElementById('kPend').textContent = allAppts.filter(a => !a.status || a.status === 'pending' || a.status === 'confirmed').length;
  document.getElementById('kDone').textContent = allAppts.filter(a => a.status === 'completed').length;
  document.getElementById('kCanc').textContent = allAppts.filter(a => a.status === 'cancelled').length;

  const scheduleRows = tAppts.length ? tAppts : allAppts.slice(0, 10);
  document.getElementById('todayList').innerHTML = scheduleRows.length ? `<table><thead><tr><th>Date & Time</th><th>Client</th><th>Service</th><th>Amount</th><th>Quick Action</th></tr></thead><tbody>${scheduleRows.map(a => `<tr><td>${getApptDate(a)}<br><small>${fmt12(getApptTime(a))}</small></td><td><strong>${a.customer_name || a.name || '-'}</strong><br><small>${a.customer_phone || a.phone || ''}</small></td><td>${svcMap[a.service_id] || a.service_name || a.service || 'Service'}</td><td>${fmtINR(getApptAmt(a))}</td><td style="display:flex;gap:6px;flex-wrap:wrap;">${a.status !== 'completed' ? `<button type="button" onclick="setStatus('${a.id}','completed')" style="background:#065F46;color:#FFF;border:none;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">✓ Done & Paid</button>` : '<span class="badge badge-completed">Paid</span>'} <a href="${buildReminderLink(a)}" target="_blank" style="background:#25D366;color:#111;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;">WhatsApp 10m</a></td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted);">No appointments found yet.</p>';
  renderBookings();
  checkTenMinReminders();

  // Load Waitlist
  const wlWrap = document.getElementById('waitlistTableWrap');
  if (wlWrap) {
    const { data: wlData } = await sb.from('waitlist').select('*').eq('status', 'waiting').order('created_at', { ascending: true });
    wlWrap.innerHTML = (wlData && wlData.length) ? `<table><thead><tr><th>Date</th><th>Name</th><th>Phone</th><th>Action</th></tr></thead><tbody>${wlData.map(w => {
      let ph = String(w.customer_phone || '').replace(/\D/g, '');
      if (ph.length === 10) ph = '91' + ph;
      const msg = encodeURIComponent(`Good news ${w.customer_name}! A slot just opened up at GENT & CO on ${w.preferred_date}. Book now: https://gent-co.vercel.app`);
      return `<tr><td>${w.preferred_date}</td><td><strong>${w.customer_name}</strong></td><td>${w.customer_phone}</td><td><a href="https://wa.me/${ph}?text=${msg}" target="_blank" onclick="markWlDone('${w.id}')" style="background:#25D366;color:#111;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;">Send Slot Alert</a></td></tr>`;
    }).join('')}</tbody></table>` : '<p style="color:var(--muted);">No customers currently waiting.</p>';
  }

  const done = allAppts.filter(a => a.status === 'completed');
  document.getElementById('paymentsList').innerHTML = done.length ? `<table><thead><tr><th>Code</th><th>Date</th><th>Customer</th><th>Amount</th></tr></thead><tbody>${done.map(p => `<tr><td>${getApptCode(p)}</td><td>${getApptDate(p)}</td><td>${p.customer_name || p.name || '-'}</td><td><strong>${fmtINR(getApptAmt(p))}</strong></td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted);">No completed payments yet.</p>';

  const { data: custs } = await sb.from('customers').select('*').order('created_at', { ascending: false });
  document.getElementById('customersList').innerHTML = (custs && custs.length) ? `<table><thead><tr><th>Name</th><th>Phone</th><th>Visits</th><th>Total Spend</th></tr></thead><tbody>${custs.map(c => `<tr><td><strong>${c.full_name || c.name || '-'}</strong></td><td>${c.phone || '-'}</td><td>${c.total_visits || 1}</td><td>${fmtINR(c.total_spent || 0)}</td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted);">No customers recorded yet.</p>';

  const { data: blks } = await sb.from('blocked_slots').select('*').order('created_at', { ascending: false });
  document.getElementById('blocksList').innerHTML = (blks && blks.length) ? `<table><thead><tr><th>Date</th><th>Time</th><th>Reason</th><th>Action</th></tr></thead><tbody>${blks.map(b => `<tr><td>${b.block_date || b.date || '-'}</td><td>${b.is_full_day?'Full Day':`${fmt12(b.start_time)} - ${fmt12(b.end_time)}`}</td><td>${b.reason||'-'}</td><td><button class="btn-danger" onclick="delBlock('${b.id}')">Unblock</button></td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted);">No blocked slots.</p>';

  const { data: st } = await sb.from('salon_settings').select('*').limit(1).single();
  if (st) {
    settingId = st.id;
    document.getElementById('setOpen').value = (st.opening_time || '08:00').slice(0, 5);
    document.getElementById('setClose').value = (st.closing_time || '20:00').slice(0, 5);
    document.getElementById('setHol').value = String(st.weekly_holiday ?? 6);
    document.getElementById('setWa').value = (st.whatsapp_number || '916353088311').replace(/^\+/, '');
    document.getElementById('setAddr').value = st.salon_address || '';
  }
}

window.markWlDone = async (id) => { await sb.from('waitlist').update({ status: 'notified' }).eq('id', id); setTimeout(loadData, 500); };

function renderBookings() {
  const d = document.getElementById('fDate').value, st = document.getElementById('fStatus').value, q = document.getElementById('fSearch').value.trim().toLowerCase();
  const list = allAppts.filter(a => (!d || getApptDate(a) === d) && (st === 'all' || (a.status || 'confirmed') === st) && (!q || `${getApptCode(a)} ${a.customer_name||a.name||''} ${a.customer_phone||a.phone||''}`.toLowerCase().includes(q)));
  document.getElementById('bookingsList').innerHTML = list.length ? `<table><thead><tr><th>Code</th><th>Date & Time</th><th>Customer</th><th>Service</th><th>Status</th><th>Update</th><th>Notify</th></tr></thead><tbody>${list.map(a => `<tr><td><strong>${getApptCode(a)}</strong></td><td>${getApptDate(a)}<br><small>${fmt12(getApptTime(a))}</small></td><td>${a.customer_name || a.name || '-'}<br><small>${a.customer_phone || a.phone || ''}</small></td><td>${svcMap[a.service_id] || a.service_name || a.service || '-'}<br><strong>${fmtINR(getApptAmt(a))}</strong></td><td><span class="badge badge-${a.status || 'confirmed'}">${a.status || 'confirmed'}</span></td><td><select onchange="setStatus('${a.id}',this.value)"><option value="confirmed" ${(a.status||'confirmed')==='confirmed'?'selected':''}>Confirmed</option><option value="completed" ${a.status==='completed'?'selected':''}>Completed (Paid)</option><option value="cancelled" ${a.status==='cancelled'?'selected':''}>Cancelled</option></select></td><td><a href="${buildReminderLink(a)}" target="_blank" style="background:#25D366;color:#111;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;display:inline-block;">WhatsApp</a></td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted);">No bookings found.</p>';
}

['fDate','fStatus','fSearch'].forEach(id => document.getElementById(id).addEventListener('input', renderBookings));

window.setStatus = async (id, status) => {
  await sb.from('appointments').update({ status }).eq('id', id);
  if (status === 'cancelled') {
    const appt = allAppts.find(a => a.id === id);
    const dt = appt ? getApptDate(appt) : '';
    if (dt) {
      const { data: wl } = await sb.from('waitlist').select('*').eq('preferred_date', dt).eq('status', 'waiting').order('created_at').limit(1);
      if (wl && wl.length) {
        const w = wl[0];
        let ph = String(w.customer_phone || '').replace(/\D/g, '');
        if (ph.length === 10) ph = '91' + ph;
        const msg = encodeURIComponent(`Good news ${w.customer_name}! A slot just opened up at GENT & CO on ${dt} (${fmt12(getApptTime(appt))}). Book now: https://gent-co.vercel.app`);
        await sb.from('waitlist').update({ status: 'notified' }).eq('id', w.id);
        if (confirm(`Slot opened on ${dt}! ${w.customer_name} (${w.customer_phone}) is waiting. Send WhatsApp notification now?`)) {
          window.open(`https://wa.me/${ph}?text=${msg}`, '_blank');
        }
      }
    }
  }
  loadData();
};

document.getElementById('addSvcBtn').onclick = async () => {
  const name = document.getElementById('sName').value.trim(), price = Number(document.getElementById('sPrice').value), duration_minutes = Number(document.getElementById('sDur').value || 30), description = document.getElementById('sDesc').value.trim();
  if (!name) return;
  await sb.from('services').insert([{ name, price, duration_minutes, description, is_active: true }]);
  document.getElementById('sName').value = ''; document.g
