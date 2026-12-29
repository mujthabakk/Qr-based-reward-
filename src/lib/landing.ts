import type { Lang } from "./i18n";

const en = {
  nav: ["How it works", "Pricing", "Questions"], login: "Shop log in", wallet: "My points",
  lead: "Put a QR sticker on every product. Your customers scan it, collect points and come back to spend them.",
  start: "Start free trial", see: "Request a demo", got: "You got 100 points!", slip: "Banana Chips 250g", slipNote: "An example sticker",
  howTitle: "Three steps, no app",
  how: [
    ["Stick", "Add your product, choose its points and print the QR stickers on A4 paper. Every unit gets its own code."],
    ["Scan", "The customer opens their phone camera, scans, and enters a phone number. Points arrive at once."],
    ["Spend", "At your counter they show a 6-character code. Your staff check it, enter a PIN, and give the discount or cashback. Or they ask from home, and you send the money to their UPI."],
  ],
  safeTitle: "One sticker pays once",
  safe: [
    ["Codes that cannot be guessed", "Every code is random and signed. A made-up QR is refused."],
    ["Used means used", "After the first scan the sticker is closed for good, with the time, customer and phone recorded."],
    ["You hear about misuse", "You get an alert when a used sticker keeps being scanned, or one phone scans too many."],
    ["A PIN at the counter", "At the counter, points leave a wallet only when your staff confirm with their own PIN."],
  ],
  runTitle: "You run the rewards", run: ["Set points for each product or a whole category", "Decide what points are worth, the minimum to redeem and when they expire", "Double points for Onam, Vishu or Eid, and a gift on birthdays", "See scans, top products and top customers by day, week and month", "Download everything to Excel or CSV", "Malayalam and English for your customers"],
  priceTitle: "Pricing", priceNote: "Prices are for one year.", free: "Free", days: "{n} days", year: "a year", unlimited: "Unlimited", products: "products", qr: "QR codes a month", customers: "customers", choose: "Start with the trial",
  faqTitle: "Questions",
  faq: [
    ["Does the customer need an app?", "No. The phone camera opens a web page. A phone number and a one-time code are enough."],
    ["Can someone scan a sticker in the shop without buying?", "They could if it is on the outside. Put the sticker inside the pack, under the lid or under a seal."],
    ["What if someone copies a sticker?", "Only the first scan gets points. Every copy shows “Already redeemed”, and you get an alert if it keeps happening."],
    ["Do printed stickers stop working if my plan ends?", "No. Customers can still scan and redeem. You only need a plan to add products and make new QR codes."],
    ["Does it work with Gulf phone numbers?", "Yes. India, UAE, Saudi Arabia, Qatar, Kuwait, Oman and Bahrain numbers can log in. Point values are shown in rupees."],
    ["What printer do I need?", "Any normal printer and A4 sticker paper. There are four sticker sizes, from 25 mm to 66 mm wide."],
  ],
  demoTitle: "See it with your own product", demoNote: "Leave your number and we will call you back.",
  f: { name: "Your name", phone: "Phone number", business: "Business name", city: "City (optional)", message: "What do you sell? (optional)", send: "Request a demo", sent: "Thank you. We will call you soon." },
  whatsapp: "WhatsApp us", privacy: "Privacy",
};

