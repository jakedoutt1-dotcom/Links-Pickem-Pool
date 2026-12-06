import test from 'node:test';
import assert from 'node:assert/strict';
import {venmoLink} from '../public/new-build/cfp-pool-links.mjs';
test('Pool Venmo profiles normalize handles and reject other sites or unsafe values',()=>{
 for(const value of ['@demeza','demeza','https://venmo.com/u/demeza','https://www.venmo.com/demeza/'])assert.deepEqual(venmoLink(value),{handle:'demeza',href:'https://venmo.com/u/demeza'});
 for(const value of ['',null,'javascript:alert(1)','https://evil.test/u/demeza','https://venmo.com.evil.test/u/demeza','https://user@venmo.com/u/demeza','https://venmo.com/u/name/extra','http://venmo.com/u/demeza'])assert.equal(venmoLink(value),null);
});
