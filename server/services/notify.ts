import { prisma } from "../db";

type NotifType = "EMERGENCY" | "REQUEST_STATUS" | "LOW_STOCK" | "REMINDER" | "CAMP";

export async function createNotification(params: {
  userId: string;
  type: NotifType;
  title: string;
  message: string;
}) {
  const prefs = await prisma.notificationPreference.findUnique({ where: { userId: params.userId } });
  if (prefs) {
    const allowed =
      (params.type === "EMERGENCY" && prefs.emergencyAlerts) ||
      (params.type === "REQUEST_STATUS" && prefs.statusUpdates) ||
      (params.type === "LOW_STOCK" && prefs.stockAlerts) ||
      (params.type === "REMINDER" && prefs.donorReminders) ||
      (params.type === "CAMP" && prefs.campAnnouncements);
    if (!allowed) return null;
  }

  return prisma.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
    },
  });
}
