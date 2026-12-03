(function () {
  function getDb() {
    return window.supabaseClient || (typeof sb !== 'undefined' ? sb : null);
  }
  function addBtn() {
    if (document.getElementById('heroMyBookingBtn')) return;
    var btns = document.querySelectorAll('a, button');
    for (var i = 0; i < btns.length; i++) {
      if ((btns[i].textContent || '').trim().toUpperCase() === 'EXPLORE MENU') {
        var b = document.createElement('button');
        b.type = 'button';
        b.id = 'heroMyBookingBtn';
        b.textContent = 'MY BOOKING';
        b.style.cssText = 'border:1.5px solid #C5A059;color:#E8CFA0;background:rgba(197,160,89,0.14);padding:14px 22px;border-radius:10px;font-size:12px;font-weight:700;letter-spacing:1.2px;cursor:pointer;';
        b.onclick = openMyBox;
        btns[i].parentElement.style.flexWrap = 'wrap';
        btns[i].parentElement.appendChild(b);
        break;
      }
    }
  }
  function openMyBox() {
    var old = document.getElementById('myBModal');
    if (old) old.remove();
    var sp = localStorage.getItem('gent_cust_phone') || '';
    var m = document.createElement('div');
    m.id = 'myBModal';
    m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(12,8,5,0.88);display:flex;align-items:center;justify-content:center;padding:12px;';
    m.innerHTML = '<div style="width:100%;max-width:420px;background:#1F130C;border:1.5px solid #C5A059;border-radius:16px;padding:18px;color:#F7F3EB;">' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:10px;"><strong style="color:#C5A059;">My Bookings</strong><button onclick="document.getElementById(\'myBModal\').remove()" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:3px 9px;border-radius:6px;">✕</button></div>' +
      '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="myBPh" type="tel" maxlength="10" value="' + sp + '" placeholder="10-digit Mobile" style="flex:1;padding:9px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /><button id="myBGo" style="background:#C5A059;color:#1A110B;border:none;padding:9px 14px;border-radius:8px;font-weight:800;">FIND</button></div>' +
      '<div id="myBList"></div></div>';
    document.body.appendChild(m);
    document.getElementById('myBGo').onclick = searchMy;
    if (sp.length === 10) searchMy();
  }
  async function searchMy() {
    var ph = document.getElementById('myBPh').value.replace(/\D/g, '');
    var box = document.getElementById('myBList');
    if (ph.length !== 10) { box.innerHTML = '<small style="color:#FCA5A5;">10-digit number daalein</small>'; return; }
    localStorage.setItem('gent_cust_phone', ph);
    var r = await getDb().from('appointments').select('*').eq('customer_phone', ph).order('created_at', { ascending: false });
    var act = (r.data || []).filter(function (a) { return a.status !== 'cancelled' && a.status !== 'completed'; });
    box.innerHTML = act.length ? act.map(function (a) {
      return '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:8px;padding:10px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="font-size:12px;"><strong style="color:#C5A059;">' + (a.service_name || 'Grooming') + '</strong><br>' + String(a.appointment_date).slice(0, 10) + ' • ' + String(a.start_time).slice(0, 5) + '</div>' +
        '<button onclick="delMyB(\'' + a.id + '\')" style="background:#991B1B;color:#FFF;border:none;padding:6px 10px;border-radius:6px;font-size:11px;">Cancel</button></div>';
    }).join('') : '<small style="color:#B8A99A;">Koi active booking nahi hai.</small>';
  }
  window.delMyB = async function (id) {
    if (!confirm('Booking cancel karein?')) return;
    await getDb().from('appointments').update({ status: 'cancelled' }).eq('id', id);
    searchMy();
  };
  setInterval(addBtn, 1000);
})();

