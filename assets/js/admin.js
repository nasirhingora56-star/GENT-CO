document.addEventListener('DOMContentLoaded', () => {
  const sb = window.supabaseClient;
  const utils = window.OakUtils;

  const loginSection = document.getElementById('adminLoginSection');
  const dashboardWrap = document.getElementById('adminDashboardWrap');
  const loginForm = document.getElementById('adminLoginForm');
  const loginErrorMsg = document.getElementById('loginErrorMsg');
  const logoutBtn = document.getElementById('adminLogoutBtn');

  let allAppointments = [];
  let allServices = [];
  let studioSettings = null;

  // --- AUTH CHECK ---
  async function checkAdminSession() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      showLogin();
      return;
    }
    const { data: owner, error } = await sb
      .from('owner_profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (error || !owner) {
      await sb.auth.signOut();
      showLogin('Access denied: Account is not registered as a salon owner.');
      return;
    }

    document.getElementById('adminOwnerLabel').textContent = `Signed in as ${owner.full_name || 'GENT & CO Owner'} (${owner.email})`;
    loginSection.style.display = 'none';
    dashboardWrap.style.display = 'block';
    await loadAllDashboardData();
    initStudioQR();
  }

  function showLogin(msg = '') {
    dashboardWrap.style.display = 'none';
    loginSection.style.display = 'flex';
    if (msg) {
      loginErrorMsg.textContent = msg;
      loginErrorMsg.style.display = 'block';
    } else {
      loginErrorMsg.style.display = 'none';
    }
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginErrorMsg.style.display = 'none';
      const email = document.getElementById('adminEmail').value.trim();
      const password = document.getElementById('adminPassword').value;

      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) {
        showLogin(error.message);
      } else {
        await checkAdminSession();
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await sb.auth.signOut();
      showLogin();
    });
  }

  // --- TAB NAVIGATION ---
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.admin-tab').forEach((t) => (t.style.display = 'none'));
      btn.classList.add('active');
      const target = document.getElementById(`tab-${btn.dataset.tab}`);
      if (target) target.style.display = 'block';
    });
  });

  // --- LOAD ALL DATA ---
  async function loadAllDashboardData() {
    await Promise.all([
      loadSettings(),
      loadServices(),
      loadAppointments(),
      loadBlockedSlots(),
      loadCustomers(),
      loadPayments()
    ]);
  }

  // --- SETTINGS ---
  async function loadSettings() {
    const { data } = await sb.from('salon_settings').select('*').limit(1).single();
    if (!data) return;
    studioSettings = data;
    document.getElementById('settingOpenTime').value = (data.opening_time || '08:00').slice(0, 5);
    document.getElementById('settingCloseTime').value = (data.closing_time || '20:00').slice(0, 5);
    document.getElementById('settingHoliday').value = String(data.weekly_holiday ?? 6);
    document.getElementById('settingWhatsapp').value = (data.whatsapp_number || '916353088311').replace(/^\+/, '');
    document.getElementById('settingAddress').value = data.salon_address || '';
  }

  const settingsForm = document.getElementById('studioSettingsForm');
  if (settingsForm) {
    settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const cleanWa = document.getElementById('settingWhatsapp').value.trim().replace(/\D/g, '');
      const payload = {
        opening_time: document.getElementById('settingOpenTime').value + ':00',
        closing_time: document.getElementById('settingCloseTime').value + ':00',
        weekly_holiday: parseInt(document.getElementById('settingHoliday').value, 10),
        whatsapp_number: cleanWa,
        salon_address: document.getElementById('settingAddress').value.trim()
      };
      if (studioSettings && studioSettings.id) {
        const { error } = await sb.from('salon_settings').update(payload).eq('id', studioSettings.id);
        if (error) return alert(error.message);
      } else {
        const { error } = await sb.from('salon_settings').insert([payload]);
        if (error) return alert(error.message);
      }
      alert('Studio Settings saved successfully!');
      await loadSettings();
    });
  }

  // --- SERVICES ---
  async function loadServices() {
    const { data, error } = await sb.from('services').select('*').order('created_at', { ascending: true });
    if (error) return alert(error.message);
    allServices = data || [];
    const wrap = document.getElementById('servicesTableWrap');
    if (!allServices.length) {
      wrap.innerHTML = '<p class="muted-text">No services added yet.</p>';
      return;
    }
    wrap.innerHTML = `
      <table class="admin-table">
        <thead>
          <tr><th>Service</th><th>Price</th><th>Duration</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody>
          ${allServices.map((s) => `
            <tr>
              <td><strong>${s.name}</strong><br><small>${s.description || ''}</small></td>
              <td>${utils.formatINR(s.price)}</td>
              <td>${s.duration_minutes} mins</td>
              <td>${s.is_active ? 'Active' : 'Hidden'}</td>
              <td>
                <button type="button" class="btn-secondary btn-sm" onclick="editService('${s.id}')">Edit</button>
                <button type="button" class="btn-danger btn-sm" onclick="deleteService('${s.id}')">Delete</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  window.editService = (id) => {
    const s = allServices.find((x) => x.id === id);
    if (!s) return;
    document.getElementById('serviceId').value = s.id;
    document.getElementById('serviceName').value = s.name;
    document.getElementById('servicePrice').value = s.price;
    document.getElementById('serviceDuration').value = s.duration_minutes;
    document.getElementById('serviceActive').value = String(s.is_active);
    document.getElementById('serviceDesc').value = s.description || '';
  };

  window.deleteService = async (id) => {
    if (!confirm('Delete this service?')) return;
    const { error } = await sb.from('services').delete().eq('id', id);
    if (error) return alert(error.message);
    await loadServices();
  };

  const serviceForm = document.getElementById('serviceForm');
  if (serviceForm) {
    serviceForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('serviceId').value;
      const payload = {
        name: document.getElementById('serviceName').value.trim(),
        price: Number(document.getElementById('servicePrice').value),
        duration_minutes: Number(document.getElementById('serviceDuration').value),
        is_active: document.getElementById('serviceActive').value === 'true',
        description: document.getElementById('serviceDesc').value.trim()
      };
      const res = id
        ? await sb.from('services').update(payload).eq('id', id)
        : await sb.from('services').insert([payload]);
      if (res.error) return alert(res.error.message);
      serviceForm.reset();
      document.getElementById('serviceId').value = '';
      await loadServices();
    });
  }

  const clearServiceBtn = document.getElementById('clearServiceForm');
  if (clearServiceBtn) {
    clearServiceBtn.addEventListener('click', () => {
      serviceForm.reset();
      document.getElementById('serviceId').value = '';
    });
  }

  // --- APPOINTMENTS & KPIs ---
  async function loadAppointments() {
    const { data, error } = await sb
      .from('appointments')
      .select('*, services(name)')
      .order('booking_date', { ascending: false })
      .order('start_time', { ascending: true });

    if (error) return console.error(error);
    allAppointments = data || [];

    const today = utils.getISTTodayString();
    const monthPrefix = today.slice(0, 7);

    const todayAppts = allAppointments.filter((a) => a.booking_date === today && a.status !== 'cancelled');
    const todayRev = todayAppts.filter((a) => a.status === 'completed').reduce((s, a) => s + Number(a.total_amount || 0), 0);
    const monthRev = allAppointments
      .filter((a) => (a.booking_date || '').startsWith(monthPrefix) && a.status === 'completed')
      .reduce((s, a) => s + Number(a.total_amount || 0), 0);

    document.getElementById('kpiTodayCount').textContent = todayAppts.length;
    document.getElementById('kpiTodayRev').textContent = utils.formatINR(todayRev);
    document.getElementById('kpiMonthRev').textContent = utils.formatINR(monthRev);
    document.getElementById('kpiTotalCount').textContent = allAppointments.length;
    document.getElementById('kpiPendingCount').textContent = allAppointments.filter((a) => a.status === 'pending' || a.status === 'confirmed').length;
    document.getElementById('kpiCompletedCount').textContent = allAppointments.filter((a) => a.status === 'completed').length;
    document.getElementById('kpiCancelledCount').textContent = allAppointments.filter((a) => a.status === 'cancelled').length;

    renderTodaySchedule(todayAppts);
    renderBookingsTable();
  }

  function renderTodaySchedule(list) {
    const wrap = document.getElementById('todayScheduleList');
    if (!list.length) {
      wrap.innerHTML = '<p class="muted-text">No appointments scheduled for today.</p>';
      return;
    }
    wrap.innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Time</th><th>Client</th><th>Service</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>
          ${list.map((a) => `
            <tr>
              <td>${utils.formatTime12(a.start_time)}</td>
              <td><strong>${a.customer_name}</strong><br><small>${a.customer_phone}</small></td>
              <td>${a.services?.name || a.service_name || 'Service'}</td>
              <td>${utils.formatINR(a.total_amount)}</td>
              <td><span class="badge badge-${a.status}">${a.status}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  function renderBookingsTable() {
    const dateVal = document.getElementById('filterBookingDate').value;
    const statusVal = document.getElementById('filterBookingStatus').value;
    const searchVal = document.getElementById('filterBookingSearch').value.trim().toLowerCase();

    const filtered = allAppointments.filter((a) => {
      if (dateVal && a.booking_date !== dateVal) return false;
      if (statusVal !== 'all' && a.status !== statusVal) return false;
      if (searchVal) {
        const hay = `${a.booking_code || ''} ${a.customer_name || ''} ${a.customer_phone || ''}`.toLowerCase();
        if (!hay.includes(searchVal)) return false;
      }
      return true;
    });

    const wrap = document.getElementById('bookingsTableWrap');
    if (!filtered.length) {
      wrap.innerHTML = '<p class="muted-text">No matching bookings found.</p>';
      return;
    }

    wrap.innerHTML = `
      <table class="admin-table">
        <thead>
          <tr><th>Code</th><th>Date & Time</th><th>Customer</th><th>Service</th><th>Payment</th><th>Status</th><th>Action</th></tr>
        </thead>
        <tbody>
          ${filtered.map((a) => `
            <tr>
              <td><strong>${a.booking_code || '-'}</strong></td>
              <td>${a.booking_date}<br><small>${utils.formatTime12(a.start_time)}</small></td>
              <td>${a.customer_name}<br><small>${a.customer_phone}</small></td>
              <td>${a.services?.name || a.service_name || '-'}<br><strong>${utils.formatINR(a.total_amount)}</strong></td>
              <td>${a.payment_method || 'Pay at Studio'}</td>
              <td><span class="badge badge-${a.status}">${a.status}</span></td>
              <td>
                <select onchange="updateBookingStatus('${a.id}', this.value)">
                  <option value="confirmed" ${a.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
                  <option value="completed" ${a.status === 'completed' ? 'selected' : ''}>Completed (Paid)</option>
                  <option value="cancelled" ${a.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
                </select>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  window.updateBookingStatus = async (id, status) => {
    const updates = { status };
    if (status === 'completed') updates.payment_status = 'paid';
    const { error } = await sb.from('appointments').update(updates).eq('id', id);
    if (error) return alert(error.message);
    await loadAppointments();
    await loadPayments();
  };

  ['filterBookingDate', 'filterBookingStatus', 'filterBookingSearch'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', renderBookingsTable);
  });

  const resetFiltersBtn = document.getElementById('resetBookingFilters');
  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', () => {
      document.getElementById('filterBookingDate').value = '';
      document.getElementById('filterBookingStatus').value = 'all';
      document.getElementById('filterBookingSearch').value = '';
      renderBookingsTable();
    });
  }

  // --- BLOCKED SLOTS ---
  const blockTypeSelect = document.getElementById('blockType');
  if (blockTypeSelect) {
    blockTypeSelect.addEventListener('change', (e) => {
      const isFull = e.target.value === 'full';
      document.getElementById('blockStartWrap').style.display = isFull ? 'none' : 'block';
      document.getElementById('blockEndWrap').style.display = isFull ? 'none' : 'block';
    });
  }

  async function loadBlockedSlots() {
    const { data } = await sb.from('blocked_slots').select('*').order('block_date', { ascending: false });
    const wrap = document.getElementById('blockedSlotsList');
    if (!data || !data.length) {
      wrap.innerHTML = '<p class="muted-text">No blocked slots.</p>';
      return;
    }
    wrap.innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Date</th><th>Time</th><th>Reason</th><th>Action</th></tr></thead>
        <tbody>
          ${data.map((b) => `
            <tr>
              <td>${b.block_date}</td>
              <td>${b.is_full_day ? 'Full Day' : `${utils.formatTime12(b.start_time)} - ${utils.formatTime12(b.end_time)}`}</td>
              <td>${b.reason || '-'}</td>
              <td><button type="button" class="btn-danger btn-sm" onclick="removeBlock('${b.id}')">Unblock</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  window.removeBlock = async (id) => {
    await sb.from('blocked_slots').delete().eq('id', id);
    await loadBlockedSlots();
  };

  const blockForm = document.getElementById('blockSlotForm');
  if (blockForm) {
    blockForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const isFull = document.getElementById('blockType').value === 'full';
      const payload = {
        block_date: document.getElementById('blockDate').value,
        is_full_day: isFull,
        start_time: isFull ? '00:00:00' : document.getElementById('blockStartTime').value + ':00',
        end_time: isFull ? '23:59:00' : document.getElementById('blockEndTime').value + ':00',
        reason: document.getElementById('blockReason').value.trim()
      };
      const { error } = await sb.from('blocked_slots').insert([payload]);
      if (error) return alert(error.message);
      blockForm.reset();
      await loadBlockedSlots();
    });
  }

  // --- CUSTOMERS ---
  async function loadCustomers() {
    const { data } = await sb.from('customers').select('*').order('created_at', { ascending: false });
    const wrap = document.getElementById('customersTableWrap');
    if (!data || !data.length) {
      wrap.innerHTML = '<p class="muted-text">No customers recorded yet.</p>';
      return;
    }
    wrap.innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Name</th><th>Phone</th><th>Visits</th><th>Total Spend</th></tr></thead>
        <tbody>
          ${data.map((c) => `
            <tr>
              <td><strong>${c.full_name}</strong></td>
              <td>${c.phone}</td>
              <td>${c.total_visits || 1}</td>
              <td>${utils.formatINR(c.total_spent || 0)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  // --- PAYMENTS ---
  async function loadPayments() {
    const completed = allAppointments.filter((a) => a.status === 'completed');
    const wrap = document.getElementById('paymentsTableWrap');
    if (!completed.length) {
      wrap.innerHTML = '<p class="muted-text">No completed payments yet. Mark a booking as "Completed (Paid)" to record revenue.</p>';
      return;
    }
    wrap.innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Booking Code</th><th>Date</th><th>Customer</th><th>Method</th><th>Amount</th></tr></thead>
        <tbody>
          ${completed.map((p) => `
            <tr>
              <td>${p.booking_code}</td>
              <td>${p.booking_date}</td>
              <td>${p.customer_name}</td>
              <td>${p.payment_method || 'Studio'}</td>
              <td><strong>${utils.formatINR(p.total_amount)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  const exportCsvBtn = document.getElementById('exportCsvBtn');
  if (exportCsvBtn) {
    exportCsvBtn.addEventListener('click', () => {
      const rows = [['Booking Code', 'Date', 'Time', 'Customer', 'Phone', 'Amount', 'Status']];
      allAppointments.forEach((a) => {
        rows.push([a.booking_code, a.booking_date, a.start_time, a.customer_name, a.customer_phone, a.total_amount, a.status]);
      });
      const csv = rows.map((r) => r.map((v) => `"${v || ''}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GENT-CO-Report-${utils.getISTTodayString()}.csv`;
      a.click();
    });
  }

  // --- STUDIO QR CODE GENERATOR & STANDEE DOWNLOAD ---
  function initStudioQR() {
    const qrContainer = document.getElementById('studioQrBox');
    const qrUrlLabel = document.getElementById('studioQrUrl');
    const downloadBtn = document.getElementById('downloadQrBtn');
    const liveSiteUrl = window.location.origin + '/';

    if (qrContainer && typeof QRCode !== 'undefined') {
      qrContainer.innerHTML = '';
      new QRCode(qrContainer, {
        text: liveSiteUrl,
        width: 210,
        height: 210,
        colorDark: '#2B1B12',
        colorLight: '#FFFFFF',
        correctLevel: QRCode.CorrectLevel.H
      });
      if (qrUrlLabel) qrUrlLabel.textContent = liveSiteUrl;
    }

    if (downloadBtn) {
      downloadBtn.onclick = () => {
        const qrCanvas = qrContainer ? qrContainer.querySelector('canvas') : null;
        if (!qrCanvas) return alert('QR Code abhi load ho raha hai, 2 second baad try karein.');

        const poster = document.createElement('canvas');
        poster.width = 600;
        poster.height = 820;
        const ctx = poster.getContext('2d');

        // Background (Warm Cream)
        ctx.fillStyle = '#F7F3EB';
        ctx.fillRect(0, 0, poster.width, poster.height);

        // Gold Border
        ctx.strokeStyle = '#C5A059';
        ctx.lineWidth = 8;
        ctx.strokeRect(24, 24, poster.width - 48, poster.height 
