(function () {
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

  var lastCode = '';

  async function enhanceConfirmationBox() {
    handleRememberCustomer();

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
    if (document.getElementById('liveTokenConfirmBox') && lastCode === bookingId) return;
    lastCode = bookingId;

    var oldBox = document.getElementById('liveTokenConfirmBox');
    if (oldBox) oldBox.remove();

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

    var waitLabel = aheadCount === 0
      ? '0 min (आपका नंबर पहले है!)'
      : '~' + waitMins + ' min (' + aheadCount + ' लोग आगे हैं)';

    var box = document.createElement('div');
    box.id = 'liveTokenConfirmBox';
    box.style.cssText = 'margin:16px 0;padding:14px;background:#FAF7F2;border:1.5px solid #C5A059;border-radius:12px;display:flex;flex-direction:column;gap:8px;text-align:left;';
    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span style="color:#6B5B4E;font-size:14px;font-weight:600;">Live Token Number</span>' +
        '<strong style="background:#1F130C;color:#C5A059;padding:4px 12px;border-radius:8px;font-size:16px;">#' + tokenNo + '</strong>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span style="color:#6B5B4E;font-size:14px;font-weight:600;">Estimated Waiting</span>' +
        '<strong style="color:#065F46;font-size:14px;">' + waitLabel + '</strong>' +
      '</div>' +
      '<div style="background:#FEF3C7;color:#92400E;padding:8px 10px;border-radius:8px;font-size:12px;font-weight:700;text-align:center;">' +
        '🔔 Reminder: कृपया अपने समय से 10 मिनट पहले स्टूडियो पहुँचें।' +
      '</div>';

    var btnRow = waBtn.parentElement;
    if (btnRow && btnRow.parentElement) {
      btnRow.parentElement.insertBefore(box, btnRow);
    }
  }

  setInterval(enhanceConfirmationBox, 800);
})();
      
