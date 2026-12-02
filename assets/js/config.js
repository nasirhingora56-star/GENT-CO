const SUPABASE_URL = 'https://aeqjkkserdrygbhmdpyf.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_7YoyWjfPmVnHu6HuNpKzNg_EGu1d8vF';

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
