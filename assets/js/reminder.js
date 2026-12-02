(function () {
  let remTimer = null;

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

  function injectLiveReminder(waBtn) {
    if (document.getElementById('autoRemBadge')) return;

    const pageText = document.body.innerText || '';
    const dtMatch = pageText.match(/(\d{4}-\d{2}-\d{2})\s+at\s+(\d{1,2}:\d{2}\s*[AP]M)/i);
    if (!dtMatch) return;

    const apptTime = buildApptDate(dtMatch[1], dtMatch[2]);
    if (!apptTime) return;

    const nameMatch = pageText.match(/Guest Name[\s:]+([^\n\r]+)/i);
    const svcMatch = pageText.match(/Service[\s:]+([^\n\r]+)/i);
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
      <a href="${calUrl}" target="_blank" style="display:inline-block;background:#C5A059;color:#2B1B12;padding:10px 18px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;">📅 Sync Phone Alarm (10m Before)</a>
    `;

    const btnRow = waBtn.parentElement;
    btnRow.parentElement.insertBefore(box, btnRow.nextSibling);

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
          
