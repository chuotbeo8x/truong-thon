import crypto from 'node:crypto';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type DocumentSnapshot, type Transaction } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';

import { ackLockedUntil, can, LIMITS, matchesLastFour, type Action, type Role } from './_core';

if (getApps().length === 0) {
  initializeApp();
}

export const db = getFirestore();

export function fail(code: string, message?: string): never {
  const errCode =
    code === 'not_signed_in'
      ? 'unauthenticated'
      : code === 'leader_only' || code === 'removed_from_group' || code === 'not_a_helper'
        ? 'permission-denied'
        : code === 'not_found'
          ? 'not-found'
          : code === 'invalid_input' || code === 'confirm_name_mismatch'
            ? 'invalid-argument'
            : 'failed-precondition';
  throw new HttpsError(errCode, message ?? code);
}

export function requireAuth(req: CallableRequest<unknown>): { uid: string; name: string } {
  if (!req.auth) fail('not_signed_in');
  const tokenName =
    typeof req.auth.token?.name === 'string' && req.auth.token.name.trim()
      ? req.auth.token.name.trim()
      : typeof req.auth.token?.email === 'string' && req.auth.token.email.includes('@')
        ? req.auth.token.email.split('@')[0]!
        : '';
  return { uid: req.auth.uid, name: tokenName };
}

export function todayIsoVietnam(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

export function randomSlug(): string {
  return crypto.randomBytes(8).toString('hex');
}

export function randomToken(): string {
  return crypto.randomBytes(12).toString('hex');
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function groupRef(groupId: string) {
  return db.collection('groups').doc(groupId);
}

export function sub(groupId: string, name: string) {
  return groupRef(groupId).collection(name);
}

export async function getActiveGroupOrThrow(groupId: string) {
  if (!groupId || typeof groupId !== 'string') fail('invalid_input');
  const snap = await groupRef(groupId).get();
  if (!snap.exists || snap.data()?.deletedAt) fail('not_found');
  return snap;
}

export async function requireRole(groupId: string, uid: string, action: Action): Promise<{ role: Role; groupSnap: DocumentSnapshot }> {
  const groupSnap = await getActiveGroupOrThrow(groupId);
  const memberIds = (groupSnap.data()?.memberIds as string[] | undefined) ?? [];
  if (!memberIds.includes(uid)) {
    const former = await sub(groupId, 'formerMembers').doc(uid).get();
    if (former.exists) fail('removed_from_group');
    fail('leader_only');
  }
  const memberSnap = await sub(groupId, 'members').doc(uid).get();
  const role = memberSnap.data()?.role as Role | undefined;
  if (!role) fail('leader_only');
  if (!can(role, action)) fail('leader_only');
  return { role, groupSnap };
}

export async function memberName(groupId: string, uid: string): Promise<string> {
  const snap = await sub(groupId, 'members').doc(uid).get();
  return (snap.data()?.displayName as string | undefined) ?? '';
}

export async function writeAuditLog(
  tx: Transaction,
  groupId: string,
  actor: string,
  entity: string,
  entityId: string,
  action: 'insert' | 'update' | 'delete',
  oldValue: unknown,
  newValue: unknown,
) {
  const ref = sub(groupId, 'auditLogs').doc();
  tx.set(ref, {
    actor,
    entity,
    entityId,
    action,
    oldValue: oldValue ?? null,
    newValue: newValue ?? null,
    at: new Date().toISOString(),
  });
}

export async function verifyHouseFourDigits(
  groupId: string,
  householdId: string,
  lastFour: string,
  consent: boolean,
): Promise<
  | null
  | { status: 'notFound' }
  | { status: 'noPhone' }
  | { status: 'locked'; until: string }
  | { status: 'wrong' }
  | { status: 'needsConsent' }
> {
  const houseSnap = await sub(groupId, 'households').doc(householdId).get();
  if (!houseSnap.exists) return { status: 'notFound' };
  const h = houseSnap.data()!;
  const phone = (h.phone as string | null) ?? null;
  const proxyPhone = (h.proxyPhone as string | null) ?? null;
  if (!phone && !proxyPhone) return { status: 'noPhone' };

  const attemptRef = sub(groupId, 'ackAttempts').doc(householdId);
  const consentRef = sub(groupId, 'consents').doc(householdId);
  const now = new Date();
  const lockWindowMs = LIMITS.ackLockMinutes * 60_000;

  return db.runTransaction(async (tx) => {
    const attemptSnap = await tx.get(attemptRef);
    const consentSnap = await tx.get(consentRef);
    const rawTries = ((attemptSnap.data()?.tries as string[] | undefined) ?? [])
      .map((s) => new Date(s))
      .filter((d) => !Number.isNaN(d.getTime()) && now.getTime() - d.getTime() < lockWindowMs);

    const lockedUntil = ackLockedUntil(rawTries, now);
    if (lockedUntil) {
      return { status: 'locked', until: lockedUntil.toISOString() } as const;
    }

    if (!matchesLastFour(lastFour, [phone, proxyPhone])) {
      const nextTries = [...rawTries, now];
      tx.set(attemptRef, { tries: nextTries.map((d) => d.toISOString()) });
      const nextLock = ackLockedUntil(nextTries, now);
      if (nextLock) return { status: 'locked', until: nextLock.toISOString() } as const;
      return { status: 'wrong' } as const;
    }

    if (!consentSnap.exists) {
      if (!consent) return { status: 'needsConsent' } as const;
      tx.set(consentRef, { at: now.toISOString(), version: '2026-12' });
    }

    if (attemptSnap.exists) tx.delete(attemptRef);
    return null;
  });
}

export function storagePathFromUrl(url: string, groupId: string): string | null {
  try {
    const match = /\/o\/([^?]+)/.exec(url);
    if (!match) return null;
    const decoded = decodeURIComponent(match[1]!);
    return decoded.startsWith(`receipts/${groupId}/`) ? decoded : null;
  } catch {
    return null;
  }
}

export async function deleteStoragePathSafe(storagePath: string | null | undefined) {
  if (!storagePath) return;
  try {
    await getStorage().bucket().file(storagePath).delete({ ignoreNotFound: true });
  } catch {
    // Best-effort cleanup; ignore storage emulator/bucket hiccups.
  }
}

export async function deleteGroupStoragePrefix(groupId: string) {
  try {
    await getStorage().bucket().deleteFiles({ prefix: `receipts/${groupId}/`, force: true });
  } catch {
    // Ignore when no files exist or emulator bucket not yet initialized.
  }
}
