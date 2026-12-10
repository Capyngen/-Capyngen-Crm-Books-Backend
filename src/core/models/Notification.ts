import mongoose, { Document, Schema } from 'mongoose';

export type NotificationType =
  | 'crm_deal'
  | 'approval_pending'
  | 'approval_approved'
  | 'approval_rejected'
  | 'email_sent'
  | 'email_failed'
  | 'plan_quota'
  | 'system';

export interface INotification extends Document {
  orgId: string;
  recipientUserId?: string;
  targetRoles?: string[];
  type: NotificationType;
  title: string;
  message: string;
  module?: string;
  entityId?: string;
  entityNumber?: string;
  link?: string;
  readBy: string[];
  emailNotified?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    orgId: { type: String, required: true, index: true },
    recipientUserId: { type: String, index: true },
    targetRoles: [{ type: String }],
    type: {
      type: String,
      enum: [
        'crm_deal',
        'approval_pending',
        'approval_approved',
        'approval_rejected',
        'email_sent',
        'email_failed',
        'plan_quota',
        'system',
      ],
      default: 'system',
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    module: { type: String },
    entityId: { type: String },
    entityNumber: { type: String },
    link: { type: String },
    readBy: [{ type: String }],
    emailNotified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

NotificationSchema.index({ orgId: 1, createdAt: -1 });

export const Notification =
  mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);
