// สองภาษา ไทย / English
// แปลข้อความบนหน้าจอขณะแสดงผล (แทนเฉพาะวลีที่ตรงทั้งคำ จึงไม่ไปแตะชื่อผู้เล่น/ชื่อสนาม)
const EN = {
  // ---- ทั่วไป ----
  'กำลังโหลด...': 'Loading...', 'ตกลง': 'OK', 'ยกเลิก': 'Cancel', 'ปิด': 'Close', 'ยืนยัน': 'Confirm', 'ลองใหม่': 'Try again', 'เปิด': 'Open', 'เพิ่ม': 'Add', 'เข้า': 'Go',
  'เกิดข้อผิดพลาด': 'Something went wrong', 'เชื่อมต่อไม่ได้': "Can't connect", 'ออนไลน์': 'Online', 'ออฟไลน์': 'Offline', 'กำลังส่ง': 'Sending', 'รอส่ง': 'pending',
  'โหมดทดสอบ': 'Test mode', 'เวอร์ชัน': 'Version', 'แอปออฟไลน์ตัวเดิม': 'Old offline app', 'ใช้แอปออฟไลน์ตัวเดิม': 'Use the old offline app',
  'บาท': 'THB', 'หลา': 'yd', 'เมตร': 'm', 'ม.': 'm', 'คน': 'players', 'ครั้ง': 'times', 'หลุม': 'holes', 'ชิ้น': 'items', 'รายการ': 'items',
  // ---- หน้าแรก ----
  '🏌️ สร้างก๊วนใหม่': '🏌️ Create a group', '🔑 เข้าร่วมก๊วน': '🔑 Join a group', 'เข้าร่วมก๊วน': 'Join a group', '📷 สแกน QR': '📷 Scan QR', '📷 สแกน QR ก๊วน': '📷 Scan group QR',
  'รหัสก๊วน': 'Group code', '🕘 ก๊วนล่าสุดของฉัน': '🕘 My recent groups', 'ลบรายการทั้งหมด': 'Clear list', '📚 ประวัติ & Handicap Index': '📚 History & Handicap Index',
  '▶️ วิดีโอแนะนำการใช้งาน': '▶️ How-to video', 'รหัสก๊วนมี 6 ตัว': 'Group code has 6 characters', 'เจอก๊วน': 'Found group',
  'เปิดกล้องไม่ได้ · กดอนุญาตให้ใช้กล้อง หรือพิมพ์รหัสก๊วนแทน': "Can't open the camera · allow camera access, or type the group code",
  'ลบรายการก๊วนทั้งหมดในเครื่องนี้': 'Remove all groups from this phone', 'ออกจากรายการ': 'from the list', 'ลบก๊วน': 'Remove group',
  'รายการ ลบออกจากเครื่องนี้เลยไหม': 'items · remove from this phone anyway', 'ยังมีข้อมูลรอส่ง': 'Still has unsent data:',
  // ---- ตั้งค่าฐานข้อมูล / ข้อผิดพลาด ----
  '⚙️ ยังไม่ได้เชื่อมฐานข้อมูล': '⚙️ Database not connected', 'ลองโหมดทดสอบ (ข้อมูลอยู่ในเครื่องนี้เท่านั้น)': 'Try test mode (data stays on this phone)',
  'แอปออนไลน์ต้องใช้ Firebase (ฟรี) เป็นที่เก็บคะแนนกลาง เจ้าของแอปต้องใส่ค่าใน': 'The online app needs Firebase (free) to store scores. The app owner must fill in',
  'ระบบยังตั้งค่าไม่เสร็จ: ต้องเปิด Anonymous ใน Firebase Authentication ก่อน (คนสร้างแอป)': 'Setup incomplete: enable Anonymous in Firebase Authentication (app owner)',
  'ยังเชื่อมต่ออินเทอร์เน็ตไม่ได้ · เปิดแอปครั้งแรกต้องมีเน็ต': 'No internet yet · the first launch needs internet',
  '📶 ยังเชื่อมต่อไม่ได้': '📶 Not connected yet', 'เข้าก๊วนครั้งแรกต้องใช้อินเทอร์เน็ต หลังจากนั้นเปิดได้แม้สัญญาณหาย': 'Joining needs internet the first time; after that it works without signal',
  'ไม่พบก๊วน': 'Group not found', 'รหัสอาจผิด หรือก๊วนถูกลบไปแล้ว': 'Wrong code, or the group was deleted', 'กลับหน้าแรก': 'Back to home', '🏠 กลับหน้าแรก': '🏠 Home',
  'คุณไม่ได้อยู่ในก๊วนนี้แล้ว': "You're no longer in this group", 'มีเวอร์ชันใหม่ · ปิดแล้วเปิดแอปใหม่เพื่ออัปเดต': 'New version available · reopen the app to update',
  'ยังอยู่ในก๊วน · กลับหน้าแรกได้ที่แท็บ 👥 ก๊วน': 'Still in the group · go home from the 👥 Group tab',
  // ---- สร้างก๊วน ----
  'สนาม': 'Course', 'ชื่อสนาม': 'Course name', 'วันที่': 'Date', 'จำนวนหลุม': 'Holes', '9 หลุม': '9 holes', '18 หลุม': '18 holes',
  'ชื่อของคุณ': 'Your name', 'ชื่อ': 'Name', 'แต้มต่อของคุณ': 'Your handicap', 'ไม่ต่อเว้นว่าง': 'blank = none', 'PIN ก๊วน 4 หลัก': 'Group PIN (4 digits)', 'PIN ก๊วน': 'Group PIN',
  '💰 กินตัง: สุ่ม 3 อันดับทุกหลุม': '💰 Money game: 3 random ranks per hole', 'สุ่มครั้งที่ 1': 'Draw 1', 'ครั้งที่ 2': 'Draw 2', 'ครั้งที่ 3': 'Draw 3',
  'จัดอันดับด้วย': 'Rank by', 'จัดอันดับเงินด้วย': 'Rank money by', 'Net (หักแต้มต่อ)': 'Net (minus handicap)', 'อันดับที่สุ่มได้มีคนเสมอกัน': 'Tie at a drawn rank', 'อันดับที่สุ่มได้มีคนเสมอ': 'Tie at a drawn rank',
  'เสียทุกคน': 'All pay', 'ตัดด้วยพัตต์': 'Fewer putts wins', 'สุ่ม 1 คน': 'Random one', '✅ สร้างก๊วน': '✅ Create group',
  '🔎 ค้นหาสนาม & ดาวน์โหลดแผนที่': '🔎 Find course & download map', 'ใส่ชื่อของคุณ': 'Enter your name', 'ตั้ง PIN ตัวเลข 4 หลัก': 'Set a 4-digit PIN', 'สร้างไม่สำเร็จ': 'Could not create',
  'เช่น Blue': 'e.g. Blue', 'เช่น 72.3': 'e.g. 72.3', 'เช่น 128': 'e.g. 128',
  // ---- ค้นหาสนาม / แผนที่สนาม ----
  '🔎 ค้นหาสนามกอล์ฟ': '🔎 Find a golf course', 'ค้นหา': 'Search', 'กำลังค้นหา...': 'Searching...', 'ค้นหาไม่ได้ ต้องมีอินเทอร์เน็ต': 'Search needs internet',
  'ไม่พบ ลองพิมพ์ชื่อภาษาอังกฤษหรือไทยแบบอื่น': 'Not found · try another English or Thai spelling', '⬇️ กำลังดาวน์โหลดแผนที่สนาม...': '⬇️ Downloading course map...',
  'ดาวน์โหลดไม่สำเร็จ': 'Download failed', 'ต้องมีอินเทอร์เน็ต ลองใหม่อีกครั้ง': 'Needs internet · please try again', 'เชื่อมต่อเซิร์ฟเวอร์แผนที่ไม่ได้': "Can't reach the map server",
  'ไม่พบข้อมูลสนาม': 'No course data', 'ไม่พบข้อมูลสนามนี้ใน OpenStreetMap': 'This course is not in OpenStreetMap',
  'ตั้งค่าหลุมเองได้ที่แท็บ 🗺️ แผนที่ → ⚙️ → 🛠 ตั้งค่าหลุมเอง': 'Set holes yourself: 🗺️ Map tab → ⚙️ → 🛠 Set up holes',
  '✅ Par ครบ 18 หลุม': '✅ Par for all 18 holes', '⚠️ ยังไม่มี Par (ตั้งได้ในแท็บก๊วน)': '⚠️ No par yet (set it in the Group tab)', 'ตำแหน่งหลุม': 'Hole positions',
  '/18 หลุม · รูปทรงกรีน/บังเกอร์/น้ำ': '/18 holes · greens/bunkers/water', 'ดาวน์โหลดแผนที่แล้ว ✓': 'Map downloaded ✓', '🛠 ตั้งค่าหลุมเลย': '🛠 Set up holes now',
  '🗺️ แผนที่สนาม': '🗺️ Course map', '✅ มีแผนที่แล้ว: ข้อมูลกรีน': '✅ Map ready: greens for', 'หลุม · รูปทรง': 'holes · shapes',
  '🔎 ค้นหาสนามจากชื่อ & ดาวน์โหลด': '🔎 Find course by name & download', '🛠 ตั้งค่าหลุมเอง (แตะแท่นที/กรีนบนภาพดาวเทียม)': '🛠 Set up holes (tap tee/green on satellite)',
  '📍 ใช้ตำแหน่งฉัน': '📍 Use my location', '🗺️ เปิดแผนที่': '🗺️ Open map', '📋 Par & HCP ของสนาม': '📋 Course par & HCP',
  '💾 บันทึกเป็นข้อมูลสนาม (รอบหน้า/คนอื่นไม่ต้องตั้งอีก)': '💾 Save as course data (for next time / others)', '📍 บันทึกข้อมูลสนามไว้ใช้รอบหน้า': '📍 Save course data for next time',
  // ---- เข้าก๊วน ----
  'PIN ไม่ถูกต้อง': 'Wrong PIN', '👋 คุณคือใคร': '👋 Who are you', '＋ ผู้เล่นใหม่': '＋ New player', 'ชื่อเล่น': 'Nickname', 'เข้าก๊วน': 'Join group', 'ก๊วนเต็ม 10 คนแล้ว': 'Group is full (10)',
  'ใช้อยู่ในเครื่องอื่น': 'in use on another phone', 'ใช้อยู่ในเครื่องอื่น ย้ายมาใช้เครื่องนี้แทน': 'is on another phone · move to this phone', 'ใส่ชื่อก่อน': 'Enter a name first',
  'ชื่อนี้มีแล้ว แตะที่ชื่อด้านบนแทน': 'Name taken · tap it above instead', 'ยังไม่มีผู้เล่น': 'No players yet', 'ชื่อซ้ำ': 'Duplicate name',
  // ---- แท็บ ----
  'จดสกอร์': 'Score', 'แผนที่': 'Map', 'สด': 'Live', 'สรุป': 'Summary', 'ก๊วน': 'Group',
  // ---- จดสกอร์ ----
  'หลุมที่': 'Hole', 'ตีถึงออน': 'Strokes to green', 'พัตต์': 'Putts', 'ป่า/หาย': 'Lost', 'ตกน้ำ': 'Water', 'บังเกอร์': 'Bunker',
  '⬅ ซ้าย': '⬅ Left', 'ซ้าย': 'Left', 'ขวา': 'Right', 'ขวางหน้า': 'Across', '⬆ ตรง': '⬆ Fairway', 'ขวา ➡': 'Right ➡', 'สกอร์': 'Score', '= ออน': '= to green', '+ พัตต์': '+ putts', '+ โทษ': '+ penalty', 'แต้ม': 'strokes',
  'จดให้ (เฉพาะคนสร้างก๊วน)': 'Record for (host only)', '(จดแทน)': '(for them)', 'จดแทน': 'for them', '🏌️ ช็อตหลุมนี้': '🏌️ Shots this hole', '📍 ตีแล้ว · บันทึกช็อต': '📍 Record shot',
  'ไปหลุม': 'Go to hole', 'ดูสรุปผล 🏁': 'See summary 🏁', '👥 หลุมนี้ของก๊วน': '👥 This hole', '(เงินคิดด้วย': '(money by', 'เสีย': 'Pays', 'รอ': 'waiting',
  'หน้า': 'Front', 'กลางกรีน': 'Center', 'หลัง': 'Back', 'ถึงกลางกรีน': 'To center', 'ลบช็อต': 'Delete shot', 'เหลือ': 'left',
  'ตีด้วยไม้อะไร': 'Which club', 'Driver': 'Driver', 'แฟร์เวย์วู้ด': 'Fairway wood', 'ไฮบริด': 'Hybrid', 'เหล็ก': 'Iron', 'เวดจ์': 'Wedge', 'พัตเตอร์': 'Putter',
  'เลือกเบอร์ ›': 'Pick number ›', 'ล่าสุด': 'last', '· เบอร์อะไร': '· which number', 'ไม่ระบุเบอร์': 'No number', '‹ เปลี่ยนประเภทไม้': '‹ Change club type',
  'แล้ว ✓': '✓', 'แล้ว (ไม่มีตำแหน่ง GPS)': '(no GPS position)', 'บันทึก': 'Saved',
  // ---- เงิน / สุ่ม ----
  '🎲 ผลสุ่มหลุม': '🎲 Draw · hole', '🎲 สุ่มเงินหลุม': '🎲 Money draw · hole', 'กำลังสุ่ม...': 'Drawing...', 'ครั้งที่': 'Draw', ': อันดับ': ': rank', 'คุณเสีย': 'You pay',
  'บาท 😅': 'THB 😅', 'คุณรอด 😎': "You're safe 😎", 'ไม่มีใครโดน': 'Nobody hit', '🎲 สุ่มได้อันดับ': '🎲 Drawn rank',
  '💰 กินตัง': '💰 Money game', 'ปิดกินตังแล้ว': 'Money game off', '💰 เปิดกินตังแล้ว': '💰 Money game on',
  'ปิดกินตัง? (ไม่สุ่มเงินหลุมต่อไป ยอดที่คิดไปแล้วจะไม่แสดง)': 'Turn off the money game? (no more draws; past amounts are hidden)',
  '💰 เงินสุ่ม 3 อันดับต่อหลุม (บาท)': '💰 Amount per draw (THB)', '🍛 ค่ากับข้าว (บาท)': '🍛 Lunch bill (THB)', 'ใส่ยอดบิลตอนจบ': 'Enter the bill at the end',
  // ---- แผนที่ ----
  '📍 บันทึกช็อต': '📍 Record shot', 'ช็อต': 'Shots', 'ช็อตหลุม': 'Shots · hole', 'จากที': 'from tee', 'ยังไม่มีจุดกรีนของหลุมนี้': 'No green point for this hole',
  'กด ⚙️ เพื่อโหลดข้อมูลสนามหรือปักเอง': 'Tap ⚙️ to load course data or set it', 'รอ GPS...': 'Waiting for GPS...', 'GPS คลาดเคลื่อน ~': 'GPS accuracy ~',
  'ยังไม่มีช็อตในหลุมนี้ กด 📍 บันทึกช็อต ตอนยืนที่ลูก': 'No shots on this hole · tap 📍 Record shot at your ball',
  '🔎 ค้นหาสนามจากชื่อ แล้วดาวน์โหลด': '🔎 Find course by name and download', '🛠 ตั้งค่าหลุมเอง (แตะแท่นที → กรีน ทีละหลุม)': '🛠 Set up holes (tap tee → green per hole)',
  '📍 ดาวน์โหลดสนามตรงที่แผนที่อยู่ / ตำแหน่งฉัน': '📍 Download course at map / my location', '🅃 ปักแท่นทีหลุม': '🅃 Place tee · hole', '⛳ ปักกรีนหลุม': '⛳ Place green · hole',
  '🗑 ล้างแผนที่สนามของก๊วนนี้': "🗑 Clear this group's course map", 'ล้างข้อมูลแผนที่สนามของก๊วนนี้': "Clear this group's course map", 'แผนที่สนาม': 'Course map',
  'แตะบนแผนที่ตรงแท่นที': 'Tap the tee on the map', 'แตะบนแผนที่ตรงกลางกรีน': 'Tap the center of the green', 'ปักแท่นทีหลุม': 'Tee placed · hole', 'ปักกรีนหลุม': 'Green placed · hole',
  'เลื่อนแผนที่ไปที่สนาม (ซูมเข้า) หรือเปิด GPS ก่อน': 'Move the map to the course (zoom in) or turn on GPS first',
  '🛠 ตั้งค่าหลุมเอง': '🛠 Set up holes', 'ทำครั้งเดียว ใช้ได้ทั้งก๊วนและรอบหน้า (ประมาณ 5 นาที)': 'Do it once · works for the group and next time (about 5 min)',
  '1. ซูมภาพดาวเทียมหาหลุมนั้น': '1. Zoom the satellite view to the hole', '2. แตะที่': '2. Tap the', '3. แตะที่': '3. Tap the', '4. แอปไปหลุมถัดไปให้เอง': '4. The app moves to the next hole',
  'ดูลำดับหลุมได้จากป้ายในสนาม หรือแผนผังสนามใน Garmin': 'Check the hole order on course signs or in Garmin', '🛠 หลุม': '🛠 Hole', '👆 แตะที่': '👆 Tap the',
  'แท่นที': 'tee', '‹ ย้อน': '‹ Back', 'ข้าม ›': 'Skip ›', 'เสร็จ': 'Done', 'ครบแล้ว!': 'All done!', 'ตั้งค่าแล้ว': 'Set', 'หลุม ✓ บันทึกเป็นแผนที่สนามไว้ใช้รอบหน้า': 'holes ✓ saved as the course map',
  // ---- สด ----
  'ใครอยู่หลุมไหน': 'Who is on which hole', '🗺️ ทุกคนอยู่ตรงไหน': '🗺️ Where is everyone', 'ดูทุกคน': 'Show all', 'เห็นตำแหน่ง': 'Seeing', 'ยังไม่มีใครเปิด GPS': 'Nobody has GPS on yet',
  '🏆 Leaderboard สด': '🏆 Live leaderboard', 'ผู้เล่น': 'Player', 'อยู่': 'On', '📰 ความเคลื่อนไหวล่าสุด': '📰 Latest activity', 'ยังไม่มีใครจดสกอร์': 'No scores yet',
  '📋 สกอร์การ์ดสด': '📋 Live scorecard', 'รวม': 'Total', 'เมื่อกี้': 'just now', 'นาทีที่แล้ว': 'min ago', 'ชม.ที่แล้ว': 'h ago',
  // ---- สรุป ----
  '🏁 สรุปผล ·': '🏁 Summary ·', 'เรียง Gross': 'Sort Gross', 'เรียง Net': 'Sort Net', '🏅 รางวัลประจำรอบ': '🏅 Awards', '💰 เงิน & ค่ากับข้าว': '💰 Money & lunch',
  'กองกลาง': 'Pot', 'กองกลางไม่พอ ทุกคนจ่ายเพิ่มคนละ': 'Pot is short · each pays extra', 'กองกลางเหลือ': 'Pot left over', 'พอดี 👍': 'Exactly covered 👍', 'พอดี': 'covered',
  'ค่ากับข้าว': 'Lunch', '🍛 ค่ากับข้าว': '🍛 Lunch', 'หาร': 'split', 'คน → คนละ': 'players → each', 'บาท → คนละ': 'THB → each', 'บาท หาร': 'THB split', 'บาท →': 'THB →',
  'โดนสุ่ม': 'Drawn', 'เข้ากอง': 'To pot', 'รวมจ่าย': 'Total', 'ค่าข้าว': 'Lunch', '📈 การกระจายสกอร์': '📈 Score distribution',
  '⛳ สกอร์เฉลี่ยตาม Par': '⛳ Average score by par', '/ หน้า-หลัง': '/ front-back', 'ดีสุด': 'Best', 'แย่สุด': 'Worst', '🎯 พัตต์ & ลูกสั้น': '🎯 Putting & short game',
  'พัตต์/หลุม': 'putts/hole', '/หลุม': '/hole', '1 พัตต์': '1 putt', '3 พัตต์': '3 putts', 'ชิปลง': 'Chip-ins', '🚫 ลูกโทษ & บังเกอร์': '🚫 Penalties & bunkers',
  'แต้มโทษ': 'Penalty strokes', 'สกอร์เมื่อ': 'Score when', 'ตีตรง': 'fairway', 'เมื่อ': 'when', 'ไม่ตรง': 'missed',
  '🏌️‍♂️ ระยะไม้ของฉัน (จากช็อตที่บันทึก)': '🏌️‍♂️ My club distances (from recorded shots)', 'ไม้': 'Club', 'ใช้': 'Used', 'เฉลี่ย': 'Avg', 'ไกลสุด': 'Longest',
  '🗺️ แผนที่การตีย้อนหลัง': '🗺️ Shot replay map', 'ทั้งหมด': 'All', '📋 สกอร์การ์ด': '📋 Scorecard', 'สกอร์การ์ด': 'Scorecard', '📤 แชร์ & บันทึก': '📤 Share & save',
  '📷 ส่งรูปสกอร์การ์ด': '📷 Share scorecard image', '📋 คัดลอกสรุป (ส่ง LINE)': '📋 Copy summary (for LINE)', 'บันทึกรอบนี้ลงประวัติ (เครื่องนี้)': 'Save this round to history (this phone)',
  'อัปเดตประวัติรอบนี้': 'Update this round in history', 'บันทึกรอบนี้ลงประวัติ': 'Save this round to history', 'คัดลอกแล้ว ✓': 'Copied ✓', 'กดค้างที่รูป → บันทึกรูปภาพ': 'Press and hold the image → Save',
  // ---- รางวัล ----
  'แชมป์ Gross': 'Gross champion', 'แชมป์ Net': 'Net champion', 'ราชาพัตต์': 'Putting king', 'เทพ GIR': 'GIR master', 'ไดรฟ์ตรงสุด': 'Straightest driver', '% ลงแฟร์เวย์': '% fairways',
  'นักล่าเบอร์ดี้': 'Birdie hunter', 'ฟอร์มนิ่งสุด': 'Most consistent', 'พาร์หรือดีกว่าติดกัน': 'par or better in a row:', 'สายเซฟพาร์': 'Par saver', 'นักสำรวจป่า': 'Jungle explorer',
  'หาลูกไม่เจอ': 'lost balls:', 'นักดำน้ำ': 'Scuba diver', 'ราชา OB': 'OB king', 'ขาประจำบังเกอร์': 'Bunker regular', 'ดวงซวยประจำก๊วน': 'Unluckiest', 'ATM ประจำก๊วน': 'Group ATM', '🏅 รางวัล': '🏅 Awards',
  // ---- ก๊วน / ตั้งค่า ----
  '📲 ชวนเพื่อนเข้าก๊วน': '📲 Invite friends', '🔗 แชร์ลิงก์เข้าก๊วน': '🔗 Share join link', 'ลิงก์เข้าก๊วน': 'Join link', 'คัดลอกลิงก์แล้ว': 'Link copied', 'เข้าก๊วนกอล์ฟ': 'Join golf group', '(รหัส': '(code',
  '👥 ผู้เล่น': '👥 Players', '(ฉัน)': '(me)', 'มีเครื่องจดแล้ว': 'has a phone', 'ยังไม่มีเครื่อง': 'no phone yet', 'เพิ่มชื่อเพื่อนล่วงหน้า': "Add a friend's name", 'ครบ 10 คนแล้ว': 'Already 10 players',
  'ออกจากก๊วน? (คะแนนของคนนี้จะหายด้วย)': "Remove from group? (their scores are deleted too)", '⚙️ ตั้งค่ารอบ': '⚙️ Round settings', 'Tee (สีแท่นที)': 'Tee', 'หน่วยระยะ': 'Distance unit',
  '📱 เครื่องนี้': '📱 This phone', 'โหมดกลางแดด': 'Sunlight mode', 'กันจอดับ': 'Keep screen on', 'อันดับท้ายที่': 'From last #', 'สุ่มครั้งที่': 'Draw', 'อันดับท้ายเสีย': 'last places pay', 'สุ่มอีก': 'plus', 'อันดับจากทุกคน': 'random ranks from everyone', 'อันดับท้ายเสียทุกหลุม': 'Last places pay every hole', 'อันดับทุกหลุม': 'random ranks every hole', 'ยังไม่ได้เลือกจำนวนคนซวย': 'No paying places chosen yet', 'จ่ายสูงสุด': 'Max pay', 'บาท/คน': 'THB/person', 'จำนวนคนซวยต่อหลุม': 'Who pays each hole', '🎲 สุ่มเพิ่ม (อันดับ)': '🎲 Extra random ranks', '🔒 จ่ายสูงสุดต่อคน ทั้งรอบ (บาท)': '🔒 Max pay per person, whole round (THB)', '🔒 จ่ายสูงสุดต่อคน (บาท)': '🔒 Max pay per person (THB)', 'เว้นว่าง = ไม่จำกัด': 'blank = no limit', 'ไม่จำกัด': 'No limit', 'ครบเพดาน': 'Reached the cap of', 'บาทแล้ว': 'THB', 'จ่ายจริง': 'actually pay', 'ไม่ต้องจ่ายเพิ่ม': 'nothing more to pay', 'รวมแล้ว': 'Total so far', '🎲 ผลสุ่มหลุม': '🎲 Draw result, hole', '💸 คนซวยหลุม': '💸 Who pays, hole', 'คุณโดน': 'You owe', 'คนที่ได้ ลดลงตามสัดส่วน': 'winners reduced in proportion', 'ผู้เล่นเต็ม': 'Players are full:', 'คนแล้ว': 'people', '⚠️ วิเคราะห์ลูกโทษ & บังเกอร์': '⚠️ Penalties & bunkers analysis', 'ประเภท': 'Type', 'เสียเพิ่ม': 'Extra', 'เข้าป่า/หาลูกไม่เจอ': 'Trees / lost ball', 'หลุมอันตรายของก๊วน': 'Group danger holes', 'ระหว่างเล่น จะจดแบบไหน?': 'How will you score while playing?', '📍 บันทึกช็อต (ระยะ + ไม้) · ไม่มีนาฬิกากอล์ฟ ใช้มือถือกดทุกช็อตรวมพัตต์ แอปนับสกอร์ให้ + ดูแผนที่ย้อนหลังได้': '📍 Record shots (distance + club) · no golf watch: tap every shot incl. putts on your phone, the app counts your score + shot replay', '✍️ จดแค่สกอร์ · มีนาฬิกากอล์ฟแล้ว หรืออยากจดง่ายสุด กรอกออน + พัตต์ทีละหลุม': '✍️ Scores only · you have a golf watch, or want the simplest: enter strokes to green + putts each hole', '✏️ แก้สกอร์หลุมนี้': '✏️ Edit this hole', 'แก้สกอร์หลุมนี้': 'Edit this hole', '📍 โหมดบันทึกช็อต: กดบันทึกทุกช็อตรวมพัตต์ · จบหลุมแล้วแอปสรุปสกอร์ให้ แก้ได้ตอนนั้น': '📍 Shot mode: record every shot incl. putts · the app sums up your score when the hole ends, editable then', '📍 โหมดบันทึกช็อต · เปลี่ยนได้ในแท็บก๊วน': '📍 Shot mode · change it in the Group tab', '✍️ จดสกอร์เอง · เปลี่ยนได้ในแท็บก๊วน': '✍️ Manual scoring · change it in the Group tab', 'เลือกภาพแผนที่': 'Choose map imagery', '🔎 กำลังหาภาพดาวเทียมทุกชุดของสนามนี้...': '🔎 Finding every imagery set for this course...', 'ภาพล่าสุด': 'Latest imagery', '🎨 แผนที่กราฟิก (ไม่ใช้เน็ต)': '🎨 Graphic map (no data)', 'กด 🛰️ ในแท็บแผนที่เพื่อสลับชุดภาพ': 'Tap 🛰️ in the Map tab to switch imagery', 'ภาพแผนที่อยู่ในเครื่องแล้ว · ใช้ได้แม้ไม่มีเน็ต': 'Map imagery saved on this phone · works offline', 'กำลังโหลดภาพแผนที่เก็บในเครื่อง': 'Saving map imagery to this phone', 'ภาพแผนที่ยังไม่อยู่ในเครื่อง': 'Map imagery not saved yet', 'ค้นหาสนามใหม่ หรือกด 🛠 ตั้งค่าหลุมเอง': 'Search the course again or tap 🛠 to set holes', 'แก้ได้ในตาราง Par & HCP ด้านล่าง': 'Fix it in the Par & HCP table below', '📊 ประเภทสกอร์สะสม': '📊 Score types (all rounds)', 'เฉลี่ย/รอบ': 'Avg/Rnd', 'นับจากช็อตที่บันทึก': 'Counted from recorded shots', 'ใส่สกอร์หลุมนี้': 'Enter this hole', 'ยังไม่จบ': 'Not yet', '✅ บันทึก': '✅ Save', 'ไม่ได้บันทึกพัตต์ เลยตั้งไว้ 2 · ชิพลงให้กด − จนเหลือ 0': 'No putts recorded, set to 2 · for a chip-in tap − to 0', 'สัญญาณอ่อน ออกจากใต้ต้นไม้/หลังคา': 'weak signal, move away from trees/roofs', 'เลือกได้หลายเกม · ปรับทีหลังได้ในแท็บก๊วน': 'Pick any combination · change later in the Group tab', 'เกมเงินรายหลุม': 'Per-hole money game', '👥 แบ่งทีมได้ในแท็บก๊วน หลังเพื่อนเข้าก๊วนแล้ว': '👥 Pick teams in the Group tab once friends have joined', 'ลูกไกลเป็นอันดับที่': 'ball distance rank', '⚠️ กดอันดับความไกลของคนที่ลง 1 พัตต์ให้ครบ': '⚠️ Tap the distance rank for every 1-putt', '⚠️ มีหลุมที่ยังไม่ได้กดอันดับความไกล แต้มของหลุมนั้นยังเป็นค่าประมาณ': '⚠️ Some holes are missing distance ranks; their points are provisional', 'รวมลูกโทษแล้ว': 'incl. penalties', '(รวมโทษ': '(incl. penalty', 'ลูกโทษนับรวมใน "ตีถึงออน"': 'Penalties included in "strokes to green"', 'แบบนาฬิกากอล์ฟ: สกอร์ = ออน + พัตต์': 'Like a golf watch: score = strokes to green + putts', '📱 ตั้งค่าเครื่องนี้': '📱 This phone', 'ตั้งแยกแต่ละคน ไม่กระทบเครื่องอื่น': 'Set per person · does not affect other phones', 'บันทึกช็อต': 'Record shots', 'เลือกไม้ + ตำแหน่งทุกช็อต · จบรอบดูแผนที่ย้อนหลังได้ว่าตีไปตรงไหน ระยะเท่าไหร่': 'Club + position for every shot · after the round, replay where each shot went and how far', 'ตัวใหญ่ สีเข้ม อ่านง่ายกลางแดด': 'Big, high-contrast text for bright sun', 'จอไม่ดับระหว่างเล่น (ปล่อยเองเมื่อไม่แตะ 3 นาที)': 'Screen stays on while playing (released after 3 min untouched)', 'GPS ทุก 1 นาที · จอดับเร็วขึ้น': 'GPS every minute · screen sleeps sooner', 'จดสกอร์ก๊วน · ดูกันสด · คิดเงินจบในแอปเดียว': 'Score as a group · follow live · settle up in one app', '📡 สกอร์สด': '📡 Live scores', '🎲 เกมเงิน': '🎲 Money games', '🎲 สุ่มซวย': '🎲 Unlucky Draw', 'สุ่มซวย': 'Unlucky Draw', '💰 เกมเงิน': '💰 Money games', '2 อันดับท้ายเสีย + สุ่มอีก 1 อันดับจากทุกคน': 'Last two pay + one random rank from everyone', 'สุ่ม 3 อันดับทุกหลุม': '3 random ranks every hole', 'เกมเงินรายหลุม · Olympic / Best one-two เปิดเพิ่มได้ในแท็บก๊วน': 'Per-hole money game · turn on Olympic / Best one-two in the Group tab', 'ปิดสุ่มซวย? (ไม่สุ่มเงินหลุมต่อไป ยอดที่คิดไปแล้วจะไม่แสดง)': 'Turn off Unlucky Draw? (no more draws; past amounts are hidden)', '🎲 เปิดสุ่มซวยแล้ว': '🎲 Unlucky Draw on', 'ปิดสุ่มซวยแล้ว': 'Unlucky Draw off', '🥇 ระยะพัตต์': '🥇 Putt distance', '🥇 ชิพลง = ไกลสุดในหลุมนี้ (Olympic)': '🥇 Chip-in = longest on this hole (Olympic)', 'ชิพลง': 'chip-in', '⚠️ ใส่ระยะพัตต์ให้ครบ เพื่อเรียงว่าใครไกลกว่า': '⚠️ Enter all putt distances to rank who was farther', 'เสมอ': 'tie', 'ชนะ': 'wins', 'บาท/แต้ม': 'THB/point', 'เบอร์ดี้': 'birdie', '💰 เข้ากองกลาง': '💰 Into the pot', '💸 จ่ายกันเอง': '💸 Pay each other', '⚠️ มีหลุมที่ยังไม่ได้ใส่ระยะพัตต์ แต้มของหลุมนั้นยังเป็นค่าประมาณ': '⚠️ Some holes are missing putt distances; their points are provisional', 'เงิน': 'Money', 'ยังไม่ได้แบ่งทีม · ตั้งได้ในแท็บก๊วน': 'Teams not set yet · set them in the Group tab', 'บาท/หลุม/คน': 'THB/hole/person', 'เข้ากองกลาง': 'Into the pot', '💵 สรุปจ่ายสุทธิ': '💵 Net to pay', 'กินตัง': 'Money game', 'สุทธิ': 'Net', 'จ่าย': 'Pay', 'รับ': 'Receive', '+ ได้ · − เสีย · ทุกคนจ่าย/รับกับคนถือเงินกองกลาง (คนจ่ายค่าข้าว) ยอดเดียวจบ': '+ won · − lost · everyone settles one amount with whoever holds the pot (pays the lunch bill)', '🎯 เกมเสริม': '🎯 Side games', '1 พัตต์ได้แต้มตามความไกล · เบอร์ดี้คูณแต้ม': '1-putts score by distance · birdies multiply', 'บาท / แต้ม': 'THB / point', 'เบอร์ดี้ขึ้นไป คูณ': 'Birdie or better ×', 'เงิน Olympic': 'Olympic money', 'แบ่งทีม · นับชนะรายหลุม · จ่ายทีเดียวตอนจบ': 'Teams · holes won · settle once at the end', 'Best one (บาท/หลุม/คน)': 'Best one (THB/hole/person)', 'Best two (บาท/หลุม/คน)': 'Best two (THB/hole/person)', 'นับสกอร์': 'Score basis', 'เงิน Best': 'Best money', 'แบ่งทีม': 'Teams', '(แตะชื่อ: 🔵 → 🔴 → ไม่อยู่ในคู่นี้)': '(tap a name: 🔵 → 🔴 → not in this match)', '＋ เพิ่มคู่แข่ง': '＋ Add a match', '📥 โหลดภาพแผนที่เก็บไว้ในเครื่อง (ใช้ตอนเน็ตไม่ดี)': '📥 Save course satellite map on this phone (for weak signal)', '📥 กำลังโหลดภาพแผนที่': '📥 Downloading map images', 'หยุด': 'Stop', 'ร่วมหารค่าข้าวด้วยไหม?': 'Share the lunch bill?', '🍛 ร่วมหารค่าข้าว': '🍛 Share lunch', '🙅 ไม่ร่วม · ดูอย่างเดียว': '🙅 No · just watching', 'ร่วมหารค่าข้าวด้วยไหม': 'Share the lunch bill?', '🍛 ร่วม': '🍛 Yes', '🙅 ไม่ร่วม': '🙅 No', '🍛 ร่วมหารค่าข้าว · แตะเพื่อยกเลิก': '🍛 Sharing lunch · tap to opt out', '🙅 ไม่ร่วมค่าข้าว · แตะเพื่อร่วม': '🙅 Not sharing lunch · tap to join', '⛳ ตีด้วย · จดสกอร์ตัวเอง': '⛳ Playing · record my own score', '👀 ไม่ได้ตี · ดูและลุ้นอย่างเดียว': '👀 Not playing · just watch', 'ผู้ชมเห็นคะแนนสดทุกแท็บ แต่ไม่ถูกนับอันดับและไม่โดนกินตัง': 'Spectators see live scores on every tab but are not ranked and never pay in the money game', '＋ เข้าก๊วนใหม่': '＋ Join the group', 'แต้มต่อ (ถ้าตี)': 'Handicap (if playing)', 'ผู้เล่นเต็ม 10 คนแล้ว': 'Players are full (10)', '(ผู้ชม)': '(spectator)', 'ยังไม่มีใครในก๊วน': 'Nobody in the group yet', 'คุณเข้าก๊วนแบบผู้ชม': 'You joined as a spectator', 'ดูคะแนนสดได้ทุกแท็บ · ไม่ถูกนับอันดับและไม่โดนกินตัง': 'Live scores on every tab · not ranked, never pays', 'ยังไม่มีผู้เล่น · เพิ่มชื่อเพื่อนได้ในแท็บก๊วน': 'No players yet · add names in the Group tab', 'ไม่ได้ตี · ไม่นับอันดับ · ไม่โดนกินตัง · 🍛 = ร่วมหารค่าข้าว': 'Not playing · not ranked · never pays · 🍛 = shares lunch', 'ร่วม': 'in', 'ไม่ร่วม': 'out', '👀 ลุ้นอย่างเดียว': '👀 Just watching', 'คุณตีด้วยไหม': 'Are you playing?', '⛳ ตีด้วย': '⛳ Playing', '👀 ไม่ได้ตี (จัดการ/ลุ้น)': '👀 Not playing (organise/watch)', 'กำลังลุ้นอยู่': 'Watching:', 'รูปแบบ': 'Format', '2 อันดับท้าย + สุ่ม 1': 'Last 2 + 1 random', 'สุ่ม 3 อันดับ': '3 random ranks', 'อันดับสุดท้าย': 'Last place', 'รองสุดท้าย': 'Second last', '🎲 สุ่ม 1 อันดับ': '🎲 1 random rank', 'สุ่มครั้งที่ 2': 'Draw 2', 'สุ่มครั้งที่ 3': 'Draw 3', 'อันดับที่โดนมีคนเสมอกัน': 'Tie on a paying rank', 'เสียเงิน': 'Paid', '💰 เงินต่อหลุม (บาท)': '💰 Amount per hole (THB)', 'อันดับ': 'rank', 'ใช้กับหลุมที่ยังไม่ได้สุ่ม · หลุมที่จ่ายไปแล้วไม่เปลี่ยน': 'Applies to holes not drawn yet · paid holes stay the same', '⛶ ดูเต็มจอ': '⛶ Full screen', 'ไม่มีช็อตที่บันทึกในหลุมนี้': 'No shots recorded on this hole', 'ฟุต': 'ft', '🧠 วิเคราะห์ฟอร์ม': '🧠 Performance analysis', 'เสียสโตรกตรงไหน (เทียบ Par)': 'Where strokes were lost (vs par)', 'ลูกโทษ': 'Penalties', 'ก่อนถึงกรีน': 'Tee to green', '🚫 ลูกโทษ': '🚫 Penalties', '🏌️ ก่อนถึงกรีน (ทีช็อต + ลูกเข้ากรีน + ลูกสั้น)': '🏌️ Tee to green (drive + approach + short game)', '⛳ พัตต์ (เทียบ 2 พัตต์/หลุม)': '⛳ Putting (vs 2 putts/hole)', 'จุดแข็ง': 'Strength', 'ควรฝึก': 'Work on', 'ระดับ HCP': 'HCP level', 'ตีเข้ากรีน (GIR)': 'Greens in regulation', 'ทีช็อตลงแฟร์เวย์': 'Fairways hit', 'พัตต์ต่อรอบ': 'Putts per round', '3 พัตต์ต่อรอบ': '3-putts per round', 'แต้มโทษต่อรอบ': 'Penalty strokes per round', 'เซฟพาร์เมื่อไม่ GIR': 'Par saves after missed green', 'ถ้าทำได้เท่าระดับด้านอื่น จะลดได้ประมาณ': 'Matching your other areas would save about', 'สโตรก/รอบ': 'strokes/round', 'ทีช็อตไม่ลงแฟร์เวย์ เสียเพิ่มเฉลี่ย': 'Missed fairways cost an extra', 'สโตรก/หลุม': 'strokes/hole', 'ลูกโทษทำให้เสีย': 'Penalties cost', 'สโตรก · เล่นเซฟขึ้นในหลุมที่มีน้ำ/OB': 'strokes · play safer on holes with water/OB', 'ด้าน': 'Area', 'รอบนี้': 'This round', 'ระดับ HCP ≈': 'HCP level ≈', 'ระดับ HCP เทียบจากค่าเฉลี่ยโดยประมาณของนักกอล์ฟสมัครเล่น': 'HCP levels are compared with approximate amateur averages', '📈 สกอร์สะสมรายหลุม': '📈 Running score by hole', '🔥 หลุมยาก / ง่าย': '🔥 Hardest / easiest holes', 'ค่าเฉลี่ยทั้งก๊วน เทียบ Par': 'Group average vs par', '😰 ยากสุด': '😰 Hardest', '😎 ง่ายสุด': '😎 Easiest', '🎯 ไดรฟ์ & ลูกเข้ากรีน (จาก GPS)': '🎯 Drives & approaches (GPS)', 'ไดรฟ์เฉลี่ย': 'Average drive', 'ซ้าย / ตรง / ขวา': 'Left / straight / right', 'ระยะเข้ากรีน': 'Approach distance', '📆 แนวโน้มหลายรอบ': '📆 Trend across rounds', 'เทียบรอบแรกกับรอบล่าสุด': 'first vs latest round', 'สกอร์เทียบ Par (ต่อ 18 หลุม)': 'Score vs par (per 18 holes)', '🔋 ประหยัดแบต': '🔋 Battery saver', '🔋 ประหยัดแบต: เปิด (GPS ทุก 1 นาที · จอดับเองถ้าไม่แตะ 1 นาที)': '🔋 Battery saver: on (GPS every minute · screen sleeps after 1 min untouched)', 'ประหยัดแบต: ปิด': 'Battery saver: off', 'แก้ได้เฉพาะข้อมูลของตัวเอง': 'You can only edit your own data', 'บันทึกช็อต (ไม้ + ตำแหน่ง)': 'Record shots (club + position)', 'ภาษา': 'Language',
  'ออกจากก๊วนในเครื่องนี้': 'Leave group on this phone', 'ออกจากก๊วนในเครื่องนี้? (คะแนนที่ส่งแล้วยังอยู่ เข้าใหม่ได้ด้วย PIN)': 'Leave on this phone? (sent scores stay; rejoin with the PIN)',
  'รายการ (รอเน็ต) ถ้าออกตอนนี้จะหาย ออกเลยไหม': 'items (waiting for internet) will be lost · leave anyway',
  '🗑 ลบก๊วนนี้ทิ้ง (ข้อมูลทุกคน)': "🗑 Delete this group (everyone's data)", 'ลบก๊วนนี้ทิ้ง? คะแนน แผนที่ และข้อมูลของทุกคนในก๊วนจะหายถาวร': "Delete this group? Everyone's scores, map and data are gone for good",
  'ลบก๊วนแล้ว': 'Group deleted', '💡 กันจอดับ: เปิด': '💡 Keep screen on: ON', 'กันจอดับ: ปิด': 'Keep screen on: OFF', '🌞 โหมดกลางแดด: เปิด (ตัวใหญ่ สีชัด)': '🌞 Sunlight mode: ON (bigger, high contrast)',
  'โหมดกลางแดด: ปิด': 'Sunlight mode: OFF', '📍 เปิดบันทึกช็อต': '📍 Shot recording ON', 'ปิดบันทึกช็อตแล้ว': 'Shot recording OFF',
  'แดง': 'Red', 'เหลือง': 'Yellow', 'ขาว': 'White', 'น้ำเงิน': 'Blue', 'ดำ': 'Black',
  // ---- ประวัติ ----
  'ลบรอบนี้ออกจากประวัติ': 'Delete this round from history', '🗺️ ดูการตี': '🗺️ View shots', '‹ กลับไปประวัติ': '‹ Back to history', '🗑 ลบประวัติทั้งหมด': '🗑 Delete all history',
  'ลบประวัติทั้งหมด? (Handicap Index จะเริ่มนับใหม่)': 'Delete all history? (Handicap Index restarts)', 'รอบ': 'Rounds', 'รอบกอล์ฟ': 'Golf round', 'ยังไม่มีประวัติ จบรอบแล้วกด': 'No history yet · after a round tap',
  'ในหน้าสรุป': 'on the Summary tab', 'ข้อมูลครบ': 'Full data ·',
  'เช่น ปัญญาอินทรา, Alpine': 'e.g. Panya Indra, Alpine', 'ของ': 'of',
};
const MON_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export let LANG = 'th';
const TH = '฀-๿';
let RX = null;
function build() {
  const keys = Object.keys(EN).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // วลีต้องไม่ติดกับตัวอักษรไทยตัวอื่น (กันไปแปลกลางคำ/ชื่อคน)
  RX = new RegExp(`(?<![${TH}])(${keys.join('|')})(?![${TH}])`, 'g');
}
// แปลข้อความหนึ่งก้อน (ใช้กับข้อความที่ไม่ได้อยู่บนหน้าจอ เช่น ข้อความคัดลอก / รูปสกอร์การ์ด)
export function tr(s) {
  if (LANG === 'th' || s == null) return s;
  const str = String(s); if (!/[฀-๿]/.test(str)) return str;
  if (!RX) build();
  return str.replace(RX, m => EN[m] ?? m);
}
// วันที่สั้น: ไทย "13 พ.ย. 69" / อังกฤษ "13 Nov 2026"
export function shortDate(s) {
  if (!s) return ''; const [y, m, d] = s.split('-');
  return LANG === 'en' ? `${+d} ${MON_EN[m - 1]} ${y}` : `${+d} ${MON_TH[m - 1]} ${(+y + 543) % 100}`;
}
function walk(root) {
  if (!root) return;
  if (root.nodeType === 3) { const v = root.nodeValue; if (/[฀-๿]/.test(v) && !root.parentElement?.closest('[data-notr],input,textarea,select,script,style')) { const t = tr(v); if (t !== v) root.nodeValue = t; } return; }
  if (root.nodeType !== 1 || root.closest?.('[data-notr]')) return;
  for (const a of ['placeholder', 'title', 'aria-label']) { const v = root.getAttribute?.(a); if (v && /[฀-๿]/.test(v)) root.setAttribute(a, tr(v)); }
  if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n; while ((n = w.nextNode())) {
    if (n.nodeType === 1) { for (const a of ['placeholder', 'title', 'aria-label']) { const v = n.getAttribute(a); if (v && /[฀-๿]/.test(v)) n.setAttribute(a, tr(v)); } continue; }
    const v = n.nodeValue; if (!/[฀-๿]/.test(v)) continue;
    const p = n.parentElement; if (!p || p.closest('[data-notr],input,textarea,select,script,style')) continue;
    const t = tr(v); if (t !== v) n.nodeValue = t;
  }
}
export function initLang(lang) {
  LANG = lang === 'en' ? 'en' : 'th';
  document.documentElement.lang = LANG;
  if (LANG === 'th') return;
  build(); walk(document.body);
  let q = new Set(), sched = false;
  new MutationObserver(ms => {
    for (const m of ms) { if (m.type === 'characterData') q.add(m.target); else m.addedNodes.forEach(n => q.add(n)); }
    if (!sched) { sched = true; queueMicrotask(() => { sched = false; const nodes = [...q]; q = new Set(); nodes.forEach(walk); }); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
