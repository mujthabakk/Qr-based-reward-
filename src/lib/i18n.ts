export type Lang = "ml" | "en";

const en = {
  tagline: "Scan and earn points",
  login_title: "Your points, one phone number",
  login_sub: "No app and no password. We send a code to your phone.",
  phone: "Mobile number", country: "Country", send_code: "Send code", code_label: "6-digit code",
  code_sent: "We sent a code to {phone}.", dev_code: "Demo: your code is {code}", demo_title: "Your demo code", demo_note: "This is a demo, so no message was sent to your phone.", demo_use: "Use this code", verify: "Verify", change_number: "Change number",
  consent: "By continuing you agree to our", privacy: "privacy policy",
  scan_genuine: "Genuine sticker from {shop}", scan_worth: "{n} points are waiting for you", scan_includes: "Includes a bonus: {name}", buy_over: "Purchase of {rs} or more", e_just_collected: "You have just collected these points. They are in your wallet.",
  scan_enter_phone: "Enter your number to collect them.", claim: "Collect {n} points", claim_as: "Collecting to {phone}", place_note: "Your phone may then ask for your location. The shop sees only your town. You get the points even if you say no.",
  got: "You got {n} points!", got_sub: "Added to your {shop} wallet.", balance_now: "Balance: {n} points, worth {rs}", open_wallet: "Open my wallet",
  used_title: "Already redeemed", used_body: "This sticker was used on {date}. Each sticker works only once.",
  used_mine: "You already collected these points on {date}. They are in your wallet.",
  used_help: "If you just opened this product, tell the shop: sticker #{serial}.",
  invalid_title: "This QR code is not valid", invalid_body: "It was not made by Scan It, or the shop cancelled it. Show it to the shop where you bought the product.",
  unavailable_title: "This shop is unavailable", unavailable_body: "The shop is not accepting scans right now. The sticker has not been used, so you can try again later.",
  slow_title: "Too many scans", slow_body: "Please wait a few minutes and scan again.",
  my_wallet: "My wallet", profile: "Profile", logout: "Log out", points: "points", worth: "Worth {rs}",
  no_wallets: "No points yet", no_wallets_body: "Point your phone camera at the Scan It sticker on a product. Your points will show up here.",
  history: "Points history", no_history: "Nothing here yet.", expires_on: "{n} points expire on {date}",
  redeem: "Redeem points", redeem_min: "You can redeem from {n} points.", redeem_more: "{n} more points to go before you can redeem.",
  redeem_how_many: "How many points?", redeem_get: "You get {rs}", kind: "Use it as", DISCOUNT: "Discount", CASHBACK: "Cashback", get_code: "Get my code",
  where: "Where do you want it?", at_shop: "At the shop", UPI: "To my UPI", upi_id: "Your UPI ID", upi_help: "You can find it in GPay, PhonePe or Paytm, like name@okaxis. Check it carefully: the money goes to this ID.",
  upi_note: "Points are taken now. The shop sends the money. If it cannot, your points come back.", upi_send: "Ask for {rs}", upi_title: "Money to your UPI", upi_wait: "Waiting for the shop to send it", upi_sending: "Accepted. The money is on its way.", upi_paid: "Sent on {date}", upi_ref: "UPI reference {ref}", upi_rejected: "Not sent. {n} points came back to you.",
  h_upi: "Sent to UPI", h_refund: "Points returned", e_upi_invalid: "Enter a valid UPI ID, like name@okaxis.", e_upi_too_small: "UPI can only send ₹1 or more.",
  show_code: "Show this code at the counter", code_expires: "Valid for {t}", code_for: "{n} points for {rs}", code_note: "Points are deducted only when the shop confirms.",
  code_done: "Redeemed. {n} points were used.", new_code: "Get a new code", code_timed_out: "This code has expired. No points were used.",
  h_expired: "Points expired", h_discount: "Discount", h_cashback: "Cashback",
  name: "Name", birthday: "Birthday", birthday_help: "Some shops give birthday points. You can set this only once.", day: "Day", month: "Month", save: "Save", saved: "Saved", back: "Back",
  staff_title: "Redeem at the counter", staff_code: "Customer's code", staff_check: "Check code", staff_pin: "Your PIN", staff_confirm: "Confirm and deduct",
  staff_give: "Give {rs} {kind}", staff_deducts: "{n} points will be deducted from {who}.", staff_done: "Done. Give the customer {rs}.", staff_left: "{n} points left in their wallet.", staff_next: "Next customer", cancel: "Cancel",
  e_phone_invalid: "Enter a valid mobile number.", e_rate_limited: "Too many attempts. Please wait a few minutes.", e_otp_wrong: "That code is not correct.",
  e_otp_expired: "This code no longer works. Request a new one.", e_otp_unavailable: "We could not send the code. Please try again.",
  e_qr_used: "This sticker has already been redeemed.", e_qr_invalid: "This QR code is not valid.", e_shop_unavailable: "This shop is unavailable right now.",
  e_below_minimum: "That is below this shop's minimum.", e_not_enough_points: "There are not enough points.", e_unauthorized: "Please log in again.",
  e_date_invalid: "That date does not exist.", e_code_invalid: "No such code. Check it with the customer.", e_code_used: "This code has already been used.",
  e_code_expired: "This code has expired. Ask the customer to create a new one.", e_pin_wrong: "Wrong PIN.", e_pin_locked: "Too many wrong PINs. Wait 15 minutes, or ask the owner to set a new PIN.",
  e_pin_missing: "You have no PIN yet. The owner can set one on the Staff page.", e_offline: "No connection. Check your internet and try again.", e_server_error: "Something went wrong. Please try again.",
};

