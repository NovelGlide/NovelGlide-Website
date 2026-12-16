import type {FirebaseApp} from "firebase/app";
import type {ConfigUpdateObserver, RemoteConfig, Unsubscribe, Value} from "firebase/remote-config";

// A switch turned off in an incident reaches a reader who already has the
// page cached within this long.
const MINIMUM_FETCH_INTERVAL_MS = 60_000;
// The page waits for Remote Config before it shows anything, so a blocked or
// slow one falls back quickly instead of leaving a spinner.
const FETCH_TIMEOUT_MS = 8_000;
// The SDK's timeout covers the fetch alone, not the Firebase Installations
// call before it, so each refresh has its own deadline.
const REFRESH_DEADLINE_MS = 10_000;

// The parts of the `firebase/remote-config` module this class calls, so a test
// can stand in for the SDK.
export interface RemoteConfigSdk {
  getRemoteConfig: (app: FirebaseApp) => RemoteConfig;
  fetchAndActivate: (remoteConfig: RemoteConfig) => Promise<boolean>;
  activate: (remoteConfig: RemoteConfig) => Promise<boolean>;
  getValue: (remoteConfig: RemoteConfig, key: string) => Value;
  onConfigUpdate: (remoteConfig: RemoteConfig, observer: ConfigUpdateObserver) => Unsubscribe;
}

interface RemoteConfigHandles {
  sdk: RemoteConfigSdk;
  remoteConfig: RemoteConfig;
}

// Told which parameters the console changed, after the new values are active.
export type RemoteConfigListener = (updatedKeys: ReadonlySet<string>) => void;

// One shared instance, because the SDK keeps a single `settings` object per
// app: two readers each setting their own fetch interval would overwrite one
// another.
export default class RemoteConfigDataSource {
  private readonly loadSdkAsync: () => Promise<RemoteConfigSdk>;
  private readonly listeners = new Set<RemoteConfigListener>();
  private setup: Promise<RemoteConfigHandles> | null = null;
  private fetching: Promise<void> | null = null;
  private sdk: RemoteConfigSdk | null = null;
  private remoteConfig: RemoteConfig | null = null;
  private stopLiveUpdates: Unsubscribe | null = null;

  constructor(loadSdkAsync: () => Promise<RemoteConfigSdk>) {
    this.loadSdkAsync = loadSdkAsync;
  }

  // Sets Remote Config up on the first call, then fetches and activates on
  // every call (callers at the same time share one fetch; the SDK's minimum
  // fetch interval throttles the rest), so a page mounted later sees a value
  // the console changed. Never rejects, and resolves within the deadline even
  // when Remote Config is blocked or slow: a read then gets what an earlier
  // fetch or visit activated, or null. Loading the SDK failing (offline) is
  // tried again by the next call, and so is a fetch that outlived the deadline.
  async refreshAsync(app: FirebaseApp | Promise<FirebaseApp>): Promise<void> {
    const pending = (this.fetching ??= this.fetchOnceAsync(app));
    await this.raceDeadlineAsync(pending);
    // Whoever waited releases the slot, so a fetch that never settles is not
    // shared for the life of the page; not when a later call replaced it.
    if (this.fetching === pending) {
      this.fetching = null;
    }
  }

  async readStringAsync(app: FirebaseApp | Promise<FirebaseApp>, param: string): Promise<string | null> {
    await this.refreshAsync(app);
    return this.getString(param);
  }

  // A parameter's value as Remote Config last served it, or null when none
  // ever came from the server: not loaded yet, the fetch failed with
  // nothing cached, or the parameter doesn't exist yet.
  getString(param: string): string | null {
    if (this.sdk === null || this.remoteConfig === null) {
      return null;
    }
    const value = this.sdk.getValue(this.remoteConfig, param);
    return value.getSource() === "remote" ? value.asString() : null;
  }

  // Calls `listener` whenever the console changes a value, once the new value
  // can be read. The live connection to Remote Config is open only while
  // someone listens. Returns the function that removes the listener.
  addListener(listener: RemoteConfigListener): () => void {
    this.listeners.add(listener);
    this.syncLiveUpdates();
    return () => {
      this.listeners.delete(listener);
      this.syncLiveUpdates();
    };
  }

  private async fetchOnceAsync(app: FirebaseApp | Promise<FirebaseApp>): Promise<void> {
    let ready: RemoteConfigHandles;
    try {
      this.setup ??= this.setUpAsync(app).catch((error: unknown) => {
        this.setup = null;
        throw error;
      });
      ready = await this.setup;
    } catch (error) {
      // The SDK or the app failed to load: `setup` is already cleared so the
      // next call tries again, and this read gets what an earlier fetch activated, or null.
      console.warn("Remote Config could not be set up", error);
      return;
    }
    try {
      await ready.sdk.fetchAndActivate(ready.remoteConfig);
    } catch (error) {
      // Offline or blocked: a value activated earlier still counts.
      console.warn("Remote Config could not be fetched", error);
    }
  }

  private async setUpAsync(app: FirebaseApp | Promise<FirebaseApp>): Promise<RemoteConfigHandles> {
    const [firebaseApp, sdk] = await Promise.all([app, this.loadSdkAsync()]);
    const remoteConfig = sdk.getRemoteConfig(firebaseApp);
    remoteConfig.settings.minimumFetchIntervalMillis = MINIMUM_FETCH_INTERVAL_MS;
    remoteConfig.settings.fetchTimeoutMillis = FETCH_TIMEOUT_MS;
    this.sdk = sdk;
    this.remoteConfig = remoteConfig;
    this.syncLiveUpdates();
    return {sdk, remoteConfig};
  }

  private async raceDeadlineAsync(pending: Promise<void>): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, REFRESH_DEADLINE_MS);
    });
    try {
      await Promise.race([pending, deadline]);
    } finally {
      clearTimeout(timer);
    }
  }

  // Opens the live connection when there is a listener and a loaded SDK to
  // open it with, and closes it when the last listener is gone.
  private syncLiveUpdates(): void {
    if (this.sdk === null || this.remoteConfig === null) {
      return;
    }
    if (this.listeners.size === 0) {
      this.stopLiveUpdates?.();
      this.stopLiveUpdates = null;
      return;
    }
    const sdk = this.sdk;
    const remoteConfig = this.remoteConfig;
    this.stopLiveUpdates ??= sdk.onConfigUpdate(remoteConfig, {
      next: (update) => {
        void this.activateAsync(sdk, remoteConfig, update.getUpdatedKeys());
      },
      error: (error) => {
        // The connection is gone (blocked, or the service is off): values
        // still refresh on the next read.
        console.warn(`Remote Config live updates stopped: ${error.code}`);
      },
      complete: () => undefined,
    });
  }

  private async activateAsync(sdk: RemoteConfigSdk, remoteConfig: RemoteConfig, updatedKeys: ReadonlySet<string>): Promise<void> {
    try {
      await sdk.activate(remoteConfig);
    } catch (error) {
      // The old values stay active; the change reaches the page on its next read.
      console.warn("Remote Config could not activate an update", error);
      return;
    }
    for (const listener of [...this.listeners]) {
      this.notify(listener, updatedKeys);
    }
  }

  private notify(listener: RemoteConfigListener, updatedKeys: ReadonlySet<string>): void {
    try {
      listener(updatedKeys);
    } catch (error) {
      console.error("A Remote Config listener threw", error);
    }
  }
}

// The one shared instance: the SDK's settings, the loaded values and the live
// connection exist once per page.
export const remoteConfigDataSource = new RemoteConfigDataSource(() => import("firebase/remote-config"));
