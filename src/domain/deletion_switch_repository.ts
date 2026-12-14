import type {AccountDeletionConfig} from "@/config/account_deletion_config";
import DeletionSwitchData from "@/data/deletion_switch_data";
import {DeletionSwitchRules} from "@/domain/deletion_switch";

const deletionSwitchRules = new DeletionSwitchRules();

// Facade for the request page's Remote Config switch. Never throws:
// an unreadable switch resolves to the fallback in deletion_switch.ts.
export default class DeletionSwitchRepository {
  private readonly data: DeletionSwitchData;

  constructor(data: DeletionSwitchData) {
    this.data = data;
  }

  async isOpenAsync(config: AccountDeletionConfig): Promise<boolean> {
    return deletionSwitchRules.isDeletionOpen(await this.data.readSwitchAsync(config));
  }

  // Calls `listener` with the switch's meaning after each console change; the
  // same answer may arrive more than once. Returns the function that removes it.
  addListener(config: AccountDeletionConfig, listener: (isOpen: boolean) => void): () => void {
    return this.data.addListener(config, (value) => {
      listener(deletionSwitchRules.isDeletionOpen(value));
    });
  }
}

// The one shared instance the app uses.
export const deletionSwitchRepository = new DeletionSwitchRepository(new DeletionSwitchData());
