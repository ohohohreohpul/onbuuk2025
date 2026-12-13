import type { ClientPlan } from '../agencyApi';

export const MAX_AI_REPLIES = 100_000;

/** Product plan and monthly AI replies as edited in the package tab. */
export interface PlanState {
  plan: ClientPlan;
  aiReplies: string;
}

export const isAiAllowanceValid = (value: string): boolean => {
  const number = Number(value);
  return value.trim() !== '' && Number.isInteger(number) && number >= 0 && number <= MAX_AI_REPLIES;
};
