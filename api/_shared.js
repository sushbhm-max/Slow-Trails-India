// api/_shared.js

export const KNOWLEDGE_BASE = [
  {
    topic: "bundelkhand circuit itinerary route 8 day 7 night jhansi orchha chanderi khajuraho panna garh kundar lalitpur",
    content:
      "Signature Circuit: 8-Day / 7-Night Bundelkhand Slow Trail covering Jhansi, Garh Kundar, Orchha, Chanderi, Lalitpur (Deogarh), Khajuraho, and Panna. Designed for unhurried heritage exploration, weaver interactions, riverfront evenings, and boutique stays."
  },
  {
    topic: "season weather best time months visit winter summer monsoon when",
    content:
      "Best Time to Visit: October through March offers pleasant days (20-28°C) and crisp mornings ideal for fort walks, temple complexes, and Panna wildlife drives. Summers (April-June) are hot; monsoon (July-September) brings lush landscapes around Orchha and Betwa riverfronts."
  },
  {
    topic: "stay hotel accommodation boutique heritage palace lodge",
    content:
      "Stays: Curated heritage havelis, riverfront boutique retreats, and small eco-lodges chosen for architectural character, local Bundelkhandi hospitality, and calm settings rather than high-volume resort chains."
  },
  {
    topic: "slow travel philosophy difference craft food weavers culinary",
    content:
      "Slow Trails Philosophy: Fewer check-ins, deeper immersion. Expect unhurried mornings, Chanderi handloom weaving studios, regional Bundelkhandi culinary traditions, and storyteller-led heritage walks instead of rushed sightseeing checklists."
  },
  {
    topic: "booking price cost custom private group tariff contact",
    content:
      "Custom Journeys & Pricing: Every trail is tailored by season, group size, and stay tier. Invite travelers to use the 'Plan My Custom Trail' button in the widget to share their dates and email securely for a bespoke itinerary and quote."
  }
];

export function matchKnowledge(query) {
  const words = (query || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const scored = KNOWLEDGE_BASE.map((entry) => {
    const score = words.reduce(
      (acc, w) => (entry.topic.includes(w) ? acc + 1 : acc),
      0
    );
    return { ...entry, score };
  }).sort((a, b) => b.score - a.score);

  const top = scored.filter((e) => e.score > 0).slice(0, 3);
  return (top.length > 0 ? top : KNOWLEDGE_BASE.slice(0, 3))
    .map((e) => `- ${e.content}`)
    .join("\n");
}

export function getCorsHeaders(request) {
  const origin = request.headers.get("origin") || "";
  const host = request.headers.get("host") || "";
  const envOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const allowedList = new Set([
    "https://www.slowtrailsindia.com",
    "https://slowtrailsindia.com",
    "http://localhost:5173",
    "http://localhost:3000",
    ...envOrigins
  ]);

  const isSameHost =
    origin && (origin === `https://${host}` || origin === `http://${host}`);
  const allowed = !origin || isSameHost || allowedList.has(origin);

  return {
    allowed,
    headers: {
      "Access-Control-Allow-Origin": origin || "https://www.slowtrailsindia.com",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    }
  };
}

export function getClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

// Local fallback store when Upstash keys are not yet configured
const memoryLimits = new Map();

export async function checkRateLimit(ip, prefix = "chat", perMin = 3, perHour = 15) {
  const redisUrl =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const redisToken =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

  if (redisUrl && redisToken) {
    try {
      const minKey = `rl:${prefix}:m:${ip}`;
      const hourKey = `rl:${prefix}:h:${ip}`;
      const res = await fetch(`${redisUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify([
          ["INCR", minKey],
          ["TTL", minKey],
          ["INCR", hourKey],
          ["TTL", hourKey]
        ])
      });

      if (res.ok) {
        const data = await res.json();
        const minCount = Number(data?.[0]?.result || 0);
        const minTtl = Number(data?.[1]?.result ?? -1);
        const hourCount = Number(data?.[2]?.result || 0);
        const hourTtl = Number(data?.[3]?.result ?? -1);

        const expireCmds = [];
        if (minTtl < 0) expireCmds.push(["EXPIRE", minKey, 60]);
        if (hourTtl < 0) expireCmds.push(["EXPIRE", hourKey, 3600]);
        if (expireCmds.length > 0) {
          await fetch(`${redisUrl}/pipeline`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${redisToken}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify(expireCmds)
          });
        }

        return minCount <= perMin && hourCount <= perHour;
      }
    } catch {
      // Fall back to in-memory limiter if Redis is temporarily unreachable
    }
  }

  const now = Date.now();
  const key = `${prefix}:${ip}`;
  const timestamps = (memoryLimits.get(key) || []).filter(
    (t) => now - t < 3600_000
  );
  const lastMin = timestamps.filter((t) => now - t < 60_000);
  if (lastMin.length >= perMin || timestamps.length >= perHour) {
    return false;
  }
  timestamps.push(now);
  memoryLimits.set(key, timestamps);
  return true;
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...extraHeaders
    }
  });
}
