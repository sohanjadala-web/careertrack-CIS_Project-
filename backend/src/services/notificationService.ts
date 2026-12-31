import crypto from 'node:crypto';
import { SendEmailCommand, SESClient } from '@aws-sdk/client-ses';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import type { DatabaseState, NotificationItem, NotificationType } from '../types/models.js';

let sesClient: SESClient | null = null;
let snsClient: SNSClient | null = null;

const isSesConfigured = () => Boolean(env.notifications.sesFromEmail);
const isSnsConfigured = () => Boolean(env.notifications.snsTopicArn);

export async function dispatchNotification(
  state: DatabaseState,
  params: {
    userId: string;
    title: string;
    message: string;
    type: NotificationType;
    linkPath?: string | null;
    sendSnsBroadcast?: boolean;
  }
): Promise<NotificationItem> {
  const user = state.users.find((u) => u.id === params.userId);
  const prefs = state.notificationPreferences.find((p) => p.userId === params.userId);
  const wantsEmail = prefs ? prefs.emailEnabled : true;
  const wantsSns = prefs ? prefs.snsAlertsEnabled : false;

  let deliveryStatus: NotificationItem['deliveryStatus'] = 'delivered';
  let channel: NotificationItem['channel'] = 'in_app';

  if (wantsEmail && user?.email) {
    if (isSesConfigured()) {
      try {
        if (!sesClient) sesClient = new SESClient({ region: env.awsRegion });
        await sesClient.send(
          new SendEmailCommand({
            Source: env.notifications.sesFromEmail,
            Destination: { ToAddresses: [user.email] },
            Message: {
              Subject: { Data: `[CareerTrack] ${params.title}` },
              Body: { Text: { Data: `${params.message}\n\nOpen CareerTrack to view details.` } },
            },
          })
        );
        deliveryStatus = 'sent_ses';
        channel = 'multi';
      } catch (err) {
        logger.error('SES send failed', { error: err instanceof Error ? err.message : String(err) });
        deliveryStatus = 'failed';
      }
    } else {
      deliveryStatus = 'queued_local';
    }
  }

  if ((params.sendSnsBroadcast || wantsSns) && isSnsConfigured()) {
    try {
      if (!snsClient) snsClient = new SNSClient({ region: env.awsRegion });
      await snsClient.send(
        new PublishCommand({
          TopicArn: env.notifications.snsTopicArn,
          Subject: params.title.slice(0, 95),
          Message: JSON.stringify({
            title: params.title,
            message: params.message,
            type: params.type,
            userId: params.userId,
          }),
        })
      );
      if (deliveryStatus !== 'sent_ses') deliveryStatus = 'sent_sns';
      channel = 'multi';
    } catch (err) {
      logger.error('SNS publish failed', { error: err instanceof Error ? err.message : String(err) });
    }
  }

  const item: NotificationItem = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    userId: params.userId,
    title: params.title,
    message: params.message,
    type: params.type,
    channel,
    deliveryStatus,
    linkPath: params.linkPath || null,
    isRead: false,
    createdAt: new Date().toISOString(),
  };

  state.notifications.unshift(item);
  return item;
}
