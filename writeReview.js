const API = "http://localhost:3000";
const form = document.querySelector(".review-form");

const urlParams = new URLSearchParams(window.location.search);
const dormId = urlParams.get("id") || 1;
const userId = urlParams.get("user_id") || localStorage.getItem("user_id") || 1;

// ส่งฟอร์มบันทึกรีวิวลง Database
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.dorm_id = dormId;
  data.user_id = userId;
  data.rating = Number(data.rating);

  try {
    const res = await fetch(`${API}/writereview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.message);

    location.href = `dormReview.html?id=${dormId}`;
  } catch (err) {
    alert(err.message || "ส่งรีวิวไม่สำเร็จ");
  }
});

// ดึงข้อมูลหอพักจาก Database มาแสดง
async function loadDormInfo() {
  try {
    const response = await fetch(`${API}/dorm/${dormId}`);
    if (!response.ok) throw new Error("ไม่พบข้อมูลหอพัก");
    const dorm = await response.json();

    const id = dorm.dorm_id || dormId;

    const dormLink = document.getElementById("dorm-link");
    dormLink.textContent = dorm.name;
    dormLink.href = `dormReview.html?id=${id}`;

    const summaryName = document.getElementById("summary-dorm-name");
    const summaryMeta = document.getElementById("summary-dorm-meta");
    if (summaryName) summaryName.textContent = dorm.name;
    if (summaryMeta) {
      const priceText = dorm.price ? `฿${Number(dorm.price).toLocaleString()} / เดือน` : "";
      const distText = dorm.distance_km ? `${dorm.distance_km} กม. จาก มจธ.` : "";
      summaryMeta.textContent = [distText, priceText].filter(Boolean).join(" · ");
    }

    const cancelLink = document.getElementById("cancel-link");
    if (cancelLink) cancelLink.href = `dormReview.html?id=${id}`;

  } catch (error) {
    console.error("เกิดข้อผิดพลาด:", error);
    document.getElementById("dorm-link").textContent = "ไม่พบชื่อหอพัก";
    const summaryName = document.getElementById("summary-dorm-name");
    if (summaryName) summaryName.textContent = "ไม่พบข้อมูลหอพัก";
  }
}

// ดึงชื่อมหาวิทยาลัยจากตาราง profile 
async function loadUserUniversity() {
  const uniElement = document.querySelector(".university");
  if (!uniElement) return;

  try {
    const response = await fetch(`${API}/profile/${userId}`);
    if (!response.ok) throw new Error("ไม่พบข้อมูลโปรไฟล์");
    const profile = await response.json();

    uniElement.textContent = profile.university_name || profile.university_id || "";
  } catch (error) {
    console.error("โหลดข้อมูลมหาวิทยาลัยไม่สำเร็จ:", error);
    uniElement.textContent = "";
  }
}

// เรียกทำงานทั้ง 2 ฟังก์ชันเมื่อเปิดหน้าเว็บ
loadDormInfo();
loadUserUniversity();