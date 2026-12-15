# Kinowki

## Local build

Use Node.js 24.15 or a newer 24.x release and run `npm ci` at the workspace root. The web client uses Angular 22 with zoneless change detection, Optimus UI 2 with the Aura theme, OpenNG Icons and PrimeFlex. Both applications share Nx and TypeScript.

```bash
npm run build:web
npm run build:api
npx nx run-many -t lint
```

The client loads individual routes on demand. Serve all files from `dist/apps/kinowki-web/browser` and use `index.html` as the fallback for application routes.

## Frontend architecture

The web client lives in `apps/kinowki-web/src/app`.

- `core/api` contains HTTP clients. Query and response types shared with the API live in `libs/shared/src/models`. Use `getPage` with an explicit offset and size for tables. Use `getAll` only when the view requires every matching page.
- `core/auth` owns the current session and route access. The session interceptor attaches credentials for API requests. Session changes refresh lists that include personal data and keep public lookups cached.
- `pages` owns feature-specific query parsing, editor payloads and presentation. The URL stores filters and offsets. Tag and group lists use `nazwa` and `p`. The distributor detail table has its own `premiery` offset.
- Components use the default OnPush strategy. Use signals for view state and Signal Forms for editing. Bind custom controls through `FormValueControl`. Use `appOptimusField` for Optimus inputs whose validation attributes conflict with `FormField`.
- `shared/list` uses `rxResource` to cancel superseded requests and handle retry and pagination after deletion. `shared/dialogs` handles pending submissions and keeps forms open after a failed save. `core/errors` maps API error codes to Polish messages.
- `shared/utils/flyer-updates.ts` applies a saved status to every occurrence on the loaded page. Exchange additionally reloads affected counts and collections when their membership can change.

Deploy the API with support for the `name` query on `/tag` and `/film-group` before the new client. Existing clients remain compatible. This change requires no data migration.

## API startup and migrations

The API validates configuration once before connecting to MongoDB. Set `MONGO_URL`, `FRONTEND_URL`, `JWT_ACTIVATION_SECRET`, `RESEND_API_KEY` and `RESEND_FROM`. Use HTTPS for the frontend outside localhost. `PORT` defaults to 3000 and accepts integers from 1 to 65535. Invalid settings stop startup and the error names the affected variables.

The API runs pending migrations in order before accepting requests. MongoDB stores the version ID, completion time and duration in `migrations`. One instance holds a renewable 60-second lease per version. Other instances wait until completion or lease expiry. A failed migration stops startup and can be retried after resolving the cause.

- `001-hash-reset-tokens` converts legacy plaintext reset tokens, preserving existing digests and concurrently replaced tokens.
- `002-create-indexes` creates declared indexes once, including uniqueness and TTL indexes. It preserves indexes outside the application schemas. Resolve conflicting index definitions or duplicate data before retrying a failed index build.

For subsequent data or index changes, add a new idempotent migration in `apps/kinowki-api/src/migrations/versions` and append it to the runner. Do not edit completed versions to apply new changes. Automatic index creation and startup index synchronization are disabled. Keep schema declarations in sync with new migrations.

## HTTP contracts

Each controller declares its own routes, guards and validation schemas. `/user-flyer` supports listing and saving statuses. Only the owner may edit a status with `PUT /user-flyer/:id`. Individual GET and DELETE routes for status documents have been removed. The shared `ApiErrorDto` describes error responses. Clients can branch on `statusCode` and `code` and display the business conflict message when appropriate.

## Deleting linked records

The admin API checks releases before deleting a distributor and returns HTTP 409 while it is in use. Removing a tag detaches it from every flyer. Removing a group keeps its films and premieres. Saving a form with a deleted reference returns HTTP 409. Deleting a user removes their sessions, flyer statuses and any legacy offers linked to that account.

Catalogue writes and account deletion share a queue within each API process. The API logs `MongoDB catalogue transaction committed successfully.` after its first successful transaction. On standalone MongoDB it logs a warning and removes the parent last for these four operations. Partial changes can persist after failure on standalone MongoDB. Retrying the deletion is safe.

## Distributor statistics

Catalogue writes refresh the affected distributors in one batch, using the catalogue transaction where supported. The distributor form accepts only a name. The API counts each release once per distributor, even when it has multiple flyers. The percentage shown in the distributor list uses all past releases. The forecast uses the ten most recent past releases, breaking date ties by descending release ID. Both percentages round down.

