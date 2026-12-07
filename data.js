// Generated from the kit; Persian text is verbatim. Plain data.
export const LOG_HEADERS = [
  "date",
  "name",
  "channel",
  "city",
  "solo_or_firm",
  "clients_count",
  "charge_per_client_toman",
  "tools",
  "top_pains",
  "late_fee_story",
  "doc_chasing_method",
  "pays_for_software_toman",
  "pilot_interest(yes/no/maybe)",
  "price_ok_toman",
  "price_too_high_toman",
  "referrals",
  "notes"
];

export const FACT_KEYS = [
  "date",
  "name",
  "channel",
  "city",
  "solo_or_firm",
  "clients_count",
  "charge_per_client_toman",
  "tools",
  "top_pains",
  "late_fee_story",
  "doc_chasing_method",
  "pays_for_software_toman",
  "pilot_interest",
  "price_ok_toman",
  "price_too_high_toman",
  "referrals",
  "notes",
  "pain_rating"
];

export const GROUPS = [
  {
    "id": 1,
    "title": "درباره‌ی خودشان",
    "minutes": "۳ دقیقه"
  },
  {
    "id": 2,
    "title": "روال ماهانه و مهلت‌ها",
    "minutes": "۵ دقیقه"
  },
  {
    "id": 3,
    "title": "گرفتن مدارک",
    "minutes": "۴ دقیقه"
  },
  {
    "id": 4,
    "title": "ابزارها",
    "minutes": "۴ دقیقه"
  },
  {
    "id": 5,
    "title": "کارهای وقت‌گیر",
    "minutes": "۲ دقیقه"
  },
  {
    "id": 6,
    "title": "جمع‌بندی",
    "minutes": "۲ دقیقه"
  }
];

