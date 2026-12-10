import mongoose from 'mongoose';
import { Notification, NotificationType } from '../models/Notification';
import { emailService } from './emailService';

interface NotifyAdminsParams {
  orgId: string;
  type: NotificationType;
  title: string;
  message: string;
  module?: string;
  entityId?: string;
  entityNumber?: string;
  link?: string;
  sendAdminEmail?: boolean;
  emailSubject?: string;
  emailDetails?: Array<{ label: string; value: string }>;
}

interface NotifyUserParams {
  orgId: string;
  recipientUserId?: string;
  recipientEmail?: string;
  type: NotificationType;
  title: string;
  message: string;
  module?: string;
  entityId?: string;
  entityNumber?: string;
  link?: string;
  sendEmail?: boolean;
  emailSubject?: string;
  emailDetails?: Array<{ label: string; value: string }>;
}

export class NotificationService {
  /**
   * Resolves all Admin / Owner email addresses for a company from UserOrganization,
   * Employee records, and companyprofiles fallback.
   */
  static async resolveTenantAdminEmails(orgId: string): Promise<string[]> {
    const emails = new Set<string>();
    if (!orgId) return [];

    try {
      const objId = mongoose.Types.ObjectId.isValid(orgId) ? new mongoose.Types.ObjectId(orgId) : null;
      const orgScope = {
        $or: [
          { orgId: String(orgId) },
          { companyId: String(orgId) },
          ...(objId ? [{ orgId: objId }, { companyId: objId }] : []),
        ],
      };

      const orgUsers = await mongoose.connection
        .collection('userorganizations')
        .find({
          ...orgScope,
          status: { $nin: ['Inactive', 'Deleted', 'Removed'] },
          $or: [
            { isAdmin: true },
            { role: { $regex: /^(admin|owner|super\s*admin)$/i } },
            { roleName: { $regex: /^(admin|owner|super\s*admin)$/i } },
          ],
        })
        .project({ email: 1 })
        .toArray();
      for (const u of orgUsers) {
        if (u?.email && String(u.email).includes('@')) emails.add(String(u.email).trim().toLowerCase());
      }

      const adminEmps = await mongoose.connection
        .collection('employees')
        .find({
          ...orgScope,
          status: { $nin: ['Terminated', 'Inactive', 'Deleted'] },
          $or: [
            { isAdmin: true },
            { isWorkspaceOwner: true },
            { role: { $regex: /^(admin|owner|super\s*admin|hradmin)$/i } },
          ],
        })
        .project({ email: 1 })
        .toArray();
      for (const e of adminEmps) {
        if (e?.email && String(e.email).includes('@')) emails.add(String(e.email).trim().toLowerCase());
      }

      if (emails.size === 0) {
        const company = await mongoose.connection.collection('companyprofiles').findOne({
          $or: [...(objId ? [{ _id: objId }] : []), { _id: String(orgId) as any }],
        });
        if (company?.email && String(company.email).includes('@')) {
          emails.add(String(company.email).trim().toLowerCase());
        }
      }
    } catch (err: any) {
      console.warn('[NotificationService] Admin email resolution warning:', err?.message || err);
    }

    return Array.from(emails);
  }

  /**
   * Creates an in-app Bell notification targeted at company Admins/Managers and
   * optionally dispatches an Admin alert email via SMTP.
   */
  static async notifyAdmins(params: NotifyAdminsParams) {
    try {
      const notif = await Notification.create({
        orgId: String(params.orgId),
        targetRoles: ['Admin', 'Owner', 'Manager'],
        type: params.type,
        title: params.title,
        message: params.message,
        module: params.module,
        entityId: params.entityId,
        entityNumber: params.entityNumber,
        link: params.link,
        readBy: [],
        emailNotified: false,
      });

      if (params.sendAdminEmail) {
        const adminEmails = await this.resolveTenantAdminEmails(String(params.orgId));
        if (adminEmails.length > 0) {
          let anySent = false;
          for (const email of adminEmails) {
            const res = await emailService.sendNotificationEmail({
              to: email,
              orgId: String(params.orgId),
              subject: params.emailSubject || `[Orinite ERP] ${params.title}`,
              heading: params.title,
              summary: params.message,
              details: params.emailDetails,
            });
            if (res.success) anySent = true;
          }
          if (anySent) {
            notif.emailNotified = true;
            await notif.save().catch(() => {});
          }
        }
      }

      return notif;
    } catch (err: any) {
      console.error('[NotificationService] notifyAdmins error:', err?.message || err);
      return null;
    }
  }

