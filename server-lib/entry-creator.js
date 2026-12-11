import supabase from '../api/db-client.js';

export const userCode = id => `USR-${String(id).padStart(4, '0')}`;

export async function listCreators(resource) {
  const { data, error } = await supabase.from('entry_creators').select('record_id, creator_code, creator_username').eq('resource', resource);
  if (error) throw error;
  return data;
}

export async function saveCreator(access, resource, recordId, requestedCode, isNew) {
  const { data: existing, error: findError } = await supabase.from('entry_creators').select('id, creator_code, creator_username').eq('resource', resource).eq('record_id', recordId).maybeSingle();
  if (findError) throw findError;
  if (isNew) {
    const payload = { resource, record_id: recordId, creator_code: access.membership.user_code, creator_username: access.membership.email.split('@')[0] };
    const { data, error } = await supabase.from('entry_creators').insert(payload).select('*').single();
    if (error) throw error;
    return data;
  }
  if (requestedCode && requestedCode !== existing?.creator_code) {
    if (access.membership.role !== 'supreme') throw new Error('Only the supreme owner can assign a user ID.');
    const cleanCode = String(requestedCode).trim().toLowerCase();
    const { data: code, error: codeError } = await supabase.from('workspace_user_codes').select('membership_id, user_code').eq('user_code', cleanCode).maybeSingle();
    if (codeError) throw codeError;
    const fallback = /^USR-(\d+)$/i.exec(cleanCode);
    const memberId = code?.membership_id || (fallback ? Number(fallback[1]) : null);
    if (!memberId) throw new Error('Enter a User ID from Team access, such as VAS-001.');
    const { data: member, error: memberError } = await supabase.from('workspace_users').select('id, email').eq('id', memberId).maybeSingle();
    if (memberError) throw memberError;
    if (!member) throw new Error('That user ID does not exist.');
    const values = { creator_code: code?.user_code || userCode(member.id), creator_username: member.email.split('@')[0] };
    const query = existing ? supabase.from('entry_creators').update(values).eq('id', existing.id) : supabase.from('entry_creators').insert({ resource, record_id: recordId, ...values });
    const { data, error } = await query.select('*').single();
    if (error) throw error;
    return data;
  }
  return existing;
}

export async function removeCreator(resource, recordId) {
  const { error } = await supabase.from('entry_creators').delete().eq('resource', resource).eq('record_id', recordId);
  if (error) console.error('Entry creator cleanup error:', error);
}
