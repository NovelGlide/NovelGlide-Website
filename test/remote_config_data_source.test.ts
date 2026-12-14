import assert from "node:assert/strict";
import {describe, it, mock} from "node:test";
import type {FirebaseApp} from "firebase/app";
import type {ConfigUpdateObserver, RemoteConfig, Value, ValueSource} from "firebase/remote-config";
import RemoteConfigDataSource, {type RemoteConfigSdk} from "../src/data/remote_config_data_source.ts";

const APP: FirebaseApp = {name: "test", options: {}, automaticDataCollectionEnabled: false};

function valueOf(source: ValueSource, text: string): Value {
  return {
    asBoolean: () => text === "true",
    asNumber: () => Number(text),
    asString: () => text,
    getSource: () => source,
  };
}

// An SDK that counts what it is asked and lets a test drive the live stream.
class FakeSdk implements RemoteConfigSdk {
  readonly remoteConfig: RemoteConfig = {
    app: APP,
    settings: {minimumFetchIntervalMillis: 0, fetchTimeoutMillis: 0},
    defaultConfig: {},
    fetchTimeMillis: -1,
    lastFetchStatus: "no-fetch-yet",
  };
  readonly values = new Map<string, Value>();
  // Values the server serves: they become readable only once a fetch ran.
  readonly served = new Map<string, Value>();
  getRemoteConfigCalls = 0;
  fetchCalls = 0;
  activateCalls = 0;
  streamsOpened = 0;
  streamsClosed = 0;
  fetchResult: Promise<boolean> = Promise.resolve(true);
  activateResult: Promise<boolean> = Promise.resolve(true);
  observer: ConfigUpdateObserver | null = null;

  getRemoteConfig = (): RemoteConfig => {
    this.getRemoteConfigCalls += 1;
    return this.remoteConfig;
  };

  fetchAndActivate = (): Promise<boolean> => {
    this.fetchCalls += 1;
    for (const [key, value] of this.served) {
      this.values.set(key, value);
    }
    return this.fetchResult;
  };

  activate = (): Promise<boolean> => {
    this.activateCalls += 1;
    return this.activateResult;
  };

  getValue = (_remoteConfig: RemoteConfig, key: string): Value => this.values.get(key) ?? valueOf("static", "");

  onConfigUpdate = (_remoteConfig: RemoteConfig, observer: ConfigUpdateObserver): (() => void) => {
    this.streamsOpened += 1;
    this.observer = observer;
    return () => {
      this.streamsClosed += 1;
    };
  };

  // The console changed `keys`: the SDK tells the observer.
  changeOnServer(...keys: string[]): void {
    this.observer?.next({getUpdatedKeys: () => new Set(keys)});
  }
}

function sourceOver(sdk: FakeSdk): RemoteConfigDataSource {
  return new RemoteConfigDataSource(() => Promise.resolve(sdk));
}

// Lets the promises a call started finish.
async function settleAsync(): Promise<void> {
  for (let turn = 0; turn < 10; turn += 1) {
    await Promise.resolve();
  }
}

