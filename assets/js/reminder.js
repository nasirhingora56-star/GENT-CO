(function () {
  function attachButtons() {
    const tbody = document.getElementById('todayList');
    if (!tbody || typeof allAppts === 'undefined') return;
    const today = typeof todayIST === 'function' ? todayIST() : '';
    const list = allAppts.filter(a => typeof getApptDate === 'function' && getApptDate(a) === today && a.status !== 'cancelled');
    const rows = tbody.querySelectorAll('tr');

    rows.forEach((tr, idx) => {
      const a = list[idx];
      if (!a) return;
      const td = tr.lastElementChild;
      if (!td) return;

      if (!td.querySelector('.wa-rem-btn')) {
        const btn = document.createElement('button');
        btn.className = 'wa-rem-btn';
        btn.textContent = 'WhatsApp 10m';
        btn.style.cssText = 'background:#25D366;color:#111;border:none;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;margin-right:6px;';
        btn.onclick = () => {
          let ph = String(a.customer_phone || a.phone || '').replace(/\D/g, '');
          if (ph.length === 10) ph = '91' + ph;
          if (ph.length < 10) return alert('Valid customer mobile number not found.');
          const cName = a.customer_name || a.name || 'Customer';
          const svc = (allServices || []).find(s => s.id === a.service_id)?.name || 'grooming session';
          const tm = typeof fmt12 === 'function' ? fmt12(a.start_time || a.appointment_time || '') : '';
          const msg = encodeURIComponent(`Namaste ${cName}! Reminder from GENT & CO: Your ${svc} appointment is coming up in 10 minutes (${tm}). See you soon!`);
          window.open(`https://wa.me/${ph}?text=${msg}`, '_blank');
        };
        td.insertBefore(btn, td.firstChild);
      }

      if (!td.querySelector('.baki-mark-btn')) {
        const bBtn = document.createElement('button');
        bBtn.className = 'baki-mark-btn';
        const isBaki = a.payment_status === 'unpaid' && (String(a.booking_code || '').startsWith('BK-') || String(a.notes || '').includes('[BAKI]'));
        bBtn.textContent = isBaki ? 'Baki ✓' : '+ Baki';
        bBtn.style.cssText = isBaki
          ? 'background:#FEE2E2;color:#991B1B;border:1px solid #991B1B;padding:5px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;'
          : 'background:#FEF3C7;color:#92400E;border:1px solid #F59E0B;padding:5px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;';
        bBtn.onclick = async () => {
          const svcName = (allServices || []).find(s => s.id === a.service_id)?.name || a.service_name || 'Grooming';
          const updateData = isBaki
            ? { payment_status: 'paid', notes: '' }
            : { payment_status: 'unpaid', notes: '[BAKI] ' + svcName };
          const { error } = await sb.from('appointments').update(updateData).eq('id', a.id);
          if (error) return alert('Error: ' + error.message);
          loadData();
        };
        td.appendChild(bBtn);
      }
    });
  }

  setInterval(attachButtons, 1500);
})();

