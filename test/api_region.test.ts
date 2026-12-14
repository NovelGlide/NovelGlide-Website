import assert from "node:assert/strict";
import {describe, it, mock} from "node:test";
import {
  API_REGION_PARAM,
  ApiRegionRules,
  DEFAULT_API_REGION,
} from "../src/domain/api_region.ts";

const apiRegionRules = new ApiRegionRules();

describe("api region", () => {
  it("reads the same Remote Config parameter as the app", () => {
    assert.equal(API_REGION_PARAM, "api_region");
  });

  it("is us-west1 until Remote Config serves one", () => {
    assert.equal(DEFAULT_API_REGION, "us-west1");
    assert.equal(apiRegionRules.resolveApiRegion(null), DEFAULT_API_REGION);
  });

  it("takes a region name Remote Config served", () => {
    for (const region of ["us-west1", "asia-east1", "europe-west12", "northamerica-northeast1", "me-central2"]) {
      assert.equal(apiRegionRules.resolveApiRegion(region), region);
    }
  });

  it("calls the built-in region for a value that is not a region name, and says so without echoing it", () => {
    const warn = mock.method(console, "warn", () => undefined);
    try {
      const bad = ["", " us-west1", "US-WEST1", "us-west", "uswest1", "us west1", "us-west1/x", "-us-west1", "us-west1-", "../us-west1", "us-west1\nx"];
      for (const value of bad) {
        assert.equal(apiRegionRules.resolveApiRegion(value), DEFAULT_API_REGION, JSON.stringify(value));
      }
      assert.equal(warn.mock.callCount(), bad.length);
      for (const call of warn.mock.calls) {
        assert.equal(call.arguments.length, 1);
        assert.match(String(call.arguments[0]), /api_region/);
        assert.doesNotMatch(String(call.arguments[0]), /us-west1\//);
      }
    } finally {
      warn.mock.restore();
    }
  });

  it("says nothing when no value came from the server", () => {
    const warn = mock.method(console, "warn", () => undefined);
    try {
      apiRegionRules.resolveApiRegion(null);
      assert.equal(warn.mock.callCount(), 0);
    } finally {
      warn.mock.restore();
    }
  });
});
