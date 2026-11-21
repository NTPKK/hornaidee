const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
app.use(cors());
app.use(express.json());

// อย่าลืมเปลี่ยน [YOUR-DATABASE-PASSWORD] เป็นรหัสผ่านจริง (และลบวงเล็บเหลี่ยมออก)
const pool = new Pool({
  connectionString:
    "postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.dlcjxzoogubtjjseynsr.supabase.co:5432/postgres",
  ssl: {
    rejectUnauthorized: false,
  },
});

pool
  .query("SELECT NOW()")
  .then((result) => console.log("เชื่อมต่อ database สำเร็จ:", result.rows[0].now))
  .catch((err) => console.error("เชื่อมต่อ database ไม่สำเร็จ:", err.message));

// ดึงข้อมูลหอพักตาม id พร้อมระยะทาง ชื่อมหาวิทยาลัย และรูปภาพ
app.get("/dorm/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const dormRes = await pool.query("SELECT * FROM public.dorms WHERE id = $1", [id]);
    if (dormRes.rows.length === 0) {
      return res.status(404).json({ message: "ไม่พบข้อมูลหอพัก" });
    }

    const dorm = dormRes.rows[0];

    const duRes = await pool.query(
      `SELECT du.distance_km, du.university_id, u.name AS university_name
       FROM public.dorm_universities du
       LEFT JOIN public.universities u ON du.university_id = u.id
       WHERE du.dorm_id = $1
       ORDER BY (du.university_id = $2) DESC
       LIMIT 1`,
      [id, dorm.primary_university_id || ""]
    );

    const imgRes = await pool.query(
      `SELECT storage_path, alt_text
       FROM public.dorm_images
       WHERE dorm_id = $1
       ORDER BY sort_order ASC NULLS LAST, id ASC
       LIMIT 1`,
      [id]
    );

    const duRow = duRes.rows[0] || {};
    const imgRow = imgRes.rows[0] || {};
    const displayPrice = dorm.price_min ?? dorm.price_max ?? null;

    res.json({
      ...dorm,
      dorm_id: dorm.id,
      price: displayPrice,
      distance_km: duRow.distance_km ?? null,
      university_name: duRow.university_name ?? null,
      storage_path: imgRow.storage_path ?? null,
      alt_text: imgRow.alt_text ?? null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "ดึงข้อมูลหอพักไม่สำเร็จ" });
  }
});

// แสดงรีวิวทั้งหมดของหอพักนั้นๆ พร้อมชื่อผู้รีวิวและชื่อหอพัก
app.get("/dormreview/:dorm_id", async (req, res) => {
  const { dorm_id } = req.params;
  try {
    const sql = `
      SELECT
        r.id,
        r.user_id,
        r.dorm_id,
        r.rating,
        r.title,
        r.body,
        r.body AS comment_text,
        r.experience_confirmed,
        r.created_at,
        r.updated_at,
        COALESCE(p.display_name, p.username, 'ผู้ใช้') AS author_name,
        p.university_id,
        d.name AS dorm_name
      FROM public.reviews r
      LEFT JOIN public.profiles p ON r.user_id = p.id
      LEFT JOIN public.dorms d ON r.dorm_id = d.id
      WHERE r.dorm_id = $1
      ORDER BY r.created_at DESC
    `;
    const result = await pool.query(sql, [dorm_id]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "ดึงข้อมูลรีวิวไม่สำเร็จ" });
  }
});

// เขียนรีวิวใหม่ลงตาราง reviews
app.post("/writereview", async (req, res) => {
  const { title, rating, comment_text, body, dorm_id, user_id, experience_confirmed } =
    req.body;
  const reviewBody = body ?? comment_text;

  if (!dorm_id || !user_id || !rating || !reviewBody) {
    return res.status(400).json({
      status: "error",
      message: "กรุณากรอกคะแนน รายละเอียดรีวิว และข้อมูลผู้ใช้/หอพักให้ครบถ้วน",
    });
  }

  try {
    const sql = `
      INSERT INTO public.reviews (
        user_id,
        dorm_id,
        rating,
        title,
        body,
        experience_confirmed,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, now(), now())
      RETURNING *
    `;
    const result = await pool.query(sql, [
      user_id,
      dorm_id,
      Number(rating),
      title || null,
      reviewBody,
      Boolean(experience_confirmed),
    ]);

    res.json({
      status: "success",
      message: "ขอบคุณสำหรับการรีวิว",
      data: result.rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      status: "error",
      message: "บันทึกข้อมูลไม่สำเร็จ (ตรวจสอบว่า user_id และ dorm_id มีอยู่จริง)",
    });
  }
});

