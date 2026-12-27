// Runs against a real MongoDB. Set TEST_MONGO_URI to a throwaway database: it
// is dropped before and after the run.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";
import mongoose from "mongoose";

process.env.MONGO_URI =
    process.env.TEST_MONGO_URI || "mongodb://localhost:27017/codebridge_test";
process.env.JWT_TOKEN = "test-only";
delete process.env.CLIENT_ORIGIN;

const { default: app } = await import("../app.js");
let server, base;

const call = async (method, path, { token, body, headers } = {}) => {
    const res = await fetch(base + path, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(token && { "x-auth-token": token }),
            ...headers,
        },
        body: body && JSON.stringify(body),
    });
    const text = await res.text();
    let data = text;
    try {
        data = JSON.parse(text);
    } catch {}
    return { status: res.status, data, headers: res.headers };
};

let count = 0;
const signUp = async () => {
    const email = `user${++count}@example.com`;
    const res = await call("POST", "/api/users", {
        body: { name: "Asha", email, password: "secret1" },
    });
    assert.equal(res.status, 201);
    return { token: res.data.token, email };
};

before(async () => {
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
    await call("GET", "/api/profile");
    await mongoose.connection.dropDatabase();
});

after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    server.close();
});

test("allows the live site and refuses other origins", async () => {
    const from = async (origin) =>
        (
            await call("GET", "/api/profile", { headers: { Origin: origin } })
        ).headers.get("access-control-allow-origin");
    assert.equal(
        await from("https://codebridge.sabari.dev"),
        "https://codebridge.sabari.dev"
    );
    assert.equal(await from("https://example.com"), null);
});

test("signs up, logs in and rejects a wrong password", async () => {
    const { email } = await signUp();
    const login = (password) =>
        call("POST", "/api/auth", { body: { email, password } });
    const ok = await login("secret1");
    assert.equal(ok.status, 200);
    const me = await call("GET", "/api/auth", { token: ok.data.token });
    assert.equal(me.data.email, email);
    assert.equal(me.data.password, undefined);
    assert.equal((await login("wrong-one")).status, 400);
    assert.equal((await call("GET", "/api/posts")).status, 401);
});

test("likes and unlikes a post, whoever liked it first", async () => {
    const a = await signUp();
    const b = await signUp();
    const { data: post } = await call("POST", "/api/posts", {
        token: a.token,
        body: { text: "Hello" },
    });
    for (const { token } of [a, b])
        await call("PUT", `/api/posts/like/${post._id}`, { token });
    const first = await call("PUT", `/api/posts/unlike/${post._id}`, a);
    assert.equal(first.status, 200);
    assert.equal(first.data.length, 1);
    const second = await call("PUT", `/api/posts/unlike/${post._id}`, b);
    assert.equal(second.data.length, 0);
    const again = await call("PUT", `/api/posts/unlike/${post._id}`, b);
    assert.equal(again.status, 400);
});

test("only the author can delete a post", async () => {
    const a = await signUp();
    const b = await signUp();
    const { data: post } = await call("POST", "/api/posts", {
        token: a.token,
        body: { text: "Mine" },
    });
    const path = `/api/posts/${post._id}`;
    assert.equal((await call("DELETE", path, b)).status, 401);
    assert.equal((await call("DELETE", path, a)).status, 200);
    assert.equal((await call("PUT", `/api/posts/like/${post._id}`, a)).status, 404);
});

test("saves a profile and refuses unsafe links", async () => {
    const { token } = await signUp();
    const save = (extra) =>
        call("POST", "/api/profile", {
            token,
            body: { status: "Developer", skills: "Go, SQL", ...extra },
        });
    assert.equal((await save({ twitter: "javascript:alert(1)" })).status, 400);
    const saved = await save({ website: "example.com" });
    assert.equal(saved.status, 200);
    assert.equal(saved.data.website, "https://example.com");
    const edited = await save({ bio: "Hi" });
    assert.equal(edited.data.bio, "Hi");
});

test("deleting an account removes the user, profile and posts", async () => {
    const { token, email } = await signUp();
    await call("POST", "/api/profile", {
        token,
        body: { status: "Developer", skills: "Go" },
    });
    await call("POST", "/api/posts", { token, body: { text: "Bye" } });
    assert.equal((await call("DELETE", "/api/profile", { token })).status, 200);
    const login = await call("POST", "/api/auth", {
        body: { email, password: "secret1" },
    });
    assert.equal(login.status, 400);
    const { token: other } = await signUp();
    const posts = await call("GET", "/api/posts", { token: other });
    assert.ok(!posts.data.some((post) => post.text === "Bye"));
});

test("does not log or return the body of a malformed request", async (t) => {
    const log = t.mock.method(console, "error", () => {});
    const res = await fetch(base + "/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"password":"hunter2-secret"',
    });
    assert.equal(res.status, 400);
    assert.ok(!(await res.text()).includes("hunter2"));
    assert.equal(log.mock.callCount(), 1);
    const logged = inspect(log.mock.calls[0].arguments);
    assert.ok(!logged.includes("hunter2"));
});
