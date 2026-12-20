// Hebrew for the room. A council written in Hebrew (or another right-to-left language) shows its
// labels in Hebrew; English councils are untouched. Seat names, option letters and the verdict's
// English label stay as they are in the files, because the room's parser reads them.

// A text is right to left when most of its letters are: a Hebrew line that opens with "A, ..." still counts.
const RTL_LETTERS = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/g;
export const isRtl = (t = "") => {
  const s = String(t);
  const n = (s.match(RTL_LETTERS) || []).length;
  return n > 0 && n >= (s.match(/[a-z]/gi) || []).length;
};
export const langOf = (t) => (isRtl(t) ? "he" : "en");

// The verdict labels, in words a founder reads at a glance.
export const LABEL_HE = { "GO": "קדימה", "GO WITH CONDITIONS": "קדימה, בתנאים", "RESHAPE": "לעצב מחדש", "WAIT": "לחכות", "DON'T DO IT": "לא לעשות" };
export const labelHe = (l) => LABEL_HE[String(l || "").toUpperCase().trim()] || l;

// The pillar and the question each seat owns, keyed by the English pillar in roster.json.
// A seat added later with /newroaster and not listed here keeps its English wording.
export const PILLAR_HE = {
  "Strategy and decisions": ["אסטרטגיה והחלטות", "זה ההימור הנכון, וכמה קל לחזור ממנו?"],
  "Product and startups": ["מוצר וסטארטאפים", "אנשים באמת רוצים את זה, וזה גדל?"],
  "Offers, pricing, and sales": ["הצעה, תמחור ומכירה", "ישלמו על זה, כמה, ואיך סוגרים?"],
  "Marketing and attention": ["שיווק וקשב", "מאיפה מגיע הקשב, והאם הוא זול מדי?"],
  "People, hiring, and founder time": ["אנשים, גיוס וזמן המייסד", "מי עושה את זה, ומה זה עולה ביומן של המייסד?"],
  "Operations and scaling": ["תפעול וצמיחה", "העסק יכול להריץ את זה בלי שהמייסד יחזיק הכול?"],
  "Money and capital": ["כסף והון", "מה זה עושה למזומנים, לסיכון ולערך לטווח ארוך?"],
  "Leverage and wealth": ["מינוף ועושר", "זה בונה מינוף והון שבבעלותך, או רק משכיר את הזמן שלך?"],
  "Buying and owning small businesses": ["קנייה והחזקה של עסקים קטנים", "לבנות את זה, או לקנות משהו שכבר עובד?"],
  "Consumer product and brand from zero": ["מוצר צרכני ומותג מאפס", "הלקוחות יאהבו את זה מספיק כדי למכור את זה בשבילך, בלי כסף מבחוץ?"],
  "Leadership and scaling teams": ["מנהיגות והגדלת צוותים", "הצוות וההנהלה יכולים לשאת את זה, ומי צריך להשתנות?"],
  "First principles and execution speed": ["עקרונות ראשונים ומהירות ביצוע", "מה המגבלה האמיתית כאן, ואפשר לקצר שלבים ולבנות מהר יותר?"],
};
export const pillarHe = (s) => PILLAR_HE[s?.pillar]?.[0] || s?.pillar || "";
export const questionHe = (s) => PILLAR_HE[s?.pillar]?.[1] || s?.question || "";

// The steps the room announces as files land, by the phase the server sends.
export const PHASE_HE = {
  setup: "היו״ר קורא את השאלה",
  round1: "סבב 1: עמדות פתיחה",
  cruxes: "היו״ר מאתר את נקודות המחלוקת",
  round2: "סבב 2: הוויכוח",
  draft: "היו״ר שוקל את הוויכוח",
  round3: "סבב 3: ההצבעה",
  skip3: "מצב מהיר: מדלגים על סבב ההצבעה",
  verdict: "היו״ר כותב את פסק הדין",
};

export const STANCE_HE = { "strong yes": "כן, בהחלט", "conditional yes": "כן, אם", "yes": "כן", "no": "לא", "strong no": "ממש לא" };
export const VOTE_HE = { endorse: "בעד", amend: "בעד עם תיקון", dissent: "נגד" };
export const ROUND_HE = ["", "פתיחה", "ויכוח", "הצבעה"];

// The labels that sit in index.html, by element id or selector.
export const STATIC_HE = {
  "#stepper [data-step=setup]": ["Brief", "תדריך"],
  "#stepper [data-step=round1]": ["Openings", "פתיחה"],
  "#stepper [data-step=cruxes]": ["Fault lines", "מחלוקות"],
  "#stepper [data-step=round2]": ["Debate", "ויכוח"],
  "#stepper [data-step=round3]": ["Vote", "הצבעה"],
  "#stepper [data-step=verdict]": ["Verdict", "פסק דין"],
  "#topic .label": ["On the table", "על השולחן"],
  "#skipBtn": ["Skip ahead", "דילוג קדימה"],
  "#wcNudge": ["Nothing new for a while? Check Claude Code. It may be waiting for you to answer or approve something.", "אין חדש כבר זמן מה? כדאי להציץ ב-Claude Code. ייתכן שהוא מחכה לתשובה או לאישור שלך."],
  "#cardDialog form button": ["Close", "סגירה"],
  ".disclaimer": ["Simulated advisors built from each person's public work and drawn as caricatures. They are not the people and do not speak for them.", "יועצים מדומים שנבנו מהעבודה הפומבית של כל אחד ומצוירים כקריקטורות. הם לא האנשים עצמם ולא מדברים בשמם."],
};