// แก้ไขรีวิว
app.put("/writereview/:id", async (req, res) => {
  const { id } = req.params;
  const { title, rating, comment_text, body } = req.body;
  const reviewBody = body ?? comment_text;

  try {
    const sql = `
      UPDATE public.reviews
      SET title = $1, rating = $2, body = $3, updated_at = now()
      WHERE id = $4
      RETURNING *
    `;
    const result = await pool.query(sql, [title, Number(rating), reviewBody, id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ status: "error", message: "ไม่พบรีวิวที่ต้องการแก้ไข" });
    }

    res.json({
      status: "success",
      message: "แก้ไขข้อมูลเรียบร้อยแล้ว",
      data: result.rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "แก้ไขข้อมูลไม่สำเร็จ" });
  }
});

// ลบรีวิว
app.delete("/profile/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query("DELETE FROM public.reviews WHERE id = $1 RETURNING id", [
      id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ status: "error", message: "ไม่พบรีวิวที่ต้องการลบ" });
    }
    res.json({ status: "success", message: "ลบข้อมูลเรียบร้อยแล้ว" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "ลบข้อมูลไม่สำเร็จ" });
  }
});

// ดึงคะแนนเฉลี่ยแยกตาม dorm_id
app.get("/review/average/:id_r", async (req, res) => {
  const { id_r } = req.params;
  try {
    const sql = "SELECT AVG(rating) AS average_rating FROM public.reviews WHERE dorm_id = $1";
    const result = await pool.query(sql, [id_r]);
    const avgRating = Number(result.rows[0].average_rating || 0);

    res.json({
      status: "success",
      id_r,
      average_rating: avgRating.toFixed(1),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "เกิดข้อผิดพลาด" });
  }
});

// ดึงข้อมูลโปรไฟล์ผู้ใช้ตาม id พร้อมชื่อมหาวิทยาลัย
app.get("/profile/:userId", async (req, res) => {
  const { userId } = req.params;
  try {
    const sql = `
      SELECT
        p.*,
        u.name AS university_name
      FROM public.profiles p
      LEFT JOIN public.universities u ON p.university_id = u.id
      WHERE p.id::text = $1
      LIMIT 1
    `;
    const result = await pool.query(sql, [userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "ไม่พบข้อมูลโปรไฟล์" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "ดึงข้อมูลโปรไฟล์ไม่สำเร็จ" });
  }
});

// ดึงรีวิวทั้งหมดของผู้ใช้คนนั้นๆ พร้อมชื่อหอพัก
app.get("/profile-reviews/:userId", async (req, res) => {
  const { userId } = req.params;
  try {
    const sql = `
      SELECT
        r.*,
        r.body AS comment_text,
        d.name AS dorm_name,
        p.university_id,
        u.name AS university_name
      FROM public.reviews r
      LEFT JOIN public.dorms d ON r.dorm_id = d.id
      LEFT JOIN public.profiles p ON r.user_id = p.id
      LEFT JOIN public.universities u ON p.university_id = u.id
      WHERE r.user_id::text = $1
      ORDER BY r.created_at DESC
    `;
    const result = await pool.query(sql, [userId]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "ดึงข้อมูลรีวิวของผู้ใช้ไม่สำเร็จ" });
  }
});

// ดึงหอพักที่บันทึกไว้ใน favorites ของผู้ใช้
app.get("/profile/:userId/favorites", async (req, res) => {
  const { userId } = req.params;
  try {
    const sql = `
      SELECT
        f.*,
        d.id AS dorm_id,
        d.name AS dorm_name,
        d.type,
        d.description,
        d.price_min,
        d.price_max
      FROM public.favorites f
      LEFT JOIN public.dorms d ON f.dorm_id = d.id
      WHERE f.user_id::text = $1
      ORDER BY f.created_at DESC NULLS LAST
    `;
    const result = await pool.query(sql, [userId]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "ดึงข้อมูลหอพักที่บันทึกไว้ไม่สำเร็จ" });
  }
});

// ดึงสถิติหน้าโปรไฟล์ (จำนวนรีวิว และจำนวนหอพักที่บันทึกไว้)
app.get("/profile/stats/:userId", async (req, res) => {
  const { userId } = req.params;
  try {
    const reviewRes = await pool.query(
      "SELECT COUNT(*)::int AS total_reviews FROM public.reviews WHERE user_id::text = $1",
      [userId]
    );
    const savedRes = await pool.query(
      "SELECT COUNT(*)::int AS total_saved FROM public.favorites WHERE user_id::text = $1",
      [userId]
    );

    res.json({
      status: "success",
      reviews: reviewRes.rows[0].total_reviews,
      savedDorms: savedRes.rows[0].total_saved,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "ดึงข้อมูลสถิติไม่สำเร็จ" });
  }
});

app.listen(3000, () => {
  console.log("เปิดเซิร์ฟเวอร์แล้ว");
});