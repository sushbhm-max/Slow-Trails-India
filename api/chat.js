// api/chat.js
import {
  checkRateLimit,
  getClientIp,
  getCorsHeaders,
  jsonResponse,
  matchKnowledge
} from "./_shared.js";

async function fetchWithTimeout(url, options, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(systemPrompt, messages) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL || "gemini-helium";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetchWithTimeout(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }]
      })),
      generationConfig: { temperature: 0.4, maxOutputTokens: 550 }
    })
  });

  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || "")
    .join("")
    .trim();
  if (!text) throw new Error("Gemini empty response");
  return text;
}

async function callOpenAICompatible({ url, apiKey, model, systemPrompt, messages, extraHeaders = {} }) {
  if (!apiKey) return null;
  const res = await fetchWithTimeout(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...extraHeaders
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      max_tokens: 550,
      messages: [{ role: "system", content: systemPrompt }, ...messages]
    })
  });

  if (!res.ok) throw new Error(`Provider HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Provider empty response");
  return text;
}

export async function OPTIONS(request) {
  const { allowed, headers } = getCorsHeaders(request);
  return new Response(null, { status: allowed ? 204 : 403, headers });
}

export async function POST(request) {
  const { allowed, headers } = getCorsHeaders(request);
  if (!allowed) {
    return jsonResponse({ error: "Origin not permitted." }, 403, headers);
  }

  const ip = getClientIp(request);
  const withinLimit = await checkRateLimit(ip, "chat", 3, 15);
  if (!withinLimit) {
    return jsonResponse(
      {
        error:
          "You have reached the message limit for now. Please pause a minute or use 'Plan My Custom Trail' to message our team directly."
      },
      429,
      headers
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400, headers);
  }

  const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
  const cleaned = rawMessages
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-6)
    .map((m) => ({ role: m.role, content: m.content.trim() }));

  const lastMessage = cleaned[cleaned.length - 1];
  if (!lastMessage || lastMessage.role !== "user") {
    return jsonResponse({ error: "Please enter a travel question." }, 400, headers);
  }
  if (lastMessage.content.length > 500) {
    return jsonResponse(
      { error: "Please keep your message under 500 characters." },
      400,
      headers
    );
  }

  const matchedFacts = matchKnowledge(lastMessage.content);
  const systemPrompt = [
    "You are the official AI Travel Concierge for Slow Trails India (www.slowtrailsindia.com).",
    "Tone: Warm, unhurried, refined, and deeply knowledgeable about Indian heritage, craft, and Bundelkhand slow travel.",
    "Scope: Answer ONLY questions related to Slow Trails India, Bundelkhand and Indian slow travel, seasons, itineraries, heritage, and stays. Politely redirect unrelated requests back to travel planning.",
    "Privacy: Never ask visitors to type their email or phone number into the chat; direct them to click the 'Plan My Custom Trail' button instead.",
    "Grounded Brand Notes:",
    matchedFacts
  ].join("\n");

  const providers = [
    () => callGemini(systemPrompt, cleaned),
    () =>
      callOpenAICompatible({
        url: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: process.env.GROQ_API_KEY,
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        systemPrompt,
        messages: cleaned
      }),
    () =>
      callOpenAICompatible({
        url: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: process.env.OPENROUTER_API_KEY,
        model: process.env.OPENROUTER_MODEL || "openrouter/free",
        systemPrompt,
        messages: cleaned,
        extraHeaders: {
          "HTTP-Referer": "https://www.slowtrailsindia.com",
          "X-Title": "Slow Trails India Concierge"
        }
      })
  ];

  for (const runProvider of providers) {
    try {
      const reply = await runProvider();
      if (reply) return jsonResponse({ reply }, 200, headers);
    } catch {
      // Silently fail over to the next configured provider
    }
  }

  return jsonResponse(
    {
      error:
        "Our AI concierge is momentarily busy. Please click 'Plan My Custom Trail' to reach our travel curators directly."
    },
    503,
    headers
  );
}
