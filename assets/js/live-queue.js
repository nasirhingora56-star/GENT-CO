(function () {
  var doneKeys = {};
  var forceShowClosedList = false;
  var dynamicWeeklyOff = '';
  var lastSettingsFetch = 0;

  function injectQueueCSS() {
    if (document.getElementById('gentQueueCSS')) return;
    var st = document.createElement('style');
    st.id = 'gentQueueCSS';
    st.textContent =
      '@keyframes gentProg { 0% { width: 32%; } 50% { width: 88%; } 100% { width: 32%; } }' +
      '.gent-hide-old-tbl { display: none !important; visibility: hidden !important; height: 0 !important; overflow: hidden !important; }' +
      '.gent-q-card { transition: transform 0.42s ease, opacity 0.38s ease, max-height 0.42s ease; max-height: 240px; overflow: hidden; }' +
      '.gent-q-slide-out { transform: translateX(115%) !important; opacity: 0 !important; max-height: 0 !important; margin: 0 !important; padding: 0 !important; border-width: 0 !important; }' +
      '.gent-in-chair { background: linear-gradient(135deg,#064E3B,#0F2922) !important; border: 2px solid #10B981 !important; box-shadow: 0 0 16px rgba(16,185,129,0.35) !important; color: #ECFDF5 !important; }' +
      '.gent-wait-card { background: #1F130C !important; border: 1px solid #4A3525 !important; color: #F7F3EB !important; }';
    document.head.appendChild(st);
  }

  function getTodayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  async function syncWeeklyHolidayFromDB() {
    if (!window.supabaseClient) return;
    var now = Date.now();
    if (now - lastSettingsFetch < 4000) return;
    lastSettingsFetch = now;
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var tables = ['studio_settings', 'settings', 'business_settings'];
    for (var i = 0; i < tables.length; i++) {
      var res = await window.supabaseClient.from(tables[i]).select('*');
      if (!res.error && res.data && res.data.length) {
        var row = res.data[0];
        var raw = String(row.weekly_holiday || row.holiday_day || row.weekly_off || row.off_day || row.closed_day || JSON.stringify(row));
        var found = days.find(function (dy) { return raw.toLowerCase().indexOf(dy.toLowerCase()) !== -1; });
        dynamicWeeklyOff = found || '';
        return;
      }
    }
  }

  function getTodayClosedReason() {
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var todayName = days[new Date().getDay()];
    if (dynamicWeeklyOff && todayName.toLowerCase() === dynamicWeeklyOff.toLowerCase()) {
      return dynamicWeeklyOff + ' Weekly Holiday';
    }
    try {
      var offs = JSON.parse(localStorage.getItem('gent_manual_off_dates') || '{}');
      var iso = getTodayISO();
      if (offs[iso]) return offs[iso];
    } catch (e) {}
    return '';
  }

  function timeToMinutes(tm) {
    var m = String(tm || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!m) return 9999;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    var ap = (m[3] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }

  function parseDateAndTime(txt) {
    var s = String(txt || '').replace(/\s+/g, ' ').trim();
    var dm = s.match(/(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})/);
    var dt = dm ? dm[1] : '';
    var rest = dt ? s.replace(dt, '').trim() : s;
    var tm = rest.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
    var cleanTm = tm ? tm[1].toUpperCase() : '';
    return { dt: dt, tm: cleanTm, mins: timeToMinutes(cleanTm) };
  }

  function parseNameAndPhone(txt) {
    var s = String(txt || '').replace(/\s+/g, ' ').trim();
    var pm = s.match(/(\d{10})/);
    var ph = pm ? pm[1] : '';
    var nm = ph ? s.replace(ph, '').replace(/[\-\|\(\)]/g, '').trim() : s;
    if (!nm) nm = 'Guest';
    return { nm: nm, ph: ph };
  }

  async function buildQueueFromScheduleTable() {
    if (window.location.pathname.indexOf('admin') === -1) return;
    await syncWeeklyHolidayFromDB();

    var schedHeading = null;
    document.querySelectorAll('h1,h2,h3,div').forEach(function (el) {
      if (!schedHeading && (el.textContent || '').trim() === "Today's Schedule") schedHeading = el;
    });
    if (!schedHeading) return;

    var cardBox = schedHeading.closest('div');
    if (!cardBox) return;
    var tbl = cardBox.querySelector('table');
    if (!tbl) return;

    injectQueueCSS();
    tbl.classList.add('gent-hide-old-tbl');
    if (tbl.parentElement && tbl.parentElement !== cardBox) {
      tbl.parentElement.classList.add('gent-hide-old-tbl');
    }

    var trs = Array.from(tbl.querySelectorAll('tbody tr'));
    if (!trs.length) trs = Array.from(tbl.querySelectorAll('tr')).slice(1);

    var items = [];
    trs.forEach(function (tr) {
      var tds = tr.querySelectorAll('td');
      if (tds.length < 4) return;
      var dInfo = parseDateAndTime(tds[0].textContent);
      var cInfo = parseNameAndPhone(tds[1].textContent);
      var svc = (tds[2].textContent || '').replace(/\s+/g, ' ').trim();
      var amt = (tds[3].textContent || '').replace(/\s+/g, ' ').trim();
      var key = dInfo.dt + '|' + dInfo.tm + '|' + cInfo.nm + '|' + svc;
      if (!doneKeys[key]) {
        items.push({ key: key, dt: dInfo.dt, tm: dInfo.tm, mins: dInfo.mins, nm: cInfo.nm, ph: cInfo.ph, svc: svc, amt: amt });
      }
    });

    items.sort(function (a, b) { return a.mins - b.mins; });

    var box = document.getElementById('gentLiveQueueBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'gentLiveQueueBox';
      box.style.cssText = 'margin-top:12px;';
      cardBox.appendChild(box);
    }

    var closedReason = getTodayClosedReason();
    var sig = closedReason + '|' + (forceShowClosedList ? '1' : '0') + '|' + items.map(function (x) { return x.key; }).join('||');
    if (box.getAttribute('data-sig') === sig) return;
    box.setAttribute('data-sig', sig);

    if (closedReason && !forceShowClosedList) {
      box.innerHTML =
        '<div style="background:linear-gradient(135deg,#450A0A,#1F130C);border:2px solid #EF4444;border-radius:16px;padding:18px;text-align:center;color:#FEE2E2;">' +
          '<div style="font-size:17px;font-weight:900;color:#FCA5A5;margin-bottom:6px;">🚫 આજે સ્ટુડિયો બંધ છે (' + closedReason + ')</div>' +
          '<div style="font-size:13px;color:#FDE68A;margin-bottom:12px;">આજે કોઈ લાઈવ કતાર ચાલુ નથી.' + (items.length ? (' (આજની ' + items.length + ' જૂની બુકિંગ પેન્ડિંગ છે)') : '') + '</div>' +
          (items.length ? '<button type="button" id="gentShowClosedBookingsBtn" style="background:#C5A059;color:#1A110B;border:none;padding:9px 14px;border-radius:10px;font-weight:900;font-size:12px;cursor:pointer;">👁️ આજની ' + items.length + ' બુકિંગ જુઓ (WhatsApp માટે)</button>' : '') +
        '</div>';
      var showBtn = document.getElementById('gentShowClosedBookingsBtn');
      if (showBtn) {
        showBtn.onclick = function () {
          forceShowClosedList = true;
          box.removeAttribute('data-sig');
          buildQueueFromScheduleTable();
        };
      }
      return;
    }

    if (!items.length) {
      box.innerHTML = '<div style="background:#1F130C;border:1px solid #4A3525;border-radius:14px;padding:18px;text-align:center;color:#E8CFA0;font-weight:800;">✅ આજના બધા ગ્રાહકોની સર્વિસ પૂરી થઈ ગઈ છે!</div>';
      return;
    }

    var closedNoticeBar = closedReason
      ? '<div style="background:#7F1D1D;border:1px solid #EF4444;color:#FEE2E2;padding:8px 10px;border-radius:10px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🚫 સ્ટુડિયો બંધ છે (' + closedReason + ')</span><button type="button" id="gentHideClosedBtn" style="background:#1F130C;color:#FDE68A;border:1px solid #C5A059;padding:4px 8px;border-radius:6px;font-size:11px;cursor:pointer;">છુપાવો</button></div>'
      : '';

    var html = closedNoticeBar +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding:6px 10px;background:#1A110B;border-radius:10px;border:1px solid #3E2C1E;">' +
        '<span style="font-size:11px;font-weight:900;color:#34D399;">● AUTO-ADVANCE LIVE QUEUE</span>' +
        '<span style="font-size:12px;font-weight:800;color:#E8CFA0;">Line mein: ' + items.length + '</span>' +
      '</div>';

    items.forEach(function (it, idx) {
      var tok = 'G-' + String(idx + 1).padStart(2, '0');
      var timeTag = it.tm ? ('🕒 ' + it.tm) : '';
      var timeParen = it.tm ? (' <span style="font-size:12px;color:#D6C7B2;">(' + it.tm + ')</span>') : '';
      var wa = encodeURIComponent(closedReason
        ? ('Namaste ' + it.nm + ', GENT & CO aaj (' + closedReason + ') band hai. Kripya apni ' + it.svc + ' booking kal ke liye reschedule kar lein. Dhanyawad!')
        : ('Namaste ' + it.nm + ', GENT & CO mein aapka number (' + it.svc + (it.tm ? ' - ' + it.tm : '') + ') abhi aane wala hai!'));

      if (idx === 0) {
        html +=
          '<div class="gent-q-card gent-in-chair" style="border-radius:16px;padding:14px;margin-bottom:10px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
              '<div><span style="background:#10B981;color:#022C22;font-weight:900;font-size:12px;padding:3px 9px;border-radius:7px;margin-right:8px;">' + tok + '</span><strong style="font-size:16px;">' + it.nm + '</strong>' + (it.ph ? '<span style="font-size:12px;color:#A7F3D0;margin-left:8px;">📞 ' + it.ph + '</span>' : '') + '</div>' +
              '<span style="background:rgba(16,185,129,0.2);border:1px solid #34D399;color:#6EE7B7;font-size:11px;font-weight:900;padding:3px 9px;border-radius:99px;">IN CHAIR</span>' +
            '</div>' +
            '<div style="font-size:13px;color:#A7F3D0;margin-bottom:8px;">✂️ ' + it.svc + ' • ' + it.amt + (timeTag ? ' • ' + timeTag : '') + '</div>' +
            '<div style="height:6px;background:rgba(255,255,255,0.12);border-radius:99px;overflow:hidden;margin-bottom:10px;"><div style="height:100%;background:linear-gradient(90deg,#10B981,#6EE7B7);animation:gentProg 2.4s infinite;"></div></div>' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" class="gentDoneSlideBtn" data-idx="' + idx + '" style="flex:1;background:#10B981;color:#022C22;border:none;padding:10px;border-radius:10px;font-weight:900;font-size:13px;cursor:pointer;">✅ Service Done (Next 👉)</button>' +
              (it.ph ? '<a href="https://wa.me/91' + it.ph + '?text=' + wa + '" target="_blank" style="background:#14532D;color:#DCFCE7;border:1px solid #22C55E;padding:10px 12px;border-radius:10px;font-weight:800;font-size:12px;text-decoration:none;display:inline-flex;align-items:center;">💬 WhatsApp</a>' : '') +
            '</div>' +
          '</div>';
      } else {
        html +=
          '<div class="gent-q-card gent-wait-card" style="border-radius:14px;padding:12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
            '<div>' +
              '<div><span style="background:#2B1B12;border:1px solid #C5A059;color:#C5A059;font-weight:900;font-size:11px;padding:2px 7px;border-radius:6px;margin-right:6px;">' + tok + '</span><strong>' + it.nm + '</strong>' + timeParen + '</div>' +
              '<div style="font-size:12px;color:#E8CFA0;margin-top:3px;">✂️ ' + it.svc + ' • ' + it.amt + (it.ph ? ' • 📞 ' + it.ph : '') + '</div>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:6px;">' +
              '<span style="font-size:11px;color:#A89582;background:#2B1B12;padding:4px 8px;border-radius:8px;">Waiting</span>' +
              '<button type="button" class="gentDoneSlideBtn" data-idx="' + idx + '" style="background:#2B1B12;color:#34D399;border:1px solid #10B981;padding:6px 10px;border-radius:8px;font-weight:900;font-size:12px;cursor:pointer;">✓ Done</button>' +
            '</div>' +
          '</div>';
      }
    });

    box.innerHTML = html;

    var hideClosedBtn = document.getElementById('gentHideClosedBtn');
    if (hideClosedBtn) {
      hideClosedBtn.onclick = function () {
        forceShowClosedList = false;
        box.removeAttribute('data-sig');
        buildQueueFromScheduleTable();
      };
    }

    box.querySelectorAll('.gentDoneSlideBtn').forEach(function (btn) {
      btn.onclick = async function () {
        var it = items[Number(btn.getAttribute('data-idx'))];
        var card = btn.closest('.gent-q-card');
        btn.disabled = true;
        btn.textContent = '⏳...';
        doneKeys[it.key] = true;
        if (card) card.classList.add('gent-q-slide-out');

        if (window.supabaseClient) {
          var q = await window.supabaseClient.from('appointments').select('*').eq('customer_name', it.nm).eq('service_name', it.svc);
          if (q.data && q.data.length) {
            var target = q.data.find(function (r) { return String(r.status || '').toLowerCase() !== 'completed'; }) || q.data[0];
            await window.supabaseClient.from('appointments').update({ status: 'completed' }).eq('id', target.id);
          }
        }

        setTimeout(function () {
          box.removeAttribute('data-sig');
          buildQueueFromScheduleTable();
        }, 420);
      };
    });
  }

  injectQueueCSS();
  setInterval(buildQueueFromScheduleTable, 450);
})();
