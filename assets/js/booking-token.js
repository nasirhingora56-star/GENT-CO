(function () {
  var isRunning = false;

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

  // 1. REMEMBER CUSTOMER NAME & PHONE
  function handleRememberCustomer() {
    var inputs = document.querySelectorAll('input');
    for (var i = 0; i < inputs.length; i++) {
      var inp = inputs[i];
      if (inp.id === 'custLookupPhone') continue;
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

  // 2. LUXURY VIP PASS WITH APPOINTMENT TIME & SMART WAITING STATUS
  async function enhanceConfirmationBox() {
    handleRememberCustomer();
    injectMyBookingsLookup();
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
      var waitStatus = 'CONFIRMED SLOT';

      if (client) {
        var aRes = await client.from('appointments').select('*').eq('booking_code', bookingId).limit(1);
        var targetAppt = (aRes.data && aRes.data.length) ? aRes.data[0] : null;

        if (targetAppt) {
          if (targetAppt.customer_name) localStorage.setItem('gent_cust_name', targetAppt.customer_name);
          if (targetAppt.customer_phone && targetAppt.customer_phone !== '0000000000') {
            localStorage.setItem('gent_cust_phone', targetAppt.customer_phone);
          }

          dateStr = String(targetAppt.appointment_date || '').slice(0, 10);
          slotTime12 = formatTime12(targetAppt.start_time);
          reportTime12 = formatReportTime12(targetAppt.start_time);

          // Calculate real waiting / countdown until their booked slot
          var slotParts = String(targetAppt.start_time || '').split(':');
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
            } else if (diffMins >= 1440) {
              waitStatus = 'SCHEDULED • ARRIVE BY ' + reportTime12;
            } else {
              waitStatus = 'SLOT RESERVED • ' + slotTime12;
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
          '<div style="background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;font-family:Georgia,serif;font-size:19px;font-weight:800;padding:6px 14px;border-radius:10px;letter-spacing:0.5px;white-space:nowrap;">' +
            slotTime12 +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;flex-wrap:wrap;">' +
          '<span style="font-size:11px;letter-spacing:1px;color:#B8A99A;text-transform:uppercase;">Slot Status</span>' +
          '<span style="font-size:12px;font-weight:700;color:#6EE7B7;">● ' + waitStatus + '</span>' +
        '</div>' +
        '<div style="background:rgba(197,160,89,0.12);border:1px solid rgba(197,160,89,0.35);border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:8px;margin-bottom:10px;">' +
          '<span style="font-size:14px;">🕰️</span>' +
          '<span style="font-size:12px;color:#E8CFA0;line-height:1.4;">Please arrive <strong>10 minutes early' + (reportTime12 ? ' (' + reportTime12 + ')' : '') + '</strong> for your grooming session.</span>' +
        '</div>' +
        '<div style="text-align:right;">' +
          '<button type="button" onclick="cancelGuestBookingByCode(\'' + bookingId + '\')" style="background:transparent;border:1px solid rgba(248,113,113,0.5);color:#FCA5A5;padding:5px 12px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">✕ Cancel This Booking</button>' +
        '</div>';

      var btnRow = waBtn.parentElement;
      if (btnRow && btnRow.parentElement) {
        btnRow.parentElement.insertBefore(box, btnRow);
      }
    } finally {
      isRunning = false;
    }
  }

  // 3. HOMEPAGE "CHECK / CANCEL MY BOOKING" SECTION
  function injectMyBookingsLookup() {
    if (document.getElementById('guestManageBookingBox')) return;
    var sanctuary = null;
    var els = document.querySelectorAll('h2, h3, div');
    for (var i = 0; i < els.length; i++) {
      if ((els[i].textContent || '').trim() === 'Inside GENT & CO') {
        sanctuary = els[i].parentElement;
        break;
      }
    }
    if (!sanctuary || !sanctuary.parentElement) return;

    var savedPh = localStorage.getItem('gent_cust_phone') || '';
    var wrap = document.createElement('div');
    wrap.id = 'guestManageBookingBox';
    wrap.style.cssText = 'max-width:680px;margin:24px auto;padding:20px;border-radius:16px;background:#1F130C;border:1.5px solid #C5A059;color:#F7F3EB;box-shadow:0 12px 30px rgba(0,0,0,0.2);';
    wrap.innerHTML =
      '<div style="font-size:10px;letter-spacing:2.5px;color:#C5A059;font-weight:700;text-transform:uppercase;">MANAGE RESERVATION</div>' +
      '<h3 style="font-family:Georgia,serif;font-size:22px;color:#FFF;margin:4px 0 8px;">Check or Cancel Your Booking</h3>' +
      '<p style="font-size:13px;color:#B8A99A;margin-bottom:14px;">अपना 10-डिजिट मोबाइल नंबर डालकर अपनी बुकिंग का समय देखें या कैंसिल करें:</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<input type="tel" id="custLookupPhone" maxlength="10" value="' + savedPh + '" placeholder="Enter 10-digit Mobile Number" style="flex:1;min-width:200px;padding:11px 14px;border-radius:10px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;font-size:14px;" />' +
        '<button type="button" id="custLookupBtn" style="background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;border:none;padding:11px 18px;border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;">FIND BOOKING</button>' +
      '</div>' +
      '<div id="custLookupResult" style="margin-top:14px;"></div>';

    sanctuary.parentElement.insertBefore(wrap, sanctuary);

    document.getElementById('custLookupBtn').onclick = lookupGuestBookings;
    if (savedPh.length === 10) lookupGuestBookings();
  }

  async function lookupGuestBookings() {
    var inp = document.getElementById('custLookupPhone');
    var resBox = document.getElementById('custLookupResult');
    if (!inp || !resBox) return;

    var ph = inp.value.replace(/\D/g, '');
    if (ph.length !== 10) {
      resBox.innerHTML = '<p style="color:#FCA5A5;font-size:13px;">कृपया सही 10-डिजिट मोबाइल नंबर डालें।</p>';
      return;
    }

    resBox.innerHTML = '<p style="color:#E8CFA0;font-size:13px;">Checking bookings...</p>';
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
      return '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:10px;padding:12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
        '<div>' +
          '<div style="font-size:11px;color:#C5A059;font-weight:700;">' + (a.booking_code || 'CONFIRMED') + '</div>' +
          '<div style="font-size:15px;font-weight:700;color:#FFF;">' + svc + ' • ₹' + (a.service_price || 0) + '</div>' +
          '<div style="font-size:12px;color:#D6C7B2;">📅 ' + dt + ' • ⏰ ' + tm + '</div>' +
        '</div>' +
        '<button type="button" onclick="cancelGuestBookingById(\'' + a.id + '\')" style="background:#991B1B;color:#FFF;border:none;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">Cancel Booking</button>' +
      '</div>';
    }).join('');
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
    lookupGuestBookings();
  };

  setInterval(enhanceConfirmationBox, 900);
})();
        
