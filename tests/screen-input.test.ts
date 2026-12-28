import test from 'node:test';
import assert from 'node:assert/strict';
import {inlineRaster} from '../lib/pastedImage';
test('image paste accepts raster bytes but never a URL or active markup',()=>{
  for(const bad of ['https://example.com/p.png','data:image/svg+xml;base64,PHN2Zz4=','data:image/jpeg;base64,aaa','data:image/png;base64,/9j/','blob:private'])assert.equal(inlineRaster(bad),undefined);
  assert.equal(inlineRaster('data:image/jpeg;base64,/9j/4A==')?.type,'image/jpeg');
});
