import bcrypt from 'bcryptjs';
import db from '../db/index.js';
import config from '../config/env.js';
import { toSqlDate } from '../utils/format.js';

const BCRYPT_ROUNDS = 12;
const PUBLIC_COLUMNS = `id, username, display_name, role, is_active, failed_attempts, locked_until,
  last_login_at, created_at, updated_at`;

export const hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_ROUNDS);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

export function listUsers() {
  return db.prepare(`SELECT ${PUBLIC_COLUMNS} FROM users ORDER BY id ASC`).all();
}

export function getUserById(id) {
  return db.prepare(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = ?`).get(id) ?? null;
}

export function getUserByUsername(username) {
  return db.prepare('SELECT * FROM users WHERE lower(username) = lower(?)').get(String(username).trim()) ?? null;
}

export function usernameExists(username, exceptId = null) {
  return Boolean(
    db.prepare('SELECT id FROM users WHERE lower(username) = lower(?) AND id IS NOT ?').get(username, exceptId),
  );
}

export async function createUser({ username, password, displayName, role = 'editor', isActive = true }, actorId = null) {
  const passwordHash = await hashPassword(password);
  const info = db
    .prepare(
      `INSERT INTO users (username, password_hash, display_name, role, is_active, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(String(username).trim(), passwordHash, displayName, role, isActive ? 1 : 0, actorId, actorId);
  return getUserById(info.lastInsertRowid);
}

export async function updateUser(id, { displayName, role, isActive, password }, actorId = null) {
  const fields = ['display_name = @display_name', 'role = @role', 'is_active = @is_active'];
  const params = {
    id,
    display_name: displayName,
    role,
    is_active: isActive ? 1 : 0,
    actor: actorId,
  };
  if (password) {
    fields.push('password_hash = @password_hash');
    params.password_hash = await hashPassword(password);
  }
  db.prepare(
    `UPDATE users SET ${fields.join(', ')}, updated_at = datetime('now'), updated_by = @actor WHERE id = @id`,
  ).run(params);
  return getUserById(id);
}

export function deleteUser(id) {
  return db.prepare('DELETE FROM users WHERE id = ?').run(id).changes > 0;
}

export function countAdmins(exceptId = null) {
  return db
    .prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND is_active = 1 AND id IS NOT ?`)
    .get(exceptId).c;
}

export function isLocked(user) {
  if (!user?.locked_until) return false;
  return new Date(`${user.locked_until.replace(' ', 'T')}Z`).getTime() > Date.now();
}

export function registerFailedLogin(user) {
  const attempts = user.failed_attempts + 1;
  const threshold = config.login.lockThreshold;
  const lockedUntil =
    threshold > 0 && attempts >= threshold
      ? toSqlDate(new Date(Date.now() + config.login.lockMinutes * 60 * 1000))
      : user.locked_until;
  db.prepare('UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?').run(
    attempts,
    lockedUntil ?? null,
    user.id,
  );
}

export function registerSuccessfulLogin(user) {
  db.prepare(
    `UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = datetime('now') WHERE id = ?`,
  ).run(user.id);
}
