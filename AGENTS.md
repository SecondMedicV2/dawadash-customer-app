This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

For this project's existing Android WebView shell, use `build-apk.ps1` with JDK 21 via `JAVA_HOME` and the existing release keystore. The shell loads the hosted customer website; rebuilding the APK does not publish local website changes. Increment the native manifest version code and keep its version name synchronized with `BuildInfo.java`.

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Prescription workflow

- Keep customer and staff sessions separate. Staff review and assignment require server-side, scope-aware authorization.
- Store prescription files privately. Camera JPEGs have a 500,000-byte cap. The seven-day use window is separate from retention.

## Security in future work

- Every plan and release review must name affected data, trust boundaries, abuse cases, server-side ownership and role checks, and how to verify them with dummy users and tenants.
- Keep credentials server-side. Set request and rate limits at ingress. Verify private storage, provider settings, and production auth before connecting patient data. Require explicit release evidence for any demo-to-production switch.

## Payments

- Keep payment amounts in whole paise and post balanced journals from trusted evidence. Net COD only against the accountable retailer's payables.
- Keep gateway credentials server-side and partner-direct routing disabled until leadership approves it.

## Inventory

- Source inventory and catalog from partner systems. Keep stock by node and compare source revisions before applying updates.
- Keep partner credentials and sale writebacks server-side. See `INVENTORY_CONTRACT.md` for host bindings and open policies.
- Layer store shelf flags over synchronized inventory. Scope shelf flags to the signed-in store and order updates to the assigned store. See `DELIVERY_CONTRACT.md`.

## Deployment rules

- **How deploys work**: GitHub Actions builds and deploys to EC2. A local commit deploys nothing; pushing a feature branch or opening a pull request only runs tests. A site changes only when code reaches its deploy branch.
- **Customer site & APK** (`https://dawadash.secondmedic.com`):
  - Separate repo: `SecondMedicV2/dawadash-customer-app` (`apps/customer-app` is its own git repository) | Deploys on push to: `main`
  - Workflows: `ec2.yml` (runs `npm test` first) and `firebase-hosting-merge.yml` (also deploys to `dawadash-customer.web.app`, which the APK opens since 1.4.3: keep it).
  - Customer changes must be committed and pushed in this repo; pushing the root DawaDash repo does not carry them.
  - The customer APK loads the live website, so pushes reach phones the next time users open the app. Only changes in `android/` require a new APK.
- **Retailer & API repo** (`SecondMedicV2/dawadash-RetailerRider`, `https://dawadash-retailer.secondmedic.com`, `/download/`, `https://dawadash-api.secondmedic.com`):
  - Deploys on push to `master` via `.github/workflows/ci.yml` (`deploy-ec2`, `deploy-retailer-app`), which wait only on the secret scan (not tests). Retailer APK bundles screens; `ci.yml` checks a hard-coded `versionCode` (17 as of v1.6.6) (update it in the same commit when raising retailer `AndroidManifest.xml` `versionCode`).
- **Traps & Safety**:
  - If the GitHub variable `EC2_HOST` is empty, deploy jobs are skipped without any error.
  - Pushing to `main` or `master` publishes to production. Always ask the user before pushing to `main` or `master`.
  - Never print or commit signing keys, keystore passwords, or SSH keys.
