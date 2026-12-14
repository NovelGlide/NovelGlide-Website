// The region the backend's callables run in, from the Firebase Remote Config
// parameter `api_region` (the app reads the same one), so moving the
// backend to another region needs no deploy of this site.

// The parameter's name in the Remote Config console, shared with the app: it is
// the published name, so renaming it means renaming it in both.
export const API_REGION_PARAM = "api_region";

// What the page calls until Remote Config has served a usable region. When the
// backend moves for good, change it in the deploy that follows.
export const DEFAULT_API_REGION = "us-west1";

// A Google Cloud region name: lowercase words joined by hyphens, then a number
// (`us-west1`, `northamerica-northeast1`). It is the check the backend's deploy
// tooling makes of its own region, so the console cannot name a region the
// backend could not have been deployed to.
const API_REGION_PATTERN = /^[a-z]+(-[a-z]+)+[0-9]+$/;

export class ApiRegionRules {
  // The region to call, from the value Remote Config served (null when none
  // came from the server). A value that is not a region name is a bad publish:
  // it would make the SDK call a host that does not exist for every reader at
  // once, so it counts as no value.
  resolveApiRegion(remoteValue: string | null): string {
    if (remoteValue === null) {
      return DEFAULT_API_REGION;
    }
    if (!API_REGION_PATTERN.test(remoteValue)) {
      console.warn("api_region is not a region name; calling the built-in region");
      return DEFAULT_API_REGION;
    }
    return remoteValue;
  }
}
