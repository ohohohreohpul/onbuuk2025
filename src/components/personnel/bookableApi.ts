import { supabase } from '../../lib/supabase';

export interface BookableService { id: string; name: string }
export interface BookableState { isActive: boolean; services: BookableService[]; chosen: string[] }

/** The calendar side of a person: active flag, all treatments of the shop, the ones they do. */
export async function loadBookable(businessId: string, specialistId: string): Promise<BookableState> {
  const [specialist, services, links] = await Promise.all([
    supabase.from('specialists').select('is_active').eq('id', specialistId).eq('business_id', businessId).single(),
    supabase.from('services').select('id, name').eq('business_id', businessId).order('name'),
    supabase.from('specialist_services').select('service_id').eq('specialist_id', specialistId),
  ]);
  const error = specialist.error ?? services.error ?? links.error;
  if (error) throw new Error(error.message);
  return {
    isActive: Boolean(specialist.data?.is_active),
    services: services.data ?? [],
    chosen: (links.data ?? []).map((row) => row.service_id as string),
  };
}

export async function setBookableActive(businessId: string, specialistId: string, isActive: boolean): Promise<void> {
  const { error } = await supabase.from('specialists')
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq('id', specialistId).eq('business_id', businessId);
  if (error) throw new Error(error.message);
}

export async function setBookableService(businessId: string, specialistId: string, serviceId: string, isOn: boolean): Promise<void> {
  const { error } = isOn
    ? await supabase.from('specialist_services').insert({ business_id: businessId, specialist_id: specialistId, service_id: serviceId })
    : await supabase.from('specialist_services').delete().eq('specialist_id', specialistId).eq('service_id', serviceId);
  if (error) throw new Error(error.message);
}
