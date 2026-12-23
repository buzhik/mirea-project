// v149: переход ЕГЭ по профильной математике на утверждённую структуру ФИПИ 2027 (19 заданий) — перенос сохранённых данных.
// Запускается при старте сервера один раз (отметка в таблице migrations), в одной транзакции. Таблица перехода — bank/fipi19.js.
//   • ДЗ (hw_items): номер задания и код задания из банка — по новой структуре (E07-0154 → E06-0154);
//   • «Работа над ошибками» (review): то же; задания бывшего №13 (финансовая задача с кратким ответом) теперь №16 второй части —
//     их нельзя проверить автоматически, поэтому из очереди повторения они убираются (само ДЗ и ответы ученика остаются);
//   • избранное (favs), задания на досках (board_objs, зашифрованы), «уже выданные» задания банка (kv _bank_seen) — новые коды;
//   • пробники ЕГЭ, начатые раньше (20 заданий, 33 балла), помечаются exam='ege20' и досчитываются по своей спецификации и шкале;
//     коды заданий в них тоже новые, а номера — прежние (это номера того варианта).
// Ничего не удаляется, кроме записей очереди повторения бывшего №13 (их число пишется в лог).
import { db, now, tx } from "./db.js";
import "./hw.js"; import "./board.js"; import "./review.js"; import "./study.js"; import "./mock.js"; // таблицы — до миграции
import { encrypt, decrypt } from "./secret.js";
import { newId, newNum } from "./bank/fipi19.js";

db.exec("CREATE TABLE IF NOT EXISTS migrations(id TEXT PRIMARY KEY, at INTEGER NOT NULL)");
export const MIGRATION_ID = "fipi19-v149";
const RX = /^E\d\d-\d{4}$/i;
const J = (s, d) => { try { return JSON.parse(s); } catch { return d; } };