describe("RemoteConfigDataSource reading", () => {
  it("has no value before it is started", () => {
    const source = sourceOver(new FakeSdk());
    assert.equal(source.getString("api_region"), null);
  });

  it("sets the SDK up once, with the page's fetch settings, however many ask", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    await Promise.all([source.refreshAsync(APP), source.refreshAsync(Promise.resolve(APP))]);
    await source.refreshAsync(APP);
    assert.equal(sdk.getRemoteConfigCalls, 1);
    assert.equal(sdk.remoteConfig.settings.minimumFetchIntervalMillis, 60_000);
    assert.equal(sdk.remoteConfig.settings.fetchTimeoutMillis, 8_000);
  });

  it("fetches once per sequential call", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    await source.refreshAsync(APP);
    await source.refreshAsync(APP);
    assert.equal(sdk.fetchCalls, 3);
  });

  it("shares one fetch between callers at the same time", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    await Promise.all([source.refreshAsync(APP), source.refreshAsync(APP), source.refreshAsync(Promise.resolve(APP))]);
    assert.equal(sdk.fetchCalls, 1);
  });

  it("lets a later call see a value the server changed in between", async () => {
    const sdk = new FakeSdk();
    sdk.served.set("web_account_deletion_open", valueOf("remote", "true"));
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    assert.equal(source.getString("web_account_deletion_open"), "true");
    sdk.served.set("web_account_deletion_open", valueOf("remote", "false"));
    await source.refreshAsync(APP);
    assert.equal(source.getString("web_account_deletion_open"), "false");
  });

  it("reads what the console served, and nothing for a value the console never sent", async () => {
    const sdk = new FakeSdk();
    sdk.values.set("api_region", valueOf("remote", "us-west1"));
    sdk.values.set("from_defaults", valueOf("default", "x"));
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    assert.equal(source.getString("api_region"), "us-west1");
    assert.equal(source.getString("from_defaults"), null);
    assert.equal(source.getString("never_created"), null);
  });

  it("reads a value an earlier visit activated when the fetch fails", async () => {
    const sdk = new FakeSdk();
    sdk.fetchResult = Promise.reject(new Error("offline"));
    sdk.values.set("api_region", valueOf("remote", "asia-east1"));
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    assert.equal(source.getString("api_region"), "asia-east1");
  });

  it("does not reject when the SDK cannot load, and tries again on the next call", async () => {
    const sdk = new FakeSdk();
    sdk.values.set("api_region", valueOf("remote", "us-west1"));
    let loads = 0;
    const source = new RemoteConfigDataSource(() => {
      loads += 1;
      return loads === 1 ? Promise.reject(new Error("chunk failed")) : Promise.resolve(sdk);
    });
    await source.refreshAsync(APP);
    assert.equal(source.getString("api_region"), null);
    await source.refreshAsync(APP);
    assert.equal(loads, 2);
    assert.equal(source.getString("api_region"), "us-west1");
  });

  it("does not reject when the Firebase app cannot load", async () => {
    const source = sourceOver(new FakeSdk());
    await source.refreshAsync(Promise.reject(new Error("app failed")));
    assert.equal(source.getString("api_region"), null);
  });

  it("stops waiting after the deadline when Remote Config never answers", async () => {
    mock.timers.enable({apis: ["setTimeout"]});
    try {
      const sdk = new FakeSdk();
      sdk.fetchResult = new Promise<boolean>(() => undefined);
      const source = sourceOver(sdk);
      const started = source.refreshAsync(APP);
      await settleAsync();
      mock.timers.tick(10_000);
      await started;
      assert.equal(source.getString("api_region"), null);
    } finally {
      mock.timers.reset();
    }
  });
});

describe("RemoteConfigDataSource after a fetch that never settles", () => {
  it("starts a new fetch on the next call once the deadline has passed", async () => {
    mock.timers.enable({apis: ["setTimeout"]});
    try {
      const sdk = new FakeSdk();
      sdk.fetchResult = new Promise<boolean>(() => undefined);
      const source = sourceOver(sdk);
      const first = source.refreshAsync(APP);
      await settleAsync();
      mock.timers.tick(10_000);
      await first;
      const second = source.refreshAsync(APP);
      await settleAsync();
      mock.timers.tick(10_000);
      await second;
      assert.equal(sdk.fetchCalls, 2);
    } finally {
      mock.timers.reset();
    }
  });

  it("keeps sharing the second fetch when the abandoned first one settles late", async () => {
    mock.timers.enable({apis: ["setTimeout"]});
    try {
      const sdk = new FakeSdk();
      let settleFirst: ((done: boolean) => void) | undefined;
      sdk.fetchResult = new Promise<boolean>((resolve) => {
        settleFirst = resolve;
      });
      const source = sourceOver(sdk);
      const first = source.refreshAsync(APP);
      await settleAsync();
      mock.timers.tick(10_000);
      await first;
      sdk.fetchResult = new Promise<boolean>(() => undefined);
      const second = source.refreshAsync(APP);
      await settleAsync();
      assert.equal(sdk.fetchCalls, 2);
      settleFirst?.(true);
      await settleAsync();
      const third = source.refreshAsync(APP);
      await settleAsync();
      mock.timers.tick(10_000);
      await Promise.all([second, third]);
      assert.equal(sdk.fetchCalls, 2);
    } finally {
      mock.timers.reset();
    }
  });

  it("does not release a newer fetch when an earlier caller's deadline passes", async () => {
    mock.timers.enable({apis: ["setTimeout"]});
    try {
      const sdk = new FakeSdk();
      sdk.fetchResult = new Promise<boolean>(() => undefined);
      const source = sourceOver(sdk);
      const callerA = source.refreshAsync(APP);
      await settleAsync();
      mock.timers.tick(5_000);
      const callerB = source.refreshAsync(APP);
      await settleAsync();
      mock.timers.tick(5_000);
      await callerA;
      const callerC = source.refreshAsync(APP);
      await settleAsync();
      assert.equal(sdk.fetchCalls, 2);
      mock.timers.tick(5_000);
      await callerB;
      const callerD = source.refreshAsync(APP);
      await settleAsync();
      mock.timers.tick(10_000);
      await Promise.all([callerC, callerD]);
      assert.equal(sdk.fetchCalls, 2);
    } finally {
      mock.timers.reset();
    }
  });
});

