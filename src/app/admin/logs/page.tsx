import { Badge, Empty, PageHead, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDateTime, maskPhone } from "@/lib/format";
import { pageAdmin } from "@/lib/session";

export default async function Logs() {
  await pageAdmin();
  const [messages, audit] = await Promise.all([db.notificationLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 }), db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 })]);
  return (
    <>
      <PageHead title="Logs" />
      <Section title="Messages" note="The last 100 WhatsApp and email messages. Skipped means the key is not set up.">
        {messages.length ? <Table head={["When", "Channel", "Message", "To", "Result", "Problem"]}>{messages.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{fmtDateTime(m.createdAt)}</td><td>{m.channel}</td><td>{m.template}</td><td>{m.channel === "whatsapp" ? maskPhone(m.recipient) : m.recipient}</td><td><Badge tone={m.status === "sent" ? "ok" : m.status === "failed" ? "bad" : "mute"}>{m.status}</Badge></td><td className="text-sm">{m.error}</td></tr>)}</Table> : <Empty>No messages yet.</Empty>}
      </Section>
      <Section title="Important actions">
        {audit.length ? <Table head={["When", "Action", "Detail"]}>{audit.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{fmtDateTime(a.createdAt)}</td><td>{a.action}</td><td className="break-all text-sm">{a.detail}</td></tr>)}</Table> : <Empty>Nothing yet.</Empty>}
      </Section>
    </>
  );
}
