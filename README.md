# Kinowki

## Local build

Use Node.js 24.15 or a newer 24.x release and run `npm ci` at the workspace root. The web client uses Angular 22 with zoneless change detection, Optimus UI 2 with the Aura theme, OpenNG Icons and PrimeFlex. Both applications share Nx and TypeScript.

```bash
npm run build:web
npm run build:api
npm run lint
```

The client loads individual routes on demand. Serve all files from `dist/apps/kinowki-web/browser` and use `index.html` as the fallback for application routes.

## Frontend architecture

The web client lives in `apps/kinowki-web/src/app`.

- `core/api` contains HTTP clients. Query and response types shared with the API live in `libs/shared/src/models`. Use `getPage` with an explicit offset and size for tables. Use `getAll` only when the view requires every matching page.
- `core/auth` owns the current session and route access. The session interceptor attaches credentials for API requests. Session changes refresh lists that include personal data and keep public lookups cached.
- `pages` owns feature-specific query parsing, editor payloads and presentation. The URL stores filters and offsets. Tag, group and flyer size lists use `nazwa` and `p`. The distributor detail table has its own `premiery` offset.
- Components use the default OnPush strategy. Use signals for view state and Signal Forms for editing. Bind custom controls through `FormValueControl`. Use `appOptimusField` for Optimus inputs whose validation attributes conflict with `FormField`.
- `shared/list` uses `rxResource` to cancel superseded requests and handle retry and pagination after deletion. `shared/dialogs` handles pending submissions and keeps forms open after a failed save. `core/errors` maps API error codes to Polish messages.
- `shared/utils/flyer-updates.ts` applies a saved status to every occurrence on the loaded page. Exchange additionally reloads affected counts and collections when their membership can change.

## Flyer views

Films, releases and distributors use small tiles. Exchange uses medium tiles. The annual collection switches between both sizes locally and remembers the selection per account in this browser. The full flyer list uses large tiles with visible metadata and editing controls for admins.

Film groups open in the gallery by default. The gallery shows both sides of each flyer for the selected film and combines its release dates. Stickers and tattoos can have just one scan. The list shows small tiles under each linked release. The browser remembers the gallery or list selection separately for each account and for guests.

The header counts each flyer once across the group. For signed-in users, the progress bar includes both owned and trade statuses.

Gallery cards and small and medium tiles request public details from `GET /flyer/:id/passport` only when opened. Duplicate tiles share the request. Large tiles already have the passport data. Successful responses are cached for five minutes and cleared after a successful local edit to a flyer, film, release, distributor or tag. Private notes stay with the viewer's status.

## Distributor logos

Upload square favicons to the CDN under `logos/` and enter just the filename in the distributor editor, e.g. `kino-swiat.png`. Use lowercase ASCII letters, digits and hyphens, with a PNG, ICO, WebP, JPG or JPEG extension in lowercase (128 characters total at most). The directory displays logos at 28 × 28 CSS pixels and falls back to initials when the image is missing. Clearing the field removes the reference without deleting the CDN file.

## Flyer scans

Small and medium tiles derive the 256 px WebP URL from the original scan path. For example, `/2026/01/Film-1.jpg` becomes `/2026/01/Film-1.mini.webp`. If loading fails, the tile retries once with the existing thumbnail or, when none is specified, the original. Large tiles and passports keep the standard thumbnail. Zoom opens the original.

All sides of a flyer share the same aspect ratio. The first loaded scan determines whether the sides fit better side by side or stacked in the two-A6 frame. The printed orientation sets the initial layout and breaks ties within 1% of the frame ratio. Folded flyers keep their physical dimensions and orientation in the catalogue.

Run `bash generate-mini.sh` from the directory containing the year folders after copying `tools/generate-mini.sh` there. It requires ImageMagick with WebP support. Use `--dry-run` to check paths first. Upload the **contents** of `mini/` to the CDN alongside the originals. Repeat for new scans. Use `--overwrite` when replacing existing scans.

For a single original, run `bash tools/generate-mini-one.sh '2026/01/Film-1.jpg'`. The script saves `Film-1.mini.webp` next to it. Pass `--overwrite` before the path to replace an existing miniature.

