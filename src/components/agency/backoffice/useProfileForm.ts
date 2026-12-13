import { useState } from 'react';
import {
  formFromProfile, hasErrors, toProfilePayload, validateProfileForm,
  type ClientProfile, type ProfileErrors, type ProfileField, type ProfileForm, type ProfilePayload,
} from './clientProfile';

/**
 * Form state for a customer record. Errors show after the first save attempt and then
 * follow every keystroke, so a fixed field clears its message right away.
 */
export function useProfileForm(profile: ClientProfile | null) {
  const [form, setForm] = useState<ProfileForm>(() => formFromProfile(profile));
  const [isChecked, setIsChecked] = useState(false);
  const errors: ProfileErrors = isChecked ? validateProfileForm(form) : {};

  const update = (field: ProfileField, value: string) => setForm((current) => ({ ...current, [field]: value }));

  /** The payload when the form is valid; null (and errors shown) otherwise. */
  const checkedPayload = (): ProfilePayload | null => {
    setIsChecked(true);
    return hasErrors(validateProfileForm(form)) ? null : toProfilePayload(form);
  };

  return { form, errors, update, checkedPayload, hasErrors: hasErrors(errors) };
}
