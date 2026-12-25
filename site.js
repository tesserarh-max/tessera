// The public Base RPC rate-limits bursts (429); retry chain reads with a short backoff.
{const f0=window.fetch.bind(window);window.fetch=async(u,o)=>{const url=String(u&&u.url||u);if(!/mainnet\.base\.org|base-rpc\.publicnode\.com/.test(url))return f0(u,o);let e;for(let i=0;i<5;i++){try{const r=await f0(u,o);if(r.status!==429||i===4)return r;e=new Error('rate limited')}catch(x){e=x}await new Promise(r=>setTimeout(r,400*(i+1)+Math.random()*300))}throw e}}
// Shared: nav, footer, Base RPC, wallet connect
// Set factory after deploying contracts/ (see contracts/README.md). null keeps the Deploy button off.
window.RH={chainId:8453,hex:'0x2105',rpc:'https://base-rpc.publicnode.com',walletRpc:'https://mainnet.base.org',explorer:'https://basescan.org',factory:null};
// Base mainnet deployment (contracts/deployments.json). RH.app holds the contract addresses.
RH.mainnet={chainId:RH.chainId,hex:RH.hex,rpc:RH.rpc,explorer:RH.explorer,name:'Base',factory:'0x8c1c6f8D0630A11E25dc1aD08330a1C203BF5ecA',sentinel:'0x5161094534D0fb14d726B4cDb00A261164635abb',registry:'0x3d0d66F7261263f3F1679DdfFba0C0383958CA54',subVaultFactory:'0x89425Ac38383D18d6E64CcB98877C835DBaFFD93',quantumCheck:'0x75D3ad7C93f84a07E13Ae64df5197f7E99e23538',deployBlock:75022284,oldFactories:[]};
// One network: Base. RH.testnet points at the same deployment so older pages keep working.
RH.testnet=RH.mainnet;RH.net='mainnet';
RH.app=RH.mainnet;RH.app.chainLabel=RH.app.name+' (chain '+RH.app.chainId+')';
RH.setNet=n=>{try{localStorage.setItem('tessera-net',n)}catch{};location.reload()};
{
const pages=[['index.html','Home'],['scanner.html','Scanner'],['identity.html','Identity'],['vault.html','Vault app'],['agent.html','AI Agent'],['try.html','Try it'],['monitor.html','Monitor'],['explorer.html','Explorer'],['chain.html','Chain'],['docs.html','Docs']];
const here=location.pathname.split('/').pop()||'index.html';
const nav=document.createElement('nav');
nav.innerHTML=`<div class="wrap"><a class="logo" href="index.html"><svg viewBox="0 0 30 30"><rect x="1" y="1" width="8" height="8" fill="#d9774b"/><rect x="11" y="1" width="8" height="8" fill="#e2b25a"/><rect x="21" y="1" width="8" height="8" fill="#3a332c"/><rect x="1" y="11" width="8" height="8" fill="#3a332c"/><rect x="11" y="11" width="8" height="8" fill="#2fae86"/><rect x="21" y="11" width="8" height="8" fill="#d9774b"/><rect x="1" y="21" width="8" height="8" fill="#e2b25a"/><rect x="11" y="21" width="8" height="8" fill="#3a332c"/><rect x="21" y="21" width="8" height="8" fill="#e2b25a"/></svg>Tessera</a><div class="links">${pages.slice(1).map(([h,n])=>`<a href="${h}" class="${h===here?'on':''}">${n}</a>`).join('')}</div><span class="netsel" style="display:inline-flex;align-items:center;padding:0 10px">Base</span><button class="btn sm" id="wbtn">Connect wallet</button></div>`;
const old=document.querySelector('nav');old?old.replaceWith(nav):document.body.prepend(nav);
if(!document.querySelector('footer')){const f=document.createElement('footer');f.innerHTML=`<div class="wrap"><div class="grid g4"><div><a class="logo" href="index.html">Tessera</a><p>Post-quantum security, built on Base.</p></div><div><h5>Products</h5>${pages.slice(1,6).map(([h,n])=>`<a href="${h}">${n}</a>`).join('')}</div><div><h5>Learn</h5><a href="about.html">About &amp; roadmap</a><a href="manage.html">Manage a vault</a><a href="docs.html">Docs</a><a href="docs.html#threat-model">Threat model</a><a href="docs.html#limits">Good to know</a><a href="proof.html">Verify it yourself</a><a href="report.html">Test report</a><a href="security.html">Security</a><a href="brand.html">Brand &amp; press kit</a><a href="legal.html#terms">Terms</a><a href="legal.html#privacy">Privacy</a><a href="legal.html#disclaimer">Notice</a></div><div><h5>Community</h5><a href="https://x.com/tesseravault" target="_blank" rel="noopener">X · @tesseravault</a><a href="https://github.com/tesserarh-max/tessera" target="_blank" rel="noopener" aria-label="GitHub" title="GitHub" style="display:inline-flex;margin-top:6px"><svg width="22" height="22" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg></a><h5 style="margin-top:18px">Network</h5><a href="${RH.explorer}">BaseScan explorer</a><span>Reading chain ${RH.chainId}</span></div></div><p style="margin-top:40px">© 2026 Tessera · Built on Base · Open source, MIT</p></div>`;document.body.append(f)}
}
RH.call=async(method,params=[])=>{const r=await fetch(RH.rpc,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});const j=await r.json();if(j.error)throw new Error(j.error.message);return j.result};
// Event logs in windows of 49,000 blocks (the public RPC's limit), from the deploy block to now, newest first, at most 40 windows.
RH.logs=async(filter,from)=>{const head=parseInt(await RH.call('eth_blockNumber'),16);const lo=Math.max(from||0,RH.app.deployBlock||0);const W=49000,out=[];
 for(let hi=head,n=0;hi>=lo&&n<40;hi-=W,n++){const f=Math.max(lo,hi-W+1);out.unshift(...await RH.call('eth_getLogs',[{...filter,fromBlock:'0x'+f.toString(16),toBlock:'0x'+hi.toString(16)}]))}return out};
