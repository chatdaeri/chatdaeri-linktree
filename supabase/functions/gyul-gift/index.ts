const projectUrl = Deno.env.get("SUPABASE_URL")!;
const serverKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
};

function reply(status: number, result: string) {
  return new Response(JSON.stringify({ result }), { status, headers });
}

async function dataApi(path: string, options: RequestInit = {}) {
  return fetch(projectUrl + "/rest/v1/" + path, {
    ...options,
    headers: { apikey: serverKey, Authorization: "Bearer " + serverKey, "Content-Type": "application/json", ...options.headers },
  });
}

async function readJson(request: Request) {
  if (!request.body || !request.headers.get("content-type")?.startsWith("application/json")) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let input = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4096) {
        await reader.cancel();
        return null;
      }
      input += decoder.decode(value, { stream: true });
    }
    return JSON.parse(input + decoder.decode());
  } catch {
    return null;
  }
}

async function verifyCode(code: string, request: Request) {
  if (!/^[A-Z0-9-]{4,24}$/.test(code)) return "invalid_code";
  const encoder = new TextEncoder();
  const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, "0")).join("");
  const clientIp = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
  const key = await crypto.subtle.importKey("raw", encoder.encode(serverKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const response = await dataApi("rpc/verify_gyul_code", {
    method: "POST",
    body: JSON.stringify({
      p_code_hash: hex(await crypto.subtle.digest("SHA-256", encoder.encode(code))),
      p_client_hash: hex(await crypto.subtle.sign("HMAC", key, encoder.encode(clientIp))),
    }),
  });
  return response.ok ? await response.json() : "unavailable";
}
function codeReply(result: string) {
  return reply(result === "valid_code" ? 200 : result === "rate_limit" ? 429 : result === "unavailable" ? 503 : 403, result);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405, "method");
  const input = await readJson(request);
  if (!input || typeof input !== "object") return reply(400, "fields");
  if (input.website) return reply(400, "fields");

  try {
    const field = (key: string) => typeof input[key] === "string" ? input[key].trim() : "";
    const code = field("code").toUpperCase();
    if (input.action === "verify_code") return codeReply(await verifyCode(code, request));
    if (input.mode !== "gift" && input.mode !== "order") return reply(400, "fields");
    const requestId = field("requestId");
    const name = field("name");
    const phone = field("phone").replace(/[\s-]/g, "");
    const postalCode = field("postalCode");
    const address = field("roadAddress");
    const detail = field("addressDetail");
    if (
      input.consent !== true ||
      !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(requestId) ||
      name.length < 2 || name.length > 60 ||
      !/^01[016789]\d{7,8}$/.test(phone) ||
      !/^\d{5}$/.test(postalCode) ||
      address.length < 5 || address.length > 180 || detail.length > 120 ||
      [name, address, detail].some((value) => /[\u0000-\u001f\u007f]/.test(value))
    ) return reply(400, "fields");

    if (input.mode === "order") {
      // Older open pages omit both fields; keep accepting those orders.
      const hasOrderer = "ordererName" in input || "ordererPhone" in input;
      const ordererName = hasOrderer ? field("ordererName") : name;
      const ordererPhone = hasOrderer ? field("ordererPhone").replace(/[\s-]/g, "") : phone;
      if (ordererName.length < 2 || ordererName.length > 60 ||
          /[\u0000-\u001f\u007f]/.test(ordererName) ||
          !/^01[016789]\d{7,8}$/.test(ordererPhone)) return reply(400, "fields");
      if (input.depositReported !== true || !Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 2147483647) {
        return reply(400, "fields");
      }
      const saved = await dataApi("gyul_orders?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify({
          id: requestId, recipient_name: name, phone, postal_code: postalCode,
          orderer_name: ordererName, orderer_phone: ordererPhone,
          road_address: address, address_detail: detail, quantity: input.quantity,
        }),
      });
      return saved.ok ? reply(200, "accepted") : reply(503, "unavailable");
    }
    const match = await verifyCode(code, request);
    if (match !== "valid_code") return codeReply(match);
    const response = await dataApi("rpc/submit_gyul_gift", {
      method: "POST",
      body: JSON.stringify({
        p_request_id: requestId, p_name: name, p_phone: phone,
        p_postal_code: postalCode, p_road_address: address, p_address_detail: detail,
      }),
    });
    if (!response.ok) return reply(503, "unavailable");
    const result = await response.json();
    return reply(result === "accepted" ? 200 : 409, result);
  } catch {
    return reply(503, "unavailable");
  }
});

