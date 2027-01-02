"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { OtpLogin } from "@/components/otp-login";
import { useT } from "@/components/lang";
import { api, ApiError } from "@/lib/client";
import { fmtNum, fmtRupees, maskPhone } from "@/lib/format";

type Result = { claim: string; merchantId: string; total: number; balance: number; valuePaise: number };
type Props = { token: string; shop: string; /** The line above the title */ from: string; product: string; points: number; /** The small line under the points */ note: string; phone?: string };

/** Asks the phone where it is, after the points are safe. Refusing changes nothing for the customer. */
function sharePlace(claim: string) {
  navigator.geolocation?.getCurrentPosition(
    ({ coords }) => {
      // A very rough position would name the wrong town.
      if (coords.accuracy <= 20_000) api("/api/scan/location", { claim, lat: coords.latitude, lng: coords.longitude }).catch(() => {});
    },
    () => {}, { timeout: 20_000, maximumAge: 300_000 },
  );
}

export function Claim({ token, shop, from, product, points, note, phone }: Props) {
  const { t, tErr } = useT();
  const router = useRouter();
  const [result, setResult] = useState<Result>();
  const [loggedIn, setLoggedIn] = useState(!!phone);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function claim() {
    setBusy(true);
    setError("");
    try {
      const r = await api<Result>("/api/scan/claim", { token });
      setResult(r);
      sharePlace(r.claim);
    } catch (e) {
      if (e instanceof ApiError && e.code === "unauthorized") setLoggedIn(false);
      setError(tErr(e));
    }
    setBusy(false);
  }

  if (result) {
    return (
      <div className="card overflow-hidden text-center" role="status">
        <div className="bg-blue px-5 py-12 text-white">
          <p className="stamp inline-block rounded-xl border-4 border-white px-5 py-3 text-4xl font-extrabold">{t("got", { n: fmtNum(result.total) })}</p>
        </div>
        <div className="grid gap-2 p-6">
          <p className="text-lg font-semibold">{t("got_sub", { shop })}</p>
          <p className="text-muted">{t("balance_now", { n: fmtNum(result.balance), rs: fmtRupees(result.valuePaise) })}</p>
          <button className="btn btn-primary mt-3 text-lg" onClick={() => router.push(`/wallet/${result.merchantId}`)}>{t("open_wallet")}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="card overflow-hidden">
      <div className="bg-navy-2 p-6 text-white">
        <p className="text-sm text-[#c3d4f5]">{from}</p>
        <h1 className="mt-1 text-2xl">{product}</h1>
        <p className="mt-6 text-6xl font-extrabold leading-none">{fmtNum(points)}</p>
        <p className="mt-2 text-lg">{t("scan_worth", { n: fmtNum(points) })}</p>
        {note && <p className="mt-1 text-sm text-[#c3d4f5]">{note}</p>}
      </div>
      <div className="grid gap-4 p-6">
        <p role="alert" className="text-bad empty:hidden">{error}</p>
        {loggedIn ? (
          <>
            {phone && <p className="text-muted">{t("claim_as", { phone: maskPhone(phone) })}</p>}
            <button className="btn btn-primary text-lg" disabled={busy} onClick={claim}>{t("claim", { n: fmtNum(points) })}</button>
            <p className="text-sm text-muted">{t("place_note")}</p>
          </>
        ) : (
          <>
            <p className="font-semibold">{t("scan_enter_phone")}</p>
            <OtpLogin onDone={async () => { setLoggedIn(true); await claim(); }} />
            <p className="text-sm text-muted">{t("place_note")}</p>
          </>
        )}
      </div>
    </div>
  );
}
