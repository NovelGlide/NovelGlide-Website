import AccountSessionData from "@/data/account_session_data";
import type {DeletionCheck} from "@/domain/account_deletion";
import type {SignInOutcome} from "@/domain/account_session";

// Facade the account page signs in through.
// Failures throw AccountSessionError.
export default class AccountSessionRepository {
  private readonly data: AccountSessionData;

  constructor(data: AccountSessionData) {
    this.data = data;
  }

  // [idToken] comes from Google's sign-in button.
  signInWithGoogle(idToken: string): Promise<SignInOutcome> {
    return this.data.signInWithGoogleAsync(idToken);
  }

  // Readies the next Apple sign-in; resolves false when Apple's script is
  // missing. Needed before every signInWithApple.
  prepareAppleSignIn(): Promise<boolean> {
    return this.data.prepareAppleSignInAsync();
  }

  // Opens Apple's sign-in window itself, so call it straight from the click.
  signInWithApple(): Promise<SignInOutcome> {
    return this.data.signInWithAppleAsync();
  }

  // Renewal, credits and suspension for the confirm step.
  checkDeletion(): Promise<DeletionCheck> {
    return this.data.checkDeletionAsync();
  }

  // Signs in again before a late submit; both resolve to the new sign-in time.
  reauthenticateWithGoogle(idToken: string): Promise<number> {
    return this.data.reauthenticateWithGoogleAsync(idToken);
  }

  // Opens Apple's window itself, so call it straight from the click.
  reauthenticateWithApple(): Promise<number> {
    return this.data.reauthenticateWithAppleAsync();
  }

  // Resolves to the request code; failures throw DeletionSubmitError.
  requestDeletion(): Promise<string | null> {
    return this.data.requestDeletionAsync();
  }

  signOut(): Promise<void> {
    return this.data.signOutAsync();
  }
}

// The one shared instance the app uses.
export const accountSessionRepository = new AccountSessionRepository(new AccountSessionData());
