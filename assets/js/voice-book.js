(function () {
  function db() { return window.supabaseClient || null; }

  function speakText(txt) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(txt);
      u.lang = 'hi-IN';
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function makeUUID() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
      var r = Math.random() * 16 | 0;
      var v = ch === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function getIcon(name) {
    var n = String(name || '').toLowerCase();
    if (n.indexOf('hair') !== -1 && n.indexOf('beard') !== -1) return '💈';
    if (n.indexOf('colour') !== -1 || n.indexOf('color') !== -1) return '🎨';
    if (n.indexOf('hair') !== -1) return '✂️';
    if (n.indexOf('beard') !== -1 || n.indexOf('bread') !== -1 || n.indexOf('shav') !== -1) return '🧔';
    if (n.indexOf('facial') !== -1 || n.indexOf('clean') !== -1) return '✨';
    return '💺';
  }

  function injectVoiceBanner() {
    if (document.getElementById('voiceAssistBar')) return;
    var bar = document.createElement('div');
    bar.id = 'voiceAssistBar';
    bar.style.cssText = 'background:#1F130C;border-bottom:2px solid #C5A059;padding:12px 14px;text-align:center;position:sticky;top:0;z-index:9998;';
    bar.innerHTML =
      '<button type="button" id="openVoiceBookBtn" style="background:linear-gradient(135deg,#C5A059,#E8CFA0);color:#1A110B;border:none;padding:13px 22px;border-radius:50px;font-size:16px;font-weight:900;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.4);display:inline-flex;align-items:center;gap:10px;">' +
        '<span style="font-size:22px;">🔊</span>' +
        '<span>સાંભળીને બુક કરો • सुनकर बुक करें</span>' +
      '</button>';
    document.body.insertBefore(bar, document.body.firstChild);
    document.getElementById('openVoiceBookBtn').onclick = openVoiceModal;
  }

  async function resolveCustomerId(c, nm, ph) {
    var ex = await c.from('customers').select('*').eq('phone', ph).limit(1);
    if (ex.data && ex.data.length && ex.data[0].id) {
      return {
        id: ex.data[0].id,
        name: ex.data[0].full_name || ex.data[0].name || ex.data[0].customer_name || nm
      };
    }

    var newId = makeUUID();
    var attempts = [
      { id: newId, full_name: nm, phone: ph },
      { id: newId, name: nm, phone: ph },
      { id: newId, customer_name: nm, phone: ph },
      { id: newId, phone: ph }
    ];

    for (var i = 0; i < attempts.length; i++) {
      var ins = await c.from('customers').insert([attempts[i]]);
      if (!ins.error) {
        return { id: newId, name: nm };
      }
    }

    var lastApp = await c.from('appointments').select('customer_id').not('customer_id', 'is', null).limit(1);
    if (lastApp.data && lastApp.data.length && lastApp.data[0].customer_id) {
      return { id: lastApp.data[0].customer_id, name: nm };
    }

    return { id: null, name: nm };
  }

  async function openVoiceModal() {
    var c = db();
    if (!c) { alert('Loading studio data, please wait 2 seconds...'); return; }

    var sRes = await c.from('services').select('*').order('created_at', { ascending: true });
    var svcs = (sRes.data || []).filter(function (s) { return s.is_active !== false; });
    var selSvc = null;
    var selTime = '';

    var old = document.getElementById('voiceMod'); if (old) old.remove();
    var m = document.createElement('div'); m.id = 'voiceMod';
    m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(12,8,5,0.94);display:flex;align-items:center;justify-content:center;padding:12px;font-family:sans-serif;';
    m.innerHTML =
      '<div style="width:98%;max-width:660px;background:#FAF7F2;border:3px solid #C5A059;border-radius:22px;overflow:hidden;max-height:94vh;display:flex;flex-direction:column;">' +
        '<div style="background:#1F130C;padding:16px 18px;display:flex;justify-content:space-between;align-items:center;">' +
          '<div style="color:#C5A059;font-size:18px;font-weight:900;">🔊 બોલીને / સાંભળીને બુકિંગ</div>' +
          '<div style="display:flex;gap:8px;">' +
            '<button type="button" id="vReplayBtn" style="background:#C5A059;color:#1A110B;border:none;padding:7px 12px;border-radius:10px;font-weight:800;font-size:13px;cursor:pointer;">🔊 ફરી સાંભળો</button>' +
            '<button type="button" id="vCloseBtn" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:7px 13px;border-radius:10px;font-weight:800;cursor:pointer;">✕</button>' +
          '</div>' +
        '</div>' +
        '<div style="padding:16px;overflow-y:auto;color:#1A110B;">' +
          '<div style="font-size:15px;font-weight:900;color:#1F130C;margin-bottom:8px;">1️⃣ શું કરાવવું છે? (ફોટો દબાવો)</div>' +
          '<div id="vSvcGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;"></div>' +
          '<div id="vStep2" style="display:none;">' +
            '<div style="font-size:15px;font-weight:900;color:#1F130C;margin-bottom:8px;">2️⃣ આજનો ખાલી સમય દબાવો</div>' +
            '<div id="vSlotGrid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px;max-height:170px;overflow-y:auto;"></div>' +
          '</div>' +
          '<div id="vStep3" style="display:none;background:#EFE7DA;padding:14px;border-radius:14px;border:2px solid #C5A059;">' +
            '<div style="font-size:15px;font-weight:900;margin-bottom:8px;">3️⃣ તમારો મોબાઈલ નંબર લખો</div>' +
            '<input id="vPhone" type="tel" inputmode="numeric" maxlength="10" placeholder="10 અંકનો મોબાઈલ નંબર" style="width:100%;box-sizing:border-box;padding:14px;font-size:20px;font-weight:800;letter-spacing:2px;border-radius:12px;border:2px solid #1F130C;margin-bottom:10px;text-align:center;" />' +
            '<input id="vName" placeholder="નામ (Optional)" style="width:100%;box-sizing:border-box;padding:11px;font-size:15px;border-radius:10px;border:1.5px solid #8C6D3F;margin-bottom:10px;" />' +
            '<div id="vErr" style="color:#B00020;font-size:13px;font-weight:800;margin-bottom:8px;text-align:center;"></div>' +
            '<button type="button" id="vConfirmBtn" style="width:100%;background:#10B981;color:#052E16;border:none;padding:16px;border-radius:14px;font-size:19px;font-weight:900;cursor:pointer;">✅ બુકિંગ પાક્કું કરો • बुक करें</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);

    var introMsg = 'GENT AND CO mein aapka swagat hai. Haircut ya beard ke liye niche photo wala button dabayein. તમારે શું કરાવવું છે તે ફોટો દબાવો.';
    speakText(introMsg);

    document.getElementById('vReplayBtn').onclick = function () {
      if (!selSvc) speakText(introMsg);
      else if (!selTime) speakText('Aapne ' + selSvc.name + ' chuna hai. Ab niche khaali time dabayein. હવે નીચે ખાલી સમય દબાવો.');
      else speakText('Apna 10 ank ka mobile number likh kar hara button dabayein. તમારો મોબાઈલ નંબર લખીને લીલું બટન દબાવો.');
    };
    document.getElementById('vCloseBtn').onclick = function () {
      try { window.speechSynthesis.cancel(); } catch (e) {}
      m.remove();
    };

    function renderVoiceSvcs() {
      document.getElementById('vSvcGrid').innerHTML = svcs.map(function (s) {
        var on = selSvc && String(selSvc.id) === String(s.id);
        return '<button type="button" data-id="' + s.id + '" class="vSvcCard" style="padding:14px 10px;border-radius:14px;border:2.5px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#F7F3EB' : '#1A110B') + ';cursor:pointer;text-align:center;">' +
          '<div style="font-size:34px;line-height:1.1;margin-bottom:6px;">' + getIcon(s.name) + '</div>' +
          '<div style="font-size:15px;font-weight:900;">' + s.name + '</div>' +
          '<div style="font-size:15px;font-weight:800;color:#C5A059;margin-top:4px;">₹' + s.price + '</div>' +
        '</button>';
      }).join('');

      document.querySelectorAll('.vSvcCard').forEach(function (btn) {
        btn.onclick = function () {
          var id = btn.getAttribute('data-id');
          selSvc = svcs.find(function (x) { return String(x.id) === id; });
          selTime = '';
          renderVoiceSvcs();
          document.getElementById('vStep2').style.display = 'block';
          document.getElementById('vStep3').style.display = 'none';
          speakText(selSvc.name + ', ' + selSvc.price + ' rupaye. Ab niche aaj ka khaali time chunein. હવે નીચે ખાલી સમય દબાવો.');
          renderVoiceSlots();
        };
      });
    }

    async function renderVoiceSlots() {
      var dt = OakUtils.getISTTodayString();
      var dur = Number(selSvc.duration_minutes || 30);
      var r = await c.from('appointments').select('start_time,end_time,status').eq('appointment_date', dt);
      var busy = (r.data || []).filter(function (a) { return a.status !== 'cancelled'; }).map(function (a) {
        return { s: OakUtils.timeToMinutes(a.start_time), e: OakUtils.timeToMinutes(a.end_time) };
      });
      var nowM = OakUtils.getISTCurrentMinutes();
      var h = '';
      for (var min = Math.max(480, Math.floor(nowM / 15) * 15); min + dur <= 1200; min += 15) {
        if (busy.some(function (b) { return min < b.e && min + dur > b.s; })) continue;
        var t24 = OakUtils.minutesToTime(min).slice(0, 5);
        var t12 = OakUtils.formatTime12(t24);
        var on = selTime === t24;
        h += '<button type="button" data-t="' + t24 + '" data-t12="' + t12 + '" class="vSlotCard" style="padding:12px 6px;border-radius:12px;border:2px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#C5A059' : '#1A110B') + ';font-size:15px;font-weight:900;cursor:pointer;">🕒 ' + t12 + '</button>';
      }
      document.getElementById('vSlotGrid').innerHTML = h || '<div style="grid-column:1/-1;color:#B00020;font-weight:800;padding:10px;">Aaj ke sabhi slot full hain. • આજના બધા સ્લોટ ફુલ છે.</div>';
      document.querySelectorAll('.vSlotCard').forEach(function (b) {
        b.onclick = function () {
          selTime = b.getAttribute('data-t');
          var label12 = b.getAttribute('data-t12');
          renderVoiceSlots();
          document.getElementById('vStep3').style.display = 'block';
          speakText('Time ' + label12 + '. Ab apna 10 ank ka mobile number likh kar hara button dabayein. હવે તમારો મોબાઈલ નંબર લખીને લીલું બટન દબાવો.');
        };
      });
    }

    document.getElementById('vConfirmBtn').onclick = async function () {
      var err = document.getElementById('vErr');
      err.textContent = '';
      var ph = document.getElementById('vPhone').value.replace(/\D/g, '');
      var typedName = document.getElementById('vName').value.trim();
      var nm = typedName || ('Guest ' + ph.slice(-4));
      if (!selSvc || !selTime) { err.textContent = 'Select service and time first.'; return; }
      if (ph.length !== 10) {
        err.textContent = '10 અંકનો સાચો મોબાઈલ નંબર લખો!';
        speakText('Kripya 10 ank ka sahi mobile number likhein.');
        return;
      }

      var btn = document.getElementById('vConfirmBtn');
      btn.disabled = true; btn.textContent = '⏳ બુક થઈ રહ્યું છે...';

      var cust = await resolveCustomerId(c, nm, ph);
      if (!typedName && cust.name) nm = cust.name;

      var dt = OakUtils.getISTTodayString();
      var dur = Number(selSvc.duration_minutes || 30);
      var end24 = OakUtils.minutesToTime(OakUtils.timeToMinutes(selTime) + dur);
      var code = 'GC-' + Math.floor(1000 + Math.random() * 9000);

      var res = await c.from('appointments').insert([{
        customer_id: cust.id,
        customer_name: nm,
        customer_phone: ph,
        service_id: selSvc.id,
        service_name: selSvc.name,
        appointment_date: dt,
        start_time: selTime + ':00',
        end_time: end24,
        service_price: Number(selSvc.price || 0),
        duration_minutes: dur,
        status: 'confirmed',
        payment_status: 'unpaid',
        booking_code: code
      }]);

      if (res.error) {
        err.textContent = res.error.message;
        btn.disabled = false; btn.textContent = '✅ બુકિંગ પાક્કું કરો • बुक करें';
        return;
      }

      speakText('Badhai ho! Aapka booking pakka ho gaya hai. Token number TV par dekhein. તમારું બુકિંગ પાક્કું થઈ ગયું છે.');
      m.querySelector('div').innerHTML =
        '<div style="padding:32px 20px;text-align:center;color:#1A110B;">' +
          '<div style="font-size:64px;margin-bottom:10px;">✅</div>' +
          '<h2 style="font-size:24px;font-weight:900;color:#065F46;margin:0 0 8px;">બુકિંગ પાક્કું થઈ ગયું!</h2>' +
          '<p style="font-size:17px;font-weight:800;margin:0 0 14px;">' + selSvc.name + ' • ' + OakUtils.formatTime12(selTime) + '</p>' +
          '<div style="background:#1F130C;color:#C5A059;padding:12px;border-radius:12px;font-size:18px;font-weight:900;margin-bottom:18px;">ID: ' + code + '</div>' +
          '<button type="button" onclick="document.getElementById(\'voiceMod\').remove()" style="background:#1F130C;color:#C5A059;border:2px solid #C5A059;padding:14px 28px;border-radius:12px;font-size:16px;font-weight:900;cursor:pointer;">OK • બંધ કરો</button>' +
        '</div>';
    };

    renderVoiceSvcs();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectVoiceBanner);
  } else {
    injectVoiceBanner();
  }
})();
      
