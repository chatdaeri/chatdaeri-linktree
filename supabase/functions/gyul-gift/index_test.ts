let handler: (request: Request) => Promise<Response>;
const serve = Deno.serve;
Deno.serve = ((callback: typeof handler) => { handler = callback; }) as typeof Deno.serve;
Deno.env.set("SUPABASE_URL", "https://local.invalid");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-only");
await import("./index.ts");
Deno.serve = serve;
const base = {
  mode: "order", requestId: "11111111-1111-4111-8111-111111111111",
  name: "받는사람", phone: "01011112222", postalCode: "12345",
  roadAddress: "테스트시 테스트로 123", addressDetail: "101호",
  quantity: 2, depositReported: true, consent: true,
};
function assert(ok: unknown, message: string) { if (!ok) throw new Error(message); }
async function run(input: object, responseOK = true) {
  const calls: { path: string; body: Record<string, unknown>; prefer: string | null }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = ((url: string, options: RequestInit) => {
    const path = String(url);
    calls.push({path, body: JSON.parse(String(options.body)), prefer: new Headers(options.headers).get("Prefer")});
    return Promise.resolve(new Response(JSON.stringify(path.includes("verify_gyul_code") ? "valid_code" : path.includes("submit_gyul_gift") ? "accepted" : null), {status: responseOK ? 200 : 503}));
  }) as typeof fetch;
  try {
    const response = await handler(new Request("http://localhost/", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(input)}));
    return {status: response.status, result: (await response.json()).result, calls};
  } finally { globalThis.fetch = original; }
}
Deno.test("Separate orderer and recipient reach the existing orders table", async () => {
  const r = await run({...base, ordererName: "주문하는사람", ordererPhone: "010-3333-4444"});
  assert(r.result === "accepted", "order rejected");
  const saved = r.calls[0];
  assert(saved.path.endsWith("gyul_orders?on_conflict=id"), "wrong table");
  assert(saved.body.recipient_name === base.name && saved.body.phone === base.phone, "recipient changed");
  assert(saved.body.orderer_name === "주문하는사람" && saved.body.orderer_phone === "01033334444", "orderer missing");
  assert(saved.body.quantity === 2 && saved.body.road_address === base.roadAddress, "order changed");
  assert(saved.prefer?.includes("ignore-duplicates"), "retry may overwrite existing order");
});
Deno.test("Older open pages can still submit", async () => {
  const r = await run(base);
  assert(r.result === "accepted", "old client rejected");
  assert(r.calls[0].body.orderer_name === base.name && r.calls[0].body.orderer_phone === base.phone, "fallback missing");
});
Deno.test("Invalid or incomplete orderer details cause no database write", async () => {
  for (const fields of [
    {ordererName: "김", ordererPhone: "01033334444"},
    {ordererName: "주문자"},
    {ordererName: "주문자", ordererPhone: "bad"},
    {ordererName: "주문\u0000자", ordererPhone: "01033334444"},
    {ordererName: "가".repeat(61), ordererPhone: "01033334444"},
  ]) {
    const r = await run({...base, ...fields});
    assert(r.result === "fields" && r.calls.length === 0, "invalid order was saved");
  }
});
Deno.test("Gift requests keep the existing gift flow", async () => {
  const r = await run({...base, mode: "gift", code: "TEST"});
  assert(r.result === "accepted", "gift failed");
  assert(r.calls.length === 2 && r.calls[1].path.endsWith("rpc/submit_gyul_gift"), "gift route changed");
  assert(r.calls[1].body.p_name === base.name && !("orderer_name" in r.calls[1].body), "gift data changed");
});
Deno.test("Missing consent or deposit confirmation cannot create orders", async () => {
  for (const fields of [{consent: false}, {depositReported: false}, {quantity: 0}]) {
    const r = await run({...base, ...fields});
    assert(r.result === "fields" && r.calls.length === 0, "invalid order saved");
  }
});
Deno.test("Storage failure does not report success", async () => {
  const r = await run(base, false);
  assert(r.status === 503 && r.result === "unavailable", "failure reported as success");
});
