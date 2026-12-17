// Generate a non-destructive, partial Debian 13 preseed from the audited host package list.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const source=readFileSync(new URL('./debian.sh',import.meta.url),'utf8')
function build(sh){
  const lists=[...sh.matchAll(/^\s*for pkg in ([^;\r\n]+); do\s*$/gm)]
  assert.equal(lists.length,1,'Review changed package loop')
  const packages=lists[0][1].trim().split(/\s+/)
  assert.ok(packages.every(p=>/^[a-z0-9][a-z0-9+.-]+$/.test(p)))
  assert.equal(new Set(packages).size,packages.length)
  assert.ok(packages.includes('podman')&&packages.includes('uidmap'))
  assert.ok(!packages.some(p=>/^(openssh-server|sudo|task-.*desktop|gdm3|lightdm)$/.test(p)))
  return `# CommonWorks DEV / Debian 13 amd64 / isolated lab
# Credentials and storage decisions deliberately remain interactive.
d-i debian-installer/locale string en_GB.UTF-8
d-i keyboard-configuration/xkb-keymap select gb
d-i netcfg/choose_interface select auto
d-i netcfg/get_hostname string cw-observer-dev
d-i netcfg/hostname string cw-observer-dev
d-i netcfg/get_domain string localdomain
d-i clock-setup/utc boolean true
d-i clock-setup/ntp boolean true
d-i time/zone string Europe/London
d-i passwd/root-login boolean true
d-i passwd/make-user boolean true
d-i passwd/user-fullname string CommonWorks Worker
d-i passwd/username string cwuser
d-i pkgsel/run_tasksel boolean false
d-i pkgsel/include string ${packages.join(' ')}
popularity-contest popularity-contest/participate boolean false
d-i debian-installer/exit/poweroff boolean true
`
}
const body=build(source)
const args=process.argv.slice(2)
if(args.length===1&&args[0]==='--test'){
  assert.equal(body,build(source.replaceAll('\r','').replaceAll('\n','\r\n')))
  assert.doesNotMatch(body,/password|partman|late_command|early_command|grub-installer|auto-install|openssh-server/i)
  const lines=body.split('\n').filter(l=>l&&!l.startsWith('#'))
  const keys=lines.map(l=>l.split(' ')[1])
  assert.equal(keys.length,new Set(keys).size)
  assert.match(body,/passwd\/username string cwuser/)
  assert.match(body,/pkgsel\/run_tasksel boolean false/)
  for(const bad of ['sudo','openssh-server','podman','--flag','bad;command'])
    assert.throws(()=>build(source.replace('for pkg in podman','for pkg in '+bad+' podman')))
  assert.throws(()=>build(''))
  console.log('PASS deterministic output, package validation, no embedded credentials or disk instructions')
}else if(args.length===1&&args[0]==='--write'){
  writeFileSync('preseed.cfg',body,{flag:'wx',mode:0o600})
  console.log(createHash('sha256').update(body).digest('hex')+'  preseed.cfg')
}else if(!args.length)process.stdout.write(body)
else throw Error('Use --test, --write or no arguments')
