document.addEventListener('DOMContentLoaded', async () => {
  const db = window.supabaseClient;
  const { formatINR, formatTime12, timeToMinutes, minutesToTime, getISTTodayString, getISTCurrentMinutes } = window.OakUtils;

  const state = {
    settings: null,
    services: [],
    selectedService: null,
    selectedDate: null,
    selectedSlot: null,
    paymentOption: 'full'
  };

  const mobileBtn = document.getElementById('mobileMenuBtn');
  const navLinks = document.getElementById('navLinks');
  mobileBtn?.addEventListener('click', () => navLinks.classList.toggle('open'));

  async function initSiteData() {
    const [{ data: settings }, { data: services }] = await Promise.all([
      db.from('salon_settings').select('*').eq('id', 1).single(),
      db.from('services').select('*').eq('is_active', true).order('sort_order', { ascending: true })
    ]);

    state.settings = settings;
    state.services = services || [];

    if (settings) {
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const holidayName = days[settings.weekly_holiday_dow] || 'Saturday';
      const openStr = formatTime12(settings.opening_time);
      const closeStr = formatTime12(settings.closing_time);

      document.getElementById('studioAddress').textContent = settings.salon_address;
      document.getElementById('heroAddressShort').textContent = settings.salon_address.split(',').slice(0, 2).join(',');
      document.getElementById('studioPhone').textContent = `+${settings.whatsapp_number}`;
      document.getElementById('studioHours').textContent = `${openStr} – ${closeStr} (Closed ${holidayName}s)`;
      document.getElementById('studioMap').src = settings.google_maps_embed_url;

      document.getElementById('heroSettingsList').innerHTML = `
        <li><span>Hours</span><strong>${openStr} – ${closeStr}</strong></li>
        <li><span>Weekly Holiday</span><strong>${holidayName} (Closed)</strong></li>
        <li><span>Format</span><strong>Private 1-on-1 Chair</strong></li>
        <li><span>Booking Interval</span><strong>${settings.slot_interval_minutes} Mins</strong></li>
      `;
    }

    renderServices();
    setupDateInput();
  }

  function renderServices() {
    const grid = document.getElementById('servicesGrid');
    const bookingList = document.getElementById('bookingServiceList');

    if (!state.services.length) {
      grid.innerHTML = '<p style="text-align:center; grid-column:1/-1;">No services currently active.</p>';
      return;
    }

    grid.innerHTML = state.services.map((srv) => `
      <div class="service-card">
        <div>
          <div class="service-top">
            <h3 class="service-title">${srv.name}</h3>
            <span class="service-price">${Number(srv.price) > 0 ? formatINR(srv.price) : 'Consult / Set by Salon'}</span>
          </div>
          <p class="service-desc">${srv.description}</p>
        </div>
        <div class="service-footer">
          <span>Duration: <strong>${srv.duration_minutes} mins</strong></span>
          <a href="#booking" class="btn btn-outline btn-xs" data-quick-select="${srv.id}">Select</a>
        </div>
      </div>
    `).join('');

    bookingList.innerHTML = state.services.map((srv) => `
      <div class="select-box" data-service-id="${srv.id}">
        <div style="display:flex; justify-content:space-between; font-weight:700; color:var(--chocolate-dark);">
          <span>${srv.name}</span>
          <span>${formatINR(srv.price)}</span>
        </div>
        <div style="font-size:0.82rem; color:var(--text-muted); margin-top:0.35rem;">
          Duration: ${srv.duration_minutes} mins
        </div>
      </div>
    `).join('');

    grid.querySelectorAll('[data-quick-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectService(btn.getAttribute('data-quick-select'));
      });
    });

    bookingList.querySelectorAll('[data-service-id]').forEach((box) => {
      box.addEventListener('click', () => {
        selectService(box.getAttribute('data-service-id'));
      });
    });
  }

  function selectService(serviceId) {
    state.selectedService = state.services.find((s) => s.id === serviceId) || null;
    document.querySelectorAll('#bookingServiceList .select-box').forEach((el) => {
      el.classList.toggle('selected', el.getAttribute('data-service-id') === serviceId);
    });
    document.getElementById('toStep2Btn').disabled = !state.selectedService;
    if (state.selectedDate) loadAvailableSlots(state.selectedDate);
  }

  function setupDateInput() {
    const dateInput = document.getElementById('bookingDate');
    const todayStr = getISTTodayString();
    dateInput.min = todayStr;

    dateInput.addEventListener('change', async (e) => {
      const picked = e.target.value;
      const notice = document.getElementById('dateNotice');
      const slotsContainer = document.getElementById('slotsContainer');
      state.selectedSlot = null;
      document.getElementById('toStep3Btn').disabled = true;

      if (!picked) return;

      if (picked < todayStr) {
        notice.textContent = 'Past dates cannot be selected.';
        slotsContainer.innerHTML = '';
        return;
      }

      const dayOfWeek = new Date(`${picked}T00:00:00`).getDay();
      const holidayDow = state.settings ? state.settings.weekly_holiday_dow : 6;

      if (dayOfWeek === holidayDow) {
        notice.textContent = 'GENT & CO is closed on Saturdays. Please choose another day.';
        slotsContainer.innerHTML = '';
        state.selectedDate = null;
        return;
      }

      notice.textContent = '';
      state.selectedDate = picked;
      await loadAvailableSlots(picked);
    });
  }

  async function loadAvailableSlots(dateStr) {
    const slotsContainer = document.getElementById('slotsContainer');
    slotsContainer.innerHTML = '<p style="color:var(--text-muted);">Checking real-time availability...</p>';

    const { data: busyIntervals, error } = await db.rpc('get_busy_intervals', { p_date: dateStr });

    if (error) {
      slotsContainer.innerHTML = `<p style="color:var(--danger);">Error loading slots: ${error.message}</p>`;
      return;
    }

    const openMins = timeToMinutes(state.settings.opening_time);
    const closeMins = timeToMinutes(state.settings.closing_time);
    const interval = state.settings.slot_interval_minutes || 15;
    const duration = state.selectedService.duration_minutes;
    const isToday = dateStr === getISTTodayString();
    const nowMins = getISTCurrentMinutes();

    const busy = (busyIntervals || []).map((b) => ({
      start: timeToMinutes(b.start_time),
      end: timeToMinutes(b.end_time)
    }));

    const availableSlots = [];

    for (let start = openMins; start + duration <= closeMins; start += interval) {
      if (isToday && start <= nowMins + 15) continue;

      const end = start + duration;
      const hasOverlap = busy.some((b) => start < b.end && end > b.start);

      if (!hasOverlap) {
        availableSlots.push(minutesToTime(start));
      }
    }

    if (!availableSlots.length) {
      slotsContainer.innerHTML = '<p style="color:var(--danger); font-weight:500;">No available slots remaining for this service duration on the selected date.</p>';
      return;
    }

    slotsContainer.innerHTML = `
      <label style="display:block; font-size:0.85rem; font-weight:600; margin-top:1rem;">
        Available Slots (${duration} mins duration):
      </label>
      <div class="slots-grid">
        ${availableSlots.map((slot) => `
          <button type="button" class="slot-btn" data-slot="${slot}">${formatTime12(slot)}</button>
        `).join('')}
      </div>
    `;

    slotsContainer.querySelectorAll('.slot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedSlot = btn.getAttribute('data-slot');
        slotsContainer.querySelectorAll('.slot-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        document.getElementById('toStep3Btn').disabled = false;
      });
    });
  }

  function goToStep(stepNum) {
    document.querySelectorAll('.step-pane').forEach((p) => p.classList.remove('active'));
    document.getElementById(`step${stepNum}`).classList.add('active');

    document.querySelectorAll('.step-indicator').forEach((ind) => {
      const s = Number(ind.getAttribute('data-step'));
      ind.classList.toggle('active', s === stepNum);
      ind.classList.toggle('completed', s < stepNum);
    });

    if (stepNum === 3) renderStep3Summary();
  }

  document.getElementById('toStep2Btn').addEventListener('click', () => goToStep(2));
  document.getElementById('backToStep1Btn').addEventListener('click', () => goToStep(1));
  document.getElementById('toStep3Btn').addEventListener('click', () => goToStep(3));
  document.getElementById('backToStep2Btn').addEventListener('click', () => goToStep(2));

  function renderStep3Summary() {
    const srv = state.selectedService;
    const total = Number(srv.price);
    const advPct = state.settings.advance_percentage || 30;
    const advAmt = Math.round((total * advPct) / 100);
    const mode = state.settings.payment_mode;

    document.getElementById('bookingSummaryBox').innerHTML = `
      <div class="summary-row"><span>Service</span><strong>${srv.name} (${srv.duration_minutes} mins)</strong></div>
      <div class="summary-row"><span>Date</span><strong>${state.selectedDate}</strong></div>
      <div class="summary-row"><span>Time</span><strong>${formatTime12(state.selectedSlot)}</strong></div>
      <div class="summary-row total"><span>Total Amount</span><span>${formatINR(total)}</span></div>
    `;

    const options = [];
    if (total > 0 && (mode === 'both' || mode === 'full')) {
      options.push({ id: 'full', label: `Pay Full Online (${formatINR(total)})`, sub: 'Instant confirmation via Razorpay' });
    }
    if (total > 0 && (mode === 'both' || mode === 'advance')) {
      options.push({ id: 'advance', label: `Pay ${advPct}% Advance (${formatINR(advAmt)})`, sub: `Pay balance ${formatINR(total - advAmt)} at studio` });
    }
    options.push({ id: 'pay_at_salon', label: 'Pay at Salon', sub: 'Settle at studio after grooming' });

    state.paymentOption = options[0].id;
    const payGrid = document.getElementById('paymentOptionsGrid');
    payGrid.innerHTML = options.map((opt, idx) => `
      <div class="select-box ${idx === 0 ? 'selected' : ''}" data-pay-opt="${opt.id}">
        <div style="font-weight:700; font-size:0.92rem;">${opt.label}</div>
        <div style="font-size:0.78rem; color:var(--text-muted); margin-top:0.25rem;">${opt.sub}</div>
      </div>
    `).join('');

    payGrid.querySelectorAll('[data-pay-opt]').forEach((box) => {
      box.addEventListener('click', () => {
        state.paymentOption = box.getAttribute('data-pay-opt');
        payGrid.querySelectorAll('.select-box').forEach((b) => b.classList.remove('selected'));
        box.classList.add('selected');
      });
    });
  }

  document.getElementById('confirmBookingBtn').addEventListener('click', async () => {
    const name = document.getElementById('customerName').value.trim();
    const phone = document.getElementById('customerPhone').value.replace(/\s+/g, '');
    const errEl = document.getElementById('bookingErrorMsg');
    const btn = document.getElementById('confirmBookingBtn');

    errEl.textContent = '';

    if (name.length < 2) {
      errEl.textContent = 'Please enter your full name.';
      return;
    }
    if (!/^(\+91)?[6-9]\d{9}$/.test(phone)) {
      errEl.textContent = 'Please enter a valid 10-digit Indian mobile number.';
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Securing Your Slot...';

    try {
      const res = await fetch('/api/create-booking-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: state.selectedService.id,
          customer_name: name,
          customer_phone: phone,
          appointment_date: state.selectedDate,
          start_time: state.selectedSlot,
          payment_option: state.paymentOption
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not complete reservation.');

      if (!data.requires_razorpay) {
        finalizeConfirmation({
          booking: data.booking,
          customerName: name,
          customerPhone: phone,
          paymentStatus: 'Pay at Salon'
        });
        return;
      }

      const rzp = new Razorpay({
        key: data.razorpay_key_id,
        amount: data.amount_paise,
        currency: 'INR',
        name: 'GENT & CO',
        description: `${data.booking.service_name} (${data.booking.booking_code})`,
        order_id: data.order_id,
        prefill: { name, contact: phone },
        theme: { color: '#3B2316' },
        handler: async function (response) {
          btn.textContent = 'Verifying Payment...';
          const verifyRes = await fetch('/api/verify-razorpay-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              appointment_id: data.booking.appointment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            })
          });

          const verifyData = await verifyRes.json();
          if (!verifyRes.ok || !verifyData.verified) {
            errEl.textContent = verifyData.error || 'Payment verification failed.';
            btn.disabled = false;
            btn.textContent = 'Confirm Appointment';
            return;
          }

          finalizeConfirmation({
            booking: data.booking,
            customerName: name,
            customerPhone: phone,
            paymentStatus: verifyData.payment_status === 'partial'
              ? `Advance Paid (${formatINR(data.payable_amount)})`
              : `Paid Online (${formatINR(data.payable_amount)})`
          });
        },
        modal: {
          ondismiss: function () {
            errEl.textContent = 'Payment window closed. Your slot is pending payment.';
            btn.disabled = false;
            btn.textContent = 'Confirm Appointment';
          }
        }
      });

      rzp.open();
    } catch (err) {
      errEl.textContent = err.message;
      btn.disabled = false;
      btn.textContent = 'Confirm Appointment';
    }
  });

  function finalizeConfirmation({ booking, customerName, customerPhone, paymentStatus }) {
    const formattedTime = formatTime12(booking.start_time);
    const totalStr = formatINR(booking.service_price);

    document.getElementById('confirmationReceipt').innerHTML = `
      <div class="summary-row"><span>Booking ID</span><strong>${booking.booking_code}</strong></div>
      <div class="summary-row"><span>Guest Name</span><strong>${customerName}</strong></div>
      <div class="summary-row"><span>Mobile</span><strong>${customerPhone}</strong></div>
      <div class="summary-row"><span>Service</span><strong>${booking.service_name}</strong></div>
      <div class="summary-row"><span>Date &amp; Time</span><strong>${booking.appointment_date} at ${formattedTime}</strong></div>
      <div class="summary-row"><span>Total Amount</span><strong>${totalStr}</strong></div>
      <div class="summary-row total"><span>Payment Status</span><span>${paymentStatus}</span></div>
    `;

    const salonWa = (state.settings?.whatsapp_number || '919876543210').replace(/\D/g, '');
    const message = [
      `Hello *GENT & CO*, I have booked an appointment:`,
      `• *Booking ID:* ${booking.booking_code}`,
      `• *Name:* ${customerName}`,
      `• *Service:* ${booking.service_name}`,
      `• *Date:* ${booking.appointment_date}`,
      `• *Time:* ${formattedTime}`,
      `• *Amount:* ${totalStr} (${paymentStatus})`
    ].join('\n');

    document.getElementById('whatsappConfirmBtn').href = `https://wa.me/${salonWa}?text=${encodeURIComponent(message)}`;

    fetch('/api/whatsapp-webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_phone: customerPhone,
        customer_name: customerName,
        booking_code: booking.booking_code,
        service_name: booking.service_name,
        appointment_date: booking.appointment_date,
        start_time: formattedTime,
        amount: booking.service_price
      })
    }).catch(() => {});

    goToStep(4);
  }

  initSiteData();
});
  
