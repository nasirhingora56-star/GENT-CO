const sb = window.supabaseClient || window.supabase.createClient('https://aeqjkkserdrygbhmdpyf.supabase.co', 'sb_publishable_7YoyWjfPmVnHu6HunpKzNg_EGu1d8vF');
let allAppts = [], svcMap = {}, settingId = null;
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
  makeQR();
  loadData();
  setInterval(checkTenMinReminders, 30000);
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
  const sList = svcs || [];
  svcMap = {}; sList.forEach(s => { svcMap[s.id] = s.name; });
  document.getElementById('servicesList').innerHTML = sList.length ? `<table><thead><tr><th>Service</th><th>Price</th><th>Duration</th><th>Action</th></tr></thead><tbody>${sList.map(s => `<tr><td><strong>${s.name}</strong><br><small>${s.description||''}</small></td><td>${fmtINR(s.price)}</td><td>${s.duration_minutes} mins</td><td><button class="btn-danger" onclick="delSvc('${s.id}')">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted);">No services added.</p>';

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
  document.getElementById('todayList').innerHTML = scheduleRows.length ? `<table><thead><tr><th>Date & Time</th><th>Client</th><th>Service</th><th>Amount</th><th>Status</th><th>Reminder</th></tr></thead><tbody>${scheduleRows.map(a => `<tr><td>${getApptDate(a)}<br><small>${fmt12(getApptTime(a))}</small></td><td><strong>${a.customer_name || a.name || '-'}</strong><br><small>${a.customer_phone || a.phone || ''}</small></td><td>${svcMap[a.service_id] || a.service_name || a.service || 'Service'}</td><td>${fmtINR(getApptAmt(a))}</td><td><span class="badge badge-${a.status || 'confirmed'}">${a.status || 'confirmed'}</span></td><td><a href="${buildReminderLink(a)}" target="_blank" style="background:#25D366;color:#111;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;display:inline-block;">WhatsApp 10m</a></td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted);">No appointments found yet.</p>';
  renderBookings();
  checkTenMinReminders();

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
  document.getElementById('sName').value = ''; document.getElementById('sPrice').value = ''; document.getElementById('sDesc').value = ''; loadData();
};
window.delSvc = async (id) => { await sb.from('services').delete().eq('id', id); loadData(); };
document.getElementById('addBlockBtn').onclick = async () => {
  const block_date = document.getElementById('bDate').value, is_full_day = document.getElementById('bType').value === 'full';
  if (!block_date) return;
  await sb.from('blocked_slots').insert([{ block_date, is_full_day, start_time: is_full_day ? '00:00:00' : document.getElementById('bStart').value + ':00', end_time: is_full_day ? '23:59:00' : document.getElementById('bEnd').value + ':00', reason: document.getElementById('bReason').value.trim() || 'Blocked' }]);
  loadData();
};
window.delBlock = async (id) => { await sb.from('blocked_slots').delete().eq('id', id); loadData(); };
document.getElementById('saveSetBtn').onclick = async () => {
  if (!settingId) return;
  await sb.from('salon_settings').update({ opening_time: document.getElementById('setOpen').value + ':00', closing_time: document.getElementById('setClose').value + ':00', weekly_holiday: parseInt(document.getElementById('setHol').value, 10), whatsapp_number: document.getElementById('setWa').value.trim().replace(/\D/g, ''), salon_address: document.getElementById('setAddr').value.trim() }).eq('id', settingId);
  alert('Studio Settings Saved!');
};
document.getElementById('csvBtn').onclick = () => {
  const rows = [['Code','Date','Time','Customer','Phone','Amount','Status'], ...allAppts.map(a => [getApptCode(a),getApptDate(a),getApptTime(a),a.customer_name||a.name,a.customer_phone||a.phone,getApptAmt(a),a.status])];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(v => `"${v||''}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = `GENT-CO-${todayIST()}.csv`; a.click();
};

function makeQR() {
  const box = document.getElementById('qrBox'), url = window.location.origin + '/';
  box.innerHTML = '';
  if (typeof QRCode !== 'undefined') new QRCode(box, { text: url, width: 200, height: 200, colorDark: '#2B1B12', colorLight: '#FFFFFF' });
  document.getElementById('qrUrl').textContent = url;
}

document.getElementById('dlQrBtn').onclick = () => {
  const c = document.querySelector('#qrBox canvas');
  if (!c) return;
  const p = document.createElement('canvas'); p.width = 600; p.height = 800;
  const ctx = p.getContext('2d');
  ctx.fillStyle = '#F7F3EB'; ctx.fillRect(0, 0, 600, 800);
  ctx.strokeStyle = '#C5A059'; ctx.lineWidth = 8; ctx.strokeRect(24, 24, 552, 752);
  ctx.fillStyle = '#2B1B12'; ctx.font = 'bold 38px Georgia,serif'; ctx.textAlign = 'center'; ctx.fillText('GENT & CO', 300, 110);
  ctx.fillStyle = '#8C6D3F'; ctx.font = '16px sans-serif'; ctx.fillText("MEN'S GROOMING STUDIO", 300, 142);
  ctx.fillStyle = '#2B1B12'; ctx.font = 'bold 24px Georgia,serif'; ctx.fillText('Scan to Book Your Chair', 300, 200);
  ctx.fillStyle = '#FFF'; ctx.fillRect(150, 235, 300, 300); ctx.strokeStyle = '#2B1B12'; ctx.lineWidth = 3; ctx.strokeRect(150, 235, 300, 300);
  ctx.drawImage(c, 175, 260, 250, 250);
  ctx.fillStyle = '#2B1B12'; ctx.font = '18px sans-serif'; ctx.fillText('1. Scan QR • 2. Pick Service & Slot', 300, 605); ctx.fillText('3. Instant WhatsApp Confirmation', 300, 638);
  ctx.fillStyle = '#8C6D3F'; ctx.font = 'bold 16px sans-serif'; ctx.fillText('Pay via UPI or Cash at Studio', 300, 695);
  const a = document.createElement('a'); a.download = 'GENT-CO-QR-Poster.png'; a.href = p.toDataURL('image/png'); a.click();
};

(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (session) enterDashboard(session.user.email);
})();
  
