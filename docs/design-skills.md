# Design skills ของโปรเจกต์

ติดตั้งแบบ project-local วันที่ 16 พฤศจิกายน 2026 ใน `.agents/skills/` ด้วย skill-installer โดยคัดลอกทั้งโฟลเดอร์ skill และไฟล์ประกอบ ไม่ได้รัน scripts ของ skill หรือเพิ่ม dependencies ให้เว็บไซต์

| Skill | ใช้เมื่อ | ต้นทาง |
| --- | --- | --- |
| `landing-page-design` | สร้าง/ปรับ UI, typography, spacing, copy และโครงหน้า | [elayadesign/ai-design-skills](https://github.com/elayadesign/ai-design-skills/tree/main/skills/landing-page-design) |
| `figma-designer` | จัด variables, styles, auto layout และ components ใน Figma ร่วมกับ official Figma skills | [elayadesign/ai-design-skills](https://github.com/elayadesign/ai-design-skills/tree/main/skills/figma-designer) |
| `unslop` | ตรวจและเกลาหน้าจอให้มีทิศทางการออกแบบสอดคล้องกับผลิตภัณฑ์ | [heydamir/unslop](https://github.com/heydamir/unslop/tree/main/skills/unslop) |

ใช้ชื่อ skill ในคำสั่งได้ เช่น `$unslop ช่วยตรวจหน้า Home` หรือ `$landing-page-design ปรับส่วนค้นหา` โดยอ่าน CONTEXT.md, requirements และ design-reference ตาม AGENTS.md ก่อนลงมือ งาน Figma ยังต้องโหลด official skills ตามข้อกำหนดเครื่องมือ

ไฟล์ SKILL.md และไฟล์ประกอบคงเนื้อหาต้นทาง ณ วันที่ติดตั้ง ไม่ได้ดัดแปลง กติกาเฉพาะโปรเจกต์อยู่ใน AGENTS.md: คงฟ้า–เหลืองและ stack เดิม ไม่ใช้ค่าหรือแนวทางเริ่มต้นของ skill ทับข้อกำหนดที่ผู้ใช้ยืนยันแล้ว การติดตั้งครั้งนี้ไม่ใช่คำสั่ง redesign และยังไม่ commit/push

## เครดิตและ License

- AI Design Skills โดย [elayadesign](https://github.com/elayadesign/ai-design-skills) ใช้ MIT License เก็บ LICENSE ไว้ในแต่ละโฟลเดอร์ skill แล้ว
- Unslop สร้างโดย **Damir Sokolovsky ([@heydamir](https://x.com/heydamir))** จาก [heydamir/unslop](https://github.com/heydamir/unslop) ใช้ [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) เก็บเครดิตเดิมและ LICENSE ไว้ในโฟลเดอร์ skill แล้ว

ไม่มีการอัปเดตอัตโนมัติ หากต้องการรุ่นใหม่ให้ตรวจ upstream และ diff ก่อนแทนที่ไฟล์ เพื่อรักษาการปรับเฉพาะโปรเจกต์
