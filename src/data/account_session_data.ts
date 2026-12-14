import type {AuthCredential, User} from "firebase/auth";
import {AccountDeletionConfigReader} from "@/config/account_deletion_config";
import {type FirebaseClient, firebaseClientData} from "@/data/firebase_client_data";
import {appleSignInData} from "@/data/apple_sign_in_data";
import {
  type DeletionCheck,
  AccountDeletionRules,
} from "@/domain/account_deletion";
import {DeletionSubmitError} from "@/domain/deletion_submit_error";
import {
  type AccountSession,
  AccountSessionFailureCode,
  AccountStatus,
  ApiReason,
  type SignInOutcome,
  SignInProvider,
  AccountSessionRules,
} from "@/domain/account_session";
import {AccountSessionError} from "@/domain/account_session_error";



const accountDeletionConfigReader = new AccountDeletionConfigReader();

const accountSessionRules = new AccountSessionRules();

const accountDeletionRules = new AccountDeletionRules();

export default class AccountSessionData {
  private async clientAsync(): Promise<{client: FirebaseClient}> {
    const config = accountDeletionConfigReader.readAccountDeletionConfig();
    if (config === null) {
      throw new AccountSessionError(AccountSessionFailureCode.Unavailable);
    }
    try {
      return {client: await firebaseClientData.loadFirebaseClient(config)};
    } catch (error) {
      if (error instanceof AccountSessionError) {
        throw error;
      }
      // The SDK chunk did not download.
      throw new AccountSessionError(AccountSessionFailureCode.Network);
    }
  }

  async signInWithGoogleAsync(idToken: string): Promise<SignInOutcome> {
    const {client} = await this.clientAsync();
    return this.signInAsync(client, SignInProvider.Google, {googleIdToken: idToken}, () =>
      client.authModule.GoogleAuthProvider.credential(idToken));
  }

  async prepareAppleSignInAsync(): Promise<boolean> {
    const config = accountDeletionConfigReader.readAccountDeletionConfig();
    return config !== null && appleSignInData.prepareAppleSignInAsync(config.appleServicesId);
  }

  async signInWithAppleAsync(): Promise<SignInOutcome> {
    // Apple's window opens before anything is awaited, while the click still
    // counts; Firebase downloads afterwards.
    const {idToken, rawNonce} = await appleSignInData.requestAppleIdentityAsync();
    const {client} = await this.clientAsync();
    return this.signInAsync(client, SignInProvider.Apple, {appleIdentityToken: idToken}, () =>
      new client.authModule.OAuthProvider("apple.com").credential({idToken, rawNonce}));
  }

  // What the confirm step needs: renewal, credits and suspension, read in
  // parallel. An entitlement the backend cannot confirm (E903) is
  // "subscriptionUnknown"; any other failure throws AccountSessionError.
  async checkDeletionAsync(): Promise<DeletionCheck> {
    const {client} = await this.clientAsync();
    const [entitlementResult, balanceResult, accountResult] = await Promise.allSettled([
      client.call("getEntitlement", {}),
      client.call("getNarrationBalance", {}),
      client.call("getAccount", {}),
    ]);
    if (entitlementResult.status === "rejected") {
      return this.entitlementFailure(entitlementResult.reason);
    }
    const entitlement = accountDeletionRules.parseEntitlementReply(entitlementResult.value);
    if (entitlement === null) {
      return {kind: "subscriptionUnknown"};
    }
    // The suspension decides a warning the product requires, so an unreadable
    // account fails the check rather than leaving the warning out.
    if (accountResult.status === "rejected") {
      throw this.asSessionError(accountResult.reason);
    }
    const suspension = accountDeletionRules.parseSuspension(accountResult.value);
    if (suspension === undefined) {
      throw new AccountSessionError(AccountSessionFailureCode.Unavailable);
    }
    const hasCredits = balanceResult.status === "fulfilled" ? accountDeletionRules.parseHasCredits(balanceResult.value) : null;
    return accountDeletionRules.decideDeletionCheck(entitlement, hasCredits, suspension);
  }

  // An entitlement call that failed: the backend saying it cannot confirm
  // (E903) is "subscriptionUnknown", any other failure throws.
  private entitlementFailure(reason: unknown): DeletionCheck {
    if (reason instanceof AccountSessionError && this.callableReason(reason) === ApiReason.StatusUnavailable) {
      return {kind: "subscriptionUnknown"};
    }
    throw this.asSessionError(reason);
  }

  private asSessionError(reason: unknown): AccountSessionError {
    return reason instanceof AccountSessionError ? reason : new AccountSessionError(AccountSessionFailureCode.Unavailable);
  }

