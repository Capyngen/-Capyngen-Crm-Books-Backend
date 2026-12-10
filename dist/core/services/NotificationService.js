"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Notification_1 = require("../models/Notification");
const emailService_1 = require("./emailService");
class NotificationService {
    /**
     * Resolves all Admin / Owner email addresses for a company from UserOrganization,
     * Employee records, and companyprofiles fallback.
     */
    static async resolveTenantAdminEmails(orgId) {
        const emails = new Set();
        if (!orgId)
            return [];
        try {
            const objId = mongoose_1.default.Types.ObjectId.isValid(orgId) ? new mongoose_1.default.Types.ObjectId(orgId) : null;
            const orgScope = {
                $or: [
                    { orgId: String(orgId) },
                    { companyId: String(orgId) },
                    ...(objId ? [{ orgId: objId }, { companyId: objId }] : []),
                ],
            };
            const orgUsers = await mongoose_1.default.connection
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
                if (u?.email && String(u.email).includes('@'))
                    emails.add(String(u.email).trim().toLowerCase());
            }
            const adminEmps = await mongoose_1.default.connection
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
                if (e?.email && String(e.email).includes('@'))
                    emails.add(String(e.email).trim().toLowerCase());
            }
            if (emails.size === 0) {
                const company = await mongoose_1.default.connection.collection('companyprofiles').findOne({
                    $or: [...(objId ? [{ _id: objId }] : []), { _id: String(orgId) }],
                });
                if (company?.email && String(company.email).includes('@')) {
                    emails.add(String(company.email).trim().toLowerCase());
                }
            }
        }
        catch (err) {
            console.warn('[NotificationService] Admin email resolution warning:', err?.message || err);
        }
        return Array.from(emails);
    }
    /**
     * Creates an in-app Bell notification targeted at company Admins/Managers and
     * optionally dispatches an Admin alert email via SMTP.
     */
    static async notifyAdmins(params) {
        try {
            const notif = await Notification_1.Notification.create({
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
                        const res = await emailService_1.emailService.sendNotificationEmail({
                            to: email,
                            orgId: String(params.orgId),
                            subject: params.emailSubject || `[Orinite ERP] ${params.title}`,
                            heading: params.title,
                            summary: params.message,
                            details: params.emailDetails,
                        });
                        if (res.success)
                            anySent = true;
                    }
                    if (anySent) {
                        notif.emailNotified = true;
                        await notif.save().catch(() => { });
                    }
                }
            }
            return notif;
        }
        catch (err) {
            console.error('[NotificationService] notifyAdmins error:', err?.message || err);
            return null;
        }
    }
    /**
     * Creates an in-app Bell notification for a specific user (e.g. approval creator)
     * and optionally sends them a direct SMTP status email.
     */
    static async notifyUser(params) {
        try {
            const notif = await Notification_1.Notification.create({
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
                    const objId = mongoose_1.default.Types.ObjectId.isValid(params.recipientUserId)
                        ? new mongoose_1.default.Types.ObjectId(params.recipientUserId)
                        : null;
                    const emp = await mongoose_1.default.connection.collection('employees').findOne({
                        $or: [...(objId ? [{ _id: objId }] : []), { _id: String(params.recipientUserId) }],
                    });
                    email = emp?.email;
                }
                if (email && String(email).includes('@')) {
                    const res = await emailService_1.emailService.sendNotificationEmail({
                        to: String(email).trim(),
                        orgId: String(params.orgId),
                        subject: params.emailSubject || `[Orinite ERP] ${params.title}`,
                        heading: params.title,
                        summary: params.message,
                        details: params.emailDetails,
                    });
                    if (res.success) {
                        notif.emailNotified = true;
                        await notif.save().catch(() => { });
                    }
                }
            }
            return notif;
        }
        catch (err) {
            console.error('[NotificationService] notifyUser error:', err?.message || err);
            return null;
        }
    }
    static async getForUser(orgId, userId, roleName, limit = 30) {
        const cleanOrg = String(orgId);
        const cleanUser = String(userId || '');
        const roleLower = String(roleName || '').toLowerCase();
        const isAdminOrMgr = roleLower.includes('admin') || roleLower.includes('owner') || roleLower.includes('manager');
        const audienceOr = [];
        if (cleanUser) {
            audienceOr.push({ recipientUserId: cleanUser });
        }
        if (isAdminOrMgr || !cleanUser) {
            audienceOr.push({ recipientUserId: { $exists: false } }, { recipientUserId: null }, { targetRoles: { $in: ['Admin', 'Owner', 'Manager'] } });
        }
        const docs = await Notification_1.Notification.find({
            orgId: cleanOrg,
            ...(audienceOr.length > 0 ? { $or: audienceOr } : {}),
        })
            .sort({ createdAt: -1 })
            .limit(Math.min(limit, 50))
            .lean();
        const items = docs.map((d) => {
            const readBy = Array.isArray(d.readBy) ? d.readBy : [];
            const isRead = cleanUser ? readBy.includes(cleanUser) : readBy.length > 0;
            return {
                ...d,
                isRead,
            };
        });
        const unreadCount = items.filter((n) => !n.isRead).length;
        return { notifications: items, unreadCount };
    }
    static async markAsRead(orgId, notificationId, userId) {
        if (!mongoose_1.default.Types.ObjectId.isValid(notificationId))
            return null;
        const reader = String(userId || 'org_reader');
        return Notification_1.Notification.findOneAndUpdate({ _id: notificationId, orgId: String(orgId) }, { $addToSet: { readBy: reader } }, { new: true }).lean();
    }
    static async markAllAsRead(orgId, userId) {
        const reader = String(userId || 'org_reader');
        return Notification_1.Notification.updateMany({ orgId: String(orgId), readBy: { $ne: reader } }, { $addToSet: { readBy: reader } });
    }
}
exports.NotificationService = NotificationService;
