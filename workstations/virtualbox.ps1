# PowerShell 7 and VirtualBox 7.2. Creates only a new, powered-off VM.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Iso,
  [string]$Base=(Join-Path $PWD 'cw-lab'),
  [string]$VBox=(Join-Path $env:ProgramFiles 'Oracle\VirtualBox\VBoxManage.exe'),
  [switch]$Apply,
  [switch]$Verify
)
$ErrorActionPreference='Stop'
$name='cw-observer-dev'
$isoPath=(Resolve-Path -LiteralPath $Iso).Path
$root=[IO.Path]::GetFullPath($Base)
$env:VBOX_USER_HOME=Join-Path $root 'profile'
$machines=Join-Path $root 'machines'
$folder=Join-Path $machines $name
$disk=Join-Path $folder 'system.vdi'
if (!(Test-Path -LiteralPath $VBox -PathType Leaf)) { throw 'VirtualBox CLI unavailable' }
if ($Apply -and $Verify) { throw 'Choose apply or verify' }
if ((!$Verify -and (Test-Path -LiteralPath $folder)) -or ([IO.Path]::GetExtension($isoPath) -ne '.iso')) { throw 'Existing VM directory or invalid installer path' }
function Invoke-LabVBox {
  & $VBox @args
  if ($LASTEXITCODE -ne 0) { throw "VirtualBox failed at $($args[0]). Inspect the new VM before retrying." }
}
if ($Verify) {
  if (!(Test-Path -LiteralPath (Join-Path $env:VBOX_USER_HOME 'VirtualBox.xml'))) { throw 'Missing profile' }
  $uuid=$name
} else {
if (!$Apply) { Write-Output "Preview $folder, 3072 MiB RAM, 2 CPU, 32 GiB dynamic VDI, NAT, powered off"; return }
[IO.Directory]::CreateDirectory($env:VBOX_USER_HOME) | Out-Null
$registered=Invoke-LabVBox list vms
if ($registered) { throw 'Expected an empty dedicated VirtualBox profile' }

Write-Output "Plan: $name, 3072 MiB RAM, 2 CPU, 32 GiB dynamic VDI, NAT, no forwarding, powered off"

$created=Invoke-LabVBox createvm --name $name --ostype Debian_64 --basefolder $machines --register
$uuid=[regex]::Match(($created -join ' '),'(?i)UUID:\s+([0-9a-f-]{36})').Groups[1].Value
if (!$uuid) { throw 'Missing new VM identifier. Stopping before configuration.' }
Invoke-LabVBox modifyvm $uuid --memory 3072 --cpus 2 --ioapic on --graphicscontroller vmsvga --vram 16 --nic1 nat --boot1 dvd --boot2 disk --boot3 none --boot4 none
Invoke-LabVBox storagectl $uuid --name SATA --add sata --controller IntelAhci --portcount 2
Invoke-LabVBox createmedium disk --filename $disk --size 32768 --format VDI --variant Standard
Invoke-LabVBox storageattach $uuid --storagectl SATA --port 0 --device 0 --type hdd --medium $disk
Invoke-LabVBox storageattach $uuid --storagectl SATA --port 1 --device 0 --type dvddrive --medium $isoPath
}
$info=(Invoke-LabVBox showvminfo $uuid --machinereadable) -replace '\\\\','\'
if ($info -match '^Forwarding') { throw 'Unexpected port forwarding' }
foreach($expected in @('VMState="poweroff"','memory=3072','cpus=2','nic1="nat"',('"SATA-0-0"="'+$disk+'"'),('"SATA-1-0"="'+$isoPath+'"'))) {
  if ($info -notcontains $expected) { throw "Missing setting: $expected" }
}
Write-Output "Verified $name $uuid powered off with disk and installer."
