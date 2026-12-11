import supabase from '../api/db-client.js';

export async function recordActivity(access, resource, action, recordId, description) {
  const { error } = await supabase.from('activity_logs').insert({
    user_id: access.user.id,
    username: access.membership.email.split('@')[0],
    resource,
    action,
    record_id: Number(recordId),
    description: String(description || '').slice(0, 200),
  });
  if (error) console.error('Activity log error:', error);
}
