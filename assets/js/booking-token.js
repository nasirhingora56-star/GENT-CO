(function () {
  var isRunning = false;

  function handleRememberCustomer() {
    var inputs = document.querySelectorAll('input');
    for (var i = 0; i < inputs.length; i++) {
      var inp = inputs[i];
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

  async function enhanceConfirmationBox() {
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

    // Strictly prevent duplicate boxes
    var existing = document.getElementById('liveTokenConfirmBox');
    if (existing && existing.dataset.code === bookingId) return;

    isRunning = true;
    try {
      var oldAll = document.querySelectorAll('#liveTokenConfirmBox');
      for (var k = 0; k < oldAll.length; k++) oldAll[k].remove();

      var client = window.supabaseClient || (typeof sb !== 'undefined' ? sb : null);
      if (!client && window.supabase && window.SUPABASE_URL) {
        client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      }

      var tokenNo = 1;
      var aheadCount = 0;
      var waitMins = 0;

      if (client) {
        var aRes = await client.from('appointments').select('*').order('created_at', { ascending: true });
        var list = aRes.data || [];
        var target = list.find(function (x) { return x.booking_code === bookingId; });
        var targetDate = target ? String(target.appointment_date || '').slice(0, 10) : '';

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
        'color:#F7F3EB;text-align:left;position:relative;overflow:hidden;';

      box.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(197,160,89,0.28);padding-bottom:12px;margin-bottom:12px;">' +
          '<div>' +
            '<div style="font-size:10px;letter-spacing:2.5px;color:#C5A059;font-weight:700;text-transform:uppercase;">GENT & CO • VIP QUEUE PASS</div>' +
            '<div style="font-size:13px;color:#D6C7B2;margin-top:3px;">Live Studio Token</div>' +
          '</div>' +
          '<div style="background:linear-gradient(135deg,#E8CFA0,#C5A059);color:#1A110B;font-family:Georgia,serif;font-size:24px;font-weight:800;padding:4px 16px;border-radius:10px;letter-spacing:1px;box-shadow:0 4px 12px rgba(197,160,89,0.35);">' +
            '#' + tokenNo +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<span style="font-size:12px;letter-spacing:1px;color:#B8A99A;text-transform:uppercase;">Estimated Wait</span>' +
          '<span style="font-size:13px;font-weight:700;color:#6EE7B7;letter-spacing:0.5px;">● ' + waitText + '</span>' +
        '</div>' +
        '<div style="background:rgba(197,160,89,0.12);border:1px solid rgba(197,160,89,0.35);border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:8px;">' +
          '<span style="font-size:14px;">🕰️</span>' +
          '<span style="font-size:12px;color:#E8CFA0;line-height:1.4;">Please arrive <strong>10 minutes prior</strong> to your slot for seamless grooming service.</span>' +
        '</div>';

      var btnRow = waBtn.parentElement;
      if (btnRow && btnRow.parentElement) {
        btnRow.parentElement.insertBefore(box, btnRow);
      }
    } finally {
      isRunning = false;
    }
  }

  setInterval(enhanceConfirmationBox, 900);
})();
    
