  async function openWalkInModal() {
    var c = db();
    if (!c) return;
    var sRes = await c.from('services').select('*').order('created_at', { ascending: true });
    var svcs = (sRes.data || []).filter(function (s) { return s.is_active !== false; });
    var sel = [], selTime = '', payMode = 'unpaid';

    var old = document.getElementById('walkInMod'); if (old) old.remove();
    var m = document.createElement('div'); m.id = 'walkInMod';
    m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(12,8,5,0.9);display:flex;align-items:center;justify-content:center;padding:12px;';
    m.innerHTML =
      '<div style="width:96%;max-width:620px;background:#FAF7F2;border:2px solid #C5A059;border-radius:18px;overflow:hidden;max-height:94vh;display:flex;flex-direction:column;">' +
        '<div style="background:#1F130C;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;">' +
          '<strong style="color:#C5A059;font-size:18px;">⚡ Fast Walk-In • 2-Tap Entry</strong>' +
          '<button id="wClose" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:5px 12px;border-radius:8px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div style="padding:16px;overflow-y:auto;color:#1A110B;">' +
          '<div style="font-size:12px;font-weight:900;margin-bottom:6px;color:#5C4535;">1. TAP SERVICE (કયું કામ?)</div>' +
          '<div id="wSvcs" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;"></div>' +

          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
            '<span style="font-size:12px;font-weight:900;color:#5C4535;">2. TIME (Auto-Selected Next Free)</span>' +
            '<span id="wNextBadge" style="font-size:11px;font-weight:800;background:#10B981;color:#052E16;padding:2px 8px;border-radius:20px;">⚡ Next Free Ready</span>' +
          '</div>' +
          '<div id="wSlots" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px;max-height:115px;overflow-y:auto;"></div>' +

          '<div style="font-size:12px;font-weight:900;margin-bottom:6px;color:#5C4535;">3. CUSTOMER (Optional • ખાલી છોડી શકો)</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">' +
            '<input id="wPhone" type="tel" inputmode="numeric" maxlength="10" placeholder="Mobile (Auto-fills Name)" style="padding:11px;border-radius:8px;border:1.5px solid #C5A059;font-weight:700;" />' +
            '<input id="wName" placeholder="Name (Default: Guest)" style="padding:11px;border-radius:8px;border:1.5px solid #C5A059;font-weight:700;" />' +
          '</div>' +

          '<div style="font-size:12px;font-weight:900;margin-bottom:6px;color:#5C4535;">4. PAYMENT (1-Tap)</div>' +
          '<div id="wPayPills" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px;">' +
            '<button type="button" data-m="unpaid" class="wPayBtn" style="padding:9px 4px;border-radius:8px;border:1.5px solid #1F130C;background:#1F130C;color:#C5A059;font-size:11px;font-weight:900;cursor:pointer;">After Cut</button>' +
            '<button type="button" data-m="paid" class="wPayBtn" style="padding:9px 4px;border-radius:8px;border:1.5px solid #1F130C;background:#FFF;color:#1A110B;font-size:11px;font-weight:900;cursor:pointer;">✓ Full Paid</button>' +
            '<button type="button" data-m="baki" class="wPayBtn" style="padding:9px 4px;border-radius:8px;border:1.5px solid #1F130C;background:#FFF;color:#1A110B;font-size:11px;font-weight:900;cursor:pointer;">📒 Baki</button>' +
            '<button type="button" data-m="partial" class="wPayBtn" style="padding:9px 4px;border-radius:8px;border:1.5px solid #1F130C;background:#FFF;color:#1A110B;font-size:11px;font-weight:900;cursor:pointer;">½ Part Pay</button>' +
          '</div>' +
          '<input id="wPaidAmt" type="number" inputmode="numeric" placeholder="કેટલા ₹ જમા થયા? (Enter Paid ₹)" style="display:none;width:100%;box-sizing:border-box;padding:11px;border-radius:8px;border:2px solid #2563EB;margin-bottom:10px;font-weight:800;" />' +

          '<div id="wErr" style="color:#B00020;font-size:12px;font-weight:800;margin-bottom:8px;"></div>' +
          '<button id="wSave" style="width:100%;background:#1F130C;color:#C5A059;border:2px solid #C5A059;padding:15px;border-radius:12px;font-size:16px;font-weight:900;cursor:pointer;">⚡ ADD TO QUEUE</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);
    document.getElementById('wClose').onclick = function () { m.remove(); };

    document.getElementById('wPhone').oninput = async function () {
      var ph = this.value.replace(/\D/g, '');
      if (ph.length === 10) {
        var ex = await c.from('customers').select('full_name,name').eq('phone', ph).limit(1);
        if (ex.data && ex.data.length) {
          var foundName = ex.data[0].full_name || ex.data[0].name;
          if (foundName && !document.getElementById('wName').value.trim()) {
            document.getElementById('wName').value = foundName;
          }
        }
      }
    };

    document.querySelectorAll('.wPayBtn').forEach(function (b) {
      b.onclick = function () {
        payMode = b.getAttribute('data-m');
        document.querySelectorAll('.wPayBtn').forEach(function (x) {
          var active = x.getAttribute('data-m') === payMode;
          x.style.background = active ? '#1F130C' : '#FFF';
          x.style.color = active ? '#C5A059' : '#1A110B';
        });
        document.getElementById('wPaidAmt').style.display = (payMode === 'partial') ? 'block' : 'none';
      };
    });

    function updateSaveBtnLabel() {
      var ch = sel.map(function (id) { return svcs.find(function (x) { return String(x.id) === id; }); }).filter(Boolean);
      var price = ch.reduce(function (a, b) { return a + Number(b.price || 0); }, 0);
      var saveBtn = document.getElementById('wSave');
      if (!ch.length) {
        saveBtn.textContent = '1️⃣ SELECT A SERVICE ABOVE';
      } else if (!selTime) {
        saveBtn.textContent = 'NO FREE SLOT LEFT TODAY';
      } else {
        saveBtn.textContent = '⚡ ADD TO QUEUE • ₹' + price + ' (' + OakUtils.formatTime12(selTime) + ')';
      }
    }

    function renderChips() {
      document.getElementById('wSvcs').innerHTML = svcs.map(function (s) {
        var on = sel.indexOf(String(s.id)) !== -1;
        return '<div data-id="' + s.id + '" class="wChip" style="cursor:pointer;padding:11px;border-radius:10px;border:2px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#F7F3EB' : '#1A110B') + ';font-size:14px;">' +
          '<strong>' + (on ? '✓ ' : '') + s.name + '</strong><br>' +
          '<small style="color:#C5A059;font-weight:800;">₹' + s.price + ' • ' + (s.duration_minutes || 30) + 'm</small>' +
        '</div>';
      }).join('');
      document.querySelectorAll('.wChip').forEach(function (el) {
        el.onclick = function () {
          var id = el.getAttribute('data-id'), ix = sel.indexOf(id);
          ix === -1 ? sel.push(id) : sel.splice(ix, 1);
          renderChips(); renderSlots();
        };
      });
    }

    async function renderSlots() {
      var dt = OakUtils.getISTTodayString(), dur = 0;
      sel.forEach(function (id) { var f = svcs.find(function (x) { return String(x.id) === id; }); if (f) dur += Number(f.duration_minutes || 30); });
      if (dur <= 0) dur = 30;
      var r = await c.from('appointments').select('start_time,end_time,status').eq('appointment_date', dt);
      var busy = (r.data || []).filter(function (a) { return a.status !== 'cancelled'; }).map(function (a) { return { s: OakUtils.timeToMinutes(a.start_time), e: OakUtils.timeToMinutes(a.end_time) }; });
      var nowM = OakUtils.getISTCurrentMinutes();
      var freeTimes = [];
      for (var m = Math.max(420, Math.floor(nowM / 15) * 15); m + dur <= 1200; m += 15) {
        if (busy.some(function (b) { return m < b.e && m + dur > b.s; })) continue;
        freeTimes.push(OakUtils.minutesToTime(m).slice(0, 5));
      }
      if (freeTimes.length && freeTimes.indexOf(selTime) === -1) {
        selTime = freeTimes[0];
      } else if (!freeTimes.length) {
        selTime = '';
      }

      var h = freeTimes.map(function (t24, idx) {
        var on = selTime === t24;
        return '<button type="button" data-t="' + t24 + '" class="wSlotBtn" style="padding:8px 3px;border-radius:7px;border:1.5px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#C5A059' : '#1A110B') + ';font-size:11px;font-weight:800;cursor:pointer;">' +
          (idx === 0 ? '⚡ ' : '') + OakUtils.formatTime12(t24) +
        '</button>';
      }).join('');

      document.getElementById('wSlots').innerHTML = h || '<div style="grid-column:1/-1;color:#991B1B;font-size:12px;font-weight:700;">No free slots left today.</div>';
      document.querySelectorAll('.wSlotBtn').forEach(function (b) {
        b.onclick = function () { selTime = b.getAttribute('data-t'); renderSlots(); };
      });
      updateSaveBtnLabel();
    }

    document.getElementById('wSave').onclick = async function () {
      var err = document.getElementById('wErr');
      err.textContent = '';
      var nm = document.getElementById('wName').value.trim() || 'Walk-In Guest';
      var rawPh = document.getElementById('wPhone').value.replace(/\D/g, '');
      var ph = (rawPh.length === 10) ? rawPh : ('90000' + Math.floor(10000 + Math.random() * 89999));
      if (!sel.length || !selTime) { err.textContent = 'Select at least 1 service.'; return; }

      var saveBtn = document.getElementById('wSave');
      saveBtn.disabled = true; saveBtn.textContent = '⏳ SAVING...';

      var ex = await c.from('customers').select('id').eq('phone', ph).limit(1);
      var cid = (ex.data && ex.data.length) ? ex.data[0].id : null;
      if (!cid) {
        var ins = await c.from('customers').insert([{ full_name: nm, phone: ph }]).select('id').single();
        if (ins.error) ins = await c.from('customers').insert([{ name: nm, phone: ph }]).select('id').single();
        if (ins.data) cid = ins.data.id;
      }

      var ch = sel.map(function (id) { return svcs.find(function (x) { return String(x.id) === id; }); }).filter(Boolean);
      var names = ch.map(function (x) { return x.name; }).join(' + ');
      var price = ch.reduce(function (a, b) { return a + Number(b.price || 0); }, 0);
      var dur = ch.reduce(function (a, b) { return a + Number(b.duration_minutes || 30); }, 0);
      var paidAmt = payMode === 'paid' ? price : (payMode === 'partial' ? Number(document.getElementById('wPaidAmt').value || 0) : 0);

      var dt = OakUtils.getISTTodayString();
      var code = 'WK-' + Math.floor(1000 + Math.random() * 9000);
      var end24 = OakUtils.minutesToTime(OakUtils.timeToMinutes(selTime) + dur);
      var res = await c.from('appointments').insert([{
        customer_id: cid, customer_name: nm, customer_phone: ph, service_id: ch[0].id,
        service_name: names, appointment_date: dt, start_time: selTime + ':00', end_time: end24,
        service_price: price, paid_amount: paidAmt, duration_minutes: dur,
        status: 'confirmed', payment_status: payMode, booking_code: code
      }]);
      if (res.error) {
        err.textContent = res.error.message;
        saveBtn.disabled = false; updateSaveBtnLabel();
        return;
      }
      m.remove();
      window.location.reload();
    };

    renderChips(); renderSlots();
  }

  injectBar();
  setInterval(refreshTopStatus, 5000);
  setTimeout(refreshTopStatus, 600);
})();
                                                                                                                                                                                                        
