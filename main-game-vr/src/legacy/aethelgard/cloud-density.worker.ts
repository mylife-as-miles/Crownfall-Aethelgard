import {createCloudDensityVolume} from '../../../../shared/legacy/aethelgard/environment/cloud-volume';
self.onmessage=(event:MessageEvent<{width:number;height:number}>)=>{
 try{const data=createCloudDensityVolume(event.data.width,event.data.height);(self as unknown as {postMessage(message:unknown,transfer:Transferable[]):void}).postMessage({data},[data.buffer as ArrayBuffer]);}
 catch(error){self.postMessage({error:error instanceof Error?error.message:String(error)});}
};