The first startup initializes the statistics for all distributors. The API checks for newly past releases at startup and daily at 02:00 UTC. A date earlier than the current UTC day counts as past, so YYYY-MM-00 qualifies on the first day of that month. MongoDB stores the last successful batch boundary in `catalogCheckpoints` under `distributorStats`. An idle day only advances the in-memory boundary. A restart can safely recheck those dates.

## Live exchange

`GET /user` returns a page of active collectors. MongoDB counts their statuses after pagination. The collection total includes both HAVE and TRADE. The other two totals count TRADE and WANT separately. Existing counter fields on user documents are ignored and require no migration. `GET /user/names` returns just IDs and names for flyer popovers. Deploy the API before the web client so this route is available.

Deleting a flyer also deletes its statuses. A replica set or sharded cluster supports rollback of both writes in a single transaction. Standalone MongoDB only serializes catalogue writes within one API process.

`GET /user-offer` reads `userflyers` for the signed-in collector. The `trade` map counts flyers they offer that another collector wants. The `want` map counts the opposite direction. Both maps include zeros for other active collectors. The exchange never reads or refreshes the legacy `useroffers` collection.

For `GET /user-flyer`, `trade-match` selects the other collector’s offers that I want, and `want-match` selects their requests that I can fulfil. Each page and its total come from the same aggregation. Personal matches require a signed-in collector.

Run the following checks after `npm ci`. The integration suite uses a separate, randomly named database and removes it afterwards. Without `KINOWKI_TEST_MONGO_URL` the MongoDB suite is skipped.

```sh
npx jest --config apps/kinowki-web/jest.logic.config.ts --runInBand
KINOWKI_TEST_MONGO_URL=mongodb://127.0.0.1:27017 npx jest --config apps/kinowki-api/jest.config.ts --runInBand
```

## Browser sessions

Deploy the API and web client together. Run `npm ci` after updating the dependencies. Existing bearer tokens stop working on rollout. Users sign in once to create a new browser session.

- Set `FRONTEND_URL` to the exact web origin including the port in development, e.g. `http://localhost:4200`. Keep the web app and API on the same site, e.g. `https://kinowki.pl` and `https://api.kinowki.pl`. Only loopback development supports plain HTTP. Use the same hostname for both local servers.
- Keep `JWT_ACTIVATION_SECRET` for emailed activation links. The API requires it on startup. `JWT_SECRET` is no longer used for login. Keep `MONGO_URL`, `RESEND_API_KEY` and `RESEND_FROM` configured.
- Forward `Cookie`, `Set-Cookie` and `Origin` through the proxy. The API checks the frontend origin on writes, including login, logout and activation. Angular submits the activation token in the body of `POST /auth/activate`. Emailed links still point to the web app.
- `POST /auth/login` sets an HttpOnly, SameSite=Lax cookie. HTTPS uses a Secure, host-only `__Host-kinowki` cookie. `GET /auth/check` restores the current profile. `POST /auth/logout` ends the current session. A password change or account deactivation invalidates all sessions of that account.
- The API creates the `sessions` collection and indexes automatically. Each record stores the token digest and both expiry dates. Sessions renew on activity at most once per 24 hours, with the cookie and database sharing the same expiry. Expiry is enforced even before MongoDB removes the record.

| Role | Time from last renewal | Maximum from login |
| --- | --- | --- |
| User | 30 days | 180 days |
| Administrator | 7 days | 30 days |

## API validation and request limits

Run `npm ci` and deploy both applications together. The API rejects invalid IDs, unknown fields, unsupported filters and invalid pagination with HTTP 400. Paginated lists default to 100 records. Use `first` from 0 to 1,000,000 and `rows` from 1 to 100. The web client loads further pages for selectors and calendar views.

The API stores rolling counters in MongoDB with a TTL index. HTTP 429 includes `Retry-After` in seconds. Email keys ignore case and surrounding whitespace.

| Operation | Limit | Window |
| --- | --- | --- |
| Failed login | 5 per email and 20 per IP | 15 minutes |
| Registration | 5 per IP | 1 hour |
| Password reset email | 3 per email | 1 hour |
| New password submission | 5 per IP | 15 minutes |

On Railway, expose the API through public HTTPS only. Keep TCP Proxy disabled and allow only trusted services in the same private environment. Private connections bypass Railway's HTTP proxy and can supply their own headers.

No additional variable is required. The API detects Railway through `RAILWAY_DEPLOYMENT_ID` and uses a single valid IPv4 or IPv6 address from `X-Real-IP` for rate limits. Locally, when `RAILWAY_TCP_PROXY_DOMAIN` is set, or when the header is missing or invalid, the API uses the direct peer address. Clients behind the same proxy may then share a limit.

