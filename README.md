<p align="center">
  <img src="./public/logos/ieee-asmu.jpg" alt="انجمن علمی IEEE دانشگاه شهید مدنی آذربایجان" height="64" />
  &nbsp;&nbsp;
  <img src="./public/logos/asmu-cultural.jpg" alt="معاونت فرهنگی و اجتماعی دانشگاه شهید مدنی آذربایجان" height="64" />
</p>

<h1 align="center">از الکترون تا Hello World</h1>

<p align="center">
  آزمایشگاه تعاملی و رقابتی مهندسی برق و کامپیوتر — از قانون اهم و ترانزیستور تا معماری پردازندهٔ ۸ بیتی و کد اسمبلی
</p>

<p align="center">
  <code>React 19</code> · <code>TypeScript</code> · <code>Vite 8</code> · <code>Tailwind CSS v4</code> · <code>Express 5</code> · <code>Node.js node:sqlite</code> · <code>Node >= 22.18 / 24+ (تست‌شده روی v26.15.1)</code>
</p>

---

## فهرست مطالب

- [معرفی پروژه](#معرفی-پروژه)
- [مسیر آموزشی ۸ مرحله ای](#مسیر-آموزشی-۸-مرحله-ای)
- [معماری و ساختار پوشه ها](#معماری-و-ساختار-پوشه-ها)
- [پیش نیازها](#پیش-نیازها)
- [راه اندازی لوکال در ویندوز و لینوکس](#راه-اندازی-لوکال-در-ویندوز-و-لینوکس)
- [رفع خطاهای رایج](#رفع-خطاهای-رایج)
- [مرجع متغیرهای محیطی](#مرجع-متغیرهای-محیطی)
- [اسکریپت ها و تست ها](#اسکریپت-ها-و-تست-ها)
- [راهنمای دیپلوی روی سرور لینوکس](#راهنمای-دیپلوی-روی-سرور-لینوکس)
- [امنیت و حریم خصوصی](#امنیت-و-حریم-خصوصی)
- [ویرایش محتوا و همکاری تیمی](#ویرایش-محتوا-و-همکاری-تیمی)
- [مشارکت و انتساب](#مشارکت-و-انتساب)

---

## معرفی پروژه

**«از الکترون تا Hello World»** یک سامانهٔ وب تعاملی و رقابتی برای دانشجویان مهندسی برق و مهندسی کامپیوتر است که به همت **انجمن علمی IEEE** و **معاونت فرهنگی و اجتماعی دانشگاه شهید مدنی آذربایجان** طراحی و پیاده‌سازی شده است.

دانشجو در این مسیر ۸ مرحله‌ای، گام‌به‌گام از مدار سادهٔ باتری و LED شروع می‌کند، با ترانزیستور MOSFET گیت منطقی می‌سازد، مدارهای ترکیبی و حافظهٔ کلاک‌دار را سیم‌کشی می‌کند و در نهایت روی یک پردازندهٔ ۸ بیتی واقعی با کد اسمبلی عبارت `HELLO WORLD` را چاپ می‌کند.

### امکانات پیاده سازی شده

- **حالت مهمان (مرحلهٔ ۱):** امکان تجربهٔ فوری مرحلهٔ اول بدون نیاز به ثبت‌نام؛ در صورت ثبت‌نام یا ورود بعدی، پاسخ مرحلهٔ ۱ به‌طور خودکار برای ثبت امتیاز رسمی به سرور ارسال می‌شود.
- **حساب کاربری و نشست امن ۴۸ ساعته:** ثبت‌نام و ورود با آدرس جیمیل (`@gmail.com`)، رمز عبور هش‌شده با `crypto.scrypt` و نشست کوکی `HttpOnly` با انقضای دقیق ۴۸ ساعته (`172_800_000` میلی‌ثانیه).
- **اعتبارسنجی و امتیازدهی ضدتقلب سمت سرور:** تمام پاسخ‌های ارسالی کاربران مستقیماً توسط موتور قطعی `src/engine/` روی سرور بازاجرا و بررسی می‌شوند و امتیاز، زمان حل، تعداد راهنماها و خطاها صرفاً در سمت سرور محاسبه می‌گردند.
- **جدول امتیازات و رقابت «برق در برابر کامپیوتر»:** رتبه‌بندی بر اساس بیشترین امتیاز و سپس کمترین زمان کل، همراه با فیلتر رشته (`ee` / `ce` / `other`) و سال ورودی (`1398` تا `1405`) و پنل مقایسهٔ آماری دو دانشکده.
- **مودال قوانین و حریم خصوصی:** نمایش جدول پویا از امتیاز پایهٔ مراحل، قوانین پاداش/جریمه، شفاف‌سازی مدل‌های ساده‌شدهٔ آموزشی و توضیح سیاست نگهداری داده‌ها.
- **کارت اتمام مأموریت (`1080×1350` PNG) با QR Code:** تولید تصویر گواهی به‌صورت کاملاً سمت کلاینت روی HTML `<canvas>` همراه با QR Code اختصاصی (`VITE_APP_URL`).
- **پنل مدیریت محافظت‌شده:** مشاهدهٔ آمار ثبت‌نام و قیف مراحل ۱ تا ۸، مدیریت حساب‌های تستی و پاکسازی پیش از شروع رویداد، و خروجی اکسل/CSV با UTF-8 BOM (`\uFEFF`) و محافظت در برابر CSV Formula Injection.

> **وضعیت PWA:** قابلیت نصب آفلاین و Service Worker (گام ۶) هنوز در مخزن پیاده‌سازی نشده است و در مرحلهٔ بعدی اضافه خواهد شد.

---

## مسیر آموزشی ۸ مرحله ای

محتوای داستان، نکات مهندسی، واژه‌نامه و راهنماهای هر ۸ مرحله از فایل‌های JSON داخل `src/content/stages/` خوانده می‌شوند:

| مرحله | عنوان فارسی | تمرکز فنی (انگلیسی) |
| :---: | :--- | :--- |
| `01` | ولتاژ، مقاومت و اولین نور الکترون‌ها | `Voltage, Resistance, Switch & LED` |
| `02` | ترانزیستور: کلیدی که خودش با برق کار می‌کند | `Transistor as an Electrical Switch` |
| `03` | گیت‌های منطقی و جادوی همه‌کارهٔ NAND | `Logic Gates & NAND Universality` |
| `04` | جمع‌کنندهٔ دودویی: اولین ماشین حساب سیلیکونی | `Half Adder, Full Adder & 4-Bit Ripple Carry` |
| `05` | حافظه و زمان: وقتی مدار می‌تواند به خاطر بسپارد | `SR Latch, D Flip-Flop & 8-Bit Register` |
| `06` | واحد حساب و منطق ۸ بیتی (ALU) | `8-Bit Arithmetic Logic Unit` |
| `07` | مینی‌پردازندهٔ ۸ بیتی و چرخهٔ Fetch-Decode-Execute | `8-Bit CPU Datapath & Control Cycle` |
| `08` | اسمبلی و پایان سفر: «HELLO WORLD» | `Assembly Loops, ASCII & HELLO WORLD` |

### نکتهٔ دقت علمی و مدل های ساده شدهٔ آموزشی

در بخش‌هایی از آزمایشگاه برای درک شهودی سریع‌تر از مدل‌های رفتاری ساده‌شده استفاده شده و این موضوع در متن مراحل نیز به دانشجو گوشزد شده است:

- **مرحلهٔ ۱:** مدل خطی تکه‌ای برای LED قرمز (`Vf = 2.0 V` ثابت، بدون منحنی نمایی دیود شاکلی و رانش حرارتی) و کلید ایده‌آل (`0 Ω` / `∞ Ω`).
- **مرحلهٔ ۲:** مدل کلیدزنی دیجیتال ایده‌آل برای N-MOSFET (`Rds(on) = 0 Ω` بالای `Vth = 2.0 V`) بدون منحنی‌های تریود/اشباع آنالوگ یا خازن‌های پارازیتی.
- **مرحلهٔ ۳ تا ۵:** گیت‌های ترکیبی بدون تأخیر انتشار (Zero Propagation Delay) و مدل‌سازی صریح حالت غیرمجاز `S=1, R=1` (`invalid_forbidden`) در لچ NOR.
- **مرحلهٔ ۶:** تفریق `SUB` از قرارداد قرض بدون علامت (`CARRY = 1` وقتی `A < B`، مشابه `x86 SUB`) پیروی می‌کند.
- **مرحلهٔ ۷ و ۸:** پردازنده دارای معماری هاروارد آموزشی ۸ بیتی با `RAM` ۳۲ بایتی (`0..31`) است و دستورهای بارگذاری (`LDI`, `MOV`, `LD`, `LDIX`) برای کوتاه‌تر شدن حلقه‌ها مستقیماً پرچم `Zero` را به‌روز می‌کنند.

---

## معماری و ساختار پوشه ها

پروژه از یک معماری سه‌لایه با اشتراک مستقیم موتور شبیه‌سازی بین فرانت‌اند و بک‌اند استفاده می‌کند:

```text
electron_to_hello_world/
├── public/
│   ├── favicon.svg
│   └── logos/
│       ├── ieee-asmu.jpg               # لوگوی انجمن علمی IEEE دانشگاه شهید مدنی آذربایجان
│       └── asmu-cultural.jpg           # لوگوی معاونت فرهنگی و اجتماعی دانشگاه
├── src/                                # فرانت‌اند (React 19 + TypeScript + Vite + Tailwind v4)
│   ├── engine/                         # موتور شبیه‌سازی و امتیازدهی قطعی (بدون وابستگی به React/DOM)
│   │   ├── circuit.ts, transistor.ts, gates.ts, adder.ts
│   │   ├── memory.ts, alu.ts, assembler.ts, cpu.ts, scoring.ts
│   ├── content/                        # برنامهٔ درسی فارسی جدا از منطق کد
│   │   ├── schema.ts
│   │   └── stages/01-*.json .. 08-*.json
│   ├── services/api.ts                 # HttpApiAdapter (پیش‌فرض) + LocalMockAdapter (حالت آفلاین آزمایشی)
│   ├── state/                          # ذخیرهٔ تنظیمات، صدای Web Audio و کش موقت پیشرفت
│   ├── components/                     # رابط کاربری IEEE Minimal Precision و ۸ آزمایشگاه SVG
│   │   ├── labs/                       # میز کار مراحل ۱ تا ۸ و نمایشگر معماری CPU
│   │   └── ui/                         # دکمه‌ها و تب‌های لمسی
│   └── __tests__/                      # تست‌های واحد موتور، محتوا و کلاینت
├── server/                             # بک‌اند Node.js + Express 5 + SQLite
│   ├── src/
│   │   ├── index.ts                    # نقطهٔ ورود سرور و پاکسازی دوره‌ای نشست‌ها
│   │   ├── app.ts                      # پیکربندی Express، CORS، Helmet، Rate Limiter و روترها
│   │   ├── config.ts                   # بارگذاری متغیرهای محیطی از .env ریشهٔ پروژه
│   │   ├── db.ts                       # اتصال node:sqlite (WAL + FK) و مایگریشن خودکار
│   │   ├── security.ts                 # هش scrypt، توکن‌های SHA-256، ماسک ایمیل و ایمن‌سازی CSV
│   │   ├── stageValidator.ts           # اعتبارسنجی ضدتقلب مراحل ۱ تا ۸ با src/engine/*
│   │   ├── seedAdmin.ts                # اسکریپت CLI ساخت/ارتقای حساب مدیر از .env
│   │   ├── middleware/auth.ts          # احراز هویت کوکی HttpOnly و کنترل نقش Admin
│   │   └── routes/                     # auth.ts, stages.ts, leaderboard.ts, admin.ts
│   └── __tests__/api.test.ts           # تست‌های یکپارچه‌سازی سرور و SQLite
├── index.html                          # سند اصلی RTL فارسی
├── vite.config.ts                      # تنظیمات Vite (base: './' و پراکسی /api -> 3001)
├── tsconfig*.json                      # پیکربندی TypeScript (app, node, server)
├── .env.example                        # الگوی متغیرهای محیطی
└── package.json                        # اسکریپت‌ها و وابستگی‌ها
```

- **لایهٔ فرانت‌اند (`src/`):** رابط کاربری RTL با فونت محلی `vazirmatn` (باندل‌شده در بیلد؛ بدون هیچ CDN خارجی) و آزمایشگاه‌های SVG.
- **موتور شبیه‌سازی مشترک (`src/engine/`):** تمام قوانین فیزیک ساده، منطق دیجیتال، اسمبلر، CPU و فرمول امتیازدهی `scoring.ts` یک‌بار به TypeScript خالص نوشته شده و هم در مرورگر و هم در `server/src/stageValidator.ts` و `server/src/routes/` اجرا می‌شود.
- **لایهٔ بک‌اند (`server/`):** سرور `Express 5` با اعتبارسنجی `Zod` و درایور داخلی **`node:sqlite` (`DatabaseSync`)** که فایل دیتابیس را بدون نیاز به کامپایل C++، پایتون یا Build Tools روی دیسک مدیریت می‌کند.

---

## پیش نیازها

- **Node.js:** نسخهٔ **`22.18+`** یا **`24+`** (تست‌شده و تأییدشده روی **`v26.15.1`**).
  - ماژول `node:sqlite` از Node `22.5` اضافه شده و اجرای مستقیم فایل‌های `.ts` توسط Node (برای `npm run server:dev` و `npm run admin:seed`) بدون فلگ اضافی در Node `>= 22.18` / `24+` فعال است. روی نسخه‌های قدیمی‌تر (`22.5` تا `22.17`) می‌توانید ابتدا `npm run server:build` و سپس `npm run server:start` را اجرا کنید.
- **npm** (همراه با Node.js نصب می‌شود)
- **Git**

> **نکتهٔ مهم دربارهٔ دیتابیس:** نیاز به نصب هیچ سرویس جداگانهٔ دیتابیس (مثل MySQL، PostgreSQL یا SQLite CLI) در ویندوز یا لینوکس نیست. **SQLite به‌صورت فایل محلی از طریق `node:sqlite` داخل خود Node.js اجرا می‌شود.**

### نصب Node.js و Git

- **در ویندوز:** می‌توانید نسخهٔ **Node.js LTS** و **Git** را از سایت رسمی [nodejs.org](https://nodejs.org/) و [git-scm.com](https://git-scm.com/) نصب کنید یا با `winget` بزنید:

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
```

- **در لینوکس (پیشنهادی با `nvm`):**

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
# ترمینال را ببندید و دوباره باز کنید، سپس:
nvm install --lts
node -v
```

و در صورت نیاز به نصب `git` روی توزیع‌های رایج:

```bash
# Ubuntu / Debian
sudo apt update && sudo apt install -y git

# Fedora
sudo dnf install -y git
```

---

## راه اندازی لوکال در ویندوز و لینوکس

### گام ۱: دریافت کد و نصب وابستگی ها

```bash
git clone https://github.com/sajjadcode00/from_electron_to_helloworld.git
cd from_electron_to_helloworld
npm install
```

> اگر در **PowerShell ویندوز** با خطای `ExecutionPolicy` برای `npm` مواجه شدید، از `npm.cmd` استفاده کنید (بخش رفع خطاها را ببینید).

### گام ۲: ساخت فایل `.env` در ریشهٔ پروژه

فایل `.env` باید دقیقاً در **ریشهٔ مخزن** (کنار `package.json`) باشد، چون `server/src/config.ts` و `server/src/seedAdmin.ts` با `import 'dotenv/config'` آن را از مسیر جاری می‌خوانند.

- **ویندوز (PowerShell):**

```powershell
Copy-Item .env.example .env
```

- **لینوکس (Bash):**

```bash
cp .env.example .env
```

### گام ۳: تنظیم و ساخت حساب مدیر (Admin)

فایل `.env` را باز کنید و دو مقدار `ADMIN_EMAIL` و `ADMIN_PASSWORD` (حداقل ۸ کاراکتر) را پر کنید:

```env
ADMIN_EMAIL=admin@gmail.com
ADMIN_PASSWORD=YourStrongPassword123
```

سپس دستور ساخت/ارتقای مدیر را اجرا کنید (فایل `./server/data/app.db` در صورت نبودن به‌صورت خودکار ساخته می‌شود):

- **ویندوز (PowerShell):**

```powershell
npm.cmd run admin:seed
```

- **لینوکس (Bash):**

```bash
npm run admin:seed
```

> **نکته:** اسکریپت `admin:seed` حتی در صورت `ALLOW_NON_GMAIL=false`، ایمیل مدیر را با اعتبارسنجی عمومی ایمیل می‌پذیرد؛ اما برای ورود کاربران عادی تا زمانی که `ALLOW_NON_GMAIL=false` باشد، فقط `@gmail.com` مجاز است.

### گام ۴: اجرای هم زمان بک اند و فرانت اند

> **هشدار مهم:** اجرای `npm run dev` به تنهایی فقط فرانت‌اند Vite را بالا می‌آورد و باعث نمایش پیام خطای **«ارتباط با سرور برقرار نشد» / «سرور در دسترس نیست»** می‌شود. برای کارکرد کامل ورود، ثبت‌نام، ذخیرهٔ امتیاز و جدول رتبه‌بندی باید **هر دو ترمینال** هم‌زمان روشن باشند.

- **ویندوز (دو تب ترمینال مجزا در VS Code / Antigravity / PowerShell):**

```powershell
# ترمینال ۱ — بک‌اند (پورت 3001)
npm.cmd run server:dev
```

```powershell
# ترمینال ۲ — فرانت‌اند (پورت 5173 با پراکسی /api به 3001)
npm.cmd run dev
```

- **لینوکس (دو تب ترمینال یا اجرای هم‌زمان در پس‌زمینه / `tmux`):**

```bash
# ترمینال ۱ — بک‌اند
npm run server:dev

# ترمینال ۲ — فرانت‌اند
npm run dev
```

یا در یک نشست لینوکس با پس‌زمینه کردن بک‌اند:

```bash
npm run server:dev &
npm run dev
```

### گام ۵: بررسی سلامت سیستم

پس از بالا آمدن هر دو سرویس، آدرس‌های زیر باید پاسخ `{"ok":true,"db":"connected",...}` برگردانند:

- مستقیم از بک‌اند: `http://localhost:3001/api/health`
- از طریق پراکسی فرانت‌اند: `http://localhost:5173/api/health`
- آدرس برنامه در مرورگر: `http://localhost:5173`

### تست روی گوشی واقعی در شبکهٔ محلی (LAN)

۱. فرانت‌اند را با `--host` اجرا کنید تا روی IP محلی سیستم در دسترس باشد:

- **ویندوز (PowerShell):**

```powershell
npm.cmd run dev -- --host
```

- **لینوکس (Bash):**

```bash
npm run dev -- --host
```

۲. چون پراکسی Vite درخواست‌های `/api` را به `http://localhost:3001` در همان کامپیوتر هدایت می‌کند، گوشی فقط به پورت `5173` متصل می‌شود.

۳. اگر روی **وای‌فای دانشگاه** قابلیت Client Isolation فعال باشد و دستگاه‌ها نتوانند یکدیگر را ببینند، با گوشی یا لپ‌تاپ یک **Hotspot** موقت بسازید و هر دو دستگاه را به آن وصل کنید.

۴. اجازهٔ موقت فایروال برای پورت `5173`:
- **ویندوز:** در اولین اجرا پاپ‌آپ **Windows Defender Firewall** را روی شبکهٔ `Private` تأیید کنید (یا از تنظیمات Firewall اجازهٔ موقت به `Node.js` روی پورت `5173` بدهید).
- **لینوکس:**
  - با `ufw`: دستور `sudo ufw allow 5173/tcp` (و پس از تست: `sudo ufw delete allow 5173/tcp`).
  - با `firewalld`: دستور `sudo firewall-cmd --add-port=5173/tcp`.

---

## رفع خطاهای رایج

| مشکل / خطا | علت محتمل | راه‌حل |
| :--- | :--- | :--- |
| پیام «ارتباط با سرور برقرار نشد» | سرور بک‌اند (`server:dev`) اجرا نشده یا روی پورتی غیر از `3001` است | ترمینال `npm run server:dev` را اجرا کنید و مطمئن شوید `PORT=3001` با `vite.config.ts` هماهنگ است |
| متغیرهای محیطی یا کلید مدیر خوانده نمی‌شوند | فایل `.env` ساخته نشده یا داخل پوشهٔ اشتباهی (مثلاً `server/.env`) قرار دارد | `.env` را از روی `.env.example` دقیقاً در **ریشهٔ پروژه** بسازید |
| خطای `running scripts is disabled` در PowerShell ویندوز | `ExecutionPolicy` سیستم روی `Restricted` است | از `npm.cmd` و `npx.cmd` به جای `npm` و `npx` استفاده کنید |
| خطای `401` و خروج فوری بعد از ورود | نشست بعد از ۴۸ ساعت منقضی شده، یا `NODE_ENV=production` روی HTTP ساده روشن است | در تست محلی بدون HTTPS مقدار `NODE_ENV=development` بگذارید تا مرورگر کوکی `Secure` را رد نکند |
| خطای `429` (`RATE_LIMITED`) | عبور از سقف درخواست‌های مجاز ورود (`10` در ۱۵ دقیقه) یا ثبت پاسخ (`60` در دقیقه) | کمی صبر کنید یا در محیط توسعه `AUTH_RATE_LIMIT_MAX` را در `.env` افزایش دهید |
| رد شدن ایمیل غیرجیمیل هنگام ثبت‌نام | تنظیم پیش‌فرض `ALLOW_NON_GMAIL=false` | با `@gmail.com` ثبت‌نام کنید یا در تست لوکال `ALLOW_NON_GMAIL=true` بگذارید |
| خطای دسترسی نوشتن SQLite در لینوکس (`SQLITE_READONLY` / `EACCES`) | نداشتن مجوز نوشتن روی پوشهٔ `server/data/` یا فایل `app.db` | مالکیت و دسترسی پوشهٔ `server/data/` را به کاربر اجراکنندهٔ Node بدهید (`chown` / `chmod`) |

---

## مرجع متغیرهای محیطی

تمام متغیرهای موجود در `.env.example` در جدول زیر مستند شده‌اند:

| نام متغیر | الزامی | پیش‌فرض / نمونه در `.env.example` | زمان اعمال | راهنمای توسعه در برابر تولید (Dev vs Prod) |
| :--- | :---: | :--- | :--- | :--- |
| `PORT` | خیر | `3001` | زمان اجرا (Backend) | پورت گوش‌دادن سرور Express؛ در لوکال با پراکسی Vite (`3001`) هماهنگ است |
| `NODE_ENV` | خیر | `development` | زمان اجرا (Backend) | در لوکال `development`؛ در سرور واقعی حتماً `production` (کوکی `Secure` را فعال می‌کند) |
| `DATABASE_PATH` | خیر | `./server/data/app.db` | زمان اجرا (Backend) | مسیر فایل SQLite؛ در پروداکشن ترجیحاً مسیر ثابت بیرون از پوشهٔ کد قابل‌بازنویسی بگذارید |
| `CORS_ORIGIN` | خیر | `http://localhost:5173` | زمان اجرا (Backend) | دامنهٔ مجاز فرانت‌اند (مثل `https://lab.example.ir`؛ قابل تفکیک با کاما) |
| `TRUST_PROXY` | خیر | `false` | زمان اجرا (Backend) | در لوکال `false`؛ پشت Nginx / Caddy حتماً `true` تا IP واقعی در Rate Limiter خوانده شود |
| `ALLOW_NON_GMAIL` | خیر | `false` | زمان اجرا (Backend) | برای محدودیت `@gmail.com` مقدار `false`؛ برای تست با دامنه‌های دیگر `true` |
| `ADMIN_EMAIL` | برای Seed | خالی | زمان اجرای `admin:seed` | ایمیل حساب مدیر برای ساخت یا ارتقای دسترسی Admin |
| `ADMIN_PASSWORD` | برای Seed | خالی | زمان اجرای `admin:seed` | رمز عبور مدیر (حداقل ۸ کاراکتر)؛ پس از Seed روی سرور می‌توان در `.env` نگه نداشت یا امن نگهداری کرد |
| `VITE_APP_URL` | خیر | `http://localhost:5173` | **زمان بیلد (Build-time)** | آدرس عمومی اپلیکیشن برای تولید QR Code کارت اتمام (در نبودنش به `origin+pathname` برمی‌گردد) |
| `VITE_API_BASE_URL` | خیر | `/api` | **زمان بیلد (Build-time)** | پیشوند آدرس API در فرانت‌اند؛ در دیپلوی هم‌دامنه `/api` باقی می‌ماند |

> **نکتهٔ مهم دربارهٔ متغیرهای `VITE_*`:** مقادیر `VITE_APP_URL` و `VITE_API_BASE_URL` (و همچنین فلگ اختیاری تست آفلاین `VITE_USE_MOCK_API=true`) **هنگام اجرای `npm run build`** در فایل‌های استاتیک `dist/` جاسازی می‌شوند و پس از بیلد با تغییر `.env` عوض نمی‌شوند.

*(متغیرهای اختیاری اضافی پشتیبانی‌شده در `server/src/config.ts` برای تنظیم Rate Limit: `AUTH_RATE_LIMIT_MAX=10`، `SUBMIT_RATE_LIMIT_MAX=60` و `GENERAL_RATE_LIMIT_MAX=200`.)*

---

## اسکریپت ها و تست ها

فهرست دقیق اسکریپت‌های تعریف‌شده در `package.json`:

| اسکریپت | دستور واقعی | کاربرد |
| :--- | :--- | :--- |
| `npm run dev` | `vite` | اجرای سرور توسعهٔ فرانت‌اند روی پورت `5173` با پراکسی `/api` |
| `npm run build` | `tsc -b && vite build` | کامپایل TypeScript فرانت‌اند و ساخت خروجی استاتیک نهایی در `dist/` |
| `npm run preview` | `vite preview` | پیش‌نمایش لوکال خروجی بیلدشدهٔ `dist/` |
| `npm run typecheck` | `tsc --noEmit` (روی `app`، `node` و `server`) | بررسی خطاهای تایپ در کل پروژه (فرانت‌اند، کانفیگ Vite و بک‌اند) |
| `npm run test` | `vitest run` | اجرای تمام تست‌های واحد و یکپارچه‌سازی (شامل `src/__tests__` و `server/__tests__`) |
| `npm run lint` | `oxlint` | بررسی کیفیت کد و قوانین React/TypeScript با `oxlint` |
| `npm run server:dev` | `node --watch server/src/index.ts` | اجرای سرور بک‌اند در حالت توسعه با راه‌اندازی مجدد خودکار |
| `npm run server:build` | `tsc -p tsconfig.server.json` | کامپایل TypeScript بک‌اند و `src/engine/` به جاوااسکریپت در `dist-server/` |
| `npm run server:start` | `node dist-server/server/src/index.js` | اجرای نسخهٔ کامپایل‌شدهٔ سرور برای محیط پروداکشن |
| `npm run server:test` | `vitest run server/__tests__` | اجرای اختصاصی تست‌های یکپارچه‌سازی سرور و SQLite |
| `npm run admin:seed` | `node server/src/seedAdmin.ts` | ساخت یا ارتقای حساب مدیر از روی `ADMIN_EMAIL` و `ADMIN_PASSWORD` در `.env` |

---

## راهنمای دیپلوی روی سرور لینوکس

برای راه‌اندازی نهایی روی یک سرور VPS لینوکس (با Nginx یا Caddy روی یک دامنهٔ واحد و HTTPS):

### ۱. بیلد نسخهٔ تولید (Production Build)

ابتدا فایل `.env` سرور را تنظیم کنید (از جمله `VITE_APP_URL=https://your-domain.ir` و `VITE_API_BASE_URL=/api` **پیش از** بیلد فرانت‌اند):

```bash
npm ci
npm run build
npm run server:build
```

خروجی فرانت‌اند در `dist/` و خروجی بک‌اند در `dist-server/` تولید می‌شود.

### ۲. اجرای پایدار بک اند (`systemd` یا `pm2`)

نمونهٔ مینیمال با **`pm2`**:

```bash
pm2 start dist-server/server/src/index.js --name ieee-hello-world-api
pm2 save
```

یا نمونهٔ سرویس **`systemd`** در `/etc/systemd/system/ieee-hello-world.service`:

```ini
[Unit]
Description=From Electron to Hello World API Server
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/electron-to-hello-world
EnvironmentFile=/var/www/electron-to-hello-world/.env
ExecStart=/usr/bin/node dist-server/server/src/index.js
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

### ۳. Reverse Proxy و HTTPS (Nginx / Caddy)

سرو کردن هم‌زمان فایل‌های استاتیک `dist/` و پراکسی کردن `/api` به پورت بک‌اند (`3001`) زیر **یک دامنهٔ واحد با HTTPS** الزامی است تا:
- کوکی‌های `HttpOnly; Secure` در `NODE_ENV=production` بدون خطا ارسال شوند،
- لینک QR Code کارت اتمام از هر گوشی به‌درستی باز شود،
- و بستر آمادهٔ گام ۶ (PWA / Service Worker) باشد.

نمونهٔ **`Caddyfile`** (دریافت خودکار گواهی HTTPS):

```text
lab.example.ir {
    encode gzip

    handle /api/* {
        reverse_proxy 127.0.0.1:3001
    }

    handle {
        root * /var/www/electron-to-hello-world/dist
        try_files {path} /index.html
        file_server
    }
}
```

نمونهٔ **`Nginx`** (در بلاک `server` دارای SSL روی پورت `443`):

```nginx
server {
    listen 443 ssl http2;
    server_name lab.example.ir;

    # ssl_certificate /etc/letsencrypt/live/lab.example.ir/fullchain.pem;
    # ssl_certificate_key /etc/letsencrypt/live/lab.example.ir/privkey.pem;

    root /var/www/electron-to-hello-world/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### ۴. متغیرهای محیطی حیاتی در پروداکشن

```env
PORT=3001
NODE_ENV=production
DATABASE_PATH=/var/lib/ieee-hello-world/app.db
CORS_ORIGIN=https://lab.example.ir
TRUST_PROXY=true
ALLOW_NON_GMAIL=false
VITE_APP_URL=https://lab.example.ir
VITE_API_BASE_URL=/api
```

### ۵. ماندگاری SQLite و بکاپ گیری ایمن

- فایل دیتابیس به‌طور پیش‌فرض در `./server/data/app.db` ساخته می‌شود. در پروداکشن `DATABASE_PATH` را روی مسیری خارج از پوشه‌های بازنویسی‌شوندهٔ دیپلوی (مثلاً `/var/lib/ieee-hello-world/app.db`) قرار دهید تا در آپدیت‌های بعدی پاک نشود.
- سرور به‌طور پیش‌فرض حالت `PRAGMA journal_mode = WAL` را فعال می‌کند؛ بنابراین داده‌های جدید موقتاً در فایل‌های `app.db-wal` و `app.db-shm` هم نگهداری می‌شوند.
- **هشدار:** هرگز وقتی سرور روشن است، تنها با یک `cp app.db` ساده از فایل دیتابیس کپی نگیرید (ممکن است بخشی از تراکنش‌ها در `-wal` جا بماند یا فایل ناسازگار شود). برای بکاپ‌گیری مطمئن یا سرویس را لحظه‌ای متوقف کنید، یا از دستور آنلاین `.backup` در SQLite استفاده نمایید:

```bash
sqlite3 /var/lib/ieee-hello-world/app.db ".backup '/var/backups/ieee-app-$(date +%F).db'"
```

### ۶. چک لیست نهایی قبل از انتشار

- [ ] اجرای `npm run admin:seed` روی سرور تولید با `ADMIN_EMAIL` و `ADMIN_PASSWORD` قوی.
- [ ] تأیید پاسخ `200` از `https://your-domain.ir/api/health` (`{"ok":true,"db":"connected"}`).
- [ ] تست کامل ثبت‌نام، ورود، ثبت حداقل یک مرحله، مشاهدهٔ جدول امتیازات، دانلود CSV از پنل مدیریت و اسکن QR Code روی کارت PNG.
- [ ] حذف تمام حساب‌های آزمایشی از طریق دکمهٔ پاکسازی اکانت‌های تستی در پنل مدیریت (`مدیریت`).
- [ ] اطمینان از این‌که فایل‌های `.env` و `server/data/*.db*` در `.gitignore` هستند و در `git status` دیده نمی‌شوند.

---

## امنیت و حریم خصوصی

- **هش رمز عبور:** تمام رمزهای عبور با `crypto.scrypt` و نمک تصادفی ۱۶ بایتی اختصاصی هر کاربر هش شده و با `crypto.timingSafeEqual` بررسی می‌شوند؛ هیچ رمز عبور متنی در دیتابیس، `localStorage` یا لاگ‌ها ذخیره نمی‌شود.
- **نشست ۴۸ ساعته:** توکن تصادفی ۳۲ بایتی در کوکی `HttpOnly; SameSite=Lax` (`ethw_session`) قرار می‌گیرد و سمت سرور فقط هش `SHA-256` آن با انقضای `48` ساعت نگهداری می‌شود.
- **ضدتقلب سمت سرور:** امتیاز مراحل و کدهای اسمبلی مستقیماً در بک‌اند از طریق `src/engine/` اعتبارسنجی و محاسبه می‌شوند و مقادیر جعلی ارسالی از کلاینت نادیده گرفته می‌شوند.
- **پوشاندن ایمیل در رتبه‌بندی عمومی:** در جدول عمومی فقط نام نمایشی و ایمیل پوشانده‌شده (مثل `saj***@gmail.com`) نمایش داده می‌شود.
- **محدودیت نرخ (Rate Limiting) و هدرهای امنیتی:** استفاده از `helmet`، محدودسازی درخواست روی `/api/auth/login` و `/api/auth/register` (`10` درخواست در ۱۵ دقیقه)، ثبت پاسخ (`60` در دقیقه) و کلی API (`200` در دقیقه).
- **خروجی CSV ایمن:** تمام سلول‌های شروعی با `=`, `+`, `-`, `@`, `\t`, `\r` برای جلوگیری از Formula Injection با پیشوند `'` خنثی‌سازی شده و فایل با BOM (`\uFEFF`) برای نمایش درست فارسی در Excel خروجی گرفته می‌شود.

---

## ویرایش محتوا و همکاری تیمی

### ویرایش متن مراحل آموزشی

تمام داستان‌ها، اهداف، راهنماها و واژه‌نامه‌های فارسی بدون تغییر کد TypeScript در فایل‌های زیر قرار دارند:

```text
src/content/stages/01-voltage-led.json
...
src/content/stages/08-hello-world-cpu.json
```

پس از ویرایش هر فایل JSON، حتماً دستور زیر را اجرا کنید تا ساختار آن با `src/content/schema.ts` بررسی شود:

```bash
npm run test
```

### اصول همکاری در Git

- پیش از شروع کار حتماً `git pull` بگیرید و روی شاخهٔ جداگانه یا با هماهنگی روی فایل‌های مشترک (مثل `src/App.tsx` یا `package.json`) کار کنید.
- **هرگز** فایل‌های `.env`، `server/data/` یا فایل‌های `*.db` / `*.db-wal` / `*.db-shm` را Commit نکنید.

---

## مشارکت و انتساب

- **طراحی، توسعه و راهبری علمی:** **انجمن علمی IEEE** دانشگاه شهید مدنی آذربایجان
- **حمایت و همکاری:** **معاونت فرهنگی و اجتماعی دانشگاه شهید مدنی آذربایجان**

> در حال حاضر فایل `LICENSE` در ریشهٔ مخزن تعریف نشده است. پیش از انتشار یا استفادهٔ تجاری، وضعیت لایسنس مخزن را با تیم اجرایی پروژه هماهنگ کنید.
