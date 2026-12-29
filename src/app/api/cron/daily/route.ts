import { route } from "@/lib/api";
import { safeEqual } from "@/lib/crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { sendBirthday } from "@/lib/notify";
import { awardBirthdays, expireAllDue } from "@/lib/points";
import { syncOpenPayouts } from "@/lib/razorpayx";
import { addDays } from "@/lib/time";

/** Safe to call as often as you like; Vercel calls it once a day (GET), docker-compose every hour (POST). */
const run = route(async (req) => {
  if (!safeEqual(req.headers.get("authorization") ?? "", `Bearer ${env().CRON_SECRET}`)) throw new AppError("unauthorized", "Unauthorized.", 401);
  const walletsExpired = await expireAllDue();
  // Yesterday too, in case a daily run was missed. Nobody is paid twice.
  const birthdays = [...(await awardBirthdays(addDays(new Date(), -1))), ...(await awardBirthdays())];
  for (const b of birthdays) await sendBirthday(b.phone, b.merchant, b.points);
  const payoutsChecked = await syncOpenPayouts();
  const now = new Date();
  await Promise.all([
    db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.rateLimit.deleteMany({ where: { resetAt: { lt: now } } }),
    db.otpChallenge.deleteMany({ where: { createdAt: { lt: addDays(now, -2) } } }),
    db.passwordReset.deleteMany({ where: { expiresAt: { lt: addDays(now, -2) } } }),
    db.redemption.updateMany({ where: { status: "PENDING", expiresAt: { lt: now } }, data: { status: "EXPIRED" } }),
  ]);
  return { walletsExpired, payoutsChecked, birthdays: birthdays.length };
}, { crossSite: true });

export { run as GET, run as POST };
