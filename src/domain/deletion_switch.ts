// Whether the account pages (login and deletion) take requests, from a Firebase Remote Config switch
// instead of the site's own build, so it can be turned on, or off in an
// incident, without a deploy.

import {ApiEnvironment} from "./api_environment.ts";

// One switch per environment: a preview (staging) can be opened for testing while
// production stays closed.
export const DELETION_SWITCH_PARAM: Record<ApiEnvironment, string> = {
  [ApiEnvironment.Production]: "web_account_deletion_open",
  [ApiEnvironment.Staging]: "web_account_deletion_open_staging",
};

export class DeletionSwitchRules {
  // A Remote Config value, or null when none came from the server. Only the
  // exact string "true" opens the page. Anything else is closed, including a
  // switch that can't be read (Remote Config blocked, offline, the parameter
  // not created yet, no answer in time): a failed read counts as not open.
  isDeletionOpen(remoteValue: string | null): boolean {
    return remoteValue === "true";
  }
}
