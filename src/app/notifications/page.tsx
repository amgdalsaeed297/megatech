import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CheckCircle2, GraduationCap } from "lucide-react";
import { markNotificationRead } from "@/app/actions/notifications";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireActiveStudent } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "الإشعارات" };
export const instant = false;

type Notification = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

export default async function NotificationsPage() {
  const student = await requireActiveStudent();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, body, href, read_at, created_at")
    .eq("recipient_id", student.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`تعذر تحميل الإشعارات: ${error.message}`);
  const notifications = (data ?? []) as Notification[];

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>مساحة الطالب</small></span>
        </Link>
        <div className="topbar-links"><Link href="/dashboard">لوحة الطالب</Link><LogoutButton /></div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div><h1>الإشعارات</h1><p>سجل التحديثات والتنبيهات المرتبطة بحسابك.</p></div>
          <span className="status-pill"><Bell size={14} /> {notifications.filter((item) => !item.read_at).length} غير مقروء</span>
        </div>
        <section className="notification-list">
          {notifications.map((notification) => (
            <article className={`dashboard-panel notification-card ${notification.read_at ? "" : "notification-unread"}`} key={notification.id}>
              <div className="notification-icon"><Bell size={18} /></div>
              <div className="notification-copy">
                <h2>{notification.title}</h2>
                <p>{notification.body}</p>
                <small>{new Date(notification.created_at).toLocaleString("ar-EG")}</small>
                {notification.href && <Link href={notification.href}>عرض التفاصيل</Link>}
              </div>
              {!notification.read_at && (
                <form action={markNotificationRead}>
                  <input type="hidden" name="notification_id" value={notification.id} />
                  <StatusActionButton className="small-button"><CheckCircle2 size={14} /> تم الاطلاع</StatusActionButton>
                </form>
              )}
            </article>
          ))}
          {!notifications.length && <div className="dashboard-empty">لا توجد إشعارات حتى الآن.</div>}
        </section>
      </main>
    </div>
  );
}
