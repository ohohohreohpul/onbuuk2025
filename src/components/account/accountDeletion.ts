import { supabase } from '../../lib/supabase';

/** When the signed-in user asked for their account to be deleted, or null. */
export async function loadDeletionRequestedAt(): Promise<string | null> {
  const { data, error } = await supabase.rpc('account_deletion_requested_at');
  if (error) {
    console.error('Could not read the deletion request:', error);
    throw new Error(error.message);
  }
  return (data as string | null) ?? null;
}

/** Asks for deletion (once; asking again keeps the first date) and returns when it was asked. */
export async function requestAccountDeletion(reason: string): Promise<string> {
  const { data, error } = await supabase.rpc('request_account_deletion', { p_reason: reason.trim() || null });
  if (error) {
    console.error('Could not request account deletion:', error);
    throw new Error(error.message);
  }
  return data as string;
}
