import supabase from './db-client.js';
import { requireAccess } from '../server-lib/access.js';
import { recordActivity } from '../server-lib/activity-log.js';
import { listCreators, saveCreator, removeCreator } from '../server-lib/entry-creator.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const access = await requireAccess(req, res, req.method === 'GET' ? 'read' : req.method === 'DELETE' ? 'delete' : 'write', 'sources');
    if (!access) return;
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('sources').select('*').order('id', { ascending: false });
      if (error) throw error;
      const { data: refs, error: refsError } = await supabase.from('source_refs').select('source_id, ref_person');
      if (refsError) throw refsError;
      const { data: refPhones, error: phonesError } = await supabase.from('source_ref_phones').select('source_id, ref_phone');
      if (phonesError) throw phonesError;
      const creators = await listCreators('sources');
      return res.status(200).json(data.map(source => ({ ...source, ref_person: refs.find(ref => ref.source_id === source.id)?.ref_person || '', ref_phone: refPhones.find(ref => ref.source_id === source.id)?.ref_phone || '', creator_code: creators.find(entry => entry.record_id === source.id)?.creator_code || '', creator_username: creators.find(entry => entry.record_id === source.id)?.creator_username || '' })));
    }
    if (req.method === 'POST') {
      const { name, type, contact, phone, location, notes, ref_person, ref_phone } = req.body || {};
      if (!name?.trim() || !type?.trim()) return res.status(400).json({ error: 'Name and type are required.' });
      const { data, error } = await supabase.from('sources').insert({ name: name.trim(), type, contact: contact || '', phone: phone || '', location: location || '', notes: notes || '' }).select('*').single();
      if (error) throw error;
      const { error: refError } = await supabase.from('source_refs').insert({ source_id: data.id, ref_person: (ref_person || '').trim() }).select('*').single();
      if (refError) throw refError;
      const { error: phoneError } = await supabase.from('source_ref_phones').insert({ source_id: data.id, ref_phone: (ref_phone || '').trim() }).select('*').single();
      if (phoneError) throw phoneError;
      await saveCreator(access, 'sources', data.id, null, true);
      await recordActivity(access, 'Work Sources', 'created', data.id, data.name);
      return res.status(201).json({ ...data, ref_person: (ref_person || '').trim(), ref_phone: (ref_phone || '').trim() });
    }
    if (req.method === 'PUT') {
      const { id, name, type, contact, phone, location, notes, ref_person, ref_phone, creator_code } = req.body || {};
      if (!id || !name?.trim() || !type?.trim()) return res.status(400).json({ error: 'Name and type are required.' });
      const { data, error } = await supabase.from('sources').update({ name: name.trim(), type, contact: contact || '', phone: phone || '', location: location || '', notes: notes || '' }).eq('id', id).select('*').single();
      if (error) throw error;
      const { data: existing, error: findError } = await supabase.from('source_refs').select('id').eq('source_id', id).maybeSingle();
      if (findError) throw findError;
      const refQuery = existing ? supabase.from('source_refs').update({ ref_person: (ref_person || '').trim() }).eq('id', existing.id) : supabase.from('source_refs').insert({ source_id: id, ref_person: (ref_person || '').trim() });
      const { error: refError } = await refQuery.select('*').single();
      if (refError) throw refError;
      const { data: existingPhone, error: findPhoneError } = await supabase.from('source_ref_phones').select('id').eq('source_id', id).maybeSingle();
      if (findPhoneError) throw findPhoneError;
      const phoneQuery = existingPhone ? supabase.from('source_ref_phones').update({ ref_phone: (ref_phone || '').trim() }).eq('id', existingPhone.id) : supabase.from('source_ref_phones').insert({ source_id: id, ref_phone: (ref_phone || '').trim() });
      const { error: phoneError } = await phoneQuery.select('*').single();
      if (phoneError) throw phoneError;
      await saveCreator(access, 'sources', data.id, access.membership.role === 'supreme' ? creator_code : null, false);
      await recordActivity(access, 'Work Sources', 'updated', data.id, data.name);
      return res.status(200).json({ ...data, ref_person: (ref_person || '').trim(), ref_phone: (ref_phone || '').trim() });
    }
    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'ID is required.' });
      const { error } = await supabase.from('sources').delete().eq('id', id);
      if (error) throw error;
      await removeCreator('sources', id);
      await recordActivity(access, 'Work Sources', 'deleted', id, `Source #${id}`);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) { console.error('Sources API error:', err); return res.status(500).json({ error: err.message }); }
}
