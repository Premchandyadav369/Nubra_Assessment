-- Atomic order execution & cancellation helper functions for PostgreSQL
create or replace function public.nubra_cancel_order_atomic(p_order_id uuid)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order
  from public.orders
  where id = p_order_id and user_id = auth.uid()
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Order not found or unauthorized');
  end if;

  if v_order.status not in ('OPEN', 'PARTIALLY_FILLED', 'SUBMITTED') then
    return jsonb_build_object('ok', false, 'error', format('Order cannot be cancelled in %s state', v_order.status));
  end if;

  update public.orders
  set status = 'CANCELLED', updated_at = now()
  where id = p_order_id;

  insert into public.order_events (order_id, user_id, from_status, to_status, reason)
  values (p_order_id, auth.uid(), v_order.status, 'CANCELLED', 'Cancelled by user');

  insert into public.audit_logs (user_id, action, resource_type, resource_id, outcome)
  values (auth.uid(), 'CANCEL_ORDER', 'orders', p_order_id::text, 'SUCCESS');

  return jsonb_build_object('ok', true, 'order_id', p_order_id);
end;
$$;
