import type {CorrectionEngine,EngineResult} from "./types";
import {checkText} from "../shared/checker";
import {resolveApiUrl} from "../shared/constants";
export class RemoteEngine implements CorrectionEngine {
 private url:string;
 constructor(url:string,private level:"default"|"picky"="default") {this.url=resolveApiUrl(url);}
 check(text:string,lang:string):Promise<EngineResult> {return checkText(text,lang,[],[],this.url,this.level);}
}
