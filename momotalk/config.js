// ใส่ค่าจาก Firebase ของคุณแทนคำว่า null แล้วแชตจะเชื่อมกับเพื่อนจริง (วิธีทำอยู่ใน README.md)
// ถ้ายังเป็น null หน้าเว็บจะทำงานในโหมดตัวอย่าง ข้อความอยู่ในเครื่องนี้เท่านั้น
// ค่าชุดนี้เปิดเผยได้ตามปกติของ Firebase สิ่งที่ป้องกันข้อมูลคือไฟล์ database.rules.json
window.MOMO_CONFIG = null;

/* ตัวอย่าง
window.MOMO_CONFIG = {
  apiKey: "AIza...",
  authDomain: "ชื่อโปรเจกต์.firebaseapp.com",
  databaseURL: "https://ชื่อโปรเจกต์-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ชื่อโปรเจกต์",
  appId: "1:123:web:abc"
};
*/
