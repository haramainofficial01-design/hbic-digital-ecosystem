# Maintaining Masjid Bilal

## Trace a published time

Start at the effective schedule in the public web service. Compare the service date and both adhan and iqamah before checking the client’s cached copy. The public website, display, mobile code and native extensions have separate refresh paths. An override or a stale snapshot can make a locally correct clock show the wrong timetable. Check the centre’s local service day, including midnight and changes to civil time. Preserve manual overrides and the last known good schedule.

## Work in isolation

Use an authorized clean checkout. Review the lockfile and the target branch’s scripts. Run the README checks before starting services. Do not import personal environment files. Start with no credentials and block outbound calls except those needed to retrieve reviewed dependencies. A local UI can still use remote defaults.

For local integration work point clients at a disposable fixture server. For example, when the client and fixture server run on the same host, use the following values in the relevant app’s ignored local settings.

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:3100
EXPO_PUBLIC_API_URL=http://127.0.0.1:3100
```

These origins alone do not isolate every adapter. Verify fallbacks and substitute test implementations for authentication, storage, push and payments before starting the apps. Treat all public environment variables as visible to users. Use `.env.example` as a key inventory only. Keep privileged settings on the server and out of source control. Never enable a fallback that grants users extra rights to make a test pass.

## Diagnose a failure

- If a module marked server-only fails in a test, confirm the test belongs on the server. Use the React server condition only for the affected files.
- If the dashboard cannot save, check the isolated adapter and test role first. A bundled public page does not prove server authorization works.
- If web and native schedules disagree, compare the same fictional fixture, publication revision and service date. Check adhan, iqamah and sunrise separately.
- For changes to push or billing, cover repeats, rejection and recovery with test doubles. Avoid any real token, registration, transaction or device identifier in a report.

## Release checklist

Build both websites with `npm run build:web` and `npm run build:admin` in isolation. Check the Functions workspace separately. Inspect the diff for personal data and secrets. Record the tested revision, failures and rollback revision. Recheck affected routes with a keyboard, large text and reduced motion across light and dark screens.

Only authorized maintainers deploy through the established HBIC hosting process. Review rules and indexes independently. Preserve existing app identifiers and signing. Prepare mobile releases from `apps/mobile` only. Track website deployment, mobile submission, review and public availability separately. Record verification for the affected platform before announcing a change.
