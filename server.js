const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const web = express();
web.use(cors());
web.use(express.json());

// อย่าลืมเปลี่ยน [YOUR-DATABASE-PASSWORD] เป็นรหัสผ่านจริง (และลบวงเล็บเหลี่ยมออก)
const pool = new Pool({
    connectionString: "postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.dlcjxzoogubtjjseynsr.supabase.co:5432/postgres",
    ssl: {
        rejectUnauthorized: false
    }
});

pool.query("SELECT NOW()")
  .then((result) => console.log("เชื่อมต่อ database สำเร็จ:", result.rows[0].now))
  .catch((err) => console.error("เชื่อมต่อ database ไม่สำเร็จ:", err.message));

// ดึงข้อมูลหอพักตาม dorm_id (สำหรับหน้าเขียนรีวิวและหน้าแสดงรายละเอียดหอพัก)
web.get('/dorm/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM dorm WHERE dorm_id = $1', [id]);
    if (result.rows.length > 0) {
      res.json(result.rows[0]);
    } else {
      res.status(404).json({ message: 'ไม่พบข้อมูลหอพัก' });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'ดึงข้อมูลหอพักไม่สำเร็จ' });
  }
});

// แสดงรีวิวทั้งหมดของหอพักนั้นๆ
web.get('/dormreview/:dorm_id', async (req, res) => {
  const { dorm_id } = req.params;
  try {
    const result = await pool.query(
      'SELECT * FROM review WHERE dorm_id = $1 ORDER BY created_at DESC',
      [dorm_id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'ดึงข้อมูลไม่สำเร็จ' });
  }
});

// เขียนรีวิว
web.post('/writereview', async (req, res) => {
  const { title, rating, comment_text, dorm_id, user_id } = req.body;
  try {
    const sql = 'INSERT INTO review (title, rating, comment_text, dorm_id, user_id) VALUES ($1, $2, $3, $4, $5)';
    await pool.query(sql, [title, rating, comment_text, dorm_id, user_id]);

    res.json({
      status: 'success',
      message: 'ขอบคุณสำหรับการรีวิว'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'บันทึกข้อมูลไม่สำเร็จ' });
  }
});

// แก้รีวิว
web.put('/writereview/:id', async (req, res) => {
  const { id } = req.params;
  const { title, rating, comment_text } = req.body;
  try {
    const sql = 'UPDATE review SET title = $1, rating = $2, comment_text = $3 WHERE id = $4';
    await pool.query(sql, [title, rating, comment_text, id]);

    res.json({
      status: 'success',
      message: 'แก้ไขข้อมูลเรียบร้อยแล้ว'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'แก้ไขข้อมูลไม่สำเร็จ' });
  }
});

// ลบรีวิว
web.delete('/profile/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const sql = 'DELETE FROM review WHERE id = $1';
    await pool.query(sql, [id]);

    res.json({ status: 'success', message: 'ลบข้อมูลเรียบร้อยแล้ว' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'ลบข้อมูลไม่สำเร็จ' });
  }
});

// ดึงคะแนนเฉลี่ยแยกตาม dorm_id
web.get('/review/average/:id_r', async (req, res) => {
  const { id_r } = req.params;
  try {
    const sql = 'SELECT AVG(rating) AS average_rating FROM review WHERE dorm_id = $1';
    const result = await pool.query(sql, [id_r]);
    
    let avgRating = result.rows[0].average_rating || 0;
    
    res.json({
      status: 'success',
      id_r: id_r,
      average_rating: parseFloat(avgRating).toFixed(1)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'เกิดข้อผิดพลาด' });
  }
});

// API ดึงสถิติหน้าโปรไฟล์
web.get('/profile/stats/:userId', async (req, res) => {
  const { userId } = req.params;

  try {
    const reviewSql = 'SELECT COUNT(*) AS total_reviews FROM review WHERE user_id = $1';
    const reviewResult = await pool.query(reviewSql, [userId]);

    const savedSql = 'SELECT COUNT(*) AS total_saved FROM dorm WHERE user_id = $1';
    const savedResult = await pool.query(savedSql, [userId]);

    res.json({
      status: 'success',
      reviews: reviewResult.rows[0].total_reviews,
      savedDorms: savedResult.rows[0].total_saved
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'ดึงข้อมูลสถิติไม่สำเร็จ' });
  }
});

// ดึงรีวิวและค่า rating จากตาราง profile
web.get('/profile-reviews/:dorm_id', async (req, res) => {
  const { dorm_id } = req.params;
  try {
    const result = await pool.query(
      'SELECT * FROM profile WHERE dorm_id = $1 ORDER BY created_at DESC',
      [dorm_id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'ดึงข้อมูลรีวิวจาก profile ไม่สำเร็จ' });
  }
});

// ดึงรีวิวจากตาราง review พร้อมเชื่อมชื่อหอพัก (dorm) และ university_id (profile)
web.get('/dormreview/:dorm_id', async (req, res) => {
  const { dorm_id } = req.params;
  try {
    const sql = `
      SELECT 
        r.*, 
        p.university_id, 
        d.name AS dorm_name
      FROM review r
      LEFT JOIN profile p ON r.user_id = p.user_id
      LEFT JOIN dorm d ON r.dorm_id = d.dorm_id
      WHERE r.dorm_id = $1
      ORDER BY r.created_at DESC
    `;
    const result = await pool.query(sql, [dorm_id]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'ดึงข้อมูลรีวิวไม่สำเร็จ' });
  }
});

web.listen(3000, () => {
  console.log('เปิดเซิร์ฟเวอร์แล้ว');
}); 