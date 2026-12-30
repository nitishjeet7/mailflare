**Mailflare community account fork**

Based on coworkinc/mailflare commit a4c853c240389f9d01507cc4311b26c4dc45d2f3, version 0.7.3. The core MIT license and copyright notices remain in LICENSE. The SMTP connector is a separate, unmodified AGPL-3.0-only plugin. Preserve plugin notices and make the corresponding deployed source available to users under the applicable license terms. This fork does not claim a commercial license or upstream support.

**Changes in this fork**

Administrators can create and manage accounts without a paid account seat limit. Normal user permissions, primary administrator restrictions, authentication and mailbox access checks remain in place. There is no guarantee of unlimited hosting capacity. Shared inboxes, branding and forwarding entitlements are unchanged. An absent license table does not disable free account administration, although account and mailbox database tables must exist.

The default plugin list includes email-smtp at version 1.0.2 alongside Cloudflare receiving, D1 and R2. No mailflare.config.json was created or edited. If you already have that file, its plugin list overrides the default. Ensure it includes email-smtp 1.0.2, email-cloudflare 1.0.2, db-d1 1.0.2 and storage-r2 1.0.2, retaining your other plugins. Existing config files need to be handled explicitly when adopting this fork.

GitHub Actions is disabled at repository level in the published fork, including the Dashboard Update workflow. Cloudflare Workers Builds can still build directly from the repository. Its upstream behavior replaces the whole repository with upstream code and would remove the fork changes. Keep automatic source replacement disabled unless intentionally replacing the fork. If enabling Actions later, disable the Dashboard Update workflow first. Merge upstream changes manually and rerun checks. The upstream checks workflow only runs for coworkinc/mailflare; use the local checks below. A fork-specific CI workflow can be added after granting the publishing token the workflow scope.

**Run locally**

Use Node 22.22.2 or newer compatible Node 22/24 and npm. From this source folder, run the following commands.

```sh
npm ci --ignore-scripts
npm run db:bundle
npm run dev
```

Copy .dev.vars.example to the ignored .dev.vars for local development, then enter your own values. Never commit .dev.vars or real credentials. No production credentials are included in this fork.

**Publish the fork and deploy**

The prepared public fork is https://github.com/nitishjeet7/mailflare on branch community-multiuser. Use that branch as the source for Cloudflare Workers Builds. If creating another fork, apply mailflare-multiuser.patch to the pinned base or upload this source snapshot, retaining notices, and disable the deploy-update.yml workflow in GitHub Actions settings. The README deployment button in this fork points to nitishjeet7/mailflare. If using an upstream README or deploy guide, check its button URL to avoid deploying the unmodified upstream repository.

Keep the Worker name mailflare. Its service binding and CF_EMAIL_WORKER_NAME must match. Use wrangler.jsonc as the starting configuration. Provision its D1 database, private R2 bucket, queues including dead-letter queue, and other declared bindings using Cloudflare onboarding or Wrangler. The included configuration contains resource names, not credentials or a database ID for your account. Verify binding provisioning and your account plan before deployment.

In Cloudflare Workers settings set these runtime variables.

```env
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=465
SMTP_SECURITY=tls
SMTP_USER=your_brevo_smtp_login
CF_EMAIL_WORKER_NAME=mailflare
APP_URL=https://mail.yourdomain.com
```

Replace the example addresses with your real addresses. Store SMTP_PASSWORD as a Worker secret containing a Brevo SMTP key. Copy SMTP_USER from Brevo Settings > SMTP & API > SMTP. An SMTP key is different from a Brevo API key or account password. Store CF_TOKEN as a Worker secret, limited to the zones you use and the runtime permissions in docs/deploy-cloudflare.md. Activate transactional sending in Brevo if required and verify your sender/domain. Add the authentication records Brevo provides, including DKIM and an appropriate DMARC policy. Preserve the Cloudflare receiving MX records and avoid duplicate SPF records. Do not send credentials in chat.

If you use saved individual SMTP accounts or Send As, set MAILFLARE_ENCRYPTION_KEY as a stable Worker secret as well. The global SMTP connector shown above reads SMTP_HOST/PORT/SECURITY/USER/PASSWORD; SMTP_URL is intended for other runtime paths and is not used here.

For command-line deployment, sign in with npx wrangler login, provision the resources and database ID, set production secrets with npx wrangler secret put CF_TOKEN and npx wrangler secret put SMTP_PASSWORD, then run npm run deploy. Inspect the upload size and actual Cloudflare plan requirements. The prepared build measures about 4 MiB compressed and 16 MiB uncompressed. Current Cloudflare documentation lists a 64 MiB Worker size limit for Free and Paid, so this measurement fits that size limit. Actual startup, CPU and account quotas still require deployment verification. See https://developers.cloudflare.com/workers/platform/limits/. Deployment changes infrastructure and may activate billable resources.

**Finish onboarding**

Open /setup and initialize the database, primary administrator and domain. Keep receiving on Cloudflare. Select SMTP as the domain sending provider in Admin > Domains. Avoid selecting Cloudflare Email Sending for this Brevo setup. Add the other users through Admin > Accounts and assign their personal mailboxes. Review who has administrator and account-management privileges.

Changing Cloudflare routing from forwarding into Gmail to a Worker changes where new mail arrives. Retain the old configuration until test messages arrive correctly and a deliberate cutover is ready. Existing Gmail messages are not imported automatically.

One global Brevo SMTP credential is shared outbound transport for every user. Use only sender addresses accepted by your Brevo account and authenticated domain. Creating a Mailflare account does not automatically verify its From address with Brevo. The Brevo Free plan currently includes 300 email sends per day shared across the account, including marketing and transactional traffic; unused sends do not roll over. A message to multiple recipients can consume multiple sends, and system messages also use the quota. For example, five users each sending to 20 recipients daily consume about 100 sends before system mail. This is a sending budget example, not a concurrency benchmark. Review https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan and https://developers.brevo.com/docs/smtp-relay-integration before deployment. These docs describe Brevo marketing and transactional email; confirm Brevo accepts the conversational mailbox traffic you intend to send.

**Verify before moving real mail**

Create two ordinary users with separate personal mailboxes. Verify both can sign in, receive mail and send a message to an external address. Check that each sees only their assigned mailbox and that an ordinary user cannot open Accounts administration. Inspect the received message's From, Reply-To, SPF, DKIM and DMARC results. Confirm replies return through Cloudflare to the intended Mailflare inbox. Test attachment handling and database plus R2 recovery.

Brevo SMTP acceptance, Cloudflare account provisioning and end-to-end delivery have not been tested with your credentials. No live infrastructure was deployed and no emails were sent while preparing this fork.

**Costs and capacity**

The fork removes paid account-seat requirements for account management. Domain registration remains separate. Cloudflare Workers, D1, R2, queues and any optional services have quotas or charges. Brevo has account sending limits, activation requirements and abuse controls. No fixed number of simultaneous active users is promised. Monitor actual usage before expanding beyond a small group.

**Verification commands**

```sh
node --test tests/community-multiuser.test.mjs tests/accounts-list-contacts.test.mjs
node --test tests/*.test.mjs extensions/plugin-email-smtp/tests/*.test.mjs
npx tsc --noEmit
npm run build
```

See the accompanying verification report for the actual results in the preparation environment.
