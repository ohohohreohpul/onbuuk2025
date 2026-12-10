import { describe, expect, it } from 'vitest';
import { emailSenderErrors } from './emailSenderForm';

const form = { fromEmail: 'hello@rerd.io', server: 'smtp.hostinger.com', username: 'hello@rerd.io', password: '' };

describe('emailSenderErrors', () => {
  it('needs a password only when none is stored yet', () => {
    expect(emailSenderErrors(form, false)).toEqual({ password: 'passwordNeeded' });
    expect(emailSenderErrors(form, true)).toEqual({});
  });

  it('rejects a bad address and server', () => {
    const errors = emailSenderErrors({ ...form, fromEmail: 'nope', server: 'smtp' }, true);
    expect(errors).toEqual({ fromEmail: 'invalidEmail', server: 'invalidServer' });
  });
});
