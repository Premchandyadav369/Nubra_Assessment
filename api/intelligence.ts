/**
 * Vercel Serverless Function for Nubra Intelligence.
 * Keeps any optional external intelligence API keys strictly server-side.
 * Falls back cleanly with { configured: false } when no credentials are set.
 */
interface RequestLike {
  method?: string;
  body?: {
    intent?: string;
    query?: string;
    mode?: 'BEGINNER' | 'PRO';
    contextSummary?: Record<string, unknown>;
  };
}

interface ResponseLike {
  status: (code: number) => ResponseLike;
  json: (payload: unknown) => void;
}

export default async function handler(req: RequestLike, res: ResponseLike) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  const apiUrl = env.INTELLIGENCE_API_URL;
  const apiKey = env.INTELLIGENCE_API_KEY;
  const model = env.INTELLIGENCE_MODEL;

  if (!apiUrl || !apiKey || !model) {
    return res.status(200).json({ configured: false });
  }

  try {
    const { intent, query, mode, contextSummary } = req.body ?? {};
    const systemInstruction =
      mode === 'PRO'
        ? 'You are Nubra Intelligence inside NUBRA TRADE DESK. Provide concise, quantitative, accurate explanations of simulated trading data. Never claim to execute orders, never promise returns, and never mention external model or provider names.'
        : 'You are Nubra Intelligence inside NUBRA TRADE DESK. Explain trading concepts, charges, margin, and order states in clear, calm plain English for beginners. Never claim to execute orders, never promise returns, and never mention external model or provider names.';

    const upstream = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemInstruction },
          {
            role: 'user',
            content: `Intent: ${String(intent ?? 'ASK_NUBRA')}\nContext: ${JSON.stringify(contextSummary ?? {})}\nQuestion: ${String(query ?? '')}`,
          },
        ],
        temperature: 0.2,
        max_tokens: 350,
      }),
    });

    if (!upstream.ok) {
      return res.status(200).json({ configured: false });
    }

    const json = (await upstream.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const answer = json.choices?.[0]?.message?.content;
    if (!answer) {
      return res.status(200).json({ configured: false });
    }

    return res.status(200).json({ configured: true, answer });
  } catch {
    return res.status(200).json({ configured: false });
  }
}
