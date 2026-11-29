# ⛳ Golf Live

**▶️ เปิดแอป / Open the app: https://totsapark.github.io/golf-score/**

Free · ไม่ต้องติดตั้ง / no install · iPhone & Android · Thai / English

---

### 🇹🇭 ไทย
แอปจดสกอร์สำหรับก๊วน: ทุกคนจดของตัวเองบนมือถือ แล้วดูกันสดๆ
- 📲 **สแกน QR เข้าแก๊ง** ใส่ PIN แล้วจดได้เลย ไม่ต้องสมัคร
- 📡 **สกอร์ & ตำแหน่งสด** leaderboard, ใครอยู่หลุมไหน, จุดของทุกคนบนแผนที่ดาวเทียม
- 🗺️ **แผนที่สนาม** ระยะหน้า/กลาง/หลังกรีน, ระยะถึง/ข้ามน้ำ, บันทึกช็อต + ไม้ แล้วดูย้อนหลังแบบนาฬิกากอล์ฟ
- 💰 **เกมเงินคิดให้จบ** สุ่มซวย, Olympic, Best one / Best two, หารค่าข้าว → ยอดจ่ายสุทธิต่อคน
- 🧠 **วิเคราะห์หลังจบรอบ** เสียสโตรกตรงไหน, ระดับ HCP แต่ละด้าน, Handicap Index (WHS)
- 🔋 สัญญาณหลุดก็ไม่หาย ปิดจอ/สลับแอปแล้วกลับมาเล่นต่อได้ · มีโหมดกลางแดดและประหยัดแบต

### 🇬🇧 English
A group golf scorecard: everyone scores on their own phone and follows the round live.
- 📲 **Join by QR + PIN**, no sign-up
- 📡 **Live scores & positions**: leaderboard, who is on which hole, everyone on a satellite map
- 🗺️ **Course maps**: front/centre/back yardages, hazard carry, shot & club tracking with a watch-style replay
- 💰 **Money games settled for you**: Unlucky Draw, Olympic, Best one / Best two, lunch split → one net amount per person
- 🧠 **Post-round insights**: where strokes were lost, HCP level per skill, WHS Handicap Index
- 🔋 Works through bad signal and app switching · sunlight & battery-saver modes

### 🇨🇳 中文
多人高尔夫记分：每人用自己的手机记分，全组实时查看。扫码 + PIN 加入，无需注册 · 实时排行榜与位置 · 卫星球场图与码数 · 自动结算赌局（Olympic、Best one/two 等）· 赛后表现分析。

### 🇯🇵 日本語
グループ向けゴルフスコアアプリ。各自のスマホで入力し、全員のスコアをリアルタイムで共有。QR＋PINで参加・登録不要 · ライブ順位と位置 · 衛星マップと残り距離 · 賭けゲームを自動精算（Olympic、Best one/two など）· ラウンド後の分析。

### 🇰🇷 한국어
그룹 골프 스코어 앱. 각자 휴대폰으로 입력하고 실시간으로 함께 확인. QR+PIN으로 참여, 가입 불필요 · 실시간 순위와 위치 · 위성 코스맵과 거리 · 내기 게임 자동 정산(Olympic, Best one/two 등) · 라운드 후 분석.

---

**🏋️ Practice app / แอปซ้อม:** https://totsapark.github.io/golf-score/practice/ · [practice/README.md](practice/README.md)

<details><summary>🛠 For developers · ตั้งค่าเอง</summary>

Static PWA (no build step) + Firebase Realtime Database.

1. https://console.firebase.google.com → Add project
2. Authentication → Sign-in method → enable **Anonymous**
3. Realtime Database → Create (asia-southeast1) → paste `database.rules.json` into Rules → Publish
4. Project settings → Web app → copy `firebaseConfig` into `config.js`

Try without Firebase: open `?mock=1` (data stays in this browser). Tests: see [`tests/README.md`](tests/README.md).
</details>
