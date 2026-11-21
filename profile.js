const PROFILE_API = "http://localhost:3000";

const $p = (id) => document.getElementById(id);
const escP = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

// ฟังก์ชันแปลงตัวเลข (1-5) เป็นรูปดาว SVG
function renderStars(rating) {
  const score = Math.max(0, Math.min(5, Number(rating) || 0));
  let starsHtml = "";

  for (let i = 1; i <= 5; i++) {
    const isActive = i <= score;
    const activeClass = isActive ? "star-icon active" : "star-icon";
    const fillColor = isActive ? "#2367D1" : "#cbd5e1";

    starsHtml += `
      <svg class="${activeClass}" viewBox="0 0 24 24" fill="${fillColor}" aria-hidden="true">
        <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
      </svg>
    `;
  }

  return `
    <div class="rating-stars" role="img" aria-label="${score} จาก 5 ดาว">
      ${starsHtml}
    </div>
  `;
}

// ฟังก์ชันแปลงวันที่เป็นรูปแบบไทย
function formatThaiDate(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  return date.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ดึงข้อมูลโปรไฟล์ผู้ใช้
async function loadUserProfile(userId) {
  try {
    const res = await fetch(`${PROFILE_API}/profile/${encodeURIComponent(userId)}`);
    if (!res.ok) throw new Error("ไม่พบข้อมูลโปรไฟล์");
    const profile = await res.json();

    const name = profile.display_name || profile.username || "ผู้ใช้งาน";
    const initials = name.slice(0, 2);
    const uniText = profile.university_name || profile.university_id || "ไม่ได้ระบุมหาวิทยาลัย";

    if ($p("profile-name")) $p("profile-name").textContent = name;
    if ($p("profile-meta")) {
      $p("profile-meta").textContent = [
        profile.username ? `@${profile.username}` : "",
        profile.status || "",
      ]
        .filter(Boolean)
        .join(" · ");
    }
    if ($p("profile-avatar-large")) $p("profile-avatar-large").textContent = initials;
    if ($p("header-avatar")) $p("header-avatar").textContent = initials;
    if ($p("header-university")) $p("header-university").textContent = uniText;
    if ($p("sidebar-university")) $p("sidebar-university").textContent = uniText;
    if ($p("stat-joined") && profile.created_at) {
      $p("stat-joined").textContent = formatThaiDate(profile.created_at);
    }
  } catch (err) {
    console.error("โหลดข้อมูลโปรไฟล์ไม่สำเร็จ:", err);
    if ($p("profile-name")) $p("profile-name").textContent = "ผู้ใช้งาน";
    if ($p("sidebar-university")) $p("sidebar-university").textContent = "-";
  }
}

// ดึงสถิติของผู้ใช้
async function loadProfileStats(userId) {
  try {
    const res = await fetch(`${PROFILE_API}/profile/stats/${encodeURIComponent(userId)}`);
    if (!res.ok) throw new Error("โหลดสถิติไม่สำเร็จ");
    const stats = await res.json();

    if ($p("stat-reviews")) $p("stat-reviews").textContent = stats.reviews ?? 0;
    if ($p("stat-saved")) $p("stat-saved").textContent = stats.savedDorms ?? 0;
  } catch (err) {
    console.error("โหลดสถิติไม่สำเร็จ:", err);
  }
}

// ดึงรีวิวทั้งหมดของ User คนนี้มาแสดงในหน้า Profile
async function loadProfileReviews(userId) {
  const container = $p("review-cards-container");
  if (!container) return;

  try {
    const response = await fetch(`${PROFILE_API}/profile-reviews/${encodeURIComponent(userId)}`);
    if (!response.ok) throw new Error("โหลดรีวิวไม่สำเร็จ");
    const reviews = await response.json();

    if (!reviews.length) {
      container.innerHTML = `<article class="review-card"><p class="review-text">ยังไม่มีประวัติการเขียนรีวิว</p></article>`;
      return;
    }

    container.innerHTML = reviews
      .map((item) => {
        const text = item.body ?? item.comment_text ?? "";
        return `
        <article class="review-card">
          ${renderStars(item.rating)}
          <h3>${escP(item.dorm_name || item.title || "ไม่ระบุชื่อหอพัก")}</h3>
          ${item.title && item.dorm_name ? `<p class="review-subtitle">${escP(item.title)}</p>` : ""}
          <p class="review-text">${escP(text)}</p>
          <span class="review-date">${formatThaiDate(item.created_at)}</span>
        </article>
      `;
      })
      .join("");
  } catch (error) {
    console.error("เกิดข้อผิดพลาด:", error);
    container.innerHTML = `<article class="review-card"><p class="review-text">ไม่สามารถโหลดข้อมูลรีวิวได้</p></article>`;
  }
}

// ดึงหอพักที่บันทึกไว้
async function loadSavedDorms(userId) {
  const listEl = $p("saved-dorms-list");
  if (!listEl) return;

  try {
    const res = await fetch(`${PROFILE_API}/profile/${encodeURIComponent(userId)}/favorites`);
    if (!res.ok) throw new Error("โหลดรายการบันทึกไม่สำเร็จ");
    const items = await res.json();

    if (!items.length) {
      listEl.innerHTML = `<p class="dorm-meta">ยังไม่มีหอพักที่บันทึกไว้</p>`;
      return;
    }

    listEl.innerHTML = items
      .map(
        (d) => `
      <div class="saved-dorm-item">
        <div class="dorm-thumb">หอพัก</div>
        <div class="dorm-meta">
          <h4>${escP(d.dorm_name || "หอพัก")}</h4>
          <p>${escP(d.type || "")}</p>
        </div>
      </div>
    `
      )
      .join("");
  } catch (_) {
    listEl.innerHTML = `<p class="dorm-meta">ยังไม่มีหอพักที่บันทึกไว้</p>`;
  }
}

function initProfile() {
  const urlParams = new URLSearchParams(window.location.search);
  const userId = urlParams.get("user_id") || urlParams.get("id") || localStorage.getItem("user_id");

  if (!userId) {
    if ($p("profile-name")) $p("profile-name").textContent = "กรุณาระบุผู้ใช้งาน";
    if ($p("review-cards-container")) {
      $p("review-cards-container").innerHTML = `<article class="review-card"><p class="review-text">ไม่พบ user_id ใน URL</p></article>`;
    }
    return;
  }

  loadUserProfile(userId);
  loadProfileStats(userId);
  loadProfileReviews(userId);
  loadSavedDorms(userId);
}

initProfile();