## Annual collection

The page `/kolekcja?r=2025` uses `GET /flyer/collection?year=2025&first=0`. Signed-in users can access their own collection through the page and the API. The API uses the indexed earliest release date (`sortDate`) to assign a flyer to one year. If several films share that date, the first title in Polish alphabetical order supplies the link. Dates ending in `-00` have an unknown day.

Each request returns up to 500 records with the viewer's own status and public user IDs. The client follows subsequent pages automatically. Month (`m`), search (`tytul`), status and sort are URL parameters applied locally. Counts always cover the entire year. Owned includes trade. Available means another user offers a wanted flyer. A saved status updates counts and the filtered grid without a refetch.

Cards render when they enter the viewport. Run `npm run test:browser -- e2e/year-collection.spec.ts --workers=1 --trace=off` after the production web build for local UI timings. The browser tests use simulated responses and images, so they exclude production API and CDN latency.

## Catalogue deployment and concurrent edits

Deploy the API and web client together. Refresh existing admin tabs before editing. The API requires the integer `revision` from the last read in the JSON body of `PUT` and `DELETE` for films, releases, flyers, tags, groups and distributors. Old clients that omit it receive HTTP 400. Creating a record needs no revision. The API reads documents without this field as revision 0 and initializes it on the first change.

A film revision includes edits to its release list. Moving a release updates both parent revisions. The server rejects stale writes with HTTP 409 and the editor keeps the draft open. Copy any changes you want to keep, reload the list, reopen the item and reconcile your changes. A flyer can reference up to 100 releases, including selections hidden by the current search.

For multi-document rollback use MongoDB with transactions. Run only one API process with standalone MongoDB because the write queue is local to that process.

## API startup and migrations

The API validates configuration once before connecting to MongoDB. Set `MONGO_URL`, `FRONTEND_URL`, `JWT_ACTIVATION_SECRET`, `RESEND_API_KEY`, `RESEND_FROM` and `CONTACT_EMAIL`. Use HTTPS for the frontend outside localhost. `PORT` defaults to 3000 and accepts integers from 1 to 65535. Invalid settings stop startup and the error names the affected variables.

The API runs pending migrations in order before accepting requests. MongoDB stores the version ID, completion time and duration in `migrations`. One instance holds a renewable 60-second lease per version. Other instances wait until completion or lease expiry. A failed migration stops startup and can be retried after resolving the cause.

