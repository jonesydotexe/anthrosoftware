// Local operator-selected path in a protected directory. No Podman dependency.
import {openSync,closeSync,constants,fstatSync,readSync} from 'node:fs'
export function fileReader(path){
  return ()=>{
    const unknown={tenant:'demo',slot:1,state:'unknown',at:0}
    let fd
    try{
      fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
      const s=fstatSync(fd)
      if(!s.isFile()||s.size>512||s.size===0)return unknown
      const buffer=Buffer.alloc(s.size)
      if(readSync(fd,buffer,0,s.size,0)!==s.size)return unknown
      const row=JSON.parse(buffer.toString('utf8'))
      if(!row||Object.keys(row).sort().join(',')!=='at,slot,state,tenant')return unknown
      return row // observer's snapshot policy checks scope, state and age
    }catch{return unknown}
    finally{if(fd!==undefined)closeSync(fd)}
  }
}
