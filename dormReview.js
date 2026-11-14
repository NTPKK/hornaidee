const mockDorm = {
  id: "abc123",
  name: "บ้านสวนเรสซิเดนซ์",
  distance_km: 0.5,
  price: 4200,
  image_url: "",
};

const API = "http://localhost:3000";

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
  $("dormname").href = `/dorms/${dorm.id}`;
  $("page-title").textContent = `รีวิว${dorm.name}`;

  $("dorm-card").innerHTML = `
    <figure class="dorm-image">
      ${dorm.image_url
        ? `<img src="${esc(dorm.image_url)}" alt="ภาพ${esc(dorm.name)}">`
        : `<figcaption>ภาพหอพัก</figcaption>`}
    </figure>
    <h2 id="dorm-card-title" class="dorm-name">${esc(dorm.name)}</h2>
    <p class="dorm-meta">หอพัก · ${dorm.distance_km} กม. จาก มจธ.</p>
    <p class="price">
      <strong>฿${dorm.price.toLocaleString()}</strong> <small>/ เดือน</small>
    </p>
    <a href="writereview.html" class="btn btn-primary">เขียนรีวิว</a>
    <a href="/dorms/${dorm.id}" class="btn btn-outline">ดูข้อมูลหอพัก</a>`;
}

function getSummary(reviews) {
  const total = reviews.length;
  const avg = total ? reviews.reduce((s, r) => s + r.rating, 0) / total : 0;
  const percent = (star) =>
    total ? Math.round((reviews.filter((r) => r.rating === star).length / total) * 100) : 0;

  $("score").innerHTML = `
    <strong>${avg.toFixed(1)}</strong>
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
      <article class="review">
        <header class="review-head">
          <div class="author-wrap">
            <span class="avatar" aria-hidden="true">${esc(r.author_name.slice(0, 2))}</span>
            <address class="author">
              <strong>${esc(r.author_name)}</strong>
              <small>ผู้เช่าพัก · ${esc(mockDorm.name)}</small>
            </address>
          </div>
          <time class="review-date" datetime="${r.created_at}">${formatDate(r.created_at)}</time>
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
    const res = await fetch(`${API}/dormreview`);
    if (!res.ok) throw new Error(`โหลดรีวิวไม่สำเร็จ (${res.status})`);
    const rows = await res.json();

    // database ใช้ชื่อ comment_text และอาจไม่มี author_name จึงแปลงให้ตรงกับที่ฟังก์ชันแสดงผลใช้
    const reviews = rows.map((r) => ({
      ...r,
      body: r.comment_text,
      author_name: r.author_name || "ผู้ใช้",
    }));

    getDormInfo(mockDorm);
    getSummary(reviews);
    getReviews(reviews, "newest");

    $("sort").addEventListener("change", (e) => getReviews(reviews, e.target.value));
  } catch (err) {
    console.error(err);
    $("page-title").textContent = "โหลดข้อมูลไม่สำเร็จ";
  }
}

init();