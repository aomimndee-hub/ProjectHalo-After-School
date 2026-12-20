# PROJECT HALO: AFTERSCHOOL Student Record

เว็บสร้างและเก็บ Character Sheet สำหรับ PROJECT HALO: AFTERSCHOOL เป็นไฟล์ static ล้วน ไม่ต้องมีเซิร์ฟเวอร์ ขึ้น GitHub Pages ได้ทันที

## ไฟล์ในโฟลเดอร์นี้

| ไฟล์ | ทำอะไร |
|---|---|
| `index.html` | หน้าเว็บ |
| `style.css` | หน้าตา (สี ฟอนต์ เลย์เอาต์) |
| `app.js` | ระบบสร้างตัวละคร คำนวณค่า ทอยลูกเต๋า เซฟ/โหลด |
| `data.js` | ข้อมูลกฎทั้งหมดจากหนังสือ (โรงเรียน Class อาวุธ ฯลฯ) **แก้ตัวเลขกฎที่นี่ที่เดียว** |
| `assets/*.png` | ตราโรงเรียน |

## ขึ้น GitHub Pages

1. เข้า github.com กด **New repository** ตั้งชื่อ เช่น `halo-sheet` เลือก **Public** แล้วกด Create
2. ในหน้า repository กด **Add file → Upload files** ลากไฟล์ทั้งหมดในโฟลเดอร์นี้ (รวมโฟลเดอร์ `assets`) ลงไป แล้วกด **Commit changes**
   - `index.html` ต้องอยู่ชั้นนอกสุดของ repository ไม่ใช่อยู่ในโฟลเดอร์ย่อย
3. ไปที่ **Settings → Pages**
4. ช่อง **Source** เลือก **Deploy from a branch** แล้วเลือก branch `main` โฟลเดอร์ `/ (root)` กด **Save**
5. รอ 1–2 นาที หน้าเดียวกันจะขึ้นลิงก์ `https://ชื่อผู้ใช้.github.io/halo-sheet/`

## ใช้โดเมนของคุณเอง

สมมติโดเมนคือ `halo.example.com` (ใช้ subdomain ง่ายที่สุด)

1. ใน **Settings → Pages** ช่อง **Custom domain** ใส่ `halo.example.com` แล้วกด Save
   GitHub จะสร้างไฟล์ชื่อ `CNAME` ใน repository ให้เอง (ข้างในมีชื่อโดเมนบรรทัดเดียว)
2. ไปที่หน้าจัดการ DNS ของที่ที่คุณซื้อโดเมน (เช่น Cloudflare, Namecheap, GoDaddy) เพิ่ม record

   | Type | Name | Value |
   |---|---|---|
   | CNAME | `halo` | `ชื่อผู้ใช้.github.io` |

3. ถ้าอยากใช้โดเมนหลักเลย (`example.com` ไม่มี subdomain) ให้เพิ่ม A record สี่ตัวแทน

   | Type | Name | Value |
   |---|---|---|
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |

   และเพิ่ม CNAME ชื่อ `www` ชี้ไป `ชื่อผู้ใช้.github.io`
4. รอ DNS อัปเดต (ปกติไม่กี่นาที บางเจ้านานถึง 24 ชั่วโมง) แล้วกลับมาติ๊ก **Enforce HTTPS** ในหน้า Pages
5. ถ้าใช้ Cloudflare แนะนำให้ตั้ง record เป็น **DNS only** (เมฆสีเทา) ก่อน จนกว่า GitHub จะออกใบรับรอง HTTPS ให้เสร็จ

> ค่า IP ด้านบนเป็นค่าที่ GitHub ประกาศไว้ ถ้าไม่แน่ใจ ดูค่าล่าสุดได้ที่ docs.github.com หัวข้อ "Managing a custom domain for your GitHub Pages site"

## อัปเดตเว็บภายหลัง

อัปโหลดไฟล์ที่แก้ทับของเดิมใน repository (Add file → Upload files) GitHub Pages จะอัปเดตเองภายในไม่กี่นาที ตัวละครที่ผู้เล่นสร้างไว้ไม่หาย เพราะเก็บอยู่ในเบราว์เซอร์ของแต่ละคน

## ข้อมูลตัวละครเก็บที่ไหน

- เก็บใน **เบราว์เซอร์ของผู้เล่นแต่ละคน** (localStorage) ไม่ได้ส่งขึ้นเซิร์ฟเวอร์ใด ๆ
- เปลี่ยนเครื่องหรือล้างข้อมูลเบราว์เซอร์แล้วตัวละครจะหาย ให้ผู้เล่นใช้เมนู **ไฟล์ → ส่งออกไฟล์ (.json)** เก็บไว้ และ **นำเข้าจากไฟล์** เพื่อเปิดในเครื่องอื่น
- รูปตัวละครถูกย่อเหลือด้านยาวไม่เกิน 900px ก่อนเก็บ เบราว์เซอร์ส่วนใหญ่เก็บได้ราว 5 MB ต่อเว็บ พอสำหรับตัวละครหลายสิบตัว

## แก้กฎ

ตัวเลขทั้งหมดอยู่ใน `data.js` เช่น
- `CLASS_BASE` Halo พื้นฐาน เพดาน Hardening อาวุธที่ใช้ได้
- `SCHOOLS` โบนัสโรงเรียน
- `WEAPONS`, `ATTACHMENTS`, `MODS` ตารางอาวุธ
- `EX_THRESHOLD` จำนวน Commendation ที่ปลดล็อก EX (ตอนนี้ 5 ซึ่งหนังสือยังระบุว่าเป็นค่าที่เสนอ)
- `PROPOSALS` รายการตัวเลขที่ยังเป็นข้อเสนอ แสดงในลิงก์ท้ายเว็บ

ส่วน `CLASSES` และ `COMMON` (ข้อความ Technique ทั้งหมด) ดึงมาจากไฟล์ `ch05_classes.md` และ `ch11_momentum.md` ของหนังสือ