const ml: typeof en = {
  nav: ["എങ്ങനെ", "നിരക്ക്", "സംശയങ്ങൾ"], login: "Shop log in", wallet: "എന്റെ points",
  lead: "ഓരോ ഉൽപ്പന്നത്തിലും ഒരു QR sticker ഒട്ടിക്കൂ. Customers scan ചെയ്ത് points നേടും, അത് ഉപയോഗിക്കാൻ വീണ്ടും നിങ്ങളുടെ കടയിലെത്തും.",
  start: "Free trial തുടങ്ങൂ", see: "Demo ചോദിക്കൂ", got: "100 points കിട്ടി!", slip: "Banana Chips 250g", slipNote: "മാതൃകാ sticker",
  howTitle: "മൂന്ന് ഘട്ടം, app വേണ്ട",
  how: [
    ["ഒട്ടിക്കൂ", "ഉൽപ്പന്നം ചേർത്ത് points നിശ്ചയിക്കൂ, A4 paper-ൽ QR stickers print എടുക്കൂ. ഓരോ എണ്ണത്തിനും സ്വന്തം code."],
    ["Scan ചെയ്യൂ", "Customer ഫോൺ camera തുറന്ന് scan ചെയ്ത് ഫോൺ നമ്പർ നൽകും. Points ഉടൻ കിട്ടും."],
    ["ഉപയോഗിക്കൂ", "Counter-ൽ 6 അക്ഷരമുള്ള ഒരു code കാണിക്കും. Staff അത് നോക്കി PIN നൽകി discount അല്ലെങ്കിൽ cashback കൊടുക്കും. വീട്ടിലിരുന്നും ആവശ്യപ്പെടാം, അപ്പോൾ നിങ്ങൾ UPI-ൽ പണം അയയ്ക്കും."],
  ],
  safeTitle: "ഒരു sticker-ന് ഒരു തവണ മാത്രം",
  safe: [
    ["ഊഹിക്കാൻ പറ്റാത്ത codes", "ഓരോ code-ഉം random ആണ്, digital ഒപ്പുമുണ്ട്. വ്യാജ QR സ്വീകരിക്കില്ല."],
    ["ഒരിക്കൽ ഉപയോഗിച്ചാൽ തീർന്നു", "ആദ്യ scan കഴിഞ്ഞാൽ sticker പിന്നെ പ്രവർത്തിക്കില്ല. സമയം, customer, ഫോൺ എന്നിവ രേഖപ്പെടുത്തും."],
    ["ദുരുപയോഗം അറിയാം", "ഉപയോഗിച്ച sticker വീണ്ടും വീണ്ടും scan ചെയ്താലോ ഒരു ഫോണിൽ നിന്ന് കുറേ scan വന്നാലോ alert കിട്ടും."],
    ["Counter-ൽ PIN", "Counter-ൽ staff സ്വന്തം PIN നൽകി ഉറപ്പാക്കിയാൽ മാത്രമേ points കുറയൂ."],
  ],
  runTitle: "Rewards നിങ്ങളുടെ നിയന്ത്രണത്തിൽ", run: ["ഓരോ ഉൽപ്പന്നത്തിനോ category-ക്കോ points നിശ്ചയിക്കാം", "Points-ന്റെ മൂല്യം, കുറഞ്ഞ പരിധി, കാലാവധി എന്നിവ തീരുമാനിക്കാം", "ഓണത്തിനും വിഷുവിനും പെരുന്നാളിനും ഇരട്ടി points, ജന്മദിനത്തിൽ സമ്മാനം", "ദിവസം, ആഴ്ച, മാസം തിരിച്ച് scans, മികച്ച ഉൽപ്പന്നങ്ങൾ, customers എന്നിവ കാണാം", "എല്ലാം Excel അല്ലെങ്കിൽ CSV ആയി എടുക്കാം", "Customers-ന് മലയാളത്തിലും English-ലും"],
  priceTitle: "നിരക്ക്", priceNote: "ഒരു വർഷത്തേക്കുള്ള നിരക്കാണ്.", free: "Free", days: "{n} ദിവസം", year: "ഒരു വർഷം", unlimited: "പരിധിയില്ലാതെ", products: "ഉൽപ്പന്നങ്ങൾ", qr: "QR codes മാസം", customers: "customers", choose: "Trial-ൽ തുടങ്ങൂ",
  faqTitle: "സംശയങ്ങൾ",
  faq: [
    ["Customer-ന് app വേണോ?", "വേണ്ട. ഫോൺ camera ഒരു web page തുറക്കും. ഫോൺ നമ്പറും ഒരു OTP-യും മതി."],
    ["വാങ്ങാതെ കടയിൽ വെച്ച് ആരെങ്കിലും scan ചെയ്താലോ?", "Sticker പുറത്താണെങ്കിൽ അത് സാധ്യമാണ്. അതുകൊണ്ട് packet-ന് ഉള്ളിലോ അടപ്പിന് അടിയിലോ seal-ന് അടിയിലോ ഒട്ടിക്കൂ."],
    ["Sticker പകർത്തിയാലോ?", "ആദ്യ scan-ന് മാത്രമേ points കിട്ടൂ. പകർപ്പുകളിൽ “ഉപയോഗിച്ചു കഴിഞ്ഞു” എന്ന് കാണിക്കും. ആവർത്തിച്ചാൽ നിങ്ങൾക്ക് alert കിട്ടും."],
    ["Plan തീർന്നാൽ ഒട്ടിച്ച stickers-ന്റെ പ്രവർത്തനം നിലയ്ക്കുമോ?", "ഇല്ല, അവ തുടർന്നും പ്രവർത്തിക്കും. പുതിയ ഉൽപ്പന്നവും പുതിയ QR codes-ഉം ഉണ്ടാക്കാൻ മാത്രമേ plan വേണ്ടൂ."],
    ["Gulf നമ്പറിൽ പ്രവർത്തിക്കുമോ?", "ഉവ്വ്. ഇന്ത്യ, UAE, സൗദി, ഖത്തർ, കുവൈത്ത്, ഒമാൻ, ബഹ്‌റൈൻ നമ്പറുകളിൽ log in ചെയ്യാം. Points-ന്റെ മൂല്യം രൂപയിലാണ് കാണിക്കുന്നത്."],
    ["ഏത് printer വേണം?", "സാധാരണ printer-ഉം A4 sticker paper-ഉം മതി. 25 mm മുതൽ 66 mm വരെ വീതിയുള്ള നാല് വലുപ്പമുണ്ട്."],
  ],
  demoTitle: "നിങ്ങളുടെ ഉൽപ്പന്നത്തിൽ കണ്ടുനോക്കൂ", demoNote: "നമ്പർ തരൂ, ഞങ്ങൾ തിരികെ വിളിക്കാം.",
  f: { name: "പേര്", phone: "ഫോൺ നമ്പർ", business: "സ്ഥാപനത്തിന്റെ പേര്", city: "സ്ഥലം (വേണമെങ്കിൽ)", message: "എന്താണ് വിൽക്കുന്നത്? (വേണമെങ്കിൽ)", send: "Demo ചോദിക്കൂ", sent: "നന്ദി. ഞങ്ങൾ ഉടൻ വിളിക്കാം." },
  whatsapp: "WhatsApp ചെയ്യൂ", privacy: "സ്വകാര്യത",
};

export const landing: Record<Lang, typeof en> = { en, ml };
