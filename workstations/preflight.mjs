// Node 24. Offline checks only. Never starts or modifies the guest.
import {createHash} from 'node:crypto'
import {createReadStream,readFileSync,existsSync} from 'node:fs'
import {basename,resolve,join} from 'node:path'
import {freemem} from 'node:os'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

// Debian CD signing fingerprints, https://www.debian.org/CD/verify
const signers=new Set([
  '10460DAD76165AD81FBC0CE9988021A964E6EA7D',
  'DF9B9C49EAA9298432589D76DA87E80D6294BE9B',
  'F41D30342F3546695F65C66942468F4009EA8AC3'
])
function trusted(status){
  const valid=status.split(/\r?\n/).filter(line=>line.startsWith('[GNUPG:] VALIDSIG '))
  return valid.length===1 && signers.has(valid[0].split(' ')[2])
}
function matches(text,name,digest){
  const rows=text.split(/\r?\n/).filter(line=>/^[0-9a-fA-F]{64} [ *]/.test(line)&&line.slice(66)===name)
  return rows.length===1 && rows[0].slice(0,64).toLowerCase()===digest
}
const enough=(available,guest)=>available>=guest+1024
const args=process.argv.slice(2)
if(args.length===1 && args[0]==='--test'){
  const name='debian-test.iso',sum='a'.repeat(64),line=sum+'  '+name
  assert.ok(matches(line,name,sum))
  assert.ok(matches(sum+' *'+name+'\r\n',name,sum))
  assert.ok(!matches(line,name,'b'.repeat(64)))
  assert.ok(!matches(line,name+'.old',sum))
  assert.ok(!matches(line+'\n'+line,name,sum))
  const good='[GNUPG:] VALIDSIG '+[...signers][0]+' 2026-12-17'
  assert.ok(trusted(good))
  assert.ok(!trusted(''))
  assert.ok(!trusted('[GNUPG:] VALIDSIG '+sum))
  assert.ok(!trusted(good+'\n'+good))
  assert.ok(!enough(4095,3072)&&enough(4096,3072))
  console.log('PASS synthetic signer, exact filename, hash, duplicates and memory boundary')
}else{
  if(args.length!==2)throw Error('Usage: node preflight.mjs LAB_ROOT PROOF_DIRECTORY')
  const [root,proof]=args.map(x=>resolve(x))
  const profile=join(root,'profile')
  if(!existsSync(join(profile,'VirtualBox.xml')))throw Error('Lab profile missing')
  const vb=join(process.env.ProgramFiles,'Oracle','VirtualBox','VBoxManage.exe')
  const info=execFileSync(vb,['showvminfo','cw-observer-dev','--machinereadable'],{
    env:{...process.env,VBOX_USER_HOME:profile},encoding:'utf8',timeout:60000})
  const iso=info.match(/^"SATA-1-0"="([^"]+\.iso)"\r?$/mi)?.[1].replaceAll('\\\\','\\')
  const guest=Number(info.match(/^memory=(\d+)/m)?.[1])
  if(!iso||guest!==3072||!/^VMState="poweroff"\r?$/m.test(info))throw Error('Unexpected VM state, memory or media')
  const hash=createHash('sha256')
  for await(const chunk of createReadStream(iso))hash.update(chunk)
  const digest=hash.digest('hex')
  console.log(basename(iso),digest)
  const sums=join(proof,'SHA256SUMS'),sig=sums+'.sign',ring=join(proof,'debian-role-keys.pgp')
  const missing=[sums,sig,ring].filter(f=>!existsSync(f))
  let ok=false
  if(missing.length)console.error('Missing:',missing.map(f=>basename(f)).join(', '))
  else try{
    const input=readFileSync(sums)
    const status=execFileSync('gpgv.exe',['--status-fd','1','--keyring',ring,sig,'-'],{input,encoding:'utf8',timeout:30000})
    ok=trusted(status)&&matches(input.toString('utf8'),basename(iso),digest)
  }catch(e){console.error('gpgv unavailable or verification failed:',e.code??e.status)}
  const available=Math.floor(freemem()/1048576)
  console.log('Authenticated ISO:',ok,'Available MiB:',available,'Local threshold MiB:',guest+1024)
  if(!ok||!enough(available,guest)){console.error('HOLD');process.exitCode=1}
  else console.log('Preflight passed. VM remains powered off.')
}
