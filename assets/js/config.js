window.OAK_CONFIG = {
  SUPABASE_URL: 'https://aeqjkkserdrygbhmdpyf.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_7YoyWjfPmVnHu6HuNpKzNg_EGu1d8vF'
};

window.supabaseClient = window.supabase.createClient(
  window.OAK_CONFIG.SUPABASE_URL,
  window.OAK_CONFIG.SUPABASE_ANON_KEY
);

window.OakUtils = {
  formatINR(amount) {
    const val = Number(amount || 0);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(val);
  },

  formatTime12(timeStr) {
    if (!timeStr) return '';
    const [hStr, mStr] = timeStr.split(':');
    let h = parseInt(hStr, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${mStr} ${ampm}`;
  },

  timeToMinutes(timeStr) {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  },

  minutesToTime(totalMins) {
    const h = String(Math.floor(totalMins / 60)).padStart(2, '0');
    const m = String(totalMins % 60).padStart(2, '0');
    return `${h}:${m}:00`;
  },

  getISTTodayString() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  },

  getISTCurrentMinutes() {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === 'hour').value);
    const m = Number(parts.find((p) => p.type === 'minute').value);
    return h * 60 + m;
  }
};
const SUPABASE_URL = 'https://aeqjkkserdrygbhmdpyf.supabase.co';
const SUPABASE_ANON_KEY = 'यहाँ_अपनी_SUPBASE_PUBLISHABLE_या_ANON_KEY_पेस्ट_करो';

window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

window.OakUtils = {
  formatINR(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  },
  formatTime12(timeStr) {
    if (!timeStr) return '';
    const [hStr, mStr] = timeStr.split(':');
    let h = parseInt(hStr, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${mStr} ${ampm}`;
  },
  timeToMinutes(timeStr) {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  },
  minutesToTime(mins) {
    const h = String(Math.floor(mins / 60)).padStart(2, '0');
    const m = String(mins % 60).padStart(2, '0');
    return `${h}:${m}:00`;
  },
  getISTTodayString() {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  },
  getISTCurrentMinutes() {
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    return now.getHours() * 60 + now.getMinutes();
  }
};
sb_publishable_7YoyWjfPmVnHu6HuNpKzNg_EGu1d8vF
