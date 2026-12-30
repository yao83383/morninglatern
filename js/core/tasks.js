// 基于 generator 的协程调度器。
// yield 数字 = 等待 N 帧；yield 函数 = 等到返回 true；yield {done,result} 对象 = 等到 done，返回 result；yield 空 = 等 1 帧。
class Tasks {
  constructor() {
    this.list = [];
    this.onError = null;
  }
  spawn(gen, onDone) {
    const t = { gen, wait: null, val: undefined, done: false, onDone };
    this.list.push(t);
    this._step(t);
    return t;
  }
  clear() {
    this.list.forEach((t) => (t.done = true));
    this.list = [];
  }
  update() {
    const cur = this.list.slice();
    for (const t of cur) {
      if (t.done) continue;
      if (!this._ready(t)) continue;
      this._step(t);
    }
    this.list = this.list.filter((t) => !t.done);
  }
  _ready(t) {
    const w = t.wait;
    if (w == null) return true;
    if (typeof w === 'number') {
      t.wait--;
      return t.wait <= 0;
    }
    if (typeof w === 'function') return !!w();
    if (typeof w === 'object') {
      if (w.done) {
        t.val = w.result;
        return true;
      }
      return false;
    }
    return true;
  }
  _step(t) {
    for (let guard = 0; guard < 1000; guard++) {
      let r;
      try {
        r = t.gen.next(t.val);
      } catch (e) {
        t.done = true;
        console.error('[task error]', e);
        if (this.onError) this.onError(e);
        if (t.onDone) t.onDone(e);
        return;
      }
      t.val = undefined;
      if (r.done) {
        t.done = true;
        if (t.onDone) t.onDone();
        return;
      }
      const w = r.value;
      if (w && typeof w === 'object' && w.done) {
        t.val = w.result;
        continue;
      }
      t.wait = w == null ? 1 : w;
      if (typeof t.wait === 'number' && t.wait < 1) t.wait = 1;
      return;
    }
  }
}

module.exports = Tasks;
