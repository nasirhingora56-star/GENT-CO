(function () {
  const SB_URL = 'https://aeqjkkserdrygbhmdpyf.supabase.co';
  const SB_KEY = 'sb_publishable_7YoyWjfPmVnHu6HunpKzNg_EGu1d8vF';
  let remTimer = null;

  function getSb() {
    if (window.supabaseClient) return window.supabaseClient;
    if (window.supabase) return window.supabase.createClient(SB_URL, SB_KEY);
    return null;
  }

  function buildApptDate(dateStr, time12Str) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const m12 = time12Str.trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!m12) return null;
    let hh = parseInt(m12[1], 10);
    const mm = parseInt(m12[2], 10);
    const ap = m12[3].toUpperCase();
    if (ap === 'PM' && hh < 12) hh += 12;
    if (ap === 'AM' && hh === 12) hh = 0;
    return new Date(y, m - 1, d, hh, mm, 0);
  }

  async function cancelAppointmentByCode(bookingId, phone, statusTargetEl) {
    const sb = getSb();
    if (!sb) {
      statusTargetEl.innerHTML = '<span style="color:#FCA5A5;">Database not connected. Refresh page.</span>';
      return;
    }
    const cleanCode = bookingId.trim().toUpperCase();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!cleanCode || cleanPhone.length < 10) {
      statusTargetEl.innerHTML = '<span style="color:#FCA5A5;">Please enter valid Booking ID and 10-digit Mobile.</span>';
      return;
    }

    statusTargetEl.innerHTML = '<span style="color:#FDE68A;">Cancelling reservation...</span>';

    const { data, error } = await sb
      .from('appointments')
      .select('*')
      .ilike('booking_code', cleanCode);

    if (error || !data || !data.length) {
      statusTargetEl.innerHTML = '<span style="color:#FCA5A5;">Booking ID not found. Check ID and try again.</span>';
      return;
    }

    const appt = data.find(a => String(a.customer_phone || a.phone || '').replace(/\D/g, '').endsWith(cleanPhone));
    if (!appt) {
      statusTargetEl.innerHTML = '<span style="color:#FCA5A5;">Mobile number does not match this Booking ID.</span>';
      return;
    }

    if (appt.status === 'cancelled') {
      statusTargetEl.innerHTML = '<span style="color:#FDE68A;">This appointment is already cancelled.</span>';
      return;
    }

    const { error: updErr } = await sb
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('id', appt.id);

    if (updErr) {
      statusTargetEl.innerHTML = `<span style="color:#FCA5A5;">Error: ${updErr.message}</span>`;
      return;
    }

    if (remTimer) clearInterval(remTimer);
    const waCancelMsg = encodeURIComponent(`Hello GENT & CO, I have cancelled my appointment (Booking ID: ${cleanCode}, Name: ${appt.customer_name || 'Guest'}).`);
    statusTargetEl.innerHTML = `
      <div style="background:#7F1D1D;color:#FEE2E2;padding:12px;border-radius:10px;margin-top:8px;">
        <strong>✕ Appointment Cancelled (${cleanCode})</strong><br>
        <small>Your slot has been released.</small><br>
        <a href="https://wa.me/916353088311?text=${waCancelMsg}" target="_blank" style="display:inline-block;margin-top:8px;background:#25D366;color:#111;padding:7px 14px;border-radius:6px;font-size:12px;font-weight:700;text-decoration:none;">Notify Studio on WhatsApp</a>
      </div>
    `;
  }

  function injectLiveReminder(waBtn) {
    if (document.getElementById('autoRemBadge')) return;

    const pageText = document.body.innerText || '';
    const dtMatch = pageText.match(/(\d{4}-\d{2}-\d{2})\s+at\s+(\d{1,2}:\d{2}\s*[AP]M)/i);
    if (!dtMatch) return;

    const apptTime = buildApptDate(dtMatch[1], dtMatch[2]);
    if (!apptTime) return;

    const idMatch = pageText.match(/Booking ID[\s:]+([A-Z0-9-]+)/i);
    const phoneMatch = pageText.match(/Mobile[\s:]+(\d{10,12})/i);
    const nameMatch = pageText.match(/Guest Name[\s:]+([^\n\r]+)/i);
    const svcMatch = pageText.match(/Service[\s:]+([^\n\r]+)/i);

    const bookingCode = idMatch ? idMatch[1].trim() : '';
    const guestPhone = phoneMatch ? phoneMatch[1].trim() : '';
    const customerName = nameMatch ? nameMatch[1].trim() : 'Guest';
    const serviceName = svcMatch ? svcMatch[1].trim() : 'Grooming Session';

    const delayMs = (apptTime.getTime() - 10 * 60000) - Date.now();
    if ('Notification' in window && Notification.permission !== 'denied') {
      Notification.requestPermission().then(perm => {
        if (perm === 'granted' && delayMs > 0 && delayMs < 86400000) {
          setTimeout(() => {
            new Notification('GENT & CO • 10 Mins Left', {
              body: `Hi ${customerName}, your ${serviceName} chair is ready in 10 minutes!`
            });
          }, delayMs);
        }
      });
    }

    const pad = n => String(n).padStart(2, '0');
    const fmtCal = dt => `${dt.getFullYear()}${pad(dt.getMonth()+1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
    const endTime = new Date(apptTime.getTime() + 30 * 60000);
    const calUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('GENT & CO - ' + serviceName)}&dates=${fmtCal(apptTime)}/${fmtCal(endTime)}&details=${encodeURIComponent('Grooming appointment at GENT & CO. Auto reminder 10 mins prior.')}`;

    const box = document.createElement('div');
    box.id = 'autoRemBadge';
    box.style.cssText = 'margin-top:16px;padding:16px;background:#2B1B12;color:#FFF;border:2px solid #C5A059;border-radius:12px;text-align:center;width:100%;';
    box.innerHTML = `
      <div style="font-size:11px;letter-spacing:1.8px;color:#C5A059;font-weight:700;text-transform:uppercase;">🔔 10-Min Auto Reminder Active</div>
      <div id="liveCountdownText" style="font-size:24px;font-weight:700;margin:6px 0;letter-spacing:1px;color:#F7F3EB;">Starting...</div>
      <div id="reminderStatusLine" style="font-size:12px;color:#E5DDD0;margin-bottom:12px;">Alert triggers automatically 10 mins before ${dtMatch[2]}</div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
        <a href="${calUrl}" target="_blank" style="display:inline-block;background:#C5A059;color:#2B1B12;padding:10px 16px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;">📅 Sync Phone Alarm (10m)</a>
        ${bookingCode ? `<button type="button" id="quickCancelBtn" style="background:transparent;color:#FCA5A5;border:1px solid #FCA5A5;padding:10px 16px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">✕ Cancel Booking</button>` : ''}
      </div>
      <div id="quickCancelResult" style="margin-top:10px;font-size:13px;"></div>
    `;

    const btnRow = waBtn.parentElement;
    btnRow.parentElement.insertBefore(box, btnRow.nextSibling);

    const qBtn = document.getElementById('quickCancelBtn');
    if (qBtn) {
      qBtn.onclick = () => {
        if (!confirm(`Cancel your booking ${bookingCode}?`)) return;
        cancelAppointmentByCode(bookingCode, guestPhone, document.getElementById('quickCancelResult'));
      };
    }

    if (remTimer) clearInterval(remTimer);
    let fired = false;

    remTimer = setInterval(() => {
      const diff = apptTime.getTime() - Date.now();
      const cdEl = document.getElementById('liveCountdownText');
      const stEl = document.getElementById('reminderStatusLine');
      if (!cdEl) return;

      if (diff <= 0) {
        cdEl.textContent = 'CHAIR READY NOW';
        stEl.textContent = 'Your GENT & CO appointment time has arrived!';
        clearInterval(remTimer);
        return;
      }

      const hrs = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      cdEl.textContent = `${pad(hrs)}h : ${pad(mins)}m : ${pad(secs)}s`;

      if (diff <= 10 * 60000 && !fired) {
        fired = true;
        box.style.background = '#1E3A2F';
        stEl.innerHTML = '<strong style="color:#6EE7B7;">⏰ 10-MINUTE ALERT SENT!</strong>';
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('GENT & CO • 10 Mins Left', {
            body: `Hi ${customerName}, your ${serviceName} appointment starts in 10 minutes!`
          });
        }
      }
    }, 1000);
  }

  // --- Standalone "Cancel / Manage Booking" Bar at Bottom of Website ---
  function injectCancelBar() {
    if (document.getElementById('gentCancelBar')) return;
    const bar = document.createElement('section');
    bar.id = 'gentCancelBar';
    bar.style.cssText = 'max-width:520px;margin:30px auto 50px;padding:22px;background:#FFFFFF;border:1px solid #E5DDD0;border-top:3px solid #C5A059;border-radius:14px;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,0.06);';
    bar.innerHTML = `
      <div style="font-size:11px;letter-spacing:2px;color:#8C6D3F;font-weight:700;text-transform:uppercase;">ALREADY BOOKED?</div>
      <h3 style="font-size:22px;color:#2B1B12;margin:4px 0 6px;">Cancel Your Appointment</h3>
      <p style="font-size:13px;color:#6E5D52;margin-bottom:14px;">Enter your Booking ID & Mobile Number to release your slot</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
        <input type="text" id="lookupCancelId" placeholder="Booking ID (e.g. GC-261202-5824)" style="flex:1;min-width:170px;padding:10px 12px;border:1px solid #D5CBBF;border-radius:8px;font-size:13px;" />
        <input type="tel" id="lookupCancelPhone" placeholder="10-digit Mobile" style="flex:1;min-width:140px;padding:10px 12px;border:1px solid #D5CBBF;border-radius:8px;font-size:13px;" />
        <button type="button" id="lookupCancelBtn" style="background:#9E2A2B;color:#FFF;border:none;padding:10px 18px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">CANCEL SLOT</button>
      </div>
      <div id="lookupCancelStatus" style="margin-top:10px;font-size:13px;"></div>
    `;
    document.body.appendChild(bar);

    document.getElementById('lookupCancelBtn').onclick = () => {
      const code = document.getElementById('lookupCancelId').value;
      const phone = document.getElementById('lookupCancelPhone').value;
      cancelAppointmentByCode(code, phone, document.getElementById('lookupCancelStatus'));
    };
  }

  window.addEventListener('DOMContentLoaded', injectCancelBar);
  if (document.readyState !== 'loading') injectCancelBar();

  setInterval(() => {
    const btns = document.querySelectorAll('a, button');
    for (const el of btns) {
      if ((el.textContent || '').toUpperCase().includes('SEND CONFIRMATION ON WHATSAPP')) {
        injectLiveReminder(el);
        break;
      }
    }
  }, 500);
})();
                                                   
