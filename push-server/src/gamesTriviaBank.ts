// Bilingual original prompts with source links. Keep IDs and order stable for active rooms.
export const TRIVIA_BANK = {
  "islamic": {
    "easy": [
      {
        "id": "islamic-easy-01",
        "prompt": {
          "en": "Which surah opens the Qur’an?",
          "ar": "ما أول سورة في المصحف؟"
        },
        "choices": [
          {
            "en": "An-Nas",
            "ar": "الناس"
          },
          {
            "en": "Al-Ikhlas",
            "ar": "الإخلاص"
          },
          {
            "en": "Al-Fil",
            "ar": "الفيل"
          },
          {
            "en": "Al-Fatihah",
            "ar": "الفاتحة"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 1:1",
        "sourceUrl": "https://quran.com/1/1"
      },
      {
        "id": "islamic-easy-02",
        "prompt": {
          "en": "Which surah is last in the Mushaf?",
          "ar": "ما آخر سورة في المصحف؟"
        },
        "choices": [
          {
            "en": "Al-Falaq",
            "ar": "الفلق"
          },
          {
            "en": "An-Nas",
            "ar": "الناس"
          },
          {
            "en": "Al-Fatiha",
            "ar": "الفاتحة"
          },
          {
            "en": "Al-Asr",
            "ar": "العصر"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 114:1",
        "sourceUrl": "https://quran.com/114/1"
      },
      {
        "id": "islamic-easy-03",
        "prompt": {
          "en": "In which month was the Qur’an revealed?",
          "ar": "في أي شهر أُنزل القرآن؟"
        },
        "choices": [
          {
            "en": "Rajab",
            "ar": "رجب"
          },
          {
            "en": "Muharram",
            "ar": "محرم"
          },
          {
            "en": "Ramadan",
            "ar": "رمضان"
          },
          {
            "en": "Shawwal",
            "ar": "شوال"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 2:185",
        "sourceUrl": "https://quran.com/2/185"
      },
      {
        "id": "islamic-easy-04",
        "prompt": {
          "en": "How should a greeting be returned, according to verse 4:86?",
          "ar": "كيف تُرد التحية وفق الآية ٨٦ من النساء؟"
        },
        "choices": [
          {
            "en": "With silence",
            "ar": "بالسكوت"
          },
          {
            "en": "Only in writing",
            "ar": "كتابةً فقط"
          },
          {
            "en": "With an equal or better greeting",
            "ar": "بمثلها أو بأحسن منها"
          },
          {
            "en": "Only the next day",
            "ar": "في اليوم التالي فقط"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 4:86",
        "sourceUrl": "https://quran.com/4/86"
      },
      {
        "id": "islamic-easy-05",
        "prompt": {
          "en": "Which animal is named in Al-Fil?",
          "ar": "أي حيوان سُمّيت به سورة الفيل؟"
        },
        "choices": [
          {
            "en": "Camel",
            "ar": "الجمل"
          },
          {
            "en": "Horse",
            "ar": "الحصان"
          },
          {
            "en": "Elephant",
            "ar": "الفيل"
          },
          {
            "en": "Lion",
            "ar": "الأسد"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 105:1",
        "sourceUrl": "https://quran.com/105/1"
      },
      {
        "id": "islamic-easy-06",
        "prompt": {
          "en": "Which fruit is named alongside the olive in At-Tin?",
          "ar": "أي فاكهة ذُكرت مع الزيتون في سورة التين؟"
        },
        "choices": [
          {
            "en": "Fig",
            "ar": "التين"
          },
          {
            "en": "Apple",
            "ar": "التفاح"
          },
          {
            "en": "Grape",
            "ar": "العنب"
          },
          {
            "en": "Pomegranate",
            "ar": "الرمان"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 95:1",
        "sourceUrl": "https://quran.com/95/1"
      },
      {
        "id": "islamic-easy-07",
        "prompt": {
          "en": "What night is named in Al-Qadr?",
          "ar": "ما الليلة المذكورة في سورة القدر؟"
        },
        "choices": [
          {
            "en": "Laylat al-Qadr",
            "ar": "ليلة القدر"
          },
          {
            "en": "A night of rain",
            "ar": "ليلة مطر"
          },
          {
            "en": "A night of travel",
            "ar": "ليلة سفر"
          },
          {
            "en": "A night of pilgrimage",
            "ar": "ليلة حج"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 97:1",
        "sourceUrl": "https://quran.com/97/1"
      },
      {
        "id": "islamic-easy-08",
        "prompt": {
          "en": "What kind of place gives Al-Kahf its name?",
          "ar": "إلى أي مكان يشير اسم سورة الكهف؟"
        },
        "choices": [
          {
            "en": "Well",
            "ar": "بئر"
          },
          {
            "en": "Cave",
            "ar": "كهف"
          },
          {
            "en": "Garden",
            "ar": "بستان"
          },
          {
            "en": "Valley",
            "ar": "وادٍ"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 18:9",
        "sourceUrl": "https://quran.com/18/9"
      },
      {
        "id": "islamic-easy-09",
        "prompt": {
          "en": "Who saw eleven stars in a dream?",
          "ar": "من رأى أحد عشر كوكباً في المنام؟"
        },
        "choices": [
          {
            "en": "Musa",
            "ar": "موسى"
          },
          {
            "en": "Yunus",
            "ar": "يونس"
          },
          {
            "en": "Yusuf",
            "ar": "يوسف"
          },
          {
            "en": "Nuh",
            "ar": "نوح"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 12:4",
        "sourceUrl": "https://quran.com/12/4"
      },
      {
        "id": "islamic-easy-10",
        "prompt": {
          "en": "Who heard Yusuf describe his dream?",
          "ar": "من استمع إلى يوسف وهو يصف رؤياه؟"
        },
        "choices": [
          {
            "en": "His uncle",
            "ar": "عمه"
          },
          {
            "en": "His father",
            "ar": "أبوه"
          },
          {
            "en": "A king",
            "ar": "ملك"
          },
          {
            "en": "A merchant",
            "ar": "تاجر"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 12:4",
        "sourceUrl": "https://quran.com/12/4"
      },
      {
        "id": "islamic-easy-11",
        "prompt": {
          "en": "Who is named as Isa’s mother?",
          "ar": "من ذُكرت في القرآن أمّاً لعيسى؟"
        },
        "choices": [
          {
            "en": "Sarah",
            "ar": "سارة"
          },
          {
            "en": "Hajar",
            "ar": "هاجر"
          },
          {
            "en": "Asiyah",
            "ar": "آسية"
          },
          {
            "en": "Maryam",
            "ar": "مريم"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 19:34",
        "sourceUrl": "https://quran.com/19/34"
      },
      {
        "id": "islamic-easy-12",
        "prompt": {
          "en": "Whose mother was inspired to place him in the river as an infant?",
          "ar": "أم أي نبي أُلهمت أن تلقي رضيعها في اليم؟"
        },
        "choices": [
          {
            "en": "Musa",
            "ar": "موسى"
          },
          {
            "en": "Yusuf",
            "ar": "يوسف"
          },
          {
            "en": "Salih",
            "ar": "صالح"
          },
          {
            "en": "Shuayb",
            "ar": "شعيب"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 28:7",
        "sourceUrl": "https://quran.com/28/7"
      },
      {
        "id": "islamic-easy-13",
        "prompt": {
          "en": "Who raised the foundations of the House with Ibrahim?",
          "ar": "من رفع قواعد البيت مع إبراهيم؟"
        },
        "choices": [
          {
            "en": "Ishaq",
            "ar": "إسحاق"
          },
          {
            "en": "Yaqub",
            "ar": "يعقوب"
          },
          {
            "en": "Ismail",
            "ar": "إسماعيل"
          },
          {
            "en": "Musa",
            "ar": "موسى"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 2:127",
        "sourceUrl": "https://quran.com/2/127"
      },
      {
        "id": "islamic-easy-14",
        "prompt": {
          "en": "Which creature spoke as Sulayman’s army approached?",
          "ar": "أي مخلوق تكلم عند اقتراب جنود سليمان؟"
        },
        "choices": [
          {
            "en": "An ant",
            "ar": "نملة"
          },
          {
            "en": "A bee",
            "ar": "نحلة"
          },
          {
            "en": "A spider",
            "ar": "عنكبوت"
          },
          {
            "en": "A butterfly",
            "ar": "فراشة"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 27:18",
        "sourceUrl": "https://quran.com/27/18"
      },
      {
        "id": "islamic-easy-15",
        "prompt": {
          "en": "Which creature is told to make homes in mountains and trees?",
          "ar": "أي مخلوق ذُكر أنه يتخذ بيوتاً في الجبال والشجر؟"
        },
        "choices": [
          {
            "en": "The ant",
            "ar": "النمل"
          },
          {
            "en": "The bee",
            "ar": "النحل"
          },
          {
            "en": "The spider",
            "ar": "العنكبوت"
          },
          {
            "en": "The dove",
            "ar": "الحمام"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 16:68",
        "sourceUrl": "https://quran.com/16/68"
      },
      {
        "id": "islamic-easy-16",
        "prompt": {
          "en": "What does Al-Qamar mean?",
          "ar": "ما المقصود بالقمر في اسم السورة؟"
        },
        "choices": [
          {
            "en": "The Sun",
            "ar": "الشمس"
          },
          {
            "en": "The Star",
            "ar": "النجم"
          },
          {
            "en": "The Moon",
            "ar": "القمر"
          },
          {
            "en": "The Dawn",
            "ar": "الفجر"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 54:1",
        "sourceUrl": "https://quran.com/54/1"
      },
      {
        "id": "islamic-easy-17",
        "prompt": {
          "en": "What does Ash-Shams mean?",
          "ar": "ما المقصود بالشمس في اسم السورة؟"
        },
        "choices": [
          {
            "en": "The Sun",
            "ar": "الشمس"
          },
          {
            "en": "The Moon",
            "ar": "القمر"
          },
          {
            "en": "The Night",
            "ar": "الليل"
          },
          {
            "en": "The City",
            "ar": "البلد"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 91:1",
        "sourceUrl": "https://quran.com/91/1"
      },
      {
        "id": "islamic-easy-18",
        "prompt": {
          "en": "What time does Ad-Duha refer to?",
          "ar": "إلى أي وقت يشير الضحى؟"
        },
        "choices": [
          {
            "en": "Midnight",
            "ar": "منتصف الليل"
          },
          {
            "en": "Sunset",
            "ar": "غروب الشمس"
          },
          {
            "en": "Morning brightness",
            "ar": "وقت الضحى"
          },
          {
            "en": "Late afternoon",
            "ar": "آخر العصر"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 93:1",
        "sourceUrl": "https://quran.com/93/1"
      },
      {
        "id": "islamic-easy-19",
        "prompt": {
          "en": "Which day is named in Al-Jumu’ah?",
          "ar": "أي يوم ذُكر في سورة الجمعة؟"
        },
        "choices": [
          {
            "en": "Friday",
            "ar": "الجمعة"
          },
          {
            "en": "Saturday",
            "ar": "السبت"
          },
          {
            "en": "Monday",
            "ar": "الاثنين"
          },
          {
            "en": "Thursday",
            "ar": "الخميس"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 62:9",
        "sourceUrl": "https://quran.com/62/9"
      },
      {
        "id": "islamic-easy-20",
        "prompt": {
          "en": "What does verse 2:282 tell people to do with a deferred debt?",
          "ar": "ماذا تطلب آية الدين عند التعامل بدين مؤجل؟"
        },
        "choices": [
          {
            "en": "Hide it",
            "ar": "إخفاؤه"
          },
          {
            "en": "Forget its due date",
            "ar": "نسيان أجله"
          },
          {
            "en": "Leave the amount unknown",
            "ar": "ترك مبلغه مجهولاً"
          },
          {
            "en": "Write it down",
            "ar": "كتابته"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 2:282",
        "sourceUrl": "https://quran.com/2/282"
      },
      {
        "id": "islamic-easy-21",
        "prompt": {
          "en": "What act is compared with eating the flesh of one’s dead brother?",
          "ar": "بأي فعل شُبّه أكل لحم الأخ ميتاً؟"
        },
        "choices": [
          {
            "en": "Greeting",
            "ar": "التحية"
          },
          {
            "en": "Giving charity",
            "ar": "الصدقة"
          },
          {
            "en": "Keeping promises",
            "ar": "الوفاء بالوعد"
          },
          {
            "en": "Backbiting",
            "ar": "الغيبة"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 49:12",
        "sourceUrl": "https://quran.com/49/12"
      },
      {
        "id": "islamic-easy-22",
        "prompt": {
          "en": "Which wise figure advises his son in verse 31:13?",
          "ar": "من الحكيم الذي يعظ ابنه في الآية ١٣ من سورة لقمان؟"
        },
        "choices": [
          {
            "en": "Luqman",
            "ar": "لقمان"
          },
          {
            "en": "Dhul-Qarnayn",
            "ar": "ذو القرنين"
          },
          {
            "en": "Qarun",
            "ar": "قارون"
          },
          {
            "en": "Talut",
            "ar": "طالوت"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 31:13",
        "sourceUrl": "https://quran.com/31/13"
      },
      {
        "id": "islamic-easy-23",
        "prompt": {
          "en": "Whom does verse 17:23 tell us to treat kindly?",
          "ar": "بمن أوصت الآية ٢٣ من الإسراء بالإحسان؟"
        },
        "choices": [
          {
            "en": "Travelers only",
            "ar": "المسافرون فقط"
          },
          {
            "en": "Business partners only",
            "ar": "شركاء العمل فقط"
          },
          {
            "en": "Parents",
            "ar": "الوالدان"
          },
          {
            "en": "Neighbors only",
            "ar": "الجيران فقط"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 17:23",
        "sourceUrl": "https://quran.com/17/23"
      },
      {
        "id": "islamic-easy-24",
        "prompt": {
          "en": "Which surah contains Ayat an-Nur?",
          "ar": "في أي سورة تقع آية النور؟"
        },
        "choices": [
          {
            "en": "An-Nur",
            "ar": "النور"
          },
          {
            "en": "Al-Fajr",
            "ar": "الفجر"
          },
          {
            "en": "Al-Hadid",
            "ar": "الحديد"
          },
          {
            "en": "Al-Mulk",
            "ar": "الملك"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 24:35",
        "sourceUrl": "https://quran.com/24/35"
      },
      {
        "id": "islamic-easy-25",
        "prompt": {
          "en": "Which surah contains Ayat al-Kursi?",
          "ar": "في أي سورة تقع آية الكرسي؟"
        },
        "choices": [
          {
            "en": "Al-Ma’idah",
            "ar": "المائدة"
          },
          {
            "en": "Al-Kahf",
            "ar": "الكهف"
          },
          {
            "en": "Al-Baqarah",
            "ar": "البقرة"
          },
          {
            "en": "Al-An’am",
            "ar": "الأنعام"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 2:255",
        "sourceUrl": "https://quran.com/2/255"
      },
      {
        "id": "islamic-easy-26",
        "prompt": {
          "en": "Whose house is described as the frailest in verse 29:41?",
          "ar": "بيت أي مخلوق وُصف بأنه أوهن البيوت؟"
        },
        "choices": [
          {
            "en": "A bee’s",
            "ar": "النحلة"
          },
          {
            "en": "An ant’s",
            "ar": "النملة"
          },
          {
            "en": "A spider’s",
            "ar": "العنكبوت"
          },
          {
            "en": "A bird’s",
            "ar": "الطائر"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 29:41",
        "sourceUrl": "https://quran.com/29/41"
      },
      {
        "id": "islamic-easy-27",
        "prompt": {
          "en": "For whom was fire commanded to become cool and safe?",
          "ar": "لأي نبي أُمرت النار أن تكون برداً وسلاماً؟"
        },
        "choices": [
          {
            "en": "Adam",
            "ar": "آدم"
          },
          {
            "en": "Ibrahim",
            "ar": "إبراهيم"
          },
          {
            "en": "Sulayman",
            "ar": "سليمان"
          },
          {
            "en": "Yunus",
            "ar": "يونس"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 21:69",
        "sourceUrl": "https://quran.com/21/69"
      },
      {
        "id": "islamic-easy-28",
        "prompt": {
          "en": "Which son was granted to Dawud?",
          "ar": "أي ابن وُهب لداود في سورة ص؟"
        },
        "choices": [
          {
            "en": "Zakariya",
            "ar": "زكريا"
          },
          {
            "en": "Yahya",
            "ar": "يحيى"
          },
          {
            "en": "Ilyas",
            "ar": "إلياس"
          },
          {
            "en": "Sulayman",
            "ar": "سليمان"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 38:30",
        "sourceUrl": "https://quran.com/38/30"
      },
      {
        "id": "islamic-easy-29",
        "prompt": {
          "en": "Whom did Musa ask for as a helper from his family?",
          "ar": "من طلب موسى أن يكون له وزيراً من أهله؟"
        },
        "choices": [
          {
            "en": "Talut",
            "ar": "طالوت"
          },
          {
            "en": "Harun",
            "ar": "هارون"
          },
          {
            "en": "Yusuf",
            "ar": "يوسف"
          },
          {
            "en": "Luqman",
            "ar": "لقمان"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 20:30",
        "sourceUrl": "https://quran.com/20/30"
      },
      {
        "id": "islamic-easy-30",
        "prompt": {
          "en": "Which surah begins with Ar-Rahman?",
          "ar": "أي سورة تبدأ باسم الرحمن؟"
        },
        "choices": [
          {
            "en": "Al-Waqi’ah",
            "ar": "الواقعة"
          },
          {
            "en": "Ar-Ra’d",
            "ar": "الرعد"
          },
          {
            "en": "Ar-Rahman",
            "ar": "الرحمن"
          },
          {
            "en": "Al-Haqqah",
            "ar": "الحاقة"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 55:1",
        "sourceUrl": "https://quran.com/55/1"
      }
    ],
    "hard": [
      {
        "id": "islamic-hard-01",
        "prompt": {
          "en": "Laylat al-Qadr is better than how many months?",
          "ar": "ليلة القدر خير من كم شهر؟"
        },
        "choices": [
          {
            "en": "100",
            "ar": "١٠٠"
          },
          {
            "en": "500",
            "ar": "٥٠٠"
          },
          {
            "en": "10,000",
            "ar": "١٠٠٠٠"
          },
          {
            "en": "1,000",
            "ar": "١٠٠٠"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 97:3",
        "sourceUrl": "https://quran.com/97/3"
      },
      {
        "id": "islamic-hard-02",
        "prompt": {
          "en": "How long did the companions stay in the cave, as stated in verse 18:25?",
          "ar": "كم لبث أصحاب الكهف في كهفهم كما تذكر الآية ٢٥؟"
        },
        "choices": [
          {
            "en": "200 years plus nine",
            "ar": "مائتا سنة وتسع"
          },
          {
            "en": "300 years plus nine",
            "ar": "ثلاثمائة سنين وازدادوا تسعاً"
          },
          {
            "en": "100 years plus nine",
            "ar": "مائة سنة وتسع"
          },
          {
            "en": "40 years plus nine",
            "ar": "أربعون سنة وتسع"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 18:25",
        "sourceUrl": "https://quran.com/18/25"
      },
      {
        "id": "islamic-hard-03",
        "prompt": {
          "en": "Which bird did Sulayman notice was missing?",
          "ar": "أي طائر تفقده سليمان فلم يجده؟"
        },
        "choices": [
          {
            "en": "Crow",
            "ar": "الغراب"
          },
          {
            "en": "Hoopoe",
            "ar": "الهدهد"
          },
          {
            "en": "Falcon",
            "ar": "الصقر"
          },
          {
            "en": "Dove",
            "ar": "الحمامة"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 27:20",
        "sourceUrl": "https://quran.com/27/20"
      },
      {
        "id": "islamic-hard-04",
        "prompt": {
          "en": "From which land did the hoopoe bring news?",
          "ar": "من أي أرض جاء الهدهد بخبر؟"
        },
        "choices": [
          {
            "en": "Madyan",
            "ar": "مدين"
          },
          {
            "en": "Egypt",
            "ar": "مصر"
          },
          {
            "en": "Saba’",
            "ar": "سبأ"
          },
          {
            "en": "Babil",
            "ar": "بابل"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 27:22",
        "sourceUrl": "https://quran.com/27/22"
      },
      {
        "id": "islamic-hard-05",
        "prompt": {
          "en": "What material did the queen mistake for water?",
          "ar": "ما المادة التي حسبتها الملكة ماءً في الصرح؟"
        },
        "choices": [
          {
            "en": "Copper",
            "ar": "نحاس"
          },
          {
            "en": "Marble",
            "ar": "رخام"
          },
          {
            "en": "Glass",
            "ar": "زجاج"
          },
          {
            "en": "Silver",
            "ar": "فضة"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 27:44",
        "sourceUrl": "https://quran.com/27/44"
      },
      {
        "id": "islamic-hard-06",
        "prompt": {
          "en": "Which metal pieces were brought to build Dhul-Qarnayn’s barrier?",
          "ar": "أي قطع معدنية طُلب إحضارها لبناء ردم ذي القرنين؟"
        },
        "choices": [
          {
            "en": "Iron",
            "ar": "حديد"
          },
          {
            "en": "Gold",
            "ar": "ذهب"
          },
          {
            "en": "Silver",
            "ar": "فضة"
          },
          {
            "en": "Lead",
            "ar": "رصاص"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 18:96",
        "sourceUrl": "https://quran.com/18/96"
      },
      {
        "id": "islamic-hard-07",
        "prompt": {
          "en": "What did Musa’s companion restore in the town?",
          "ar": "ما الذي أقامه صاحب موسى في القرية؟"
        },
        "choices": [
          {
            "en": "A bridge",
            "ar": "جسر"
          },
          {
            "en": "A gate",
            "ar": "باب"
          },
          {
            "en": "A roof",
            "ar": "سقف"
          },
          {
            "en": "A wall",
            "ar": "جدار"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 18:77",
        "sourceUrl": "https://quran.com/18/77"
      },
      {
        "id": "islamic-hard-08",
        "prompt": {
          "en": "With what were Talut’s soldiers tested during their march?",
          "ar": "بماذا ابتُلي جنود طالوت في سيرهم؟"
        },
        "choices": [
          {
            "en": "A mountain",
            "ar": "جبل"
          },
          {
            "en": "A fire",
            "ar": "نار"
          },
          {
            "en": "A river",
            "ar": "نهر"
          },
          {
            "en": "A fortress",
            "ar": "حصن"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 2:249",
        "sourceUrl": "https://quran.com/2/249"
      },
      {
        "id": "islamic-hard-09",
        "prompt": {
          "en": "Who defeated Jalut in Al-Baqarah?",
          "ar": "من قتل جالوت كما ذُكر في البقرة؟"
        },
        "choices": [
          {
            "en": "Dawud",
            "ar": "داود"
          },
          {
            "en": "Talut",
            "ar": "طالوت"
          },
          {
            "en": "Sulayman",
            "ar": "سليمان"
          },
          {
            "en": "Harun",
            "ar": "هارون"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 2:251",
        "sourceUrl": "https://quran.com/2/251"
      },
      {
        "id": "islamic-hard-10",
        "prompt": {
          "en": "What consumed the staff supporting Sulayman’s body?",
          "ar": "ما الذي أكل منسأة سليمان؟"
        },
        "choices": [
          {
            "en": "A bird",
            "ar": "طائر"
          },
          {
            "en": "A fish",
            "ar": "سمكة"
          },
          {
            "en": "A snake",
            "ar": "حية"
          },
          {
            "en": "A creature of the earth",
            "ar": "دابة الأرض"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 34:14",
        "sourceUrl": "https://quran.com/34/14"
      },
      {
        "id": "islamic-hard-11",
        "prompt": {
          "en": "To which people was Salih sent?",
          "ar": "إلى أي قوم أُرسل صالح؟"
        },
        "choices": [
          {
            "en": "‘Ad",
            "ar": "عاد"
          },
          {
            "en": "Madyan",
            "ar": "مدين"
          },
          {
            "en": "Thamud",
            "ar": "ثمود"
          },
          {
            "en": "Saba’",
            "ar": "سبأ"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 7:73",
        "sourceUrl": "https://quran.com/7/73"
      },
      {
        "id": "islamic-hard-12",
        "prompt": {
          "en": "To which people was Hud sent?",
          "ar": "إلى أي قوم أُرسل هود؟"
        },
        "choices": [
          {
            "en": "Thamud",
            "ar": "ثمود"
          },
          {
            "en": "‘Ad",
            "ar": "عاد"
          },
          {
            "en": "Quraysh",
            "ar": "قريش"
          },
          {
            "en": "Madyan",
            "ar": "مدين"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 7:65",
        "sourceUrl": "https://quran.com/7/65"
      },
      {
        "id": "islamic-hard-13",
        "prompt": {
          "en": "Which community received Shuayb in Al-A’raf?",
          "ar": "إلى أي قوم أُرسل شعيب في الأعراف؟"
        },
        "choices": [
          {
            "en": "Thamud",
            "ar": "ثمود"
          },
          {
            "en": "Madyan",
            "ar": "مدين"
          },
          {
            "en": "‘Ad",
            "ar": "عاد"
          },
          {
            "en": "Quraysh",
            "ar": "قريش"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 7:85",
        "sourceUrl": "https://quran.com/7/85"
      },
      {
        "id": "islamic-hard-14",
        "prompt": {
          "en": "What name was announced to Zakariya for his son?",
          "ar": "بأي اسم بُشّر زكريا لابنه؟"
        },
        "choices": [
          {
            "en": "Yahya",
            "ar": "يحيى"
          },
          {
            "en": "Isa",
            "ar": "عيسى"
          },
          {
            "en": "Ilyas",
            "ar": "إلياس"
          },
          {
            "en": "Ayyub",
            "ar": "أيوب"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 19:7",
        "sourceUrl": "https://quran.com/19/7"
      },
      {
        "id": "islamic-hard-15",
        "prompt": {
          "en": "For how many nights could Zakariya not speak to people, according to Surah Maryam?",
          "ar": "كم ليلة كانت علامة زكريا ألا يكلم الناس في سورة مريم؟"
        },
        "choices": [
          {
            "en": "Seven",
            "ar": "سبع"
          },
          {
            "en": "Three",
            "ar": "ثلاث"
          },
          {
            "en": "Ten",
            "ar": "عشر"
          },
          {
            "en": "Forty",
            "ar": "أربعون"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 19:10",
        "sourceUrl": "https://quran.com/19/10"
      },
      {
        "id": "islamic-hard-16",
        "prompt": {
          "en": "How many nights were appointed for Musa in total?",
          "ar": "كم بلغ ميقات موسى بعد إتمامه بعشر ليالٍ؟"
        },
        "choices": [
          {
            "en": "20",
            "ar": "٢٠"
          },
          {
            "en": "30",
            "ar": "٣٠"
          },
          {
            "en": "50",
            "ar": "٥٠"
          },
          {
            "en": "40",
            "ar": "٤٠"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 7:142",
        "sourceUrl": "https://quran.com/7/142"
      },
      {
        "id": "islamic-hard-17",
        "prompt": {
          "en": "How many lean cows did the king see in his dream?",
          "ar": "كم بقرة عجفاء رأى الملك في المنام؟"
        },
        "choices": [
          {
            "en": "Five",
            "ar": "خمس"
          },
          {
            "en": "Ten",
            "ar": "عشر"
          },
          {
            "en": "Eleven",
            "ar": "إحدى عشرة"
          },
          {
            "en": "Seven",
            "ar": "سبع"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 12:43",
        "sourceUrl": "https://quran.com/12/43"
      },
      {
        "id": "islamic-hard-18",
        "prompt": {
          "en": "How did Yaqub advise his sons to enter?",
          "ar": "كيف أوصى يعقوب بنيه بالدخول؟"
        },
        "choices": [
          {
            "en": "Through different gates",
            "ar": "من أبواب متفرقة"
          },
          {
            "en": "Through one gate together",
            "ar": "من باب واحد معاً"
          },
          {
            "en": "From the river",
            "ar": "من جهة النهر"
          },
          {
            "en": "After midnight only",
            "ar": "بعد منتصف الليل فقط"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 12:67",
        "sourceUrl": "https://quran.com/12/67"
      },
      {
        "id": "islamic-hard-19",
        "prompt": {
          "en": "What did Yusuf send to be laid over his father’s face?",
          "ar": "ماذا أرسل يوسف ليُلقى على وجه أبيه؟"
        },
        "choices": [
          {
            "en": "His shirt",
            "ar": "قميصه"
          },
          {
            "en": "His cloak",
            "ar": "عباءته"
          },
          {
            "en": "His turban",
            "ar": "عمامته"
          },
          {
            "en": "His scarf",
            "ar": "وشاحه"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 12:93",
        "sourceUrl": "https://quran.com/12/93"
      },
      {
        "id": "islamic-hard-20",
        "prompt": {
          "en": "How many years of service were first proposed to Musa, before the optional extension?",
          "ar": "كم سنة كانت مدة الخدمة المقترحة لموسى قبل الزيادة الاختيارية؟"
        },
        "choices": [
          {
            "en": "Six",
            "ar": "ست"
          },
          {
            "en": "Ten",
            "ar": "عشر"
          },
          {
            "en": "Twelve",
            "ar": "اثنتا عشرة"
          },
          {
            "en": "Eight",
            "ar": "ثمانٍ"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 28:27",
        "sourceUrl": "https://quran.com/28/27"
      },
      {
        "id": "islamic-hard-21",
        "prompt": {
          "en": "Whose keys were described as heavy for a group of strong men?",
          "ar": "مفاتيح كنوز من كانت تثقل جماعة من الأقوياء؟"
        },
        "choices": [
          {
            "en": "Talut’s",
            "ar": "طالوت"
          },
          {
            "en": "Jalut’s",
            "ar": "جالوت"
          },
          {
            "en": "Haman’s",
            "ar": "هامان"
          },
          {
            "en": "Qarun’s",
            "ar": "قارون"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 28:76",
        "sourceUrl": "https://quran.com/28/76"
      },
      {
        "id": "islamic-hard-22",
        "prompt": {
          "en": "From where did the man come running to urge his people to follow the messengers?",
          "ar": "من أين جاء الرجل يسعى ليدعو قومه إلى اتباع المرسلين؟"
        },
        "choices": [
          {
            "en": "A nearby farm",
            "ar": "مزرعة قريبة"
          },
          {
            "en": "The city gate",
            "ar": "باب المدينة"
          },
          {
            "en": "A neighboring town",
            "ar": "بلدة مجاورة"
          },
          {
            "en": "The far end of the city",
            "ar": "أقصى المدينة"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 36:20",
        "sourceUrl": "https://quran.com/36/20"
      },
      {
        "id": "islamic-hard-23",
        "prompt": {
          "en": "What swallowed Yunus?",
          "ar": "ما الذي ابتلع يونس؟"
        },
        "choices": [
          {
            "en": "A lion",
            "ar": "أسد"
          },
          {
            "en": "A large fish",
            "ar": "الحوت"
          },
          {
            "en": "A crocodile",
            "ar": "تمساح"
          },
          {
            "en": "A serpent",
            "ar": "حية"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 37:142",
        "sourceUrl": "https://quran.com/37/142"
      },
      {
        "id": "islamic-hard-24",
        "prompt": {
          "en": "What did the birds sent against the elephant army carry?",
          "ar": "ماذا كانت تحمل الطير المرسلة على أصحاب الفيل؟"
        },
        "choices": [
          {
            "en": "Iron pieces",
            "ar": "قطع حديد"
          },
          {
            "en": "Stones of baked clay",
            "ar": "حجارة من سجيل"
          },
          {
            "en": "Palm branches",
            "ar": "سعف نخل"
          },
          {
            "en": "Only sand",
            "ar": "رمل فقط"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 105:4",
        "sourceUrl": "https://quran.com/105/4"
      },
      {
        "id": "islamic-hard-25",
        "prompt": {
          "en": "What act is named in verse 90:13 as part of the steep path?",
          "ar": "أي عمل ذكرته الآية ١٣ من البلد في بيان العقبة؟"
        },
        "choices": [
          {
            "en": "Building a house",
            "ar": "بناء بيت"
          },
          {
            "en": "Traveling for trade",
            "ar": "السفر للتجارة"
          },
          {
            "en": "Freeing a person from bondage",
            "ar": "فك رقبة"
          },
          {
            "en": "Planting a tree",
            "ar": "غرس شجرة"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 90:13",
        "sourceUrl": "https://quran.com/90/13"
      },
      {
        "id": "islamic-hard-26",
        "prompt": {
          "en": "Which metal is said to have great strength and benefits for people?",
          "ar": "أي معدن ذُكر أن فيه بأساً شديداً ومنافع للناس؟"
        },
        "choices": [
          {
            "en": "Gold",
            "ar": "الذهب"
          },
          {
            "en": "Iron",
            "ar": "الحديد"
          },
          {
            "en": "Silver",
            "ar": "الفضة"
          },
          {
            "en": "Tin",
            "ar": "القصدير"
          }
        ],
        "answer": 1,
        "reference": "Qur’an 57:25",
        "sourceUrl": "https://quran.com/57/25"
      },
      {
        "id": "islamic-hard-27",
        "prompt": {
          "en": "Who is named alongside the needy and the orphan as a recipient of food?",
          "ar": "من ذُكر مع المسكين واليتيم في إطعام الطعام؟"
        },
        "choices": [
          {
            "en": "A captive",
            "ar": "أسير"
          },
          {
            "en": "A merchant",
            "ar": "تاجر"
          },
          {
            "en": "A judge",
            "ar": "قاضٍ"
          },
          {
            "en": "A soldier",
            "ar": "جندي"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 76:8",
        "sourceUrl": "https://quran.com/76/8"
      },
      {
        "id": "islamic-hard-28",
        "prompt": {
          "en": "What do the defrauders demand when receiving a measure?",
          "ar": "ماذا يطلب المطففون عندما يكتالون على الناس؟"
        },
        "choices": [
          {
            "en": "Only half the measure",
            "ar": "نصف الكيل فقط"
          },
          {
            "en": "No measurement",
            "ar": "عدم الكيل"
          },
          {
            "en": "A delayed measure",
            "ar": "تأخير الكيل"
          },
          {
            "en": "The full measure",
            "ar": "الكيل كاملاً"
          }
        ],
        "answer": 3,
        "reference": "Qur’an 83:2",
        "sourceUrl": "https://quran.com/83/2"
      },
      {
        "id": "islamic-hard-29",
        "prompt": {
          "en": "Which place is named after the fig and olive in At-Tin?",
          "ar": "أي موضع ذُكر بعد التين والزيتون في سورة التين؟"
        },
        "choices": [
          {
            "en": "Mount Sinai",
            "ar": "طور سينين"
          },
          {
            "en": "Mount Uhud",
            "ar": "جبل أحد"
          },
          {
            "en": "Mount Arafat",
            "ar": "جبل عرفات"
          },
          {
            "en": "Mount Safa",
            "ar": "الصفا"
          }
        ],
        "answer": 0,
        "reference": "Qur’an 95:2",
        "sourceUrl": "https://quran.com/95/2"
      },
      {
        "id": "islamic-hard-30",
        "prompt": {
          "en": "Which seasons are named for Quraysh’s journeys?",
          "ar": "أي فصلين ذُكرا في رحلة قريش؟"
        },
        "choices": [
          {
            "en": "Spring and autumn",
            "ar": "الربيع والخريف"
          },
          {
            "en": "Summer and autumn",
            "ar": "الصيف والخريف"
          },
          {
            "en": "Winter and summer",
            "ar": "الشتاء والصيف"
          },
          {
            "en": "Winter and spring",
            "ar": "الشتاء والربيع"
          }
        ],
        "answer": 2,
        "reference": "Qur’an 106:2",
        "sourceUrl": "https://quran.com/106/2"
      }
    ]
  },
  "sports": {
    "easy": [
      {
        "id": "sports-easy-01",
        "prompt": {
          "en": "How many players can a football team start with on the field, including the goalkeeper?",
          "ar": "كم لاعباً يبدأ به فريق كرة القدم عادةً بما فيهم الحارس؟"
        },
        "choices": [
          {
            "en": "9",
            "ar": "٩"
          },
          {
            "en": "10",
            "ar": "١٠"
          },
          {
            "en": "12",
            "ar": "١٢"
          },
          {
            "en": "11",
            "ar": "١١"
          }
        ],
        "answer": 3,
        "reference": "IFAB Law 3",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-02",
        "prompt": {
          "en": "How many halves are played in a standard football match?",
          "ar": "كم شوطاً في مباراة كرة القدم العادية؟"
        },
        "choices": [
          {
            "en": "3",
            "ar": "٣"
          },
          {
            "en": "2",
            "ar": "٢"
          },
          {
            "en": "4",
            "ar": "٤"
          },
          {
            "en": "1",
            "ar": "١"
          }
        ],
        "answer": 1,
        "reference": "IFAB Law 7",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-03",
        "prompt": {
          "en": "How many minutes are in one standard football half before added time?",
          "ar": "كم دقيقة في شوط كرة القدم العادي قبل الوقت بدل الضائع؟"
        },
        "choices": [
          {
            "en": "40",
            "ar": "٤٠"
          },
          {
            "en": "45",
            "ar": "٤٥"
          },
          {
            "en": "50",
            "ar": "٥٠"
          },
          {
            "en": "60",
            "ar": "٦٠"
          }
        ],
        "answer": 1,
        "reference": "IFAB Law 7",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-04",
        "prompt": {
          "en": "Who may handle the ball within their own penalty area in normal play, subject to restrictions?",
          "ar": "من يجوز له لمس الكرة بيديه داخل منطقة جزائه أثناء اللعب مع مراعاة القيود؟"
        },
        "choices": [
          {
            "en": "Goalkeeper",
            "ar": "حارس المرمى"
          },
          {
            "en": "Captain",
            "ar": "القائد"
          },
          {
            "en": "Any defender",
            "ar": "أي مدافع"
          },
          {
            "en": "Any substitute",
            "ar": "أي بديل"
          }
        ],
        "answer": 0,
        "reference": "IFAB Law 12",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-05",
        "prompt": {
          "en": "Which card signals a caution?",
          "ar": "أي بطاقة تدل على الإنذار؟"
        },
        "choices": [
          {
            "en": "Red",
            "ar": "حمراء"
          },
          {
            "en": "Yellow",
            "ar": "صفراء"
          },
          {
            "en": "Green",
            "ar": "خضراء"
          },
          {
            "en": "Blue",
            "ar": "زرقاء"
          }
        ],
        "answer": 1,
        "reference": "IFAB Law 12",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-06",
        "prompt": {
          "en": "Which card signals a sending-off?",
          "ar": "أي بطاقة تدل على الطرد؟"
        },
        "choices": [
          {
            "en": "Red",
            "ar": "حمراء"
          },
          {
            "en": "Yellow",
            "ar": "صفراء"
          },
          {
            "en": "White",
            "ar": "بيضاء"
          },
          {
            "en": "Blue",
            "ar": "زرقاء"
          }
        ],
        "answer": 0,
        "reference": "IFAB Law 12",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-07",
        "prompt": {
          "en": "How is play restarted when the ball fully crosses the touchline?",
          "ar": "كيف يُستأنف اللعب إذا تجاوزت الكرة خط التماس بالكامل؟"
        },
        "choices": [
          {
            "en": "Corner kick",
            "ar": "ركلة ركنية"
          },
          {
            "en": "Throw-in",
            "ar": "رمية تماس"
          },
          {
            "en": "Goal kick",
            "ar": "ركلة مرمى"
          },
          {
            "en": "Penalty kick",
            "ar": "ركلة جزاء"
          }
        ],
        "answer": 1,
        "reference": "IFAB Law 15",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-08",
        "prompt": {
          "en": "The ball goes over the goal line, no goal, last touched by a defender. What is awarded?",
          "ar": "خرجت الكرة من خط المرمى دون هدف وآخر من لمسها مدافع. ماذا يُحتسب؟"
        },
        "choices": [
          {
            "en": "Goal kick",
            "ar": "ركلة مرمى"
          },
          {
            "en": "Throw-in",
            "ar": "رمية تماس"
          },
          {
            "en": "Kick-off",
            "ar": "ركلة بداية"
          },
          {
            "en": "Corner kick",
            "ar": "ركلة ركنية"
          }
        ],
        "answer": 3,
        "reference": "IFAB Law 17",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-09",
        "prompt": {
          "en": "The ball goes over the goal line, no goal, last touched by an attacker. What is awarded?",
          "ar": "خرجت الكرة من خط المرمى دون هدف وآخر من لمسها مهاجم. ماذا يُحتسب؟"
        },
        "choices": [
          {
            "en": "Corner kick",
            "ar": "ركلة ركنية"
          },
          {
            "en": "Throw-in",
            "ar": "رمية تماس"
          },
          {
            "en": "Goal kick",
            "ar": "ركلة مرمى"
          },
          {
            "en": "Penalty kick",
            "ar": "ركلة جزاء"
          }
        ],
        "answer": 2,
        "reference": "IFAB Law 16",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-10",
        "prompt": {
          "en": "How does play normally restart after a goal?",
          "ar": "كيف يُستأنف اللعب عادةً بعد تسجيل هدف؟"
        },
        "choices": [
          {
            "en": "Corner kick",
            "ar": "ركلة ركنية"
          },
          {
            "en": "Throw-in",
            "ar": "رمية تماس"
          },
          {
            "en": "Kick-off",
            "ar": "ركلة بداية"
          },
          {
            "en": "Dropped ball",
            "ar": "إسقاط الكرة"
          }
        ],
        "answer": 2,
        "reference": "IFAB Law 8",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-easy-11",
        "prompt": {
          "en": "In basketball, what is the target players shoot at?",
          "ar": "ما الهدف الذي يصوب إليه اللاعبون في كرة السلة؟"
        },
        "choices": [
          {
            "en": "Goal net",
            "ar": "شبكة المرمى"
          },
          {
            "en": "Wicket",
            "ar": "الويكيت"
          },
          {
            "en": "Base",
            "ar": "القاعدة"
          },
          {
            "en": "Basket",
            "ar": "السلة"
          }
        ],
        "answer": 3,
        "reference": "FIBA Article 1",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-12",
        "prompt": {
          "en": "How many players per team are on the court in standard five-on-five FIBA basketball?",
          "ar": "كم لاعباً لكل فريق داخل الملعب في كرة السلة الخماسية؟"
        },
        "choices": [
          {
            "en": "5",
            "ar": "٥"
          },
          {
            "en": "4",
            "ar": "٤"
          },
          {
            "en": "6",
            "ar": "٦"
          },
          {
            "en": "7",
            "ar": "٧"
          }
        ],
        "answer": 0,
        "reference": "FIBA Article 4",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-13",
        "prompt": {
          "en": "How many points is a made free throw worth?",
          "ar": "كم نقطة تُحتسب للرمية الحرة الناجحة؟"
        },
        "choices": [
          {
            "en": "1",
            "ar": "١"
          },
          {
            "en": "2",
            "ar": "٢"
          },
          {
            "en": "3",
            "ar": "٣"
          },
          {
            "en": "4",
            "ar": "٤"
          }
        ],
        "answer": 0,
        "reference": "FIBA Article 16",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-14",
        "prompt": {
          "en": "How many points is a normal field goal from the two-point area worth?",
          "ar": "كم نقطة للتصويبة الناجحة من منطقة النقطتين؟"
        },
        "choices": [
          {
            "en": "1",
            "ar": "١"
          },
          {
            "en": "2",
            "ar": "٢"
          },
          {
            "en": "3",
            "ar": "٣"
          },
          {
            "en": "4",
            "ar": "٤"
          }
        ],
        "answer": 1,
        "reference": "FIBA Article 16",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-15",
        "prompt": {
          "en": "How many points is a made field goal from the three-point area worth?",
          "ar": "كم نقطة للتصويبة الناجحة من منطقة الثلاث نقاط؟"
        },
        "choices": [
          {
            "en": "1",
            "ar": "١"
          },
          {
            "en": "3",
            "ar": "٣"
          },
          {
            "en": "2",
            "ar": "٢"
          },
          {
            "en": "4",
            "ar": "٤"
          }
        ],
        "answer": 1,
        "reference": "FIBA Article 16",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-16",
        "prompt": {
          "en": "What is moving with the ball by bouncing it called?",
          "ar": "ماذا يُسمّى التحرك بالكرة مع تنطيطها؟"
        },
        "choices": [
          {
            "en": "Passing",
            "ar": "التمرير"
          },
          {
            "en": "Rebounding",
            "ar": "المتابعة"
          },
          {
            "en": "Dribbling",
            "ar": "المحاورة"
          },
          {
            "en": "Screening",
            "ar": "الحجز"
          }
        ],
        "answer": 2,
        "reference": "FIBA Article 24",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-17",
        "prompt": {
          "en": "How many quarters make up a regulation FIBA game?",
          "ar": "كم ربعاً في الوقت الأصلي لمباراة فيبا؟"
        },
        "choices": [
          {
            "en": "2",
            "ar": "٢"
          },
          {
            "en": "4",
            "ar": "٤"
          },
          {
            "en": "3",
            "ar": "٣"
          },
          {
            "en": "5",
            "ar": "٥"
          }
        ],
        "answer": 1,
        "reference": "FIBA Article 8",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-18",
        "prompt": {
          "en": "What violation covers moving one or both feet illegally while holding the ball?",
          "ar": "ماذا تُسمّى مخالفة تحريك القدمين بطريقة غير قانونية أثناء حمل الكرة؟"
        },
        "choices": [
          {
            "en": "Double dribble",
            "ar": "المحاورة المزدوجة"
          },
          {
            "en": "Goaltending",
            "ar": "التدخل في التصويبة"
          },
          {
            "en": "Three seconds",
            "ar": "ثلاث ثوانٍ"
          },
          {
            "en": "Travelling",
            "ar": "المشي بالكرة"
          }
        ],
        "answer": 3,
        "reference": "FIBA Article 25",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-19",
        "prompt": {
          "en": "What is the player trying to score by throwing the ball at the basket called in that moment?",
          "ar": "بماذا يُوصف اللاعب الذي يحاول التسجيل برمي الكرة نحو السلة؟"
        },
        "choices": [
          {
            "en": "Shooter",
            "ar": "المصوّب"
          },
          {
            "en": "Referee",
            "ar": "الحكم"
          },
          {
            "en": "Substitute",
            "ar": "البديل"
          },
          {
            "en": "Scorekeeper",
            "ar": "المسجّل"
          }
        ],
        "answer": 0,
        "reference": "FIBA Article 15",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-20",
        "prompt": {
          "en": "How does the first quarter of a standard FIBA game begin?",
          "ar": "كيف يبدأ الربع الأول في مباراة فيبا؟"
        },
        "choices": [
          {
            "en": "Free throw",
            "ar": "رمية حرة"
          },
          {
            "en": "Corner kick",
            "ar": "ركلة ركنية"
          },
          {
            "en": "Penalty kick",
            "ar": "ركلة جزاء"
          },
          {
            "en": "Jump ball",
            "ar": "كرة قفز"
          }
        ],
        "answer": 3,
        "reference": "FIBA Article 12",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-easy-21",
        "prompt": {
          "en": "What do tennis players use to strike the ball?",
          "ar": "بماذا يضرب لاعبو التنس الكرة؟"
        },
        "choices": [
          {
            "en": "Bat",
            "ar": "عصا ضرب"
          },
          {
            "en": "Racket",
            "ar": "مضرب"
          },
          {
            "en": "Club",
            "ar": "عصا غولف"
          },
          {
            "en": "Glove",
            "ar": "قفاز"
          }
        ],
        "answer": 1,
        "reference": "ITF Rule 4",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-easy-22",
        "prompt": {
          "en": "What is the player starting a tennis point called?",
          "ar": "ماذا يُسمّى اللاعب الذي يبدأ نقطة التنس؟"
        },
        "choices": [
          {
            "en": "Receiver",
            "ar": "المستقبل"
          },
          {
            "en": "Server",
            "ar": "المرسل"
          },
          {
            "en": "Umpire",
            "ar": "الحكم"
          },
          {
            "en": "Line judge",
            "ar": "حكم الخط"
          }
        ],
        "answer": 1,
        "reference": "ITF Rule 8",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-easy-23",
        "prompt": {
          "en": "What is the player ready to return the serve called?",
          "ar": "ماذا يُسمّى اللاعب المستعد لرد الإرسال؟"
        },
        "choices": [
          {
            "en": "Server",
            "ar": "المرسل"
          },
          {
            "en": "Coach",
            "ar": "المدرب"
          },
          {
            "en": "Umpire",
            "ar": "الحكم"
          },
          {
            "en": "Receiver",
            "ar": "المستقبل"
          }
        ],
        "answer": 3,
        "reference": "ITF Rule 8",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-easy-24",
        "prompt": {
          "en": "In tennis scoring, what does love mean?",
          "ar": "ما معنى «لاف» في تسجيل نقاط التنس؟"
        },
        "choices": [
          {
            "en": "One",
            "ar": "واحد"
          },
          {
            "en": "Fifteen",
            "ar": "خمسة عشر"
          },
          {
            "en": "Forty",
            "ar": "أربعون"
          },
          {
            "en": "Zero",
            "ar": "صفر"
          }
        ],
        "answer": 3,
        "reference": "ITF Rule 5",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-easy-25",
        "prompt": {
          "en": "What is a tennis score of 40–40 called?",
          "ar": "ماذا يُسمّى التعادل ٤٠–٤٠ في التنس؟"
        },
        "choices": [
          {
            "en": "Set point",
            "ar": "نقطة المجموعة"
          },
          {
            "en": "Love",
            "ar": "صفر"
          },
          {
            "en": "Deuce",
            "ar": "التعادل"
          },
          {
            "en": "Advantage",
            "ar": "أفضلية"
          }
        ],
        "answer": 2,
        "reference": "ITF Rule 5",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-easy-26",
        "prompt": {
          "en": "In singles tennis, how many players are on each side?",
          "ar": "كم لاعباً في كل جهة في التنس الفردي؟"
        },
        "choices": [
          {
            "en": "2",
            "ar": "٢"
          },
          {
            "en": "3",
            "ar": "٣"
          },
          {
            "en": "4",
            "ar": "٤"
          },
          {
            "en": "1",
            "ar": "١"
          }
        ],
        "answer": 3,
        "reference": "ITF Rule 1",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-easy-27",
        "prompt": {
          "en": "In doubles tennis, how many players are on each side?",
          "ar": "كم لاعباً في كل جهة في التنس الزوجي؟"
        },
        "choices": [
          {
            "en": "2",
            "ar": "٢"
          },
          {
            "en": "1",
            "ar": "١"
          },
          {
            "en": "3",
            "ar": "٣"
          },
          {
            "en": "4",
            "ar": "٤"
          }
        ],
        "answer": 0,
        "reference": "ITF Rule 1",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-easy-28",
        "prompt": {
          "en": "What divides a tennis court into two halves?",
          "ar": "ما الذي يقسم ملعب التنس إلى نصفين؟"
        },
        "choices": [
          {
            "en": "Baseline",
            "ar": "خط القاعدة"
          },
          {
            "en": "Sideline",
            "ar": "خط الجانب"
          },
          {
            "en": "Net",
            "ar": "الشبكة"
          },
          {
            "en": "Service line",
            "ar": "خط الإرسال"
          }
        ],
        "answer": 2,
        "reference": "ITF Rule 1",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-easy-29",
        "prompt": {
          "en": "A tennis ball lands on the correct boundary line. How is it called?",
          "ar": "إذا لامست الكرة الحد الصحيح للملعب فكيف تُحتسب؟"
        },
        "choices": [
          {
            "en": "Out",
            "ar": "خارج الملعب"
          },
          {
            "en": "Always a let",
            "ar": "إعادة دائماً"
          },
          {
            "en": "Automatic fault",
            "ar": "خطأ تلقائي"
          },
          {
            "en": "In",
            "ar": "داخل الملعب"
          }
        ],
        "answer": 3,
        "reference": "ITF Rule 12",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-easy-30",
        "prompt": {
          "en": "After an ordinary first service fault, what is the server normally given?",
          "ar": "بعد خطأ الإرسال الأول العادي ما الممنوح للمرسل؟"
        },
        "choices": [
          {
            "en": "A lost game",
            "ar": "خسارة الشوط"
          },
          {
            "en": "A won point",
            "ar": "فوز بالنقطة"
          },
          {
            "en": "No further serve",
            "ar": "لا إرسال آخر"
          },
          {
            "en": "A second serve",
            "ar": "إرسال ثانٍ"
          }
        ],
        "answer": 3,
        "reference": "ITF Rule 20",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      }
    ],
    "hard": [
      {
        "id": "sports-hard-01",
        "prompt": {
          "en": "Under IFAB Law 3, what is the minimum number of players to start or continue a match?",
          "ar": "وفق القانون ٣، ما الحد الأدنى للاعبي الفريق لبدء المباراة أو استمرارها؟"
        },
        "choices": [
          {
            "en": "6",
            "ar": "٦"
          },
          {
            "en": "8",
            "ar": "٨"
          },
          {
            "en": "9",
            "ar": "٩"
          },
          {
            "en": "7",
            "ar": "٧"
          }
        ],
        "answer": 3,
        "reference": "IFAB Law 3",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-02",
        "prompt": {
          "en": "How far is the penalty mark from the midpoint between the goalposts?",
          "ar": "كم تبعد علامة الجزاء عن منتصف المسافة بين قائمي المرمى؟"
        },
        "choices": [
          {
            "en": "9.15 m",
            "ar": "٩٫١٥ م"
          },
          {
            "en": "12 m",
            "ar": "١٢ م"
          },
          {
            "en": "16.5 m",
            "ar": "١٦٫٥ م"
          },
          {
            "en": "11 m",
            "ar": "١١ م"
          }
        ],
        "answer": 3,
        "reference": "IFAB Law 1",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-03",
        "prompt": {
          "en": "What is the distance between the inside edges of standard senior football goalposts?",
          "ar": "كم المسافة بين الحافتين الداخليتين لقائمي مرمى كرة القدم القياسي؟"
        },
        "choices": [
          {
            "en": "6.40 m",
            "ar": "٦٫٤٠ م"
          },
          {
            "en": "7.32 m",
            "ar": "٧٫٣٢ م"
          },
          {
            "en": "8.00 m",
            "ar": "٨ م"
          },
          {
            "en": "9.15 m",
            "ar": "٩٫١٥ م"
          }
        ],
        "answer": 1,
        "reference": "IFAB Law 1",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-04",
        "prompt": {
          "en": "How high is the underside of a standard senior football crossbar?",
          "ar": "كم يبلغ ارتفاع أسفل عارضة المرمى القياسية؟"
        },
        "choices": [
          {
            "en": "2.13 m",
            "ar": "٢٫١٣ م"
          },
          {
            "en": "2.80 m",
            "ar": "٢٫٨ م"
          },
          {
            "en": "3.05 m",
            "ar": "٣٫٠٥ م"
          },
          {
            "en": "2.44 m",
            "ar": "٢٫٤٤ م"
          }
        ],
        "answer": 3,
        "reference": "IFAB Law 1",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-05",
        "prompt": {
          "en": "A player throws the ball directly into the opponents’ goal from a throw-in. What follows?",
          "ar": "سجّل لاعب مباشرة من رمية تماس في مرمى الخصم. ما القرار؟"
        },
        "choices": [
          {
            "en": "Goal counts",
            "ar": "يُحتسب الهدف"
          },
          {
            "en": "Corner kick",
            "ar": "ركلة ركنية"
          },
          {
            "en": "Goal kick",
            "ar": "ركلة مرمى"
          },
          {
            "en": "Penalty kick",
            "ar": "ركلة جزاء"
          }
        ],
        "answer": 2,
        "reference": "IFAB Law 15",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-06",
        "prompt": {
          "en": "A throw-in goes directly into the thrower’s own goal. What follows?",
          "ar": "دخلت رمية التماس مباشرة في مرمى الفريق الرامي. ما القرار؟"
        },
        "choices": [
          {
            "en": "Own goal counts",
            "ar": "يُحتسب هدف عكسي"
          },
          {
            "en": "Goal kick",
            "ar": "ركلة مرمى"
          },
          {
            "en": "Dropped ball",
            "ar": "إسقاط الكرة"
          },
          {
            "en": "Corner kick",
            "ar": "ركلة ركنية"
          }
        ],
        "answer": 3,
        "reference": "IFAB Law 15",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-07",
        "prompt": {
          "en": "From which restart can a player receive the ball directly without an offside offence?",
          "ar": "من أي استئناف يمكن استلام الكرة مباشرة من دون مخالفة تسلل؟"
        },
        "choices": [
          {
            "en": "Throw-in",
            "ar": "رمية تماس"
          },
          {
            "en": "Indirect free kick",
            "ar": "ركلة حرة غير مباشرة"
          },
          {
            "en": "Direct free kick",
            "ar": "ركلة حرة مباشرة"
          },
          {
            "en": "An ordinary forward pass",
            "ar": "تمريرة أمامية عادية"
          }
        ],
        "answer": 0,
        "reference": "IFAB Law 11",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-08",
        "prompt": {
          "en": "How does the referee signal an indirect free kick?",
          "ar": "كيف يشير الحكم إلى الركلة الحرة غير المباشرة؟"
        },
        "choices": [
          {
            "en": "Arm raised above the head",
            "ar": "ذراع مرفوعة فوق الرأس"
          },
          {
            "en": "Both arms down",
            "ar": "الذراعان إلى الأسفل"
          },
          {
            "en": "Showing a yellow card",
            "ar": "إظهار بطاقة صفراء"
          },
          {
            "en": "Pointing to the corner only",
            "ar": "الإشارة إلى الركنية فقط"
          }
        ],
        "answer": 0,
        "reference": "IFAB Law 13",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-09",
        "prompt": {
          "en": "How many players per team initially take kicks in a standard penalty shootout, unless decided early?",
          "ar": "كم لاعباً يبدأ تسديد الترجيح لكل فريق، ما لم تُحسم النتيجة مبكراً؟"
        },
        "choices": [
          {
            "en": "3",
            "ar": "٣"
          },
          {
            "en": "5",
            "ar": "٥"
          },
          {
            "en": "4",
            "ar": "٤"
          },
          {
            "en": "6",
            "ar": "٦"
          }
        ],
        "answer": 1,
        "reference": "IFAB Law 10",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-10",
        "prompt": {
          "en": "What is the maximum permitted half-time interval in a standard football match?",
          "ar": "ما الحد الأقصى لاستراحة ما بين الشوطين؟"
        },
        "choices": [
          {
            "en": "10 minutes",
            "ar": "١٠ دقائق"
          },
          {
            "en": "20 minutes",
            "ar": "٢٠ دقيقة"
          },
          {
            "en": "15 minutes",
            "ar": "١٥ دقيقة"
          },
          {
            "en": "25 minutes",
            "ar": "٢٥ دقيقة"
          }
        ],
        "answer": 2,
        "reference": "IFAB Law 7",
        "sourceUrl": "https://www.theifab.com/laws/latest/"
      },
      {
        "id": "sports-hard-11",
        "prompt": {
          "en": "How long is a regulation FIBA quarter?",
          "ar": "كم مدة الربع في مباراة فيبا؟"
        },
        "choices": [
          {
            "en": "12 minutes",
            "ar": "١٢ دقيقة"
          },
          {
            "en": "8 minutes",
            "ar": "٨ دقائق"
          },
          {
            "en": "10 minutes",
            "ar": "١٠ دقائق"
          },
          {
            "en": "15 minutes",
            "ar": "١٥ دقيقة"
          }
        ],
        "answer": 2,
        "reference": "FIBA Article 8",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-12",
        "prompt": {
          "en": "How long is a FIBA overtime period?",
          "ar": "كم مدة الفترة الإضافية في فيبا؟"
        },
        "choices": [
          {
            "en": "3 minutes",
            "ar": "٣ دقائق"
          },
          {
            "en": "8 minutes",
            "ar": "٨ دقائق"
          },
          {
            "en": "10 minutes",
            "ar": "١٠ دقائق"
          },
          {
            "en": "5 minutes",
            "ar": "٥ دقائق"
          }
        ],
        "answer": 3,
        "reference": "FIBA Article 8",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-13",
        "prompt": {
          "en": "What is the standard full FIBA shot clock?",
          "ar": "كم المدة الكاملة لساعة التصويب في فيبا؟"
        },
        "choices": [
          {
            "en": "24 seconds",
            "ar": "٢٤ ثانية"
          },
          {
            "en": "30 seconds",
            "ar": "٣٠ ثانية"
          },
          {
            "en": "20 seconds",
            "ar": "٢٠ ثانية"
          },
          {
            "en": "35 seconds",
            "ar": "٣٥ ثانية"
          }
        ],
        "answer": 0,
        "reference": "FIBA Article 29",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-14",
        "prompt": {
          "en": "How long does a FIBA team generally have to advance the ball from the backcourt?",
          "ar": "كم ثانية لدى فريق فيبا عادةً لنقل الكرة من المنطقة الخلفية؟"
        },
        "choices": [
          {
            "en": "8 seconds",
            "ar": "٨ ثوانٍ"
          },
          {
            "en": "5 seconds",
            "ar": "٥ ثوانٍ"
          },
          {
            "en": "10 seconds",
            "ar": "١٠ ثوانٍ"
          },
          {
            "en": "14 seconds",
            "ar": "١٤ ثانية"
          }
        ],
        "answer": 0,
        "reference": "FIBA Article 28",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-15",
        "prompt": {
          "en": "After how many fouls must a player leave a FIBA game?",
          "ar": "بعد كم خطأ يجب على اللاعب مغادرة مباراة فيبا؟"
        },
        "choices": [
          {
            "en": "4",
            "ar": "٤"
          },
          {
            "en": "6",
            "ar": "٦"
          },
          {
            "en": "7",
            "ar": "٧"
          },
          {
            "en": "5",
            "ar": "٥"
          }
        ],
        "answer": 3,
        "reference": "FIBA Article 40",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-16",
        "prompt": {
          "en": "What are the standard FIBA court dimensions?",
          "ar": "ما الأبعاد القياسية لملعب فيبا؟"
        },
        "choices": [
          {
            "en": "26 × 14 m",
            "ar": "٢٦ × ١٤ م"
          },
          {
            "en": "30 × 16 m",
            "ar": "٣٠ × ١٦ م"
          },
          {
            "en": "28 × 15 m",
            "ar": "٢٨ × ١٥ م"
          },
          {
            "en": "32 × 18 m",
            "ar": "٣٢ × ١٨ م"
          }
        ],
        "answer": 2,
        "reference": "FIBA Article 2",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-17",
        "prompt": {
          "en": "How many seconds does a player generally have to release a throw-in?",
          "ar": "كم ثانية لدى اللاعب عادةً لإطلاق رمية الإدخال؟"
        },
        "choices": [
          {
            "en": "5 seconds",
            "ar": "٥ ثوانٍ"
          },
          {
            "en": "3 seconds",
            "ar": "٣ ثوانٍ"
          },
          {
            "en": "8 seconds",
            "ar": "٨ ثوانٍ"
          },
          {
            "en": "14 seconds",
            "ar": "١٤ ثانية"
          }
        ],
        "answer": 0,
        "reference": "FIBA Article 17",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-18",
        "prompt": {
          "en": "How long may an offensive player remain in the opponents’ restricted area under the ordinary three-second rule?",
          "ar": "كم المدة المسموحة للاعب مهاجم في المنطقة المحرمة للخصم وفق قاعدة الثلاث ثوانٍ؟"
        },
        "choices": [
          {
            "en": "3 seconds",
            "ar": "٣ ثوانٍ"
          },
          {
            "en": "5 seconds",
            "ar": "٥ ثوانٍ"
          },
          {
            "en": "8 seconds",
            "ar": "٨ ثوانٍ"
          },
          {
            "en": "10 seconds",
            "ar": "١٠ ثوانٍ"
          }
        ],
        "answer": 0,
        "reference": "FIBA Article 26",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-19",
        "prompt": {
          "en": "In FIBA, how long may a closely guarded player normally hold the ball before passing, shooting or dribbling?",
          "ar": "كم ثانية للاعب المحاصر في فيبا قبل التمرير أو التصويب أو المحاورة؟"
        },
        "choices": [
          {
            "en": "3 seconds",
            "ar": "٣ ثوانٍ"
          },
          {
            "en": "8 seconds",
            "ar": "٨ ثوانٍ"
          },
          {
            "en": "5 seconds",
            "ar": "٥ ثوانٍ"
          },
          {
            "en": "10 seconds",
            "ar": "١٠ ثوانٍ"
          }
        ],
        "answer": 2,
        "reference": "FIBA Article 27",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-20",
        "prompt": {
          "en": "When a missed shot touches the ring and the same team regains control, what does the FIBA shot clock normally reset to?",
          "ar": "بعد ملامسة الحلقة وعودة السيطرة للفريق نفسه، إلى كم تُضبط ساعة التصويب عادةً؟"
        },
        "choices": [
          {
            "en": "8 seconds",
            "ar": "٨ ثوانٍ"
          },
          {
            "en": "24 seconds",
            "ar": "٢٤ ثانية"
          },
          {
            "en": "14 seconds",
            "ar": "١٤ ثانية"
          },
          {
            "en": "30 seconds",
            "ar": "٣٠ ثانية"
          }
        ],
        "answer": 2,
        "reference": "FIBA Article 29",
        "sourceUrl": "https://about.fiba.basketball/en/our-sport/official-basketball-rules"
      },
      {
        "id": "sports-hard-21",
        "prompt": {
          "en": "What is the length of a standard tennis court between baselines?",
          "ar": "كم يبلغ طول ملعب التنس بين خطي القاعدة؟"
        },
        "choices": [
          {
            "en": "20.00 m",
            "ar": "٢٠ م"
          },
          {
            "en": "24.77 m",
            "ar": "٢٤٫٧٧ م"
          },
          {
            "en": "23.77 m",
            "ar": "٢٣٫٧٧ م"
          },
          {
            "en": "27.43 m",
            "ar": "٢٧٫٤٣ م"
          }
        ],
        "answer": 2,
        "reference": "ITF Rule 1",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-hard-22",
        "prompt": {
          "en": "What is the width of the singles tennis court?",
          "ar": "كم يبلغ عرض ملعب التنس الفردي؟"
        },
        "choices": [
          {
            "en": "9.15 m",
            "ar": "٩٫١٥ م"
          },
          {
            "en": "10.97 m",
            "ar": "١٠٫٩٧ م"
          },
          {
            "en": "7.32 m",
            "ar": "٧٫٣٢ م"
          },
          {
            "en": "8.23 m",
            "ar": "٨٫٢٣ م"
          }
        ],
        "answer": 3,
        "reference": "ITF Rule 1",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-hard-23",
        "prompt": {
          "en": "What is the width of the doubles tennis court?",
          "ar": "كم يبلغ عرض ملعب التنس الزوجي؟"
        },
        "choices": [
          {
            "en": "8.23 m",
            "ar": "٨٫٢٣ م"
          },
          {
            "en": "10.97 m",
            "ar": "١٠٫٩٧ م"
          },
          {
            "en": "11.89 m",
            "ar": "١١٫٨٩ م"
          },
          {
            "en": "12.80 m",
            "ar": "١٢٫٨ م"
          }
        ],
        "answer": 1,
        "reference": "ITF Rule 1",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-hard-24",
        "prompt": {
          "en": "What is the standard tennis net height at the center?",
          "ar": "ما الارتفاع القياسي لشبكة التنس في المنتصف؟"
        },
        "choices": [
          {
            "en": "1.070 m",
            "ar": "١٫٠٧٠ م"
          },
          {
            "en": "0.750 m",
            "ar": "٠٫٧٥٠ م"
          },
          {
            "en": "1.200 m",
            "ar": "١٫٢٠٠ م"
          },
          {
            "en": "0.914 m",
            "ar": "٠٫٩١٤ م"
          }
        ],
        "answer": 3,
        "reference": "ITF Rule 1",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-hard-25",
        "prompt": {
          "en": "In a standard seven-point tie-break, what is the required winning margin?",
          "ar": "ما الفارق المطلوب للفوز بشوط كسر التعادل القياسي؟"
        },
        "choices": [
          {
            "en": "2 points",
            "ar": "نقطتان"
          },
          {
            "en": "1 point",
            "ar": "نقطة واحدة"
          },
          {
            "en": "3 points",
            "ar": "ثلاث نقاط"
          },
          {
            "en": "4 points",
            "ar": "أربع نقاط"
          }
        ],
        "answer": 0,
        "reference": "ITF Rule 5",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-hard-26",
        "prompt": {
          "en": "In a standard tie-break, after each group of how many points do players change ends?",
          "ar": "بعد كل كم نقطة يبدّل اللاعبون الجانبين في كسر التعادل القياسي؟"
        },
        "choices": [
          {
            "en": "4",
            "ar": "٤"
          },
          {
            "en": "6",
            "ar": "٦"
          },
          {
            "en": "5",
            "ar": "٥"
          },
          {
            "en": "8",
            "ar": "٨"
          }
        ],
        "answer": 1,
        "reference": "ITF Rule 10",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-hard-27",
        "prompt": {
          "en": "During a regular set, at which games do players change ends?",
          "ar": "بعد أي أشواط يبدّل اللاعبون الجانبين في المجموعة العادية؟"
        },
        "choices": [
          {
            "en": "After odd-numbered games",
            "ar": "بعد الأشواط الفردية"
          },
          {
            "en": "After even-numbered games",
            "ar": "بعد الأشواط الزوجية"
          },
          {
            "en": "After every game",
            "ar": "بعد كل شوط"
          },
          {
            "en": "Only at set end",
            "ar": "عند نهاية المجموعة فقط"
          }
        ],
        "answer": 0,
        "reference": "ITF Rule 10",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-hard-28",
        "prompt": {
          "en": "After the first point of a standard tie-break, how many consecutive points does each server serve in turn?",
          "ar": "بعد أول نقطة في كسر التعادل القياسي، كم نقطة متتالية يرسلها كل لاعب بدوره؟"
        },
        "choices": [
          {
            "en": "1",
            "ar": "١"
          },
          {
            "en": "3",
            "ar": "٣"
          },
          {
            "en": "2",
            "ar": "٢"
          },
          {
            "en": "4",
            "ar": "٤"
          }
        ],
        "answer": 2,
        "reference": "ITF Rule 5",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-hard-29",
        "prompt": {
          "en": "From which half of the court does a server start a normal game?",
          "ar": "من أي نصف يبدأ اللاعب الإرسال في الشوط العادي؟"
        },
        "choices": [
          {
            "en": "Left half",
            "ar": "النصف الأيسر"
          },
          {
            "en": "Either half",
            "ar": "أي نصف"
          },
          {
            "en": "Right half",
            "ar": "النصف الأيمن"
          },
          {
            "en": "From the center mark",
            "ar": "من علامة الوسط"
          }
        ],
        "answer": 2,
        "reference": "ITF Rule 17",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      },
      {
        "id": "sports-hard-30",
        "prompt": {
          "en": "What wins a standard game after deuce?",
          "ar": "كيف يُفاز بالشوط القياسي بعد التعادل؟"
        },
        "choices": [
          {
            "en": "One point",
            "ar": "نقطة واحدة"
          },
          {
            "en": "Three consecutive points",
            "ar": "ثلاث نقاط متتالية"
          },
          {
            "en": "A coin toss",
            "ar": "قرعة"
          },
          {
            "en": "Two consecutive points",
            "ar": "نقطتان متتاليتان"
          }
        ],
        "answer": 3,
        "reference": "ITF Rule 5",
        "sourceUrl": "https://www.world.tennis/media/7221/2026-rules-of-tennis-english.pdf"
      }
    ]
  }
};
