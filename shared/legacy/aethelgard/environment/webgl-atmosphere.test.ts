import test from 'node:test';
import assert from 'node:assert/strict';
import {webglSunColour,webglSunDiscVisibleFraction,webglSunTransmittance} from './webgl-atmosphere';
import {sampleWorldEnvironment} from './world-environment-state';

const close=(actual:number,expected:number,tolerance=.002)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} differs from ${expected}`);
const at=(minute:number)=>({absoluteWorldMinute:minute,fractionalMinute:0,dayIndex:Math.floor(minute/1440),dayMinute:minute%1440,elapsedWorldMinutes:minute,deferredMilliseconds:0});

test('the WebGL port follows the source Earth preset through Rayleigh, Mie and ozone extinction',()=>{
 const noon=webglSunTransmittance(1),low=webglSunTransmittance(.05),horizon=webglSunTransmittance(0);
 for(const [actual,expected] of [[noon[0],.94901],[noon[1],.88319],[noon[2],.79305],[low[0],.44596],[low[1],.15668],[low[2],.02344],[horizon[0],.12307],[horizon[1],.01237]] as const)close(actual,expected);
 assert.deepEqual(webglSunTransmittance(-.01),[0,0,0]);
 assert.ok(low[0]>low[1]&&low[1]>low[2]);
 assert.deepEqual(webglSunColour(1),[1,1,.91]);
 assert.ok(webglSunColour(.05)[0]>webglSunColour(.05)[2]);
 assert.throws(()=>webglSunTransmittance(NaN));
});

test('the same saved sun controls the physical disc fade and the WebGL sky',()=>{
 close(webglSunDiscVisibleFraction(0),.5,1e-12);
 assert.equal(webglSunDiscVisibleFraction(.01),1);
 assert.equal(webglSunDiscVisibleFraction(-.01),0);
 const noon=sampleWorldEnvironment(at(720),'webgl-sky',{weather:'clear'}),sunrise=sampleWorldEnvironment(at(360),'webgl-sky',{weather:'clear'});
 assert.ok(noon.sunIntensity>sunrise.sunIntensity);
 assert.ok(noon.sunColour[2]>sunrise.sunColour[2]);
 close(sunrise.sunIntensity,2.6*sunrise.daylight*sunrise.cloudTransmission*.5,1e-9);
});