- `001-hash-reset-tokens` converts legacy plaintext reset tokens, preserving existing digests and concurrently replaced tokens.
- `002-create-indexes` creates declared indexes once, including uniqueness and TTL indexes. It preserves indexes outside the application schemas. Resolve conflicting index definitions or duplicate data before retrying a failed index build.
- `003-flyer-sizes-object-id` creates the 95 original formats in `flyersizes` and converts numeric `flyers.size` references to BSON ObjectIds. Missing and null sizes stay unchanged. Local installations that ran the numeric development version of 003 retain their own dictionary, including edits and new formats. The old counter is removed after reference verification.
- `004-exchange-activity` initializes timestamps for existing statuses and indexes the latest activity per collector. See [Live exchange](#live-exchange).
- `005-filmweb-index` indexes numeric Filmweb IDs and enforces uniqueness.
- `006-first-scan` sets `firstScanAt` on flyers with scans using `createdAt` or the ObjectId timestamp for older imports. It indexes the new field and removes the obsolete `highlight` field and index. Deploy the API and web client together and refresh open editor tabs.
- `007-film-flyer-counts` stores the sum of flyer counts across each film’s releases and creates a partial index for the alphabetical list of films with flyers. Stop older API instances before startup so they cannot change links during or after the backfill. Future releases and flyers without scans count. Updating these totals does not change film revisions.
- `008-release-flyer-counts` sets `releases.flyerCount` from flyer links in batches of 500, including zero for empty releases. Repeating the backfill replaces stale counts without changing revisions. Back up MongoDB and stop older API instances before starting the new API. Wait for 008 to complete before deploying the web client. Subsequent flyer writes recount the affected releases in the catalogue write session.

For subsequent data or index changes, add a new idempotent migration in `apps/kinowki-api/src/migrations/versions` and append it to the runner. Do not edit completed versions to apply new changes. Automatic index creation and startup index synchronization are disabled. Keep schema declarations in sync with new migrations.

## Home page

`GET /home` returns public catalogue totals (including activated accounts) and up to 15 covers per list. The API shares the response for 15 minutes within each process and refreshes it on the next UTC day. A scan needs a nonempty original path other than `blank`. The API does not probe CDN files.

- Upcoming films use the closest cinema release or reissue with a scan, starting today. Portrait soft A6 flyers rank first, followed by other portrait A6 flyers, other portrait sizes and the remaining formats. Catalogue order breaks ties.
- Recent scans include separate editions and older entries receiving their first scan. Replacing, removing or reattaching a scan keeps the first scan timestamp. The Ulotki list still sorts by creation time.

## Flyer sizes

Back up MongoDB and stop the old API instances before starting the new API. The migration needs permission to rename a collection within the database. Wait for `Completed 003-flyer-sizes-object-id`, publish the matching web client and refresh open editor tabs. If a size cannot be resolved, startup stops with an example flyer ID. Correct the invalid reference and restart. The temporary ID mapping survives interrupted conversions.

Manage formats at `/admin/rozmiary`. The API accepts whole millimetres from 5 to 9995, rounds to the nearest 5 mm and stores the shorter side first. Orientation remains a separate flyer property. The optional name replaces the generated centimetre label.

`GET /flyer-size` supplies the shared dictionary for filters, editing and passports. Only administrators can read usage counts via `GET /flyer-size/admin` or change the dictionary. Editing a label refreshes the affected flyer sort names and linked user flyer names. In-use sizes cannot be deleted. A6 (`isDefault: true`) cannot be edited or deleted. New IDs are allocated automatically and never reused.

The `rozmiar` URL parameter maps to `flyerSize` on `GET /flyer`. It accepts an exact 24-character hexadecimal ObjectId, `a6`, `smaller`, `larger` or `unknown` (missing or null). Compare the longer side with 150 mm first, then the shorter side with 105 mm on ties. Both 5×15 cm and 7.5×15 cm are smaller than A6. The web client ignores obsolete numeric size filters. Within a release, flyers of the same circulation and type are sorted by those dimensions, with missing sizes last.

## HTTP contracts

The API compares the parsed Zod request types with the shared DTOs in `apps/kinowki-api/src/validation/schema-contracts.ts`. Run `npx tsc --noEmit -p apps/kinowki-api/tsconfig.app.json` after changing either side. Database queries return native MongoDB values. Response mappers convert IDs to strings and timestamps to ISO dates.

Omit a field in a partial update to preserve its value. Send `null` to clear a nullable field. The API calculates `firstLetter` on film creation and title changes using the shared alphabet. The server ignores any submitted first letter.

Each controller declares its own routes, guards and validation schemas. `/user-flyer` supports listing and saving statuses. Only the owner may edit a status with `PUT /user-flyer/:id`. Individual GET and DELETE routes for status documents have been removed. The shared `ApiErrorDto` describes error responses. Clients can branch on `statusCode` and `code` and display the business conflict message when appropriate.

## Deleting linked records

The admin API checks releases before deleting a distributor and returns HTTP 409 while it is in use. Removing a tag detaches it from every flyer. Removing a group keeps its films and premieres. Saving a form with a deleted reference returns HTTP 409. Deleting a user removes their sessions, flyer statuses and any legacy offers linked to that account.

Catalogue writes and account deletion share a queue within each API process. The API logs `MongoDB catalogue transaction committed successfully.` after its first successful transaction. On standalone MongoDB it logs a warning and removes the parent last for these four operations. Partial changes can persist after failure on standalone MongoDB. Retrying the deletion is safe.

## Distributor statistics

Catalogue writes refresh the affected distributors in one batch, using the catalogue transaction where supported. The distributor form accepts a name and an optional logo filename. The API counts each release once per distributor, even when it has multiple flyers. The percentage shown in the distributor list uses all past releases. The forecast uses the ten most recent past releases, breaking date ties by descending release ID. Both percentages round down.

The first startup initializes the statistics for all distributors. The API checks for newly past releases at startup and daily at 02:00 UTC. A date earlier than the current UTC day counts as past, so YYYY-MM-00 qualifies on the first day of that month. MongoDB stores the last successful batch boundary in `catalogCheckpoints` under `distributorStats`. An idle day only advances the in-memory boundary. A restart can safely recheck those dates.

`GET /release` includes the selected distributor and yearly totals by default. The web client reuses these totals with `omitStats=1` when paging or filtering the same distributor. Selecting a different distributor or saving catalogue edits reloads the totals. Each response still includes the filtered record count. Filters and yearly totals use the release flyer counts.

## Live exchange

`GET /exchange/collectors?first=0&rows=15&activity=active&sort=score` returns one directory page. Use `activity=archive` for inactive collectors or omit the parameter for all enabled accounts. Search by nickname or city with `name`, ignoring case and accents. Tab counts include the search and precede the activity filter. The viewer stays first when eligible.

Adding or changing a flyer status within the last three calendar months (Europe/Warsaw) qualifies as activity. Visits, note edits and unchanged statuses do not renew it. Migration 004 initialized existing statuses and indexed the activity lookup. Only `recentlyActive` is exposed.

The API ranks lightweight candidates across pages. Signed-in viewers can sort by mutual matches (`score`), offers they can receive (`incoming`) or give (`outgoing`). Everyone can sort by nickname (`name`) or collection size (`have`). Only the latter needs public status totals for all filtered collectors before pagination. No user counter migration is required.

`GET /exchange/collectors/:id` loads a profile independently of the directory page. Only signed-in viewers get `otherTotals` here. A collection includes HAVE and TRADE unless explicitly excluded with `inCollection: false` on TRADE. All trades count as offers. To compute `unmarked`, subtract every recorded status once from the catalogue size, including exchange-only trades and UNWANTED.

Saving a note updates the tile locally. The client refreshes affected lists and totals when statuses change, including the directory when matches or activity can change. Flyer popovers load `GET /user/names` on demand. Older clients can still use `GET /user` and `GET /user-offer`. Match counts come directly from `userflyers`.

Deleting a flyer also deletes its statuses. A replica set or sharded cluster supports rollback of both writes in a single transaction. Standalone MongoDB only serializes catalogue writes within one API process.

For `GET /user-flyer`, `trade-match` selects the other collector’s offers that I want, and `want-match` selects their requests that I can fulfil. Each page and its total come from the same aggregation. Personal matches require a signed-in collector. The “Pozostałe” menu loads `unmarked` (no status record) or `unwanted` (explicit UNWANTED status) on demand for the selected collector. Both require sign-in, and only the viewer’s own notes are returned.

## Verification and CI

Run these checks after `npm ci`. Use a disposable local MongoDB instance. Integration tests create randomly named databases and remove them afterwards. Without `KINOWKI_TEST_MONGO_URL`, Jest skips the MongoDB suites.

```sh
npm run check
npm run lint
npm run test:web
KINOWKI_TEST_MONGO_URL=mongodb://127.0.0.1:27017 npm run test:api
npm run build:api
npm run build:web
npx playwright install --with-deps chromium --only-shell
npm run test:browser
```

GitHub Actions runs checks on pushes and pull requests. The API jobs exercise MongoDB 8 both standalone and as a single-node replica set. The replica set job also runs `npm run test:api:e2e` against the compiled API with a disposable database. To run that suite separately, start a local test API and set `HOST` and `PORT` if needed.

Playwright runs the compiled frontend in Chromium with local API and CDN fixtures. Rebuild the frontend after changing application code. The tests cover session recovery, two tabs, catalogue editing, list navigation, HTTP request counts and layout regressions. Visual references use Linux and Liberation Sans. Inspect the actual and diff images in `test-results/` before updating the reference PNGs with `npm run test:browser -- e2e/layout.spec.ts --update-snapshots`. Failed runs retain test artifacts for seven days.

Production builds enforce size budgets in `apps/kinowki-web/project.json`. Initial assets warn at 1.03 MB and fail at 1.1 MB. All scripts combined warn at 1.85 MB and fail at 2 MB.

## Browser sessions

A session check retries one network error, timeout or server error after 500 ms. Each attempt has a five-second timeout. HTTP 401 confirms an anonymous session. Other failures preserve the requested URL and offer manual retry. Sign-in and sign-out notify other tabs through BroadcastChannel, with a storage event fallback. Receiving tabs recheck the session with the API.

`POST /auth/resend-activation` accepts an email address and returns HTTP 202 regardless of account status. Only pending registrations receive mail. Sending is asynchronous and has no persistent queue. If the first email fails, registration returns HTTP 503 and the user may request a new link. Links expire after 24 hours. An administrator disabling the account cancels activation. For legacy inactive accounts without `activationPending`, still-valid links can work if the address and revocation state match. Verify these accounts manually before allowing a new activation.

- Set `FRONTEND_URL` to the exact web origin including the port in development, e.g. `http://localhost:4200`. Keep the web app and API on the same site, e.g. `https://kinowki.pl` and `https://api.kinowki.pl`. Only loopback development supports plain HTTP. Use the same hostname for both local servers.
- Keep `JWT_ACTIVATION_SECRET` for emailed activation links. The API requires it on startup. `JWT_SECRET` is no longer used for login. Keep `MONGO_URL`, `RESEND_API_KEY`, `RESEND_FROM` and `CONTACT_EMAIL` configured.
- Forward `Cookie`, `Set-Cookie` and `Origin` through the proxy. The API checks the frontend origin on writes, including login, logout and activation. Angular submits the activation token in the body of `POST /auth/activate`. Emailed links still point to the web app.
- `POST /auth/login` sets an HttpOnly, SameSite=Lax cookie. HTTPS uses a Secure, host-only `__Host-kinowki` cookie. `GET /auth/check` restores the current profile. `POST /auth/logout` ends the current session. A password change or account deactivation invalidates all sessions of that account.
- The API creates the `sessions` collection and indexes automatically. Each record stores the token digest and both expiry dates. Sessions renew on activity at most once per 24 hours, with the cookie and database sharing the same expiry. Expiry is enforced even before MongoDB removes the record.

| Role | Time from last renewal | Maximum from login |
| --- | --- | --- |
| User | 30 days | 180 days |
| Administrator | 7 days | 30 days |

## API validation and request limits

Run `npm ci` and deploy both applications together. The API rejects invalid IDs, unknown fields, unsupported filters and invalid pagination with HTTP 400. Paginated lists default to 100 records. Use `first` from 0 to 1,000,000 and `rows` from 1 to 100. The web client loads further pages for selectors and calendar views.

`POST /contact` sends plain text through Resend from `RESEND_FROM` to the single mailbox in `CONTACT_EMAIL`. The submitted address is used for Reply-To only. Allow multipart requests with one JPEG or PNG of up to 5 MiB plus form overhead at the reverse proxy. The API does not persist messages or attachments.

The API stores rolling counters in MongoDB with a TTL index. HTTP 429 includes `Retry-After` in seconds. Email keys ignore case and surrounding whitespace.

| Operation | Limit | Window |
| --- | --- | --- |
| Failed login | 5 per email and 20 per IP | 15 minutes |
| Registration | 5 per IP | 1 hour |
| Resend activation | 3 per email and 10 per IP | 1 hour |
| Contact form | 5 per IP | 1 hour |
| Password reset email | 3 per email | 1 hour |
| New password submission | 5 per IP | 15 minutes |

On Railway, expose the API through public HTTPS only. Keep TCP Proxy disabled and allow only trusted services in the same private environment. Private connections bypass Railway's HTTP proxy and can supply their own headers.

No additional variable is required. The API detects Railway through `RAILWAY_DEPLOYMENT_ID` and uses a single valid IPv4 or IPv6 address from `X-Real-IP` for rate limits. Locally, when `RAILWAY_TCP_PROXY_DOMAIN` is set, or when the header is missing or invalid, the API uses the direct peer address. Clients behind the same proxy may then share a limit.

Password reset links remain valid for 15 minutes and can be used once. At startup the API replaces legacy plaintext tokens with SHA-256 digests without changing their expiry. Retire old API instances during rollout so that they cannot write plaintext tokens again.