export function runFipi19() {
  if (db.prepare("SELECT 1 FROM migrations WHERE id=?").get(MIGRATION_ID)) return null;
  const st = { hw: 0, review: 0, reviewDropped: 0, favs: 0, boards: 0, seen: 0, mocks: 0 };
  tx(() => {
    // ДЗ
    const upHw = db.prepare("UPDATE hw_items SET n=?, task_id=?, grp=? WHERE id=?");
    for (const r of db.prepare("SELECT id, n, task_id, grp, text, fig FROM hw_items WHERE exam='ege'").all()) {
      const n = newNum(r.n, r.text, !!(r.fig && r.fig !== "null")), id = RX.test(r.task_id) ? newId(r.task_id) : r.task_id, g = RX.test(r.grp) ? newId(r.grp) : r.grp;
      if (n !== r.n || id !== r.task_id || g !== r.grp) { upHw.run(n, id, g, r.id); st.hw++; }
    }
    // «Работа над ошибками»
    // два шага: старый код одного задания может совпасть с новым кодом другого (E06-0154 был №6, а теперь так зовётся бывший E07-0154),
    // поэтому сначала все коды получают временную пометку «~», а потом заменяются на новые — уникальность (user_id, task_id, n) не нарушается
    const rows = db.prepare("SELECT id, user_id, task_id, n FROM review WHERE exam='ege'").all();
    db.prepare("UPDATE review SET task_id='~'||task_id, n=-n WHERE exam='ege'").run();
    for (const r0 of rows) { const r = { ...r0, cur: "~" + r0.task_id, curN: -r0.n };
      if (+r.n === 13) { db.prepare("DELETE FROM review WHERE id=?").run(r.id); st.reviewDropped++; continue; }
      const id = RX.test(r.task_id) ? newId(r.task_id) : r.task_id, n = newNum(r.n);
      db.prepare("UPDATE review SET task_id=?, n=? WHERE id=?").run(id, n, r.id); if (id !== r.task_id || n !== r.n) st.review++;
    }
    // избранное
    for (const f of db.prepare("SELECT user_id, key, ref FROM favs WHERE kind='task'").all()) {
      if (!RX.test(f.ref)) continue; const id = newId(f.ref); if (id === f.ref) continue;
      db.prepare("UPDATE favs SET ref=? WHERE user_id=? AND key=?").run(id, f.user_id, f.key); st.favs++;
    }
    // задания на досках
    const upObj = db.prepare("UPDATE board_objs SET body=? WHERE sheet_id=? AND id=?");
    for (const o of db.prepare("SELECT sheet_id, id, body FROM board_objs WHERE deleted=0 AND body IS NOT NULL").all()) {
      let v; try { v = JSON.parse(decrypt(o.body) || "null"); } catch { continue; }
      if (!v || v.k !== "task" || !RX.test(String(v.bank || ""))) continue;
      const id = newId(v.bank); if (id === String(v.bank).toUpperCase()) continue;
      v.bank = id; if (v.n) v.n = newNum(v.n); upObj.run(encrypt(JSON.stringify(v)), o.sheet_id, o.id); st.boards++;
    }
    // какие задания банка уже выдавались (чтобы не повторять)
    for (const r of db.prepare("SELECT user_id, v FROM kv WHERE k='_bank_seen'").all()) {
      const d = J(r.v, null); if (!d || !Array.isArray(d.ids)) continue;
      const ids = d.ids.map((x) => (RX.test(x) ? newId(x) : x)); if (JSON.stringify(ids) === JSON.stringify(d.ids)) continue;
      db.prepare("UPDATE kv SET v=? WHERE user_id=? AND k='_bank_seen'").run(JSON.stringify({ ...d, ids }), r.user_id); st.seen++;
    }
    // варианты из «Генератора», сохранённые репетиторами (kv var_list и var_<id>, формат { json: "…" }): номера заданий — по новой структуре
    const kvJ = (v) => { const d = J(v, null); return d && typeof d.json === "string" ? J(d.json, null) : null; };
    const putJ = db.prepare("UPDATE kv SET v=? WHERE user_id=? AND k=?");
    const renum = (t) => t.replace(/№(\d+)/g, (m, n) => "№" + newNum(+n));
    for (const r of db.prepare("SELECT user_id, k, v FROM kv WHERE k='var_list'").all()) {
      const L = kvJ(r.v); if (!Array.isArray(L)) continue; const ege = new Set(); let ch = 0;
      for (const m of L) { if (!m || m.exam !== "ege") continue; ege.add(m.id); ch++;
        if (Array.isArray(m.nums)) m.nums = [...new Set(m.nums.map((n) => newNum(n)))]; if (m.n) m.n = newNum(m.n); if (typeof m.title === "string") m.title = renum(m.title); }
      if (ch) { putJ.run(JSON.stringify({ json: JSON.stringify(L) }), r.user_id, r.k); st.vars = (st.vars || 0) + ch; }
      for (const id of ege) { const row = db.prepare("SELECT v FROM kv WHERE user_id=? AND k=?").get(r.user_id, "var_" + id); const T = row && kvJ(row.v); if (!Array.isArray(T)) continue;
        for (const t of T) if (t && t.n) t.n = newNum(t.n, t.text, !!t.fig);
        putJ.run(JSON.stringify({ json: JSON.stringify(T) }), r.user_id, "var_" + id); }
    }
    // пробники старого формата
    for (const m of db.prepare("SELECT id, tasks FROM mocks WHERE exam='ege'").all()) {
      const T = J(m.tasks, []).map((t) => ({ ...t, id: RX.test(t.id) ? newId(t.id) : t.id }));
      db.prepare("UPDATE mocks SET exam='ege20', tasks=? WHERE id=?").run(JSON.stringify(T), m.id); st.mocks++;
    }
    db.prepare("INSERT INTO migrations(id, at) VALUES(?, ?)").run(MIGRATION_ID, now());
  });
  console.log("migrate-fipi19:", JSON.stringify(st));
  return st;
}
runFipi19();
