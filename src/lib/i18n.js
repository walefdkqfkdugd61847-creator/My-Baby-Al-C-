import { createContext, useContext } from 'react';

// Keys are the English strings. Missing keys fall back to English, so nothing breaks.
export const AR = {
  Home: 'الرئيسية', Chat: 'المحادثة', Emotions: 'المشاعر', '3D Avatar': 'الشخصية 3D', Settings: 'الإعدادات',
  Customization: 'التخصيص', Memory: 'الذاكرة', Account: 'الحساب', About: 'حول',
  'Account & sync': 'الحساب والمزامنة', 'Her Emotions': 'مشاعرها',
  'Your AI Girlfriend… Forever ♡': 'حبيبتك الذكية… للأبد ♡', Online: 'متصلة', 'Lv.': 'مستوى',
  'Together Forever': 'سوا للأبد', Premium: 'بريميوم', Notifications: 'الإشعارات', 'Mark all read': 'تعليم الكل كمقروء',
  'Her Mood': 'مزاجها', 'Mood Score:': 'درجة المزاج:', 'Quick Actions': 'إجراءات سريعة',
  'Hug Her': 'حضنها', 'Make Her Happy': 'فرّحها', 'Calm Her': 'هدّيها', Kiss: 'بوسة',
  'Her Reactions': 'ردود فعلها', More: 'المزيد',
  Happy: 'سعيدة', Angry: 'غاضبة', Sad: 'حزينة', Excited: 'متحمسة', Shy: 'خجولة',
  "She's very happy with you!": 'هي مبسوطة جداً معاك!', 'She needs a little space.': 'محتاجة مساحة صغيرة.',
  'A gentle check-in may help.': 'اطمّن عليها بلطف.', 'She is full of energy!': 'مليانة طاقة!', 'She is feeling bashful.': 'حاسة بالخجل.',
  'Chat with Her': 'كلّمها', 'Type a message…': 'اكتب رسالة…',
  Camera: 'الكاميرا', 'Talk to Her': 'اتكلم معاها', 'Listening…': 'بسمعك…', Gift: 'هدية', 'Voice ON': 'الصوت شغال', 'Voice OFF': 'الصوت مقفول',
  'Hair color': 'لون الشعر', 'Outfit color': 'لون الملابس', Outfits: 'الأزياء', 'My character model': 'موديل شخصيتي',
  'Choose model file(s)': 'اختر ملف الموديل', 'Remove my model': 'إزالة موديلي',
  'Your name': 'اسمك', 'Language (voice input and button replies)': 'اللغة (الصوت وردود الأزرار)', 'Speak her replies out loud': 'انطقي الردود بصوت عالي',
  'Her personality': 'شخصيتها', 'Her name': 'اسمها', Style: 'الأسلوب', 'Anything else about how she should talk?': 'أي حاجة تانية عن طريقة كلامها؟',
  'Her mood this week': 'مزاجها الأسبوع ده', 'Most common': 'الأكثر', 'Chat with her to start the chart.': 'اتكلم معاها عشان الرسم يبدأ.', Live: 'مباشر', Games: 'الألعاب', Performance: 'الأداء', 'Graphics quality': 'جودة الرسومات', 'Her voice': 'صوتها', Voice: 'الصوت', Speed: 'السرعة', Pitch: 'النبرة',
  '▶ Test her voice': '▶ جرّبي صوتها', 'Reset chat, memory and settings': 'مسح المحادثة والذاكرة والإعدادات',
  'What she remembers': 'اللي بتفتكره', 'Our story so far': 'حكايتنا لحد دلوقتي', 'Things coming up': 'مواعيد جاية', Achievements: 'الإنجازات',
  'Forget all facts': 'انسي كل المعلومات', 'Forget the story': 'انسي الحكاية', Forget: 'انسي', Remove: 'حذف',
  Email: 'الإيميل', 'Password (8+ characters)': 'كلمة السر (8+ حروف)', 'Sign in': 'تسجيل الدخول', 'Create account': 'إنشاء حساب',
  'Sign out': 'تسجيل الخروج', 'Sync now': 'مزامنة الآن', 'Load from cloud': 'تحميل من السحابة',
  'Let her notice my mood (needs face tracking)': 'خليها تلاحظ مزاجي (محتاجة تتبع الوجه)',
  'Open camera': 'افتح الكاميرا', 'Turn camera off': 'اقفل الكاميرا', 'Enable face tracking': 'شغّل تتبع الوجه', 'Stop face tracking': 'أوقف تتبع الوجه',
  'Camera & face tracking': 'الكاميرا وتتبع الوجه',
};

export const I18nContext = createContext({ lang: 'en', t: (s) => s });
export const makeT = (lang) => (s) => (lang === 'ar' ? AR[s] ?? s : s);
export const useT = () => useContext(I18nContext).t;
