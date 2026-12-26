// Runs the server script against a fake game API: node --test scripts/test.js
// The fake hands out a new Player object on every lookup, as the game does since ArcaneMP 1.19, and uses ids above 2^32.
const { test, mock } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.join(__dirname, "..");
const FORMS = [
  { id: "Rat", kind: "wildlife", canFly: false, colors: [{ id: "Default", weight: 1, effect: false }], attacks: [] },
  { id: "Owl", kind: "wildlife", canFly: true, colors: [{ id: "Brown", weight: 2, effect: false }, { id: "White", weight: 1, effect: false }, { id: "Ghost", weight: 0, effect: true }], attacks: [] },
];

function boot(settings, modules) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aam-"));
  fs.mkdirSync(path.join(dir, "data")); fs.writeFileSync(path.join(dir, "data/afk-adminmenu.json"), JSON.stringify(Object.assign({ version: 2 }, settings)));
  fs.mkdirSync(path.join(dir, "resources/afk-adminmenu/ui/lang"), { recursive: true });
  fs.copyFileSync(path.join(root, "ui/lang/en.js"), path.join(dir, "resources/afk-adminmenu/ui/lang/en.js"));
  const cwd = process.cwd; process.cwd = () => dir;
  const states = new Map(), handlers = {}, client = {};
  class Player {
    constructor(st) { this.st = st; }
    get id() { return this.st.id; } get accountId() { return this.st.acc; } get nickname() { return this.st.nick; } get connected() { return true; }
    get position() { return this.st.pos; } get virtualWorld() { return this.st.world; } get ping() { return 20; } get house() { return "Ravenclaw"; }
    emit(name, data) { this.st.sent.push([name, JSON.parse(data)]); }
    setInvulnerable(v) { this.st.god = v; } setSkinFx(v) { this.st.fx = v; } setVirtualWorld(w) { this.st.world = w; }
    setVisible(v) { this.st.visible = v; } isVisible() { return this.st.visible; }
    setVisibleFor(q, v) { if (v == null) this.st.visibleFor.delete(q.id); else this.st.visibleFor.set(q.id, v); }
    isVisibleFor(q) { return this.st.visibleFor.has(q.id) ? this.st.visibleFor.get(q.id) : this.st.visible; }
    setAnimalForm(f) {
      if (!f) { this.st.form = null; return; }
      const d = FORMS.find((x) => x.id === f.species); if (!d || (f.color && !d.colors.some((c) => c.id === f.color))) throw new RangeError("form");
      this.st.form = { species: f.species, look: "species", size: f.size || 1, scale: f.size || 1, color: f.color || d.colors[0].id, gender: "male" };
    }
    getAnimalForm() { return this.st.form; }
    teleportAsync(x, y, z) { this.st.teleports.push({ x, y, z }); const status = this.st.tpStatus; if (status === 0) this.st.pos = { x, y, z }; return Promise.resolve({ status, requestId: this.st.teleports.length }); }
    location() { return { yaw: 0, areaId: "" }; } isDead() { return false; } hold() { return true; } release() {} setScale() {} getLook() { return null; }
  }
  const add = (id, acc, nick, pos) => { const st = { id, acc, nick, pos, world: 0, sent: [], visible: true, visibleFor: new Map(), form: null, teleports: [], tpStatus: 0 }; states.set(id, st); return st; };
  Object.assign(globalThis, {
    Events: { on: (n, f) => { handlers[n] = f; }, onClient: (n, f) => { client[n] = f; }, emit: () => {} },
    PlayerManager: { getAll: () => [...states.values()].map((st) => new Player(st)) },
    Imports: { get: (n) => { if (!modules[n]) throw new Error("missing"); return modules[n]; } },
    Exports: { register: (n, v) => { globalThis.__admin = v; } },
    Player: { animalForms: () => FORMS }, Pvp: { getVitals: () => ({ hp: 100, max: 100, level: 1 }) }, Voice: { setPlayerMuted() {} },
    World: { commonRoomEntrances: {}, weather: "Clear", hour: 12, minute: 0 }, HousePoints: { all: () => ({}) }, Beast: { catalog: () => [] },
  });
  for (const f of ["main.js", "config.js", "spells.js"]) delete require.cache[require.resolve("../server/" + f)];
  require("../server/main.js");
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((ok) => setImmediate(ok)); };
  let seq = 1;
  async function act(st, a, v, t, wait) {
    const id = seq++; client["aam:act"](new Player(st), JSON.stringify({ seq: id, a, v: v || {}, t }));
    for (let i = 0; i < 40; i++) { await settle(); const r = st.sent.find(([n, d]) => n === "aam:res" && d.seq === id); if (r) return r[1]; if (wait) mock.timers.tick(wait); }
    throw new Error(a + " did not answer");
  }
  return { add, states, handlers, client, modules, act, settle, Player, stop() { handlers.resourceStop("afk-adminmenu"); process.cwd = cwd; fs.rmSync(dir, { recursive: true, force: true }); } };
}

