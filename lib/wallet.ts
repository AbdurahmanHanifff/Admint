export const EVM_NETWORKS: Record<string,string> = {'0x1':'Ethereum','0x89':'Polygon','0xa4b1':'Arbitrum One','0x2105':'Base'};
export function isEvmAddress(value:string):boolean{return /^0x[a-fA-F0-9]{40}$/.test(value)}
export function shortenAddress(value:string):string{return isEvmAddress(value)?`${value.slice(0,6)}…${value.slice(-4)}`:'Invalid address'}
