// Integration boundary; persistence and session are provided by teammates.
(async function () {
  'use strict';
  const app = globalThis.Hornaidee;
  const form = document.querySelector('.review-form');
  const submit = form.querySelector('[type="submit"]');
  const feedback = document.getElementById('review-status');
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
    const api = app.integrations;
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
  if (app.catalogConfig?.mode !== 'supabase') {
    feedback.textContent = 'ตัวอย่างนี้ไม่รองรับการเผยแพร่รีวิว';
    return;
  }
  try {
    const params = new URLSearchParams(location.search);
    const id = params.get('id') || params.get('dorm_id');
    dorm = await app.catalogApi.createReader(app.catalogConfig).getReviewDorm(id, { includeSummary: true });
  } catch (_) {
    feedback.textContent = 'โหลดข้อมูลหอพักไม่สำเร็จ กรุณาโหลดหน้าอีกครั้ง';
    return;
  }
  if (!dorm) {
    feedback.textContent = 'ไม่พบหอพักนี้ กรุณากลับไปเลือกหอจากหน้าค้นหา';
    return;
  }
  document.getElementById('page-title').textContent = 'เขียนรีวิว ' + dorm.name;
  for (const link of document.querySelectorAll('.dormDetail a, .back-link')) link.href = 'dorm.html?' + new URLSearchParams({ id: dorm.id });
  document.querySelector('.dormDetail a').textContent = dorm.name;
  feedback.textContent = 'กำลังตรวจสอบการเข้าสู่ระบบ…';
  try {
    const auth = await app.waitForAuth();
    if (!await auth.requireAuth()) return;
    if (typeof app.integrations?.checkLogin !== 'function' || typeof app.integrations.submitReview !== 'function') {
      feedback.textContent = 'ระบบเผยแพร่รีวิวยังไม่พร้อม กรุณาโหลดหน้าอีกครั้ง';
      return;
    }
    document.querySelector('.dorm-summary h2').textContent = dorm.name;
    const lodging = dorm.catalog_status === 'mapped' ? 'อาคารพักอาศัยจากแผนที่' : dorm.type === 'condo' ? 'คอนโด' : 'หอพัก';
    const distances = (dorm.dorm_universities || []).filter(link => link.university?.short_name && Number.isFinite(link.distance_km));
    const nearest = distances.sort((a, b) => a.distance_km - b.distance_km)[0];
    const distance = nearest ? nearest.distance_km.toLocaleString('th-TH', { maximumFractionDigits: 2 }) + ' กม. จาก ' + nearest.university.short_name : '';
    const price = dorm.price_min ?? dorm.price_max;
    const rent = Number.isFinite(price) ? (dorm.price_min == null ? 'สูงสุด ' : 'เริ่ม ') + '฿' + price.toLocaleString('th-TH') + ' / เดือน' : 'ยังไม่มีข้อมูลราคา';
    document.querySelector('.dorm-summary p').textContent = [lodging, distance, rent].filter(Boolean).join(' · ');
    document.querySelector('.dorm-summary').hidden = false;
    feedback.textContent = '';
    form.append(feedback);
    form.hidden = false;
    submit.disabled = false;
  } catch (_) {
    feedback.textContent = 'ตรวจสอบการเข้าสู่ระบบไม่สำเร็จ กรุณาโหลดหน้าอีกครั้ง';
  }
})();