export const QUESTIONS = [
  {
    "n": 1,
    "group": 1,
    "text": "الان تقریباً برای چند تا مشتری کار می‌کنید؟ چه جور کسب‌وکارهایی هستند؟",
    "key": false,
    "fields": [
      "clients_count"
    ]
  },
  {
    "n": 2,
    "group": 1,
    "text": "تنها کار می‌کنید یا همکار هم دارید؟",
    "key": false,
    "fields": [
      "solo_or_firm"
    ]
  },
  {
    "n": 3,
    "group": 1,
    "text": "از هر مشتری ماهی چقدر می‌گیرید؟ آخرین مشتری جدیدتون چقدر پرداخت کرد؟",
    "key": false,
    "fields": [
      "charge_per_client_toman"
    ]
  },
  {
    "n": 4,
    "group": 2,
    "text": "ماه گذشته رو برام تعریف کنید، از اول ماه تا وقتی لیست بیمه رو فرستادید. چه کارهایی کردید و به چه ترتیبی؟",
    "key": false,
    "fields": []
  },
  {
    "n": 5,
    "group": 2,
    "text": "آخرین باری که کاری دیر شد کی بود؟ چی بود و چرا دیر شد؟",
    "key": false,
    "fields": []
  },
  {
    "n": 6,
    "group": 2,
    "text": "تا حالا بابت دیر ارسال لیست تأمین اجتماعی یا اظهارنامه جریمه شدید؟ آخرین بار کی بود؟ چقدر شد و کی پرداخت کرد، شما یا مشتری؟",
    "key": false,
    "fields": [
      "late_fee_story"
    ]
  },
  {
    "n": 7,
    "group": 2,
    "text": "مهلت‌ها رو چطور یادتون می‌مونه؟ آخرین مهلتی که نزدیک بود از دستتون بره کدام بود؟",
    "key": false,
    "fields": []
  },
  {
    "n": 8,
    "group": 3,
    "text": "مدارک رو چطور از مشتری‌ها می‌گیرید؟ بله، واتساپ، تلگرام، کاغذ، ایمیل؟",
    "key": false,
    "fields": [
      "doc_chasing_method"
    ]
  },
  {
    "n": 9,
    "group": 3,
    "text": "آخرین باری که مشتری مدارکش رو دیر داد کی بود؟ چند بار بهش یادآوری کردید و از چه راهی؟",
    "key": true,
    "fields": []
  },
  {
    "n": 10,
    "group": 3,
    "text": "وقتی ده تا مشتری دارید، چطور می‌فهمید کی مدارکش رو داده و کی هنوز نه؟ لیست یا اکسل دارید؟",
    "key": false,
    "fields": []
  },
  {
    "n": 11,
    "group": 4,
    "text": "دفاتر و لیست بیمه رو با چه نرم‌افزاری انجام می‌دید؟ برای یادآوری و پیگیری چی؟",
    "key": false,
    "fields": [
      "tools"
    ]
  },
  {
    "n": 12,
    "group": 4,
    "text": "سالی تقریباً چقدر بابت نرم‌افزار یا ابزار پول می‌دید؟ آخرین ابزاری که خریدید یا امتحان کردید چی بود و چرا کنارش گذاشتید یا نگه داشتید؟",
    "key": false,
    "fields": [
      "pays_for_software_toman"
    ]
  },
  {
    "n": 13,
    "group": 4,
    "text": "چک‌های مشتری‌ها رو چطور دنبال می‌کنید؟ آخرین بار که چکی از قلم افتاد کی بود؟",
    "key": false,
    "fields": []
  },
  {
    "n": 14,
    "group": 5,
    "text": "توی یک ماه معمولی، کدام کار بیشترین وقتتون رو می‌گیره و دوست دارید نباشه؟",
    "key": true,
    "fields": [
      "top_pains",
      "pain_rating"
    ]
  },
  {
    "n": 15,
    "group": 5,
    "text": "آخرین بار کی بود که با خودتون گفتید «کاش این کار خودش انجام می‌شد»؟ چه کاری بود؟",
    "key": false,
    "fields": []
  },
  {
    "n": 16,
    "group": 6,
    "text": "اگه ۳ ماه امتحانی داشته باشه، حاضرید امتحانش کنید؟",
    "key": true,
    "fields": [
      "pilot_interest"
    ]
  },
  {
    "n": 17,
    "group": 6,
    "text": "چه قیمتی ماهانه براتون بی‌فکر می‌شه؟ و از چه قیمتی دیگه گرون می‌شه؟ (هر دو را بپرسم و عدد را بنویسم.)",
    "key": true,
    "fields": [
      "price_ok_toman",
      "price_too_high_toman"
    ]
  },
  {
    "n": 18,
    "group": 6,
    "text": "دو تا حسابدار دیگه رو می‌شناسید که بشه باهاشون حرف زد؟ اگه راحتید، معرفی‌ام کنید.",
    "key": false,
    "fields": [
      "referrals"
    ]
  }
];

export const SHORT = [14, 9, 16, 17, 18];
export const ORDER = [...SHORT, ...QUESTIONS.map((q) => q.n).filter((n) => !SHORT.includes(n))];

export const FOLLOWUPS = [
  "«آخرین بار کی بود؟»",
  "«چطور حلش کردید؟»",
  "«بعدش چی شد؟»",
  "«یه نمونه‌ی مشخص می‌گید؟»",
  "«چقدر طول کشید؟»"
];

export const BEFORE_START = "قبل از شروع: اجازه بگیرم یادداشت بردارم. اسم مشتری‌هایشان را نمی‌پرسم. اگر حرف از ایده‌ی ابزار شد، می‌گویم «آخر صحبت می‌گم».";

export const MAIN_RULE = "قانون اصلی: درباره‌ی گذشته و کارهایی که واقعاً کرده‌اند بپرسم، نه درباره‌ی نظرشان. بعد از هر جواب یکی از این‌ها را بگویم:";

