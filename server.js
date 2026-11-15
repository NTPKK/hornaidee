const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const web = express();
web.use(cors());
web.use(express.json());

// Legacy local API from review branch, not used by the static/Supabase pages.
// Requires separately installed express/cors/pg and DATABASE_URL to run.
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL before running the legacy review server');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool.query("SELECT NOW()")
  .then((result) => console.log("เชื่อมต่อ database สำเร็จ:", result.rows[0].now))
  .catch((err) => console.error("เชื่อมต่อ database ไม่สำเร็จ:", err.message));

// แสดงรีวิว
web.get('/dormreview', async(req,res) => {
   try{
    const result = await pool.query('SELECT * FROM review ORDER BY created_at');
    res.json(result.rows); // PostgreSQL จะเก็บข้อมูลผลลัพธ์ไว้ใน property ชื่อ .rows
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'ดึงข้อมูลไม่สำเร็จ' });
  }
});

// เขียนรีวิว
web.post('/writereview',async(req,res) => {
    const{title,rating,comment_text} = req.body
    try{
        const sql='INSERT INTO review(title,rating,comment_text) VALUES ($1,$2,$3)';
        await pool.query(sql,[title,rating,comment_text]);

        res.json({
            status:'success',
            message:'ขอบคุณสำหรับการรีวิว'
        });
    }
    catch(err){
        console.error(err);
        res.status(500).json({ status: 'error', message: 'บันทึกข้อมูลไม่สำเร็จ' });
    };
});

// แก้รีวิว
web.put('/writereview/:id',async(req,res) => {
    const {id} = req.params;
    const{title,rating,comment_text} = req.body;
    try{
        const sql='UPDATE review SET title =$1, rating =$2 , comment_text = $3 WHERE id = $4';
        await pool.query(sql,[title,rating,comment_text,id]);

        res.json({
            status:'success',
            message:'แก้ไขข้อมูลเรียบร้อยแล้ว'
        });
    }
    catch(err){
        console.error(err);
        res.status(500).json({ status: 'error', message: 'แก้ไขข้อมูลไม่สำเร็จ' });
    };
});

// ลบรีวิว
web.delete('/profile/:id', async (req, res) => {
  const { id } = req.params; // รับ ID ของแถวที่จะลบจาก URL

  try {
    const sql = 'DELETE FROM review WHERE id = $1';
    await pool.query(sql, [id]);

    res.json({ status: 'success', message: 'ลบข้อมูลเรียบร้อยแล้ว' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'ลบข้อมูลไม่สำเร็จ' });
  }
});

// ตัวอย่าง: ดึงคะแนนเฉลี่ยแยกตาม id_r เช่น /review/average/5
web.get('/review/average/:id_r', async (req, res) => {
  const { id_r } = req.params;
  try {
    const sql = 'SELECT AVG(rating) AS average_rating FROM review WHERE id_dorm = $1';
    const result = await pool.query(sql, [id_r]);
    
    let avgRating = result.rows[0].average_rating || 0;
    
    res.json({
      status: 'success',
      id_r: id_r,
      average_rating: parseFloat(avgRating).toFixed(1)
    });
  } catch (err) {
    res.status(500).json({ message: 'เกิดข้อผิดพลาด' });
  }
});

// API ดึงสถิติหน้าโปรไฟล์ (จำนวนรีวิวที่เขียน และ จำนวนหอพักที่บันทึก)
web.get('/profile/stats/:userId', async (req, res) => {
  const { userId } = req.params;

  try {
    // 1. นับจำนวนรีวิวของ user
    const reviewSql = 'SELECT COUNT(*) AS total_reviews FROM review WHERE user_id = $1';
    const reviewResult = await pool.query(reviewSql, [userId]);

    // 2. นับจำนวนหอพักที่ผู้ใช้นี้บันทึกไว้ (สมมติว่ามีตาราง saved_dorms)
    const savedSql = 'SELECT COUNT(*) AS total_saved FROM dorm WHERE user_id = $1';
    const savedResult = await pool.query(savedSql, [userId]);

    // 3. ส่งตัวเลขกลับไปให้หน้าเว็บ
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

web.listen(3000, () => {
  console.log('เปิดเซิร์ฟเวอร์แล้ว: http://localhost:3000');
});