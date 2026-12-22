// The exported page can use a different language from the editor. Keep only
// the visitor-facing defaults here so previews can render synchronously offline.
// Values follow the corresponding public/locales entries plus the four extra
// languages in the page settings. Never look up text entered by the author.
const labels = ["Links", "Portrait of {name}", "Profile picture", "Verified", "Watch the video", "Plays from {provider}. Nothing loads until you press play.", "Contact", "Save contact", "It's time!", "Tip jar", "Podcast", "Shop", "Email", "Phone", "Location", "RSS feed", "Website"] as const;
const translations: Record<string, readonly string[]> = {
  en: labels,
  fr: ["Liens", "Portrait de {name}", "Photo de profil", "Profil vérifié", "Voir la vidéo", "La vidéo vient de {provider}. Elle ne se charge que lorsque vous lancez la lecture.", "Contact", "Enregistrer le contact", "C’est l’heure !", "Pourboires", "Podcast", "Boutique", "E-mail", "Téléphone", "Lieu", "Flux RSS", "Site web"],
  ar: ["روابط", "صورة {name} الشخصية", "صورة الملف الشخصي", "موثّق", "شاهد الفيديو", "الفيديو من {provider}. لا يُحمّل أي محتوى قبل الضغط على زر التشغيل.", "تواصل", "حفظ جهة الاتصال", "حان الوقت!", "الإكراميات", "بودكاست", "متجر", "البريد الإلكتروني", "الهاتف", "الموقع", "خلاصة RSS", "موقع إلكتروني"],
  tr: ["Bağlantılar", "{name} portresi", "Profil fotoğrafı", "Doğrulandı", "Videoyu izle", "{provider} üzerinden oynatılır. Oynat düğmesine basana kadar hiçbir şey yüklenmez.", "İletişim", "Kişiyi kaydet", "Vakit geldi!", "Bahşiş kutusu", "Podcast", "Mağaza", "E-posta", "Telefon", "Konum", "RSS akışı", "Web sitesi"],
  es: ["Enlaces", "Retrato de {name}", "Foto de perfil", "Verificado", "Ver el vídeo", "Se reproduce desde {provider}. Nada se carga hasta que pulses reproducir.", "Contacto", "Guardar contacto", "¡Llegó la hora!", "Propinas", "Pódcast", "Tienda", "Correo electrónico", "Teléfono", "Ubicación", "Canal RSS", "Sitio web"],
  de: ["Links", "Porträt von {name}", "Profilbild", "Verifiziert", "Video ansehen", "Wiedergabe über {provider}. Erst beim Starten werden Inhalte geladen.", "Kontakt", "Kontakt speichern", "Es ist so weit!", "Trinkgeldkasse", "Podcast", "Shop", "E-Mail", "Telefon", "Standort", "RSS-Feed", "Website"],
  it: ["Link", "Ritratto di {name}", "Foto del profilo", "Verificato", "Guarda il video", "Riproduzione da {provider}. Nulla viene caricato finché non premi Riproduci.", "Contatto", "Salva contatto", "È ora!", "Mance", "Podcast", "Negozio", "Email", "Telefono", "Posizione", "Feed RSS", "Sito web"],
  pt: ["Links", "Retrato de {name}", "Foto de perfil", "Verificado", "Assistir ao vídeo", "Vídeo de {provider}. O conteúdo só é carregado quando você toca em reproduzir.", "Contato", "Salvar contato", "Chegou a hora!", "Gorjetas", "Podcast", "Loja", "E-mail", "Telefone", "Localização", "Feed RSS", "Site"],
  nl: ["Links", "Portret van {name}", "Profielfoto", "Geverifieerd", "Video bekijken", "Afspelen via {provider}. Er wordt pas iets geladen als je op afspelen drukt.", "Contact", "Contact opslaan", "Het is tijd!", "Fooienpot", "Podcast", "Winkel", "E-mail", "Telefoon", "Locatie", "RSS-feed", "Website"],
  pl: ["Linki", "{name} – zdjęcie profilowe", "Zdjęcie profilowe", "Zweryfikowano", "Obejrzyj film", "Odtwarzanie z {provider}. Ładowanie zacznie się po naciśnięciu przycisku odtwarzania.", "Kontakt", "Zapisz kontakt", "Już czas!", "Napiwki", "Podcast", "Sklep", "E-mail", "Telefon", "Lokalizacja", "Kanał RSS", "Witryna"],
  ru: ["Ссылки", "Портрет — {name}", "Фото профиля", "Подтверждено", "Смотреть видео", "Видео с {provider}. До нажатия кнопки воспроизведения ничего не загружается.", "Контакт", "Сохранить контакт", "Пора!", "Чаевые", "Подкаст", "Магазин", "Эл. почта", "Телефон", "Местоположение", "RSS-лента", "Сайт"],
  uk: ["Посилання", "Портрет — {name}", "Фото профілю", "Підтверджено", "Переглянути відео", "Відео з {provider}. До натискання кнопки відтворення нічого не завантажується.", "Контакт", "Зберегти контакт", "Час настав!", "Чайові", "Подкаст", "Крамниця", "Ел. пошта", "Телефон", "Розташування", "RSS-стрічка", "Сайт"],
  hi: ["लिंक", "{name} की तस्वीर", "प्रोफ़ाइल फ़ोटो", "सत्यापित", "वीडियो देखें", "वीडियो {provider} से चलता है। प्ले दबाने तक कुछ भी लोड नहीं होता।", "संपर्क", "संपर्क सहेजें", "समय आ गया!", "टिप जार", "पॉडकास्ट", "दुकान", "ईमेल", "फ़ोन", "स्थान", "RSS फ़ीड", "वेबसाइट"],
  bn: ["লিংক", "{name}-এর প্রতিকৃতি", "প্রোফাইল ছবি", "যাচাইকৃত", "ভিডিও দেখুন", "ভিডিওটি {provider} থেকে চলে। প্লে না চাপা পর্যন্ত কিছুই লোড হয় না।", "যোগাযোগ", "যোগাযোগের তথ্য সংরক্ষণ করুন", "সময় হয়েছে!", "বকশিশ", "পডকাস্ট", "দোকান", "ইমেইল", "ফোন", "অবস্থান", "RSS ফিড", "ওয়েবসাইট"],
  id: ["Tautan", "Potret {name}", "Foto profil", "Terverifikasi", "Tonton video", "Diputar dari {provider}. Tidak ada yang dimuat sampai Anda menekan putar.", "Kontak", "Simpan kontak", "Saatnya tiba!", "Kotak tip", "Siniar", "Toko", "Surel", "Telepon", "Lokasi", "Umpan RSS", "Situs web"],
  vi: ["Liên kết", "Chân dung {name}", "Ảnh đại diện", "Đã xác minh", "Xem video", "Phát từ {provider}. Nội dung chỉ tải khi bạn nhấn phát.", "Liên hệ", "Lưu liên hệ", "Đến giờ rồi!", "Hộp tiền boa", "Podcast", "Cửa hàng", "Email", "Điện thoại", "Vị trí", "Nguồn cấp RSS", "Trang web"],
  ja: ["リンク", "{name}のポートレート", "プロフィール写真", "認証済み", "動画を見る", "{provider}から再生します。再生を押すまで何も読み込みません。", "連絡先", "連絡先を保存", "時間です！", "投げ銭", "ポッドキャスト", "ショップ", "メール", "電話", "場所", "RSS フィード", "ウェブサイト"],
  ko: ["링크", "{name} 프로필 사진", "프로필 사진", "인증됨", "동영상 보기", "{provider}에서 재생합니다. 재생을 누르기 전에는 아무것도 불러오지 않습니다.", "연락처", "연락처 저장", "시간이 됐어요!", "후원함", "팟캐스트", "쇼핑몰", "이메일", "전화", "위치", "RSS 피드", "웹사이트"],
  zh: ["链接", "{name} 的肖像", "头像", "已认证", "观看视频", "视频来自 {provider}，按下播放键后才会加载。", "联系", "保存联系人", "时间到了！", "打赏", "播客", "商店", "电子邮件", "电话", "位置", "RSS 订阅", "网站"],
  ur: ["لنکس", "{name} کی تصویر", "پروفائل تصویر", "تصدیق شدہ", "ویڈیو دیکھیں", "ویڈیو {provider} سے چلے گی۔ پلے دبانے تک کچھ بھی لوڈ نہیں ہوتا۔", "رابطہ", "رابطہ محفوظ کریں", "وقت آ گیا!", "ٹپ دیں", "پوڈکاسٹ", "دکان", "ای میل", "فون", "مقام", "RSS فیڈ", "ویب سائٹ"],
  el: ["Σύνδεσμοι", "Πορτρέτο του χρήστη {name}", "Φωτογραφία προφίλ", "Επαληθευμένο προφίλ", "Δείτε το βίντεο", "Βίντεο από το {provider}. Το περιεχόμενο φορτώνεται μόνο όταν πατήσετε αναπαραγωγή.", "Επικοινωνία", "Αποθήκευση επαφής", "Ήρθε η ώρα!", "Φιλοδωρήματα", "Podcast", "Κατάστημα", "Email", "Τηλέφωνο", "Τοποθεσία", "Ροή RSS", "Ιστότοπος"],
  fa: ["پیوندها", "تصویر {name}", "عکس نمایه", "تأییدشده", "تماشای ویدیو", "ویدیو از {provider} پخش می‌شود. تا دکمهٔ پخش را نزنید، چیزی بارگیری نمی‌شود.", "تماس", "ذخیرهٔ مخاطب", "وقت آن رسیده است!", "انعام", "پادکست", "فروشگاه", "ایمیل", "تلفن", "مکان", "خوراک RSS", "وب‌سایت"],
  he: ["קישורים", "תמונה של {name}", "תמונת פרופיל", "פרופיל מאומת", "צפייה בסרטון", "הסרטון יוצג דרך {provider}. התוכן ייטען רק לאחר לחיצה על הפעלה.", "יצירת קשר", "שמירת איש קשר", "הגיע הזמן!", "טיפים", "פודקאסט", "חנות", "דוא״ל", "טלפון", "מיקום", "הזנת RSS", "אתר"],
  sv: ["Länkar", "Porträtt av {name}", "Profilbild", "Verifierad", "Se videon", "Videon spelas upp från {provider}. Inget laddas förrän du trycker på uppspelningsknappen.", "Kontakt", "Spara kontakt", "Nu är det dags!", "Dricks", "Podd", "Butik", "E-post", "Telefon", "Plats", "RSS-flöde", "Webbplats"],
};

export function pageText(lang: string, key: string, values: Record<string, string> = {}): string {
  const index = labels.indexOf(key as (typeof labels)[number]);
  if (index === -1) return key; // Platform brand name
  const code = lang.toLowerCase().split("-")[0];
  const text = translations[code]?.[index] ?? key;
  return text.replace(/\{(name|provider)\}/g, (token, name: string) => values[name] ?? token);
}
