import assert from "node:assert/strict";
import {describe, it} from "node:test";
import {ApiEnvironment} from "../src/domain/api_environment.ts";
import {
  DELETION_SWITCH_PARAM,
  DeletionSwitchRules,
} from "../src/domain/deletion_switch.ts";

const deletionSwitchRules = new DeletionSwitchRules();

describe("isDeletionOpen", () => {
  it("follows the switch when it was read", () => {
    assert.equal(deletionSwitchRules.isDeletionOpen("true"), true);
    assert.equal(deletionSwitchRules.isDeletionOpen("false"), false);
  });

  it("stays closed when the switch can't be read", () => {
    assert.equal(deletionSwitchRules.isDeletionOpen(null), false);
    assert.equal(deletionSwitchRules.isDeletionOpen(""), false);
    assert.equal(deletionSwitchRules.isDeletionOpen("TRUE"), false);
    assert.equal(deletionSwitchRules.isDeletionOpen("1"), false);
  });
});

describe("DELETION_SWITCH_PARAM", () => {
  it("has one switch per environment", () => {
    assert.equal(DELETION_SWITCH_PARAM[ApiEnvironment.Production], "web_account_deletion_open");
    assert.equal(DELETION_SWITCH_PARAM[ApiEnvironment.Staging], "web_account_deletion_open_staging");
  });
});
