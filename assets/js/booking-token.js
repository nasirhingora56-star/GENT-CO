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

  function timeToMins(t) {
    var p = String(t || '00:00').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }

  // 1. PLACE "MY BOOKING" BUTTON RIGHT NEXT TO "EXPLORE MENU"
  function injectHeroMyBookingButton() {
    var existing = document.getElementById('heroMyBookingBtn');
    if (existing) {
      existing.onclick = window.openGentMyBookingModal;
      return;
    }

    var allBtns = document.querySelectorAll('a, button');
    var exploreBtn = null;
    for (var i = 0; i < allBtns.length; i++) {
      var txt = (allBtns[i].textContent || '').trim().toUpperCase();
      if (txt === 'EXPLORE MENU') {
        exploreBtn = allBtns[i];
        break;
      }
    }

    if (exploreBtn && exploreBtn.parentElement) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'heroMyBookingBtn';
      btn.className = exploreBtn.className;
      btn.textContent = 'MY BOOKING';
      btn.style.cssText =
        'border:1.5px solid #C5A059;color:#E8CFA0;background:rgba(197,160,89,0.12);' +
        'padding:14px 24px;border-radius:10px;font-size:12px;font-weight:700;' +
        'letter-spacing:1.5px;text-transform:uppercase;cursor:pointer;';
      btn.onclick = window.openGentMyBookingModal;

      exploreBtn.parentElement.style.flexWrap = 'wrap';
      exploreBtn.parentElement.appendChild(btn);
    }
  }

  window.openGentMyBookingModal = function () {
    var old = document.getElementById('gentBookingModal');
    if (old) old.remove();

    var savedPh = localStorage.getItem('gent_cust_phone') || '';
    var modal = document.createElement('div');
    modal.id = 'gentBookingModal';
    modal.style.cssText =
      'position:fixed;inset:0;z-index:99999;background:rgba(15,10,6,0.85);' +
      'display:flex;align-items:center;justify-content:center;padding:16px;';

    modal.innerHTML =
      '<div style="width:100%;max-width:460px;background:#1F130C;border:1.5px solid #C5A059;border-radius:16px;padding:20px;color:#F7F3EB;box-shadow:0 20px 45px rgba(0,0,0,0.6);max-height:85vh;overflow-y:auto;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<div>' +
            '<div style="font-size:10px;letter-spacing:2px;color:#C5A059;font-weight:700;">GENT & CO • INSTANT ACCESS</div>' +
            '<h3 style="font-family:Georgia,serif;font-size:20px;color:#FFF;margin:2px 0 0;">Search & Cancel Booking</h3>' +
          '</div>' +
          '<button type="button" id="closeGentModalBtn" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;width:34px;height:34px;border-radius:8px;font-size:16px;font-weight:bold;cursor:pointer;">✕</button>' +
        '</div>' +
        '<p style="font-size:12px;color:#B8A99A;margin-bottom:10px;">अपना 10-डिजिट मोबाइल नंबर डालकर अपनी बुकिंग देखें या कैंसिल करें:</p>' +
        '<div style="display:flex;gap:8px;margin-bottom:14px;">' +
          '<input type="tel" id="modalLookupPhone" maxlength="10" value="' + savedPh + '" placeholder="10-digit Mobile Number" style="flex:1;padding:11px 12px;border-radius:10px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;font-size:14px;" />' +
          '<button type="button" id="modalLookupBtn" style="background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;border:none;padding:11px 16px;border-radius:10px;font-size:12px;font-weight:800;cursor:pointer;">SEARCH</button>' +
        '</div>' +
        '<div id="modalLookupResult"></div>' +
      '</div>';

    document.body.appendChild(modal);

    document.getElementById('closeGentModalBtn').onclick = function () { modal.remove(); };
    modal.onclick = function (e) { if (e.target === modal) modal.remove(); };
    document.getElementById('modalLookupBtn').onclick = window.lookupGentModalBookings;

    if (savedPh.length === 10) window.lookupGentModalBookings();
  };

  window.lookupGentModalBookings = async function () {
    var inp = document.getElementById('modalLookupPhone');
    var resBox = document.getElementById('modalLookupResult');
    if (!inp || !resBox) return;

    var ph = inp.value.replace(/\D/g, '');
    if (ph.length !== 10) {
      resBox.innerHTML = '<p style="color:#FCA5A5;font-size:13px;">कृपया सही 10-डिजिट मोबाइल नंबर डालें।</p>';
      return;
    }

    localStorage.setItem('gent_cust_phone', ph);
    resBox.innerHTML = '<p style="color:#E8CFA0;font-size:13px;">Searching bookings...</p>';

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
      resBox.innerHTML = '<p style="color:#B8A99A;font-size:13px;">इस नंबर पर अभी कोई एक्टिव बुकिंग नहीं है।</p>';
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
  };

  function buildGoogleCalendarUrl(dateStr, startTime, serviceName, code) {
    var cleanDate = String(dateStr || '').replace(/-/g, '');
    var parts = String(startTime || '12:00').split(':');
    var hh = parts[0].padStart(2, '0');
    var mm = parts[1].padStart(2, '0');
    var endTotal = (parseInt(hh, 10) * 60) + parseInt(mm, 10) + 30;
    var eH = String(Math.floor(endTotal / 60) % 24).padStart(2, '0');
    var eM = String(endTotal % 60).padStart(2, '0');

    var startIso = cleanDate + 'T' + hh + mm + '00';
    var endIso = cleanDate + 'T' + eH + eM + '00';
    var title = encodeURIComponent('GENT & CO Grooming (' + serviceName + ')');
    var details = encodeURIComponent('Booking ID: ' + code + ' | Please arrive 10 minutes early at GENT & CO Men\'s Grooming Studio.');

    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + title + '&dates=' + startIso + '/' + endIso + '&details=' + details;
  }

  function scheduleAutoReminder(appt) {
    if (!appt || !appt.appointment_date || !appt.start_time) return;
    var dateStr = String(appt.appointment_date).slice(0, 10);
    var parts = String(appt.start_time).split(':');
    var slotTime = new Date(dateStr + 'T' + parts[0].padStart(2, '0') + ':' + parts[1].padStart(2, '0') + ':00');
    var remindAt = slotTime.getTime() - 10 * 60000;
    var delay = remindAt - Date.now();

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

  // 4. LUXURY VIP PASS WITH QUEUE AHEAD COUNT + TIME
  async function enhanceConfirmationBox() {
    injectHeroMyBookingButton();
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
      var aheadCount = 0;
      var waitStatus = 'CONFIRMED SLOT';

      if (client) {
        var aRes = await client.from('appointments').select('*').order('start_time', { ascending: true });
        var allList = aRes.data || [];
        var targetAppt = allList.find(function (x) { return x.booking_code === bookingId; });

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

          // Count how many active customers are scheduled BEFORE this customer's slot today
          var now = new Date();
          var nowMins = now.getHours() * 60 + now.getMinutes();
          var targetMins = timeToMins(rawTime);
          var todayStr = now.toISOString().slice(0, 10);

          for (var j = 0; j < allList.length; j++) {
            var item = allList[j];
            if (String(item.appointment_date || '').slice(0, 10) !== dateStr) continue;
            if (item.booking_code === bookingId) continue;
            if (item.status === 'cancelled' || item.status === 'completed') continue;

            var itemMins = timeToMins(item.start_time);
            // Only count active slots that are before this customer's slot (and not already passed earlier today)
            if (itemMins < targetMins) {
              if (dateStr !== todayStr || itemMins >= nowMins - 30) {
                aheadCount++;
              }
            }
          }

          var slotParts = String(rawTime).split(':');
          var timeLeftText = '';
          if (dateStr && slotParts.length >= 2) {
            var slotDateObj = new Date(dateStr + 'T' + slotParts[0].padStart(2, '0') + ':' + slotParts[1].padStart(2, '0') + ':00');
            var diffMins = Math.round((slotDateObj.getTime() - Date.now()) / 60000);
            if (diffMins > 0 && diffMins < 60) timeLeftText = ' • IN ' + diffMins + ' MIN';
            else if (diffMins >= 60 && diffMins < 1440) {
              timeLeftText = ' • ' + Math.floor(diffMins / 60) + ' HR ' + (diffMins % 60) + ' MIN LEFT';
            }
          }

          waitStatus = (aheadCount === 0)
            ? '0 PEOPLE AHEAD • NEXT ON CHAIR' + timeLeftText
            : aheadCount + (aheadCount === 1 ? ' PERSON AHEAD' : ' PEOPLE AHEAD') + timeLeftText;
        }
      }

      if (!slotTime12) {
        var timeMatch = (document.body.innerText || '').match(/at\s+(\d{1,2}:\d{2}\s*[AP]M)/i);
        slotTime12 = timeMatch ? timeMatch[1].toUpperCase() : 'CONFIRMED';
      }

      var gCalUrl = buildGoogleCalendarUrl(dateStr, rawTime, svcName, bookingId);
      var queueHindi = aheadCount === 0
        ? 'आपसे पहले कोई नहीं है — आपका नंबर सीधा लगेगा!'
        : 'आपसे पहले <strong>' + aheadCount + ' लोगों</strong> का नंबर है। कृपया <strong>' + (reportTime12 || slotTime12) + '</strong> तक पहुँचें।';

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
          '<span style="font-size:11px;letter-spacing:1px;color:#B8A99A;text-transform:uppercase;">Live Queue</span>' +
          '<span style="font-size:12px;font-weight:700;color:#6EE7B7;">● ' + waitStatus + '</span>' +
        '</div>' +
        '<div style="background:rgba(197,160,89,0.12);border:1px solid rgba(197,160,89,0.35);border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:8px;margin-bottom:12px;">' +
          '<span style="font-size:15px;">👥</span>' +
          '<span style="font-size:12px;color:#E8CFA0;line-height:1.4;">' + queueHindi + '</span>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<a href="' + gCalUrl + '" target="_blank" style="background:rgba(197,160,89,0.22);border:1px solid #C5A059;color:#E8CFA0;padding:7px 12px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;display:inline-block;">📅 Set Google Calendar Alarm</a>' +
          '<button type="button" onclick="cancelGuestBookingByCode(\'' + bookingId + '\')" style="background:transparent;border:1px solid rgba(248,113,113,0.5);color:#FCA5A5;padding:7px 12px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">✕ Cancel Booking</button>' +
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
    window.lookupGentModalBookings();
  };

  setInterval(enhanceConfirmationBox, 900);
})();
    
