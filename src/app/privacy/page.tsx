import type { Metadata } from "next";
import { CustomerShell } from "@/components/customer-shell";
import { getLang } from "@/lib/lang";

export const metadata: Metadata = { title: "Privacy" };

const TEXT = {
  en: {
    title: "Privacy", items: [
      ["What we keep", "Your phone number, the points you earn and use, and the date, IP address and browser type of each scan. Your name, birthday and UPI ID only if you add them."],
      ["Why", "To log you in, keep your points, stop copied stickers, and send you messages about your points."],
      ["Who sees it", "A shop sees the phone number, name, points and scans of its own customers, and your UPI ID if you ask it to send money there. It does not see your activity at other shops. WhatsApp delivers our messages. ScanKitti also sees the UPI ID when it sends the money for the shop. Payments by shops are handled by Razorpay."],
      ["Cookies", "We use cookies to keep you logged in, remember your language and spot misuse. We do not use advertising cookies."],
      ["Your choices", "Contact ScanKitti to see, correct or delete your data. Deleting your account also deletes your points."],
    ],
  },
  ml: {
    title: "സ്വകാര്യതാ നയം", items: [
      ["ഞങ്ങൾ സൂക്ഷിക്കുന്നത്", "നിങ്ങളുടെ ഫോൺ നമ്പർ, നേടിയതും ഉപയോഗിച്ചതുമായ points, ഓരോ scan-ന്റെയും തീയതി, IP address, browser വിവരം. പേരും ജന്മദിനവും UPI ID-യും നിങ്ങൾ നൽകിയാൽ മാത്രം."],
      ["എന്തിന്", "Log in ചെയ്യാനും points സൂക്ഷിക്കാനും, sticker പകർത്തുന്നത് തടയാനും, points-നെക്കുറിച്ച് സന്ദേശം അയയ്ക്കാനും."],
      ["ആർക്കൊക്കെ കാണാം", "ഒരു കടയ്ക്ക് സ്വന്തം customers-ന്റെ ഫോൺ നമ്പർ, പേര്, points, scan എന്നിവയും, UPI-ലേക്ക് പണം ആവശ്യപ്പെട്ടാൽ UPI ID-യും കാണാം. മറ്റ് കടകളിലെ നിങ്ങളുടെ വിവരം കാണാനാകില്ല. കടയ്ക്ക് വേണ്ടി ScanKitti പണം അയയ്ക്കുമ്പോൾ ഞങ്ങൾക്കും UPI ID കാണാം. സന്ദേശങ്ങൾ WhatsApp വഴിയാണ് അയയ്ക്കുന്നത്. കടകളുടെ പണമിടപാട് Razorpay കൈകാര്യം ചെയ്യുന്നു."],
      ["Cookies", "Log in നിലനിർത്താനും ഭാഷ ഓർക്കാനും ദുരുപയോഗം കണ്ടെത്താനും cookies ഉപയോഗിക്കുന്നു. പരസ്യ cookies ഇല്ല."],
      ["നിങ്ങളുടെ അവകാശം", "നിങ്ങളുടെ വിവരം കാണാനോ തിരുത്താനോ നീക്കാനോ ScanKitti-യെ ബന്ധപ്പെടൂ. Account നീക്കിയാൽ points-ഉം പോകും."],
    ],
  },
};

export default async function Privacy() {
  const c = TEXT[await getLang()];
  return <CustomerShell><h1 className="text-3xl">{c.title}</h1>{c.items.map(([h, p]) => <section key={h} className="mt-6"><h2 className="text-lg">{h}</h2><p className="mt-1">{p}</p></section>)}</CustomerShell>;
}
