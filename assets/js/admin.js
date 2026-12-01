document.addEventListener('DOMContentLoaded', async () => {
  const db = window.supabaseClient;
  const { formatINR, formatTime12, getISTTodayString } = window.OakUtils;

  const authScreen = document.getElementById('authScreen');
  const dashboardApp = document.getElementById('dashboardApp');

  let allAppointments = [];
  let allPayments = [];
  let allServices = [];
  let salonSettings = null;

  async function checkAuth() {
    const { data: { session } } = await db.auth.getSession();
    if (!session) {
      authScreen.style.display = 'flex';
      dashboardApp.style.display = 'none';
      return;
    }

    const { data: owner, error } = await db
      .from('owner_profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (error || !owner) {
      await db.auth.signOut();
      document.getElementById('authError').textContent = 'Access denied: Account is not registered as a salon owner.';
      authScreen.style.display = 'flex';
      dashboardApp.style.display = 'none';
      return;
    }

    document.getElementById('ownerGreeting').textContent = `Signed in as ${owner.full_name} (${owner.email})`;
    authScreen.style.display = 'none';
    dashboardApp.style.display = 'grid';
    await loadAllDashboardData();
  }

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errEl = document.getElementById('authError');
    errEl.textContent = '';

    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) {
      errEl.textContent = error.message;
      return;
    }
    await checkAuth();
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await db.auth.signOut();
    window.location.reload();
  });

  document.querySelectorAll('.sidebar-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      document.querySelectorAll('.sidebar-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      document.querySelectorAll('.admin-tab').forEach((tab) => tab.classList.remove('active'));
      document.getElementById(`tab-${target}`).classList.add('active');
      document.getElementById('pageTitle').textContent = btn.textContent;
    });
  });

  async function loadAllDashboardData() {
    const [
      { data: appts },
      { data: services },
      { data: customers },
      { data: payments },
      { data: blocked },
      { data: settings }
    ] = await Promise.all([
      db.from('appointments').select('*').order('appointment_date', { ascending: false }).order('start_time', { ascending: true }),
      db.from('services').select('*').order('sort_order', { ascending: true }),
      db.from('customers').select('*').order('total_spent', { ascending: false }),
      db.from('payments').select('*, appointments(booking_code)').order('created_at', { ascending: false }),
      db.from('blocked_slots').select('*').order('block_date', { ascending: true }),
      db.from('salon_settings').select('*').eq('id', 1).single()
    ]);

    allAppointments = appts || [];
    allServices = services || [];
    allPayments = payments || [];
    salonSettings = settings;

    renderOverview();
    renderBookingsTable();
    renderBlockedSlots(blocked || []);
    renderWeeklyCalendar();
    renderServicesAdmin();
    renderCustomersTable(customers || []);
    renderPaymentsTable();
    populateSettingsForm();
  }

  function renderOverview() {
    const today = getISTTodayString();
    const currentMonth = today.slice(0, 7);

    const todayAppts = allAppointments.filter((a) => a.appointment_date === today && a.status !== 'cancelled' && a.status !== 'rejected');
    const todayRev = allAppointments
      .filter((a) => a.appointment_date === today && ['paid', 'partial'].includes(a.payment_status))
      .reduce((sum, a) => sum + Number(a.amount_paid), 0);

    const monthRev = allAppointments
      .filter((a) => a.appointment_date.startsWith(currentMonth) && ['paid', 'partial'].includes(a.payment_status))
      .reduce((sum, a) => sum + Number(a.amount_paid), 0);

    document.getElementById('kpiTodayCount').textContent = todayAppts.length;
    document.getElementById('kpiTodayRev').textContent = formatINR(todayRev);
    document.getElementById('kpiMonthRev').textContent = formatINR(monthRev);
    document.getElementById('kpiTotalBookings').textContent = allAppointments.length;
    document.getElementById('kpiPending').textContent = allAppointments.filter((a) => a.status === 'pending').length;
    document.getElementById('kpiCompleted').textContent = allAppointments.filter((a) => a.status === 'completed').length;
    document.getElementById('kpiCancelled').textContent = allAppointments.filter((a) => ['cancelled', 'rejected'].includes(a.status)).length;

    const tbody = document.getElementById('todayScheduleBody');
    if (!todayAppts.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--text-muted);">No active appointments scheduled for today.</td></tr>';
      return;
    }

    tbody.innerHTML = todayAppts.map((a) => `
      <tr>
        <td><strong>${formatTime12(a.start_time)}</strong> - ${formatTime12(a.end_time)}</td>
        <td>${a.booking_code}</td>
        <td>${a.customer_name}<br><small>${a.customer_phone}</small></td>
        <td>${a.service_name}</td>
        <td><span class="badge badge-${a.payment_status}">${a.payment_status}</span></td>
        <td><span class="badge badge-${a.status}">${a.status}</span></td>
      </tr>
    `).join('');
  }

  function renderBookingsTable() {
    const query = document.getElementById('bookingSearch').value.toLowerCase().trim();
    const dateFilter = document.getElementById('bookingDateFilter').value;
    const statusFilter = document.getElementById('bookingStatusFilter').value;

    const filtered = allAppointments.filter((a) => {
      const matchesQuery = !query ||
        a.customer_name.toLowerCase().includes(query) ||
        a.customer_phone.includes(query) ||
        a.booking_code.toLowerCase().includes(query);
      const matchesDate = !dateFilter || a.appointment_date === dateFilter;
      const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
      return matchesQuery && matchesDate && matchesStatus;
    });

    const tbody = document.getElementById('allBookingsBody');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">No matching bookings found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((a) => `
      <tr>
        <td><strong>${a.booking_code}</strong></td>
        <td>${a.appointment_date}<br><small>${formatTime12(a.start_time)}</small></td>
        <td>${a.customer_name}<br><small>${a.customer_phone}</small></td>
        <td>${a.service_name} (${a.duration_minutes}m)</td>
        <td>${formatINR(a.service_price)} / <strong>${formatINR(a.amount_paid)}</strong><br><span class="badge badge-${a.payment_status}">${a.payment_status}</span></td>
        <td><span class="badge badge-${a.status}">${a.status}</span></td>
        <td>
          <div class="action-group">
            ${a.status === 'pending' ? `<button class="btn btn-primary btn-xs" onclick="updateApptStatus('${a.id}','confirmed')">Approve</button>` : ''}
            ${['pending', 'confirmed'].includes(a.status) ? `<button class="btn btn-gold btn-xs" onclick="updateApptStatus('${a.id}','completed')">Complete</button>` : ''}
            ${['pending', 'confirmed'].includes(a.status) ? `<button class="btn btn-outline btn-xs" onclick="rescheduleAppt('${a.id}','${a.appointment_date}','${a.start_time}',${a.duration_minutes})">Reschedule</button>` : ''}
            ${['pending', 'confirmed'].includes(a.status) ? `<button class="btn btn-outline btn-xs" onclick="updateApptStatus('${a.id}','cancelled')">Cancel</button>` : ''}
            ${a.status === 'pending' ? `<button class="btn btn-outline btn-xs" onclick="updateApptStatus('${a.id}','rejected')">Reject</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');
  }

  ['bookingSearch', 'bookingDateFilter', 'bookingStatusFilter'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderBookingsTable);
  });

  document.getElementById('clearFiltersBtn').addEventListener('click', () => {
    document.getElementById('bookingSearch').value = '';
    document.getElementById('bookingDateFilter').value = '';
    document.getElementById('bookingStatusFilter').value = 'all';
    renderBookingsTable();
  });

  window.updateApptStatus = async (id, status) => {
    const payload = { status };
    if (status === 'completed') {
      const appt = allAppointments.find((a) => a.id === id);
      if (appt && appt.payment_status !== 'paid') {
        payload.payment_status = 'paid';
        payload.amount_paid = appt.service_price;
      }
    }
    const { error } = await db.from('appointments').update(payload).eq('id', id);
    if (error) return alert(error.message);
    await loadAllDashboardData();
  };

  window.rescheduleAppt = async (id, currentDate, currentStart, durationMins) => {
    const newDate = prompt('Enter new date (YYYY-MM-DD):', currentDate);
    if (!newDate) return;
    const newStart = prompt('Enter new start time in 24h format (HH:MM):', currentStart.slice(0, 5));
    if (!newStart) return;

    const [h, m] = newStart.split(':').map(Number);
    const totalEnd = h * 60 + m + durationMins;
    const endH = String(Math.floor(totalEnd / 60)).padStart(2, '0');
    const endM = String(totalEnd % 60).padStart(2, '0');

    const { error } = await db.from('appointments').update({
      appointment_date: newDate,
      start_time: `${newStart}:00`,
      end_time: `${endH}:${endM}:00`,
      status: 'confirmed'
    }).eq('id', id);

    if (error) return alert(error.message);
    await loadAllDashboardData();
  };

  const calDateInput = document.getElementById('calendarStartDate');
  calDateInput.value = getISTTodayString();
  calDateInput.addEventListener('change', renderWeeklyCalendar);

  document.getElementById('blockFullDay').addEventListener('change', (e) => {
    document.getElementById('blockTimeInputs').style.display = e.target.checked ? 'none' : 'grid';
  });

  document.getElementById('blockSlotForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const isFullDay = document.getElementById('blockFullDay').checked;
    const { error } = await db.from('blocked_slots').insert({
      block_date: document.getElementById('blockDate').value,
      is_full_day: isFullDay,
      start_time: isFullDay ? null : `${document.getElementById('blockStart').value}:00`,
      end_time: isFullDay ? null : `${document.getElementById('blockEnd').value}:00`,
      reason: document.getElementById('blockReason').value.trim() || 'Blocked by Owner'
    });
    if (error) return alert(error.message);
    e.target.reset();
    document.getElementById('blockTimeInputs').style.display = 'grid';
    await loadAllDashboardData();
  });

  function renderBlockedSlots(blocked) {
    const tbody = document.getElementById('blockedSlotsBody');
    tbody.innerHTML = blocked.length ? blocked.map((b) => `
      <tr>
        <td>${b.block_date}</td>
        <td>${b.is_full_day ? 'Full Day' : `${formatTime12(b.start_time)} – ${formatTime12(b.end_time)}`}</td>
        <td>${b.reason || '-'}</td>
        <td><button class="btn btn-outline btn-xs" onclick="deleteBlock('${b.id}')">Remove</button></td>
      </tr>
    `).join('') : '<tr><td colspan="4">No blocked dates or slots.</td></tr>';
  }

  window.deleteBlock = async (id) => {
    await db.from('blocked_slots').delete().eq('id', id);
    await loadAllDashboardData();
  };

  function renderWeeklyCalendar() {
    const startStr = calDateInput.value || getISTTodayString();
    const grid = document.getElementById('weeklyCalendarGrid');
    const cards = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(`${startStr}T00:00:00`);
      d.setDate(d.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const dayLabel = d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
      const dayAppts = allAppointments.filter((a) => a.appointment_date === iso && !['cancelled', 'rejected'].includes(a.status));

      cards.push(`
        <div style="border:1px solid var(--border-light); border-radius:var(--radius-sm); padding:1rem; background:var(--cream-bg);">
          <strong>${dayLabel} (${iso})</strong>
          <div style="margin-top:0.6rem; font-size:0.85rem;">
            ${dayAppts.length
              ? dayAppts.map((a) => `<div style="padding:0.35rem 0; border-bottom:1px solid var(--border-light);">${formatTime12(a.start_time)} — <strong>${a.customer_name}</strong> (${a.service_name})</div>`).join('')
              : '<span style="color:var(--text-muted);">Open schedule</span>'}
          </div>
        </div>
      `);
    }
    grid.innerHTML = cards.join('');
  }

  function renderServicesAdmin() {
    const tbody = document.getElementById('servicesAdminBody');
    tbody.innerHTML = allServices.map((s) => `
      <tr>
        <td><strong>${s.name}</strong><br><small style="color:var(--text-muted);">${s.description}</small></td>
        <td><strong>${formatINR(s.price)}</strong></td>
        <td>${s.duration_minutes} mins</td>
        <td><span class="badge ${s.is_active ? 'badge-confirmed' : 'badge-cancelled'}">${s.is_active ? 'Active' : 'Inactive'}</span></td>
        <td>
          <div class="action-group">
            <button class="btn btn-outline btn-xs" onclick="editService('${s.id}')">Edit</button>
            <button class="btn btn-outline btn-xs" onclick="deleteService('${s.id}')">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  window.editService = (id) => {
    const s = allServices.find((x) => x.id === id);
    if (!s) return;
    document.getElementById('editServiceId').value = s.id;
    document.getElementById('srvName').value = s.name;
    document.getElementById('srvPrice').value = s.price;
    document.getElementById('srvDuration').value = s.duration_minutes;
    document.getElementById('srvActive').value = String(s.is_active);
    document.getElementById('srvDesc').value = s.description;
  };

  window.deleteService = async (id) => {
    if (!confirm('Delete this service? (Tip: Deactivate instead if historical bookings exist.)')) return;
    const { error } = await db.from('services').delete().eq('id', id);
    if (error) return alert(error.message);
    await loadAllDashboardData();
  };

  document.getElementById('resetServiceFormBtn').addEventListener('click', () => {
    document.getElementById('serviceForm').reset();
    document.getElementById('editServiceId').value = '';
  });

  document.getElementById('serviceForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editServiceId').value;
    const payload = {
      name: document.getElementById('srvName').value.trim(),
      price: Number(document.getElementById('srvPrice').value),
      duration_minutes: Number(document.getElementById('srvDuration').value),
      is_active: document.getElementById('srvActive').value === 'true',
      description: document.getElementById('srvDesc').value.trim()
    };

    const { error } = id
      ? await db.from('services').update(payload).eq('id', id)
      : await db.from('services').insert(payload);

    if (error) return alert(error.message);
    e.target.reset();
    document.getElementById('editServiceId').value = '';
    await loadAllDashboardData();
  });

  function renderCustomersTable(customers) {
    const tbody = document.getElementById('customersBody');
    tbody.innerHTML = customers.length ? customers.map((c) => `
      <tr>
        <td><strong>${c.full_name}</strong></td>
        <td>${c.phone}</td>
        <td>${c.total_visits}</td>
        <td><strong>${formatINR(c.total_spent)}</strong></td>
        <td>${new Date(c.created_at).toLocaleDateString('en-IN')}</td>
      </tr>
    `).join('') : '<tr><td colspan="5">No clients recorded yet.</td></tr>';
  }

  function renderPaymentsTable() {
    const tbody = document.getElementById('paymentsBody');
    tbody.innerHTML = allPayments.length ? allPayments.map((p) => `
      <tr>
        <td>${new Date(p.created_at).toLocaleDateString('en-IN')}</td>
        <td>${p.appointments?.booking_code || '-'}</td>
        <td><small>${p.razorpay_payment_id || 'Offline / Pending'}</small></td>
        <td>${p.payment_type}</td>
        <td><strong>${formatINR(p.amount)}</strong></td>
        <td><span class="badge badge-${p.status === 'captured' ? 'paid' : p.status}">${p.status}</span></td>
        <td>
          ${p.status === 'captured' ? `<button class="btn btn-outline btn-xs" onclick="markRefunded('${p.id}','${p.appointment_id}')">Mark Refunded</button>` : '-'}
        </td>
      </tr>
    `).join('') : '<tr><td colspan="7">No payment records found.</td></tr>';
  }

  window.markRefunded = async (paymentId, appointmentId) => {
    if (!confirm('Mark this payment as refunded?')) return;
    await db.from('payments').update({ status: 'refunded' }).eq('id', paymentId);
    await db.from('appointments').update({ payment_status: 'refunded' }).eq('id', appointmentId);
    await loadAllDashboardData();
  };

  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    const headers = ['Booking ID', 'Date', 'Customer', 'Phone', 'Service', 'Total Price', 'Amount Paid', 'Payment Status', 'Booking Status'];
    const rows = allAppointments.map((a) => [
      a.booking_code, a.appointment_date, `"${a.customer_name}"`, a.customer_phone,
      `"${a.service_name}"`, a.service_price, a.amount_paid, a.payment_status, a.status
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gent-co-report-${getISTTodayString()}.csv`;
    link.click();
  });

  function populateSettingsForm() {
    if (!salonSettings) return;
    document.getElementById('setOpening').value = salonSettings.opening_time.slice(0, 5);
    document.getElementById('setClosing').value = salonSettings.closing_time.slice(0, 5);
    document.getElementById('setHoliday').value = String(salonSettings.weekly_holiday_dow);
    document.getElementById('setWhatsapp').value = salonSettings.whatsapp_number;
    document.getElementById('setPayMode').value = salonSettings.payment_mode;
    document.getElementById('setAdvancePct').value = salonSettings.advance_percentage;
    document.getElementById('setAddress').value = salonSettings.salon_address;
  }

  document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await db.from('salon_settings').update({
      opening_time: `${document.getElementById('setOpening').value}:00`,
      closing_time: `${document.getElementById('setClosing').value}:00`,
      weekly_holiday_dow: Number(document.getElementById('setHoliday').value),
      whatsapp_number: document.getElementById('setWhatsapp').value.trim(),
      payment_mode: document.getElementById('setPayMode').value,
      advance_percentage: Number(document.getElementById('setAdvancePct').value),
      salon_address: document.getElementById('setAddress').value.trim()
    }).eq('id', 1);

    if (error) return alert(error.message);
    alert('Studio settings updated successfully.');
    await loadAllDashboardData();
  });

  checkAuth();
});
    
