import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });

  const { orderId, fillPrice, fillQuantity } = await req.json();
  const { data: order } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .eq('user_id', user.id)
    .single();
  if (!order) return new Response(JSON.stringify({ error: 'Order not found' }), { status: 404, headers: corsHeaders });

  const qty = Math.min(order.remaining_quantity, Number(fillQuantity || order.remaining_quantity));
  const nextFilled = order.filled_quantity + qty;
  const nextRemaining = order.quantity - nextFilled;
  const nextStatus = nextRemaining === 0 ? 'EXECUTED' : 'PARTIALLY_FILLED';

  await supabase.from('order_executions').insert({
    order_id: orderId,
    user_id: user.id,
    quantity: qty,
    execution_price: fillPrice,
    charges: order.estimated_charges,
  });

  await supabase
    .from('orders')
    .update({ filled_quantity: nextFilled, remaining_quantity: nextRemaining, status: nextStatus, average_price: fillPrice })
    .eq('id', orderId);

  return new Response(JSON.stringify({ ok: true, status: nextStatus, filledQuantity: nextFilled }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
