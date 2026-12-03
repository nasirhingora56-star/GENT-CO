(function () {
  var isRunning = false;
  var reminderTimer = null;

  function getClient() {
    var c = window.supabaseClient || (typeof sb !== 'undefined' ? sb : null);
    if (!c && window.supabase && window.SUPABASE_URL) {
      c = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    }
    return c;
  }

  function formatTime12(time24) {
    if (!time24) return '';
    var parts = String(time24).split(':');
    var h = parseInt(parts[0], 10);
    var m = parts[1] || '00';
    if (isNaN(h)) return time24;
    var ampm = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 || 12;
    return h12 + ':' + m + ' ' + ampm;
  }

  function formatReportTime12(time24) {
    if (!time24) return '';
    var parts = String(time24).split(':');
    var h = parseInt(parts[0], 10);
    var m = parseInt(parts[1] || '0', 10);
    if (isNaN(h)) return '';
    var total = h * 60 + m - 10;
    if (total < 0) total += 1440;
    var rh = Math.floor(total / 60) % 24;
    var rm = String(total % 60).padStart(2, '0');
    var ampm = rh >= 12 ? 'PM' : 'AM';
    var h12 = rh % 12 || 12;
    return h12 + ':' + rm + ' ' + ampm;
  }

  // 1. TOP HEADER "MY BOOKING" BUTTON & POPUP MODAL (NO SCROLLING NEEDED)
  function injectTopMenuButton() {
    if (document.getElementById('topMyBookingBtn')) return;
    var header = document.querySelector('header, nav');
    if (!header) return;

    var menuIcon = header.querySelector('button, .menu-btn, [aria-label*="menu" i]');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'topMyBookingBtn';
    btn.textContent = 'My Booking';
    btn.style.cssText =
      'background:#1F130C;color:#C5A059;border:1.5px solid #C5A059;' +
      'padding:6px 12px;border-radius:8px;font-size:11px;font-weight:800;' +
      'letter-spacing:0.8px;text-transform:uppercase;cursor:pointer;margin-right:10px;';

    btn.onclick = openMyBookingModal;

    if (menuIcon && menuIcon.parentElement) {
      menuIcon.parentElement.insertBefore(btn, menuIcon);
    } else {
      header.appendChild(btn);
    }

    // Also add "My Booking" inside slide-out drawer/menu if opened
    var navLinks = document.querySelectorAll('nav a, aside a, .drawer a, .mobile-menu a');
    if (navLinks.length && !document.getElementById('drawerMyBookingLink')) {
      var lastLink = navLinks[navLinks.length - 1];
      var clone = lastLink.cloneNode(true);
      clone.id = 'drawerMyBookingLink';
      clone.href = '#';
      clone.textContent = 'My Booking / Cancel';
      clone.onclick = function (e) {
        e.preventDefault();
        openMyBookingModal();
      };
      lastLink.parentElement.appendChild(clone);
    }
  }

  function openMyBookingModal() {
    var old = document.getElementById('gentBookingModal');
    if (old) old.remove();

    var savedPh = localStorage.getItem('gent_cust_phone') || '';
    var modal = document.createElement('div');
    modal.id = 'gentBookingModal';
    modal.style.cssText =
      'position:fixed;inset:0;z-index:9999;background:rgba(15,10,6,0.82);' +
      'display:flex;align-items:center;justify-content:center;padding:16px;';

    modal.innerHTML =
      '<div style="width:100%;max-width:460px;background:#1F130C;border:1.5px solid #C5A059;border-radius:16px;padding:20px;color:#F7F3EB;box-shadow:0 20px 45px rgba(0,0,0,0.5);max-height:85vh;overflow-y:auto;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<div>' +
            '<div style="font-size:10px;letter-spacing:2px;color:#C5A059;font-weight:700;">GENT & CO • INSTANT ACCESS</div>' +
            '<h3 style="font-family:Georgia,serif;font-size:20px;color:#FFF;margin:2px 0 0;">My Bookings</h3>' +
          '</div>' +
          '<button type="button" id="closeGentModalBtn" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;width:32px;height:32px;border-radius:8px;font-size:16px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div style="display:flex;gap:8px;margin-bottom:14px;">' +
          '<input type="tel" id="modalLookupPhone" maxlength="10" value="' + savedPh + '" placeholder="10-digit Mobile Number" style="flex:1;padding:10px 12px;border-radius:10px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;font-size:14px;" />' +
          '<button type="button" id="modalLookupBtn" style="background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;border:none;padding:10px 16px;border-radius:10px;font-size:12px;font-weight:800;cursor:pointer;">CHECK</button>' +
        '</div>' +
        '<div id="modalLookupResult"></div>' +
      '</div>';

    document.body.appendChild(modal);

    document.getElementById('closeGentModalBtn').onclick = function () { modal.remove(); };
    modal.onclick = function (e) { if (e.target === modal) modal.remove(); };
    document.getElementById('modalLookupBtn').onclick = lookupModalBookings;

    if (savedPh.length === 10) lookupModalBookings();
  }

  async function lookupModalBookings() {
    var inp = document.getElementById('modalLookupPhone');
    var resBox = document.getElementById('modalLookupResult');
    if (!inp || !resBox) return;

    var ph = inp.value.replace(/\D/g, '');
    if (ph.length !== 10) {
      resBox.innerHTML = '<p style="color:#FCA5A5;font-size:13px;">कृपया 10-डिजिट मोबाइल नंबर डालें।</p>';
      return;
    }

    localStorage.setItem('gent_cust_phone', ph);
    resBox.innerHTML = '<p style="color:#E8CFA0;font-size:13px;">Loading bookings...</p>';

    var client = getClient();
    if (!client) return;

    var sRes = await client.from('services').select('id, name');
    var svcMap = {};
    (sRes.data || []).forEach(function (s) { svcMap[s.id] = s.name; });

    var aRes = await client.from('appointments').select('*').eq('customer_phone', ph).order('created_at', { ascending: false });
    var active = (aRes.data || []).filter(function (a) {
      return a.status !== 'cancelled' && a.status !== 'completed';
    });

    if (!active.length) {
      resBox.innerHTML = '<p style="color:#B8A99A;font-size:13px;">इस नंबर पर कोई एक्टिव बुकिंग नहीं है।</p>';
      return;
    }

    resBox.innerHTML = active.map(function (a) {
      var svc = svcMap[a.service_id] || a.service_name || 'Grooming Session';
      var dt = String(a.appointment_date || '').slice(0, 10);
      var tm = formatTime12(a.start_time);
      return '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:10px;padding:12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
        '<div>' +
          '<div style="font-size:11px;color:#C5A059;font-weight:700;">' + (a.booking_code || 'CONFIRMED') + '</div>' +
          '<div style="font-size:14px;font-weight:700;color:#FFF;">' + svc + ' • ₹' + (a.service_price || 0) + '</div>' +
          '<div style="font-size:12px;color:#D6C7B2;">📅 ' + dt + ' • ⏰ ' + tm + '</div>' +
        '</div>' +
        '<button type="button" onclick="cancelGuestBookingById(\'' + a.id + '\')" style="background:#991B1B;color:#FFF;border:none;padding:8px 12px;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;">Cancel</button>' +
      '</div>';
    }).join('');
  }

  // 2. AUTOMATIC REMINDER SCHEDULER (BROWSER NOTIFICATION + AUTO-ALARM + CALENDAR ICS)
  function scheduleAutoReminder(appt) {
    if (!appt || !appt.appointment_date || !appt.start_time) return;
    var dateStr = String(appt.appointment_date).slice(0, 10);
    var parts = String(appt.start_time).split(':');
    var slotTime = new Date(dateStr + 'T' + parts[0].padStart(2, '0') + ':' + parts[1].padStart(2, '0') + ':00');
    var remindAt = slotTime.getTime() - 10 * 60000; // 10 mins before
    var delay = remindAt - Date.now();

    localStorage.setItem('gent_active_reminder', JSON.stringify({
      code: appt.booking_code,
      time12: formatTime12(appt.start_time),
      report12: formatReportTime12(appt.start_time),
      remindAt: remindAt
    }));

    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    if (reminderTimer) clearTimeout(reminderTimer);
    if (delay > 0 && delay < 86400000) {
      reminderTimer = setTimeout(function () {
        var msg = 'GENT & CO Reminder: आपका अपॉइंटमेंट ' + formatTime12(appt.start_time) + ' पर है। कृपया 10 मिनट पहले पहुँचें!';
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('GENT & CO Appointment Reminder', { body: msg });
        }
        alert('🔔 ' + msg);
      }, delay);
    }
  }

  window.downloadCalendarReminder = function (dateStr, startTime, serviceName, code) {
    var parts = String(startTime || '12:00').split(':');
    var cleanDate = String(dateStr).replace(/-/g, '');
    var hh = parts[0].padStart(2, '0');
    var mm = parts[1].padStart(2, '0');
    var endH = String((parseInt(hh, 10) + 1) % 24).padStart(2, '0');

    var ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'DTSTART:' + cleanDate + 'T' + hh + mm + '00',
      'DTEND:' + cleanDate + 'T' + endH + mm + '00',
      'SUMMARY:GENT & CO Grooming (' + serviceName + ')',
      'DESCRIPTION:Booking ID: ' + code + ' - Please arrive 10 minutes early.',
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      'DESCRIPTION:GENT & CO Appointment in 10 minutes!',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'GENT-CO-' + code + '.ics';
    link.click();
  };

  // 3. REMEMBER CUSTOMER INPUTS
  function handleRememberCustomer() {
    var inputs = document.querySelectorAll('input');
    for (var i = 0; i < inputs.length; i++) {
      var inp = inputs[i];
      if (inp.id === 'modalLookupPhone') continue;
      var ph = (inp.placeholder || '').toLowerCase();
      var id = (inp.id || '').toLowerCase();
      if (inp.type === 'tel' || ph.indexOf('9876') !== -1 || id.indexOf('phone') !== -1) {
        if (!inp.dataset.remBound) {
          inp.dataset.remBound = '1';
          var sp = localStorage.getItem('gent_cust_phone');
          if (sp && !inp.value) {
            inp.value = sp;
            inp.dispatchEvent(new Event('input', { bubbles: true }));
          }
          inp.addEventListener('input', function () {
            if (this.value.trim()) localStorage.setItem('gent_cust_phone', this.value.trim());
          });
        }
      } else if (inp.type === 'text' && (ph.indexOf('name') !== -1 || id.indexOf('name') !== -1)) {
        if (!inp.dataset.remBound) {
          inp.dataset.remBound = '1';
          var sn = localStorage.getItem('gent_cust_name');
          if (sn && !inp.value) {
            inp.value = sn;
            inp.dispatchEvent(new Event('input', { bubbles: true }));
          }
          inp.addEventListener('input', function () {
            if (this.value.trim()) localStorage.setItem('gent_cust_name', this.value.trim());
          });
        }
      }
    }
  }

  // 4. LUXURY VIP PASS ON CONFIRMATION SCREEN
  async function enhanceConfirmationBox() {
    injectTopMenuButton();
    handleRememberCustomer();
    if (isRunning) return;

    var btns = document.querySelectorAll('button, a');
    var waBtn = null;
    for (var i = 0; i < btns.length; i++) {
      var txt = (btns[i].textContent || '').toUpperCase();
      if (txt.indexOf('WHATSAPP') !== -1 && txt.indexOf('CONFIRMATION') !== -1) {
        waBtn = btns[i];
        break;
      }
    }
    if (!waBtn) return;

    var match = (document.body.innerText || '').match(/GC-\d+-\d+/);
    var bookingId = match ? match[0] : 'GC-LIVE';

    var existing = document.getElementById('liveTokenConfirmBox');
    if (existing && existing.dataset.code === bookingId) return;

    isRunning = true;
    try {
      var oldAll = document.querySelectorAll('#liveTokenConfirmBox');
      for (var k = 0; k < oldAll.length; k++) oldAll[k].remove();

      var client = getClient();
      var slotTime12 = '';
      var reportTime12 = '';
      var dateStr = '';
      var rawTime = '12:00:00';
      var svcName = 'Grooming';
      var waitStatus = 'CONFIRMED SLOT';

      if (client) {
        var aRes = await client.from('appointments').select('*').eq('booking_code', bookingId).limit(1);
        var targetAppt = (aRes.data && aRes.data.length) ? aRes.data[0] : null;

        if (targetAppt) {
          if (targetAppt.customer_name) localStorage.setItem('gent_cust_name', targetAppt.customer_name);
          if (targetAppt.customer_phone && targetAppt.customer_phone !== '0000000000') {
            localStorage.setItem('gent_cust_phone', targetAppt.customer_phone);
          }

          scheduleAutoReminder(targetAppt);

          dateStr = String(targetAppt.appointment_date || '').slice(0, 10);
          rawTime = targetAppt.start_time || '12:00:00';
          svcName = targetAppt.service_name || 'Grooming';
          slotTime12 = formatTime12(rawTime);
          reportTime12 = formatReportTime12(rawTime);

          var slotParts = String(rawTime).split(':');
          if (dateStr && slotParts.length >= 2) {
            var slotDateObj = new Date(dateStr + 'T' + slotParts[0].padStart(2, '0') + ':' + slotParts[1].padStart(2, '0') + ':00');
            var diffMins = Math.round((slotDateObj.getTime() - Date.now()) / 60000);

            if (diffMins <= 0 && diffMins >= -30) {
              waitStatus = '0 MIN • YOUR TURN NOW';
            } else if (diffMins > 0 && diffMins < 60) {
              waitStatus = 'IN ' + diffMins + ' MIN • ARRIVE BY ' + reportTime12;
            } else if (diffMins >= 60 && diffMins < 1440) {
              var hrs = Math.floor(diffMins / 60);
              var remM = diffMins % 60;
              waitStatus = hrs + ' HR ' + remM + ' MIN LEFT • ARRIVE BY ' + reportTime12;
            } else {
              waitStatus = 'SCHEDULED • ARRIVE BY ' + reportTime12;
            }
          }
        }
      }

      if (!slotTime12) {
        var timeMatch = (document.body.innerText || '').match(/at\s+(\d{1,2}:\d{2}\s*[AP]M)/i);
        slotTime12 = timeMatch ? timeMatch[1].toUpperCase() : 'CONFIRMED';
      }

      var box = document.createElement('div');
      box.id = 'liveTokenConfirmBox';
      box.dataset.code = bookingId;
      box.style.cssText =
        'margin:18px 0;padding:18px 20px;border-radius:14px;' +
        'background:linear-gradient(135deg,#1F130C 0%,#120B07 100%);' +
        'border:1.5px solid #C5A059;box-shadow:0 12px 28px rgba(26,17,11,0.28);' +
        'color:#F7F3EB;text-align:left;';

      box.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(197,160,89,0.28);padding-bottom:12px;margin-bottom:12px;gap:10px;">' +
          '<div>' +
            '<div style="font-size:10px;letter-spacing:2.5px;color:#C5A059;font-weight:700;text-transform:uppercase;">GENT & CO • VIP RESERVATION PASS</div>' +
            '<div style="font-size:13px;color:#D6C7B2;margin-top:3px;">Your Appointment Time' + (dateStr ? ' (' + dateStr + ')' : '') + '</div>' +
          '</div>' +
          '<div style="background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;font-family:Georgia,serif;font-size:19px;font-weight:800;padding:6px 14px;border-radius:10px;white-space:nowrap;">' +
            slotTime12 +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;flex-wrap:wrap;">' +
          '<span style="font-size:11px;letter-spacing:1px;color:#B8A99A;text-transform:uppercase;">Slot Status</span>' +
          '<span style="font-size:12px;font-weight:700;color:#6EE7B7;">● ' + waitStatus + '</span>' +
        '</div>' +
        '<div style="background:rgba(197,160,89,0.12);border:1px solid rgba(197,160,89,0.35);border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:8px;margin-bottom:12px;">' +
          '<span style="font-size:14px;">🔔</span>' +
          '<span style="font-size:12px;color:#E8CFA0;line-height:1.4;"><strong>Auto-Reminder Active:</strong> You will be alerted 10 mins early (' + (reportTime12 || slotTime12) + ').</span>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" onclick="downloadCalendarReminder(\'' + dateStr + '\',\'' + rawTime + '\',\'' + svcName.replace(/'/g, '') + '\',\'' + bookingId + '\')" style="background:rgba(197,160,89,0.2);border:1px solid #C5A059;color:#E8CFA0;padding:6px 12px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">📅 Save Phone Alarm</button>' +
          '<button type="button" onclick="cancelGuestBookingByCode(\'' + bookingId + '\')" style="background:transparent;border:1px solid rgba(248,113,113,0.5);color:#FCA5A5;padding:6px 12px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">✕ Cancel Booking</button>' +
        '</div>';

      var btnRow = waBtn.parentElement;
      if (btnRow && btnRow.parentElement) {
        btnRow.parentElement.insertBefore(box, btnRow);
      }
    } finally {
      isRunning = false;
    }
  }

  window.cancelGuestBookingByCode = async function (code) {
    if (!confirm('क्या आप वाकई अपनी यह बुकिंग (' + code + ') कैंसिल करना चाहते हैं?')) return;
    var client = getClient();
    if (!client) return;
    var res = await client.from('appointments').update({ status: 'cancelled' }).eq('booking_code', code);
    if (res.error) return alert('Error: ' + res.error.message);
    alert('✓ आपकी बुकिंग कैंसिल हो गई है और स्लॉट खाली कर दिया गया है।');
    window.location.reload();
  };

  window.cancelGuestBookingById = async function (id) {
    if (!confirm('क्या आप वाकई अपनी यह बुकिंग कैंसिल करना चाहते हैं?')) return;
    var client = getClient();
    if (!client) return;
    var res = await client.from('appointments').update({ status: 'cancelled' }).eq('id', id);
    if (res.error) return alert('Error: ' + res.error.message);
    alert('✓ आपकी बुकिंग कैंसिल हो गई है।');
    lookupModalBookings();
  };

  setInterval(enhanceConfirmationBox, 900);
})();
                                 
