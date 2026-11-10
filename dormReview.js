/* ===================== ข้อมูลจำลอง ===================== */
const mockDorm = {
  id: "abc123",
  name: "บ้านสวนเรสซิเดนซ์",
  distance_km: 0.5,
  price: 4200,
  image_url: "",
};

const mockReviews = [
  {
    id: "1",
    author_name: "พิมพ์ชนก",
    rating: 5,
    title: "เดินไปเรียนสะดวกและห้องสะอาด",
    body: "หออยู่ใกล้มหาวิทยาลัย เดินทางง่าย ห้องสะอาด เจ้าของตอบไว มีเครื่องซักผ้าและที่จอดรถเพียงพอ",
    created_at: "2026-09-12T10:00:00Z",
  },
  {
    id: "2",
    author_name: "ธนกร",
    rating: 4,
    title: "ทำเลดี คุ้มกับราคา",
    body: "ใกล้ร้านอาหารและป้ายรถเมล์ ช่วงเย็นอาจมีเสียงจากถนนบ้าง แต่โดยรวมพักสบาย",
    created_at: "2026-09-04T10:00:00Z",
  },
  {
    id: "3",
    author_name: "นภัส",
    rating: 5,
    title: "สิ่งอำนวยความสะดวกครบ",
    body: "อินเทอร์เน็ตใช้งานได้ดี พื้นที่ส่วนกลางสะอาด ระบบคีย์การ์ดทำให้รู้สึกปลอดภัย",
    created_at: "2026-08-21T10:00:00Z",
  },
];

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
function renderDorm(dorm) {
  $("crumb-dorm").textContent = dorm.name;
  $("crumb-dorm").href = `/dorms/${dorm.id}`;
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

function renderSummary(reviews) {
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

function renderReviews(reviews, sort) {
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
renderDorm(mockDorm);
renderSummary(mockReviews);
renderReviews(mockReviews, "newest");

$("sort").addEventListener("change", (e) => renderReviews(mockReviews, e.target.value));