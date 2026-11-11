export class CloudRequestError extends Error {
 readonly code:string;readonly retryAt?:number
 constructor(code:string,message:string,retryAt?:number){super(message);this.code=code;this.retryAt=retryAt}
}
