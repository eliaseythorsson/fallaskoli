// @ts-check
/* Administration of the school, on the server: invitations, groups, the
 * audit trail, the review of error reports, and the encrypted backup.
 *
 * Moved out of server.mjs unchanged (#322). `needAdmin`, the one check, stays
 * in server.mjs with the administrator's routes for accounts, which share
 * the account helpers there. Routes: GET + POST /admin/invites, DELETE
 * /admin/invites/:id; GET + POST /admin/groups, POST + DELETE
 * /admin/groups/:id; GET /admin/audit; GET /admin/reports, POST + DELETE
 * /admin/reports/:id; POST /admin/backup. */

import { newId, makeInviteCode } from "./auth.mjs";
import { seal, passphraseProblem } from "./backup.mjs";
import { utcDay } from "../src/js/core/calendar.js";

/* The UTC day, as the app's (core/calendar.js). */
const dayOf = utcDay;

/**
 * @param {object} o
 * @param {import("./types").Store} o.store
 * @param {import("./types").Audit} o.audit
 * @param {(user: import("./types").Account) => string} o.groupOf
 * @param {() => Promise<Record<string, { name: string }>>} o.groupsNow  every group, by id
 * @param {(x: unknown) => string} o.tidyName
 * @param {{ dropGroup: (id: string) => Promise<unknown> }} o.writing  server/writing.mjs: a group's kept texts
 * @param {string} o.defaultGroup  the group nobody may delete
 * @param {Set<string>} o.reportStatus  the statuses an error report may be given
 */