export const DONT_DO = [
  "ایده را زود نگویم. تا ۳ دقیقه‌ی آخر فقط گوش می‌دهم.",
  "نپرسم «اگه همچین ابزاری بود استفاده می‌کردید؟». همه می‌گویند آره، و این جواب هیچ ارزشی ندارد.",
  "جواب کلی را قبول نکنم. «همیشه مشکل داریم» یعنی هنوز نمونه‌ی مشخصی نشنیده‌ام. می‌پرسم «آخرین بار کی بود؟».",
  "از ابزار تعریف نکنم و از خودم دفاع نکنم. اگر گفتند «به درد من نمی‌خوره»، می‌پرسم چرا و یادداشت می‌کنم.",
  "بعد از جواب «شاید» یا «جالبه»، آن را علاقه حساب نکنم. فقط قبول پایلوت یا یک عدد قیمت یا معرفی یک حسابدار دیگر یعنی علاقه‌ی واقعی."
];

export const PITCH = "من دارم یه ابزار تحت وب برای حسابدارها بررسی می‌کنم. لیست مشتری‌ها و مهلت‌های ماهانه‌ی بیمه و مالیات توش هست، و پیگیری مدارک از مشتری‌ها رو هم انجام می‌ده، یعنی یادآوری می‌فرسته و می‌بینید کی داده و کی نه.\nمؤدیان رو نمی‌فرسته و جای نرم‌افزار حسابداری شما رو نمی‌گیره.";

export const RULE_AFTER_5 = "بعد از ۵ مصاحبه: ادامه می‌دهم فقط اگر دست‌کم ۳ نفر پیگیری مدارک یا ردیابی مهلت‌ها را جزو ۳ درد اصلی‌شان بدانند و برای آن یک نمونه‌ی تازه و مشخص تعریف کنند (مثلاً «ماه پیش فلان مشتری مدارکش رو ۲۰ روز دیر داد»). کمتر از ۳ نفر یعنی توقف یا تغییر مسیر، قبل از ساختن هر چیز.";

export const RULE_AFTER_10 = "بعد از ۱۰ مصاحبه: دمو قابل کلیک می‌سازم فقط اگر دست‌کم ۵ نفر دردشان شدید بوده (نمونه‌ی مشخص، هزینه یا جریمه یا وقت زیاد) و دست‌کم ۳ نفر بگویند پایلوت را قبول می‌کنند، با هر قیمتی. در غیر این صورت متوقف می‌شوم یا مسیر را عوض می‌کنم.";

export const OPENERS = [
  {
    "id": "A1",
    "title": "معرفی از طریق دوست",
    "copies": [
      {
        "label": "کپی برای دوستم",
        "text": "سلام [اسم]. یه خواهش کوچیک دارم. دارم تحقیق می‌کنم که حسابدارها توی کارشون با چه مشکل‌هایی روبه‌رو هستند. حسابدار شما رو می‌شناسید؟ اگه راحتید، این پیام رو براش بفرستید یا منو بهش معرفی کنید:\n\n«سلام، من رامین هستم، برنامه‌نویس ساکن مشهد. دارم می‌بینم حسابدارهایی که برای چند تا کسب‌وکار کوچیک کار می‌کنند، ماهشون چطور می‌گذره، از مدارک گرفتن تا لیست بیمه و مالیات. برای همین یه مشورت ۵ دقیقه‌ای از شما می‌خوام، تلفنی یا حضوری، هر وقت براتون راحته. چیزی نمی‌فروشم و فقط می‌خوام از تجربه‌تون یاد بگیرم. اگه بشه، ممنون می‌شم.»\n\nاگه مایل نبودند هم مشکلی نیست، فقط بگید."
      },
      {
        "label": "کپی پیام حسابدار",
        "text": "سلام، من رامین هستم، برنامه‌نویس ساکن مشهد. دارم می‌بینم حسابدارهایی که برای چند تا کسب‌وکار کوچیک کار می‌کنند، ماهشون چطور می‌گذره، از مدارک گرفتن تا لیست بیمه و مالیات. برای همین یه مشورت ۵ دقیقه‌ای از شما می‌خوام، تلفنی یا حضوری، هر وقت براتون راحته. چیزی نمی‌فروشم و فقط می‌خوام از تجربه‌تون یاد بگیرم. اگه بشه، ممنون می‌شم."
      }
    ]
  },
  {
    "id": "A2",
    "title": "پیام دیوار",
    "copies": [
      {
        "label": "کپی",
        "text": "سلام، وقتتون بخیر. من رامین هستم، برنامه‌نویس ساکن مشهد. آگهی خدمات حسابداری شما رو دیدم. دارم تحقیق می‌کنم که حسابدارهای مستقل و دفترهای کوچیک کارشون رو چطور پیش می‌برند. برای همین به مشورت یه حسابدار باتجربه نیاز دارم. می‌تونم ۵ دقیقه از وقتتون رو بگیرم؟ تلفنی یا حضوری، هر طور که براتون راحت‌تره. چیزی نمی‌فروشم و فقط سؤال دارم."
      }
    ]
  },
  {
    "id": "A3",
    "title": "دفتر از روی نقشه (پیام یا تماس)",
    "copies": [
      {
        "label": "کپی",
        "text": "سلام، رامین هستم، برنامه‌نویس ساکن مشهد. شماره‌ی دفترتون رو از نشان یا بلد پیدا کردم. دارم تحقیق می‌کنم که دفترهای حسابداری با مشتری‌های کوچیک چطور کار می‌کنند. یه مشورت ۵ دقیقه‌ای از شما می‌خوام. چیزی نمی‌فروشم."
      }
    ]
  },
  {
    "id": "walkin",
    "title": "مراجعه‌ی حضوری",
    "copies": [
      {
        "label": "کپی",
        "text": "سلام، وقتتون بخیر. من برنامه‌نویسم و دارم تحقیق می‌کنم که حسابدارها کارشون رو چطور انجام می‌دن. چیزی نمی‌فروشم.\nاگه ۵ دقیقه وقت دارید، می‌خوام باهاتون مشورت کنم. اگه الان سرتون شلوغه، بگید کی برگردم."
      }
    ]
  }
];

