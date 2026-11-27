// server/tests/phase10_17.test.js

process.env.NODE_ENV = "test";

const { test, describe, it } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../index");

test("Phase 10.17 — Startup Reliability, Outage Resilience & Shutdown Re-entrancy", async (t) => {
  const originalReadyState = mongoose.connection.readyState;

  t.afterEach(() => {
    delete mongoose.connection._forceOutage;
    delete mongoose.connection._testOutageActive;
    if (app.locals) {
      delete app.locals.simulateDbOutage;
    }
    Object.defineProperty(mongoose.connection, "readyState", {
      value: originalReadyState,
      configurable: true,
      writable: true
    });
    app.setActiveServerForTesting(null);
    app.resetShutdownStateForTesting();
  });

  // ---------------------------------------------------------------------------
  // 1. Readiness State Transitions (Connecting, Connected, Disconnected)
  // ---------------------------------------------------------------------------
  await t.test("1. Readiness returns 503 while MongoDB is connecting (readyState: 2)", async () => {
    Object.defineProperty(mongoose.connection, "readyState", {
      value: 2,
      configurable: true,
      writable: true
    });

    const res = await request(app).get("/api/ready");
    assert.strictEqual(res.status, 503);
    assert.strictEqual(res.body.status, "not_ready");
    assert.strictEqual(res.body.dependencies.database, "disconnected");
  });

  await t.test("2. Readiness returns 200 while MongoDB is connected (readyState: 1)", async () => {
    Object.defineProperty(mongoose.connection, "readyState", {
      value: 1,
      configurable: true,
      writable: true
    });

    const res = await request(app).get("/api/ready");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, "ready");
    assert.strictEqual(res.body.dependencies.database, "ok");
  });

  await t.test("3. Readiness returns 503 after disconnection (readyState: 0)", async () => {
    Object.defineProperty(mongoose.connection, "readyState", {
      value: 0,
      configurable: true,
      writable: true
    });

    const res = await request(app).get("/api/ready");
    assert.strictEqual(res.status, 503);
    assert.strictEqual(res.body.status, "not_ready");
    assert.strictEqual(res.body.dependencies.database, "disconnected");
  });

  // ---------------------------------------------------------------------------
  // 2. Database Outage Fast-Reject & Health Exemption
  // ---------------------------------------------------------------------------
  await t.test("4. Database-dependent API requests fail promptly with controlled 503 during outage", async () => {
    mongoose.connection._forceOutage = true;

    // A: Auth endpoint fails with 503 and requestId
    const resAuth = await request(app)
      .post("/api/auth/login")
      .send({ email: "user@test.com", password: "Password123!" });

    assert.strictEqual(resAuth.status, 503);
    assert.strictEqual(
      resAuth.body.error,
      "Database service is temporarily unavailable. Please try again shortly."
    );
    assert.ok(resAuth.body.requestId);
    assert.strictEqual(resAuth.headers["retry-after"], "5");

    // B: Articles endpoint fails with 503
    const resArticles = await request(app).get("/api/articles");
    assert.strictEqual(resArticles.status, 503);
    assert.strictEqual(
      resArticles.body.error,
      "Database service is temporarily unavailable. Please try again shortly."
    );
    assert.ok(resArticles.body.requestId);

    // C: Categories endpoint fails with 503
    const resCategories = await request(app).get("/api/categories");
    assert.strictEqual(resCategories.status, 503);
    assert.strictEqual(
      resCategories.body.error,
      "Database service is temporarily unavailable. Please try again shortly."
    );
  });

  await t.test("5. Health and readiness probes remain accessible during database outages", async () => {
    mongoose.connection._forceOutage = true;

    // Liveness probe continues returning 200 OK
    const resHealth = await request(app).get("/api/health");
    assert.strictEqual(resHealth.status, 200);
    assert.strictEqual(resHealth.body.status, "ok");
    assert.strictEqual(resHealth.body.service, "8bloggen-api");

    // Readiness probe returns 503 with structured dependency status
    const resReady = await request(app).get("/api/ready");
    assert.strictEqual(resReady.status, 503);
    assert.strictEqual(resReady.body.status, "not_ready");
    assert.strictEqual(resReady.body.dependencies.database, "disconnected");
  });

  // ---------------------------------------------------------------------------
  // 3. Database-Aware Startup & Recovery Ordering
  // ---------------------------------------------------------------------------
  await t.test("6. Failed production database connection prevents HTTP listener from opening", async () => {
    const origConnect = mongoose.connect;
    mongoose.connect = async () => {
      throw new Error("Simulated production connection failure");
    };

    let caughtError = null;
    try {
      await app.startServer({
        isProduction: true,
        noExit: true,
        mongoUri: "mongodb://invalid-host:27017/prod_test",
        port: 5991
      });
    } catch (err) {
      caughtError = err;
    } finally {
      mongoose.connect = origConnect;
    }

    assert.ok(caughtError, "startServer must throw on failed initial production connection");
    assert.ok(caughtError.message.includes("Simulated production connection failure"));
    assert.strictEqual(app.getActiveServer(), null, "Listener must NOT be open on connection failure");
  });

  await t.test("7. Successful startup opens exactly one listener after database connection", async () => {
    const origConnect = mongoose.connect;
    let connectInvoked = false;

    mongoose.connect = async () => {
      connectInvoked = true;
      return mongoose;
    };

    try {
      const serverInstance = await app.startServer({
        isProduction: false,
        noExit: true,
        mongoUri: "mongodb://localhost:27017/dev_test",
        port: 5992
      });

      assert.strictEqual(connectInvoked, true, "Database connect must be called");
      assert.ok(serverInstance, "Server instance must be returned");
      assert.strictEqual(serverInstance.listening, true);

      // Re-invoking startServer returns the existing active listener
      const duplicateInstance = await app.startServer({ port: 5992 });
      assert.strictEqual(duplicateInstance, serverInstance);

      // Clean up listener
      await new Promise((resolve) => serverInstance.close(resolve));
      app.setActiveServerForTesting(null);
    } finally {
      mongoose.connect = origConnect;
    }
  });

  await t.test("8. Recovery runs only after successful database connection", async () => {
    const verificationJobService = require("../modules/verification/verificationJob.service");
    const origRecover = verificationJobService.recoverStalledSubmissions;
    let recoveryRan = false;
    let connectFinished = false;

    verificationJobService.recoverStalledSubmissions = async () => {
      assert.strictEqual(connectFinished, true, "Recovery must run only after connection completes");
      recoveryRan = true;
      return { recovered: 0 };
    };

    const origConnect = mongoose.connect;
    mongoose.connect = async () => {
      connectFinished = true;
      return mongoose;
    };

    try {
      const srv = await app.startServer({
        isProduction: false,
        noExit: true,
        mongoUri: "mongodb://localhost:27017/test",
        port: 5993
      });

      assert.strictEqual(recoveryRan, true, "Stalled submission recovery must be invoked on startup");
      await new Promise((resolve) => srv.close(resolve));
      app.setActiveServerForTesting(null);
    } finally {
      verificationJobService.recoverStalledSubmissions = origRecover;
      mongoose.connect = origConnect;
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Re-entrant Graceful Shutdown
  // ---------------------------------------------------------------------------
  await t.test("9. Repeated shutdown signals do not trigger duplicate server-close or uncaught errors", async () => {
    let closeCount = 0;
    const mockServer = {
      listening: true,
      closeIdleConnections: () => {},
      close: (cb) => {
        closeCount++;
        setTimeout(cb, 20);
      }
    };

    app.setActiveServerForTesting(mockServer);
    app.resetShutdownStateForTesting();

    // Trigger initial SIGTERM
    const firstShutdownPromise = app.gracefulShutdown("SIGTERM", { noExit: true, timeoutMs: 500 });
    // Immediately trigger duplicate SIGINT while first shutdown is pending
    const duplicateResult = await app.gracefulShutdown("SIGINT", { noExit: true, timeoutMs: 500 });

    assert.strictEqual(duplicateResult, false, "Duplicate shutdown signal must be ignored");
    await firstShutdownPromise;
    assert.strictEqual(closeCount, 1, "Server close must be invoked exactly once");
    assert.strictEqual(app.getIsShuttingDown(), true, "Shutdown state flag must be active");

    app.setActiveServerForTesting(null);
    app.resetShutdownStateForTesting();
  });
});