export function createAdministration(o) {
  const { store, audit, groupOf, groupsNow, tidyName, writing, reportStatus: REPORT_STATUS } = o;
  const DEFAULT_GROUP = o.defaultGroup;

  const groupName = (x) => {
    const name = tidyName(x);
    return name.length >= 2 && name.length <= 40 && !/[<>]/.test(name) ? name : null;
  };

  function routes({ on, json, readBody, needAdmin, securityHeaders, sendFile }) {
    /* --- invitations --------------------------------------------------------
     * How a family gets in. The administrator makes a code, says which group it
     * leads to, how many accounts it is good for and for how long, and hands it
     * to the PARENT. The code is what makes registration possible at all, and
     * the parent is the one who types their name under the consent. */
    on("GET", "/admin/invites", async (req, res) => {
      if (!(await needAdmin(req, res, "canAdminUsers"))) return;
      const now = Date.now();
      return json(res, 200, (await store.invites()).map((i) => ({
        id: i.id, code: i.code, group: i.group, note: i.note || "", max: i.max,
        uses: i.uses || 0, exp: i.exp, created: i.created,
        live: new Date(i.exp).getTime() > now && (i.uses || 0) < i.max,
      })));
    });

    on("POST", "/admin/invites", async (req, res) => {
      const me = await needAdmin(req, res, "canAdminUsers");
      if (!me) return;
      const body = await readBody(req);
      const groups = await groupsNow();
      const group = groups[body?.group] ? String(body.group) : DEFAULT_GROUP;
      const max = Math.min(Math.max(parseInt(body?.max, 10) || 1, 1), 40);
      const days = Math.min(Math.max(parseInt(body?.days, 10) || 14, 1), 60);
      const invite = {
        id: newId(), code: makeInviteCode(), group, max, uses: 0, usedBy: [],
        note: tidyName(body?.note).slice(0, 60),
        created: new Date().toISOString(),
        exp: new Date(Date.now() + days * 86400000).toISOString(),
        by: me.id,
      };
      await store.updateInvites((list) => [...list, invite]);
      await audit(me.id, "bjó til boðskóða", null, `${max} × ${days} dagar`);
      return json(res, 200, { ok: true, invite: { ...invite, live: true } });
    });

    on("DELETE", /^\/admin\/invites\/([^/]+)$/, async (req, res, { params }) => {
      const me = await needAdmin(req, res, "canAdminUsers");
      if (!me) return;
      const id = params[0];
      await store.updateInvites((list) => list.filter((i) => i.id !== id));
      await audit(me.id, "afturkallaði boðskóða");
      res.writeHead(204, securityHeaders(req)); res.end();
    });

    /* --- groups -------------------------------------------------------------
     * A group is who can see whom: a family, a class, a circle of friends. The
     * board, the roster and last week's result stop at its edge. Badge RARITY
     * does not — that is an anonymous count, and it needs every user on the
     * server to mean anything. */
    on("GET", "/admin/groups", async (req, res) => {
      if (!(await needAdmin(req, res, "canAdminUsers"))) return;
      const users = await store.users();
      const groups = await groupsNow();
      return json(res, 200, Object.entries(groups).map(([id, g]) => ({
        id, name: g.name, users: users.filter((u) => groupOf(u) === id).length,
      })));
    });

    on("POST", "/admin/groups", async (req, res) => {
      const me = await needAdmin(req, res, "canAdminUsers");
      if (!me) return;
      const name = groupName((await readBody(req))?.name);
      if (!name) return json(res, 400, { error: "Heiti hóps: 2–40 stafir." });
      const id = "h" + newId().slice(0, 8);
      await store.updateGroups((g) => { g[id] = { name }; return g; });
      await audit(me.id, "bjó til hóp", null, name);
      return json(res, 200, { ok: true, group: { id, name, users: 0 } });
    });

    on("POST", /^\/admin\/groups\/([^/]+)$/, async (req, res, { params }) => {
      const me = await needAdmin(req, res, "canAdminUsers");
      if (!me) return;
      const id = params[0];
      const name = groupName((await readBody(req))?.name);
      if (!name) return json(res, 400, { error: "Heiti hóps: 2–40 stafir." });
      if (!(await groupsNow())[id]) return json(res, 404, { error: "Hópurinn er ekki til." });
      await store.updateGroups((g) => { g[id] = { ...(g[id] || {}), name }; return g; });
      return json(res, 200, { ok: true });
    });

    on("DELETE", /^\/admin\/groups\/([^/]+)$/, async (req, res, { params }) => {
      const me = await needAdmin(req, res, "canAdminUsers");
      if (!me) return;
      const id = params[0];
      if (id === DEFAULT_GROUP) return json(res, 400, { error: "Aðalhópnum er ekki eytt." });
      if ((await store.users()).some((u) => groupOf(u) === id))
        return json(res, 400, { error: "Færðu notendurna í annan hóp fyrst." });
      await store.updateGroups((g) => { delete g[id]; return g; });
      await store.updateInvites((list) => list.filter((i) => i.group !== id));
      await store.updateAssignments((list) => {
        const rest = list.filter((a) => a.group !== id);
        return rest.length !== list.length ? rest : null;
      });
      await writing.dropGroup(id);              // its kept texts
      await audit(me.id, "eyddi hópi");
      res.writeHead(204, securityHeaders(req)); res.end();
    });

    /* --- the trail and the backup --- */

    on("GET", "/admin/audit", async (req, res) => {
      if (!(await needAdmin(req, res, "canAdminUsers"))) return;
      return json(res, 200, (await store.audit()).slice(-200).reverse());
    });

    /* Error reports for review. The reporter's username comes from the
       user list at read time, so an erased account leaves nothing behind. */
    on("GET", "/admin/reports", async (req, res) => {
      if (!(await needAdmin(req, res, "canAdminUsers"))) return;
      const users = await store.users();
      const name = (id) => { const x = users.find((y) => y.id === id); return x ? (x.username || x.name || id) : "(eyddur aðgangur)"; };
      const list = (await store.reports()).slice().sort((a, b) => b.at - a.at)
        .map((r) => ({ ...r, byName: name(r.by), reviewedByName: r.reviewedBy ? name(r.reviewedBy) : null }));
      return json(res, 200, list);
    });

    on("POST", /^\/admin\/reports\/([A-Za-z0-9_-]{6,40})$/, async (req, res, { params }) => {
      const me = await needAdmin(req, res, "canAdminUsers");
      if (!me) return;
      const body = await readBody(req);
      const status = body?.status != null ? String(body.status) : null;
      if (status && !REPORT_STATUS.has(status)) return json(res, 400, { error: "Óþekkt staða." });
      const adminNote = typeof body?.adminNote === "string" ? body.adminNote.slice(0, 2000) : null;
      let hit = null;
      await store.updateReports((list) => {
        const r = list.find((x) => x.id === params[0]);
        if (!r) return null;
        if (status) r.status = status;
        if (adminNote != null) r.adminNote = adminNote;
        r.reviewedAt = Date.now(); r.reviewedBy = me.id;
        hit = r;
        return list;
      });
      if (!hit) return json(res, 404, { error: "Tilkynningin er ekki til." });
      return json(res, 200, { ok: true, report: hit });
    });

    on("DELETE", /^\/admin\/reports\/([A-Za-z0-9_-]{6,40})$/, async (req, res, { params }) => {
      const me = await needAdmin(req, res, "canAdminUsers");
      if (!me) return;
      let gone = false;
      await store.updateReports((list) => {
        const rest = list.filter((x) => x.id !== params[0]);
        gone = rest.length !== list.length;
        return gone ? rest : null;
      });
      if (!gone) return json(res, 404, { error: "Tilkynningin er ekki til." });
      await audit(me.id, "eyddi villutilkynningu");
      return json(res, 200, { ok: true });
    });

    /* One encrypted file with everything in it (server/backup.mjs). The
       passphrase is chosen here and never stored: the server cannot open its own
       backups, and neither can anybody who finds the file. */
    on("POST", "/admin/backup", async (req, res) => {
      const me = await needAdmin(req, res, "canAdminUsers");
      if (!me) return;
      const pass = String((await readBody(req))?.passphrase || "");
      const problem = passphraseProblem(pass);
      if (problem) return json(res, 400, { error: problem });
      const envelope = await seal(await store.exportAll(), pass);
      await audit(me.id, "tók öryggisafrit");
      return sendFile(res, `fallaskoli-afrit-${dayOf()}.json`, envelope);
    });
  }

  return { routes };
}
