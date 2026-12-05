(function () {
  setInterval(function () {
    var dup = document.getElementById('vPhotoWrap');
    if (dup) dup.remove();

    if (window.location.pathname.indexOf('admin') === -1 || !window.supabaseClient) return;
    document.querySelectorAll('button').forEach(function (delBtn) {
      if ((delBtn.textContent || '').trim() !== 'Delete') return;
      var row = delBtn.closest('tr') || delBtn.parentElement;
      if (!row || row.querySelector('.gentSvcEditBtn')) return;
      delBtn.style.display = 'none';

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'gentSvcEditBtn';
      editBtn.textContent = '✏️ Edit';
      editBtn.style.cssText = 'background:#C5A059;color:#1A110B;border:none;padding:6px 10px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;margin-right:6px;margin-bottom:4px;';

      var newDelBtn = document.createElement('button');
      newDelBtn.type = 'button';
      newDelBtn.className = 'gentSvcDelBtn';
      newDelBtn.textContent = '🗑️ Delete';
      newDelBtn.style.cssText = 'background:#DC2626;color:#FFF;border:none;padding:6px 10px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;margin-bottom:4px;';

      delBtn.parentNode.insertBefore(editBtn, delBtn);
      delBtn.parentNode.insertBefore(newDelBtn, delBtn);

      async function findSvc() {
        var r = await window.supabaseClient.from('services').select('*');
        var rowTxt = (row.textContent || '').toLowerCase();
        return (r.data || []).find(function (s) { return rowTxt.indexOf(String(s.name || '').toLowerCase()) !== -1; }) || null;
      }

      newDelBtn.onclick = async function () {
        var svc = await findSvc();
        if (!svc || !confirm('Delete "' + svc.name + '"?')) return;
        newDelBtn.textContent = '...';
        var res = await window.supabaseClient.from('services').delete().eq('id', svc.id);
        if (res.error) { alert(res.error.message); newDelBtn.textContent = '🗑️ Delete'; }
        else row.remove();
      };

      editBtn.onclick = async function () {
        var svc = await findSvc();
        if (!svc) return;
        var nm = prompt('Service Name:', svc.name);
        if (!nm) return;
        var pr = prompt('Price (₹):', svc.price);
        if (pr === null) return;
        var upd = await window.supabaseClient.from('services').update({ name: nm.trim(), price: Number(pr) || 0 }).eq('id', svc.id);
        if (upd.error) alert(upd.error.message);
        else window.location.reload();
      };
    });
  }, 500);
})();
