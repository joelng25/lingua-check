/** Session-only field preferences: no prose, selector or URL is persisted. */
export class FieldPauseState {
 private deadlines=new WeakMap<object,number>();
 pause(field:object,now=Date.now(),duration=15*60*1000):void {this.deadlines.set(field,now+duration);}
 isPaused(field:object,now=Date.now()):boolean {return (this.deadlines.get(field)??0)>now;}
 resume(field:object):void {this.deadlines.delete(field);}
}