const ml: Record<keyof typeof en, string> = {
  tagline: "Scan ചെയ്യൂ, Points നേടൂ",
  login_title: "ഒരു ഫോൺ നമ്പർ, എല്ലാ points-ഉം",
  login_sub: "App വേണ്ട, password വേണ്ട. ഫോണിലേക്ക് ഒരു code അയയ്ക്കും.",
  phone: "മൊബൈൽ നമ്പർ", country: "രാജ്യം", send_code: "Code അയയ്ക്കൂ", code_label: "6 അക്ക code",
  code_sent: "{phone} എന്ന നമ്പറിലേക്ക് code അയച്ചു.", dev_code: "Demo: നിങ്ങളുടെ code {code}", demo_title: "നിങ്ങളുടെ demo code", demo_note: "ഇത് demo ആയതിനാൽ ഫോണിലേക്ക് message അയച്ചിട്ടില്ല.", demo_use: "ഈ code ഉപയോഗിക്കൂ", verify: "ഉറപ്പാക്കൂ", change_number: "നമ്പർ മാറ്റൂ",
  consent: "തുടരുമ്പോൾ നിങ്ങൾ അംഗീകരിക്കുന്നത് ഞങ്ങളുടെ", privacy: "സ്വകാര്യതാ നയം",
  scan_genuine: "{shop} നൽകുന്ന യഥാർത്ഥ sticker", scan_worth: "{n} points നിങ്ങളെ കാത്തിരിക്കുന്നു", buy_over: "{rs} അല്ലെങ്കിൽ അതിൽ കൂടുതൽ വാങ്ങിയതിന്", e_just_collected: "ഈ points ഇപ്പോൾ കിട്ടിയതേയുള്ളൂ. അവ wallet-ൽ ഉണ്ട്.",
  scan_includes: "Bonus ഉൾപ്പെടെ: {name}",
  scan_enter_phone: "Points കിട്ടാൻ നിങ്ങളുടെ നമ്പർ നൽകൂ.", claim: "{n} points നേടൂ", claim_as: "{phone} എന്ന നമ്പറിലേക്ക്", place_note: "അതിനുശേഷം ഫോൺ നിങ്ങളുടെ location ചോദിച്ചേക്കാം. കടയ്ക്ക് നിങ്ങളുടെ സ്ഥലപ്പേര് മാത്രമേ കാണാനാകൂ. വേണ്ടെന്ന് പറഞ്ഞാലും points കിട്ടും.",
  got: "{n} points കിട്ടി!", got_sub: "നിങ്ങളുടെ {shop} wallet-ൽ ചേർത്തു.", balance_now: "ആകെ {n} points, മൂല്യം {rs}", open_wallet: "എന്റെ wallet തുറക്കൂ",
  used_title: "ഈ QR ഉപയോഗിച്ചു കഴിഞ്ഞു", used_body: "{date}-ന് ഈ sticker ഉപയോഗിച്ചു. ഒരു sticker ഒരു തവണ മാത്രമേ ഉപയോഗിക്കാനാകൂ.",
  used_mine: "{date}-ന് നിങ്ങൾ ഈ points നേടിയിട്ടുണ്ട്. അവ wallet-ൽ ഉണ്ട്.",
  used_help: "ഉൽപ്പന്നം ഇപ്പോൾ തുറന്നതേയുള്ളൂ എങ്കിൽ കടയിൽ അറിയിക്കൂ: sticker #{serial}.",
  invalid_title: "ഈ QR code ശരിയല്ല", invalid_body: "ഇത് Scan It-യുടെ code അല്ല, അല്ലെങ്കിൽ കട ഇത് റദ്ദാക്കി. ഉൽപ്പന്നം വാങ്ങിയ കടയിൽ കാണിക്കൂ.",
  unavailable_title: "ഈ കട ഇപ്പോൾ ലഭ്യമല്ല", unavailable_body: "കട ഇപ്പോൾ scan സ്വീകരിക്കുന്നില്ല. ഈ sticker ഉപയോഗിച്ചിട്ടില്ല, അതിനാൽ പിന്നീട് വീണ്ടും ശ്രമിക്കാം.",
  slow_title: "കുറേയധികം scan ആയി", slow_body: "കുറച്ച് മിനിറ്റ് കഴിഞ്ഞ് വീണ്ടും scan ചെയ്യൂ.",
  my_wallet: "എന്റെ wallet", profile: "പ്രൊഫൈൽ", logout: "Log out", points: "points", worth: "മൂല്യം {rs}",
  no_wallets: "Points ഒന്നും ആയിട്ടില്ല", no_wallets_body: "ഉൽപ്പന്നത്തിലെ Scan It sticker ഫോൺ camera കൊണ്ട് scan ചെയ്യൂ. Points ഇവിടെ കാണാം.",
  history: "Points ചരിത്രം", no_history: "ഇവിടെ ഒന്നും ആയിട്ടില്ല.", expires_on: "{n} points {date}-ന് കാലഹരണപ്പെടും",
  redeem: "Points ഉപയോഗിക്കൂ", redeem_min: "{n} points മുതൽ ഉപയോഗിക്കാം.", redeem_more: "ഉപയോഗിക്കാൻ ഇനി {n} points കൂടി വേണം.",
  redeem_how_many: "എത്ര points?", redeem_get: "നിങ്ങൾക്ക് കിട്ടുന്നത് {rs}", kind: "എങ്ങനെ വേണം", DISCOUNT: "Discount", CASHBACK: "Cashback", get_code: "Code എടുക്കൂ",
  where: "എവിടെ വേണം?", at_shop: "കടയിൽ നിന്ന്", UPI: "എന്റെ UPI-ലേക്ക്", upi_id: "നിങ്ങളുടെ UPI ID", upi_help: "GPay, PhonePe, Paytm എന്നിവയിൽ കാണാം. ഉദാ: name@okaxis. ശരിയാണെന്ന് ഉറപ്പാക്കൂ, പണം പോകുന്നത് ഈ ID-ലേക്കാണ്.",
  upi_note: "Points ഇപ്പോൾ കുറയും. പണം അയയ്ക്കുന്നത് കടയാണ്. അയയ്ക്കാൻ പറ്റിയില്ലെങ്കിൽ points തിരികെ കിട്ടും.", upi_send: "{rs} ആവശ്യപ്പെടൂ", upi_title: "UPI-ലേക്കുള്ള പണം", upi_wait: "കട പണം അയയ്ക്കാൻ കാത്തിരിക്കുന്നു", upi_sending: "അംഗീകരിച്ചു. പണം വന്നുകൊണ്ടിരിക്കുന്നു.", upi_paid: "{date}-ന് അയച്ചു", upi_ref: "UPI reference {ref}", upi_rejected: "അയച്ചില്ല. {n} points തിരികെ കിട്ടി.",
  h_upi: "UPI-ലേക്ക്", h_refund: "Points തിരികെ കിട്ടി", e_upi_invalid: "ശരിയായ UPI ID നൽകൂ. ഉദാ: name@okaxis.", e_upi_too_small: "₹1 മുതൽ മാത്രമേ UPI വഴി അയയ്ക്കാനാകൂ.",
  show_code: "ഈ code counter-ൽ കാണിക്കൂ", code_expires: "ഇനി {t} വരെ", code_for: "{n} points, {rs}", code_note: "കട ഉറപ്പാക്കുമ്പോൾ മാത്രമേ points കുറയൂ.",
  code_done: "കഴിഞ്ഞു. {n} points ഉപയോഗിച്ചു.", new_code: "പുതിയ code എടുക്കൂ", code_timed_out: "ഈ code-ന്റെ സമയം കഴിഞ്ഞു. Points കുറഞ്ഞിട്ടില്ല.",
  h_expired: "Points കാലഹരണപ്പെട്ടു", h_discount: "Discount", h_cashback: "Cashback",
  name: "പേര്", birthday: "ജന്മദിനം", birthday_help: "ചില കടകൾ ജന്മദിനത്തിൽ points തരും. ഇത് ഒരു തവണ മാത്രമേ നൽകാനാകൂ.", day: "ദിവസം", month: "മാസം", save: "Save ചെയ്യൂ", saved: "Save ആയി", back: "തിരികെ",
  staff_title: "Counter-ൽ points എടുക്കൽ", staff_code: "Customer-ന്റെ code", staff_check: "Code നോക്കൂ", staff_pin: "നിങ്ങളുടെ PIN", staff_confirm: "ഉറപ്പാക്കി points കുറയ്ക്കൂ",
  staff_give: "{rs} {kind} നൽകൂ", staff_deducts: "{who}: {n} points കുറയും.", staff_done: "കഴിഞ്ഞു. Customer-ന് {rs} നൽകൂ.", staff_left: "Wallet-ൽ ബാക്കി {n} points.", staff_next: "അടുത്ത customer", cancel: "വേണ്ട",
  e_phone_invalid: "ശരിയായ മൊബൈൽ നമ്പർ നൽകൂ.", e_rate_limited: "കുറേ തവണ ശ്രമിച്ചു. കുറച്ച് മിനിറ്റ് കാത്തിരിക്കൂ.", e_otp_wrong: "Code ശരിയല്ല.",
  e_otp_expired: "ഈ code ഇനി പ്രവർത്തിക്കില്ല. പുതിയത് എടുക്കൂ.", e_otp_unavailable: "Code അയയ്ക്കാനായില്ല. വീണ്ടും ശ്രമിക്കൂ.",
  e_qr_used: "ഈ sticker ഉപയോഗിച്ചു കഴിഞ്ഞു.", e_qr_invalid: "ഈ QR code ശരിയല്ല.", e_shop_unavailable: "ഈ കട ഇപ്പോൾ ലഭ്യമല്ല.",
  e_below_minimum: "ഈ കടയുടെ കുറഞ്ഞ പരിധിയിലും താഴെയാണ്.", e_not_enough_points: "ആവശ്യത്തിന് points ഇല്ല.", e_unauthorized: "വീണ്ടും log in ചെയ്യൂ.",
  e_date_invalid: "അങ്ങനെ ഒരു തീയതി ഇല്ല.", e_code_invalid: "ഇങ്ങനെ ഒരു code ഇല്ല. Customer-നോട് ചോദിച്ച് നോക്കൂ.", e_code_used: "ഈ code ഉപയോഗിച്ചു കഴിഞ്ഞു.",
  e_code_expired: "ഈ code-ന്റെ സമയം കഴിഞ്ഞു. പുതിയത് എടുക്കാൻ customer-നോട് പറയൂ.", e_pin_wrong: "PIN തെറ്റാണ്.", e_pin_locked: "PIN കുറേ തവണ തെറ്റി. 15 മിനിറ്റ് കാത്തിരിക്കൂ, അല്ലെങ്കിൽ പുതിയ PIN-ന് owner-നോട് പറയൂ.",
  e_pin_missing: "നിങ്ങൾക്ക് PIN ഇല്ല. Owner-ന് Staff page-ൽ നൽകാം.", e_offline: "Internet ഇല്ല. Connection നോക്കി വീണ്ടും ശ്രമിക്കൂ.", e_server_error: "എന്തോ പിശക് പറ്റി. വീണ്ടും ശ്രമിക്കൂ.",
};

export type Key = keyof typeof en;
export type Vars = Record<string, string | number>;

const DICT = { en, ml };

export function translate(lang: Lang, key: Key, vars: Vars = {}) {
  return DICT[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

/** Translates an API error by its code; unknown codes keep the server's English text. */
export function translateError(lang: Lang, code: string, fallback: string) {
  const key = `e_${code}`;
  return key in en ? DICT[lang][key as Key] : fallback;
}
