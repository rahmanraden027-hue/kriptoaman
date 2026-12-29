export const COIN_LOGOS=Object.freeze({
  "BTC": "https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png?1696501400",
  "ETH": "https://coin-images.coingecko.com/coins/images/279/large/ethereum.png?1696501628",
  "USDT": "https://coin-images.coingecko.com/coins/images/325/large/Tether.png?1696501661",
  "BNB": "https://coin-images.coingecko.com/coins/images/825/large/bnb-icon2_2x.png?1696501970",
  "XRP": "https://coin-images.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png?1696501442",
  "SOL": "https://coin-images.coingecko.com/coins/images/4128/large/solana.png?1718769756",
  "TRX": "https://coin-images.coingecko.com/coins/images/1094/large/photo_2026-04-13_09-59-16.png?1776048311",
  "DOGE": "https://coin-images.coingecko.com/coins/images/5/large/dogecoin.png?1696501409",
  "ADA": "https://coin-images.coingecko.com/coins/images/975/large/cardano.png?1696502090",
  "LTC": "https://coin-images.coingecko.com/coins/images/2/large/litecoin.png?1696501400",
  "NEAR": "https://coin-images.coingecko.com/coins/images/10365/large/near.jpg?1696510367",
  "AVAX": "https://coin-images.coingecko.com/coins/images/12559/large/Avalanche_Circle_RedWhite_Trans.png?1696512369",
  "SUI": "https://coin-images.coingecko.com/coins/images/26375/large/sui-ocean-square.png?1727791290",
  "DOT": "https://coin-images.coingecko.com/coins/images/12171/large/polkadot.jpg?1766533446",
  "ARB": "https://coin-images.coingecko.com/coins/images/16547/large/arb.jpg?1721358242",
  "POL": "https://coin-images.coingecko.com/coins/images/32440/large/pol.png?1759114181",
  "ATOM": "https://coin-images.coingecko.com/coins/images/1481/large/cosmos_hub.png?1696502525",
  "APT": "https://coin-images.coingecko.com/coins/images/26455/large/Aptos-Network-Profile-Picture_%281%29.png?1788259511",
  "OP": "https://coin-images.coingecko.com/coins/images/25244/large/Token.png?1774456081",
  "SONIC": "https://coin-images.coingecko.com/coins/images/38108/large/200x200_Sonic_Logo.png?1734679256",
  "USDC": "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png?1769615602",
  "BASE": "./base-square.svg"
});
export function coinImage(code){const img=document.createElement('img');img.src=COIN_LOGOS[code]||'';img.alt='Logo '+code;img.width=24;img.height=24;img.className='official-coin-logo';img.decoding='async';return img;}

