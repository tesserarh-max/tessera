# Rebuilds proof.json: every Tessera event on Robinhood Chain testnet, read straight from the public RPC.
# Usage: python3 scripts/collect-proof.py   (needs Foundry cast on PATH)
import json,urllib.request,subprocess
R='https://rpc.testnet.chain.robinhood.com'
def rpc(m,p):
    r=urllib.request.Request(R,json.dumps({'jsonrpc':'2.0','id':1,'method':m,'params':p}).encode(),{'content-type':'application/json','user-agent':'tessera-proof/1'})
    j=json.load(urllib.request.urlopen(r,timeout=60));
    if 'error' in j: raise Exception(j['error'])
    return j['result']
HEAD=int(rpc('eth_blockNumber',[]),16);START=HEAD-1500000
def k(s): return subprocess.check_output(['cast','keccak',s]).decode().strip()
def logs(addrs,topic=None):
    out=[];b=START
    while b<=HEAD:
        f={'fromBlock':hex(b),'toBlock':hex(min(b+99999,HEAD)),'address':addrs}
        if topic: f['topics']=[topic]
        out+=rpc('eth_getLogs',[f]);b+=100000
    return out
F=['0x15BF6f8540885c6ED7422129C69d4b960477d266','0xB7F47F1427E8372699b094dC8FD6223F41005475','0xc29822ffC1815FD163B1D3a247e1134fC4814eB1','0x21e06Dfb70ac76B35CBd2f1358f89A09d4651480','0xed0d32bb068988b1c88cd020bd72e2d9dc944a40']
VC=k('VaultCreated(address,address,bytes32,uint8)')
created=logs(F,VC); vaults=['0x'+l['topics'][1][26:] for l in created]
print('vaults',len(vaults))
names={k(s):s.split('(')[0] for s in ['OwnerCommand(uint256,uint8,uint32)','AgentCall(address,address,uint256,bytes4)','Frozen(address,uint8)','Unfrozen()','GuardiansSet(address[],uint8,uint32)','RecoveryProposed(uint32,address,address,bytes32)','RecoveryApproved(uint32,address,uint8)','RecoveryReady(uint32,uint64)','RecoveryCancelled(uint32)','GasTankSet(uint128,uint128)','GasRefunded(address,uint256)','RecoveryExecuted(uint32,address,bytes32)','SubVaultCreated(address,address,uint256)','IdentityRegistered(address,bytes32,uint32,bytes)','IdentityRevoked(address,bytes32)','Received(address,uint256)']}
ops=['Execute','SetLease','RevokeLease','SetTarget','SetRecipient','SetFollowLevel','Unfreeze','RotateRoot','SetGuardians','CancelRecovery','SetGasTank','SetTokenCap']
ev=[{'name':'VaultCreated','tx':l['transactionHash'],'block':int(l['blockNumber'],16),'addr':l['address']} for l in created]
for l in logs(vaults+['0xa8A7092eE4eebDa85bDd05449f33C9e75aE4F117','0x3d0d66f7261263f3f1679ddffba0c0383958ca54']):
    n=names.get(l['topics'][0]);
    if not n: continue
    if n=='OwnerCommand': n='OwnerCommand:'+ops[int(l['data'][2:66],16)]
    ev.append({'name':n,'tx':l['transactionHash'],'block':int(l['blockNumber'],16),'addr':l['address']})
# also sub-vault agent calls
subs=['0x'+l['topics'][2][26:] for l in logs(['0xa8A7092eE4eebDa85bDd05449f33C9e75aE4F117','0x4E0FAf86B92F116A58D270D8b305F603d580Dc03'])]
for l in (logs(subs) if subs else []):
    n=names.get(l['topics'][0])
    if n: ev.append({'name':'Sub'+n,'tx':l['transactionHash'],'block':int(l['blockNumber'],16),'addr':l['address']})
ev.sort(key=lambda e:e['block'])
from collections import Counter;print(Counter(e['name'] for e in ev))
json.dump(ev,open('proof.json','w'))
