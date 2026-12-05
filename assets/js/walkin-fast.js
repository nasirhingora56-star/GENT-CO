(function () {
  var BAKI_KEY = 'gent_baki_records_v1';

  function loadBaki() {
    try { return JSON.parse(localStorage.getItem(BAKI_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveBaki(list) {
    try { localStorage.setItem(BAKI_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function injectOwnerBar() {
    if (window.location.pathname.indexOf('admin') === -1) return;
    if (document.getElementById('soloOwnerBar')) return;

    var bar = document.createElement('div');
    bar.id = 'soloOwnerBar';
    bar.style.cssText = 'background:#1F130C;border-bottom:2px solid #C5A059;padding:9px 12px;display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap;position:sticky;top:0;z-index:9995;';
    bar.innerHTML =
      '<button type="button" id="openWalkinBtn" style="background:#10B981;color:#022C22;border:none;padding:8px 14px;border-radius:10px;font-weight:900;font-size:13px;cursor:pointer;">⚡ + Walk-In</button>' +
      '<button type="button" id="openBakiBtn" style="background:#C5A059;color:#1A110B;border:none;padding:8px 14px;border-radius:10px;font-weight:900;font-size:13px;cursor:pointer;">📒 બાકી / Udhaar (<span id="bakiCountBadge">0</span>)</button>' +
      '<button type="button" id="quickOffBtn" style="background:#7F1D1D;color:#FEE2E2;border:1px solid #EF4444;padding:8px 14px;border-radius:10px;font-weight:800;font-size:13px;cursor:pointer;">🚫 આજ બંધ (Off)</button>';

    document.body.insertBefore(bar, document.body.firstChild);
    updateBakiBadge();

    document.getElementById('openWalkinBtn').onclick = openWalkinModal;
    document.getElementById('openBakiBtn').onclick = openBakiModal;
    document.getElementById('quickOffBtn').onclick = async function () {
      if (!window.supabaseClient) return;
      var d = new Date();
      var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (!confirm('Aaj (' + iso + ') studio Full Day Block karna hai?')) return;
      var ins = await window.supabaseClient.from('blocked_slots').insert([{ date: iso, type: 'Full Day', reason: 'Owner Off' }]);
      if (ins.error) alert('Error: ' + ins.error.message);
      else alert('✅ Aaj ki date Full Day Block ho gayi!');
    };
  }

  function updateBakiBadge() {
    var b = document.getElementById('bakiCountBadge');
    if (b) b.textContent = String(loadBaki().length);
  }

  async function openWalkinModal() {
    var old = document.getElementById('walkinFastModal');
    if (old) old.remove();

    var svcs = [];
    if (window.supabaseClient) {
      var r = await window.supabaseClient.from('services').select('*');
      svcs = (r.data || []).filter(function (s) { return s.is_active !== false; });
    }

    var modal = document.createElement('div');
    modal.id = 'walkinFastModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:12px;';
    modal.innerHTML =
      '<div style="background:#1F130C;border:2px solid #10B981;border-radius:16px;padding:18px;width:100%;max-width:390px;color:#F7F3EB;font-family:sans-serif;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<strong style="color:#34D399;font-size:16px;">⚡ 1-Tap Walk-In Entry</strong>' +
          '<button type="button" onclick="document.getElementById(\'walkinFastModal\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:5px 10px;border-radius:8px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<input id="wkName" placeholder="Customer Name (e.g. Walk-in Guest)" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:8px;box-sizing:border-box;" />' +
        '<input id="wkPhone" type="tel" maxlength="10" placeholder="Mobile Number (Optional)" style="width:100%;padding:10px;border-radius:8px;border:1px solid #5C4535;background:#2B1B12;color:#FFF;margin-bottom:8px;box-sizing:border-box;" />' +
        '<select id="wkSvc" style="width:100%;padding:10px;border-radius:8px;border:1px solid #C5A059;background:#2B1B12;color:#FFF;margin-bottom:10px;box-sizing:border-box;">' +
          svcs.map(function (s, i) { return '<option value="' + i + '">' + s.name + ' - ₹' + s.price + '</option>'; }).join('') +
        '</select>' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#FDE68A;margin-bottom:12px;cursor:pointer;">' +
          '<input type="checkbox" id="wkIsBaki" /> 📒 બાકી (Udhaar) mein likhein' +
        '</label>' +
        '<button type="button" id="wkSaveBtn" style="width:100%;background:#10B981;color:#022C22;border:none;padding:12px;border-radius:10px;font-weight:900;font-size:15px;cursor:pointer;">✅ ADD WALK-IN NOW</button>' +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById('wkSaveBtn').onclick = async function () {
      var nm = (document.getElementById('wkName').value || '').trim() || 'Walk-in Guest';
      var ph = (document.getElementById('wkPhone').value || '').replace(/\D/g, '');
      var s = svcs[Number(document.getElementById('wkSvc').value || 0)];
      var isBaki = document.getElementById('wkIsBaki').checked;
      if (!s) return;
      this.textContent = 'Saving...';

      var d = new Date();
      var isoDate = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      var hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');

      if (isBaki) {
        var bList = loadBaki();
        bList.unshift({ id: Date.now(), name: nm, phone: ph, service: s.name, amount: s.price, date: isoDate });
        saveBaki(bList);
        updateBakiBadge();
      }

      if (window.supabaseClient) {
        await window.supabaseClient.from('appointments').insert([{
          customer_name: nm,
          customer_phone: ph || '0000000000',
          service_id: s.id,
          service_name: s.name,
          total_price: s.price,
          start_time: isoDate + 'T' + hh + ':' + mm + ':00+05:30',
          status: 'confirmed'
        }]);
      }
      modal.remove();
      document.querySelectorAll('button').forEach(function (b) {
        if ((b.textContent || '').toUpperCase().indexOf('REFRESH LIVE DATA') !== -1) b.click();
      });
    };
  }

  function openBakiModal() {
    var old = document.getElementById('bakiListModal');
    if (old) old.remove();
    var list = loadBaki();

    var modal = document.createElement('div');
    modal.id = 'bakiListModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:12px;';
    var rowsHTML = !list.length
      ? '<div style="text-align:center;color:#A89582;padding:16px;">કોઈ બાકી હિસાબ નથી (Zero Udhaar)</div>'
      : list.map(function (b, idx) {
          return '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:10px;padding:10px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">' +
            '<div><strong>' + b.name + '</strong> <span style="font-size:12px;color:#D6C7B2;">(' + b.date + ')</span><div style="font-size:12px;color:#FDE68A;">' + b.service + ' • ₹' + b.amount + (b.phone ? ' • 📞 ' + b.phone : '') + '</div></div>' +
            '<button type="button" class="bakiPaidBtn" data-i="' + idx + '" style="background:#10B981;color:#022C22;border:none;padding:6px 10px;border-radius:8px;font-weight:900;font-size:12px;cursor:pointer;">✓ Paid</button>' +
          '</div>';
        }).join('');

    modal.innerHTML =
      '<div style="background:#1F130C;border:2px solid #C5A059;border-radius:16px;padding:18px;width:100%;max-width:410px;max-height:85vh;overflow-y:auto;color:#F7F3EB;font-family:sans-serif;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<strong style="color:#C5A059;font-size:16px;">📒 બાકી / Udhaar Khata</strong>' +
          '<button type="button" onclick="document.getElementById(\'bakiListModal\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:5px 10px;border-radius:8px;cursor:pointer;">✕</button>' +
        '</div>' +
        rowsHTML +
      '</div>';
    document.body.appendChild(modal);

    modal.querySelectorAll('.bakiPaidBtn').forEach(function (btn) {
      btn.onclick = function () {
        var arr = loadBaki();
        arr.splice(Number(btn.getAttribute('data-i')), 1);
        saveBaki(arr);
        updateBakiBadge();
        openBakiModal();
      };
    });
  }

  setInterval(injectOwnerBar, 500);
})();
