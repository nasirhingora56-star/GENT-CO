window.refreshSoloTools = async function () {
  const ovTab = document.getElementById('tab-overview');
  if (!ovTab) return;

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

    const waitCard = document.createElement('div');
    waitCard.className = 'card';
    waitCard.innerHTML = `<h3>🔔 Priority Waitlist</h3><div id="waitlistTableWrap"></div>`;
    ovTab.appendChild(waitCard);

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

      let customerId = null;
      const { data: existingCust } = await sb.from('customers').select('id').eq('phone', phone).limit(1);
      if (existingCust && existingCust.length) {
        customerId = existingCust[0].id;
      } else {
        let custRes = await sb.from('customers').insert([{ full_name: name, phone }]).select('id').single();
        if (custRes.error) {
          custRes = await sb.from('customers').insert([{ name, phone }]).select('id').single();
        }
        if (custRes.data) customerId = custRes.data.id;
      }

      if (!customerId && allAppts && allAppts.length && allAppts[0].customer_id) {
        customerId = allAppts[0].customer_id;
      }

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
        status: 'confirmed'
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
      if ('payment_method' in sample) payload.payment_method = sample.payment_method || 'cash';
      if ('payment_status' in sample && sample.payment_status) payload.payment_status = sample.payment_status;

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
  }

  const wkSel = document.getElementById('wkService');
  if (wkSel && allServices.length && wkSel.options.length !== allServices.length) {
    wkSel.innerHTML = allServices.map(s => `<option value="${s.id}">${s.name} (₹${s.price})</option>`).join('');
  }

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

window.alertWaitlistForAppt = async function (apptId) {
  const appt = (allAppts || []).find(a => a.id === apptId);
  const dt = appt ? getApptDate(appt) : '';
  if (!dt) return;
  const { data: wl } = await sb.from('waitlist').select('*').eq('preferred_date', dt).eq('status', 'waiting').order('created_at').limit(1);
  if (wl && wl.length) {
    const w = wl[0];
    let ph = String(w.customer_phone || '').replace(/\D/g, '');
    if (ph.length === 10) ph = '91' + ph;
    const msg = encodeURIComponent(`Good news ${w.customer_name}! A slot just opened up at GENT & CO on ${dt}. Book now: https://gent-co.vercel.app`);
    await sb.from('waitlist').update({ status: 'notified' }).eq('id', w.id);
    if (confirm(`Slot opened on ${dt}! ${w.customer_name} (${w.customer_phone}) is waiting. Send WhatsApp notification now?`)) {
      window.open(`https://wa.me/${ph}?text=${msg}`, '_blank');
    }
  }
};
                                                             
