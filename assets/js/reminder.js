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

  // Check if someone is waiting for the cancelled date and build WhatsApp alert link
  async function findWaitlistMatch(dateStr, timeStr) {
    const sb = getSb();
    if (!sb || !dateStr) return null;
    const { data } = await sb
      .from('waitlist')
      .select('*')
      .eq('preferred_date', dateStr)
      .eq('status', 'waiting')
      .order('created_at', { ascending: true })
      .limit(1);

    if (!data || !data.length) return null;
    const w = data[0];
    let phone = String(w.customer_phone || '').replace(/\D/g, '');
    if (phone.length === 10) phone = '91' + phone;
    const slotInfo = timeStr ? ` (${timeStr})` : '';
    const msg = `Good news ${w.customer_name}! A slot just opened up at *GENT & CO* on *${dateStr}*${slotInfo}. Book now before it fills: https://gent-co.vercel.app`;
    return {
      id: w.id,
      name: w.customer_name,
      phone: w.customer_phone,
      waLink: `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    };
  }

  window.markWaitlistNotified = async function (waitlistId) {
    const sb = getSb();
    if (!sb || !waitlistId) return;
    await sb.from('waitlist').update({ status: 'notified' }).eq('id', waitlistId);
  };

  // Cancel directly by appointment ID + check waitlist immediately
  window.cancelByApptId = async function (apptId, code, guestName, targetElId, apptDate = '', apptTime = '') {
    const targetEl = document.getElementById(targetElId);
    const sb = getSb();
    if (!sb) return;
    if (targetEl) targetEl.innerHTML = '<span style="color:#8C6D3F;">Cancelling & checking waitlist...</span>';

    const { error } = await sb
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('id', apptId);

    if (error) {
      if (targetEl) targetEl.innerHTML = `<span style="color:#B00020;">Error: ${error.message}</span>`;
      return;
    }

    if (remTimer) clearInterval(remTimer);
    const waitMatch = await findWaitlistMatch(apptDate, apptTime);
    const waCancelMsg = encodeURIComponent(`Hello GENT & CO, I have cancelled my appointment (ID: ${code}, Name: ${guestName}).`);

    if (targetEl) {
      targetEl.innerHTML = `
        <div style="background:#FEE2E2;color:#991B1B;padding:12px;border-radius:10px;margin-top:8px;text-align:center;">
          <strong>✕ Appointment Cancelled (${code})</strong><br>
          <small>Your slot is now released.</small><br>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:8px;">
            <a href="https://wa.me/916353088311?text=${waCancelMsg}" target="_blank" style="background:#25D366;color:#111;padding:7px 12px;border-radius:6px;font-size:12px;font-weight:700;text-decoration:none;">Notify Studio</a>
            ${waitMatch ? `<a href="${waitMatch.waLink}" target="_blank" onclick="window.markWaitlistNotified('${waitMatch.id}')" style="background:#2B1B12;color:#C5A059;padding:7px 12px;border-radius:6px;font-size:12px;font-weight:700;text-decoration:none;">📲 Alert Next Waiting (${waitMatch.name})</a>` : ''}
          </div>
        </div>
      `;
    }
  };

  async function findBookingsByMobile(rawPhone, statusTargetEl) {
    const sb = getSb();
    if (!sb) {
      statusTargetEl.innerHTML = '<span style="color:#B00020;">Database connecting... Try again in 2 seconds.</span>';
      return;
    }
    const cleanPhone = rawPhone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      statusTargetEl.innerHTML = '<span style="color:#B00020;">Please enter a valid 10-digit Mobile Number.</span>';
      return;
    }

    statusTargetEl.innerHTML = '<span style="color:#8C6D3F;">Searching your bookings...</span>';

    const { data, error } = await sb
      .from('appointments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      statusTargetEl.innerHTML = `<span style="color:#B00020;">Error: ${error.message}</span>`;
      return;
    }

    const matches = (data || []).filter(a => {
      const dbPhone = String(a.customer_phone || a.phone || '').replace(/\D/g, '');
      const isActive = a.status !== 'cancelled' && a.status !== 'completed';
      return dbPhone.endsWith(cleanPhone) && isActive;
    });

    if (!matches.length) {
      statusTargetEl.innerHTML = '<span style="color:#6E5D52;">No active bookings found for this mobile number.</span>';
      return;
    }

    statusTargetEl.innerHTML = matches.map((a, idx) => {
      const code = a.booking_code || String(a.id).slice(0, 8).toUpperCase();
      const dt = a.appointment_date || a.booking_date || a.date || '';
      const tm = a.appointment_time || a.start_time || '';
      const name = a.customer_name || a.name || 'Guest';
      const boxId = `mobCancelRes_${idx}`;
      return `
        <div id="${boxId}" style="margin-top:10px;padding:12px;background:#FAF8F5;border:1px solid #D5CBBF;border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;">
          <div>
            <div style="font-size:13px;font-weight:700;color:#2B1B12;">${name} • ${code}</div>
            <div style="font-size:12px;color:#6E5D52;">${dt} ${tm ? 'at ' + tm : ''}</div>
          </div>
          <button type="button" onclick="if(confirm('Cancel booking ${code}?')) window.cancelByApptId('${a.id}','${code}','${name.replace(/'/g, '')}','${boxId}','${dt}','${tm}')" style="background:#9E2A2B;color:#FFF;border:none;padding:9px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">✕ CANCEL</button>
        </div>
      `;
    }).join('');
  }

  // --- Auto-Show Waitlist Form When "No available slots remaining" Appears ---
  function watchNoSlotsWaitlist() {
    const pageText = document.body.innerText || '';
    const hasNoSlots = pageText.includes('No available slots remaining');
    const existingBox = document.getElementById('gentWaitlistBox');

    if (!hasNoSlots) {
      if (existingBox) existingBox.remove();
      return;
    }
    if (existingBox) return;

    const paragraphs = document.querySelectorAll('p, div, span');
    let targetMsgEl = null;
    for (const el of paragraphs) {
      if (el.children.length === 0 && (el.textContent || '').includes('No available slots remaining')) {
        targetMsgEl = el;
        break;
      }
    }
    if (!targetMsgEl) return;

    const dateInput = document.querySelector('input[type="date"]');
    const defaultDate = dateInput ? dateInput.value : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

    const box = document.createElement('div');
    box.id = 'gentWaitlistBox';
    box.style.cssText = 'margin-top:14px;padding:16px;background:#2B1B12;color:#FFF;border:2px solid #C5A059;border-radius:12px;text-align:center;';
    box.innerHTML = `
      <div style="font-size:11px;letter-spacing:1.8px;color:#C5A059;font-weight:700;text-transform:uppercase;">🔔 SLOT FULL? JOIN WAITLIST</div>
      <p style="font-size:12px;color:#E5DDD0;margin:4px 0 12px;">Get instant WhatsApp alert if someone cancels for this date</p>
      <div style="display:grid;gap:8px;max-width:340px;margin:0 auto;">
        <input type="text" id="wlName" placeholder="Your Full Name" style="padding:10px;border-radius:8px;border:none;font-size:13px;" />
        <input type="tel" id="wlPhone" maxlength="10" placeholder="10-digit WhatsApp Number" style="padding:10px;border-radius:8px;border:none;font-size:13px;" />
        <input type="date" id="wlDate" value="${defaultDate}" style="padding:10px;border-radius:8px;border:none;font-size:13px;" />
        <button type="button" id="wlSubmitBtn" style="background:#C5A059;color:#2B1B12;border:none;padding:11px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">NOTIFY ME ON WHATSAPP WHEN FREE</button>
      </div>
      <div id="wlStatusMsg" style="margin-top:8px;font-size:12px;"></div>
    `;
    targetMsgEl.parentElement.insertBefore(box, targetMsgEl.nextSibling);

    document.getElementById('wlSubmitBtn').onclick = async () => {
      const sb = getSb();
      const name = document.getElementById('wlName').value.trim();
      const phone = document.getElementById('wlPhone').value.replace(/\D/g, '').slice(-10);
      const pDate = document.getElementById('wlDate').value;
      const stEl = document.getElementById('wlStatusMsg');

      if (!name || phone.length < 10 || !pDate) {
        stEl.innerHTML = '<span style="color:#FCA5A5;">Please enter Name, 10-digit WhatsApp & Date.</span>';
        return;
      }
      stEl.innerHTML = '<span style="color:#FDE68A;">Adding to priority waitlist...</span>';
      const { error } = await sb.from('waitlist').insert([{
        customer_name: name,
        customer_phone: phone,
        preferred_date: pDate,
        status: 'waiting'
      }]);

      if (error) {
        stEl.innerHTML = `<span style="color:#FCA5A5;">Error: ${error.message}</span>`;
        return;
      }
      stEl.innerHTML = `<strong style="color:#6EE7B7;">✓ Added to Waitlist!</strong><br><span style="color:#E5DDD0;">We will send a WhatsApp alert to ${phone} as soon as a slot opens on ${pDate}.</span>`;
      document.getElementById('wlName').value = '';
      document.getElementById('wlPhone').value = '';
    };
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
        ${guestPhone ? `<button type="button" id="quickCancelBtn" style="background:transparent;color:#FCA5A5;border:1px solid #FCA5A5;padding:10px 16px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">✕ Cancel Booking</button>` : ''}
      </div>
      <div id="quickCancelResult" style="margin-top:10px;font-size:13px;"></div>
    `;

    const btnRow = waBtn.parentElement;
    btnRow.parentElement.insertBefore(box, btnRow.nextSibling);

    const qBtn = document.getElementById('quickCancelBtn');
    if (qBtn) {
      qBtn.onclick = () => {
        if (!confirm(`Cancel your booking ${bookingCode}?`)) return;
        findBookingsByMobile(guestPhone, document.getElementById('quickCancelResult'));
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

  function injectCancelBar() {
    if (document.getElementById('gentCancelBar')) return;
    const bar = document.createElement('section');
    bar.id = 'gentCancelBar';
    bar.style.cssText = 'max-width:480px;margin:30px auto 50px;padding:22px;background:#FFFFFF;border:1px solid #E5DDD0;border-top:3px solid #C5A059;border-radius:14px;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,0.06);';
    bar.innerHTML = `
      <div style="font-size:11px;letter-spacing:2px;color:#8C6D3F;font-weight:700;text-transform:uppercase;">MANAGE RESERVATION</div>
      <h3 style="font-size:22px;color:#2B1B12;margin:4px 0 6px;">Cancel Booking by Mobile</h3>
      <p style="font-size:13px;color:#6E5D52;margin-bottom:14px;">Enter your 10-digit Mobile Number to find & cancel your slot</p>
      <div style="display:flex;gap:8px;justify-content:center;">
        <input type="tel" id="lookupCancelPhone" maxlength="10" placeholder="Enter 10-digit Mobile" style="flex:1;padding:11px 14px;border:1px solid #D5CBBF;border-radius:8px;font-size:14px;" />
        <button type="button" id="lookupCancelBtn" style="background:#2B1B12;color:#C5A059;border:none;padding:11px 18px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">FIND BOOKING</button>
      </div>
      <div id="lookupCancelStatus" style="margin-top:12px;font-size:13px;"></div>
    `;
    document.body.appendChild(bar);

    document.getElementById('lookupCancelBtn').onclick = () => {
      const phone = document.getElementById('lookupCancelPhone').value;
      findBookingsByMobile(phone, document.getElementById('lookupCancelStatus'));
    };
  }

  window.addEventListener('DOMContentLoaded', injectCancelBar);
  if (document.readyState !== 'loading') injectCancelBar();

  setInterval(() => {
    watchNoSlotsWaitlist();
    const btns = document.querySelectorAll('a, button');
    for (const el of btns) {
      if ((el.textContent || '').toUpperCase().includes('SEND CONFIRMATION ON WHATSAPP')) {
        injectLiveReminder(el);
        break;
      }
    }
  }, 500);
})();
        
