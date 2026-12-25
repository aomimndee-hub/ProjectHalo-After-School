// ใช้แสดงแจ้งเตือนบน Android เท่านั้น ไม่ได้เก็บหน้าเว็บไว้ใช้ออฟไลน์
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.length ? l[0].focus() : clients.openWindow('./')));
});
