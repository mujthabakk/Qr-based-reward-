import "server-only";
import type { AlertType, ScanResult } from "@/generated/prisma/client";
import { db } from "./db";
import type { Device } from "./request";
import { istDate } from "./time";

const RESCANS_PER_DAY = 5;
const CLAIMS_PER_DEVICE_PER_DAY = 15;

type Alert = { merchantId: string; type: AlertType; subject: string; message: string; qrCodeId?: string; deviceId?: string };

export async function raiseAlert({ subject, ...data }: Alert) {
  const dedupeKey = `${data.type}:${data.merchantId}:${subject}:${istDate()}`;
  const { count } = await db.fraudAlert.createMany({ data: { ...data, dedupeKey }, skipDuplicates: true });
  if (!count) await db.fraudAlert.update({ where: { dedupeKey }, data: { message: data.message } });
}

const lastDay = () => new Date(Date.now() - 86_400_000);

/** Records a look at a sticker, and raises an alert when a used one keeps being scanned. */
export async function recordScan(qr: { id: string; merchantId: string; serial: number }, result: ScanResult, device: Device, customerId?: string) {
  await db.scanEvent.create({ data: { qrCodeId: qr.id, result, customerId, ...device } });
  if (result !== "ALREADY_USED") return;
  const n = await db.scanEvent.count({ where: { qrCodeId: qr.id, result: "ALREADY_USED", createdAt: { gte: lastDay() } } });
  if (n >= RESCANS_PER_DAY) {
    await raiseAlert({
      merchantId: qr.merchantId, type: "QR_RESCANNED", subject: qr.id, qrCodeId: qr.id,
      message: `Sticker #${qr.serial} was scanned ${n} times in 24 hours after it was already used. It may have been copied.`,
    });
  }
}

export async function checkDeviceVelocity(merchantId: string, deviceId: string) {
  const n = await db.qrCode.count({ where: { merchantId, deviceId, usedAt: { gte: lastDay() } } });
  if (n >= CLAIMS_PER_DEVICE_PER_DAY) {
    await raiseAlert({ merchantId, type: "DEVICE_VELOCITY", subject: deviceId, deviceId, message: `One phone claimed ${n} stickers in 24 hours.` });
  }
}
