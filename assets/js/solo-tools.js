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
          '<button type="button" id="openWalkInBtn" style="background:#C5A059;color:#1A110B;border:none;padding:9px 15px;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;">⚡ FAST WALK-IN</button>' +
          '<button type="button" id="openBakiBtn" style="background:#7F1D1D;color:#FECACA;border:1px solid #F87171;padding:9px 15px;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;">📒 BAKI (₹0)</button>' +
          '<a href="token.html" target="_blank" style="border:1px solid #C5A059;color:#E8CFA0;padding:9px 14px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;">📺 LIVE TV</a>' +
        '</div>' +
      '</div>';
    document.body.insertBefore(bar, document.body.firstChild);
    document.getElementById('openWalkInBtn').onclick = function () { if (window.openFastWalkIn) window.openFastWalkIn(); };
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
      var errBox = document.getElementById('bkErr'); errBox.textContent = '';
      var nm = document.getElementById('bkName').value.trim();
      var ph = document.getElementById('bkPhone').value.replace(/\D/g, '');
      var nt = document.getElementById('bkNote').value.trim() || 'Grooming Baki';
      var totAmt = Number(document.getElementById('bkTot').value || 0);
      var paidNow = Number(document.getElementById('bkPaidNow').value || 0);
      if (!nm || totAmt <= 0 || paidNow >= totAmt) { errBox.textContent = 'Enter name, Total Bill ₹, and Paid ₹ less than Total Bill.'; return; }

      var btn = document.getElementById('bkAddBtn'); btn.textContent = '...'; btn.disabled = true;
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
        var payload = {
          customer_id: cid, customer_name: nm, customer_phone: usePh,
          service_name: nt, appointment_date: OakUtils.getISTTodayString(), start_time: '12:00:00', end_time: '12:15:00',
          service_price: totAmt, paid_amount: paidNow, duration_minutes: 15,
          status: 'completed', payment_status: paidNow > 0 ? 'partial' : 'baki', booking_code: 'BK-' + Math.floor(1000 + Math.random() * 9000)
        };
        if (defaultSvcId) payload.service_id = defaultSvcId;
        var res = await c.from('appointments').insert([payload]);
        if (res.error) errBox.textContent = res.error.message;
        else {
          ['bkName', 'bkPhone', 'bkNote', 'bkTot', 'bkPaidNow'].forEach(function (id) { document.getElementById(id).value = ''; });
          await renderBakiRows(); await refreshTopStatus();
        }
      } finally { btn.textContent = 'SAVE'; btn.disabled = false; }
    };

    var groupedList = [];
    async function renderBakiRows() {
      var r = await c.from('appointments').select('*').in('payment_status', ['baki', 'partial']).neq('status', 'cancelled').order('created_at', { ascending: true });
      var rows = (r.data || []).filter(function (a) { return Number(a.service_price || 0) > Number(a.paid_amount || 0); });
      var box = document.getElementById('bakiList');
      if (!rows.length) { box.innerHTML = '<p style="color:#6EE7B7;text-align:center;padding:24px;">✨ કોઈ બાકી નથી! All accounts clear.</p>'; return; }

      var map = {};
      rows.forEach(function (a) {
        var cleanPh = String(a.customer_phone || '').replace(/\D/g, '');
        var hasRealPh = (cleanPh.length === 10 && !cleanPh.startsWith('90000'));
        var key = hasRealPh ? ('PH_' + cleanPh) : ('NM_' + String(a.customer_name || 'Guest').trim().toLowerCase());
        if (!map[key]) map[key] = { name: a.customer_name || 'Guest', phone: hasRealPh ? cleanPh : '', totalBill: 0, totalPaid: 0, totalDue: 0, details: [], items: [] };
        var tot = Number(a.service_price || 0), pd = Number(a.paid_amount || 0), rem = tot - pd;
        map[key].totalBill += tot; map[key].totalPaid += pd; map[key].totalDue += rem;
        if (hasRealPh && !map[key].phone) map[key].phone = cleanPh;
        map[key].details.push((a.service_name || 'Service') + ' (₹' + rem + ')');
        map[key].items.push({ id: a.id, tot: tot, pd: pd, rem: rem });
      });

      groupedList = Object.keys(map).map(function (k) { return map[k]; });
      box.innerHTML = groupedList.map(function (g, idx) {
        var waMsg = 'Hello ' + g.name + ', GENT & CO ma tamaru kul ₹' + g.totalDue + ' (' + g.details.join(', ') + ') baki che. • તમારું કુલ ₹' + g.totalDue + ' બાકી છે.';
        var waLink = g.phone ? '<a href="https://wa.me/91' + g.phone + '?text=' + encodeURIComponent(waMsg) + '" target="_blank" style="background:#10B981;color:#06281E;padding:7px 10px;border-radius:6px;font-size:11px;font-weight:800;text-decoration:none;">WhatsApp</a>' : '';
        return '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:10px;padding:12px;margin-bottom:8px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">' +
          '<div style="flex:1;min-width:200px;"><strong style="font-size:16px;color:#FFF;">' + g.name + '</strong> <span style="color:#FCA5A5;font-weight:800;">(Total Due: ₹' + g.totalDue + ')</span><br><small style="color:#E8CFA0;">' + g.details.join(' + ') + '</small><br><small style="color:#B8A99A;">Bill: ₹' + g.totalBill + ' • Paid: ₹' + g.totalPaid + '</small></div>' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">' + waLink +
            '<button data-idx="' + idx + '" class="partPayBtn" style="background:#2563EB;color:#FFF;border:none;padding:7px 10px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;">+ PART PAY</button>' +
            '<button data-idx="' + idx + '" class="clearBakiBtn" style="background:#C5A059;color:#1A110B;border:none;padding:7px 11px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;">✓ FULL PAID</button>' +
          '</div></div>';
      }).join('');

      document.querySelectorAll('.partPayBtn').forEach(function (btn) {
        btn.onclick = async function () {
          var g = groupedList[Number(btn.getAttribute('data-idx'))];
          var addStr = prompt(g.name + ' • Total Due: ₹' + g.totalDue + '\nEnter Part Payment received ₹:');
          var leftToApply = Number(addStr || 0);
          if (!addStr || isNaN(leftToApply) || leftToApply <= 0) return;
          for (var i = 0; i < g.items.length && leftToApply > 0; i++) {
            var it = g.items[i], payHere = Math.min(it.rem, leftToApply), newPaid = it.pd + payHere;
            await c.from('appointments').update({ payment_status: (newPaid >= it.tot) ? 'paid' : 'partial', paid_amount: newPaid }).eq('id', it.id);
            leftToApply -= payHere;
          }
          await renderBakiRows(); await refreshTopStatus();
        };
      });

      document.querySelectorAll('.clearBakiBtn').forEach(function (btn) {
        btn.onclick = async function () {
          var g = groupedList[Number(btn.getAttribute('data-idx'))];
          for (var i = 0; i < g.items.length; i++) await c.from('appointments').update({ payment_status: 'paid', paid_amount: g.items[i].tot }).eq('id', g.items[i].id);
          await renderBakiRows(); await refreshTopStatus();
        };
      });
    }
    renderBakiRows();
  }

  injectBar();
  setInterval(refreshTopStatus, 5000);
  setTimeout(refreshTopStatus, 600);
    // Service Catalog mein har service ke saamne 1-Tap Edit (Naam, Rate, Mins) button lagana
    // Service Catalog mein har service ke saamne 1-Tap Edit (Naam, Rate, Mins) button lagana
    // Service Catalog mein har service ke saamne 1-Tap Edit button
  setInterval(function () {
    if (window.location.pathname.indexOf('admin') === -1 || !window.supabaseClient) return;
    document.querySelectorAll('button').forEach(function (delBtn) {
      if ((delBtn.textContent || '').trim() !== 'Delete') return;
      var row = delBtn.closest('tr') || delBtn.parentElement;
      if (!row || row.querySelector('.gentSvcEditBtn')) return;

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'gentSvcEditBtn';
      editBtn.textContent = '✏️ Edit';
      editBtn.style.cssText = 'background:#C5A059;color:#1A110B;border:none;padding:6px 10px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;margin-right:6px;';
      delBtn.parentNode.insertBefore(editBtn, delBtn);

      editBtn.onclick = async function () {
        var r = await window.supabaseClient.from('services').select('*');
        if (!r.data) return;
        var rowTxt = (row.textContent || '').toLowerCase();
        var svc = r.data.find(function (s) {
          return rowTxt.indexOf(String(s.name || '').toLowerCase()) !== -1;
        });
        if (!svc) return;

        var keys = Object.keys(svc);
        var durKey = keys.find(function (k) {
          return k !== 'id' && k !== 'price' && k !== 'created_at' && k !== 'updated_at' && typeof svc[k] === 'number';
        }) || null;

        var oldPop = document.getElementById('svcEditPop');
        if (oldPop) oldPop.remove();

        var pop = document.createElement('div');
        pop.id = 'svcEditPop';
        pop.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
        pop.innerHTML =
          '<div style="background:#1F130C;border:2px solid #C5A059;border-radius:16px;padding:18px;width:100%;max-width:380px;color:#F7F3EB;font-family:sans-serif;">' +
            '<div style="font-size:16px;font-weight:900;color:#C5A059;margin-bottom:12px;">✏️ Edit Service • સર્વિસ બદલો</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Service Name</label>' +
            '<input id="edSvcName" value="' + String(svc.name || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:10px;" />' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Price (₹)</label>' +
              '<input id="edSvcPrice" type="number" value="' + (svc.price || 0) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Duration (Mins)</label>' +
              '<input id="edSvcDur" type="number" value="' + (durKey ? (svc[durKey] || 30) : 30) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
            '</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Description</label>' +
            '<input id="edSvcDesc" value="' + String(svc.description || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:14px;" />' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" id="edSvcSave" style="flex:1;background:#10B981;color:#052E16;border:none;padding:11px;border-radius:8px;font-weight:900;cursor:pointer;">✅ SAVE</button>' +
              '<button type="button" onclick="document.getElementById(\'svcEditPop\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:11px 16px;border-radius:8px;font-weight:800;cursor:pointer;">Cancel</button>' +
            '</div>' +
          '</div>';
        document.body.appendChild(pop);

        document.getElementById('edSvcSave').onclick = async function () {
          var nm = document.getElementById('edSvcName').value.trim();
          var pr = Number(document.getElementById('edSvcPrice').value) || 0;
          var du = Number(document.getElementById('edSvcDur').value) || 15;
          var ds = document.getElementById('edSvcDesc').value.trim();
          if (!nm) return;
          this.textContent = 'Saving...';

          var payload = { name: nm, price: pr };
          if (durKey) payload[durKey] = du;
          if (keys.indexOf('description') !== -1) payload.description = ds;

          var upd = await window.supabaseClient.from('services').update(payload).eq('id', svc.id);
          if (upd.error) {
            // Agar durKey mein koi dikkat ho to bina durKey ke save karo
            var safePayload = { name: nm, price: pr };
            if (keys.indexOf('description') !== -1) safePayload.description = ds;
            upd = await window.supabaseClient.from('services').update(safePayload).eq('id', svc.id);
          }
          if (upd.error) {
            alert('Error: ' + upd.error.message);
            this.textContent = '✅ SAVE';
          } else {
            pop.remove();
            window.location.reload();
          }
        };
      };
    });
  }, 600);

  setInterval(upgradeCardsWithPhotos, 450);
  setTimeout(showCustomerPhotosInAdmin, 1200);
})();

      editBtn.onclick = async function () {
        var r = await window.supabaseClient.from('services').select('*');
        if (!r.data) return;
        var rowTxt = (row.textContent || '').toLowerCase();
        var svc = r.data.find(function (s) {
          return rowTxt.indexOf(String(s.name || '').toLowerCase()) !== -1;
        });
        if (!svc) {
          alert('Service nahi mili, page refresh karke try karein.');
          return;
        }

        // Sahi duration column name auto-detect karna
        var durKey = 'duration';
        if ('duration_mins' in svc) durKey = 'duration_mins';
        else if ('duration' in svc) durKey = 'duration';
        else if ('minutes' in svc) durKey = 'minutes';
        else if ('mins' in svc) durKey = 'mins';

        var oldPop = document.getElementById('svcEditPop');
        if (oldPop) oldPop.remove();

        var pop = document.createElement('div');
        pop.id = 'svcEditPop';
        pop.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
        pop.innerHTML =
          '<div style="background:#1F130C;border:2px solid #C5A059;border-radius:16px;padding:18px;width:100%;max-width:380px;color:#F7F3EB;font-family:sans-serif;">' +
            '<div style="font-size:16px;font-weight:900;color:#C5A059;margin-bottom:12px;">✏️ Edit Service • સર્વિસ બદલો</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Service Name</label>' +
            '<input id="edSvcName" value="' + String(svc.name || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:10px;" />' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Price (₹)</label>' +
              '<input id="edSvcPrice" type="number" value="' + (svc.price || 0) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Duration (Mins)</label>' +
              '<input id="edSvcDur" type="number" value="' + (svc[durKey] || 30) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
            '</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Description</label>' +
            '<input id="edSvcDesc" value="' + String(svc.description || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:14px;" />' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" id="edSvcSave" style="flex:1;background:#10B981;color:#052E16;border:none;padding:11px;border-radius:8px;font-weight:900;cursor:pointer;">✅ SAVE</button>' +
              '<button type="button" onclick="document.getElementById(\'svcEditPop\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:11px 16px;border-radius:8px;font-weight:800;cursor:pointer;">Cancel</button>' +
            '</div>' +
          '</div>';
        document.body.appendChild(pop);

        document.getElementById('edSvcSave').onclick = async function () {
          var nm = document.getElementById('edSvcName').value.trim();
          var pr = Number(document.getElementById('edSvcPrice').value) || 0;
          var du = Number(document.getElementById('edSvcDur').value) || 15;
          var ds = document.getElementById('edSvcDesc').value.trim();
          if (!nm) return;
          this.textContent = 'Saving...';

          var payload = { name: nm, price: pr };
          payload[durKey] = du;
          if ('description' in svc) payload.description = ds;

          var upd = await window.supabaseClient
            .from('services')
            .update(payload)
            .eq('id', svc.id);
          if (upd.error) {
            alert('Error: ' + upd.error.message);
            this.textContent = '✅ SAVE';
          } else {
            pop.remove();
            window.location.reload();
          }
        };
      };
    });
  }

  setInterval(injectServiceEditButtons, 600);
    // Service Catalog mein har service ke saamne 1-Tap Edit button
  setInterval(function () {
    if (window.location.pathname.indexOf('admin') === -1 || !window.supabaseClient) return;
    document.querySelectorAll('button').forEach(function (delBtn) {
      if ((delBtn.textContent || '').trim() !== 'Delete') return;
      var row = delBtn.closest('tr') || delBtn.parentElement;
      if (!row || row.querySelector('.gentSvcEditBtn')) return;

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'gentSvcEditBtn';
      editBtn.textContent = '✏️ Edit';
      editBtn.style.cssText = 'background:#C5A059;color:#1A110B;border:none;padding:6px 10px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;margin-right:6px;';
      delBtn.parentNode.insertBefore(editBtn, delBtn);

      editBtn.onclick = async function () {
        var r = await window.supabaseClient.from('services').select('*');
        if (!r.data) return;
        var rowTxt = (row.textContent || '').toLowerCase();
        var svc = r.data.find(function (s) {
          return rowTxt.indexOf(String(s.name || '').toLowerCase()) !== -1;
        });
        if (!svc) return;

        var durKey = 'duration';
        if ('duration_mins' in svc) durKey = 'duration_mins';
        else if ('minutes' in svc) durKey = 'minutes';
        else if ('mins' in svc) durKey = 'mins';

        var oldPop = document.getElementById('svcEditPop');
        if (oldPop) oldPop.remove();

        var pop = document.createElement('div');
        pop.id = 'svcEditPop';
        pop.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
        pop.innerHTML =
          '<div style="background:#1F130C;border:2px solid #C5A059;border-radius:16px;padding:18px;width:100%;max-width:380px;color:#F7F3EB;font-family:sans-serif;">' +
            '<div style="font-size:16px;font-weight:900;color:#C5A059;margin-bottom:12px;">✏️ Edit Service • સર્વિસ બદલો</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Service Name</label>' +
            '<input id="edSvcName" value="' + String(svc.name || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:10px;" />' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Price (₹)</label>' +
              '<input id="edSvcPrice" type="number" value="' + (svc.price || 0) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
              '<div><label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Duration (Mins)</label>' +
              '<input id="edSvcDur" type="number" value="' + (svc[durKey] || 30) + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;" /></div>' +
            '</div>' +
            '<label style="font-size:12px;color:#E8CFA0;display:block;margin-bottom:4px;">Description</label>' +
            '<input id="edSvcDesc" value="' + String(svc.description || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:14px;" />' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" id="edSvcSave" style="flex:1;background:#10B981;color:#052E16;border:none;padding:11px;border-radius:8px;font-weight:900;cursor:pointer;">✅ SAVE</button>' +
              '<button type="button" onclick="document.getElementById(\'svcEditPop\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:11px 16px;border-radius:8px;font-weight:800;cursor:pointer;">Cancel</button>' +
            '</div>' +
          '</div>';
        document.body.appendChild(pop);

        document.getElementById('edSvcSave').onclick = async function () {
          var nm = document.getElementById('edSvcName').value.trim();
          var pr = Number(document.getElementById('edSvcPrice').value) || 0;
          var du = Number(document.getElementById('edSvcDur').value) || 15;
          var ds = document.getElementById('edSvcDesc').value.trim();
          if (!nm) return;
          this.textContent = 'Saving...';

          var payload = { name: nm, price: pr };
          payload[durKey] = du;
          if ('description' in svc) payload.description = ds;

          var upd = await window.supabaseClient.from('services').update(payload).eq('id', svc.id);
          if (upd.error) {
            alert('Error: ' + upd.error.message);
            this.textContent = '✅ SAVE';
          } else {
            pop.remove();
            window.location.reload();
          }
        };
      };
    });
  }, 600);
  })();
  
