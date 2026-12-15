import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {fetchDetectedLocation} from '../src/utils/locationService';
const position={coords:{latitude:24.3476,longitude:56.7093,accuracy:25}};
beforeEach(()=>{window.localStorage.clear();});
afterEach(()=>{vi.restoreAllMocks();});
function gps(fn){Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:vi.fn(fn)}});}
it('valid browser coordinates are returned without Google key',async()=>{gps(success=>success(position));const r=await fetchDetectedLocation();expect(r.coordinates).toEqual({lat:24.3476,lng:56.7093});expect(r.accuracyMeters).toBe(25);});
it('coordinates-only result clearly warns when address resolution is unavailable',async()=>{gps(success=>success({coords:{latitude:0,longitude:0,accuracy:10}}));const r=await fetchDetectedLocation();expect(r.reverseGeocodeMessage).toBeTruthy();expect(r.country).toBe('');});
it('permission denial returns an actionable permission instruction',async()=>{gps((ok,fail)=>fail({code:1,message:'User denied Geolocation'}));await expect(fetchDetectedLocation()).rejects.toThrow(/إذن|السماح|permission/i);});
it('unavailable GPS does not report a fake success',async()=>{gps((ok,fail)=>fail({code:2,message:'Position unavailable'}));await expect(fetchDetectedLocation()).rejects.toThrow();});
it('GPS timeout is surfaced instead of reporting a fake location',async()=>{gps((ok,fail)=>fail({code:3,message:'Timeout'}));await expect(fetchDetectedLocation()).rejects.toThrow();});
it('blocked browser storage must not discard a successful GPS fix',async()=>{gps(success=>success(position));vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new DOMException('Blocked','SecurityError');});await expect(fetchDetectedLocation()).resolves.toMatchObject({coordinates:{lat:24.3476,lng:56.7093}});});

it('uses the closest Oman centre without inventing a neighbourhood or moving the pin', async () => {
  gps(success=>success(position));
  expect(await fetchDetectedLocation()).toMatchObject({
    country:'عُمان', governorate:'شمال الباطنة', wilayat:'صحار', area:'',
    isApproximate:true, coordinates:{lat:24.3476,lng:56.7093}
  });
});

it('labels a nearby Sohar area as approximate while preserving the original pin', async () => {
  gps(success=>success({coords:{latitude:24.34,longitude:56.74,accuracy:30}}));
  expect(await fetchDetectedLocation()).toMatchObject({
    area:'الهمبار', isApproximate:true, coordinates:{lat:24.34,lng:56.74}
  });
});
