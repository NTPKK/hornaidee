const API = "http://localhost:3000";
const form = document.querySelector(".review-form");

form.addEventListener("submit", async (e) => {
  e.preventDefault();                                          // กันเบราว์เซอร์ส่งฟอร์มแล้วโหลดหน้าใหม่เอง
  const data = Object.fromEntries(new FormData(form));        // รวมค่าทุกช่องที่มี name

  try {
    const res = await fetch(`${API}/writereview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.message);

    location.href = "dormReview.html";                         // สำเร็จ: กลับไปดูรีวิว
  } catch (err) {
    alert(err.message || "ส่งรีวิวไม่สำเร็จ");
  }
});