describe("RemoteConfigDataSource readStringAsync", () => {
  it("returns the value fetched in that very call", async () => {
    const sdk = new FakeSdk();
    sdk.served.set("api_region", valueOf("remote", "asia-east1"));
    const source = sourceOver(sdk);
    assert.equal(await source.readStringAsync(APP, "api_region"), "asia-east1");
  });

  it("returns null when nothing was ever served", async () => {
    const source = sourceOver(new FakeSdk());
    assert.equal(await source.readStringAsync(APP, "api_region"), null);
  });

  it("returns an earlier activated value when the fetch fails", async () => {
    const sdk = new FakeSdk();
    sdk.fetchResult = Promise.reject(new Error("offline"));
    sdk.values.set("api_region", valueOf("remote", "europe-west1"));
    const source = sourceOver(sdk);
    assert.equal(await source.readStringAsync(APP, "api_region"), "europe-west1");
  });

  it("returns null after the deadline when the fetch never answers", async () => {
    mock.timers.enable({apis: ["setTimeout"]});
    try {
      const sdk = new FakeSdk();
      sdk.fetchResult = new Promise<boolean>(() => undefined);
      const source = sourceOver(sdk);
      const read = source.readStringAsync(APP, "api_region");
      await settleAsync();
      mock.timers.tick(10_000);
      assert.equal(await read, null);
    } finally {
      mock.timers.reset();
    }
  });
});

describe("RemoteConfigDataSource listening", () => {
  it("opens no live connection while nobody listens", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    assert.equal(sdk.streamsOpened, 0);
  });

  it("opens one live connection for any number of listeners and closes it with the last", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    const removeFirst = source.addListener(() => undefined);
    const removeSecond = source.addListener(() => undefined);
    assert.equal(sdk.streamsOpened, 1);
    removeFirst();
    assert.equal(sdk.streamsClosed, 0);
    removeSecond();
    assert.equal(sdk.streamsClosed, 1);
    source.addListener(() => undefined);
    assert.equal(sdk.streamsOpened, 2);
  });

  it("opens the connection once the SDK is loaded when the listener came first", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    source.addListener(() => undefined);
    assert.equal(sdk.streamsOpened, 0);
    await source.refreshAsync(APP);
    assert.equal(sdk.streamsOpened, 1);
  });

  it("tells every listener which keys changed, after the new values are active", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    const heard: string[][] = [];
    const activatedWhenHeard: number[] = [];
    source.addListener((keys) => {
      activatedWhenHeard.push(sdk.activateCalls);
      heard.push([...keys]);
    });
    source.addListener((keys) => heard.push([...keys].reverse()));
    sdk.changeOnServer("api_region", "web_account_deletion_open");
    await settleAsync();
    assert.deepEqual(activatedWhenHeard, [1]);
    assert.deepEqual(heard, [
      ["api_region", "web_account_deletion_open"],
      ["web_account_deletion_open", "api_region"],
    ]);
  });

  it("lets a listener read the new value when it is told", async () => {
    const sdk = new FakeSdk();
    sdk.values.set("api_region", valueOf("remote", "us-west1"));
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    let read: string | null = null;
    source.addListener(() => {
      read = source.getString("api_region");
    });
    sdk.values.set("api_region", valueOf("remote", "europe-west1"));
    sdk.changeOnServer("api_region");
    await settleAsync();
    assert.equal(read, "europe-west1");
  });

  it("does not tell a listener that was removed", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    let calls = 0;
    const remove = source.addListener(() => {
      calls += 1;
    });
    source.addListener(() => undefined);
    remove();
    sdk.changeOnServer("api_region");
    await settleAsync();
    assert.equal(calls, 0);
  });

  it("keeps telling the others when a listener throws, and says so", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    const error = mock.method(console, "error", () => undefined);
    try {
      let heard = 0;
      source.addListener(() => {
        // Throws an AssertionError, which is what a failing listener looks like.
        assert.fail("listener bug");
      });
      source.addListener(() => {
        heard += 1;
      });
      sdk.changeOnServer("api_region");
      await settleAsync();
      assert.equal(heard, 1);
      assert.equal(error.mock.callCount(), 1);
    } finally {
      error.mock.restore();
    }
  });

  it("tells nobody when the new values could not be activated", async () => {
    const sdk = new FakeSdk();
    sdk.activateResult = Promise.reject(new Error("activate failed"));
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    let calls = 0;
    source.addListener(() => {
      calls += 1;
    });
    sdk.changeOnServer("api_region");
    await settleAsync();
    assert.equal(calls, 0);
  });

  it("warns, without the console's values, when the live connection fails", async () => {
    const sdk = new FakeSdk();
    const source = sourceOver(sdk);
    await source.refreshAsync(APP);
    const warn = mock.method(console, "warn", () => undefined);
    try {
      source.addListener(() => undefined);
      sdk.observer?.error({code: "remoteconfig/config-update-stream-error", name: "FirebaseError", message: "x"});
      assert.equal(warn.mock.callCount(), 1);
      assert.match(String(warn.mock.calls[0]?.arguments[0]), /config-update-stream-error/);
    } finally {
      warn.mock.restore();
    }
  });
});
