import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const { order, mode } = await req.json();
  const apiUrl = Deno.env.get('INTELLIGENCE_API_URL');
  const apiKey = Deno.env.get('INTELLIGENCE_API_KEY');
  const model = Deno.env.get('INTELLIGENCE_MODEL');

  if (!apiUrl || !apiKey || !model) {
    return new Response(
      JSON.stringify({
        configured: false,
        answer: `Order ${order?.id ?? ''} (${order?.symbol ?? ''}) is in state ${order?.status ?? 'UNKNOWN'}.`,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }

  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'You are Nubra Intelligence. Explain the simulated order clearly without exposing internal provider names.' },
        { role: 'user', content: `Mode: ${mode}. Order: ${JSON.stringify(order)}` },
      ],
    }),
  });
  const data = await res.json();
  return new Response(JSON.stringify({ configured: true, answer: data.choices?.[0]?.message?.content ?? '' }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
