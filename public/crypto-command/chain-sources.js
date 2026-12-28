// Fixed read-only staging sources. No credentials, wallet methods or arbitrary URLs.
const hex=/^0x[0-9a-f]{64}$/i,btc=/^[0-9a-f]{64}$/i;
const provider=(source,url)=>Object.freeze({source,url});
const base58=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const native=(name,color,adapter,identity,unit,hash,tx,source,url,blockUrl,txUrl,extra={})=>Object.freeze({name,color,adapter,identity,unit,hash,tx,native:true,providers:Object.freeze([provider(source,url)]),blockUrl,txUrl,...extra});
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
 SONIC:evm('Sonic','#b2c9ee',146,'https://sonicscan.org',provider('PublicNode Sonic','https://sonic-rpc.publicnode.com'),provider('Sonic RPC','https://rpc.soniclabs.com')),
 NEAR:native('NEAR','#8ce4bd','near','mainnet','Blok final',base58,base58,'NEAR Mainnet RPC','https://rpc.mainnet.near.org','https://nearblocks.io/blocks/{id}','https://nearblocks.io/txns/{id}',{blockRef:'height',partialCoverage:'header-only',finality:'Blok final menurut provider'}),
 APT:native('Aptos','#94e0d2','aptos','1','Blok',hex,hex,'Aptos Labs Mainnet','https://api.mainnet.aptoslabs.com/v1','https://explorer.aptoslabs.com/block/{id}?network=mainnet','https://explorer.aptoslabs.com/txn/{id}?network=mainnet',{blockRef:'height',finality:'Blok yang dilaporkan fullnode mainnet'}),
 SUI:native('Sui','#8bcaf5','sui','4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S','Checkpoint',base58,base58,'Sui Foundation GraphQL','https://graphql.mainnet.sui.io/graphql','https://suiscan.xyz/mainnet/checkpoint/{id}','https://suiscan.xyz/mainnet/tx/{id}',{blockRef:'height',finality:'Checkpoint menurut indexer mainnet'}),
 ATOM:native('Cosmos Hub','#b7aaf0','cosmos','cosmoshub-4','Blok',btc,btc,'PublicNode Cosmos Hub','https://cosmos-rpc.publicnode.com','https://www.mintscan.io/cosmos/block/{id}','https://www.mintscan.io/cosmos/tx/{id}',{blockRef:'height',finality:'Blok Cosmos Hub menurut provider'}),
 DOT:native('Polkadot','#ef92c7','polkadot','0x91b171bb158e2d3848fa23a9f1c25182fb8e20313b2c1eb49219da7a70ce90c3','Blok finalized',hex,hex,'PublicNode Polkadot','https://polkadot-rpc.publicnode.com','https://polkadot.subscan.io/block/{id}','https://polkadot.subscan.io/extrinsic/{id}',{blockRef:'height',partialCoverage:'header-only',finality:'Header finalized menurut provider'}),
 ADA:native('Cardano','#77b6f6','cardano','764824073','Blok',btc,btc,'Koios Cardano Mainnet','https://api.koios.rest/api/v1','https://cardanoscan.io/block/{id}','https://cardanoscan.io/transaction/{id}',{partialCoverage:'header-only',finality:'Tip blok mainnet menurut provider'}),
 TRX:native('TRON','#ec9497','tron','00000000000000001ebf88508a03865c71d452e25f4d51194196a1d22b6653dc','Blok',btc,btc,'TronGrid Mainnet','https://api.trongrid.io','https://tronscan.org/#/block/{id}','https://tronscan.org/#/transaction/{id}',{blockRef:'height',finality:'Blok head dari FullNode; belum ditandai solidified'}),
 LTC:native('Litecoin','#b4c7e2','blockcypher','LTC.main','Blok',btc,btc,'BlockCypher Litecoin','https://api.blockcypher.com/v1/ltc/main','https://live.blockcypher.com/ltc/block/{id}/','https://live.blockcypher.com/ltc/tx/{id}/',{cacheMs:150000,maxAge:240000,finality:'Blok tip menurut provider'}),
 DOGE:native('Dogecoin','#deca83','blockcypher','DOGE.main','Blok',btc,btc,'BlockCypher Dogecoin','https://api.blockcypher.com/v1/doge/main','https://live.blockcypher.com/doge/block/{id}/','https://live.blockcypher.com/doge/tx/{id}/',{cacheMs:150000,maxAge:240000,finality:'Blok tip menurut provider'}),
 XRP:native('XRP Ledger','#a3cedb','xrpl','0','Ledger tervalidasi',btc,btc,'XRPL Cluster Mainnet','https://xrplcluster.com','https://xrpscan.com/ledger/{id}','https://xrpscan.com/tx/{id}',{blockRef:'height',finality:'Ledger tervalidasi menurut provider'})
});
export const CORE_CHAINS=Object.freeze(['BTC','ETH','SOL']);
