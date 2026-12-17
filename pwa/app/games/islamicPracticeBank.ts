// Bilingual practice bank with Qur’an references.
import type { QuizMode, QuizQuestion } from "./islamicQuiz";
export const ISLAMIC_PRACTICE_BANK: Record<QuizMode, QuizQuestion[]> = {
  "kids": [
    {
      "id": "practice-islamic-easy-01",
      "mode": "kids",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: Al-Fatihah. See Qur’an 1:1 for the source.",
        "ar": "الإجابة الصحيحة: الفاتحة. راجع الآية ١:١ للمصدر."
      },
      "reference": "Qur’an 1:1"
    },
    {
      "id": "practice-islamic-easy-02",
      "mode": "kids",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: An-Nas. See Qur’an 114:1 for the source.",
        "ar": "الإجابة الصحيحة: الناس. راجع الآية ١١٤:١ للمصدر."
      },
      "reference": "Qur’an 114:1"
    },
    {
      "id": "practice-islamic-easy-03",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Ramadan. See Qur’an 2:185 for the source.",
        "ar": "الإجابة الصحيحة: رمضان. راجع الآية ٢:١٨٥ للمصدر."
      },
      "reference": "Qur’an 2:185"
    },
    {
      "id": "practice-islamic-easy-04",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: With an equal or better greeting. See Qur’an 4:86 for the source.",
        "ar": "الإجابة الصحيحة: بمثلها أو بأحسن منها. راجع الآية ٤:٨٦ للمصدر."
      },
      "reference": "Qur’an 4:86"
    },
    {
      "id": "practice-islamic-easy-05",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Elephant. See Qur’an 105:1 for the source.",
        "ar": "الإجابة الصحيحة: الفيل. راجع الآية ١٠٥:١ للمصدر."
      },
      "reference": "Qur’an 105:1"
    },
    {
      "id": "practice-islamic-easy-06",
      "mode": "kids",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Fig. See Qur’an 95:1 for the source.",
        "ar": "الإجابة الصحيحة: التين. راجع الآية ٩٥:١ للمصدر."
      },
      "reference": "Qur’an 95:1"
    },
    {
      "id": "practice-islamic-easy-07",
      "mode": "kids",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Laylat al-Qadr. See Qur’an 97:1 for the source.",
        "ar": "الإجابة الصحيحة: ليلة القدر. راجع الآية ٩٧:١ للمصدر."
      },
      "reference": "Qur’an 97:1"
    },
    {
      "id": "practice-islamic-easy-08",
      "mode": "kids",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: Cave. See Qur’an 18:9 for the source.",
        "ar": "الإجابة الصحيحة: كهف. راجع الآية ١٨:٩ للمصدر."
      },
      "reference": "Qur’an 18:9"
    },
    {
      "id": "practice-islamic-easy-09",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Yusuf. See Qur’an 12:4 for the source.",
        "ar": "الإجابة الصحيحة: يوسف. راجع الآية ١٢:٤ للمصدر."
      },
      "reference": "Qur’an 12:4"
    },
    {
      "id": "practice-islamic-easy-10",
      "mode": "kids",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: His father. See Qur’an 12:4 for the source.",
        "ar": "الإجابة الصحيحة: أبوه. راجع الآية ١٢:٤ للمصدر."
      },
      "reference": "Qur’an 12:4"
    },
    {
      "id": "practice-islamic-easy-11",
      "mode": "kids",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: Maryam. See Qur’an 19:34 for the source.",
        "ar": "الإجابة الصحيحة: مريم. راجع الآية ١٩:٣٤ للمصدر."
      },
      "reference": "Qur’an 19:34"
    },
    {
      "id": "practice-islamic-easy-12",
      "mode": "kids",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Musa. See Qur’an 28:7 for the source.",
        "ar": "الإجابة الصحيحة: موسى. راجع الآية ٢٨:٧ للمصدر."
      },
      "reference": "Qur’an 28:7"
    },
    {
      "id": "practice-islamic-easy-13",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Ismail. See Qur’an 2:127 for the source.",
        "ar": "الإجابة الصحيحة: إسماعيل. راجع الآية ٢:١٢٧ للمصدر."
      },
      "reference": "Qur’an 2:127"
    },
    {
      "id": "practice-islamic-easy-14",
      "mode": "kids",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: An ant. See Qur’an 27:18 for the source.",
        "ar": "الإجابة الصحيحة: نملة. راجع الآية ٢٧:١٨ للمصدر."
      },
      "reference": "Qur’an 27:18"
    },
    {
      "id": "practice-islamic-easy-15",
      "mode": "kids",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: The bee. See Qur’an 16:68 for the source.",
        "ar": "الإجابة الصحيحة: النحل. راجع الآية ١٦:٦٨ للمصدر."
      },
      "reference": "Qur’an 16:68"
    },
    {
      "id": "practice-islamic-easy-16",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: The Moon. See Qur’an 54:1 for the source.",
        "ar": "الإجابة الصحيحة: القمر. راجع الآية ٥٤:١ للمصدر."
      },
      "reference": "Qur’an 54:1"
    },
    {
      "id": "practice-islamic-easy-17",
      "mode": "kids",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: The Sun. See Qur’an 91:1 for the source.",
        "ar": "الإجابة الصحيحة: الشمس. راجع الآية ٩١:١ للمصدر."
      },
      "reference": "Qur’an 91:1"
    },
    {
      "id": "practice-islamic-easy-18",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Morning brightness. See Qur’an 93:1 for the source.",
        "ar": "الإجابة الصحيحة: وقت الضحى. راجع الآية ٩٣:١ للمصدر."
      },
      "reference": "Qur’an 93:1"
    },
    {
      "id": "practice-islamic-easy-19",
      "mode": "kids",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Friday. See Qur’an 62:9 for the source.",
        "ar": "الإجابة الصحيحة: الجمعة. راجع الآية ٦٢:٩ للمصدر."
      },
      "reference": "Qur’an 62:9"
    },
    {
      "id": "practice-islamic-easy-20",
      "mode": "kids",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: Write it down. See Qur’an 2:282 for the source.",
        "ar": "الإجابة الصحيحة: كتابته. راجع الآية ٢:٢٨٢ للمصدر."
      },
      "reference": "Qur’an 2:282"
    },
    {
      "id": "practice-islamic-easy-21",
      "mode": "kids",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: Backbiting. See Qur’an 49:12 for the source.",
        "ar": "الإجابة الصحيحة: الغيبة. راجع الآية ٤٩:١٢ للمصدر."
      },
      "reference": "Qur’an 49:12"
    },
    {
      "id": "practice-islamic-easy-22",
      "mode": "kids",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Luqman. See Qur’an 31:13 for the source.",
        "ar": "الإجابة الصحيحة: لقمان. راجع الآية ٣١:١٣ للمصدر."
      },
      "reference": "Qur’an 31:13"
    },
    {
      "id": "practice-islamic-easy-23",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Parents. See Qur’an 17:23 for the source.",
        "ar": "الإجابة الصحيحة: الوالدان. راجع الآية ١٧:٢٣ للمصدر."
      },
      "reference": "Qur’an 17:23"
    },
    {
      "id": "practice-islamic-easy-24",
      "mode": "kids",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: An-Nur. See Qur’an 24:35 for the source.",
        "ar": "الإجابة الصحيحة: النور. راجع الآية ٢٤:٣٥ للمصدر."
      },
      "reference": "Qur’an 24:35"
    },
    {
      "id": "practice-islamic-easy-25",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Al-Baqarah. See Qur’an 2:255 for the source.",
        "ar": "الإجابة الصحيحة: البقرة. راجع الآية ٢:٢٥٥ للمصدر."
      },
      "reference": "Qur’an 2:255"
    },
    {
      "id": "practice-islamic-easy-26",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: A spider’s. See Qur’an 29:41 for the source.",
        "ar": "الإجابة الصحيحة: العنكبوت. راجع الآية ٢٩:٤١ للمصدر."
      },
      "reference": "Qur’an 29:41"
    },
    {
      "id": "practice-islamic-easy-27",
      "mode": "kids",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: Ibrahim. See Qur’an 21:69 for the source.",
        "ar": "الإجابة الصحيحة: إبراهيم. راجع الآية ٢١:٦٩ للمصدر."
      },
      "reference": "Qur’an 21:69"
    },
    {
      "id": "practice-islamic-easy-28",
      "mode": "kids",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: Sulayman. See Qur’an 38:30 for the source.",
        "ar": "الإجابة الصحيحة: سليمان. راجع الآية ٣٨:٣٠ للمصدر."
      },
      "reference": "Qur’an 38:30"
    },
    {
      "id": "practice-islamic-easy-29",
      "mode": "kids",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: Harun. See Qur’an 20:30 for the source.",
        "ar": "الإجابة الصحيحة: هارون. راجع الآية ٢٠:٣٠ للمصدر."
      },
      "reference": "Qur’an 20:30"
    },
    {
      "id": "practice-islamic-easy-30",
      "mode": "kids",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Ar-Rahman. See Qur’an 55:1 for the source.",
        "ar": "الإجابة الصحيحة: الرحمن. راجع الآية ٥٥:١ للمصدر."
      },
      "reference": "Qur’an 55:1"
    }
  ],
  "adults": [
    {
      "id": "practice-islamic-hard-01",
      "mode": "adults",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: 1,000. See Qur’an 97:3 for the source.",
        "ar": "الإجابة الصحيحة: ١٠٠٠. راجع الآية ٩٧:٣ للمصدر."
      },
      "reference": "Qur’an 97:3"
    },
    {
      "id": "practice-islamic-hard-02",
      "mode": "adults",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: 300 years plus nine. See Qur’an 18:25 for the source.",
        "ar": "الإجابة الصحيحة: ثلاثمائة سنين وازدادوا تسعاً. راجع الآية ١٨:٢٥ للمصدر."
      },
      "reference": "Qur’an 18:25"
    },
    {
      "id": "practice-islamic-hard-03",
      "mode": "adults",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: Hoopoe. See Qur’an 27:20 for the source.",
        "ar": "الإجابة الصحيحة: الهدهد. راجع الآية ٢٧:٢٠ للمصدر."
      },
      "reference": "Qur’an 27:20"
    },
    {
      "id": "practice-islamic-hard-04",
      "mode": "adults",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Saba’. See Qur’an 27:22 for the source.",
        "ar": "الإجابة الصحيحة: سبأ. راجع الآية ٢٧:٢٢ للمصدر."
      },
      "reference": "Qur’an 27:22"
    },
    {
      "id": "practice-islamic-hard-05",
      "mode": "adults",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Glass. See Qur’an 27:44 for the source.",
        "ar": "الإجابة الصحيحة: زجاج. راجع الآية ٢٧:٤٤ للمصدر."
      },
      "reference": "Qur’an 27:44"
    },
    {
      "id": "practice-islamic-hard-06",
      "mode": "adults",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Iron. See Qur’an 18:96 for the source.",
        "ar": "الإجابة الصحيحة: حديد. راجع الآية ١٨:٩٦ للمصدر."
      },
      "reference": "Qur’an 18:96"
    },
    {
      "id": "practice-islamic-hard-07",
      "mode": "adults",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: A wall. See Qur’an 18:77 for the source.",
        "ar": "الإجابة الصحيحة: جدار. راجع الآية ١٨:٧٧ للمصدر."
      },
      "reference": "Qur’an 18:77"
    },
    {
      "id": "practice-islamic-hard-08",
      "mode": "adults",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: A river. See Qur’an 2:249 for the source.",
        "ar": "الإجابة الصحيحة: نهر. راجع الآية ٢:٢٤٩ للمصدر."
      },
      "reference": "Qur’an 2:249"
    },
    {
      "id": "practice-islamic-hard-09",
      "mode": "adults",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Dawud. See Qur’an 2:251 for the source.",
        "ar": "الإجابة الصحيحة: داود. راجع الآية ٢:٢٥١ للمصدر."
      },
      "reference": "Qur’an 2:251"
    },
    {
      "id": "practice-islamic-hard-10",
      "mode": "adults",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: A creature of the earth. See Qur’an 34:14 for the source.",
        "ar": "الإجابة الصحيحة: دابة الأرض. راجع الآية ٣٤:١٤ للمصدر."
      },
      "reference": "Qur’an 34:14"
    },
    {
      "id": "practice-islamic-hard-11",
      "mode": "adults",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Thamud. See Qur’an 7:73 for the source.",
        "ar": "الإجابة الصحيحة: ثمود. راجع الآية ٧:٧٣ للمصدر."
      },
      "reference": "Qur’an 7:73"
    },
    {
      "id": "practice-islamic-hard-12",
      "mode": "adults",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: ‘Ad. See Qur’an 7:65 for the source.",
        "ar": "الإجابة الصحيحة: عاد. راجع الآية ٧:٦٥ للمصدر."
      },
      "reference": "Qur’an 7:65"
    },
    {
      "id": "practice-islamic-hard-13",
      "mode": "adults",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: Madyan. See Qur’an 7:85 for the source.",
        "ar": "الإجابة الصحيحة: مدين. راجع الآية ٧:٨٥ للمصدر."
      },
      "reference": "Qur’an 7:85"
    },
    {
      "id": "practice-islamic-hard-14",
      "mode": "adults",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Yahya. See Qur’an 19:7 for the source.",
        "ar": "الإجابة الصحيحة: يحيى. راجع الآية ١٩:٧ للمصدر."
      },
      "reference": "Qur’an 19:7"
    },
    {
      "id": "practice-islamic-hard-15",
      "mode": "adults",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: Three. See Qur’an 19:10 for the source.",
        "ar": "الإجابة الصحيحة: ثلاث. راجع الآية ١٩:١٠ للمصدر."
      },
      "reference": "Qur’an 19:10"
    },
    {
      "id": "practice-islamic-hard-16",
      "mode": "adults",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: 40. See Qur’an 7:142 for the source.",
        "ar": "الإجابة الصحيحة: ٤٠. راجع الآية ٧:١٤٢ للمصدر."
      },
      "reference": "Qur’an 7:142"
    },
    {
      "id": "practice-islamic-hard-17",
      "mode": "adults",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: Seven. See Qur’an 12:43 for the source.",
        "ar": "الإجابة الصحيحة: سبع. راجع الآية ١٢:٤٣ للمصدر."
      },
      "reference": "Qur’an 12:43"
    },
    {
      "id": "practice-islamic-hard-18",
      "mode": "adults",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Through different gates. See Qur’an 12:67 for the source.",
        "ar": "الإجابة الصحيحة: من أبواب متفرقة. راجع الآية ١٢:٦٧ للمصدر."
      },
      "reference": "Qur’an 12:67"
    },
    {
      "id": "practice-islamic-hard-19",
      "mode": "adults",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: His shirt. See Qur’an 12:93 for the source.",
        "ar": "الإجابة الصحيحة: قميصه. راجع الآية ١٢:٩٣ للمصدر."
      },
      "reference": "Qur’an 12:93"
    },
    {
      "id": "practice-islamic-hard-20",
      "mode": "adults",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: Eight. See Qur’an 28:27 for the source.",
        "ar": "الإجابة الصحيحة: ثمانٍ. راجع الآية ٢٨:٢٧ للمصدر."
      },
      "reference": "Qur’an 28:27"
    },
    {
      "id": "practice-islamic-hard-21",
      "mode": "adults",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: Qarun’s. See Qur’an 28:76 for the source.",
        "ar": "الإجابة الصحيحة: قارون. راجع الآية ٢٨:٧٦ للمصدر."
      },
      "reference": "Qur’an 28:76"
    },
    {
      "id": "practice-islamic-hard-22",
      "mode": "adults",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: The far end of the city. See Qur’an 36:20 for the source.",
        "ar": "الإجابة الصحيحة: أقصى المدينة. راجع الآية ٣٦:٢٠ للمصدر."
      },
      "reference": "Qur’an 36:20"
    },
    {
      "id": "practice-islamic-hard-23",
      "mode": "adults",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: A large fish. See Qur’an 37:142 for the source.",
        "ar": "الإجابة الصحيحة: الحوت. راجع الآية ٣٧:١٤٢ للمصدر."
      },
      "reference": "Qur’an 37:142"
    },
    {
      "id": "practice-islamic-hard-24",
      "mode": "adults",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: Stones of baked clay. See Qur’an 105:4 for the source.",
        "ar": "الإجابة الصحيحة: حجارة من سجيل. راجع الآية ١٠٥:٤ للمصدر."
      },
      "reference": "Qur’an 105:4"
    },
    {
      "id": "practice-islamic-hard-25",
      "mode": "adults",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Freeing a person from bondage. See Qur’an 90:13 for the source.",
        "ar": "الإجابة الصحيحة: فك رقبة. راجع الآية ٩٠:١٣ للمصدر."
      },
      "reference": "Qur’an 90:13"
    },
    {
      "id": "practice-islamic-hard-26",
      "mode": "adults",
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
      "answerIndex": 1,
      "explanation": {
        "en": "Correct answer: Iron. See Qur’an 57:25 for the source.",
        "ar": "الإجابة الصحيحة: الحديد. راجع الآية ٥٧:٢٥ للمصدر."
      },
      "reference": "Qur’an 57:25"
    },
    {
      "id": "practice-islamic-hard-27",
      "mode": "adults",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: A captive. See Qur’an 76:8 for the source.",
        "ar": "الإجابة الصحيحة: أسير. راجع الآية ٧٦:٨ للمصدر."
      },
      "reference": "Qur’an 76:8"
    },
    {
      "id": "practice-islamic-hard-28",
      "mode": "adults",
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
      "answerIndex": 3,
      "explanation": {
        "en": "Correct answer: The full measure. See Qur’an 83:2 for the source.",
        "ar": "الإجابة الصحيحة: الكيل كاملاً. راجع الآية ٨٣:٢ للمصدر."
      },
      "reference": "Qur’an 83:2"
    },
    {
      "id": "practice-islamic-hard-29",
      "mode": "adults",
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
      "answerIndex": 0,
      "explanation": {
        "en": "Correct answer: Mount Sinai. See Qur’an 95:2 for the source.",
        "ar": "الإجابة الصحيحة: طور سينين. راجع الآية ٩٥:٢ للمصدر."
      },
      "reference": "Qur’an 95:2"
    },
    {
      "id": "practice-islamic-hard-30",
      "mode": "adults",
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
      "answerIndex": 2,
      "explanation": {
        "en": "Correct answer: Winter and summer. See Qur’an 106:2 for the source.",
        "ar": "الإجابة الصحيحة: الشتاء والصيف. راجع الآية ١٠٦:٢ للمصدر."
      },
      "reference": "Qur’an 106:2"
    }
  ]
};
