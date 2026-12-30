import { describe, expect, it } from 'vitest';
import { EMAIL_MARK_PATH, PRODUCT_NAME, SUPPORT_EMAIL } from './brand';

describe('brand', () => {
  it('names the product ASO Sage', () => {
    expect(PRODUCT_NAME).toBe('ASO Sage');
  });

  it('answers support at the asosage.com mailbox', () => {
    expect(SUPPORT_EMAIL).toBe('support@asosage.com');
  });

  it('serves the email mark from the public brand folder', () => {
    expect(EMAIL_MARK_PATH).toBe('/brand/email-mark.png');
  });
});
