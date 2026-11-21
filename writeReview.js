const WRITE_REVIEW_API = "http://localhost:3000";
const form = document.querySelector(".review-form");

const urlParams = new URLSearchParams(window.location.search);
const dormId = urlParams.get("id") || urlParams.get("dorm_id");
const userId = urlParams.get("user_id") || localStorage.getItem("user_id");

// ส่งฟอร์มบันทึกรีวิวลง Database
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!dormId || !userId) {
    alert("ไม่พบข้อมูลหอพัก (id) หรือผู้ใช้งาน (user_id)");
    return;
  }

  const formData = new FormData(form);
  const data = Object.fromEntries(formData);
  data.dorm_id = dormId;
  data.user_id = userId;
  data.rating = Number(data.rating);
  data.body = data.comment_text;
  data.experience_confirmed = formData.has("experience_confirmed");

  try {
    const res = await fetch(`${WRITE_REVIEW_API}/writereview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.message);

    location.href = `dormReview.html?id=${encodeURIComponent(dormId)}`;
  } catch (err) {
    alert(err.message || "ส่งรีวิวไม่สำเร็จ");
  }
});

// ดึงข้อมูลหอพักจาก Database มาแสดง
async function loadDormInfo() {
  const dormLink = document.getElementById("dorm-link");
  const summaryName = document.getElementById("summary-dorm-name");
  const summaryMeta = document.getElementById("summary-dorm-meta");
  const cancelLink = document.getElementById("cancel-link");

  if (!dormId) {
    if (dormLink) dormLink.textContent = "ไม่พบหอพัก";
    if (summaryName) summaryName.textContent = "กรุณาระบุรหัสหอพัก (?id=...)";
    return;
  }

  try {
    const response = await fetch(`${WRITE_REVIEW_API}/dorm/${encodeURIComponent(dormId)}`);
    if (!response.ok) throw new Error("ไม่พบข้อมูลหอพัก");
    const dorm = await response.json();

    const id = dorm.id || dorm.dorm_id || dormId;

    if (dormLink) {
      dormLink.textContent = dorm.name;
      dormLink.href = `dormReview.html?id=${encodeURIComponent(id)}`;
    }

    if (summaryName) summaryName.textContent = dorm.name;
    if (summaryMeta) {
      const priceText =
        dorm.price !== undefined && dorm.price !== null
          ? `฿${Number(dorm.price).toLocaleString()} / เดือน`
          : "";
      const distText =
        dorm.distance_km !== undefined && dorm.distance_km !== null
          ? `${dorm.distance_km} กม.${dorm.university_name ? ` จาก ${dorm.university_name}` : ""}`
          : "";
      summaryMeta.textContent = [distText, priceText, dorm.type || ""]
        .filter(Boolean)
        .join(" · ");
    }

    if (cancelLink) {
      cancelLink.href = `dormReview.html?id=${encodeURIComponent(id)}`;
    }
  } catch (error) {
    console.error("เกิดข้อผิดพลาด:", error);
    if (dormLink) dormLink.textContent = "ไม่พบชื่อหอพัก";
    if (summaryName) summaryName.textContent = "ไม่พบข้อมูลหอพัก";
  }
}

// ดึงชื่อมหาวิทยาลัยจากตาราง profiles
async function loadUserUniversity() {
  const uniElement = document.querySelector(".university");
  if (!uniElement) return;

  if (!userId) {
    uniElement.textContent = "";
    return;
  }

  try {
    const response = await fetch(`${WRITE_REVIEW_API}/profile/${encodeURIComponent(userId)}`);
    if (!response.ok) throw new Error("ไม่พบข้อมูลโปรไฟล์");
    const profile = await response.json();

    uniElement.textContent = profile.university_name || profile.university_id || "";
  } catch (error) {
    console.error("โหลดข้อมูลมหาวิทยาลัยไม่สำเร็จ:", error);
    uniElement.textContent = "";
  }
}

loadDormInfo();
loadUserUniversity();