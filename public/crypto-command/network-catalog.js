// Display registry only. Presence here never grants a live-data or network-health claim.
export const NETWORK_CATALOG=Object.freeze([
 {code:'BTC',name:'Bitcoin',family:'UTXO',color:'#f2bd68'},
 {code:'ETH',name:'Ethereum',family:'EVM',color:'#91b3ff'},
 {code:'SOL',name:'Solana',family:'SVM',color:'#48e0c1'},
 {code:'BNB',name:'BNB Chain',family:'EVM',color:'#efc854'},
 {code:'POL',name:'Polygon PoS',family:'EVM',color:'#b58aff'},
 {code:'ARB',name:'Arbitrum One',family:'Ethereum L2',color:'#76bafa'},
 {code:'OP',name:'Optimism',family:'Ethereum L2',color:'#f8889a'},
 {code:'BASE',name:'Base',family:'Ethereum L2',color:'#65a5ff'},
 {code:'AVAX',name:'Avalanche C-Chain',family:'EVM',color:'#ed8b9c'},
 {code:'SONIC',name:'Sonic',family:'EVM',color:'#b2c9ee'},
 {code:'NEAR',name:'NEAR',family:'NEAR',color:'#8ce4bd'},
 {code:'APT',name:'Aptos',family:'Move',color:'#94e0d2'},
 {code:'SUI',name:'Sui',family:'Move',color:'#8bcaf5'},
 {code:'ATOM',name:'Cosmos Hub',family:'Cosmos',color:'#b7aaf0'},
 {code:'DOT',name:'Polkadot',family:'Substrate',color:'#ef92c7'},
 {code:'ADA',name:'Cardano',family:'eUTXO',color:'#77b6f6'},
 {code:'TRX',name:'TRON',family:'TVM',color:'#ec9497'},
 {code:'LTC',name:'Litecoin',family:'UTXO',color:'#b4c7e2'},
 {code:'DOGE',name:'Dogecoin',family:'UTXO',color:'#deca83'},
 {code:'XRP',name:'XRP Ledger',family:'XRPL',color:'#a3cedb'}
].map(Object.freeze));
export function catalogCoverage(catalog,configured,observations){return {total:catalog.length,configured:catalog.filter(n=>Object.hasOwn(configured,n.code)).length,observed:catalog.filter(n=>Object.hasOwn(configured,n.code)&&['OBSERVED','PARTIAL'].includes(observations[n.code]?.status)).length};}
export function atlasPosition(index,count){const a=-Math.PI/2+index/count*Math.PI*2;return{x:360+Math.cos(a)*305,y:300+Math.sin(a)*252};}
