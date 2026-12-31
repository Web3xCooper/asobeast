import type { SendMailOptions } from 'nodemailer/lib/mailer';
import type { EmailContent } from './render-email';
import { repairedRecipient } from './smtp-envelope';

export interface OutgoingMail extends EmailContent {
  to: string;
  headers?: Readonly<Record<string, string>>;
}

export const DKIM_SIGNED_HEADERS =
  'from:to:subject:date:message-id:mime-version:content-type:list-unsubscribe:list-unsubscribe-post:auto-submitted';

const AUTOMATED_MAIL_HEADERS: Readonly<Record<string, string>> = {
  'Auto-Submitted': 'auto-generated',
  'X-Auto-Response-Suppress': 'All',
};

export function outgoingMessage(
  from: SendMailOptions['from'],
  mail: OutgoingMail,
): SendMailOptions {
  const repaired = repairedRecipient(from, mail.to);
  return {
    from,
    to: repaired?.to ?? mail.to,
    ...(repaired ? { envelope: repaired.envelope } : {}),
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    headers: { ...mail.headers, ...AUTOMATED_MAIL_HEADERS },
  };
}
