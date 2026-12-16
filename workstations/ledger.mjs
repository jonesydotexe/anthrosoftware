// Node 24+. Internal controller only. Amounts are whole pence rounded up.
import { DatabaseSync } from 'node:sqlite'
export const plan=Object.freeze({total:5000,hosting:1081,reserve:919,slots:4,timeout:60000})
const cap=plan.total-plan.hosting-plan.reserve
const check=(ok,reason)=>{if(!ok) throw Error(reason)}
const valid=n=>Number.isSafeInteger(n)&&n>=0
export function ledger(path,clock=Date.now){
  const db=new DatabaseSync(path)
  db.exec(`PRAGMA busy_timeout=5000;
    PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS charges (
      job TEXT PRIMARY KEY NOT NULL, slot INTEGER NOT NULL,
      month TEXT NOT NULL, deadline INTEGER NOT NULL,
      maximum INTEGER NOT NULL, actual INTEGER, uncertain INTEGER DEFAULT 0
    ) STRICT;`)
  function atomic(fn){
    db.exec('BEGIN IMMEDIATE')
    try {
      const now=clock()
      const result=fn(now,new Date(now).toISOString().slice(0,7))
      db.exec('COMMIT')
      return result
    } catch(e){ db.exec('ROLLBACK'); throw e }
  }
  function balance(now,month){
    const {used}=db.prepare('SELECT coalesce(sum(coalesce(actual,maximum)),0) used FROM charges WHERE month=?').get(month)
    const blocked=!!db.prepare('SELECT 1 FROM charges WHERE actual IS NULL AND (uncertain=1 OR deadline<=? OR month<>?) LIMIT 1').get(now,month)
    return {month,used,blocked,available:blocked?0:Math.max(0,cap-used)}
  }
  function reserve(job,slot,maximum){
    check(typeof job==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(job),'invalid job')
    check(valid(slot)&&slot>=1&&slot<=plan.slots,'invalid slot')
    check(valid(maximum)&&maximum>0,'unknown price')
    return atomic((now,month)=>{
      const b=balance(now,month)
      check(!b.blocked && maximum<=b.available,'budget unavailable')
      check(!db.prepare('SELECT 1 FROM charges WHERE slot=? AND actual IS NULL').get(slot),'busy')
      db.prepare('INSERT INTO charges(job,slot,month,deadline,maximum) VALUES(?,?,?,?,?)')
        .run(job,slot,month,now+plan.timeout,maximum)
    })
  }
  function uncertain(job){
    atomic(()=>check(db.prepare('UPDATE charges SET uncertain=1 WHERE job=? AND actual IS NULL').run(job).changes===1,'unknown or closed'))
  }
  function settle(job,actual){
    return atomic((now,month)=>{
      const row=db.prepare('SELECT maximum FROM charges WHERE job=? AND actual IS NULL').get(job)
      check(row,'unknown or closed')
      if(!valid(actual)||actual>row.maximum){
        db.prepare('UPDATE charges SET uncertain=1 WHERE job=?').run(job)
        return false
      }
      db.prepare('UPDATE charges SET actual=?,uncertain=0 WHERE job=?').run(actual,job)
      return true
    })
  }
  async function dispatch(job,slot,maximum,send){
    reserve(job,slot,maximum)
    const controller=new AbortController()
    let timer,result
    try {
      const timeout=new Promise((_,reject)=>{
        timer=setTimeout(()=>{controller.abort();reject(Error('timeout'))},plan.timeout)
      })
      result=await Promise.race([send(controller.signal),timeout])
    } catch(e){uncertain(job);throw e}
    finally{clearTimeout(timer)}
    check(settle(job,result?.actual),'billing uncertain')
    return result.value
  }
  return {reserve,settle,uncertain,dispatch,status:()=>atomic(balance),close:()=>db.close()}
}
