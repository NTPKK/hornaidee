const DORM_REVIEW_API = "http://localhost:3000";

/* ===================== Helpers ===================== */
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

const Stars = (value) => {
  const score = Math.max(0, Math.min(5, Number(value) || 0));
  return `
    <p class="stars" role="img" aria-label="${score} จาก 5 ดาว">
      <span aria-hidden="true">${"★".repeat(score)}${"☆".repeat(5 - score)}</span>
    </p>`;
};

const formatDate = (iso) => {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

/* ===================== Render ===================== */
function getDormInfo(dorm) {
  const dormId = dorm.id || dorm.dorm_id || "";
  const dormName = dorm.name || "หอพัก";
  const priceText =
    dorm.price !== undefined && dorm.price !== null
      ? `<strong>฿${Number(dorm.price).toLocaleString()}</strong> <small>/ เดือน</small>`
      : `<small>${esc(dorm.type || "หอพัก")}</small>`;

  const metaParts = [dorm.type || "หอพัก"];
  if (dorm.distance_km !== undefined && dorm.distance_km !== null) {
    metaParts.push(
      `${esc(dorm.distance_km)} กม.${dorm.university_name ? ` จาก ${esc(dorm.university_name)}` : ""}`
    );
  }

  $("dormname").textContent = dormName;
  $("dormname").href = `/dorms/${encodeURIComponent(dormId)}`;
  $("page-title").textContent = `รีวิว${dormName}`;

  $("dorm-card").innerHTML = `
    <figure class="dorm-image">
      ${
        dorm.storage_path
          ? `<img src="${esc(dorm.storage_path)}" alt="${esc(dorm.alt_text || `ภาพ${dormName}`)}">`
          : `<figcaption>${esc(dorm.alt_text || "ภาพหอพัก")}</figcaption>`
      }
    </figure>
    <h2 id="dorm-card-title" class="dorm-name">${esc(dormName)}</h2>
    <p class="dorm-meta">${metaParts.join(" · ")}</p>
    <p class="price">${priceText}</p>
    <a href="writereview.html?id=${encodeURIComponent(dormId)}" class="btn btn-primary">เขียนรีวิว</a>
    <a href="/dorms/${encodeURIComponent(dormId)}" class="btn btn-outline">ดูข้อมูลหอพัก</a>`;
}

function getSummary(reviews) {
  const total = reviews.length;
  const avg = total
    ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / total
    : 0;
  const percent = (star) =>
    total
      ? Math.round((reviews.filter((r) => Number(r.rating) === star).length / total) * 100)
      : 0;

  $("score").innerHTML = `
    <strong>${avg.toFixed(1)}</strong>
    ${Stars(Math.round(avg))}
    <small>จาก ${total} รีวิว</small>`;

  $("rating-list").innerHTML = [5, 4, 3, 2, 1]
    .map(
      (star) => `
    <div class="rating-row">
      <dt>${star} ★</dt>
      <dd>
        <progress value="${percent(star)}" max="100" aria-label="${star} ดาว"></progress>
        <span>${percent(star)}%</span>
      </dd>
    </div>`
    )
    .join("");

  $("list-title").textContent = `รีวิวทั้งหมด ${total}`;
}

function getReviews(reviews, sort, dormName) {
  const sorted = [...reviews].sort((a, b) => {
    if (sort === "highest") return (Number(b.rating) || 0) - (Number(a.rating) || 0);
    if (sort === "lowest") return (Number(a.rating) || 0) - (Number(b.rating) || 0);
    return new Date(b.created_at) - new Date(a.created_at);
  });

  if (!sorted.length) {
    $("review-list").innerHTML = `<li><p class="review-body">ยังไม่มีรีวิวสำหรับหอพักนี้</p></li>`;
    return;
  }

  $("review-list").innerHTML = sorted
    .map((r) => {
      const author = r.author_name || "ผู้ใช้";
      const targetDorm = r.dorm_name || dormName || "";
      const text = r.body ?? r.comment_text ?? "";
      return `
    <li>
      <article class="review">
        <header class="review-head">
          <div class="author-wrap">
            <span class="avatar" aria-hidden="true">${esc(author.slice(0, 2))}</span>
            <address class="author">
              <strong>${esc(author)}</strong>
              <small>${r.experience_confirmed ? "ยืนยันการเข้าพักแล้ว" : "ผู้รีวิว"}${targetDorm ? ` · ${esc(targetDorm)}` : ""}</small>
            </address>
          </div>
          <time class="review-date" datetime="${esc(r.created_at)}">${formatDate(r.created_at)}</time>
        </header>
        ${Stars(Number(r.rating) || 0)}
        <h3 class="review-title">${esc(r.title || "")}</h3>
        <p class="review-body">${esc(text)}</p>
      </article>
    </li>`;
    })
    .join("");
}

async function loadHeaderUniversity(userId) {
  const uniEl = $("header-university");
  if (!uniEl) return;
  if (!userId) {
    uniEl.textContent = "";
    return;
  }
  try {
    const res = await fetch(`${DORM_REVIEW_API}/profile/${encodeURIComponent(userId)}`);
    if (!res.ok) throw new Error("ไม่พบข้อมูลโปรไฟล์");
    const profile = await res.json();
    uniEl.textContent = profile.university_name || profile.university_id || "";
    const displayName = profile.display_name || profile.username;
    if (displayName && $("header-avatar")) {
      $("header-avatar").textContent = displayName.slice(0, 2);
    }
  } catch (_) {
    uniEl.textContent = "";
  }
}

/* ===================== Init ===================== */
async function init() {
  const params = new URLSearchParams(window.location.search);
  const dormId = params.get("id") || params.get("dorm_id");
  const userId = params.get("user_id") || localStorage.getItem("user_id");

  loadHeaderUniversity(userId);

  if (!dormId) {
    $("page-title").textContent = "กรุณาระบุรหัสหอพัก (?id=...)";
    $("list-title").textContent = "รีวิวทั้งหมด 0";
    return;
  }

  try {
    const [dormRes, reviewsRes] = await Promise.all([
      fetch(`${DORM_REVIEW_API}/dorm/${encodeURIComponent(dormId)}`),
      fetch(`${DORM_REVIEW_API}/dormreview/${encodeURIComponent(dormId)}`),
    ]);

    if (!dormRes.ok) throw new Error(`โหลดข้อมูลหอพักไม่สำเร็จ (${dormRes.status})`);
    if (!reviewsRes.ok) throw new Error(`โหลดรีวิวไม่สำเร็จ (${reviewsRes.status})`);

    const dorm = await dormRes.json();
    const rows = await reviewsRes.json();

    const reviews = rows.map((r) => ({
      ...r,
      body: r.body ?? r.comment_text ?? "",
      author_name: r.author_name || "ผู้ใช้",
    }));

    getDormInfo(dorm);
    getSummary(reviews);
    getReviews(reviews, "newest", dorm.name);

    $("sort").addEventListener("change", (e) =>
      getReviews(reviews, e.target.value, dorm.name)
    );
  } catch (err) {
    console.error(err);
    $("page-title").textContent = "โหลดข้อมูลไม่สำเร็จ";
  }
}

init();