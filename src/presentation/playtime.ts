export function formatPlaytime(ms:number):string {
 const seconds=Math.floor(ms/1000),days=Math.floor(seconds/86400),hours=Math.floor(seconds/3600)%24,minutes=Math.floor(seconds/60)%60
 return [days?days+'d':'',hours?hours+'h':'',minutes?minutes+'m':'',seconds%60+'s'].filter(Boolean).join(' ')
}
