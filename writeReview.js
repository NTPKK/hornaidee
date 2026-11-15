// Integration boundary; persistence and session are provided by teammates.
(async function () {
  'use strict';
  const form = document.querySelector('.review-form');
  const submit = form.querySelector('[type="submit"]');
  const feedback = document.createElement('p');
  feedback.setAttribute('role', 'status');
  form.append(feedback);
  let dorm;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    const rating = Number(data.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !String(data.body || '').trim() || !data.consent) {
      feedback.textContent = 'กรุณาเลือกดาว กรอกรายละเอียด และยืนยันประสบการณ์';
      return;
    }
    const api = globalThis.Hornaidee.integrations || {};
    if (!dorm || typeof api.checkLogin !== 'function' || typeof api.submitReview !== 'function') {
      feedback.textContent = 'ยังไม่เชื่อมระบบสมาชิกและการบันทึกรีวิว ข้อความยังไม่ถูกเผยแพร่';
      return;
    }
    submit.disabled = true;
    try {
      if (await api.checkLogin() !== true) {
        feedback.textContent = 'กรุณาเข้าสู่ระบบก่อนเขียนรีวิว';
        return;
      }
      await api.submitReview({ dormId: dorm.id, rating, title: String(data.title || '').trim(), body: data.body.trim(), experienceConfirmed: true });
      location.href = 'dormReview.html?' + new URLSearchParams({ id: dorm.id });
    } catch (_) {
      feedback.textContent = 'ส่งรีวิวไม่สำเร็จ กรุณาลองใหม่ ข้อความยังอยู่ในฟอร์ม';
    } finally { submit.disabled = false; }
  });
  submit.disabled = true;
  try {
    const app = globalThis.Hornaidee;
    const data = app.catalogConfig?.mode === 'supabase' ? await app.catalogApi.createReader(app.catalogConfig).load() : app;
    const id = new URLSearchParams(location.search).get('id');
    dorm = data.dorms.find(item => item.id === id);
    if (!dorm) throw new Error('Missing dorm');
    document.getElementById('page-title').textContent = 'เขียนรีวิว ' + dorm.name;
    document.querySelector('.dorm-summary h2').textContent = dorm.name;
    document.querySelector('.dorm-summary p').textContent = 'หอพักที่เลือก · ตรวจสอบรายละเอียดก่อนเผยแพร่';
    for (const link of document.querySelectorAll('.dormDetail a, .back-link')) link.href = 'dorm.html?' + new URLSearchParams({ id: dorm.id });
    document.querySelector('.dormDetail a').textContent = dorm.name;
    feedback.textContent = 'ระบบบันทึกรีวิวยังรอเชื่อมกับงานสมาชิกและฐานข้อมูล';
    submit.disabled = false;
  } catch (_) {
    feedback.textContent = 'โหลดข้อมูลหอไม่สำเร็จ กรุณากลับไปเลือกหอจากหน้าค้นหา';
  }
})();
