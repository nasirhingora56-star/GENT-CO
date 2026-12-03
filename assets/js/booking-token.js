(function () {
  var isRunning = false;
  var reminderTimer = null;
  var allServicesCache = [];
  var selectedServiceIds = [];
  var selectedDateVal = '';
  var selectedTime24 = '';

  function getClient() {
    var c = window.supabaseClient || (typeof sb !== 'undefined' ? sb : null);
    if (!c && window.supabase && window.SUPABASE_URL) {
      c = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    }
    return c;
  }

  function todayIST() {
    var d = new Date(Date.now() + 5.5 * 3600000);
    return d.toISOString().slice(0, 10);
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

  function minsToTime24(mins) {
    var hh = String(Math.floor(mins / 60) % 24).padStart(2, '0');
    var mm = String(mins % 60).padStart(2, '0');
    return hh + ':' + mm;
  }

  async function ensureServicesLoaded() {
    if (allServicesCache.length) return allServicesCache;
    var client = getClient();
    if (!client) return [];
    var res = await client.from('services').select('*').order('created_at', { ascending: true });
    allServicesCache = (res.data || []).filter(function (s) { return s.is_active !== false; });
    return allServicesCache;
  }

  // 1. WIRE HERO BUTTONS: RESERVE YOUR CHAIR (POPUP), EXPLORE MENU (POPUP), MY BOOKING (POPUP)
  function wireHeroButtons() {
    var allBtns = document.querySelectorAll('a, button');
    var exploreBtn = null;
    var reserveBtn = null;

    for (var i = 0; i < allBtns.length; i++) {
      var txt = (allBtns[i].textContent || '').trim().toUpperCase();
      if (txt === 'EXPLORE MENU') exploreBtn = allBtns[i];
      if (txt === 'RESERVE YOUR CHAIR') reserveBtn = allBtns[i];
    }

    if (reserveBtn && !reserveBtn.dataset.popupWired) {
      reserveBtn.dataset.popupWired = '1';
      reserveBtn.onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        window.openUnlimitedBookingModal();
      };
    }

    if (exploreBtn && !exploreBtn.dataset.popupWired) {
      exploreBtn.dataset.popupWired = '1';
      exploreBtn.onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        window.openLuxuryMenuModal();
      };
    }

    if (exploreBtn && exploreBtn.parentElement && !document.getElementById('heroMyBookingBtn')) {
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

  // 2. LUXURY MENU POPUP (NO PAGE SCROLL + MULTI-SELECT DIRECT TO BOOKING)
  window.openLuxuryMenuModal = async function () {
    var old = document.getElementById('gentLuxuryModal');
    if (old) old.remove();

    var svcs = await ensureServicesLoaded();
    var modal = document.createElement('div');
    modal.id = 'gentLuxuryModal';
    modal.style.cssText =
      'position:fixed;inset:0;z-index:99999;background:rgba(15,10,6,0.88);' +
      'display:flex;align-items:center;justify-content:center;padding:14px;';

    modal.innerHTML =
      '<div style="width:100%;max-width:520px;background:#1F130C;border:1.5px solid #C5A059;border-radius:18px;padding:20px;color:#F7F3EB;box-shadow:0 24px 50px rgba(0,0,0,0.65);max-height:88vh;display:flex;flex-direction:column;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(197,160,89,0.25);padding-bottom:12px;margin-bottom:12px;">' +
          '<div>' +
            '<div style="font-size:10px;letter-spacing:2.5px;color:#C5A059;font-weight:700;">GENT & CO • CURATED MENU</div>' +
            '<h3 style="font-family:Georgia,serif;font-size:22px;color:#FFF;margin:2px 0 0;">Grooming Services</h3>' +
          '</div>' +
          '<button type="button" id="closeLuxModalBtn" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;width:34px;height:34px;border-radius:8px;font-size:16px;font-weight:bold;cursor:pointer;">✕</button>' +
        '</div>' +
        '<p style="font-size:12px;color:#B8A99A;margin-bottom:10px;">एक या एक से ज़्यादा (Unlimited) सर्विसेज़ चुनें और सीधा स्लॉट बुक करें:</p>' +
        '<div id="luxMenuList" style="overflow-y:auto;flex:1;padding-right:4px;"></div>' +
        '<div style="border-top:1px solid rgba(197,160,89,0.25);padding-top:12px;margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
          '<div id="luxMenuTotalText" style="font-size:13px;color:#E8CFA0;font-weight:700;">0 Services Selected</div>' +
          '<button type="button" id="luxProceedBookBtn" style="background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;border:none;padding:12px 18px;border-radius:10px;font-size:12px;font-weight:800;letter-spacing:1px;cursor:pointer;">BOOK SELECTED →</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);
    document.getElementById('closeLuxModalBtn').onclick = function () { modal.remove(); };
    modal.onclick = function (e) { if (e.target === modal) modal.remove(); };

    function renderMenuItems() {
      var wrap = document.getElementById('luxMenuList');
      var totEl = document.getElementById('luxMenuTotalText');
      if (!wrap) return;

      var totalAmt = 0;
      var totalDur = 0;

      wrap.innerHTML = svcs.map(function (s) {
        var isSel = selectedServiceIds.indexOf(String(s.id)) !== -1;
        if (isSel) {
          totalAmt += Number(s.price || 0);
          totalDur += Number(s.duration_minutes || 30);
        }
        return '<div onclick="toggleMenuService(\'' + s.id + '\')" style="cursor:pointer;padding:12px 14px;margin-bottom:8px;border-radius:12px;background:' + (isSel ? 'rgba(197,160,89,0.2)' : '#2B1B12') + ';border:1.5px solid ' + (isSel ? '#C5A059' : '#4A3728') + ';display:flex;justify-content:space-between;align-items:center;">' +
          '<div>' +
            '<div style="font-size:15px;font-weight:700;color:#FFF;">' + (isSel ? '✓ ' : '') + s.name + '</div>' +
            '<div style="font-size:12px;color:#B8A99A;margin-top:2px;">⏱ ' + (s.duration_minutes || 30) + ' mins</div>' +
          '</div>' +
          '<div style="font-family:Georgia,serif;font-size:17px;font-weight:800;color:#C5A059;">₹' + s.price + '</div>' +
        '</div>';
      }).join('');

      totEl.innerHTML = selectedServiceIds.length
        ? selectedServiceIds.length + ' Selected • <strong>₹' + totalAmt + '</strong> (' + totalDur + 'm)'
        : 'Select 1 or more services';
    }

    window.toggleMenuService = function (id) {
      var sid = String(id);
      var idx = selectedServiceIds.indexOf(sid);
      if (idx === -1) selectedServiceIds.push(sid);
      else selectedServiceIds.splice(idx, 1);
      renderMenuItems();
    };

    document.getElementById('luxProceedBookBtn').onclick = function () {
      modal.remove();
      window.openUnlimitedBookingModal();
    };

    renderMenuItems();
  };

  // 3. UNLIMITED MULTI-SERVICE BOOKING POPUP (INSTANT OPEN, NO SCROLLING)
  window.openUnlimitedBookingModal = async function () {
    var old = document.getElementById('gentLuxuryModal');
    if (old) old.remove();

    var svcs = await ensureServicesLoaded();
    if (!selectedDateVal) selectedDateVal = todayIST();

    var savedName = localStorage.getItem('gent_cust_name') || '';
    var savedPhone = localStorage.getItem('gent_cust_phone') || '';

    var modal = document.createElement('div');
    modal.id = 'gentLuxuryModal';
    modal.style.cssText =
      'position:fixed;inset:0;z-index:99999;background:rgba(15,10,6,0.88);' +
      'display:flex;align-items:center;justify-content:center;padding:12px;';

    modal.innerHTML =
      '<div style="width:100%;max-width:540px;background:#FAF7F2;border:2px solid #C5A059;border-radius:18px;overflow:hidden;box-shadow:0 24px 55px rgba(0,0,0,0.65);max-height:90vh;display:flex;flex-direction:column;">' +
        '<div style="background:#1F130C;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid #C5A059;">' +
          '<div>' +
            '<div style="font-size:10px;letter-spacing:2.5px;color:#C5A059;font-weight:700;">GENT & CO • INSTANT RESERVATION</div>' +
            '<h3 style="font-family:Georgia,serif;font-size:20px;color:#FFF;margin:2px 0 0;">Reserve Your Chair</h3>' +
          '</div>' +
          '<button type="button" id="closeBookModalBtn" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;width:34px;height:34px;border-radius:8px;font-size:16px;font-weight:bold;cursor:pointer;">✕</button>' +
        '</div>' +

        '<div style="padding:16px 18px;overflow-y:auto;flex:1;color:#1A110B;">' +
          '<div style="font-size:12px;font-weight:800;letter-spacing:1px;color:#5C4535;text-transform:uppercase;margin-bottom:8px;">1. Select Unlimited Services (जितनी चाहें चुनें)</div>' +
          '<div id="multiSvcChips" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;"></div>' +

          '<div style="background:#1F130C;color:#F7F3EB;padding:10px 14px;border-radius:10px;display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border:1px solid #C5A059;">' +
            '<span id="multiSummaryLabel" style="font-size:12px;color:#E8CFA0;">0 Services • 0 mins</span>' +
            '<strong id="multiSummaryPrice" style="font-family:Georgia,serif;font-size:18px;color:#C5A059;">₹0</strong>' +
          '</div>' +

          '<div style="font-size:12px;font-weight:800;letter-spacing:1px;color:#5C4535;text-transform:uppercase;margin-bottom:6px;">2. Date & Available Slot</div>' +
          '<input type="date" id="multiBookDate" min="' + todayIST() + '" value="' + selectedDateVal + '" style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid #D6C7B2;background:#FFF;font-size:14px;font-weight:700;margin-bottom:10px;" />' +
          '<div id="multiSlotsGrid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:14px;max-height:150px;overflow-y:auto;"></div>' +

          '<div style="font-size:12px;font-weight:800;letter-spacing:1px;color:#5C4535;text-transform:uppercase;margin-bottom:6px;">3. Your Details (Pay Cash / UPI at Studio)</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">' +
            '<input type="text" id="multiCustName" value="' + savedName + '" placeholder="Your Name" style="padding:10px 12px;border-radius:10px;border:1.5px solid #D6C7B2;background:#FFF;font-size:14px;" />' +
            '<input type="tel" id="multiCustPhone" maxlength="10" value="' + savedPhone + '" placeholder="10-digit Mobile" style="padding:10px 12px;border-radius:10px;border:1.5px solid #D6C7B2;background:#FFF;font-size:14px;" />' +
          '</div>' +

          '<div id="multiBookErr" style="color:#B00020;font-size:13px;font-weight:700;margin-bottom:8px;"></div>' +
          '<button type="button" id="multiConfirmBtn" style="width:100%;background:#1F130C;color:#C5A059;border:1.5px solid #C5A059;padding:14px;border-radius:12px;font-size:14px;font-weight:800;letter-spacing:1.2px;cursor:pointer;">CONFIRM RESERVATION</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);
    document.getElementById('closeBookModalBtn').onclick = function () { modal.remove(); };
    modal.onclick = function (e) { if (e.target === modal) modal.remove(); };

    function renderMultiChips() {
      var grid = document.getElementById('multiSvcChips');
      var lbl = document.getElementById('multiSummaryLabel');
      var prc = document.getElementById('multiSummaryPrice');
      if (!grid) return;

      var totPrice = 0;
      var totMins = 0;

      grid.innerHTML = svcs.map(function (s) {
        var active = selectedServiceIds.indexOf(String(s.id)) !== -1;
        if (active) {
          totPrice += Number(s.price || 0);
          totMins += Number(s.duration_minutes || 30);
        }
        return '<div onclick="toggleMultiSvcChip(\'' + s.id + '\')" style="cursor:pointer;padding:10px;border-radius:10px;border:1.5px solid ' + (active ? '#1F130C' : '#D6C7B2') + ';background:' + (active ? '#1F130C' : '#FFF') + ';color:' + (active ? '#F7F3EB' : '#1A110B') + ';">' +
          '<div style="font-size:13px;font-weight:700;">' + (active ? '✓ ' : '+ ') + s.name + '</div>' +
          '<div style="font-size:11px;color:' + (active ? '#C5A059' : '#6B5B4E') + ';margin-top:2px;">₹' + s.price + ' • ' + (s.duration_minutes || 30) + 'm</div>' +
        '</div>';
      }).join('');

      lbl.textContent = selectedServiceIds.length + ' Service(s) • ' + totMins + ' mins';
      prc.textContent = '₹' + totPrice;
    }

    window.toggleMultiSvcChip = function (id) {
      var sid = String(id);
      var idx = selectedServiceIds.indexOf(sid);
      if (idx === -1) selectedServiceIds.push(sid);
      else selectedServiceIds.splice(idx, 1);
      renderMultiChips();
      renderMultiSlots();
    };

    async function renderMultiSlots() {
      var sGrid = document.getElementById('multiSlotsGrid');
      if (!sGrid) return;
      var dt = document.getElementById('multiBookDate').value || todayIST();
      selectedDateVal = dt;

      var totalDur = 0;
      selectedServiceIds.forEach(function (id) {
        var found = svcs.find(function (s) { return String(s.id) === id; });
        if (found) totalDur += Number(found.duration_minutes || 30);
      });
      if (totalDur <= 0) totalDur = 30;

      var client = getClient();
      var busy = [];
      if (client) {
        var aRes = await client.from('appointments').select('start_time, end_time, status').eq('appointment_date', dt);
        (aRes.data || []).forEach(function (a) {
          if (a.status !== 'cancelled') {
            busy.push({ s: timeToMins(a.start_time), e: timeToMins(a.end_time) });
          }
        });
      }

      var now = new Date();
      var nowMins = now.getHours() * 60 + now.getMinutes();
      var isToday = (dt === todayIST());
      var slotsHtml = '';

      for (var m = 7 * 60; m + totalDur <= 20 * 60; m += 15) {
        if (isToday && m <= nowMins + 10) continue;
        var overlap = false;
        for (var b = 0; b < busy.length; b++) {
          if (m < busy[b].e && (m + totalDur) > busy[b].s) {
            overlap = true;
            break;
          }
        }
        if (overlap) continue;

        var t24 = minsToTime24(m);
        var isSel = (selectedTime24 === t24);
        slotsHtml += '<button type="button" onclick="pickMultiSlot(\'' + t24 + '\')" style="padding:8px 4px;border-radius:8px;border:1.5px solid ' + (isSel ? '#C5A059' : '#D6C7B2') + ';background:' + (isSel ? '#1F130C' : '#FFF') + ';color:' + (isSel ? '#C5A059' : '#1A110B') + ';font-size:12px;font-weight:700;cursor:pointer;">' + formatTime12(t24) + '</button>';
      }

      sGrid.innerHTML = slotsHtml || '<div style="grid-column:1/-1;color:#991B1B;font-size:12px;font-weight:700;">No free slots for selected duration on this date.</div>';
    }

    window.pickMultiSlot = function (t24) {
      selectedTime24 = t24;
      renderMultiSlots();
    };

    document.getElementById('multiBookDate').onchange = function () {
      selectedTime24 = '';
      renderMultiSlots();
    };

    document.getElementById('multiConfirmBtn').onclick = async function () {
      var errEl = document.getElementById('multiBookErr');
      var btn = document.getElementById('multiConfirmBtn');
      var name = document.getElementById('multiCustName').value.trim();
      var phone = document.getElementById('multiCustPhone').value.replace(/\D/g, '');
      var dt = document.getElementById('multiBookDate').value;

      if (!selectedServiceIds.length) {
        errEl.textContent = 'कृपया कम से कम 1 सर्विस चुनें।';
        return;
      }
      if (!selectedTime24) {
        errEl.textContent = 'कृपया एक खाली टाइम स्लॉट चुनें।';
        return;
      }
      if (!name || phone.length !== 10) {
        errEl.textContent = 'कृपया अपना नाम और सही 10-डिजिट मोबाइल नंबर डालें।';
        return;
      }

      localStorage.setItem('gent_cust_name', name);
      localStorage.setItem('gent_cust_phone', phone);
      errEl.textContent = '';
      btn.textContent = 'CONFIRMING...';

      var chosen = selectedServiceIds.map(function (id) {
        return svcs.find(function (s) { return String(s.id) === id; });
      }).filter(Boolean);

      var combinedNames = chosen.map(function (s) { return s.name; }).join(' + ');
      var totalPrice = chosen.reduce(function (sum, s) { return sum + Number(s.price || 0); }, 0);
      var totalDur = chosen.reduce(function (sum, s) { return sum + Number(s.duration_minutes || 30); }, 0);
      var startMins = timeToMins(selectedTime24);
      var end24 = minsToTime24(startMins + totalDur);
      var code = 'GC-' + dt.replace(/-/g, '').slice(2) + '-' + Math.floor(1000 + Math.random() * 9000);

      var client = getClient();
      var cid = null;
      var ex = await client.from('customers').select('id').eq('phone', phone).limit(1);
      if (ex.data && ex.data.length) cid = ex.data[0].id;
      else {
        var ins = await client.from('customers').insert([{ full_name: name, phone: phone }]).select('id').single();
        if (ins.error) ins = await client.from('customers').insert([{ name: name, phone: phone }]).select('id').single();
        if (ins.data) cid = ins.data.id;
      }

      var res = await client.from('appointments').insert([{
        customer_id: cid,
        customer_name: name,
        customer_phone: phone,
        service_id: chosen[0].id,
        service_name: combinedNames,
        notes: chosen.length > 1 ? ('Multi-Service: ' + combinedNames) : '',
        appointment_date: dt,
        start_time: selectedTime24 + ':00',
        end_time: end24 + ':00',
        service_price: totalPrice,
        duration_minutes: totalDur,
        status: 'confirmed',
        payment_status: 'unpaid',
        booking_code: code
      }]).select('*').single();

      btn.textContent = 'CONFIRM RESERVATION';
      if (res.error) {
        errEl.textContent = 'Error: ' + res.error.message;
        return;
      }

      modal.remove();
      showInstantVipConfirmationModal(res.data || {
        booking_code: code,
        customer_name: name,
        customer_phone: phone,
        service_name: combinedNames,
        appointment_date: dt,
        start_time: selectedTime24 + ':00',
        service_price: totalPrice
      });
    };

    renderMultiChips();
    renderMultiSlots();
  };

  // 4. INSTANT VIP CONFIRMATION POPUP FOR MULTI-SERVICE BOOKING
  async function showInstantVipConfirmationModal(appt) {
    scheduleAutoReminder(appt);

    var old = documen
