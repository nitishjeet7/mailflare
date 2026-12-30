import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test, { after } from "node:test";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const temporary = mkdtempSync(join(root, "tests", ".tmp-community-users-"));
after(() => rmSync(temporary, { recursive: true, force: true }));
const mocks = {
	"drizzle-orm": "export const eq=()=>0,count=()=>0,and=()=>0,desc=()=>0,inArray=()=>0;",
	"@/db/schema": "export const licenseSettings={id:'id'},users={disabled:'disabled'},domains={},mailboxes={};",
	"@/db": `export function getDb(){return {select(){return {from(){return {where(){return {limit(){if(globalThis.__licenseUnavailable)throw Error('database unavailable');return Promise.resolve([globalThis.__licenseRow])}}}}}}}}}`,
	"./paymug": "export async function callPaymugLicenseApi(){throw Error('unexpected licensing network call')}",
	"next/server": "export const NextResponse={json:(body,init)=>Response.json(body,init)};",
	"@/lib/auth/cookies": "export async function requireUser(){if(!globalThis.__actor)throw Error('unauthenticated');return globalThis.__actor}",
	"@/lib/activity/record": "export async function recordAccessDenied(){}",
	"@/lib/cloudflare": "export function getEnv(){return {}}",
};
await build({
	stdin: {
		contents: `export {getLicenseEntitlements} from './src/lib/licenses/service';export {getAccountSeatError} from './src/lib/licenses/seats';export {requireTeamAdmin} from './src/app/api/accounts/utils';`,
		resolveDir: root, loader: "ts",
	},
	outfile: join(temporary, "policy.mjs"), bundle: true, platform: "node", format: "esm",
	packages: "external", alias: { "@": join(root, "src") },
	plugins: [{ name: "community-test-dependencies", setup(builder) {
		builder.onResolve({ filter: /.*/ }, args => args.path in mocks ? { path: args.path, namespace: "mock" } : undefined);
		builder.onLoad({ filter: /.*/, namespace: "mock" }, args => ({ contents: mocks[args.path], loader: "js" }));
	} }], logLevel: "silent",
});
const policy = await import(pathToFileURL(join(temporary, "policy.mjs")).href);
const reset = () => {
	globalThis.__licenseUnavailable = false;
	globalThis.__licenseRow = {plan: "community", state: "inactive", features: "[]", instanceId: "test", seatLimit: 1};
	globalThis.__actor = {id: "admin", role: "admin", isPrimaryAdmin: true};
};

test("community admins can manage accounts with no paid seat limit", async () => {
	reset();
	const entitlements = await policy.getLicenseEntitlements({});
	assert.equal(entitlements.plan, "community");
	assert.equal(entitlements.canManageAccounts, true);
	assert.equal(entitlements.accountSeatLimit, null);
	assert.equal(entitlements.canCustomizeBranding, false);
	assert.equal(entitlements.canShareMailboxes, false);
	assert.equal(await policy.getAccountSeatError({}), null);
	assert.equal((await policy.requireTeamAdmin(new Request("https://mail.test"))).error, null);
});

test("missing license storage does not block free account administration", async () => {
	reset(); globalThis.__licenseUnavailable = true;
	const entitlements = await policy.getLicenseEntitlements({});
	assert.equal(entitlements.canManageAccounts, true);
	assert.equal(entitlements.accountSeatLimit, null);
	assert.equal(entitlements.canShareMailboxes, false);
});

test("paid and expired states cannot impose account seats on this fork", async () => {
	reset();
	for (const state of ["active", "expired", "invalid", "deactivated"]) {
		globalThis.__licenseRow = {...globalThis.__licenseRow, plan: "team", state, seatLimit: 20};
		const entitlements = await policy.getLicenseEntitlements({});
		assert.equal(entitlements.canManageAccounts, true);
		assert.equal(entitlements.accountSeatLimit, null);
		assert.equal(entitlements.canShareMailboxes, state === "active");
	}
});

test("free account administration still rejects ordinary and anonymous users", async () => {
	reset();
	for (const actor of [{id: "user", role: "user"}, null]) {
		globalThis.__actor = actor;
		const result = await policy.requireTeamAdmin(new Request("https://mail.test"));
		assert.equal(result.error.status, 403);
	}
});