  // Signs in again with Google, for a submit more than five minutes after
  // sign-in. [idToken] comes from Google's button. A Google not linked to the
  // account fails with "wrongAccount".
  async reauthenticateWithGoogleAsync(idToken: string): Promise<number> {
    const {client} = await this.clientAsync();
    return this.reauthenticateAsync(client, client.authModule.GoogleAuthProvider.credential(idToken));
  }

  // Opens Apple's window itself, so call it straight from the click.
  async reauthenticateWithAppleAsync(): Promise<number> {
    const {idToken, rawNonce} = await appleSignInData.requestAppleIdentityAsync();
    const {client} = await this.clientAsync();
    return this.reauthenticateAsync(
      client,
      new client.authModule.OAuthProvider("apple.com").credential({idToken, rawNonce}),
    );
  }

  // Submits the deletion. Resolves to the request code (null for a request an
  // older build marked); failures throw DeletionSubmitError.
  async requestDeletionAsync(): Promise<string | null> {
    const {client} = await this.clientAsync();
    let data: unknown;
    try {
      data = await client.call("requestAccountDeletion", {});
    } catch (error) {
      if (error instanceof AccountSessionError) {
        throw new DeletionSubmitError(
          error.callable === null
            ? {kind: error.code === AccountSessionFailureCode.Network ? "timeout" : "failed"}
            : accountDeletionRules.classifyDeletionError(error.callable.code, error.callable.details),
        );
      }
      throw new DeletionSubmitError({kind: "failed"});
    }
    const reply = accountDeletionRules.parseDeletionReply(data);
    if (reply === null) {
      throw new DeletionSubmitError({kind: "failed"});
    }
    return reply.requestCode;
  }

  // Resolves to the new sign-in time.
  private async reauthenticateAsync(client: FirebaseClient, credential: AuthCredential): Promise<number> {
    const user = client.auth.currentUser;
    if (user === null) {
      throw new AccountSessionError(AccountSessionFailureCode.SignInFailed);
    }
    try {
      await client.authModule.reauthenticateWithCredential(user, credential);
    } catch (error) {
      const code = (error as {code?: unknown} | null)?.code;
      throw new AccountSessionError(typeof code === "string" ? accountSessionRules.classifyAuthError(code) : AccountSessionFailureCode.Unavailable);
    }
    return Date.now();
  }

  async signOutAsync(): Promise<void> {
    const {client} = await this.clientAsync();
    await client.authModule.signOut(client.auth);
  }

  // The app's order: ask the backend about the identity first, and sign in to
  // Firebase only for an active account. Signing in for "none" would create an
  // empty Firebase user; for "deleting" it would open a session the product
  // says must not exist.
  private async signInAsync(
    client: FirebaseClient,
    provider: SignInProvider,
    statusRequest: Record<string, string>,
    credential: () => AuthCredential,
  ): Promise<SignInOutcome> {
    const reply = accountSessionRules.parseAccountStatusReply(await client.call("checkAccountStatus", statusRequest));
    if (reply === null) {
      throw new AccountSessionError(AccountSessionFailureCode.Unavailable);
    }
    switch (reply.status) {
      case AccountStatus.None:
        return {kind: "noAccount", provider};
      case AccountStatus.Deleting:
        return {kind: "deleting"};
      case AccountStatus.Suspended:
        return {kind: "suspended", endsAt: reply.endsAt};
      case AccountStatus.Active:
        break;
    }

    let user: User;
    try {
      user = (await client.authModule.signInWithCredential(client.auth, credential())).user;
    } catch (error) {
      throw this.authFailureOf(error);
    }
    return {kind: "signedIn", session: this.toSession(user, provider)};
  }

  // A failed `signInWithCredential`, by its FirebaseError code.
  private authFailureOf(error: unknown): AccountSessionError {
    const code = (error as {code?: unknown} | null)?.code;
    return new AccountSessionError(typeof code === "string" ? accountSessionRules.classifyAuthError(code) : AccountSessionFailureCode.Unavailable);
  }

  private toSession(user: User, provider: SignInProvider): AccountSession {
    const google = user.providerData.find((info) => info.providerId === "google.com");
    const linkedProviders: SignInProvider[] = [];
    if (google !== undefined) {
      linkedProviders.push(SignInProvider.Google);
    }
    if (user.providerData.some((info) => info.providerId === "apple.com")) {
      linkedProviders.push(SignInProvider.Apple);
    }
    return {
      provider,
      email: user.email ?? google?.email ?? null,
      linkedProviders: linkedProviders.length > 0 ? linkedProviders : [provider],
      signedInAt: Date.now(),
    };
  }

  // A failed call's backend reason, when it has one.
  private callableReason(error: AccountSessionError): unknown {
    const details = error.callable?.details;
    return typeof details === "object" && details !== null ? (details as {reason?: unknown}).reason : undefined;
  }
}

