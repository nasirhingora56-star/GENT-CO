(function () {
  var lock = false;
  function getDb() {
    return window.supabaseClient || (typeof sb !== 'undefined' ? sb : null);
  }
  async function showPass() {
    if (lock) return;
    var btns = document.querySelectorAll('button, a');
    var wa = null;
    for (var i = 0; i < btns.length; i++) {
      var t = (btns[i].textContent || '').toUpperCase();
      if (t.indexOf('WHATSAPP') !== -1 && t.indexOf('CONFIRMATION') !== -1) { wa = btns[i]; break; }
    }
    if (!wa) return;
    var m = (document.body.innerText || '').match(/GC-\d+-\d+/);
    var code = m ? m[0] : '';
    if (!code || document.getElementById('vipPassBox')) return;
    lock = true;
    try {
      var r = await getDb().from('appointments').select('*').eq('booking_code', code).limit(1);
      var a = (r.data && r.data.length) ? r.data[0] : null;
      var tm = a ? String(a.start_time || '').slice(0, 5) : 'Confirmed';
      var dt = a ? String(a.appointment_date || '').slice(0, 10) : '';
      var gCal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('GENT & CO (' + code + ')') + '&dates=' + dt.replace(/-/g, '') + 'T' + tm.replace(':', '') + '00/' + dt.replace(/-/g, '') + 'T' + tm.replace(':', '') + '30';
      var box = document.createElement('div');
      box.id = 'vipPassBox';
      box.style.cssText = 'margin:16px 0;padding:16px;border-radius:14px;background:#1F130C;border:1.5px solid #C5A059;color:#F7F3EB;text-align:left;';
      box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="color:#C5A059;font-size:12px;">VIP RESERVATION PASS</strong><span style="background:#C5A059;color:#1A110B;padding:3px 10px;border-radius:6px;font-weight:800;">' + tm + '</span></div>' +
        '<div style="font-size:12px;color:#E8CFA0;margin-bottom:10px;">🔔 कृपया अपने समय से 10 मिनट पहले स्टूडियो पहुँचें।</div>' +
        '<div style="display:flex;justify-content:space-between;"><a href="' + gCal + '" target="_blank" style="border:1px solid #C5A059;color:#E8CFA0;padding:6px 10px;border-radius:6px;font-size:11px;text-decoration:none;">📅 Set Alarm</a>' +
        '<button type="button" onclick="cancelVip(\'' + code + '\')" style="background:transparent;border:1px solid #F87171;color:#FCA5A5;padding:6px 10px;border-radius:6px;font-size:11px;">✕ Cancel</button></div>';
      wa.parentElement.parentElement.insertBefore(box, wa.parentElement);
    } finally { lock = false; }
  }
  window.cancelVip = async function (code) {
    if (!confirm('Booking cancel karein?')) return;
    await getDb().from('appointments').update({ status: 'cancelled' }).eq('booking_code', code);
    window.location.reload();
  };
  setInterval(showPass, 1000);
})();
