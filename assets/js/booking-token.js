(function () {
  var isRunning = false;

  function getClient() {
    var c = window.supabaseClient || (typeof sb !== 'undefined' ? sb : null);
    if (!c && window.supabase && window.SUPABASE_URL) {
      c = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    }
    return c;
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
          if (sp && !inp.value) inp.value = sp;
          inp.addEventListener('input', function () {
            if (this.value.trim()) localStorage.setItem('gent_cust_phone', this.value.trim());
          });
        }
      } else if (inp.type === 'text' && (ph.indexOf('name') !== -1 || id.indexOf('name') !== -1)) {
        if (!inp.dataset.remBound) {
          inp.dataset.remBound = '1';
          var sn = localStorage.getItem('gent_cust_name');
          if (sn && !inp.value) inp.value = sn;
          inp.addEventListener('input', function () {
            if (this.value.trim()) localStorage.setItem('gent_cust_name', this.value.trim());
          });
        }
      }
    }
  }

  // 2. LUXURY VIP PASS + CANCEL BUTTON ON CONFIRMATION SCREEN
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
      var tokenNo = 1;
      var aheadCount = 0;
      var waitMins = 0;
      var targetAppt = null;

      if (client) {
        var aRes = await client.from('appointments').select('*').order('created_at', { ascending: true });
        var list = aRes.data || [];
        targetAppt = list.find(function (x) { return x.booking_code === bookingId; });
        var targetDate = targetAppt ? String(targetAppt.appointment_date || '').slice(0, 10) : '';

        var dayQueue = list.filter(function (x) {
          return String(x.appointment_date || '').slice(0, 10) === targetDate && x.status !== 'cancelled';
        });

        for (var j = 0; j < dayQueue.length; j++) {
          if (dayQueue[j].booking_code === bookingId) {
            tokenNo = j + 1;
            break;
          }
          if (dayQueue[j].status !== 'completed') {
            aheadCount++;
            waitMins += Number(dayQueue[j].duration_minutes || 30);
          }
        }
      }

      var waitText = aheadCount === 0
        ? '0 MIN • NEXT ON CHAIR'
        : '~' + waitMins + ' MIN (' + aheadCount + ' AHEAD)';

      var box = document.createElement('div');
      box.id = 'liveTokenConfirmBox';
      box.dataset.code = bookingId;
      box.style.cssText =
        'margin:18px 0;padding:18px 20px;border-radius:14px;' +
        'background:linear-gradient(135deg,#1F130C 0%,#120B07 100%);' +
        'border:1.5px solid #C5A059;box-shadow:0 12px 28px rgba(26,17,11,0.28);' +
        'color:#F7F3EB;text-align:left;';

      box.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(197,160,89,0.28);padding-bottom:12px;margin-bottom:12px;">' +
          '<div>' +
            '<div style="font-size:10px;letter-spacing:2.5px;color:#C5A059;font-weight:700;text-transform:uppercase;">GENT & CO • VIP QUEUE PASS</div>' +
            '<div style="font-size:13px;color:#D6C7B2;margin-top:3px;">Live Studio Token</div>' +
          '</div>' +
          '<div style="background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;font-family:Georgia,serif;font-size:24px;font-weight:800;padding:4px 16px;border-radius:10px;letter-spacing:1px;">' +
            '#' + tokenNo +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<span style="font-size:12px;letter-spacing:1px;color:#B8A99A;text-transform:uppercase;">Estimated Wait</span>' +
          '<span style="font-size:13px;font-weight:700;color:#6EE7B7;">● ' + waitText + '</span>' +
        '</div>' +
        '<div style="background:rgba(197,160,89,0.12);border:1px solid rgba(197,160,89,0.35);border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:8px;margin-bottom:10px;">' +
          '<span style="font-size:14px;">🕰️</span>' +
          '<span style="font-size:12px;color:#E8CFA0;line-height:1.4;">Please arrive <strong>10 minutes prior</strong> to your slot for seamless grooming service.</span>' +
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
      '<p style="font-size:13px;color:#B8A99A;margin-bottom:14px;">अपना 10-डिजिट मोबाइल नंबर डालकर अपनी बुकिंग का स्टेटस देखें या कैंसिल करें:</p>' +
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
      var tm = String(a.start_time || '').slice(0, 5);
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
