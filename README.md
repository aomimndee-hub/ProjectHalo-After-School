# PROJECT HALO: AFTERSCHOOL Student Record

เว็บสร้างและเก็บ Character Sheet สำหรับ PROJECT HALO: AFTERSCHOOL เป็นไฟล์ static ล้วน ขึ้น GitHub Pages ได้ทันที ส่วน Campaign และ MomoTalk แชตสดใช้ Firebase (ฟรี) เป็นตัวกลางรับส่งข้อมูล

## ไฟล์ในโฟลเดอร์นี้

| ไฟล์ | ทำอะไร |
|---|---|
| `index.html` | หน้าเว็บ |
| `style.css` | หน้าตา (สี ฟอนต์ เลย์เอาต์) |
| `app.js` | ระบบสร้างตัวละคร คำนวณค่า ทอยลูกเต๋า เซฟ/โหลด |
| `data.js` | ข้อมูลกฎทั้งหมดจากหนังสือ (โรงเรียน Class อาวุธ ฯลฯ) **แก้ตัวเลขกฎที่นี่ที่เดียว** |
| `adults.js` | กฎตัวละครไร้ Halo จากเล่ม Outside the Kivotos (Background, Adult Edge, Body) **แก้ตัวเลขที่นี่** |
| `desk.css` | หน้าตาชีตแบบกองเอกสารบนโต๊ะ ใช้กับตัวละครไร้ Halo |
| `assets/*.png` | ตราโรงเรียน |
| `student.css` | หน้าตาชีตนักเรียนแบบหน้า Student ในเกม |
| `phone.css` | โทรศัพท์ แอปต่าง ๆ (สถานะ, MomoTalk, Skills ฯลฯ) |
| `campaign.js`, `campaign.css` | หน้า Campaign และระบบซิงก์ตัวละครกับ Archiver |
| `momotalk/` | หน้าแชตสด MomoTalk ตัวเชื่อม Firebase (`backend.js`) ค่าเชื่อมต่อ (`config.js`) และกฎความปลอดภัย (`database.rules.json`) |
| `assets/ui/*.png` | ไอคอนในชีตและโทรศัพท์ |
| `assets/photo/*.jpg` | รูปบนโพลารอยด์ (`k-` ฉากโรงเรียน, `s-` กลุ่มนักเรียน) เปลี่ยนรูปได้โดยใช้ชื่อไฟล์เดิม |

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

## เปิดใช้ Campaign และ MomoTalk แชตสด

ก่อนทำขั้นตอนนี้ ทั้งสองหน้าจะอยู่ในโหมดตัวอย่าง ใช้ได้ในเบราว์เซอร์เดียว เพื่อนยังไม่เห็น ทำครั้งเดียว ใช้เวลาราวสิบนาที

1. เข้า [console.firebase.google.com](https://console.firebase.google.com) ด้วยบัญชี Google แล้วกดสร้างโปรเจกต์ ใช้แผน Spark (ฟรี) ไม่ต้องใส่บัตร ไม่ต้องเปิด Google Analytics
2. เมนู **Security → Authentication → Sign-in method** เปิด **Anonymous** (ผู้เล่นจะไม่ต้องสมัครสมาชิก)
3. เมนู **Databases & Storage → Realtime Database → Create database** เลือกที่ตั้ง Singapore และเลือก **Locked mode**
4. เปิดแท็บ **Rules** ของ Realtime Database ลบของเดิมทั้งหมด วางเนื้อหาจากไฟล์ `momotalk/database.rules.json` แล้วกด **Publish** ห้ามข้ามข้อนี้ เพราะไฟล์นี้เป็นตัวกันไม่ให้ผู้เล่นอ่านแชตหรือแก้ตัวละครของคนอื่น
5. ไปที่ **Project settings** (รูปเฟือง) → Your apps → เพิ่มแอปแบบ Web `</>` จะได้ค่า `firebaseConfig`
6. เปิดไฟล์ `momotalk/config.js` แก้ `window.MOMO_CONFIG = null;` เป็นค่าที่ได้ ตามตัวอย่างในไฟล์ ต้องมีบรรทัด `databaseURL` ด้วย (คัดลอกได้จากหน้า Realtime Database)
7. อัปโหลดไฟล์ที่แก้ขึ้น GitHub แล้วเปิดเว็บ หน้า Campaign จะมีช่องสร้าง campaign ให้

ถ้าเข้าระบบไม่ได้บนโดเมนของคุณเอง ให้เพิ่มโดเมนที่ Authentication → Settings → Authorized domains

### ใช้งาน

- **Archiver**: หน้า Campaign → สร้าง campaign → คัดลอกลิงก์ชวน → ส่งให้ผู้เล่น จากนั้นกด "เปิดและแก้ไข" ที่ตัวละครตัวไหนก็ได้ หรือกด − + เพื่อปรับ Halo เร็ว ๆ
- **ผู้เล่น**: เปิดลิงก์ชวน เลือกตัวละคร แล้วกดเข้าร่วม
- **MomoTalk**: Archiver เพิ่มนักเรียน เลือกคนที่จะเป็น แล้วเลือกผู้เล่นที่จะคุยด้วย ผู้เล่นตอบจากเครื่องตัวเอง
- **ลิงก์ส่วนตัว** (Campaign → ตั้งค่า): ใช้เปิดเป็นตัวเดิมบนเครื่องอื่น Archiver ควรเก็บลิงก์นี้ไว้ ถ้าล้างข้อมูลเบราว์เซอร์โดยไม่มีลิงก์จะกลับมาคุม campaign เดิมไม่ได้

### ข้อจำกัด

- แผนฟรีต่อพร้อมกันได้ 100 เครื่อง เก็บได้ 1 GB และดาวน์โหลดได้ 10 GB ต่อเดือน ([ราคา Firebase](https://firebase.google.com/pricing))
- ไม่มีแจ้งเตือนเมื่อปิดหน้าเว็บไปแล้ว มีเฉพาะตอนหน้าเว็บยังเปิดค้างอยู่
- ค่าใน `config.js` มองเห็นได้บน GitHub ซึ่งเป็นปกติของ Firebase แต่แปลว่าคนที่เปิดเว็บคุณได้ก็สร้าง campaign ของตัวเองในโควตาของคุณได้

## อัปเดตเว็บภายหลัง

อัปโหลดไฟล์ที่แก้ทับของเดิมใน repository (Add file → Upload files) GitHub Pages จะอัปเดตเองภายในไม่กี่นาที ตัวละครที่ผู้เล่นสร้างไว้ไม่หาย เพราะเก็บอยู่ในเบราว์เซอร์ของแต่ละคน

## ข้อมูลตัวละครเก็บที่ไหน

- เก็บใน **เบราว์เซอร์ของผู้เล่นแต่ละคน** (localStorage) ตัวละครที่ไม่ได้นำเข้า campaign จะไม่ถูกส่งไปไหน
- ตัวละครที่นำเข้า campaign จะมีสำเนาใน Firebase ของคุณ เจ้าของกับ Archiver เปิดดูและแก้ได้ ยกเว้นรายชื่อและแชตส่วนตัวในโทรศัพท์ของแผ่นตัวละคร ซึ่งอยู่ในเครื่องเท่านั้น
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
