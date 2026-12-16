import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { getBytes, ref as storageRef, uploadBytes } from 'firebase/storage';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-truong-thon';
const HOSTING_ORIGIN = 'http://127.0.0.1:5000';

const [fsHost, fsPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
const [stHost, stPortStr] = (process.env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199').split(':');
const [authHost, authPortStr] = (process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099').split(':');

const { runPurgeExpiredGroups } = await import('../lib/purge-expired.js');
const { db: adminDb } = await import('../lib/helpers.js');

function makeUserClient(name, uidSeed) {
  const app = initializeApp(
    {
      apiKey: 'demo-api-key',
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      storageBucket: `${PROJECT_ID}.appspot.com`,
    },
    `${name}-${uidSeed}`,
  );
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${authHost}:${Number(authPortStr)}`, { disableWarnings: true });
  const functions = getFunctions(app, 'asia-southeast1');
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  return { app, auth, functions };
}

async function signUpClient(name, seed) {
  const client = makeUserClient(name, seed);
  const cred = await createUserWithEmailAndPassword(client.auth, `${name}-${seed}@example.com`, 'test-pass-123');
  return { ...client, uid: cred.user.uid };
}

function callApi(client, apiName) {
  return httpsCallable(client.functions, apiName);
}

async function expectCallableError(promise, expectedCodePart) {
  let caught = null;
  try {
    await promise;
  } catch (err) {
    caught = err;
  }
  assert.ok(caught, `Expected error (${expectedCodePart}), but call succeeded`);
  const text = `${caught.code ?? ''} ${caught.message ?? ''}`;
  assert.ok(
    text.includes(expectedCodePart),
    `Expected error containing "${expectedCodePart}", got: ${text}`,
  );
}

async function run() {
  const seed = Date.now();
  const firestoreRules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
  const storageRules = fs.readFileSync(path.join(ROOT_DIR, 'storage.rules'), 'utf8');

  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: fsHost, port: Number(fsPortStr), rules: firestoreRules },
    storage: { host: stHost, port: Number(stPortStr), rules: storageRules },
  });

  const leader = await signUpClient('leader', seed);
  const helper = await signUpClient('helper', seed);
  const outsider = await signUpClient('outsider', seed);
  const anonClient = makeUserClient('anon', seed);

  try {
    const leaderGroupApi = callApi(leader, 'groupApi');
    const leaderHouseholdApi = callApi(leader, 'householdApi');
    const leaderFundApi = callApi(leader, 'fundApi');
    const leaderCommunityApi = callApi(leader, 'communityApi');
    const anonPublicApi = callApi(anonClient, 'publicApi');
    const helperGroupApi = callApi(helper, 'groupApi');
    const helperPublicApi = callApi(helper, 'publicApi');
    const helperFundApi = callApi(helper, 'fundApi');

    console.log('1. Testing Cloud Functions lifecycle (group, households, meter, fund, notices, polls, roles)...');
    const created = (
      await leaderGroupApi({
        op: 'createGroup',
        name: 'Tổ 22',
        area: 'Phường Hoà Bình',
        code: 'TO22',
        bankBin: '',
        accountNo: '',
        accountName: '',
        displayName: 'Bác Hùng',
      })
    ).data;
    assert.equal(created.name, 'Tổ 22');
    assert.equal(created.role, 'leader');
    assert.ok(created.slug);
    const groupId = created.id;
    let slug = created.slug;

    await expectCallableError(
      leaderHouseholdApi({
        op: 'saveHousehold',
        groupId,
        householdId: null,
        input: { houseNo: '15', name: 'Nguyễn Văn An', phone: '0912345678', proxyPhone: null, note: '' },
      }),
      'household_notice_needed',
    );

    await leaderGroupApi({ op: 'confirmHouseholdNotice', groupId });
    await leaderGroupApi({
      op: 'updateFundAccount',
      groupId,
      bankBin: '970436',
      accountNo: '0123456789',
      accountName: 'NGUYEN VAN HUNG',
    });

    const h15 = (
      await leaderHouseholdApi({
        op: 'saveHousehold',
        groupId,
        householdId: null,
        input: { houseNo: '15', name: 'Nguyễn Văn An', phone: '0912345678', proxyPhone: null, note: '' },
      })
    ).data;
    const h16 = (
      await leaderHouseholdApi({
        op: 'saveHousehold',
        groupId,
        householdId: null,
        input: { houseNo: '16', name: 'Trần Thị Bích', phone: '0987654321', proxyPhone: null, note: '' },
      })
    ).data;
    await leaderHouseholdApi({
      op: 'importHouseholds',
      groupId,
      items: [{ houseNo: '17', name: 'Lê Văn Cường', phone: '0901112233', proxyPhone: null }],
    });

    await leaderGroupApi({ op: 'registerMemberPushToken', groupId, token: 'member-push-token-1' });
    await anonPublicApi({ op: 'registerPublicPushToken', slug, token: 'resident-push-token-1' });

    const tpl = (
      await leaderFundApi({
        op: 'saveMeterTemplate',
        groupId,
        templateId: null,
        input: { name: 'Tiền nước', unit: 'm³', charges: [], initialReadings: { [h15.id]: 100 } },
      })
    ).data;
    const meterCol = (
      await leaderFundApi({ op: 'createMeterMonth', groupId, templateId: tpl.id, name: 'Tiền nước 12/2026' })
    ).data;

    await leaderFundApi({
      op: 'saveMeterReadings',
      groupId,
      collectionId: meterCol.id,
      input: {
        billAmount: 300_000,
        otherBills: null,
        readings: [
          { householdId: h15.id, houseNo: '15', prev: 100, curr: 115 },
          { householdId: h16.id, houseNo: '16', prev: 20, curr: 35 },
        ],
      },
    });

    const fakeBillUrl = `http://127.0.0.1:9199/v0/b/${PROJECT_ID}.appspot.com/o/receipts%2F${groupId}%2Fbill.jpg?alt=media`;
    await leaderFundApi({
      op: 'addCollectionBillPhoto',
      groupId,
      collectionId: meterCol.id,
      photoUrl: fakeBillUrl,
      clientId: 'bill-client-1',
    });
    // Idempotent retry on same clientId must succeed cleanly without adding duplicates
    await leaderFundApi({
      op: 'addCollectionBillPhoto',
      groupId,
      collectionId: meterCol.id,
      photoUrl: fakeBillUrl,
      clientId: 'bill-client-1',
    });
    const colAfterPhoto = (await adminDb.collection(`groups/${groupId}/collections`).doc(meterCol.id).get()).data();
    assert.deepEqual(colAfterPhoto.meter.billPhotos, [fakeBillUrl]);
    await leaderFundApi({
      op: 'removeCollectionBillPhoto',
      groupId,
      collectionId: meterCol.id,
      photoUrl: fakeBillUrl,
    });
    await leaderFundApi({
      op: 'addCollectionBillPhoto',
      groupId,
      collectionId: meterCol.id,
      photoUrl: fakeBillUrl,
      clientId: 'bill-client-2',
    });

    const p1 = (
      await leaderFundApi({
        op: 'recordPayment',
        groupId,
        collectionId: meterCol.id,
        householdId: h15.id,
        clientId: 'pay-idem-1',
        input: { amount: 150_000, method: 'transfer', paidOn: '2026-12-15' },
      })
    ).data;
    const p1Dup = (
      await leaderFundApi({
        op: 'recordPayment',
        groupId,
        collectionId: meterCol.id,
        householdId: h15.id,
        clientId: 'pay-idem-1',
        input: { amount: 150_000, method: 'transfer', paidOn: '2026-12-15' },
      })
    ).data;
    assert.equal(p1Dup.id, p1.id);
    await expectCallableError(
      leaderFundApi({
        op: 'recordPayment',
        groupId,
        collectionId: meterCol.id,
        householdId: h15.id,
        clientId: 'pay-other-id',
        input: { amount: 150_000, method: 'cash', paidOn: '2026-12-15' },
      }),
      'payments_one_per_household',
    );
    await leaderFundApi({
      op: 'editPayment',
      groupId,
      collectionId: meterCol.id,
      paymentId: p1.id,
      input: { amount: 160_000, method: 'transfer', paidOn: '2026-12-15' },
    });

    const house17Doc = (await adminDb.collection(`groups/${groupId}/households`).where('houseNo', '==', '17').get()).docs[0];
    await leaderFundApi({ op: 'setExempt', groupId, collectionId: meterCol.id, householdId: house17Doc.id, exempt: true });

    const exp = (
      await leaderFundApi({
        op: 'createExpense',
        groupId,
        input: { amount: 50_000, note: 'Mua bóng đèn ngõ', spentOn: '2026-12-14' },
      })
    ).data;
    await leaderFundApi({ op: 'deleteExpense', groupId, expenseId: exp.id });
    await leaderFundApi({
      op: 'restoreExpense',
      groupId,
      expense: { id: exp.id, amount: 50_000, note: 'Mua bóng đèn ngõ', spentOn: '2026-12-14', photos: [] },
    });

    const notice = (
      await leaderCommunityApi({
        op: 'createNotice',
        groupId,
        input: { title: 'Họp tổ cuối năm', body: '19h30 tối thứ Bảy tại nhà văn hoá', needsAck: true, meetingAt: null },
      })
    ).data;

    // Verify push fan-out stored in _emulatorNotifications (both member & resident tokens)
    const notifSnap = await adminDb.collection('_emulatorNotifications').where('groupId', '==', groupId).get();
    const noticeNotif = notifSnap.docs.find((d) => d.data().payload?.tag === `notice:${notice.id}`);
    assert.ok(noticeNotif, 'Expected push notification fan-out record for notice creation');
    assert.ok(noticeNotif.data().tokens.includes('resident-push-token-1'));
    assert.ok(noticeNotif.data().tokens.includes('member-push-token-1'));

    // Public ack: consent gate -> success -> 5 wrong attempts lock
    const needsConsent = (
      await anonPublicApi({
        op: 'ackNotice',
        slug,
        noticeId: notice.id,
        householdId: h15.id,
        lastFour: '5678',
        consent: false,
      })
    ).data;
    assert.equal(needsConsent.status, 'needsConsent');

    const ackOk = (
      await anonPublicApi({
        op: 'ackNotice',
        slug,
        noticeId: notice.id,
        householdId: h15.id,
        lastFour: '5678',
        consent: true,
      })
    ).data;
    assert.equal(ackOk.status, 'ok');
    assert.equal(ackOk.houseNo, '15');

    for (let i = 0; i < 4; i += 1) {
      const wrong = (
        await anonPublicApi({
          op: 'ackNotice',
          slug,
          noticeId: notice.id,
          householdId: h16.id,
          lastFour: '0000',
          consent: true,
        })
      ).data;
      assert.equal(wrong.status, 'wrong');
    }
    const locked = (
      await anonPublicApi({
        op: 'ackNotice',
        slug,
        noticeId: notice.id,
        householdId: h16.id,
        lastFour: '0000',
        consent: true,
      })
    ).data;
    assert.equal(locked.status, 'locked');

    const poll = (
      await leaderCommunityApi({
        op: 'createPoll',
        groupId,
        input: { question: 'Lắp đèn ngõ?', note: '', options: ['Đồng ý', 'Để sau'], closesOn: null, showResults: true },
      })
    ).data;
    const voteOk = (
      await anonPublicApi({
        op: 'votePoll',
        slug,
        pollId: poll.id,
        householdId: h15.id,
        option: 0,
        lastFour: '5678',
        consent: true,
      })
    ).data;
    assert.equal(voteOk.status, 'ok');

    await leaderCommunityApi({
      op: 'createFamilyEvent',
      groupId,
      expenseNote: '',
      input: { kind: 'celebration', householdId: h15.id, happenedOn: '2026-12-10', note: 'Mừng thọ cụ', amount: null, fromFund: false },
    });

    // Helper invite, role boundaries, and leadership hand-over
    const invite = (await leaderGroupApi({ op: 'createInviteLink', groupId })).data;
    const preview = (await anonPublicApi({ op: 'getInvitationPreview', token: invite.token })).data;
    assert.equal(preview.groupName, 'Tổ 22');

    const accepted = (
      await helperGroupApi({ op: 'acceptHelperInvite', token: invite.token, displayName: 'Cô Hoa' })
    ).data;
    assert.equal(accepted.groupId, groupId);

    // Helper cannot rotate slug or delete group
    await expectCallableError(helperGroupApi({ op: 'rotatePublicSlug', groupId }), 'leader_only');
    await expectCallableError(helperGroupApi({ op: 'deleteGroup', groupId, typedName: 'Tổ 22' }), 'leader_only');

    // Helper CAN record payment
    await helperFundApi({
      op: 'recordPayment',
      groupId,
      collectionId: meterCol.id,
      householdId: h16.id,
      clientId: 'helper-pay-1',
      input: { amount: 150_000, method: 'cash', paidOn: '2026-12-15' },
    });

    // Hand over leadership to helper, then hand back to original leader
    const offer = (await leaderGroupApi({ op: 'offerLeadership', groupId, helperId: helper.uid })).data;
    const lpPreview = (await helperPublicApi({ op: 'getLeadershipPreview', token: offer.token })).data;
    assert.equal(lpPreview.groupName, 'Tổ 22');
    await helperGroupApi({ op: 'acceptLeadership', token: offer.token });

    const offerBack = (await helperGroupApi({ op: 'offerLeadership', groupId, helperId: leader.uid })).data;
    await leaderGroupApi({ op: 'acceptLeadership', token: offerBack.token });

    // Slug rotation retires old slug immediately and updates snapshot under new slug
    const oldSlug = slug;
    slug = (await leaderGroupApi({ op: 'rotatePublicSlug', groupId })).data.slug;
    assert.notEqual(slug, oldSlug);
    await expectCallableError(anonPublicApi({ op: 'registerPublicPushToken', slug: oldSlug, token: 't' }), 'not-found');
    const pubSnap = (await adminDb.collection('publicPages').doc(slug).get()).data();
    const snapshotText = JSON.stringify(pubSnap);
    assert.ok(!snapshotText.includes('Nguyễn Văn An'), 'Public snapshot must not leak household names');
    assert.ok(!snapshotText.includes('0912345678'), 'Public snapshot must not leak phone numbers');
    assert.ok(!snapshotText.includes('Mừng thọ cụ'), 'Public snapshot must not leak familyEvents');
    assert.ok(snapshotText.includes(fakeBillUrl), 'Public snapshot must include meter billPhotos');

    console.log('2. Testing Firestore Rules...');
    const unauthFs = testEnv.unauthenticatedContext().firestore();
    const leaderFs = testEnv.authenticatedContext(leader.uid).firestore();
    const outsiderFs = testEnv.authenticatedContext(outsider.uid).firestore();

    await assertSucceeds(getDoc(doc(unauthFs, 'publicPages', slug)));
    await assertFails(getDocs(collection(unauthFs, 'publicPages')));
    await assertFails(setDoc(doc(unauthFs, 'publicPages', slug), { tampered: true }));
    await assertFails(getDoc(doc(unauthFs, 'groups', groupId)));
    await assertFails(getDoc(doc(unauthFs, `groups/${groupId}/households`, h15.id)));
    await assertFails(getDocs(collection(unauthFs, '_emulatorNotifications')));

    await assertSucceeds(getDoc(doc(leaderFs, 'groups', groupId)));
    await assertSucceeds(getDocs(collection(leaderFs, `groups/${groupId}/households`)));
    await assertFails(setDoc(doc(leaderFs, `groups/${groupId}/payments`, 'forged'), { amount: 1 }));
    await assertFails(getDocs(collection(leaderFs, `groups/${groupId}/pushTokens`)));

    await assertFails(getDoc(doc(outsiderFs, 'groups', groupId)));
    await assertFails(getDocs(collection(outsiderFs, `groups/${groupId}/households`)));

    console.log('3. Testing Storage Rules...');
    const leaderStorage = testEnv.authenticatedContext(leader.uid).storage();
    const outsiderStorage = testEnv.authenticatedContext(outsider.uid).storage();
    const unauthStorage = testEnv.unauthenticatedContext().storage();

    const okBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const memberFile = storageRef(leaderStorage, `receipts/${groupId}/test-receipt.jpg`);
    await assertSucceeds(uploadBytes(memberFile, okBytes, { contentType: 'image/jpeg' }));
    await assertSucceeds(getBytes(storageRef(unauthStorage, `receipts/${groupId}/test-receipt.jpg`)));

    const bigBytes = new Uint8Array(360 * 1024);
    await assertFails(
      uploadBytes(storageRef(leaderStorage, `receipts/${groupId}/too-big.jpg`), bigBytes, { contentType: 'image/jpeg' }),
    );
    await assertFails(
      uploadBytes(storageRef(leaderStorage, `receipts/${groupId}/wrong-type.txt`), new Uint8Array([1, 2, 3]), {
        contentType: 'text/plain',
      }),
    );
    await assertFails(
      uploadBytes(storageRef(outsiderStorage, `receipts/${groupId}/evil.jpg`), okBytes, { contentType: 'image/jpeg' }),
    );

    console.log('4. Testing Firebase Hosting + Dynamic OG Meta (publicMeta)...');
    const resMain = await fetch(`${HOSTING_ORIGIN}/t/${slug}`);
    assert.equal(resMain.status, 200);
    const htmlMain = await resMain.text();
    assert.ok(htmlMain.includes('<meta property="og:title" content="Tổ 22 · Phường Hoà Bình"'), `Unexpected HTML: ${htmlMain}`);
    assert.ok(!htmlMain.includes('Nguyễn Văn An'));
    assert.ok(!htmlMain.includes('0912345678'));

    const resCol = await fetch(`${HOSTING_ORIGIN}/t/${slug}/c/${meterCol.id}`);
    assert.equal(resCol.status, 200);
    const htmlCol = await resCol.text();
    assert.ok(htmlCol.includes('<meta property="og:title" content="Tiền nước 12/2026 — Tổ 22"'));

    console.log('5. Testing Soft Delete, Restore, and 30-Day Scheduled Purge...');
    await leaderGroupApi({ op: 'deleteGroup', groupId, typedName: 'Tổ 22' });
    const deletedList = (await leaderGroupApi({ op: 'listDeletedGroups' })).data;
    assert.ok(deletedList.some((g) => g.id === groupId));
    assert.equal((await adminDb.collection('publicPages').doc(slug).get()).exists, false);

    await leaderGroupApi({ op: 'restoreGroup', groupId });
    assert.equal((await adminDb.collection('publicPages').doc(slug).get()).exists, true);

    await leaderGroupApi({ op: 'deleteGroup', groupId, typedName: 'Tổ 22' });
    const oldDeletedAt = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
    await adminDb.collection('groups').doc(groupId).update({ deletedAt: oldDeletedAt });
    const purgedCount = await runPurgeExpiredGroups(new Date());
    assert.equal(purgedCount, 1);
    assert.equal((await adminDb.collection('groups').doc(groupId).get()).exists, false);
    assert.equal((await adminDb.collection(`groups/${groupId}/households`).get()).empty, true);
    assert.equal((await adminDb.collection('slugIndex').doc(slug).get()).exists, false);

    console.log('ALL FIREBASE EMULATOR TESTS PASSED.');
  } finally {
    await Promise.allSettled([deleteApp(leader.app), deleteApp(helper.app), deleteApp(outsider.app), deleteApp(anonClient.app)]);
    await testEnv.cleanup();
  }
}

run()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
