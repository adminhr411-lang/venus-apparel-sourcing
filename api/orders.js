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
    const access = await requireAccess(req, res, req.method === 'GET' ? 'read' : req.method === 'DELETE' ? 'delete' : 'write', 'orders');
    if (!access) return;
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('orders').select('*').order('id', { ascending: false });
      if (error) throw error;
      const { data: details, error: detailsError } = await supabase.from('order_details').select('*');
      if (detailsError) throw detailsError;
      const { data: schedules, error: scheduleError } = await supabase.from('order_schedule').select('order_id, placed_date');
      if (scheduleError) throw scheduleError;
      const { data: items, error: itemsError } = await supabase.from('order_items').select('order_id, item_name');
      if (itemsError) throw itemsError;
      const creators = await listCreators('orders');
      return res.status(200).json(data.map(order => {
        const detail = details.find(item => item.order_id === order.id);
        const fields = detail ? { order_qty: detail.order_qty, unit_price: detail.unit_price, factory_cm: detail.factory_cm, commission_per_unit: detail.commission_per_unit } : {};
        return { ...order, ...fields, placed_date: schedules.find(item => item.order_id === order.id)?.placed_date || null, item_name: items.find(item => item.order_id === order.id)?.item_name || '', creator_code: creators.find(entry => entry.record_id === order.id)?.creator_code || '', creator_username: creators.find(entry => entry.record_id === order.id)?.creator_username || '' };
      }));
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      const { id, title, item_name, order_code, source_id, factory_id, order_value, commission_rate, status, due_date, placed_date, notes, order_qty, unit_price, factory_cm, commission_per_unit, creator_code } = req.body || {};
      const hasQty = order_qty !== '' && order_qty != null;
      const hasUnitPrice = unit_price !== '' && unit_price != null;
      const hasCommissionPerUnit = commission_per_unit !== '' && commission_per_unit != null;
      const qty = hasQty ? Number(order_qty) : null;
      const unitPrice = hasUnitPrice ? Number(unit_price) : null;
      const perUnit = hasCommissionPerUnit ? Number(commission_per_unit) : null;
      const value = qty && unitPrice ? qty * unitPrice : Number(order_value);
      const rate = perUnit !== null && unitPrice ? perUnit / unitPrice * 100 : Number(commission_rate);
      if (!title?.trim() || !source_id || !factory_id || !Number.isFinite(value) || value <= 0 || !Number.isFinite(rate) || rate < 0 || rate > 100 || (hasQty && (!Number.isInteger(qty) || qty <= 0)) || (hasUnitPrice && (!Number.isFinite(unitPrice) || unitPrice <= 0)) || (hasQty !== hasUnitPrice) || (factory_cm !== '' && factory_cm != null && (!Number.isFinite(Number(factory_cm)) || Number(factory_cm) < 0)) || (hasCommissionPerUnit && (!Number.isFinite(perUnit) || perUnit < 0))) return res.status(400).json({ error: 'Please enter a valid quantity, unit price, factory CM and commission.' });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(placed_date || '') || (due_date && (!/^\d{4}-\d{2}-\d{2}$/.test(due_date) || due_date < placed_date))) return res.status(400).json({ error: 'Enter a valid order placed date and a shipment date on or after it.' });
      if (req.method === 'PUT' && !id) return res.status(400).json({ error: 'ID is required.' });
      const payload = { title: title.trim(), order_code: order_code || '', source_id: Number(source_id), factory_id: Number(factory_id), order_value: value, commission_rate: rate, status: status || 'In Progress', due_date: due_date || null, notes: notes || '' };
      const query = req.method === 'POST' ? supabase.from('orders').insert(payload) : supabase.from('orders').update(payload).eq('id', id);
      const { data, error } = await query.select('*').single();
      if (error) throw error;
      const detailPayload = { order_id: data.id, order_qty: qty, unit_price: unitPrice, factory_cm: factory_cm === '' || factory_cm == null ? null : Number(factory_cm), commission_per_unit: perUnit };
      const { data: existing, error: findError } = await supabase.from('order_details').select('id').eq('order_id', data.id).maybeSingle();
      if (findError) throw findError;
      const detailQuery = existing ? supabase.from('order_details').update(detailPayload).eq('id', existing.id) : supabase.from('order_details').insert(detailPayload);
      const { data: detail, error: detailError } = await detailQuery.select('*').single();
      if (detailError) throw detailError;
      const { data: existingSchedule, error: findScheduleError } = await supabase.from('order_schedule').select('id').eq('order_id', data.id).maybeSingle();
      if (findScheduleError) throw findScheduleError;
      const scheduleQuery = existingSchedule ? supabase.from('order_schedule').update({ placed_date }).eq('id', existingSchedule.id) : supabase.from('order_schedule').insert({ order_id: data.id, placed_date });
      const { error: saveScheduleError } = await scheduleQuery.select('*').single();
      if (saveScheduleError) throw saveScheduleError;
      const { data: existingItem, error: findItemError } = await supabase.from('order_items').select('id').eq('order_id', data.id).maybeSingle();
      if (findItemError) throw findItemError;
      const itemQuery = existingItem ? supabase.from('order_items').update({ item_name: (item_name || '').trim() }).eq('id', existingItem.id) : supabase.from('order_items').insert({ order_id: data.id, item_name: (item_name || '').trim() });
      const { error: saveItemError } = await itemQuery.select('*').single();
      if (saveItemError) throw saveItemError;
      const { id: detailId, order_id: orderId, ...fields } = detail;
      await saveCreator(access, 'orders', data.id, access.membership.role === 'supreme' ? creator_code : null, req.method === 'POST');
      await recordActivity(access, 'Work Orders', req.method === 'POST' ? 'created' : 'updated', data.id, data.title);
      return res.status(req.method === 'POST' ? 201 : 200).json({ ...data, ...fields, placed_date, item_name: (item_name || '').trim() });
    }
    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'ID is required.' });
      const { error } = await supabase.from('orders').delete().eq('id', id);
      if (error) throw error;
      await removeCreator('orders', id);
      await recordActivity(access, 'Work Orders', 'deleted', id, `Order #${id}`);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) { console.error('Orders API error:', err); return res.status(500).json({ error: err.message }); }
}
