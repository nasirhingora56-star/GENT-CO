(function () {
  var uploadedPhotoData = '';

  function getServiceKeys(name) {
    var n = String(name || '').toLowerCase();
    if (n.indexOf('colour') !== -1 || n.indexOf('color') !== -1 || n.indexOf('કલર') !== -1) return ['colour', 'color'];
    if (n.indexOf('hair') !== -1 || n.indexOf('હેરકટ') !== -1) return ['haircut', 'hair'];
    if (n.indexOf('beard') !== -1 || n.indexOf('trim') !== -1 || n.indexOf('દાઢી') !== -1) return ['beard', 'trim'];
    if (n.indexOf('facial') !== -1 || n.indexOf('clean') !== -1 || n.indexOf('ફેશિયલ') !== -1) return ['facial', 'face'];
    return ['haircut'];
  }

  function compressImage(file, cb) {
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas');
        var sc = Math.min(1, 340 / img.width);
        c.width = Math.round(img.width * sc);
        c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.65));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  setInterval(function () {
    var step3 = document.getElementById('vStep3');
    var vName = document.getElementById('vName');
    if (step3 && vName && !document.getElementById('vPhotoWrap')) {
      var wrap = document.createElement('div');
      wrap.id = 'vPhotoWrap';
      wrap.style.cssText = 'margin-bottom:10px;text-align:center;';
      wrap.innerHTML =
        '<label for="vPhotoInp" style="display:block;background:#FFF;border:2px dashed #8C6D3F;border-radius:12px;padding:10px;cursor:pointer;font-size:14px;font-weight:900;color:#1F130C;">📸 હેરસ્ટાઇલનો ફોટો મોકલો (Optional)</label>' +
        '<input id="vPhotoInp" type="file" accept="image/*" style="display:none;" />' +
        '<div id="vPhotoPrev" style="margin-top:8px;display:none;"></div>';
      vName.parentNode.insertBefore(wrap, vName.nextSibling);

      document.getElementById('vPhotoInp').onchange = function (ev) {
        var f = ev.target.files && ev.target.files[0];
        if (!f) return;
        var prev = document.getElementById('vPhotoPrev');
        prev.style.display = 'block';
        prev.innerHTML = '<span style="font-size:12px;font-weight:800;">⏳ ફોટો તૈયાર થઈ રહ્યો છે...</span>';
        compressImage(f, function (b64) {
          uploadedPhotoData = b64;
          prev.innerHTML = '<img src="' + b64 + '" style="width:90px;height:90px;object-fit:cover;border-radius:10px;border:2px solid #10B981;" /><div style="font-size:12px;font-weight:800;color:#065F46;">✅ ફોટો જોડાઈ ગયો!</div>';
        });
      };
    }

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
          
