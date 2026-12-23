import type {Settings} from "../shared/types";
import type {CorrectionEngine} from "./types";
import {WorkerEngine} from "./worker-client";
import {RemoteEngine} from "./remote";
const local=new WorkerEngine();
export function selectEngine(settings:Settings):CorrectionEngine {
 return settings.remoteEnabled ? new RemoteEngine(settings.apiUrl,settings.checkLevel) : local;
}
