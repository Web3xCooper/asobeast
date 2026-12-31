import type { SendMailOptions } from 'nodemailer/lib/mailer';
import {
  localPartHidesCharacter,
  withoutHiddenDomainCharacters,
} from './address-characters';

type Envelope = NonNullable<SendMailOptions['envelope']>;

export interface RepairedRecipient {
  to: string;
  envelope: Envelope;
}

export function repairedRecipient(
  from: SendMailOptions['from'],
  to: string,
): RepairedRecipient | undefined {
  const at = to.lastIndexOf('@');
  if (at < 1 || to.includes('<') || to.includes('>')) return undefined;
  const local = to.slice(0, at);
  const domain = to.slice(at + 1);
  const repairedDomain = withoutHiddenDomainCharacters(domain);
  const hidesLocal = localPartHidesCharacter(local);
  if (!hidesLocal && repairedDomain === domain) return undefined;

  const recipient = `${envelopeLocal(local, hidesLocal)}@${repairedDomain}`;
  return {
    to: recipient,
    envelope: { from, to: recipient },
  };
}

function envelopeLocal(local: string, hidesCharacter: boolean): string {
  if (!hidesCharacter || (local.startsWith('"') && local.endsWith('"'))) {
    return local;
  }
  return `"${local.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
}
