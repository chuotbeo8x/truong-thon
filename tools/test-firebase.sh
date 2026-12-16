#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

npm --prefix functions run build

if [ ! -f functions/assets/app-shell.html ] || [ ! -f dist/index.html ]; then
  npm run build:web
fi

export GCLOUD_PROJECT="demo-truong-thon"
export FIREBASE_CONFIG='{"projectId":"demo-truong-thon","storageBucket":"demo-truong-thon.appspot.com"}'

npx firebase emulators:exec \
  --project demo-truong-thon \
  --only auth,firestore,functions,storage,hosting \
  "node functions/test/firebase.emulator.test.mjs"
