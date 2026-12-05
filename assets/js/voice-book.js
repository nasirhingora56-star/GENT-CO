(function () {
  var activeVoiceSvc = null;
  var activeVoiceSlot = '';
  var cachedBlocks = null;
  var lastBlockFetch = 0;

  function speakGuj(txt) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(txt);
      u.lang = 'gu-IN';
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function getTodayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function normDateStr(val) {
    var s = String(val || '').trim();
    if (!s) return '';
    var m1 = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m1) return m1[1] + '-' + m1[2] + '-' + m1[3];
    var m2 = s.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
    if (m2) return m2[3] + '-' + m2[2] + '-' + m2[1];
    return '';
  }

  function parseSlotToMins(txt) {
    var s = String(txt || '');
    var m = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!m) return -1;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    var ap = (m[3] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    if (!ap && (s.indexOf('બપોરે') !== -1 || s.indexOf('સાંજે') !== -1) && h < 12) h += 12;
    return h * 60 + min;
  }

  async function getBlockedRows() {
    if (!window.supabaseClient) return [];
    var now = Date.now();
    if (cachedBlocks && now - lastBlockFetch < 6000) return cachedBlocks;
    var tables = ['blocked_slots', 'slot_blocks', 'blocked_times', 'holidays'];
    for (var i = 0; i < tables.length; i++) {
      var res = await window.supabaseClient.from(tables[i]).select('*');
      if (!res.error && Array.isArray(res.data)) {
        cachedBlocks = res.data;
        lastBlockFetch = now;
        return cachedBlocks;
      }
    }
    return [];
  }

  function isWeeklyHolidayDate(isoDate) {
    var bodyTxt = document.body.textContent || '';
    var m = bodyTxt.match(/Weekly Holiday\s*(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)/i);
    if (!m) return '';
    var days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    var p = isoDate.split('-');
    if (p.length !== 3) return '';
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return days[dt.getDay()] === m[1].toLowerCase() ? (m[1] + ' Weekly Holiday') : '';
  }

  function applyBlockToContainer(container, targetDate, rows, anchorEl) {
    if (!container || !targetDate) return;
    var dayBlocks = rows.filter(function (b) {
      var bd = normDateStr(b.date || b.block_date || b.slot_date || b.day);
      return bd === targetDate;
    });

    var holReason = isWeeklyHolidayDate(targetDate);
    if (holReason) {
      dayBlocks = dayBlocks.concat([{ date: targetDate, type: 'Full Day', reason: holReason }]);
    }

    var oldBanner = container.querySelector('.gentBlockBanner');
    if (!dayBlocks.length) {
      if (oldBanner) oldBanner.remove();
      container.querySelectorAll('button[data-gent-locked="1"]').forEach(function (btn) {
        btn.disabled = false;
        btn.style.opacity = '';
        btn.style.textDecoration = '';
        btn.style.pointerEvents = '';
        btn.removeAttribute('data-gent-locked');
      });
      return;
    }

    var isFullDay = dayBlocks.some(function (b) {
      var tp = String(b.type || b.block_type || b.time || '').toLowerCase();
      return tp.indexOf('full') !== -1 || (!b.start_time && !b.start && !b.from_time);
    });

    if (isFullDay) {
      var reason = dayBlocks[0].reason || 'Blocked';
      if (oldBanner) {
        oldBanner.innerHTML = '🚫 આ તારીખે સ્ટુડિયો બંધ છે (' + reason + ') • કૃપા કરીને બીજી તારીખ પસંદ કરો';
      } else if (anchorEl && anchorEl.parentNode) {
        var ban = document.createElement('div');
        ban.className = 'gentBlockBanner';
        ban.style.cssText = 'background:#FEE2E2;border:2px solid #DC2626;color:#991B1B;padding:12px;border-radius:12px;text-align:center;font-weight:900;font-size:13px;margin:10px 0;';
        ban.innerHTML = '🚫 આ તારીખે સ્ટુડિયો બંધ છે (' + reason + ') • કૃપા કરીને બીજી તારીખ પસંદ કરો';
        anchorEl.parentNode.insertBefore(ban, anchorEl);
      }

      container.querySelectorAll('button').forEach(function (btn) {
        var t = (btn.textContent || '').trim();
        if (/\d{1,2}:\d{2}/.test(t) || t.toUpperCase().indexOf('CONFIRM') !== -1 || t.indexOf('કન્ફર્મ') !== -1) {
          btn.disabled = true;
          btn.style.opacity = '0.28';
          btn.style.pointerEvents = 'none';
          btn.setAttribute('data-gent-locked', '1');
        }
      });
    } else {
      if (oldBanner) oldBanner.remove();
      container.querySelectorAll('button').forEach(function (btn) {
        var sMin = parseSlotToMins(btn.textContent);
        if (sMin < 0) return;
        var isBlockedSlot = dayBlocks.some(function (b) {
          var st = parseSlotToMins(b.start_time || b.start || b.from_time);
          var en = parseSlotToMins(b.end_time || b.end || b.to_time);
          return st >= 0 && en > st && sMin >= st && sMin < en;
        });
        if (isBlockedSlot) {
          btn.disabled = true;
          btn.style.opacity = '0.28';
          btn.style.textDecoration = 'line-through';
          btn.style.pointerEvents = 'none';
          btn.setAttribute('data-gent-locked', '1');
        }
      });
    }
  }

  function buildTopActionBar() {
    if (window.location.pathname.indexOf('admin') !== -1) return;
    if (document.getElementById('gentVoiceTopBar')) return;

    var bar = document.createElement('div');
    bar.id = 'gentVoiceTopBar';
    bar.style.cssText = 'background:#1F130C;border-bottom:1px solid #C5A059;padding:8px 10px;display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap;position:sticky;top:0;z-index:9990;';
    bar.innerHTML =
      '<button type="button" id="openVoiceBookBtn" style="background:#C5A059;color:#1A110B;border:none;padding:8px 14px;border-radius:10px;font-weight:900;font-size:13px;cursor:pointer;">🔊 સાંભળીને બુક કરો</button>' +
      '<a href="tel:+919023213886" style="background:#2B1B12;color:#E8CFA0;border:1px solid #8C6D3F;padding:8px 14px;border-radius:10px;font-weight:800;font-size:13px;text-decoration:none;">📞 ફોન કરો</a>' +
      '<button type="button" id="shareStudioLinkBtn" style="background:#14532D;color:#DCFCE7;border:1px solid #22C55E;padding:8px 14px;border-radius:10px;font-weight:800;font-size:13px;cursor:pointer;">📲 લિંક શેર કરો</button>';

    document.body.insertBefore(bar, document.body.firstChild);

    document.getElementById('shareStudioLinkBtn').onclick = function () {
      var url = window.location.origin;
      var msg = 'GENT & CO Men\'s Grooming Studio - Online Seat Book Karo: ' + url;
      if (navigator.share) {
        navigator.share({ title: 'GENT & CO', text: msg, url: url }).catch(function () {});
      } else {
        window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
      }
    };

    document.getElementById('openVoiceBookBtn').onclick = openVoiceModal;
  }

  async function openVoiceModal() {
    var old = document.getElementById('voiceBookModal');
    if (old) old.remove();

    var modal = document.createElement('div');
    modal.id = 'voiceBookModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:12px;overflow-y:auto;';
    modal.innerHTML =
      '<div style="background:#F7F3EB;border:3px solid #C5A059;border-radius:18px;width:100%;max-width:440px;max-height:92vh;overflow-y:auto;font-family:sans-serif;color:#1F130C;">' +
        '<div style="background:#1F130C;color:#F7F3EB;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;z-index:2;">' +
          '<div style="font-weight:900;font-size:16px;color:#E8CFA0;">🔊 સાંભળીને બુકિંગ કરો</div>' +
          '<div style="display:flex;gap:8px;">' +
            '<button type="button" id="vReplayBtn" style="background:#C5A059;color:#1A110B;border:none;padding:6px 12px;border-radius:8px;font-weight:900;font-size:12px;cursor:pointer;">🔊 ફરી સાંભળો</button>' +
            '<button type="button" onclick="document.getElementById(\'voiceBookModal\').remove()" style="background:#3E2C1E;color:#FFF;border:none;padding:6px 12px;border-radius:8px;font-weight:900;cursor:pointer;">✕</button>' +
          '</div>' +
        '</div>' +
        '<div style="padding:14px;">' +
          '<div style="font-weight:900;font-size:14px;margin-bottom:8px;">1️⃣ શું કરાવવું છે? (ફોટો દબાવો)</div>' +
          '<div id="vSvcGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">Loading...</div>' +
          '<div style="font-weight:900;font-size:14px;margin-bottom:8px;">2️⃣ આજનો ખાલી સમય દબાવો</div>' +
          '<div id="vSlotGrid" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px;"></div>' +
          '<div id="vStep3">' +
            '<div style="font-weight:900;font-size:14px;margin-bottom:8px;">3️⃣ તમારો મોબાઈલ નંબર લખો</div>' +
            '<input id="vPhone" type="tel" maxlength="10" placeholder="10 અંકનો મોબાઈલ નંબર" style="width:100%;padding:12px;border-radius:10px;border:2px solid #8C6D3F;font-size:16px;font-weight:800;margin-bottom:8px;box-sizing:border-box;" />' +
            '<input id="vName" type="text" placeholder="તમારું નામ (લખવું જરૂરી નથી)" style="width:100%;padding:12px;border-radius:10px;border:1px solid #C5A059;font-size:15px;margin-bottom:12px;box-sizing:border-box;" />' +
            '<button type="button" id="vConfirmBtn" style="width:100%;background:#10B981;color:#052E16;border:none;padding:14px;border-radius:12px;font-size:16px;font-weight:900;cursor:pointer;">✅ બુકિંગ કન્ફર્મ કરો</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    var introTxt = 'નમસ્તે! પહેલા તમારે શું કરાવવું છે તે ફોટો દબાવો, પછી નીચે સમય દબાવો અને મોબાઈલ નંબર લખીને લીલું બટન દબાવો.';
    speakGuj(introTxt);
    document.getElementById('vReplayBtn').onclick = function () { speakGuj(introTxt); };

    // Load Services
    var svcGrid = document.getElementById('vSvcGrid');
    if (window.supabaseClient) {
      var r = await window.supabaseClient.from('services').select('*');
      var list = (r.data || []).filter(function (s) { return s.is_active !== false; });
      svcGrid.innerHTML = list.map(function (s, idx) {
        return '<div class="vSvcCard" data-idx="' + idx + '" style="background:#FFF;border:2px solid #D6C7B2;border-radius:12px;padding:12px;text-align:center;cursor:pointer;">' +
          '<div style="font-size:28px;margin-bottom:4px;">✂️</div>' +
          '<div style="font-weight:900;font-size:13px;">' + s.name + '</div>' +
          '<div style="font-weight:800;font-size:13px;color:#8C6D3F;">₹' + s.price + '</div>' +
        '</div>';
      }).join('');

      svcGrid.querySelectorAll('.vSvcCard').forEach(function (card) {
        card.onclick = function () {
          svcGrid.querySelectorAll('.vSvcCard').forEach(function (c) {
            c.style.background = '#FFF';
            c.style.borderColor = '#D6C7B2';
          });
          card.style.background = '#FEF3C7';
          card.style.borderColor = '#1F130C';
          activeVoiceSvc = list[Number(card.getAttribute('data-idx'))];
          speakGuj(activeVoiceSvc.name + ' પસંદ કર્યું છે. હવે સમય દબાવો.');
        };
      });
    }

    // Load Slots
    var slotGrid = document.getElementById('vSlotGrid');
    var slots = ['10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '12:30 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM', '07:00 PM'];
    slotGrid.innerHTML = slots.map(function (sl) {
      return '<button type="button" class="vSlotBtn" data-sl="' + sl + '" style="background:#FFF;border:2px solid #D6C7B2;border-radius:10px;padding:10px 6px;font-weight:900;font-size:12px;cursor:pointer;">🕒 ' + sl + '</button>';
    }).join('');

    slotGrid.querySelectorAll('.vSlotBtn').forEach(function (b) {
      b.onclick = function () {
        slotGrid.querySelectorAll('.vSlotBtn').forEach(function (x) {
          x.style.background = '#FFF';
          x.style.color = '#1F130C';
        });
        b.style.background = '#1F130C';
        b.style.color = '#E8CFA0';
        activeVoiceSlot = b.getAttribute('data-sl');
        speakGuj(activeVoiceSlot + ' સમય પસંદ કર્યો છે. હવે મોબાઈલ નંબર લખો.');
      };
    });

    document.getElementById('vConfirmBtn').onclick = async function () {
      var ph = (document.getElementById('vPhone').value || '').replace(/\D/g, '');
      var nm = (document.getElementById('vName').value || '').trim() || 'Guest';
      if (!activeVoiceSvc) { speakGuj('કૃપા કરીને પહેલા સર્વિસ પસંદ કરો'); alert('પહેલા સર્વિસ પસંદ કરો'); return; }
      if (!activeVoiceSlot) { speakGuj('કૃપા કરીને સમય પસંદ કરો'); alert('સમય પસંદ કરો'); return; }
      if (ph.length !== 10) { speakGuj('કૃપા કરીને 10 અંકનો મોબાઈલ નંબર લખો'); alert('10 અંકનો મોબાઈલ નંબર લખો'); return; }

      this.textContent = '⏳ બુક થઈ રહ્યું છે...';
      var today = getTodayISO();
      var mins = parseSlotToMins(activeVoiceSlot);
      var hh = String(Math.floor(mins / 60)).padStart(2, '0');
      var mm = String(mins % 60).padStart(2, '0');
      var isoStart = today + 'T' + hh + ':' + mm + ':00+05:30';

      var ins = await window.supabaseClient.from('appointments').insert([{
        customer_name: nm,
        customer_phone: ph,
        service_id: activeVoiceSvc.id,
        service_name: activeVoiceSvc.name,
        total_price: activeVoiceSvc.price,
        start_time: isoStart,
        status: 'confirmed'
      }]);

      if (ins.error) {
        alert('Booking Blocked: ' + ins.error.message);
        this.textContent = '✅ બુકિંગ કન્ફર્મ કરો';
      } else {
        speakGuj('તમારું બુકિંગ કન્ફર્મ થઈ ગયું છે. આભાર!');
        alert('✅ બુકિંગ કન્ફર્મ થઈ ગયું છે!');
        modal.remove();
      }
    };
  }

  // Continuously enforce Blocked Slots + Weekly Holiday on both Voice Modal and Main Booking Modal
  setInterval(async function () {
    buildTopActionBar();
    var rows = await getBlockedRows();

    var vGrid = document.getElementById('vSlotGrid');
    if (vGrid) {
        function applyBlockToContainer(container, targetDate, rows, anchorEl) {
    if (!container || !targetDate) return;
    var dayBlocks = rows.filter(function (b) {
      var bd = normDateStr(b.date || b.block_date || b.slot_date || b.day);
      return bd === targetDate;
    });

    var holReason = isWeeklyHolidayDate(targetDate);
    if (holReason) {
      dayBlocks = dayBlocks.concat([{ date: targetDate, type: 'Full Day', reason: holReason }]);
    }

    var banId = (container.id === 'voiceBookModal') ? 'gentVoiceBlockBan' : 'gentMainBlockBan';
    var oldBanner = document.getElementById(banId);

    if (!dayBlocks.length) {
      if (oldBanner) oldBanner.remove();
      container.querySelectorAll('button[data-gent-locked="1"]').forEach(function (btn) {
        btn.disabled = false;
        btn.style.opacity = '';
        btn.style.textDecoration = '';
        btn.style.pointerEvents = '';
        btn.removeAttribute('data-gent-locked');
      });
      return;
    }

    var isFullDay = dayBlocks.some(function (b) {
      var tp = String(b.type || b.block_type || b.time || '').toLowerCase();
      return tp.indexOf('full') !== -1 || (!b.start_time && !b.start && !b.from_time);
    });

    if (isFullDay) {
      var reason = dayBlocks[0].reason || 'Blocked';
      var msg = '🚫 આ તારીખે સ્ટુડિયો બંધ છે (' + reason + ') • કૃપા કરીને બીજી તારીખ પસંદ કરો';
      if (oldBanner) {
        if (oldBanner.innerHTML !== msg) oldBanner.innerHTML = msg;
      } else if (anchorEl && anchorEl.parentNode) {
        var ban = document.createElement('div');
        ban.id = banId;
        ban.className = 'gentBlockBanner';
        ban.style.cssText = 'background:#FEE2E2;border:2px solid #DC2626;color:#991B1B;padding:12px;border-radius:12px;text-align:center;font-weight:900;font-size:13px;margin:10px 0;';
        ban.innerHTML = msg;
        anchorEl.parentNode.insertBefore(ban, anchorEl);
      }

      container.querySelectorAll('button').forEach(function (btn) {
        var t = (btn.textContent || '').trim();
        if (/\d{1,2}:\d{2}/.test(t) || t.toUpperCase().indexOf('CONFIRM') !== -1 || t.indexOf('કન્ફર્મ') !== -1) {
          btn.disabled = true;
          btn.style.opacity = '0.28';
          btn.style.pointerEvents = 'none';
          btn.setAttribute('data-gent-locked', '1');
        }
      });
    } else {
      if (oldBanner) oldBanner.remove();
      container.querySelectorAll('button').forEach(function (btn) {
        var sMin = parseSlotToMins(btn.textContent);
        if (sMin < 0) return;
        var isBlockedSlot = dayBlocks.some(function (b) {
          var st = parseSlotToMins(b.start_time || b.start || b.from_time);
          var en = parseSlotToMins(b.end_time || b.end || b.to_time);
          return st >= 0 && en > st && sMin >= st && sMin < en;
        });
        if (isBlockedSlot) {
          btn.disabled = true;
          btn.style.opacity = '0.28';
          btn.style.textDecoration = 'line-through';
          btn.style.pointerEvents = 'none';
          btn.setAttribute('data-gent-locked', '1');
        }
      });
    }
        }
    });
  }, 500);
})();
