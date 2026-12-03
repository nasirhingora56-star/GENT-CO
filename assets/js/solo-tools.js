(function () {
  function db() { return window.supabaseClient || null; }

  function injectBar() {
    if (document.getElementById('soloOwnerBar')) return;
    var bar = document.createElement('div');
    bar.id = 'soloOwnerBar';
    bar.style.cssText = 'background:#1F130C;border-bottom:2px solid #C5A059;padding:12px 16px;color:#F7F3EB;font-family:sans-serif;position:sticky;top:0;z-index:9999;';
    bar.innerHTML =
      '<div style="max-width:1100px;margin:0 auto;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;">' +
        '<div><strong style="color:#C5A059;font-size:15px;">👑 GENT & CO • OWNER CONTROL</strong><div id="waAlertTxt" style="font-size:12px;color:#B8A99A;margin-top:2px;">Live Studio Ready</div></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<a id="waAlertBtn" href="#" target="_blank" style="display:none;background:#10B981;color:#06281E;padding:9px 14px;border-radius:8px;font-size:12px;font-weight:800;text-decoration:none;">📲 10-MIN WHATSAPP</a>' +
          '<button type="button" id="openWalkInBtn" style="background:#C5A059;color:#1A110B;border:none;padding:9px 15px;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;">+ QUICK WALK-IN</button>' +
          '<button type="button" id="openBakiBtn" style="background:#7F1D1D;color:#FECACA;border:1px solid #F87171;padding:9px 15px;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;">📒 BAKI (₹0)</button>' +
          '<a href="token.html" target="_blank" style="border:1px solid #C5A059;color:#E8CFA0;padding:9px 14px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;">📺 LIVE TV</a>' +
        '</div>' +
      '</div>';
    document.body.insertBefore(bar, document.body.firstChild);
    document.getElementById('openWalkInBtn').onclick = openWalkInModal;
    document.getElementById('openBakiBtn').onclick = openBakiModal;
  }

  async function refreshTopStatus() {
    injectBar();
    var c = db();
    if (!c) return;
    var dt = OakUtils.getISTTodayString();
    var nowM = OakUtils.getISTCurrentMinutes();

    var r = await c.from('appointments').select('*').eq('appointment_date', dt).order('start_time', { ascending: true });
    var list = (r.data || []).filter(function (a) { return a.status !== 'cancelled' && a.status !== 'completed'; });

    var due = list.find(function (a) {
      var diff = OakUtils.timeToMinutes(a.start_time) - nowM;
      return diff >= 0 && diff <= 15;
    });

    var txt = document.getElementById('waAlertTxt');
    var btn = document.getElementById('waAlertBtn');
    if (due) {
      var tm = OakUtils.formatTime12(due.start_time);
      var msg = 'Hello ' + due.customer_name + ', your GENT & CO slot (' + (due.service_name || 'Grooming') + ') is at ' + tm + '. Please arrive in 10 mins! • તમારો નંબર 10 મિનિટમાં આવવાનો છે.';
      txt.innerHTML = '<span style="color:#6EE7B7;font-weight:700;">● Next Due: ' + due.customer_name + ' (' + tm + ')</span>';
      btn.href = 'https://wa.me/91' + String(due.customer_phone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(msg);
      btn.style.display = 'inline-block';
    } else {
      txt.textContent = list.length ? ('Active Queue Today: ' + list.length + ' • Next: ' + list[0].customer_name + ' at ' + OakUtils.formatTime12(list[0].start_time)) : 'No pending bookings right now.';
      btn.style.display = 'none';
    }

    var bRes = await c.from('appointments').select('service_price,paid_amount,payment_status,status').neq('status', 'cancelled');
    var totalBaki = 0;
    (bRes.data || []).forEach(function (a) {
      if (a.payment_status === 'baki' || a.payment_status === 'partial') {
        var tot = Number(a.service_price || 0);
        var pd = Number(a.paid_amount || 0);
        if (tot > pd) totalBaki += (tot - pd);
      }
    });
    var bBtn = document.getElementById('openBakiBtn');
    if (bBtn) bBtn.textContent = '📒 BAKI (₹' + totalBaki + ')';
  }

  async function openBakiModal() {
    var c = db();
    if (!c) return;
    var old = document.getElementById('bakiMod'); if (old) old.remove();
    var m = document.createElement('div'); m.id = 'bakiMod';
    m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(12,8,5,0.9);display:flex;align-items:center;justify-content:center;padding:16px;';
    m.innerHTML =
      '<div style="width:96%;max-width:720px;background:#1F130C;border:2px solid #C5A059;border-radius:18px;padding:20px;color:#F7F3EB;max-height:90vh;display:flex;flex-direction:column;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #4A3728;padding-bottom:12px;margin-bottom:12px;">' +
          '<strong style="color:#C5A059;font-size:19px;">📒 Baki / Khata Register • બાકી હિસાબ</strong>' +
          '<button id="bClose" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:5px 12px;border-radius:8px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:12px;padding:12px;margin-bottom:14px;">' +
          '<div style="font-size:11px;font-weight:800;color:#C5A059;margin-bottom:8px;">+ ADD DIRECT BAKI / PART-PAYMENT • નવી બાકી ઉમેરો</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">' +
            '<input id="bkName" placeholder="Customer Name / નામ" style="padding:10px;border-radius:8px;border:1px solid #5C4535;background:#1F130C;color:#FFF;" />' +
            '<input id="bkPhone" type="tel" maxlength="10" placeholder="10-digit Mobile" style="padding:10px;border-radius:8px;border:1px solid #5C4535;background:#1F130C;color:#FFF;" />' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1.2fr 0.8fr 0.8fr auto;gap:8px;">' +
            '<input id="bkNote" placeholder="Service / Note" style="padding:10px;border-radius:8px;border:1px solid #5C4535;background:#1F130C;color:#FFF;" />' +
            '<input id="bkTot" type="number" placeholder="Total Bill ₹" style="padding:10px;border-radius:8px;border:1px solid #5C4535;background:#1F130C;color:#FFF;" />' +
            '<input id="bkPaidNow" type="number" placeholder="Paid ₹ (0)" style="padding:10px;border-radius:8px;border:1px solid #5C4535;background:#1F130C;color:#FFF;" />' +
            '<button type="button" id="bkAddBtn" style="background:#C5A059;color:#1A110B;border:none;padding:10px 16px;border-radius:8px;font-weight:800;cursor:pointer;">SAVE</button>' +
          '</div>' +
          '<div id="bkErr" style="color:#FCA5A5;font-size:12px;font-weight:700;margin-top:6px;"></div>' +
        '</div>' +
        '<div id="bakiList" style="overflow-y:auto;flex:1;">Loading...</div>' +
      '</div>';
    document.body.appendChild(m);
    document.getElementById('bClose').onclick = function () { m.remove(); };

    document.getElementById('bkAddBtn').onclick = async function () {
      var errBox = document.getElementById('bkErr');
      errBox.textContent = '';
      var nm = document.getElementById('bkName').value.trim();
      var ph = document.getElementById('bkPhone').value.replace(/\D/g, '');
      var nt = document.getElementById('bkNote').value.trim() || 'Grooming Baki';
      var totAmt = Number(document.getElementById('bkTot').value || 0);
      var paidNow = Number(document.getElementById('bkPaidNow').value || 0);
      if (!nm || totAmt <= 0 || paidNow >= totAmt) {
        errBox.textContent = 'Enter name, Total Bill ₹, and Paid ₹ less than Total Bill.';
        return;
      }

      var btn = document.getElementById('bkAddBtn');
      btn.textContent = '...'; btn.disabled = true;

      try {
        var usePh = (ph.length === 10) ? ph : ('90000' + Math.floor(10000 + Math.random() * 89999));
        var ex = await c.from('customers').select('id').eq('phone', usePh).limit(1);
        var cid = (ex.data && ex.data.length) ? ex.data[0].id : null;
        if (!cid) {
          var ins = await c.from('customers').insert([{ full_name: nm, phone: usePh }]).select('id').single();
          if (ins.error) ins = await c.from('customers').insert([{ name: nm, phone: usePh }]).select('id').single();
          if (ins.data) cid = ins.data.id;
        }

        var sRes = await c.from('services').select('id').limit(1);
        var defaultSvcId = (sRes.data && sRes.data.length) ? sRes.data[0].id : null;

        var dt = OakUtils.getISTTodayString();
        var payStatus = paidNow > 0 ? 'partial' : 'baki';
        var payload = {
          customer_id: cid, customer_name: nm, customer_phone: usePh,
          service_name: nt, appointment_date: dt, start_time: '12:00:00', end_time: '12:15:00',
          service_price: totAmt, paid_amount: paidNow, duration_minutes: 15,
          status: 'completed', payment_status: payStatus, booking_code: 'BK-' + Math.floor(1000 + Math.random() * 9000)
        };
        if (defaultSvcId) payload.service_id = defaultSvcId;

        var res = await c.from('appointments').insert([payload]);
        if (res.error) {
          errBox.textContent = 'Error: ' + res.error.message;
        } else {
          document.getElementById('bkName').value = '';
          document.getElementById('bkPhone').value = '';
          document.getElementById('bkNote').value = '';
          document.getElementById('bkTot').value = '';
          document.getElementById('bkPaidNow').value = '';
          await renderBakiRows();
          await refreshTopStatus();
        }
      } finally {
        btn.textContent = 'SAVE'; btn.disabled = false;
      }
    };

    var groupedList = [];

    async function renderBakiRows() {
      var r = await c.from('appointments').select('*').in('payment_status', ['baki', 'partial']).neq('status', 'cancelled').order('created_at', { ascending: true });
      var rows = (r.data || []).filter(function (a) { return Number(a.service_price || 0) > Number(a.paid_amount || 0); });
      var box = document.getElementById('bakiList');
      if (!rows.length) {
        box.innerHTML = '<p style="color:#6EE7B7;text-align:center;padding:24px;">✨ કોઈ બાકી નથી! All accounts clear.</p>';
        return;
      }

      var map = {};
      rows.forEach(function (a) {
        var cleanPh = String(a.customer_phone || '').replace(/\D/g, '');
        var hasRealPh = (cleanPh.length === 10 && !cleanPh.startsWith('90000'));
        var key = hasRealPh ? ('PH_' + cleanPh) : ('NM_' + String(a.customer_name || 'Guest').trim().toLowerCase());
        if (!map[key]) {
          map[key] = {
            name: a.customer_name || 'Guest',
            phone: hasRealPh ? cleanPh : '',
            totalBill: 0,
            totalPaid: 0,
            totalDue: 0,
            details: [],
            items: []
          };
        }
        var tot = Number(a.service_price || 0);
        var pd = Number(a.paid_amount || 0);
        var rem = tot - pd;
        map[key].totalBill += tot;
        map[key].totalPaid += pd;
        map[key].totalDue += rem;
        if (hasRealPh && !map[key].phone) map[key].phone = cleanPh;
        map[key].details.push((a.service_name || 'Service') + ' (₹' + rem + ')');
        map[key].items.push({ id: a.id, tot: tot, pd: pd, rem: rem });
      });

      groupedList = Object.keys(map).map(function (k) { return map[k]; });

      box.innerHTML = groupedList.map(function (g, idx) {
       var waMsg = 'Hello ' + g.name + ', GENT & CO ma tamaru kul ₹' + g.totalDue + ' (' + g.details.join(', ') + ') baki che. • તમારું કુલ ₹' + g.totalDue + ' બાકી છે.';
        
        var waLink = g.phone
          ? '<a href="https://wa.me/91' + g.phone + '?text=' + encodeURIComponent(waMsg) + '" target="_blank" style="background:#10B981;color:#06281E;padding:7px 10px;border-radius:6px;font-size:11px;font-weight:800;text-decoration:none;">WhatsApp</a>'
          : '';
        return '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:10px;padding:12px;margin-bottom:8px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">' +
          '<div style="flex:1;min-width:200px;"><strong style="font-size:16px;color:#FFF;">' + g.name + '</strong> <span style="color:#FCA5A5;font-weight:800;">(Total Due: ₹' + g.totalDue + ')</span><br>' +
          '<small style="color:#E8CFA0;">' + g.details.join(' + ') + '</small><br>' +
          '<small style="color:#B8A99A;">Total Bill: ₹' + g.totalBill + ' • Paid: ₹' + g.totalPaid + (g.phone ? (' • 📱 ' + g.phone) : '') + '</small></div>' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">' +
            waLink +
            '<button data-idx="' + idx + '" class="partPayBtn" style="background:#2563EB;color:#FFF;border:none;padding:7px 10px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;">+ PART PAY</button>' +
            '<button data-idx="' + idx + '" class="clearBakiBtn" style="background:#C5A059;color:#1A110B;border:none;padding:7px 11px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;">✓ FULL PAID</button>' +
          '</div>' +
        '</div>';
      }).join('');

      document.querySelectorAll('.partPayBtn').forEach(function (btn) {
        btn.onclick = async function () {
          var g = groupedList[Number(btn.getAttribute('data-idx'))];
          if (!g) return;
          var addStr = prompt(g.name + ' • Total Due: ₹' + g.totalDue + '\nEnter Part Payment received ₹ (કેટલા ₹ જમા થયા?):');
          if (!addStr) return;
          var leftToApply = Number(addStr);
          if (isNaN(leftToApply) || leftToApply <= 0) { alert('Enter valid amount.'); return; }

          for (var i = 0; i < g.items.length && leftToApply > 0; i++) {
            var it = g.items[i];
            var payHere = Math.min(it.rem, leftToApply);
            var newPaid = it.pd + payHere;
            var newStatus = (newPaid >= it.tot) ? 'paid' : 'partial';
            await c.from('appointments').update({ payment_status: newStatus, paid_amount: newPaid }).eq('id', it.id);
            leftToApply -= payHere;
          }
          await renderBakiRows();
          await refreshTopStatus();
        };
      });

      document.querySelectorAll('.clearBakiBtn').forEach(function (btn) {
        btn.onclick = async function () {
          var g = groupedList[Number(btn.getAttribute('data-idx'))];
          if (!g) return;
          for (var i = 0; i < g.items.length; i++) {
            var it = g.items[i];
            await c.from('appointments').update({ payment_status: 'paid', paid_amount: it.tot }).eq('id', it.id);
          }
          await renderBakiRows();
          await refreshTopStatus();
        };
      });
    }

    renderBakiRows();
  }

  async function openWalkInModal() {
    var c = db();
    if (!c) return;
    var sRes = await c.from('services').select('*').order('created_at', { ascending: true });
    var svcs = (sRes.data || []).filter(function (s) { return s.is_active !== false; });
    var sel = [], selTime = '';

    var old = document.getElementById('walkInMod'); if (old) old.remove();
    var m = document.createElement('div'); m.id = 'walkInMod';
    m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(12,8,5,0.9);display:flex;align-items:center;justify-content:center;padding:16px;';
    m.innerHTML =
      '<div style="width:96%;max-width:640px;background:#FAF7F2;border:2px solid #C5A059;border-radius:18px;overflow:hidden;max-height:92vh;display:flex;flex-direction:column;">' +
        '<div style="background:#1F130C;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;"><strong style="color:#C5A059;font-size:18px;">+ Quick Walk-In Entry</strong><button id="wClose" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:5px 12px;border-radius:8px;cursor:pointer;">✕</button></div>' +
        '<div style="padding:18px;overflow-y:auto;color:#1A110B;">' +
          '<div style="font-size:12px;font-weight:800;margin-bottom:6px;">1. SELECT SERVICES</div><div id="wSvcs" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;"></div>' +
          '<div style="font-size:12px;font-weight:800;margin-bottom:6px;">2. AVAILABLE FREE SLOTS TODAY</div><div id="wSlots" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px;max-height:130px;overflow-y:auto;"></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;"><input id="wName" placeholder="Customer Name" style="padding:11px;border-radius:8px;border:1.5px solid #C5A059;" /><input id="wPhone" type="tel" maxlength="10" placeholder="10-digit Mobile (Optional)" style="padding:11px;border-radius:8px;border:1.5px solid #C5A059;" /></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">' +
            '<select id="wPayMode" style="padding:11px;border-radius:8px;border:1.5px solid #C5A059;font-weight:700;"><option value="unpaid">Pay After Cut</option><option value="paid">Full Paid Now</option><option value="baki">Full Baki (બાકી)</option><option value="partial">Part Payment (અડધા જમા + બાકી)</option></select>' +
            '<input id="wPaidAmt" type="number" placeholder="Paid ₹ (if Part Payment)" style="padding:11px;border-radius:8px;border:1.5px solid #C5A059;" />' +
          '</div>' +
          '<div id="wErr" style="color:#B00020;font-size:12px;font-weight:700;margin-bottom:8px;"></div>' +
          '<button id="wSave" style="width:100%;background:#1F130C;color:#C5A059;border:2px solid #C5A059;padding:14px;border-radius:10px;font-weight:800;cursor:pointer;">ADD TO QUEUE</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);
    document.getElementById('wClose').onclick = function () { m.remove(); };

    function renderChips() {
      document.getElementById('wSvcs').innerHTML = svcs.map(function (s) {
        var on = sel.indexOf(String(s.id)) !== -1;
        return '<div data-id="' + s.id + '" class="wChip" style="cursor:pointer;padding:10px;border-radius:8px;border:1.5px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#F7F3EB' : '#1A110B') + ';font-size:13px;"><strong>' + (on ? '✓ ' : '+ ') + s.name + '</strong><br><small style="color:#C5A059;">₹' + s.price + ' • ' + (s.duration_minutes || 30) + 'm</small></div>';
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
      var nowM = OakUtils.getISTCurrentMinutes(), h = '';
      for (var m = Math.max(420, Math.floor(nowM / 15) * 15); m + dur <= 1200; m += 15) {
        if (busy.some(function (b) { return m < b.e && m + dur > b.s; })) continue;
        var t24 = OakUtils.minutesToTime(m).slice(0, 5), on = selTime === t24;
        h += '<button type="button" data-t="' + t24 + '" class="wSlotBtn" style="padding:8px 4px;border-radius:6px;border:1px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#C5A059' : '#1A110B') + ';font-size:12px;font-weight:700;cursor:pointer;">' + OakUtils.formatTime12(t24) + '</button>';
      }
            document.getElementById('wSlots').innerHTML = h || '<div style="grid-column:1/-1;color:#991B1B;font-size:12px;">No free slots left today.</div>';
      document.querySelectorAll('.wSlotBtn').forEach(function (b) {
        b.onclick = function () { selTime = b.getAttribute('data-t'); renderSlots(); };
      });
    }

    document.getElementById('wSave').onclick = async function () {
      var err = document.getElementById('wErr');
      var nm = document.getElementById('wName').value.trim() || 'Walk-In Guest';
      var rawPh = document.getElementById('wPhone').value.replace(/\D/g, '');
      var ph = (rawPh.length === 10) ? rawPh : ('90000' + Math.floor(10000 + Math.random() * 89999));
      if (!sel.length || !selTime) { err.textContent = 'Select at least 1 service and a free slot.'; return; }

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
      var mode = document.getElementById('wPayMode').value;
      var paidAmt = mode === 'paid' ? price : (mode === 'partial' ? Number(document.getElementById('wPaidAmt').value || 0) : 0);

      var dt = OakUtils.getISTTodayString();
      var code = 'WK-' + Math.floor(1000 + Math.random() * 9000);
      var end24 = OakUtils.minutesToTime(OakUtils.timeToMinutes(selTime) + dur);
      var res = await c.from('appointments').insert([{
        customer_id: cid, customer_name: nm, customer_phone: ph, service_id: ch[0].id,
        service_name: names, appointment_date: dt, start_time: selTime + ':00', end_time: end24,
        service_price: price, paid_amount: paidAmt, duration_minutes: dur,
        status: 'confirmed', payment_status: mode, booking_code: code
      }]);
      if (res.error) { err.textContent = res.error.message; return; }
      m.remove();
      window.location.reload();
    };

    renderChips(); renderSlots();
  }

  injectBar();
  setInterval(refreshTopStatus, 5000);
  setTimeout(refreshTopStatus, 600);
})();

