/** WebGL-compatible solar extinction adapted from pmndrs/sky
 * src/core/sunTransmittance.ts and src/core/AtmosphereParams.ts at
 * 5a72017a5916f65e3d0077e019fb553fe2a21b63 (MIT; notice alongside).
 * Earth-like kilometre coefficients are an authored atmosphere preset, not
 * a claim about Aethelgard's planet radius or geographic coordinates. */
const BOTTOM_RADIUS_KM=6360,TOP_RADIUS_KM=6460;
const RAYLEIGH=[.005802,.013558,.0331] as const;
const MIE_EXTINCTION=.00444;
const OZONE=[.00065,.001881,.000085] as const;
const SAMPLE_COUNT=40;
const clamp=(value:number,low:number,high:number)=>Math.max(low,Math.min(high,value));

/** Fraction of direct solar light after Rayleigh, Mie and ozone extinction.
 * This is evaluated on the CPU when the saved world clock advances, then sent
 * as three existing WebGL light/sky uniform channels. No WebGPU or new shader
 * compilation is needed when the sun moves. */
export function webglSunTransmittance(cosZenith:number,altitudeKm=.001):readonly[number,number,number]{
 if(!Number.isFinite(cosZenith)||!Number.isFinite(altitudeKm))throw Error('Atmosphere needs a finite sun direction and altitude.');
 const radius=clamp(BOTTOM_RADIUS_KM+altitudeKm,BOTTOM_RADIUS_KM,TOP_RADIUS_KM),mu=clamp(cosZenith,-1,1);
 const horizon=-Math.sqrt(Math.max(0,1-(BOTTOM_RADIUS_KM/radius)**2));
 if(mu<horizon)return[0,0,0];
 const distance=Math.max(0,-radius*mu+Math.sqrt(Math.max(0,radius*radius*(mu*mu-1)+TOP_RADIUS_KM*TOP_RADIUS_KM)));
 const sinZenith=Math.sqrt(Math.max(0,1-mu*mu)),depth=[0,0,0];let previous=0;
 for(let sample=0;sample<SAMPLE_COUNT;sample++){
  const travel=distance*(sample+.3)/SAMPLE_COUNT,step=travel-previous;previous=travel;
  const height=Math.hypot(travel*sinZenith,radius+travel*mu)-BOTTOM_RADIUS_KM;
  const mie=Math.exp(-height/1.2),rayleigh=Math.exp(-height/8);
  const ozone=clamp(height<25?height/15-2/3:8/3-height/15,0,1);
  for(let channel=0;channel<3;channel++)depth[channel]+=(MIE_EXTINCTION*mie+RAYLEIGH[channel]*rayleigh+OZONE[channel]*ozone)*step;
 }
 return[ Math.exp(-depth[0]),Math.exp(-depth[1]),Math.exp(-depth[2]) ];
}

/** The visible fraction of the solar disc crossing the geometric horizon. */
export function webglSunDiscVisibleFraction(elevationRadians:number):number{
 const radius=.004675,position=clamp(elevationRadians/radius,-1,1);
 return(Math.acos(-position)+position*Math.sqrt(1-position*position))/Math.PI;
}

const NOON=webglSunTransmittance(1);
export function webglSunColour(cosZenith:number):readonly[number,number,number]{
 const t=webglSunTransmittance(cosZenith);
 return[t[0]/NOON[0],t[1]/NOON[1],t[2]/NOON[2]*.91];
}
