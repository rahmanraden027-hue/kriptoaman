// Fixed read-only staging sources. No credentials, wallet methods or arbitrary URLs.
const hex=/^0x[0-9a-f]{64}$/i,btc=/^[0-9a-f]{64}$/i;
const provider=(source,url)=>Object.freeze({source,url});
const evm=(name,color,chainId,explorer,primary,backup)=>Object.freeze({name,color,chainId,explorer,unit:'Blok',hash:hex,tx:hex,evm:true,providers:Object.freeze([primary,...(backup?[backup]:[])])});
export const CHAIN_SOURCES=Object.freeze({
 BTC:Object.freeze({name:'Bitcoin',color:'#f2bd68',unit:'Blok',hash:btc,tx:btc,providers:Object.freeze([provider('Mempool.space Bitcoin','https://mempool.space/api'),provider('Blockstream Bitcoin','https://blockstream.info/api')])}),
 ETH:evm('Ethereum','#91b3ff',1,'https://etherscan.io',provider('PublicNode Ethereum','https://ethereum-rpc.publicnode.com'),provider('PublicNode Ethereum alternate','https://ethereum.publicnode.com')),
 SOL:Object.freeze({name:'Solana',color:'#48e0c1',unit:'Slot finalized',hash:/^[1-9A-HJ-NP-Za-km-z]{32,44}$/,tx:/^[1-9A-HJ-NP-Za-km-z]{64,88}$/,providers:Object.freeze([provider('PublicNode Solana','https://solana-rpc.publicnode.com')])}),
 BNB:evm('BNB Chain','#efc854',56,'https://bscscan.com',provider('PublicNode BNB','https://bsc-rpc.publicnode.com'),provider('BNB Chain RPC','https://bsc-dataseed.bnbchain.org')),
 POL:evm('Polygon PoS','#b58aff',137,'https://polygonscan.com',provider('PublicNode Polygon','https://polygon-bor-rpc.publicnode.com')),
 ARB:evm('Arbitrum One','#76bafa',42161,'https://arbiscan.io',provider('PublicNode Arbitrum','https://arbitrum-one-rpc.publicnode.com'),provider('Arbitrum RPC','https://arb1.arbitrum.io/rpc')),
 OP:evm('Optimism','#f8889a',10,'https://optimistic.etherscan.io',provider('PublicNode Optimism','https://optimism-rpc.publicnode.com'),provider('Optimism RPC','https://mainnet.optimism.io')),
 BASE:evm('Base','#65a5ff',8453,'https://basescan.org',provider('PublicNode Base','https://base-rpc.publicnode.com'),provider('Base RPC','https://mainnet.base.org')),
 AVAX:evm('Avalanche C-Chain','#ed8b9c',43114,'https://snowtrace.io',provider('PublicNode Avalanche','https://avalanche-c-chain-rpc.publicnode.com'),provider('Avalanche RPC','https://api.avax.network/ext/bc/C/rpc')),
 SONIC:evm('Sonic','#b2c9ee',146,'https://sonicscan.org',provider('PublicNode Sonic','https://sonic-rpc.publicnode.com'),provider('Sonic RPC','https://rpc.soniclabs.com'))
});
export const CORE_CHAINS=Object.freeze(['BTC','ETH','SOL']);
