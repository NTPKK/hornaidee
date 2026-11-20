const API = "http://localhost:3000";

// ฟังก์ชันแปลงตัวเลข smallint (1-5) เป็นรูปดาว SVG
function renderStars(rating) {
  const score = Math.max(1, Math.min(5, Number(rating) || 0));
  let starsHtml = "";

  for (let i = 1; i <= 5; i++) {
    const isActive = i <= score;
    const activeClass = isActive ? "star-icon active" : "star-icon";
    const fillColor = isActive ? "#334155" : "#cbd5e1";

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

// ดึงรีวิวทั้งหมดของ User คนนี้มาแสดงในหน้า Profile
async function loadProfileReviews() {
  const urlParams = new URLSearchParams(window.location.search);
  const userId = urlParams.get("user_id") || urlParams.get("id") || 1; // รับ user_id จาก URL (ค่าเริ่มต้นคือ 1)
  const container = document.getElementById("review-text");

  try {
    const response = await fetch(`${API}/profile-reviews/${userId}`);
    const reviews = await response.json();

    if (!reviews.length) {
      container.innerHTML = "<p>ยังไม่มีประวัติการเขียนรีวิว</p>";
      return;
    }

    container.innerHTML = reviews
      .map(
        (item) => `
        <article class="review-card">
          ${renderStars(item.rating)}
          
          <!-- จุดที่ 1: ชื่อหอพักจากตาราง dorm (เชื่อมผ่าน review.dorm_id) -->
          <h3>${item.dorm_name || item.title || "ไม่ระบุชื่อหอพัก"}</h3>
          
          <!-- จุดที่ 2: university_id จากตาราง profile -->
          <span class="review-university">${item.university_id || ""}</span>
          
          <p class="review-text">${item.comment_text || ""}</p>
          <span class="review-date">${formatThaiDate(item.created_at)}</span>
        </article>
      `
      )
      .join("");
  } catch (error) {
    console.error("เกิดข้อผิดพลาด:", error);
    container.innerHTML = "<p>ไม่สามารถโหลดข้อมูลรีวิวได้</p>";
  }
}

loadProfileReviews();