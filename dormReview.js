// Integration with the shared catalog; keep the original rendering functions.
let mockDorm;

/* ===================== Helpers ===================== */
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const Stars = (value) => `
  <p class="stars" role="img" aria-label="${value} จาก 5 ดาว">
    <span aria-hidden="true">${"★".repeat(value)}${"☆".repeat(5 - value)}</span>
  </p>`;

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/* ===================== Render ===================== */
function getDormInfo(dorm) {
  $("dormname").textContent = dorm.name;
  $("dormname").href = `dorm.html?id=${encodeURIComponent(dorm.id)}`;
  $("page-title").textContent = `รีวิว${dorm.name}`;

  $("dorm-card").innerHTML = `
    <figure class="dorm-image">
      ${dorm.image_url
        ? `<img src="${esc(dorm.image_url)}" alt="ภาพ${esc(dorm.name)}">`
        : `<figcaption>ภาพหอพัก</figcaption>`}
    </figure>
    <h2 id="dorm-card-title" class="dorm-name">${esc(dorm.name)}</h2>
    <p class="dorm-meta">${dorm.type === 'condo' ? 'คอนโด' : 'หอพัก'}</p>
    <p class="price">
      <strong>฿${dorm.price.toLocaleString()}</strong> <small>/ เดือน</small>
    </p>
    <a href="writereview.html?id=${encodeURIComponent(dorm.id)}" class="btn btn-primary">เขียนรีวิว</a>
    <a href="dorm.html?id=${encodeURIComponent(dorm.id)}" class="btn btn-outline">ดูข้อมูลหอพัก</a>`;
}

function getSummary(reviews) {
  const total = reviews.length;
  const avg = total ? reviews.reduce((s, r) => s + r.rating, 0) / total : 0;
  const percent = (star) =>
    total ? Math.round((reviews.filter((r) => r.rating === star).length / total) * 100) : 0;

  $("score").innerHTML = `
    <strong>${total ? avg.toFixed(1) : '–'}</strong>
    ${Stars(Math.round(avg))}
    <small>จาก ${total} รีวิว</small>`;

  $("rating-list").innerHTML = [5, 4, 3, 2, 1].map((star) => `
    <div class="rating-row">
      <dt>${star} ★</dt>
      <dd>
        <progress value="${percent(star)}" max="100" aria-label="${star} ดาว"></progress>
        <span>${percent(star)}%</span>
      </dd>
    </div>`).join("");

  $("list-title").textContent = `รีวิวทั้งหมด ${total}`;
}

function getReviews(reviews, sort) {
  const sorted = [...reviews].sort((a, b) => {
    if (sort === "highest") return b.rating - a.rating;
    if (sort === "lowest") return a.rating - b.rating;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  $("review-list").innerHTML = sorted.map((r) => `
    <li>
      <article class="review" data-reveal="up">
        <header class="review-head">
          <div class="author-wrap">
            <span class="avatar" aria-hidden="true">${esc(r.author_name.slice(0, 2))}</span>
            <address class="author">
              <strong>${esc(r.author_name)}</strong>
              <small>ผู้เช่าพัก · ${esc(mockDorm.name)}</small>
            </address>
          </div>
          <time class="review-date" datetime="${esc(r.created_at)}">${formatDate(r.created_at)}</time>
        </header>
        ${Stars(r.rating)}
        <h3 class="review-title">${esc(r.title)}</h3>
        <p class="review-body">${esc(r.body)}</p>
      </article>
    </li>`).join("");
}
/* ===================== Init ===================== */
async function init() {
  try {
    const app = globalThis.Hornaidee;
    const live = app.catalogConfig?.mode === 'supabase';
    const data = live ? await app.catalogApi.createReader(app.catalogConfig).load() : app;
    const id = new URLSearchParams(location.search).get('id');
    if (!id) {
      $('page-title').textContent = 'เลือกหอพักเพื่อดูรีวิว';
      $('review-description').textContent = 'ค้นหาหอที่สนใจ แล้วเปิดอ่านคะแนนและประสบการณ์ของหอนั้น';
      $('summary-section').hidden = true;
      $('sort').disabled = true;
      $('review-list').innerHTML = '<li class="review-empty"><p>เริ่มจากหอที่คุณสนใจ</p><a class="btn btn-primary" href="search.html">ค้นหาหอพัก</a></li>';
      return;
    }
    const dorm = data.dorms.find(d => d.id === id);
    if (!dorm) throw new Error('ไม่พบหอพักนี้');
    mockDorm = { ...dorm, price: dorm.min, image_url: '' };
    getDormInfo(mockDorm);
    if (live) {
      $('page-title').textContent = 'รีวิว ' + dorm.name;
      $('list-title').textContent = 'ยังไม่เชื่อมข้อมูลรีวิวจากฐานข้อมูล';
      $('score').textContent = '–';
      return;
    }
    const reviews = dorm.reviews.map(r => ({ rating: r.rating, title: '', body: r.text, author_name: r.author, created_at: r.date + 'T12:00:00' }));
    getDormInfo(mockDorm);
    getSummary(reviews);
    getReviews(reviews, "newest");
    $('page-title').textContent += ' · ตัวอย่าง';
    $('review-description').textContent = 'รีวิวสาธิตจากข้อมูลตัวอย่าง ไม่ใช่ข้อมูลผู้พักจริง';

    $("sort").addEventListener("change", (e) => getReviews(reviews, e.target.value));
  } catch (err) {
    console.error(err);
    $("page-title").textContent = "โหลดข้อมูลไม่สำเร็จ หรือไม่พบหอพัก";
    $('summary-section').hidden = true;
    $('sort').disabled = true;
    $("review-list").innerHTML = '<li><a href="search.html">กลับไปค้นหาหอพัก</a></li>';
  }
}

init();
