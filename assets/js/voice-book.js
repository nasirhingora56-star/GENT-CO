(function () {
  function db() { return window.supabaseClient || null; }

  function getGujaratiVoice() {
    if (!('speechSynthesis' in window)) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    var gu = voices.find(function (v) { return String(v.lang).toLowerCase().indexOf('gu') === 0; });
    if (gu) return gu;
    return voices.find(function (v) { return String(v.lang).toLowerCase().indexOf('hi-in') === 0; }) || null;
  }

  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = function () { getGujaratiVoice(); };
  }

  function speakGu(txt) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(txt);
      var v = getGujaratiVoice();
      if (v) u.voice = v;
      u.lang = 'gu-IN';
      u.rate = 0.84;
      u.pitch = 1.0;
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

  function toGujaratiService(name) {
    var n = String(name || '').toLowerCase();
    if (n.indexOf('hair') !== -1 && n.indexOf('beard') !== -1) return { label: 'હેરકટ + દાઢી', icon: '💈' };
    if (n.indexOf('colour') !== -1 || n.indexOf('color') !== -1) return { label: 'હેર કલર', icon: '🎨' };
    if (n.indexOf('classic') !== -1 || n.indexOf('hair') !== -1) return { label: 'ક્લાસિક હેરકટ', icon: '✂️' };
    if (n.indexOf('beard') !== -1 || n.indexOf('bread') !== -1 || n.indexOf('trim') !== -1) return { label: 'દાઢી ટ્રિમ / સ્ટાઇલ', icon: '🧔' };
    if (n.indexOf('facial') !== -1 || n.indexOf('clean') !== -1) return { label: 'ફેશિયલ', icon: '✨' };
    return { label: name, icon: '💺' };
  }

  function toGujaratiTime(t24) {
    var parts = String(t24).split(':');
    var h = Number(parts[0] || 0);
    var m = Number(parts[1] || 0);
    var period = h < 12 ? 'સવારે' : (h < 16 ? 'બપોરે' : 'સાંજે');
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    var disp = period + ' ' + h12 + ':' + (m < 10 ? '0' + m : m);
    var spoken = (m === 0) ? (period + ' ' + h12 + ' વાગ્યે') : (period + ' ' + h12 + ' ને ' + m + ' મિનિટે');
    return { disp: disp, spoken: spoken };
  }

    function injectVoiceBanner() {
    if (document.getElementById('voiceAssistBar')) return;
    var studioPhone = '916353088311'; // Apna studio WhatsApp/Call number yahan rakhein
    var shareMsg = 'GENT & CO માં ઘરે બેઠા બુકિંગ કરવા નીચેની લિંક દબાવો:\n👉 https://gent-co.vercel.app';

    var bar = document.createElement('div');
    bar.id = 'voiceAssistBar';
    bar.style.cssText = 'background:#1F130C;border-bottom:2px solid #C5A059;padding:12px;position:sticky;top:0;z-index:9998;font-family:sans-serif;';
    bar.innerHTML =
      '<div style="max-width:720px;margin:0 auto;">' +
        '<div style="display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
          '<button type="button" id="openVoiceBookBtn" style="background:linear-gradient(135deg,#C5A059,#E8CFA0);color:#1A110B;border:none;padding:11px 18px;border-radius:50px;font-size:15px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;gap:7px;">' +
            '<span style="font-size:18px;">🔊</span><span>સાંભળીને બુક કરો</span>' +
          '</button>' +
          '<a href="tel:+' + studioPhone + '" style="background:#2563EB;color:#FFF;padding:11px 15px;border-radius:50px;font-size:14px;font-weight:900;text-decoration:none;display:inline-flex;align-items:center;gap:6px;">' +
            '<span>📞</span><span>ફોન કરો</span>' +
          '</a>' +
          '<a href="https://wa.me/?text=' + encodeURIComponent(shareMsg) + '" target="_blank" style="background:#10B981;color:#052E16;padding:11px 15px;border-radius:50px;font-size:14px;font-weight:900;text-decoration:none;display:inline-flex;align-items:center;gap:6px;">' +
            '<span>📲</span><span>લિંક શેર કરો</span>' +
          '</a>' +
        '</div>' +
        '<div style="background:#2B1B12;border:1px solid #5C4535;border-radius:10px;padding:7px 10px;display:flex;justify-content:space-around;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:#E8CFA0;font-weight:700;">' +
          '<span>પહેલી વાર બુક કરો છો? 👉</span>' +
          '<span>1️⃣ કામ દબાવો</span>' +
          '<span>2️⃣ સમય દબાવો</span>' +
          '<span>3️⃣ નંબર નાખી OK કરો</span>' +
        '</div>' +
      '</div>';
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
      if (!ins.error) return { id: newId, name: nm };
    }

    var lastApp = await c.from('appointments').select('customer_id').not('customer_id', 'is', null).limit(1);
    if (lastApp.data && lastApp.data.length && lastApp.data[0].customer_id) {
      return { id: lastApp.data[0].customer_id, name: nm };
    }
    return { id: null, name: nm };
  }

  async function openVoiceModal() {
    var c = db();
    if (!c) { alert('મહેરબાની કરીને 2 સેકન્ડ રાહ જુઓ...'); return; }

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
          '<div style="color:#C5A059;font-size:18px;font-weight:900;">🔊 સાંભળીને બુકિંગ કરો</div>' +
          '<div style="display:flex;gap:8px;">' +
            '<button type="button" id="vReplayBtn" style="background:#C5A059;color:#1A110B;border:none;padding:8px 13px;border-radius:10px;font-weight:900;font-size:13px;cursor:pointer;">🔊 ફરી સાંભળો</button>' +
            '<button type="button" id="vCloseBtn" style="background:#2B1B12;color:#C5A059;border:1px solid #5C4535;padding:8px 13px;border-radius:10px;font-weight:900;cursor:pointer;">✕</button>' +
          '</div>' +
        '</div>' +
        '<div style="padding:16px;overflow-y:auto;color:#1A110B;">' +
          '<div style="font-size:16px;font-weight:900;color:#1F130C;margin-bottom:8px;">1️⃣ શું કરાવવું છે? (ફોટો દબાવો)</div>' +
          '<div id="vSvcGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;"></div>' +
          '<div id="vStep2" style="display:none;">' +
            '<div style="font-size:16px;font-weight:900;color:#1F130C;margin-bottom:8px;">2️⃣ આજનો ખાલી સમય દબાવો</div>' +
            '<div id="vSlotGrid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px;max-height:175px;overflow-y:auto;"></div>' +
          '</div>' +
          '<div id="vStep3" style="display:none;background:#EFE7DA;padding:14px;border-radius:14px;border:2px solid #C5A059;">' +
            '<div style="font-size:16px;font-weight:900;margin-bottom:8px;">3️⃣ તમારો મોબાઈલ નંબર લખો</div>' +
            '<input id="vPhone" type="tel" inputmode="numeric" maxlength="10" placeholder="10 અંકનો મોબાઈલ નંબર" style="width:100%;box-sizing:border-box;padding:14px;font-size:21px;font-weight:900;letter-spacing:2px;border-radius:12px;border:2px solid #1F130C;margin-bottom:10px;text-align:center;" />' +
            '<input id="vName" placeholder="તમારું નામ (લખવું જરૂરી નથી)" style="width:100%;box-sizing:border-box;padding:11px;font-size:15px;border-radius:10px;border:1.5px solid #8C6D3F;margin-bottom:10px;" />' +
            '<div id="vErr" style="color:#B00020;font-size:14px;font-weight:800;margin-bottom:8px;text-align:center;"></div>' +
            '<button type="button" id="vConfirmBtn" style="width:100%;background:#10B981;color:#052E16;border:none;padding:16px;border-radius:14px;font-size:19px;font-weight:900;cursor:pointer;">✅ બુકિંગ પાક્કું કરો</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);

    var introGu = 'જેન્ટ એન્ડ કો માં તમારું સ્વાગત છે. તમારે શું કરાવવું છે, તે નીચે ફોટો દબાવીને પસંદ કરો.';
    speakGu(introGu);

    document.getElementById('vReplayBtn').onclick = function () {
      if (!selSvc) speakGu(introGu);
      else if (!selTime) {
        var gInfo = toGujaratiService(selSvc.name);
        speakGu('તમે ' + gInfo.label + ' પસંદ કર્યું છે. હવે નીચે આજનો ખાલી સમય દબાવો.');
      } else {
        speakGu('હવે તમારો 10 અંકનો મોબાઈલ નંબર લખીને નીચે લીલું બટન દબાવો.');
      }
    };
    document.getElementById('vCloseBtn').onclick = function () {
      try { window.speechSynthesis.cancel(); } catch (e) {}
      m.remove();
    };

    function renderVoiceSvcs() {
      document.getElementById('vSvcGrid').innerHTML = svcs.map(function (s) {
        var on = selSvc && String(selSvc.id) === String(s.id);
        var g = toGujaratiService(s.name);
        return '<button type="button" data-id="' + s.id + '" class="vSvcCard" style="padding:14px 8px;border-radius:14px;border:2.5px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#F7F3EB' : '#1A110B') + ';cursor:pointer;text-align:center;">' +
          '<div style="font-size:34px;line-height:1.1;margin-bottom:6px;">' + g.icon + '</div>' +
          '<div style="font-size:16px;font-weight:900;">' + g.label + '</div>' +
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
          var g = toGujaratiService(selSvc.name);
          speakGu(g.label + ', ભાવ ' + selSvc.price + ' રૂપિયા. હવે નીચે આજનો ખાલી સમય દબાવો.');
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
        var gt = toGujaratiTime(t24);
        var on = selTime === t24;
        h += '<button type="button" data-t="' + t24 + '" data-spoken="' + gt.spoken + '" class="vSlotCard" style="padding:12px 4px;border-radius:12px;border:2px solid #1F130C;background:' + (on ? '#1F130C' : '#FFF') + ';color:' + (on ? '#C5A059' : '#1A110B') + ';font-size:14px;font-weight:900;cursor:pointer;">🕒 ' + gt.disp + '</button>';
      }
      document.getElementById('vSlotGrid').innerHTML = h || '<div style="grid-column:1/-1;color:#B00020;font-weight:800;padding:10px;">આજના બધા સ્લોટ ફુલ છે.</div>';
      document.querySelectorAll('.vSlotCard').forEach(function (b) {
        b.onclick = function () {
          selTime = b.getAttribute('data-t');
          var sp = b.getAttribute('data-spoken');
          renderVoiceSlots();
          document.getElementById('vStep3').style.display = 'block';
          speakGu('સમય ' + sp + '. હવે તમારો 10 અંકનો મોબાઈલ નંબર લખીને નીચે લીલું બટન દબાવો.');
        };
      });
    }

    document.getElementById('vConfirmBtn').onclick = async function () {
      var err = document.getElementById('vErr');
      err.textContent = '';
      var ph = document.getElementById('vPhone').value.replace(/\D/g, '');
      var typedName = document.getElementById('vName').value.trim();
      var nm = typedName || ('ગ્રાહક ' + ph.slice(-4));
      if (!selSvc || !selTime) { err.textContent = 'પહેલા સેવા અને સમય પસંદ કરો.'; return; }
      if (ph.length !== 10) {
        err.textContent = '10 અંકનો સાચો મોબાઈલ નંબર લખો!';
        speakGu('મહેરબાની કરીને 10 અંકનો સાચો મોબાઈલ નંબર લખો.');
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
        btn.disabled = false; btn.textContent = '✅ બુકિંગ પાક્કું કરો';
        return;
      }

      var gSvc = toGujaratiService(selSvc.name);
      var gTm = toGujaratiTime(selTime);
      speakGu('અભિનંદન! તમારું બુકિંગ પાક્કું થઈ ગયું છે. ' + gSvc.label + ', ' + gTm.spoken + '. ટીવી પર તમારો નંબર જોઈ શકો છો.');
      m.querySelector('div').innerHTML =
        '<div style="padding:32px 20px;text-align:center;color:#1A110B;">' +
          '<div style="font-size:64px;margin-bottom:10px;">✅</div>' +
          '<h2 style="font-size:24px;font-weight:900;color:#065F46;margin:0 0 8px;">બુકિંગ પાક્કું થઈ ગયું!</h2>' +
          '<p style="font-size:18px;font-weight:800;margin:0 0 14px;">' + gSvc.label + ' • ' + gTm.disp + '</p>' +
          '<div style="background:#1F130C;color:#C5A059;padding:12px;border-radius:12px;font-size:18px;font-weight:900;margin-bottom:18px;">ટોકન ID: ' + code + '</div>' +
          '<button type="button" onclick="document.getElementById(\'voiceMod\').remove()" style="background:#1F130C;color:#C5A059;border:2px solid #C5A059;padding:14px 28px;border-radius:12px;font-size:16px;font-weight:900;cursor:pointer;">બંધ કરો</button>' +
        '</div>';
    };

    renderVoiceSvcs();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectVoiceBanner);
  } else {
    injectVoiceBanner();
  }    
    function addSlidingHeroBorders() {
    if (!document.getElementById('heroSlideStyle')) {
      var st = document.createElement('style');
      st.id = 'heroSlideStyle';
      st.textContent =
        '@property --gent-angle { syntax: "<angle>"; initial-value: 0deg; inherits: false; }' +
        '@keyframes gentBorderTrace { 0% { --gent-angle: 0deg; } 100% { --gent-angle: 360deg; } }' +
        '.gent-border-btn { position: relative !important; border: 2.5px solid transparent !important; border-radius: 10px !important; background-clip: padding-box, border-box !important; background-origin: padding-box, border-box !important; animation: gentBorderTrace 2.2s linear infinite !important; }' +
        '.gent-border-gold { color: #1A110B !important; background-image: linear-gradient(#C5A059, #C5A059), conic-gradient(from var(--gent-angle), #C5A059 0%, #C5A059 64%, #090604 80%, #090604 92%, #C5A059 100%) !important; }' +
        '.gent-border-dark { color: #F7F3EB !important; background-image: linear-gradient(#1F130C, #1F130C), conic-gradient(from var(--gent-angle), #3E2C1E 0%, #3E2C1E 45%, #C5A059 70%, #FFF3D1 84%, #090604 94%, #3E2C1E 100%) !important; box-shadow: 0 4px 16px rgba(197,160,89,0.45) !important; }' +
        '.gent-border-menu { color: #F7F3EB !important; background-image: linear-gradient(#2B1B12, #2B1B12), conic-gradient(from var(--gent-angle), #5C4535 0%, #5C4535 45%, #C5A059 70%, #FFF3D1 84%, #090604 94%, #5C4535 100%) !important; box-shadow: 0 4px 16px rgba(197,160,89,0.4) !important; }';
      document.head.appendChild(st);
    }

    function isDarkSelected(el) {
      var bg = (el.style.background || el.style.backgroundColor || '').toLowerCase();
      var compBg = '';
      try { compBg = window.getComputedStyle(el).backgroundColor; } catch (e) {}
      var txt = (el.textContent || '').trim();
      return (
        bg.indexOf('1f130c') !== -1 ||
        bg.indexOf('31, 19, 12') !== -1 ||
        compBg === 'rgb(31, 19, 12)' ||
        el.classList.contains('selected') ||
        el.classList.contains('active') ||
        txt.indexOf('✓') === 0
      );
    }

    function applyBorders() {
      document.querySelectorAll('a, button, div').forEach(function (el) {
        var txt = String(el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();

        // 1. Main buttons
        if (el.tagName === 'A' || el.tagName === 'BUTTON') {
          if (txt === 'reserve your chair' || txt.indexOf('book selected') !== -1 || txt.indexOf('confirm booking') !== -1) {
            el.classList.add('gent-border-btn', 'gent-border-gold');
            return;
          }
          if (txt === 'explore menu' || txt.indexOf('my booking') !== -1 || txt === 'find') {
            el.classList.add('gent-border-btn', 'gent-border-dark');
            return;
          }
        }

        // 2. Modal ke andar selected service/slot boxes
        var inModal = el.closest('#voiceMod, [id*="Modal"], [id*="modal"], .fixed');
        if (inModal && el.children.length <= 4 && el.offsetHeight > 28 && el.offsetHeight < 140) {
          if (el.id === 'vReplayBtn' || el.id === 'vCloseBtn' || el.id === 'vConfirmBtn' || txt === '✕' || txt === 'cancel' || txt.indexOf('service(s)') !== -1) return;
          if (isDarkSelected(el)) {
            if (txt.indexOf('✓') === 0 && (el.style.background || '').indexOf('1f130c') === -1) {
              el.classList.add('gent-border-btn', 'gent-border-menu');
            } else {
              el.classList.add('gent-border-btn', 'gent-border-dark');
            }
          } else {
            el.classList.remove('gent-border-btn', 'gent-border-dark', 'gent-border-menu');
          }
        }
      });
    }

    applyBorders();
    document.addEventListener('click', function () {
      setTimeout(applyBorders, 10);
      setTimeout(applyBorders, 90);
      setTimeout(applyBorders, 250);
    });
    setInterval(applyBorders, 350);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addSlidingHeroBorders);
  } else {
    addSlidingHeroBorders();
  }
  // 100% Working Blocked Slots Lock (Voice Modal + Main Select Dropdown Modal dono ke liye)
  var cachedBlocks = null;
  var lastBlockFetch = 0;

  function getTodayISO() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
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

  function parseSlotToMins(txt) {
    var s = String(txt || '');
    var m = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!m) return -1;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    var ap = (m[3] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    if (!ap) {
      // Gujarati slot labels: બપોરે / સાંજે 1:00 se 8:30 -> +12 hours
      if ((s.indexOf('બપોરે') !== -1 || s.indexOf('સાંજે') !== -1) && h < 12) h += 12;
    }
    return h * 60 + min;
  }

  function applyBlockToContainer(container, targetDate, rows, anchorEl) {
    if (!container || !targetDate) return;
    var dayBlocks = rows.filter(function (b) {
      var bd = normDateStr(b.date || b.block_date || b.slot_date || b.day);
      return bd === targetDate;
    });

    var oldBanner = container.querySelector('.gentBlockBanner');
    if (!dayBlocks.length) {
      if (oldBanner) oldBanner.remove();
      return;
    }

    var isFullDay = dayBlocks.some(function (b) {
      var tp = String(b.type || b.block_type || b.time || '').toLowerCase();
      return tp.indexOf('full') !== -1 || (!b.start_time && !b.start && !b.from_time);
    });

    if (isFullDay) {
      var reason = dayBlocks[0].reason || 'Off day';
      if (!oldBanner && anchorEl && anchorEl.parentNode) {
        var ban = document.createElement('div');
        ban.className = 'gentBlockBanner';
        ban.style.cssText = 'background:#FEE2E2;border:2px solid #DC2626;color:#991B1B;padding:12px;border-radius:12px;text-align:center;font-weight:900;font-size:13px;margin:10px 0;';
        ban.innerHTML = '🚫 આ તારીખે સ્ટુડિયો બંધ છે (' + reason + ') • કૃપા કરીને બીજી તારીખ પસંદ કરો';
        anchorEl.parentNode.insertBefore(ban, anchorEl);
      }

      container.querySelectorAll('button').forEach(function (btn) {
        var t = (btn.textContent || '').trim();
        if (/\d{1,2}:\d{2}/.test(t) || t.toUpperCase().indexOf('CONFIRM') !== -1 || t.indexOf('કન્ફર્મ') !== -1 || t.indexOf('બુક') !== -1) {
          if (t.indexOf('સાંભળો') === -1 && t.indexOf('સાંભળીને') === -1) {
            btn.disabled = true;
            btn.style.opacity = '0.3';
            btn.style.pointerEvents = 'none';
          }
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
          btn.style.opacity = '0.3';
          btn.style.textDecoration = 'line-through';
          btn.style.pointerEvents = 'none';
        }
      });
    }
  }

  async function enforceAllBlockedSlots() {
    var rows = await getBlockedRows();
    if (!rows.length) return;

    // 1. Voice Booking Modal (hamesha Aaj ki date check karta hai)
    var vGrid = document.getElementById('vSlotGrid');
    if (vGrid) {
      var vModal = vGrid.closest('div[id]') || vGrid.parentElement;
      applyBlockToContainer(vModal, getTodayISO(), rows, vGrid);
    }

    // 2. Main Booking Modal (jisme <select> dropdown mein 05/12/2026 likha hai)
    document.querySelectorAll('select, input[type="date"]').forEach(function (el) {
      var dStr = normDateStr(el.value);
      if (!dStr) return;
      var modal = el.closest('div[id]') || el.parentElement.parentElement;
      applyBlockToContainer(modal, dStr, rows, el.nextSibling || el);
    });
  }
  // Page par likhe Weekly Holiday (e.g. Saturday) ko bhi screen par lock karna
  setInterval(function () {
    var bodyTxt = document.body.textContent || '';
    var m = bodyTxt.match(/Weekly Holiday\s*(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)/i);
    if (!m) return;
    var holDay = m[1].toLowerCase();
    var days = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];

    function isHolidayDate(iso) {
      var p = iso.split('-');
      if (p.length !== 3) return false;
      var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
      return days[dt.getDay()] === holDay;
    }

    var fakeRow = [{ date: getTodayISO(), type: 'Full Day', reason: m[1] + ' Weekly Holiday' }];
    var vGrid = document.getElementById('vSlotGrid');
    if (vGrid && isHolidayDate(getTodayISO())) {
      applyBlockToContainer(vGrid.closest('div[id]') || vGrid.parentElement, getTodayISO(), fakeRow, vGrid);
    }

    document.querySelectorAll('select, input[type="date"]').forEach(function (el) {
      var dStr = normDateStr(el.value);
      if (dStr && isHolidayDate(dStr)) {
        applyBlockToContainer(el.closest('div[id]') || el.parentElement.parentElement, dStr, fakeRow, el.nextSibling || el);
      }
    });
  }, 500);
  
  setInterval(enforceAllBlockedSlots, 450);