export const FIELDS = {
  "date": {
    "label": "تاریخ",
    "type": "date"
  },
  "name": {
    "label": "نام",
    "type": "text"
  },
  "channel": {
    "label": "راه آشنایی",
    "type": "choice",
    "options": [
      [
        "divar",
        "دیوار"
      ],
      [
        "referral",
        "معرفی"
      ],
      [
        "map",
        "نقشه"
      ],
      [
        "walkin",
        "حضوری"
      ]
    ]
  },
  "city": {
    "label": "شهر",
    "type": "text"
  },
  "solo_or_firm": {
    "label": "تنها یا دفتر",
    "type": "choice",
    "options": [
      [
        "solo",
        "تنها"
      ],
      [
        "firm",
        "دفتر"
      ]
    ]
  },
  "clients_count": {
    "label": "تعداد مشتری",
    "type": "number"
  },
  "charge_per_client_toman": {
    "label": "ماهی از هر مشتری (تومان)",
    "type": "number",
    "toman": true
  },
  "tools": {
    "label": "ابزارها",
    "type": "text"
  },
  "top_pains": {
    "label": "دردهای اصلی",
    "type": "longtext"
  },
  "late_fee_story": {
    "label": "ماجرای جریمه‌ی دیرکرد",
    "type": "longtext"
  },
  "doc_chasing_method": {
    "label": "روش پیگیری مدارک",
    "type": "text"
  },
  "pays_for_software_toman": {
    "label": "هزینه‌ی سالانه‌ی نرم‌افزار (تومان)",
    "type": "number",
    "toman": true
  },
  "pilot_interest": {
    "label": "پایلوت",
    "type": "choice",
    "options": [
      [
        "yes",
        "بله"
      ],
      [
        "maybe",
        "شاید"
      ],
      [
        "no",
        "نه"
      ]
    ]
  },
  "price_ok_toman": {
    "label": "قیمت بی‌فکر",
    "type": "number",
    "toman": true
  },
  "price_too_high_toman": {
    "label": "قیمت گران",
    "type": "number",
    "toman": true
  },
  "referrals": {
    "label": "معرفی حسابدار دیگر",
    "type": "text"
  },
  "notes": {
    "label": "یادداشت کلی",
    "type": "longtext"
  },
  "pain_rating": {
    "label": "شدت درد",
    "type": "choice",
    "options": [
      [
        "strong",
        "قوی"
      ],
      [
        "medium",
        "متوسط"
      ],
      [
        "weak",
        "ضعیف"
      ]
    ]
  }
};