test("admin menu server", async (t) => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1.8e12 });
  const pages = { calls: [], role: (p) => (p.accountId[0] === "c" ? "helper" : ""), pages: () => JSON.stringify([{ id: "shop", t: "Shop", cards: [{ t: "Stock", b: [{ t: "Restock", a: "restock" }] }] }]), act: (p, a, v) => { pages.calls.push([a, JSON.parse(v)]); return JSON.stringify({ msg: "Restocked" }); } };
  const g = boot({ extensions: ["my-shop"] }, { "my-shop": { adminPages: pages } }), A = 4294967297, B = 8589934594;
  const admin = g.add(A, "a".repeat(32), "Admin", { x: 0, y: 0, z: 0 }), other = g.add(B, "b".repeat(32), "Guest", { x: 5000, y: 0, z: 0 });
  const hidden = () => admin.visible === false && admin.visibleFor.get(B) === false;
  const snap = async () => (await g.act(admin, "snap")).data.players.find((p) => p.id === A);

  await t.test("console command accepts ids above 2^32 and the shown number", async () => {
    g.handlers.consoleCommand("aam", ["owner", String(A)]); await g.settle();
    assert.equal(admin.sent.find(([n]) => n === "aam:init")[1].role, "owner");
    g.handlers.consoleCommand("aam", ["owner", "2"]); await g.settle(); g.handlers.consoleCommand("aam", ["unowner", "2"]); await g.settle();
    assert.equal(other.sent.filter(([n]) => n === "aam:init").at(-1)[1].staff, false);
  });

  await t.test("players get short numbers, actions keep the game id", async () => {
    const r = await g.act(admin, "snap");
    assert.deepEqual(r.data.players.map((p) => [p.id, p.no]), [[A, 1], [B, 2]]);
  });

  await t.test("no-clip hides the player, and landing shows them again", async () => {
    assert.equal((await g.act(admin, "noclip", { on: true })).data.on, true); assert.ok(hidden());
    await g.act(admin, "noclip", { on: false }); assert.ok(hidden(), "still hidden while landing");
    mock.timers.tick(3100); await g.settle();
    assert.equal(admin.visible, true); assert.equal(admin.visibleFor.size, 0); assert.equal(admin.god, false);
    mock.timers.tick(5000); await g.settle(); assert.equal(admin.visible, true, "stays visible");
  });

  await t.test("animal form applies after no-clip, with colour and size", async () => {
    assert.equal((await g.act(admin, "form", { value: "Rat" }, A)).ok, true); assert.equal(admin.form.species, "Rat");
    await g.act(admin, "form", { value: "Owl", color: "White", size: 1.5 }, A); assert.deepEqual([admin.form.species, admin.form.color, admin.form.size], ["Owl", "White", 1.5]);
    assert.deepEqual([(await snap()).form, (await snap()).formColor, (await snap()).formSize], ["Owl", "White", 1.5]);
    await g.act(admin, "form", { value: "Owl", color: "Ghost" }, A); assert.equal(admin.form.color, "Brown", "effect colours are not offered");
    assert.equal((await g.act(admin, "form", { value: "Dragon" }, A)).k, "e_value");
    await g.act(admin, "noclip", { on: true }); assert.equal(admin.form, null, "the animal body is put away while hidden");
    await g.act(admin, "form", { value: "Rat" }, A); assert.equal(admin.form, null); assert.equal((await snap()).form, "Rat");
    await g.act(admin, "noclip", { on: false }); mock.timers.tick(3100); await g.settle(); assert.equal(admin.form.species, "Rat");
    await g.act(admin, "form", { value: "" }, A); assert.equal(admin.form, null);
  });

  await t.test("spectating ends visible too", async () => {
    await g.act(admin, "spectate", {}, B); assert.ok(hidden()); await g.act(admin, "unspectate");
    mock.timers.tick(3100); await g.settle(); assert.equal(admin.visible, true);
  });

  await t.test("teleport answers once the player arrived, and says when it failed", async () => {
    const r = await g.act(admin, "goto", {}, B); assert.equal(r.ok, true); assert.equal(r.data.varis, true); assert.equal(admin.teleports.length, 1);
    admin.tpStatus = 2; const n = admin.teleports.length, f = await g.act(admin, "tp", { x: 100, y: 100, z: 100 }, undefined, 1000);
    assert.equal(f.k, "e_tp"); assert.equal(admin.teleports.length - n, 4, "tried four times"); admin.tpStatus = 0;
  });

  await t.test("another script adds a page and a rank", async () => {
    const r = await g.act(admin, "ext"); assert.deepEqual(r.data.pages.map((x) => [x.id, x.res, x.t]), [["my-shop:shop", "my-shop", "Shop"]]);
    const d = await g.act(admin, "extdo", { res: "my-shop", a: "restock", v: { n: 3 } }); assert.equal(d.data.msg, "Restocked"); assert.deepEqual(pages.calls, [["restock", { n: 3 }]]);
    assert.equal((await g.act(admin, "extdo", { res: "not-listed", a: "x" })).k, "e_value");
    const helper = g.add(12884901891, "c".repeat(32), "Helper", { x: 0, y: 0, z: 0 }); g.client["aam:hello"](new g.Player(helper)); await g.settle();
    assert.equal(helper.sent.filter(([n]) => n === "aam:init").at(-1)[1].role, "helper");
  });

  await t.test("other scripts run actions under the same permission checks", async () => {
    const api = globalThis.__admin; assert.equal(await api.role(new g.Player(other)), null);
    assert.equal((await api.run(new g.Player(admin), "noclip", null, { on: true })).on, true); assert.equal(api.setNoclip(new g.Player(admin), false), false);
    await assert.rejects(api.run(new g.Player(other), "noclip", null, {}), /e_perm/);
  });

  g.stop(); mock.timers.reset();
});