  /**
   * Creates an in-app Bell notification for a specific user (e.g. approval creator)
   * and optionally sends them a direct SMTP status email.
   */
  static async notifyUser(params: NotifyUserParams) {
    try {
      const notif = await Notification.create({
        orgId: String(params.orgId),
        ...(params.recipientUserId ? { recipientUserId: String(params.recipientUserId) } : { targetRoles: ['Admin', 'Owner'] }),
        type: params.type,
        title: params.title,
        message: params.message,
        module: params.module,
        entityId: params.entityId,
        entityNumber: params.entityNumber,
        link: params.link,
        readBy: [],
        emailNotified: false,
      });

      if (params.sendEmail) {
        let email = params.recipientEmail;
        if (!email && params.recipientUserId) {
          const objId = mongoose.Types.ObjectId.isValid(params.recipientUserId)
            ? new mongoose.Types.ObjectId(params.recipientUserId)
            : null;
          const emp: any = await mongoose.connection.collection('employees').findOne({
            $or: [...(objId ? [{ _id: objId }] : []), { _id: String(params.recipientUserId) as any }],
          });
          email = emp?.email;
        }
        if (email && String(email).includes('@')) {
          const res = await emailService.sendNotificationEmail({
            to: String(email).trim(),
            orgId: String(params.orgId),
            subject: params.emailSubject || `[Orinite ERP] ${params.title}`,
            heading: params.title,
            summary: params.message,
            details: params.emailDetails,
          });
          if (res.success) {
            notif.emailNotified = true;
            await notif.save().catch(() => {});
          }
        }
      }

      return notif;
    } catch (err: any) {
      console.error('[NotificationService] notifyUser error:', err?.message || err);
      return null;
    }
  }

  static async getForUser(orgId: string, userId?: string, roleName?: string, limit = 30) {
    const cleanOrg = String(orgId);
    const cleanUser = String(userId || '');
    const roleLower = String(roleName || '').toLowerCase();
    const isAdminOrMgr =
      roleLower.includes('admin') || roleLower.includes('owner') || roleLower.includes('manager');

    const audienceOr: any[] = [];
    if (cleanUser) {
      audienceOr.push({ recipientUserId: cleanUser });
    }
    if (isAdminOrMgr || !cleanUser) {
      audienceOr.push({ recipientUserId: { $exists: false } }, { recipientUserId: null }, { targetRoles: { $in: ['Admin', 'Owner', 'Manager'] } });
    }

    const docs = await Notification.find({
      orgId: cleanOrg,
      ...(audienceOr.length > 0 ? { $or: audienceOr } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(Math.min(limit, 50))
      .lean();

    const items = docs.map((d: any) => {
      const readBy = Array.isArray(d.readBy) ? d.readBy : [];
      const isRead = cleanUser ? readBy.includes(cleanUser) : readBy.length > 0;
      return {
        ...d,
        isRead,
      };
    });

    const unreadCount = items.filter((n: any) => !n.isRead).length;
    return { notifications: items, unreadCount };
  }

  static async markAsRead(orgId: string, notificationId: string, userId?: string) {
    if (!mongoose.Types.ObjectId.isValid(notificationId)) return null;
    const reader = String(userId || 'org_reader');
    return Notification.findOneAndUpdate(
      { _id: notificationId, orgId: String(orgId) },
      { $addToSet: { readBy: reader } },
      { new: true }
    ).lean();
  }

  static async markAllAsRead(orgId: string, userId?: string) {
    const reader = String(userId || 'org_reader');
    return Notification.updateMany(
      { orgId: String(orgId), readBy: { $ne: reader } },
      { $addToSet: { readBy: reader } }
    );
  }
}