export const PAIN_HELP = "قوی: پیگیری مدارک یا مهلت‌ها جزو ۳ درد اصلی است، نمونه‌ی تازه و مشخص دارد، و هزینه یا جریمه یا وقت زیادی گرفته. متوسط: جزو ۳ درد اصلی است و نمونه‌ی تازه دارد. ضعیف: بقیه‌ی حالت‌ها.";

export const STATUS_LABELS = {
  "new": "پیام نداده‌ام",
  "messaged": "پیام دادم",
  "booked": "قرار شد",
  "done": "انجام شد",
  "declined": "نپذیرفت"
};

export const SEED = [
  {
    "id": "divar-1",
    "title": "حسابدارم آماده همکاری پاره وقت یاتمام وقت",
    "area": "ادیب نیشابوری",
    "priority": "A",
    "link": "https://divar.ir/v/waNoYzJt"
  },
  {
    "id": "divar-3",
    "title": "گارانتی صفر تا صد مالیات برای کسب و کارهای کوچک",
    "area": "حرم مطهر",
    "priority": "A",
    "link": "https://divar.ir/v/waIQEfwE"
  },
  {
    "id": "divar-4",
    "title": "سامانه مودیان-اظهارنامه-ثبت شرکت-قولنامه-جواز کسب",
    "area": "ایثارگران",
    "priority": "A",
    "link": "https://divar.ir/v/ga5-_6pD"
  },
  {
    "id": "divar-7",
    "title": "ارسال اظهارنامه معاملات فصلی",
    "area": "عیدگاه",
    "priority": "A",
    "link": "https://divar.ir/v/waUol4ES"
  },
  {
    "id": "divar-8",
    "title": "کاهش قانونی مالیات اصناف وکسبه",
    "area": "اقبال",
    "priority": "A",
    "link": "https://divar.ir/v/waCQ6Htm"
  },
  {
    "id": "divar-16",
    "title": "امور مالیاتی اظهارنامه،سامانه مودیان و مشاوره",
    "area": "سجاد شهر",
    "priority": "A",
    "link": "https://divar.ir/v/gaXyR9xL"
  },
  {
    "id": "divar-20",
    "title": "جویای کار مدیریت مالی و مشاور پاره وقت",
    "area": "عامل",
    "priority": "A",
    "link": "https://divar.ir/v/ga-Xaxql"
  },
  {
    "id": "divar-24",
    "title": "خدمات مالی، مالیاتی و حسابرسی",
    "area": "شهرک امام هادی",
    "priority": "A",
    "link": "https://divar.ir/v/ga3_BC2m"
  },
  {
    "id": "divar-25",
    "title": "انجام امور مالی و مالیاتی کسب‌وکارها",
    "area": "الهیه",
    "priority": "A",
    "link": "https://divar.ir/v/ga3rki3h"
  },
  {
    "id": "divar-27",
    "title": "ارسال لیست بیمه و مالیات حقوق (دورکار)",
    "area": "سعد آباد",
    "priority": "A",
    "link": "https://divar.ir/v/gaxHXUgC"
  },
  {
    "id": "divar-5",
    "title": "حسابرسی مشاورمالیاتی سامانه مودیان کارت بازرگانی",
    "area": "هنرستان",
    "priority": "B",
    "link": "https://divar.ir/v/ga8aKR-l"
  },
  {
    "id": "divar-6",
    "title": "مشاوره مالی",
    "area": "هنرستان",
    "priority": "B",
    "link": "https://divar.ir/v/waKMpLKs"
  },
  {
    "id": "divar-9",
    "title": "مالیات خود را کاهش دهید",
    "area": "ارشاد",
    "priority": "B",
    "link": "https://divar.ir/v/waLc7Gvt"
  },
  {
    "id": "divar-10",
    "title": "بررسی و برطرف کردن حساب های مالی و دارایی",
    "area": "کلاهدوز",
    "priority": "B",
    "link": "https://divar.ir/v/waPA9ZVz"
  },
  {
    "id": "divar-14",
    "title": "تنظیم صورتهای مالی",
    "area": "نوید",
    "priority": "B",
    "link": "https://divar.ir/v/ga93eECG"
  },
  {
    "id": "divar-18",
    "title": "مشاور مالیاتی ومالی",
    "area": "وکیل‌آباد",
    "priority": "B",
    "link": "https://divar.ir/v/ga6H6-iJ"
  },
  {
    "id": "divar-19",
    "title": "تنظیم اظهارنامه مالیاتی مشاغل و تبصره ماده ۱۰۰",
    "area": "سناباد",
    "priority": "B",
    "link": "https://divar.ir/v/gavH3FKI"
  },
  {
    "id": "divar-21",
    "title": "مشاور مالی و مالیاتی",
    "area": "سعد آباد",
    "priority": "B",
    "link": "https://divar.ir/v/ga97FHdc"
  },
  {
    "id": "divar-22",
    "title": "اظهارنامه مالیاتی",
    "area": "سید رضی",
    "priority": "B",
    "link": "https://divar.ir/v/ga9npOmX"
  },
  {
    "id": "divar-23",
    "title": "اظهارنامه",
    "area": "سناباد",
    "priority": "B",
    "link": "https://divar.ir/v/ga8fx7vX"
  },
  {
    "id": "divar-28",
    "title": "اظهارنامه اشخاص‌حقیقی ، تبصره ۱۰۰ و مشاوره رایگان",
    "area": "کوثر",
    "priority": "B",
    "link": "https://divar.ir/v/gaxX10O3"
  },
  {
    "id": "divar-2",
    "title": "حسابداربامجوز میخوای فقط شهر محک(نماینده رسمی محک)",
    "area": "احمدآباد",
    "priority": "S",
    "link": "https://divar.ir/v/waU4kDH_"
  },
  {
    "id": "divar-11",
    "title": "نرم افزار ارسال فاکتور در سامانه مودیان",
    "area": "راهنمایی",
    "priority": "S",
    "link": "https://divar.ir/v/waScoeMJ"
  },
  {
    "id": "divar-13",
    "title": "نرم افزار دشت ویژه همه شغل ها",
    "area": "آیت الله خامنه‌ای",
    "priority": "S",
    "link": "https://divar.ir/v/waFQrrO2"
  },
  {
    "id": "divar-26",
    "title": "نرم افزار سامانه مودیان مالیاتی بلوط",
    "area": "راهنمایی",
    "priority": "S",
    "link": "https://divar.ir/v/gaxUgYio"
  },
  {
    "id": "divar-12",
    "title": "گزارش حسابرسی و صورت‌های مالی شرایط ویژه و رقابتی",
    "area": "زیبا شهر",
    "priority": "C",
    "link": "https://divar.ir/v/waQQWNLe"
  },
  {
    "id": "divar-15",
    "title": "گزارش صورتهای مالی دریافت تسهیلات",
    "area": "فردوسی",
    "priority": "C",
    "link": "https://divar.ir/v/waEgXlZV"
  },
  {
    "id": "divar-17",
    "title": "حسابرسی رسمی با ثبت در سامانه پردیس",
    "area": "سعد آباد",
    "priority": "C",
    "link": "https://divar.ir/v/gaGOCVAS"
  },
  {
    "id": "divar-29",
    "title": "حسابرسی داخلی و بررسی قبل از رسیدگی مالیاتی",
    "area": "هنرستان",
    "priority": "C",
    "link": "https://divar.ir/v/gaLFcZv-"
  },
  {
    "id": "divar-30",
    "title": "توبه نامه صدور وتنظیم ومعتبرترین",
    "area": "مصلی",
    "priority": "X",
    "link": "https://divar.ir/v/QZuXdMfQ"
  }
];
