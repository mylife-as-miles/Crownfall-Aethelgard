import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleWorldEnvironment,worldEnvironmentIblIntensity} from './world-environment-state';

const at=(minute:number)=>({absoluteWorldMinute:minute,fractionalMinute:0,dayIndex:Math.floor(minute/1440),dayMinute:minute%1440,elapsedWorldMinutes:minute,deferredMilliseconds:0});

test('moonless rain keeps village paths legible while phase and weather still matter',()=>{
 const newMoonRain=sampleWorldEnvironment(at(18*1440),'ealdholt-night',{weather:'rain'});
 const gibbousRain=sampleWorldEnvironment(at(0),'ealdholt-night',{weather:'rain'});
 const gibbousClear=sampleWorldEnvironment(at(0),'ealdholt-night',{weather:'clear'});
 assert.equal(newMoonRain.daylight,0);
 assert.equal(newMoonRain.moonIntensity,0);
 assert.ok(newMoonRain.skyHorizon[1]>.10);
 assert.ok(worldEnvironmentIblIntensity(newMoonRain)>.2);
 assert.ok(gibbousRain.moonIntensity>newMoonRain.moonIntensity);
 assert.ok(worldEnvironmentIblIntensity(gibbousRain)>worldEnvironmentIblIntensity(newMoonRain));
 assert.ok(worldEnvironmentIblIntensity(gibbousClear)>worldEnvironmentIblIntensity(gibbousRain));
 assert.ok(gibbousClear.skyHorizon[2]>gibbousRain.skyHorizon[2]);
 assert.equal(worldEnvironmentIblIntensity(gibbousClear),worldEnvironmentIblIntensity(sampleWorldEnvironment(at(0),'ealdholt-night',{weather:'clear'})));
});
