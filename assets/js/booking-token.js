(function () {
  // 1. REMEMBER CUSTOMER NAME & PHONE FOR NEXT BOOKING
  function handleRememberCustomer() {
    var inputs = document.querySelectorAll('input');
    var nameInp = null;
    var phoneInp = null;

    for (var i = 0; i < inputs.length; i++) {
      var ph = (inputs[i].placeholder || '').toLowerCase();
      var id = (inputs[i].id || '').toLowerCase();
      if (inputs[i].type === 'tel' || ph.indexOf('9876') !== -1 || id.indexOf('phone') !== -1) {
        phoneInp = inputs[i];
      } else if (inputs[i].type === 'text' && (ph.indexOf('name') !== -1 || id.indexOf('name') !== -1)) {
        nameInp = inputs[i];
      }
    }

    if (nameInp && !nameInp.dataset.remBound) {
      nameInp.dataset.remBound = '1';
      var savedName = localStorage.getItem('gent_cust_name');
      if (savedName && !nameInp.value) nameInp.value = savedName;
      nameInp.addEventListener('change', function () {
        if (nameInp.value.trim()) localStorage.setItem('gent_cust_name', nameInp.value.trim());
      });
    }

    if (phoneInp && !phoneInp.dataset.remBound) {
      phoneInp.dataset.remBound = '1';
      var savedPhone = localStorage.getItem('gent_cust_phone');
      if (savedPhone && !phoneInp.value) phoneInp.value = savedPhone;
      phoneInp.addEventListener('change', function () {
        if (phoneInp.value.trim()) localStorage.setItem('gent_cust_phone', phoneInp.value.trim());
      });
    }
  }

  // 2. SHOW LIVE TOKEN NUMBER & WAITING TIME ON CONFIRMATION SCREEN
  var lastProcessedCode = '';

  async function enhanceConfirmationBox() {
    handleRememberCustomer();

    var bodyText = document.body.innerText || '';
    if (bodyText.indexOf('RESERVATION CONFIRMED') === -1) return;

    var match = bodyText.match(/GC-\d+-\d+/);
    var bookingId = match ? match[0] : '';
    if (!bookingId || bookingId === lastProcessedCode) return;

    var allDivs = document.querySelectorAll('div, p, span');
    var payMethodRow = null;
    for (var i = 0; i < allDivs.length; i++) {
      if (allDivs[i].textContent.trim() === 'Payment Method') {
        payMethodRow = allDivs[i].parentElement;
        break;
      }
    }
    if (!payMethodRow || document.getElementById('liveTokenConfirmBox')) return;

    lastProcessedCode = bookingId;

    // Fetch today's queue from Supabase to calculate exact Token & Wait Time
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
      : '~' + waitMins + ' min (' + aheadCount + ' लोग आपसे आगे हैं)';

    var box = document.createElement('div');
    box.id = 'liveTokenConfirmBox';
    box.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1.5px dashed #C5A059;display:flex;flex-direction:column;gap:8px;';
    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span style="color:#6B5B4E;font-size:14px;">Live Token Number</span>' +
        '<strong style="background:#1F130C;color:#C5A059;padding:3px 12px;border-radius:8px;font-size:16px;">#' + tokenNo + '</strong>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span style="color:#6B5B4E;font-size:14px;">Estimated Waiting</span>' +
        '<strong style="color:#065F46;font-size:14px;">' + waitLabel + '</strong>' +
      '</div>' +
      '<div style="background:#FEF3C7;color:#92400E;padding:8px 10px;border-radius:8px;font-size:12px;font-weight:600;text-align:center;">' +
        '🔔 Reminder: कृपया अपने समय से 10 मिनट पहले स्टूडियो पहुँचें।' +
      '</div>';

    payMethodRow.parentElement.appendChild(box);
  }

  setInterval(enhanceConfirmationBox, 1000);
})();
