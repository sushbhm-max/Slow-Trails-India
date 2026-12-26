// api/lead.js
import {
  checkRateLimit,
  getClientIp,
  getCorsHeaders,
  jsonResponse
} from "./_shared.js";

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
  const withinLimit = await checkRateLimit(ip, "lead", 2, 5);
  if (!withinLimit) {
    return jsonResponse(
      { error: "Too many inquiry attempts. Please try again later." },
      429,
      headers
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request format." }, 400, headers);
  }

  // Honeypot anti-spam trap: silently succeed if filled by a bot
  if (body?.website) {
    return jsonResponse({ ok: true }, 200, headers);
  }

  const name = String(body?.name || "").trim().slice(0, 100);
  const email = String(body?.email || "").trim().slice(0, 120);
  const travelMonths = String(body?.travelMonths || "").trim().slice(0, 80);
  const groupSize = String(body?.groupSize || "").trim().slice(0, 40);
  const notes = String(body?.notes || "").trim().slice(0, 600);

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!name || !emailRegex.test(email)) {
    return jsonResponse(
      { error: "Please provide your name and a valid email address." },
      400,
      headers
    );
  }

  const resendKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.LEAD_TO_EMAIL;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL || "Slow Trails India <onboarding@resend.dev>";

  if (resendKey && toEmail) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject: `New Slow Trails Inquiry: ${name}`,
        text: [
          `Name: ${name}`,
          `Email: ${email}`,
          `Preferred Months: ${travelMonths || "Flexible"}`,
          `Group Size: ${groupSize || "Not specified"}`,
          `Notes:\n${notes || "None"}`
        ].join("\n")
      })
    });

    if (!res.ok) {
      return jsonResponse(
        { error: "Could not deliver inquiry right now. Please try again shortly." },
        502,
        headers
      );
    }
  }

  return jsonResponse(
    { ok: true, message: "Thank you. Our curators will reach out with a tailored trail shortly." },
    200,
    headers
  );
}
