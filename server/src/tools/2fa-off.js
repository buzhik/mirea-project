// Аварийное отключение двухэтапного входа (если потерян и телефон, и резервные коды).
// На сервере:  cd /opt/tutor-app && docker compose exec app node server/src/tools/2fa-off.js почта@адрес
import { db } from "../db.js";
const email = String(process.argv[2] || "").trim().toLowerCase();
if (!email) { console.log("Укажите почту: node server/src/tools/2fa-off.js почта@адрес"); process.exit(1); }
const r = db.prepare("UPDATE users SET totp_secret=NULL, totp_pending=NULL, totp_on=0, totp_backup='[]', totp_last=0 WHERE email=?").run(email);
console.log(r.changes ? `Двухэтапный вход для ${email} выключен. Войдите по паролю и включите его заново.` : `Пользователь ${email} не найден`);
