import type {AccountDeletionConfig} from "@/config/account_deletion_config";
import {firebaseClientData} from "@/data/firebase_client_data";
import {remoteConfigDataSource} from "@/data/remote_config_data_source";
import {DELETION_SWITCH_PARAM} from "@/domain/deletion_switch";

export default class DeletionSwitchData {
  // The switch's value as Remote Config last served it, or null when none
  // ever came from the server (see RemoteConfigDataSource.readStringAsync).
  async readSwitchAsync(config: AccountDeletionConfig): Promise<string | null> {
    return remoteConfigDataSource.readStringAsync(firebaseClientData.loadFirebaseApp(config), DELETION_SWITCH_PARAM[config.environment]);
  }

  // Calls `listener` with the switch's activated value after every change the
  // console publishes (any parameter's, so the same value may arrive again).
  // Returns the function that removes the listener.
  addListener(config: AccountDeletionConfig, listener: (value: string | null) => void): () => void {
    return remoteConfigDataSource.addListener(() => {
      listener(remoteConfigDataSource.getString(DELETION_SWITCH_PARAM[config.environment]));
    });
  }
}
