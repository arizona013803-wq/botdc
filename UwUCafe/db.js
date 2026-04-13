const Database = require('better-sqlite3');
const db = new Database('duty.db');


const columns = db.prepare("PRAGMA table_info(duty_times)").all();
if (!columns.some(col => col.name === "session_start")) {
    db.prepare("ALTER TABLE duty_times ADD COLUMN session_start INTEGER").run();
}

if (!columns.some(col => col.name === "session_worked_ms")) {
    db.prepare("ALTER TABLE duty_times ADD COLUMN session_worked_ms INTEGER").run();
}

db.prepare(`
    CREATE TABLE IF NOT EXISTS duty_times (
        user_id TEXT PRIMARY KEY,
        user_name TEXT,
        total_duty INTEGER DEFAULT 0,
        total_break INTEGER DEFAULT 0,
        status TEXT,
        since INTEGER,
        session_start INTEGER,
        session_worked_ms INTEGER
    )
`).run();

db.prepare(`
    CREATE TABLE IF NOT EXISTS roles_pay (
        role_id TEXT PRIMARY KEY,
        role_name TEXT,
        pay_per_hour INTEGER
    )
`).run();

module.exports = {
    getUser: (userId) => db.prepare('SELECT * FROM duty_times WHERE user_id = ?').get(userId),
    upsertUser: (userId, userName, fields) => {
        const user = db.prepare('SELECT * FROM duty_times WHERE user_id = ?').get(userId);
        if (user) {
            const updates = Object.keys(fields).map(k => `${k} = ?`).join(', ');
            db.prepare(`UPDATE duty_times SET ${updates}, user_name = ? WHERE user_id = ?`)
                .run(...Object.values(fields), userName, userId);
        } else {
            db.prepare(`
                INSERT INTO duty_times (user_id, user_name, total_duty, total_break, status, since, session_start, session_worked_ms)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                userId,
                userName,
                fields.total_duty || 0,
                fields.total_break || 0,
                fields.status || null,
                fields.since || null,
                fields.session_start || null,
                fields.session_worked_ms || 0
            );
        }
    },
    getAllByStatus: (status) => db.prepare('SELECT * FROM duty_times WHERE status = ?').all(status),
    getAllUsers: () => db.prepare('SELECT * FROM duty_times').all(),
    setRolePay: (roleId, roleName, pay) => {
        db.prepare(`
            INSERT INTO roles_pay (role_id, role_name, pay_per_hour)
            VALUES (?, ?, ?)
            ON CONFLICT(role_id) DO UPDATE SET role_name = excluded.role_name, pay_per_hour = excluded.pay_per_hour
        `).run(roleId, roleName, pay);
    },
    getAllRolesPay: () => db.prepare('SELECT * FROM roles_pay').all(),
    getRolePay: (roleId) => db.prepare('SELECT * FROM roles_pay WHERE role_id = ?').get(roleId),
    clearAllUsers: () => db.prepare('DELETE FROM duty_times').run()
};