Password reset links remain valid for 15 minutes and can be used once. At startup the API replaces legacy plaintext tokens with SHA-256 digests without changing their expiry. Retire old API instances during rollout so that they cannot write plaintext tokens again.

Run `npx nx test kinowki-api --runInBand` for unit tests. Run `npx nx e2e kinowki-api-e2e` with a local test API already running on `HOST` and `PORT` (defaults are `localhost` and `3000`).

<a alt="Nx logo" href="https://nx.dev" target="_blank" rel="noreferrer"><img src="https://raw.githubusercontent.com/nrwl/nx/master/images/nx-logo.png" width="45"></a>

✨ Your new, shiny [Nx workspace](https://nx.dev) is ready ✨.

[Learn more about this workspace setup and its capabilities](https://nx.dev/nx-api/node?utm_source=nx_project&amp;utm_medium=readme&amp;utm_campaign=nx_projects) or run `npx nx graph` to visually explore what was created. Now, let's get you up to speed!

## Run tasks

To run the dev server for your app, use:

```sh
npx nx serve kinowki-api
```

To create a production bundle:

```sh
npx nx build kinowki-api
```

To see all available targets to run for a project, run:

```sh
npx nx show project kinowki-api
```

These targets are either [inferred automatically](https://nx.dev/concepts/inferred-tasks?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects) or defined in the `project.json` or `package.json` files.

[More about running tasks in the docs &raquo;](https://nx.dev/features/run-tasks?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

## Add new projects

While you could add new projects to your workspace manually, you might want to leverage [Nx plugins](https://nx.dev/concepts/nx-plugins?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects) and their [code generation](https://nx.dev/features/generate-code?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects) feature.

Use the plugin's generator to create new projects.

To generate a new application, use:

```sh
npx nx g @nx/node:app demo
```

To generate a new library, use:

```sh
npx nx g @nx/node:lib mylib
```

You can use `npx nx list` to get a list of installed plugins. Then, run `npx nx list <plugin-name>` to learn about more specific capabilities of a particular plugin. Alternatively, [install Nx Console](https://nx.dev/getting-started/editor-setup?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects) to browse plugins and generators in your IDE.

[Learn more about Nx plugins &raquo;](https://nx.dev/concepts/nx-plugins?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects) | [Browse the plugin registry &raquo;](https://nx.dev/plugin-registry?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

## Set up CI!

### Step 1

To connect to Nx Cloud, run the following command:

```sh
npx nx connect
```

Connecting to Nx Cloud ensures a [fast and scalable CI](https://nx.dev/ci/intro/why-nx-cloud?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects) pipeline. It includes features such as:

- [Remote caching](https://nx.dev/ci/features/remote-cache?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)
- [Task distribution across multiple machines](https://nx.dev/ci/features/distribute-task-execution?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)
- [Automated e2e test splitting](https://nx.dev/ci/features/split-e2e-tasks?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)
- [Task flakiness detection and rerunning](https://nx.dev/ci/features/flaky-tasks?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

### Step 2

Use the following command to configure a CI workflow for your workspace:

```sh
npx nx g ci-workflow
```

[Learn more about Nx on CI](https://nx.dev/ci/intro/ci-with-nx#ready-get-started-with-your-provider?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

## Install Nx Console

Nx Console is an editor extension that enriches your developer experience. It lets you run tasks, generate code, and improves code autocompletion in your IDE. It is available for VSCode and IntelliJ.

[Install Nx Console &raquo;](https://nx.dev/getting-started/editor-setup?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

## Useful links

Learn more:

- [Learn more about this workspace setup](https://nx.dev/nx-api/node?utm_source=nx_project&amp;utm_medium=readme&amp;utm_campaign=nx_projects)
- [Learn about Nx on CI](https://nx.dev/ci/intro/ci-with-nx?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)
- [Releasing Packages with Nx release](https://nx.dev/features/manage-releases?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)
- [What are Nx plugins?](https://nx.dev/concepts/nx-plugins?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

And join the Nx community:
- [Discord](https://go.nx.dev/community)
- [Follow us on X](https://twitter.com/nxdevtools) or [LinkedIn](https://www.linkedin.com/company/nrwl)
- [Our Youtube channel](https://www.youtube.com/@nxdevtools)
- [Our blog](https://nx.dev/blog?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)