RH.short=a=>a?a.slice(0,6)+'…'+a.slice(-4):'';
RH.eth=h=>(Number(BigInt(h))/1e18).toLocaleString('en',{maximumFractionDigits:6});
RH.esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
RH.hex=u=>[...u].map(b=>b.toString(16).padStart(2,'0')).join('');
RH.account=null;
// Wallets announce themselves with EIP-6963; window.ethereum is the fallback.
RH.wallets=[];window.addEventListener('eip6963:announceProvider',e=>{const d=e.detail;if(d&&d.provider&&!RH.wallets.some(w=>w.info.uuid===d.info.uuid))RH.wallets.push(d)});window.dispatchEvent(new Event('eip6963:requestProvider'));
RH.chosen=null;RH.provider=()=>RH.chosen||window.ethereum||null;
function walletModal(){return new Promise(res=>{const m=document.createElement('div');m.className='wmodal';
 const close=v=>{m.remove();res(v)};
 const list=RH.wallets.length?RH.wallets.map((w,i)=>`<button class="opt" data-w="${i}" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left">${/^data:image\/(png|svg\+xml|webp|jpeg);/.test(w.info.icon||'')?`<img src="${w.info.icon}" alt="" width="28" height="28">`:''}<b>${RH.esc(w.info.name)}</b></button>`).join(''):'';
 const dapp=location.href.replace(/^https?:\/\//,'');
 m.innerHTML=`<div class="card" role="dialog" aria-modal="true" aria-label="Connect a wallet"><h3>Connect a wallet</h3>${list?`<p class="muted">Choose a wallet. Your keys stay in it; Tessera only asks it to sign.</p>${list}`:`<p class="muted">No browser wallet found on this device.</p>
 <p><b>On a computer:</b> install one, then reload this page.</p><div class="cta"><a class="btn ghost sm" href="https://metamask.io/download/" target="_blank" rel="noopener">MetaMask</a><a class="btn ghost sm" href="https://rabby.io/" target="_blank" rel="noopener">Rabby</a><a class="btn ghost sm" href="https://www.coinbase.com/wallet/downloads" target="_blank" rel="noopener">Coinbase Wallet</a></div>
 <p style="margin-top:14px"><b>On a phone:</b> open this page inside your wallet app's browser.</p><div class="cta"><a class="btn sm" href="https://metamask.app.link/dapp/${dapp}">Open in MetaMask</a><a class="btn ghost sm" href="https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(location.href)}">Open in Coinbase Wallet</a></div>`}
 <div class="cta" style="margin-top:14px"><button class="btn ghost sm" data-x>Cancel</button></div></div>`;
 m.onclick=e=>{if(e.target===m||e.target.closest('[data-x]'))close(null);const b=e.target.closest('[data-w]');if(b)close(RH.wallets[+b.dataset.w].provider)};
 document.addEventListener('keydown',function k(e){if(e.key==='Escape'){document.removeEventListener('keydown',k);if(m.isConnected)close(null)}});
 document.body.append(m);m.querySelector('button,a')?.focus()})}
RH.connect=async(net=RH)=>{let e=RH.chosen;
 if(!e){if(RH.wallets.length>1||(!RH.wallets.length&&!window.ethereum)){e=await walletModal();if(!e)return null}else e=RH.wallets[0]?.provider||window.ethereum;RH.chosen=e}
 const [a]=await e.request({method:'eth_requestAccounts'});
 try{await e.request({method:'wallet_switchEthereumChain',params:[{chainId:net.hex}]})}catch(err){if(err.code===4902)await e.request({method:'wallet_addEthereumChain',params:[{chainId:net.hex,chainName:net.name||'Base',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:[net.walletRpc||RH.walletRpc||net.rpc],blockExplorerUrls:net.explorer?[net.explorer]:null}]});else throw err}
 RH.account=a;document.getElementById('wbtn').textContent=RH.short(a);document.dispatchEvent(new CustomEvent('wallet',{detail:a}));return a};
function alertBox(msg){let d=document.getElementById('toast');if(!d){d=document.createElement('div');d.id='toast';d.style.cssText='position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#14132b;color:#fff;padding:12px 18px;border-radius:12px;z-index:99;font-size:14px;max-width:90vw';document.body.append(d)}d.textContent=msg;d.style.display='block';clearTimeout(d.t);d.t=setTimeout(()=>d.style.display='none',5000)}
RH.toast=alertBox;
document.getElementById('wbtn').onclick=()=>RH.connect().catch(e=>alertBox(e.message));
document.querySelectorAll('.netlabel').forEach(e=>e.textContent=RH.app.chainLabel);
